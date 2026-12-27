-- RobloxMock: a tiny fake Roblox engine for headless integration tests.
-- It runs the REAL server and client scripts in one Luau process with a virtual clock,
-- so whole play-throughs can be tested without Roblox Studio.
-- (Bundled into one file by bundle.py together with the game scripts and a scenario.)

local Mock = {}
Mock.errors = {}
Mock.bubbles = {}
Mock.now = 0

---------------------------------------------------------------------------
-- Scheduler (virtual time)
---------------------------------------------------------------------------
local queue = {}

local function reportError(where, err, co)
	local msg = where .. ": " .. tostring(err)
	if co then
		msg = msg .. "\n" .. debug.traceback(co)
	end
	table.insert(Mock.errors, msg)
	print("[ERROR] " .. msg)
end

local function resumeSafe(co, ...)
	local ok, err = coroutine.resume(co, ...)
	if not ok then
		reportError("script error", err, co)
	end
end

local function schedule(t, co, ...)
	table.insert(queue, { t = t, co = co, args = table.pack(...) })
end

local task = {}
function task.wait(t)
	local co = coroutine.running()
	local start = Mock.now
	schedule(Mock.now + math.max(t or 0, 0.03), co)
	coroutine.yield()
	return Mock.now - start
end
function task.spawn(f, ...)
	local co = type(f) == "thread" and f or coroutine.create(f)
	resumeSafe(co, ...)
	return co
end
task.defer = task.spawn
function task.delay(t, f, ...)
	local co = coroutine.create(f)
	schedule(Mock.now + (t or 0), co, ...)
	return co
end

function Mock.advance(seconds)
	local target = Mock.now + seconds
	while true do
		table.sort(queue, function(a, b)
			return a.t < b.t
		end)
		local item = queue[1]
		if not item or item.t > target then
			break
		end
		table.remove(queue, 1)
		Mock.now = item.t
		if coroutine.status(item.co) == "suspended" then
			resumeSafe(item.co, table.unpack(item.args, 1, item.args.n))
		end
	end
	Mock.now = target
end

local mockOs = {
	clock = function()
		return Mock.now
	end,
	time = function()
		return math.floor(Mock.now)
	end,
	date = os.date,
}

---------------------------------------------------------------------------
-- Signals
---------------------------------------------------------------------------
local Signal = {}
Signal.__index = Signal
local function newSignal()
	return setmetatable({ handlers = {} }, Signal)
end
function Signal:Connect(f)
	local entry = { f = f }
	table.insert(self.handlers, entry)
	return {
		Disconnect = function()
			entry.dead = true
		end,
	}
end
Signal.connect = Signal.Connect
function Signal:Fire(...)
	for _, h in ipairs(table.clone(self.handlers)) do
		if not h.dead then
			task.spawn(h.f, ...)
		end
	end
end
function Signal:Wait()
	local co = coroutine.running()
	local conn
	conn = self:Connect(function(...)
		conn.Disconnect()
		resumeSafe(co, ...)
	end)
	return coroutine.yield()
end

---------------------------------------------------------------------------
-- Datatypes
---------------------------------------------------------------------------
local Vector3 = {}
local V3MT = {}
function Vector3.new(x, y, z)
	return setmetatable({ X = x or 0, Y = y or 0, Z = z or 0 }, V3MT)
end
V3MT.__add = function(a, b)
	return Vector3.new(a.X + b.X, a.Y + b.Y, a.Z + b.Z)
end
V3MT.__sub = function(a, b)
	return Vector3.new(a.X - b.X, a.Y - b.Y, a.Z - b.Z)
end
V3MT.__mul = function(a, b)
	if type(a) == "number" then
		a, b = b, a
	end
	return Vector3.new(a.X * b, a.Y * b, a.Z * b)
end
V3MT.__unm = function(a)
	return Vector3.new(-a.X, -a.Y, -a.Z)
end
V3MT.__eq = function(a, b)
	return a.X == b.X and a.Y == b.Y and a.Z == b.Z
