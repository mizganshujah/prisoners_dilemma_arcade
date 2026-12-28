-- World: builds the neon arena and the bot NPCs that players walk up to and challenge.
-- Everything is generated from code, so the game needs no uploaded assets.

local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")

local World = {}

local NEON_CYAN = Color3.fromRGB(0, 240, 255)
local NEON_MAGENTA = Color3.fromRGB(255, 0, 200)
local FLOOR = Color3.fromRGB(10, 10, 20)

local folder
local eraLabel

local function rgb(c)
	return Color3.fromRGB(c[1], c[2], c[3])
end

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do
		if k ~= "Parent" then
			p[k] = v
		end
	end
	p.Parent = props.Parent or folder
	return p
end

local function textLabel(props)
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1
	l.Font = Enum.Font.Arcade
	l.TextScaled = true
	for k, v in pairs(props) do
		if k ~= "Parent" then
			l[k] = v
		end
	end
	l.Parent = props.Parent
	return l
end

function World.build(config)
	local baseplate = workspace:FindFirstChild("Baseplate")
	if baseplate then
		baseplate:Destroy()
	end

	folder = Instance.new("Folder")
	folder.Name = "Arcade"
	folder.Parent = workspace

	-- Night-time arcade lighting
	Lighting.ClockTime = 0
	Lighting.Brightness = 2
	Lighting.Ambient = Color3.fromRGB(50, 50, 90)
	Lighting.OutdoorAmbient = Color3.fromRGB(50, 50, 90)

	local size = config.WORLD.OUTER_RADIUS * 3
	part({ Name = "Floor", Size = Vector3.new(size, 2, size), Position = Vector3.new(0, -1, 0), Color = FLOOR, Material = Enum.Material.SmoothPlastic })

	-- Tron-style grid
	for x = -size / 2, size / 2, 20 do
		for _, horizontal in ipairs({ true, false }) do
			part({
				Name = "Grid",
				Size = horizontal and Vector3.new(0.3, 0.05, size) or Vector3.new(size, 0.05, 0.3),
				Position = horizontal and Vector3.new(x, 0.03, 0) or Vector3.new(0, 0.03, x),
				Color = NEON_CYAN,
				Material = Enum.Material.Neon,
				Transparency = 0.5,
				CanCollide = false,
				CanQuery = false,
			})
		end
	end

	-- Glowing border walls
	for _, side in ipairs({ { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }) do
		part({
			Name = "Wall",
			Size = (side[1] ~= 0) and Vector3.new(1, 8, size) or Vector3.new(size, 8, 1),
			Position = Vector3.new(side[1] * size / 2, 4, side[2] * size / 2),
			Color = NEON_MAGENTA,
			Material = Enum.Material.Neon,
			Transparency = 0.6,
		})
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(12, 1, 12)
	spawn.Position = Vector3.new(0, 0.5, 0)
	spawn.Color = NEON_MAGENTA
	spawn.Material = Enum.Material.Neon
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Parent = folder

	-- Giant title screen showing the current era
	local sign = part({
		Name = "Sign",
		Size = Vector3.new(70, 18, 1),
		Position = Vector3.new(0, 22, -(config.WORLD.OUTER_RADIUS + 25)),
		Color = Color3.new(0, 0, 0),
	})
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Back -- faces the middle of the arena
	gui.PixelsPerStud = 20
	gui.LightInfluence = 0
	gui.Parent = sign
	textLabel({ Text = "PRISONER'S DILEMMA ARCADE", TextColor3 = NEON_MAGENTA, Size = UDim2.fromScale(1, 0.45), Parent = gui })
	eraLabel = textLabel({
		Text = "WALK UP TO A BOT AND PRESS E",
		TextColor3 = NEON_CYAN,
		Size = UDim2.fromScale(1, 0.5),
		Position = UDim2.fromScale(0, 0.48),
		Parent = gui,
	})
end

-- Position on a ring, facing the centre of the arena
local function ringCFrame(radius, index, count)
	local angle = (index - 1) / count * 2 * math.pi
	local pos = Vector3.new(math.sin(angle) * radius, 0, math.cos(angle) * radius)
	return CFrame.lookAt(pos, Vector3.new(0, 0, 0))
end

local function makeRig(color, userId)
	local ok, model
	if userId then
		-- a player-built bot wears its creator's avatar
		ok, model = pcall(function()
			return Players:CreateHumanoidModelFromUserId(userId)
		end)
	end
	if not (ok and model) then
		ok, model = pcall(function()
			local desc = Instance.new("HumanoidDescription")
			desc.HeadColor = color
			desc.TorsoColor = color
			desc.LeftArmColor = color
			desc.RightArmColor = color
			desc.LeftLegColor = color
			desc.RightLegColor = color
			return Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R15)
		end)
	end
	if ok and model then
		return model
	end
	-- last resort: a simple block robot
	model = Instance.new("Model")
	local root = part({ Name = "HumanoidRootPart", Size = Vector3.new(2, 4, 1), Color = color, Material = Enum.Material.Neon, Parent = model })
	part({ Name = "Head", Size = Vector3.new(1.6, 1.6, 1.6), Position = Vector3.new(0, 2.8, 0), Color = color, Parent = model })
	model.PrimaryPart = root
	return model