end
V3MT.__index = function(v, k)
	if k == "Magnitude" then
		return math.sqrt(v.X ^ 2 + v.Y ^ 2 + v.Z ^ 2)
	elseif k == "Unit" then
		local m = math.sqrt(v.X ^ 2 + v.Y ^ 2 + v.Z ^ 2)
		if m == 0 then
			return Vector3.new(0, 0, 0)
		end
		return Vector3.new(v.X / m, v.Y / m, v.Z / m)
	end
	return nil
end
Vector3.zero = Vector3.new(0, 0, 0)

local CFrame = {}
local CFMT = {}
local function newCF(pos, look)
	return setmetatable({ Position = pos, LookVector = look or Vector3.new(0, 0, -1), __cf = true }, CFMT)
end
function CFrame.new(x, y, z)
	if type(x) == "table" then
		return newCF(x)
	end
	return newCF(Vector3.new(x or 0, y or 0, z or 0))
end
function CFrame.lookAt(at, target)
	local look = (target - at).Unit
	if look.Magnitude ~= look.Magnitude then
		error("CFrame.lookAt produced NaN")
	end
	return newCF(at, look)
end
function CFrame.Angles()
	return newCF(Vector3.new(0, 0, 0))
end
CFMT.__mul = function(a, b)
	if getmetatable(b) == V3MT then
		return a.Position + b
	end
	return newCF(a.Position + b.Position, a.LookVector)
end
CFMT.__add = function(a, v)
	return newCF(a.Position + v, a.LookVector)
end
CFMT.__index = function(cf, k)
	if k == "X" then
		return cf.Position.X
	elseif k == "Y" then
		return cf.Position.Y
	elseif k == "Z" then
		return cf.Position.Z
	end
	return nil
end

local Color3 = {}
function Color3.new(r, g, b)
	return { R = r or 0, G = g or 0, B = b or 0, __color = true }
end
function Color3.fromRGB(r, g, b)
	assert(type(r) == "number" and type(g) == "number" and type(b) == "number", "Color3.fromRGB needs numbers")
	return Color3.new(r / 255, g / 255, b / 255)
end
Color3.fromHSV = Color3.new

local UDim = {}
function UDim.new(s, o)
	return { Scale = s or 0, Offset = o or 0 }
end
local UDim2 = {}
function UDim2.new(xs, xo, ys, yo)
	return { X = UDim.new(xs, xo), Y = UDim.new(ys, yo), __udim2 = true }
end
function UDim2.fromScale(x, y)
	assert(type(x) == "number" and type(y) == "number", "UDim2.fromScale needs numbers")
	assert(x == x and y == y, "UDim2.fromScale got NaN")
	return UDim2.new(x, 0, y, 0)
end
function UDim2.fromOffset(x, y)
	return UDim2.new(0, x, 0, y)
end

local TweenInfo = {
	new = function(...)
		return { ... }
	end,
}

local Enum = setmetatable({}, {
	__index = function(_, enumName)
		return setmetatable({}, {
			__index = function(_, item)
				return "Enum." .. enumName .. "." .. item
			end,
		})
	end,
})

local Random = {}
function Random.new()
	return {
		NextNumber = function(_, a, b)
			a, b = a or 0, b or 1
			return a + math.random() * (b - a)
		end,
		NextInteger = function(_, a, b)
			return math.random(a, b)
		end,
	}
end

---------------------------------------------------------------------------
-- Instances
---------------------------------------------------------------------------
local ISA = {
	Part = { "BasePart", "PVInstance" },
	SpawnLocation = { "Part", "BasePart", "PVInstance" },
	Model = { "PVInstance" },
	Frame = { "GuiObject", "GuiBase2d" },
	ScrollingFrame = { "GuiObject", "GuiBase2d" },
	TextLabel = { "GuiObject", "GuiBase2d" },
	TextButton = { "GuiButton", "GuiObject", "GuiBase2d" },
	TextBox = { "GuiObject", "GuiBase2d" },
	ScreenGui = { "LayerCollector", "GuiBase2d" },
	BillboardGui = { "LayerCollector", "GuiBase2d" },
	SurfaceGui = { "LayerCollector", "GuiBase2d" },
	UIStroke = {},
	IntValue = { "ValueBase" },
}

local SIGNALS = {
	Activated = true, MouseEnter = true, MouseLeave = true, MouseButton1Click = true,
	OnServerEvent = true, OnClientEvent = true, Triggered = true, Changed = true,
	PlayerAdded = true, PlayerRemoving = true, CharacterAdded = true, InputBegan = true,
	FocusLost = true, Died = true, Completed = true, ChildAdded = true, Heartbeat = true,
}

local Instance = {}
local InstanceMT = {}
local methods = {}
local currentPlayer -- the one simulated player (for remotes)
local clientRemoteCalls = {}

local function isInstance(v)
	return type(v) == "table" and rawget(v, "__instance") == true
end
Mock.isInstance = isInstance

function Instance.new(className, parent)
	local self = setmetatable({
		__instance = true,
		ClassName = className,
		_children = {},
		_props = { Name = className },
		_signals = {},
		_attrs = {},
	}, InstanceMT)
	if className == "Humanoid" then
		self._props.WalkSpeed = 16
		self._props.JumpPower = 50
	elseif className == "TextBox" or className == "TextLabel" or className == "TextButton" then
		self._props.Text = ""
	elseif className == "IntValue" then
		self._props.Value = 0
	end
	if parent then
		self.Parent = parent
	end
	return self
end

InstanceMT.__index = function(self, k)
	local m = methods[k]
	if m then
		return m
	end
	if k == "Parent" then
		return rawget(self, "_parent")
	end
	local v = self._props[k]
	if v ~= nil then
		return v
	end
	if SIGNALS[k] then
		local s = self._signals[k]
		if not s then
			s = newSignal()
			self._signals[k] = s
		end
		return s
	end
	-- Roblox lets you index children by name
	for _, c in ipairs(self._children) do
		if c._props.Name == k then
			return c
		end
	end
	return nil
end

InstanceMT.__newindex = function(self, k, v)
	if rawget(self, "_destroyed") and k == "Parent" and v ~= nil then
		error("The Parent property of " .. tostring(self._props.Name) .. " is locked (destroyed)")
	end
	if k == "Parent" then
		local old = rawget(self, "_parent")
		if old then
			local idx = table.find(old._children, self)
			if idx then
				table.remove(old._children, idx)
			end
		end
		rawset(self, "_parent", v)
		if v then
			assert(isInstance(v), "Parent must be an Instance")
			table.insert(v._children, self)
		end
		return
	end
	if type(v) == "number" and v ~= v then
		error("Property " .. k .. " set to NaN on " .. self.ClassName)
	end
	self._props[k] = v
end

InstanceMT.__tostring = function(self)
	return self._props.Name
end

function methods:FindFirstChild(name, recursive)
	for _, c in ipairs(self._children) do
		if c._props.Name == name then
			return c
		end
	end
	if recursive then
		for _, c in ipairs(self._children) do
			local f = c:FindFirstChild(name, true)
			if f then
				return f
			end
		end
	end
	return nil
end
function methods:WaitForChild(name, timeout)
	local waited = 0
	while true do
		local c = self:FindFirstChild(name)
		if c then
			return c
		end
		if waited > (timeout or 10) then
			error("Infinite yield on WaitForChild(" .. name .. ") under " .. self._props.Name)
		end
		waited += task.wait(0.03)
	end
end
function methods:GetChildren()
	return table.clone(self._children)
end
function methods:GetDescendants()
	local out = {}
	local function walk(i)
		for _, c in ipairs(i._children) do
			table.insert(out, c)
			walk(c)
		end
	end
	walk(self)
	return out
end
function methods:IsA(className)
	if self.ClassName == className or className == "Instance" then
		return true
	end
	for _, c in ipairs(ISA[self.ClassName] or {}) do
		if c == className then
			return true
		end
	end
	return false
end
function methods:FindFirstChildOfClass(className)
	for _, c in ipairs(self._children) do
		if c.ClassName == className then
			return c
		end
	end
	return nil
end
function methods:FindFirstChildWhichIsA(className)
	for _, c in ipairs(self._children) do
		if c:IsA(className) then
			return c
		end
	end
	return nil