end

-- Spawns a bot NPC on a glowing pad. opts = { radius, index, count, userId, subtitle }
function World.spawnBot(def, opts)
	local base = ringCFrame(opts.radius, opts.index, opts.count)
	local color = def.color and rgb(def.color) or Color3.new(1, 1, 1)

	local pad = part({
		Name = "Pad",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(1, 12, 12),
		CFrame = CFrame.new(base.Position + Vector3.new(0, 0.5, 0)) * CFrame.Angles(0, 0, math.pi / 2),
		Color = color,
		Material = Enum.Material.Neon,
	})

	local model = makeRig(color, opts.userId)
	model.Name = def.name
	local root = model:FindFirstChild("HumanoidRootPart") or model.PrimaryPart
	root.Anchored = true
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	end
	model.Parent = folder

	-- Nameplate
	local head = model:FindFirstChild("Head") or root
	local bb = Instance.new("BillboardGui")
	bb.Name = "Nameplate"
	bb.Size = UDim2.fromOffset(240, 80)
	bb.StudsOffset = Vector3.new(0, 3, 0)
	bb.AlwaysOnTop = true
	bb.MaxDistance = 90
	bb.Parent = head
	textLabel({ Text = string.upper(def.name), TextColor3 = color, TextStrokeTransparency = 0, Size = UDim2.fromScale(1, 0.4), Parent = bb })
	if opts.subtitle then
		textLabel({ Text = opts.subtitle, TextColor3 = Color3.new(1, 1, 1), TextStrokeTransparency = 0, Size = UDim2.fromScale(1, 0.25), Position = UDim2.fromScale(0, 0.4), Parent = bb })
	end
	local shareLabel = textLabel({
		Name = "Share",
		Text = "",
		TextColor3 = Color3.fromRGB(255, 230, 0),
		TextStrokeTransparency = 0,
		Size = UDim2.fromScale(1, 0.3),
		Position = UDim2.fromScale(0, 0.68),
		Parent = bb,
	})

	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "ChallengePrompt"
	prompt.ActionText = "Challenge"
	prompt.ObjectText = def.name
	prompt.KeyboardKeyCode = Enum.KeyCode.E
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 14
	prompt.RequiresLineOfSight = false
	prompt.Parent = root

	local bot = { def = def, model = model, pad = pad, base = base, prompt = prompt, shareLabel = shareLabel, scale = 1 }
	World.standOnPad(bot)
	return bot
end

function World.standOnPad(bot, facePosition)
	-- pad top is at y = 1; an R15 root sits ~3 studs above the feet
	local pos = bot.base.Position + Vector3.new(0, 1 + 3 * bot.scale, 0)
	local target = facePosition and Vector3.new(facePosition.X, pos.Y, facePosition.Z) or Vector3.new(0, pos.Y, 0)
	if (target - pos).Magnitude < 0.1 then
		target = pos + bot.base.LookVector
	end
	bot.model:PivotTo(CFrame.lookAt(pos, target))
end

-- Bots grow with their species' share of the population; extinct species become ghosts.
function World.setShare(bot, share, extinct)
	local scale = math.clamp(0.7 + share * 4, 0.7, 2.2)
	if math.abs(scale - bot.scale) > 0.03 then
		pcall(function()
			bot.model:ScaleTo(scale)
		end)
		bot.scale = scale
		World.standOnPad(bot)
	end
	for _, d in ipairs(bot.model:GetDescendants()) do
		if d:IsA("BasePart") and d.Name ~= "HumanoidRootPart" then
			d.Transparency = extinct and 0.8 or 0
		end
	end
	bot.pad.Material = extinct and Enum.Material.SmoothPlastic or Enum.Material.Neon
	bot.shareLabel.Text = extinct and "EXTINCT" or ("POPULATION " .. math.floor(share * 100 + 0.5) .. "%")
end

function World.removeBot(bot)
	bot.model:Destroy()
	bot.pad:Destroy()
end

function World.setSign(text)
	if eraLabel then
		eraLabel.Text = text
	end
end

return World