end
function methods:Destroy()
	for _, c in ipairs(table.clone(self._children)) do
		c:Destroy()
	end
	self.Parent = nil
	rawset(self, "_destroyed", true)
end
function methods:ClearAllChildren()
	for _, c in ipairs(table.clone(self._children)) do
		c:Destroy()
	end
end
function methods:GetPropertyChangedSignal()
	return newSignal()
end
function methods:SetAttribute(k, v)
	self._attrs[k] = v
end
function methods:GetAttribute(k)
	return self._attrs[k]
end
function methods:PivotTo(cf)
	assert(type(cf) == "table" and rawget(cf, "__cf"), "PivotTo needs a CFrame")
	self._props.__pivot = cf
end
function methods:GetPivot()
	return self._props.__pivot or CFrame.new(0, 0, 0)
end
function methods:ScaleTo(n)
	assert(type(n) == "number" and n > 0, "ScaleTo needs a positive number")
	self._props.__scale = n
end
function methods:GetFullName()
	local parts = {}
	local i = self
	while i do
		table.insert(parts, 1, i._props.Name)
		i = rawget(i, "_parent")
	end
	return table.concat(parts, ".")
end

-- Remote payloads must survive replication: no functions, no metatables, no mixed tables
local function replicate(v, path)
	path = path or "arg"
	local t = type(v)
	if t == "function" or t == "thread" or t == "userdata" then
		error("cannot send a " .. t .. " over a remote (" .. path .. ")")
	end
	if t ~= "table" or isInstance(v) or rawget(v, "__cf") or rawget(v, "__color") or getmetatable(v) == V3MT then
		return v
	end
	local hasArray, hasDict = #v > 0, false
	for k in pairs(v) do
		if type(k) ~= "number" then
			hasDict = true
		end
	end
	if hasArray and hasDict then
		error("mixed array/dictionary table sent over a remote (" .. path .. ")")
	end
	local out = {}
	for k, val in pairs(v) do
		out[k] = replicate(val, path .. "." .. tostring(k))
	end
	return out
end
local function replicateAll(...)
	local args = table.pack(...)
	for i = 1, args.n do
		args[i] = replicate(args[i], "arg" .. i)
	end
	return table.unpack(args, 1, args.n)
end

function methods:FireServer(...)
	table.insert(clientRemoteCalls, self._props.Name)
	local s = self.OnServerEvent
	s:Fire(currentPlayer, replicateAll(...))
end
function methods:FireClient(player, ...)
	assert(player == currentPlayer, "FireClient to an unknown player")
	self.OnClientEvent:Fire(replicateAll(...))
end
function methods:FireAllClients(...)
	self.OnClientEvent:Fire(replicateAll(...))
end
function methods:InvokeServer(...)
	local handler = self._props.OnServerInvoke
	local waited = 0
	while not handler do
		waited += task.wait(0.03)
		handler = self._props.OnServerInvoke
		if waited > 10 then
			error("InvokeServer: no OnServerInvoke for " .. self._props.Name)
		end
	end
	local results = table.pack(pcall(handler, currentPlayer, replicateAll(...)))
	if not results[1] then
		reportError("OnServerInvoke " .. self._props.Name, results[2])
		error(results[2])
	end
	return replicateAll(table.unpack(results, 2, results.n))
end

---------------------------------------------------------------------------
-- Services
---------------------------------------------------------------------------
local services = {}
local game = Instance.new("DataModel")
game.Name = "Game"
local workspace = Instance.new("Workspace", game)
workspace.Name = "Workspace"
services.Workspace = workspace

local function service(name)
	local s = Instance.new(name, game)
	s.Name = name
	services[name] = s
	return s
end
local Players = service("Players")
service("ReplicatedStorage")
service("ServerScriptService")
service("Lighting")
service("StarterPlayer")
service("UserInputService")
local TweenService = service("TweenService")
local TextService = service("TextService")
local TextChatService = service("TextChatService")

function game:GetService(name)
	local s = services[name]
	if not s then
		error("Mock has no service " .. name)
	end
	return s
end

function TweenService:Create(inst, info, goals)
	assert(isInstance(inst), "TweenService:Create needs an Instance")
	return {
		Play = function()
			for k, v in pairs(goals) do
				inst[k] = v
			end
		end,
		Cancel = function() end,
		Completed = newSignal(),
	}
end

function TextService:FilterStringAsync(text, userId)
	assert(type(text) == "string" and type(userId) == "number")
	task.wait(0.05)
	return {
		GetNonChatStringForBroadcastAsync = function()
			return text
		end,
	}
end

function TextChatService:DisplayBubble(part, text)
	assert(isInstance(part), "DisplayBubble needs a part")
	table.insert(Mock.bubbles, text)
end

local function makeRig(name)
	local model = Instance.new("Model")
	model.Name = name or "Rig"
	local hum = Instance.new("Humanoid", model)
	hum.Name = "Humanoid"
	local root = Instance.new("Part", model)
	root.Name = "HumanoidRootPart"
	root.Position = Vector3.new(0, 3, 10)
	local head = Instance.new("Part", model)
	head.Name = "Head"
	model.PrimaryPart = root
	return model
end

function Players:CreateHumanoidModelFromUserId(userId)
	assert(type(userId) == "number")
	task.wait(0.1)
	return makeRig("Avatar" .. userId)
end
function Players:CreateHumanoidModelFromDescription(desc)
	assert(isInstance(desc) and desc.ClassName == "HumanoidDescription")
	return makeRig("Rig")
end
function Players:GetPlayers()
	return currentPlayer and { currentPlayer } or {}
end

function Mock.addPlayer(name, userId)
	local p = Instance.new("Player", Players)
	p.Name = name
	p.DisplayName = name
	p.UserId = userId
	local gui = Instance.new("PlayerGui", p)
	gui.Name = "PlayerGui"
	local character = makeRig(name)
	character.Parent = workspace
	p.Character = character
	currentPlayer = p
	Players.LocalPlayer = p
	Players.PlayerAdded:Fire(p)
	return p
end

function Mock.removePlayer(p)
	Players.PlayerRemoving:Fire(p)
	Mock.advance(0.1)
	p.Parent = nil
end

---------------------------------------------------------------------------
-- Scripts & require
---------------------------------------------------------------------------
function Mock.moduleScript(name, parent, body)
	local m = Instance.new("ModuleScript", parent)
	m.Name = name
	m._props.__body = body
	return m
end

function Mock.makeRequire()
	local cache = {}
	return function(m)
		assert(isInstance(m) and m.ClassName == "ModuleScript", "require needs a ModuleScript")
		if cache[m] == nil then
			cache[m] = m._props.__body()
		end
		return cache[m]
	end
end

-- UI helpers for scenarios
function Mock.findText(root, text, className)
	for _, d in ipairs(root:GetDescendants()) do
		if d._props.Text == text and (not className or d.ClassName == className) then
			return d
		end
	end
	return nil
end
function Mock.visibleChain(inst)
	local i = inst
	while i do
		if i._props.Visible == false then
			return false
		end
		i = rawget(i, "_parent")
	end
	return true
end
function Mock.click(root, text)
	local b, any = nil, false
	for _, d in ipairs(root:GetDescendants()) do
		if d.ClassName == "TextButton" and d._props.Text == text then
			any = true
			if Mock.visibleChain(d) then
				b = d
			end
		end
	end
	if not any then
		error("no button '" .. text .. "'")
	end
	if not b then
		error("button '" .. text .. "' is not visible")
	end
	b.Activated:Fire()
	Mock.advance(0.05)
	return b
end
function Mock.key(code)
	services.UserInputService.InputBegan:Fire({ KeyCode = "Enum.KeyCode." .. code }, false)
	Mock.advance(0.05)
end

Mock.env = {
	game = game,
	workspace = workspace,
	Instance = Instance,
	Enum = Enum,
	Vector3 = Vector3,
	CFrame = CFrame,
	Color3 = Color3,
	UDim = UDim,
	UDim2 = UDim2,
	TweenInfo = TweenInfo,
	Random = Random,
	task = task,
	os = mockOs,
}
Mock.services = services
Mock.remoteCalls = clientRemoteCalls
return Mock
