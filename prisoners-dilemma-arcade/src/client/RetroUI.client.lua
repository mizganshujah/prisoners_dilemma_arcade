-- RetroUI: an 80s arcade-cabinet interface, built entirely in code.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local TextChatService = game:GetService("TextChatService")

local player = Players.LocalPlayer
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("GameConfig"))
local Strategies = require(Shared:WaitForChild("Strategies"))
local MatchEngine = require(Shared:WaitForChild("MatchEngine"))
local Evolution = require(Shared:WaitForChild("Evolution"))

local COLORS = {
	bg = Color3.fromRGB(8, 8, 16),
	panel = Color3.fromRGB(16, 16, 32),
	green = Color3.fromRGB(57, 255, 20),
	cyan = Color3.fromRGB(0, 240, 255),
	magenta = Color3.fromRGB(255, 0, 200),
	yellow = Color3.fromRGB(255, 230, 0),
	red = Color3.fromRGB(255, 50, 50),
	dim = Color3.fromRGB(90, 90, 120),
}
local FONT = Enum.Font.Arcade

-- UI helpers --------------------------------------------------------------
local function new(className, props, children)
	local inst = Instance.new(className)
	local parent = nil
	for k, v in pairs(props or {}) do
		if k == "Parent" then
			parent = v
		else
			inst[k] = v
		end
	end
	for _, child in ipairs(children or {}) do
		child.Parent = inst
	end
	inst.Parent = parent
	return inst
end

local function label(props)
	local defaults = {
		BackgroundTransparency = 1,
		Font = FONT,
		TextColor3 = COLORS.green,
		TextScaled = true,
		TextWrapped = true,
	}
	for k, v in pairs(props) do
		if k ~= "MaxText" then
			defaults[k] = v
		end
	end
	return new("TextLabel", defaults, { new("UITextSizeConstraint", { MaxTextSize = props.MaxText or 48 }) })
end

local function button(text, color, props)
	local b = new("TextButton", {
		Text = text,
		Font = FONT,
		TextScaled = true,
		TextColor3 = color,
		BackgroundColor3 = COLORS.panel,
		AutoButtonColor = false,
	}, {
		new("UIStroke", { Color = color, Thickness = 3, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }),
		new("UITextSizeConstraint", { MaxTextSize = 40 }),
		new("UIPadding", { PaddingTop = UDim.new(0.15, 0), PaddingBottom = UDim.new(0.15, 0) }),
	})
	for k, v in pairs(props or {}) do
		if k ~= "Parent" then
			b[k] = v
		end
	end
	b.MouseEnter:Connect(function()
		b.BackgroundColor3 = color
		b.TextColor3 = COLORS.bg
	end)
	b.MouseLeave:Connect(function()
		b.BackgroundColor3 = COLORS.panel
		b.TextColor3 = color
	end)
	b.Parent = props and props.Parent
	return b
end

local function flash(guiObject)
	guiObject.TextTransparency = 1
	TweenService:Create(guiObject, TweenInfo.new(0.25), { TextTransparency = 0 }):Play()
end

local function pct(x)
	return tostring(math.floor(x * 100 + 0.5)) .. "%"
end

-- Root --------------------------------------------------------------------
local gui = new("ScreenGui", {
	Name = "RetroUI",
	IgnoreGuiInset = true,
	ResetOnSpawn = false,
	ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	Parent = player:WaitForChild("PlayerGui"),
})

local root = new("Frame", {
	Size = UDim2.fromScale(1, 1),
	BackgroundColor3 = COLORS.bg,
	BackgroundTransparency = 0.15, -- the 3D arena shows through
	BorderSizePixel = 0,
	Parent = gui,
})

-- CRT scanlines
local scan = new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 50, Parent = root })
for i = 0, 59 do
	new("Frame", {
		Size = UDim2.new(1, 0, 0, 1),
		Position = UDim2.fromScale(0, i / 60),
		BackgroundColor3 = Color3.new(0, 0, 0),
		BackgroundTransparency = 0.7,
		BorderSizePixel = 0,
		ZIndex = 50,
		Parent = scan,
	})
end

local title = label({
	Text = "PRISONER'S DILEMMA ARCADE",
	TextColor3 = COLORS.magenta,
	Size = UDim2.fromScale(0.9, 0.08),
	Position = UDim2.fromScale(0.05, 0.02),
	MaxText = 60,
	Parent = root,
})
TweenService:Create(
	title,
	TweenInfo.new(1.2, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true),
	{ TextColor3 = COLORS.cyan }
):Play()

local function screen()
	return new("Frame", {
		Size = UDim2.fromScale(0.94, 0.86),
		Position = UDim2.fromScale(0.03, 0.11),
		BackgroundTransparency = 1,
		Visible = false,
		Parent = root,
	})
end

local menuScreen, gameScreen, resultScreen, tourneyScreen = screen(), screen(), screen(), screen()
local evoScreen, builderScreen = screen(), screen()
local hud -- created further down
-- show(nil) closes every panel and returns to the 3D arena
local function show(s)
	for _, x in ipairs({ menuScreen, gameScreen, resultScreen, tourneyScreen, evoScreen, builderScreen }) do
		x.Visible = (x == s)
	end
	root.Visible = s ~= nil
	-- during a match, let the bot you're facing show through
	root.BackgroundTransparency = (s == gameScreen) and 0.45 or 0.15
	if hud then
		hud.Visible = s == nil
	end
end

---------------------------------------------------------------------------
-- MENU SCREEN
---------------------------------------------------------------------------
label({
	Text = "SELECT YOUR OPPONENT",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(0.55, 0.07),
	Parent = menuScreen,
})

local list = new("ScrollingFrame", {
	Size = UDim2.fromScale(0.55, 0.62),
	Position = UDim2.fromScale(0, 0.09),
	BackgroundTransparency = 1,
	BorderSizePixel = 0,
	ScrollBarThickness = 6,
	ScrollBarImageColor3 = COLORS.green,
	AutomaticCanvasSize = Enum.AutomaticSize.Y,
	CanvasSize = UDim2.new(),
	Parent = menuScreen,
}, {
	new("UIGridLayout", {
		CellSize = UDim2.new(0.48, 0, 0, 44),
		CellPadding = UDim2.new(0.02, 0, 0, 8),
		SortOrder = Enum.SortOrder.LayoutOrder,
	}),
	new("UIPadding", { PaddingLeft = UDim.new(0, 4), PaddingTop = UDim.new(0, 4), PaddingRight = UDim.new(0, 10) }),
})

local descLabel = label({
	Text = "",
	TextColor3 = COLORS.cyan,
	Size = UDim2.fromScale(0.55, 0.12),
	Position = UDim2.fromScale(0, 0.73),
	MaxText = 26,
	Parent = menuScreen,
})

local playBtn = button("PLAY", COLORS.green, {
	Size = UDim2.fromScale(0.13, 0.1),
	Position = UDim2.fromScale(0, 0.88),
	Parent = menuScreen,
})
local tourneyBtn = button("TOURNAMENT", COLORS.magenta, {
	Size = UDim2.fromScale(0.13, 0.1),
	Position = UDim2.fromScale(0.14, 0.88),
	Parent = menuScreen,
})
local evoBtn = button("EVOLUTION", COLORS.yellow, {
	Size = UDim2.fromScale(0.13, 0.1),
	Position = UDim2.fromScale(0.28, 0.88),
	Parent = menuScreen,
})
local buildBtn = button("BUILD A BOT", COLORS.cyan, {
	Size = UDim2.fromScale(0.13, 0.1),
	Position = UDim2.fromScale(0.42, 0.88),
	Parent = menuScreen,
})
local closeMenuBtn = button("X BACK TO ARENA", COLORS.red, {
	Size = UDim2.fromScale(0.22, 0.07),
	Position = UDim2.fromScale(0.78, 0),
	Parent = menuScreen,
})

-- Payoff matrix panel
local matrixPanel = new("Frame", {
	Size = UDim2.fromScale(0.42, 0.5),
	Position = UDim2.fromScale(0.58, 0.09),
	BackgroundColor3 = COLORS.panel,
	Parent = menuScreen,
}, {
	new("UIStroke", { Color = COLORS.dim, Thickness = 2 }),
})
label({
	Text = "PAYOFF MATRIX (YOU / THEM)",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(1, 0.14),
	MaxText = 28,
	Parent = matrixPanel,
})
local grid = new("Frame", {
	Size = UDim2.fromScale(0.94, 0.62),
	Position = UDim2.fromScale(0.03, 0.16),
	BackgroundTransparency = 1,
	Parent = matrixPanel,
}, {
	new("UIGridLayout", {
		CellSize = UDim2.fromScale(0.32, 0.31),
		CellPadding = UDim2.fromScale(0.01, 0.02),
		SortOrder = Enum.SortOrder.LayoutOrder,
	}),
})
local P = Config.PAYOFF
local cells = {
	{ "", COLORS.dim },
	{ "THEM: C", COLORS.green },
	{ "THEM: D", COLORS.red },
	{ "YOU: C", COLORS.green },
	{ P.C.C .. " / " .. P.C.C, COLORS.green },
	{ P.C.D .. " / " .. P.D.C, COLORS.dim },
	{ "YOU: D", COLORS.red },
	{ P.D.C .. " / " .. P.C.D, COLORS.dim },
	{ P.D.D .. " / " .. P.D.D, COLORS.yellow },
}
for i, c in ipairs(cells) do
	label({ Text = c[1], TextColor3 = c[2], LayoutOrder = i, MaxText = 30, Parent = grid })
end
label({
	Text = "NASH EQUILIBRIUM: (D,D)\nPARETO OPTIMAL: (C,C)",
	TextColor3 = COLORS.cyan,
	Size = UDim2.fromScale(1, 0.2),
	Position = UDim2.fromScale(0, 0.79),
	MaxText = 22,
	Parent = matrixPanel,
})

label({
	Text = "EACH ROUND, BOTH PLAYERS SECRETLY PICK COOPERATE OR DEFECT.\n"
		.. "NOBODY KNOWS WHEN THE MATCH ENDS.\n"
		.. "KEYS: [C] COOPERATE  [D] DEFECT",
	TextColor3 = COLORS.dim,
	Size = UDim2.fromScale(0.42, 0.36),
	Position = UDim2.fromScale(0.58, 0.62),
	MaxText = 22,
	Parent = menuScreen,
})

---------------------------------------------------------------------------
-- GAME SCREEN
---------------------------------------------------------------------------
local opponentLabel = label({
	Text = "VS ???",
	TextColor3 = COLORS.magenta,
	Size = UDim2.fromScale(1, 0.08),
	Parent = gameScreen,
})
local roundLabel = label({
	Text = "ROUND 1",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(1, 0.06),
	Position = UDim2.fromScale(0, 0.09),
	MaxText = 30,
	Parent = gameScreen,
})
local youScore = label({
	Text = "YOU 0",
	TextColor3 = COLORS.cyan,
	Size = UDim2.fromScale(0.45, 0.1),
	Position = UDim2.fromScale(0, 0.17),
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxText = 56,
	Parent = gameScreen,
})
local botScore = label({
	Text = "0 BOT",
	TextColor3 = COLORS.magenta,
	Size = UDim2.fromScale(0.45, 0.1),
	Position = UDim2.fromScale(0.55, 0.17),
	TextXAlignment = Enum.TextXAlignment.Right,
	MaxText = 56,
	Parent = gameScreen,
})
local resultLabel = label({
	Text = "MAKE YOUR MOVE",
	Size = UDim2.fromScale(1, 0.14),
	Position = UDim2.fromScale(0, 0.3),
	MaxText = 40,
	Parent = gameScreen,
})

-- History strip: top row = you, bottom row = bot
label({ Text = "YOU", TextColor3 = COLORS.cyan, Size = UDim2.fromScale(0.08, 0.05), Position = UDim2.fromScale(0, 0.47), MaxText = 20, Parent = gameScreen })
label({ Text = "BOT", TextColor3 = COLORS.magenta, Size = UDim2.fromScale(0.08, 0.05), Position = UDim2.fromScale(0, 0.53), MaxText = 20, Parent = gameScreen })
local strip = new("Frame", {
	Size = UDim2.fromScale(0.9, 0.11),
	Position = UDim2.fromScale(0.09, 0.47),
	BackgroundTransparency = 1,
	ClipsDescendants = true,
	Parent = gameScreen,
}, {
	new("UIListLayout", {
		FillDirection = Enum.FillDirection.Horizontal,
		Padding = UDim.new(0, 4),
		SortOrder = Enum.SortOrder.LayoutOrder,
	}),
})

local MAX_STRIP = 25
local function addHistory(round, myMove, theirMove)
	local col = new("Frame", {
		Size = UDim2.new(0.035, 0, 1, 0),
		BackgroundTransparency = 1,
		LayoutOrder = round,
		Parent = strip,
	})
	for row, m in ipairs({ myMove, theirMove }) do
		label({
			Text = m,
			TextColor3 = COLORS.bg,
			BackgroundTransparency = 0,
			BackgroundColor3 = (m == "C") and COLORS.green or COLORS.red,
			Size = UDim2.fromScale(1, 0.46),
			Position = UDim2.fromScale(0, (row - 1) * 0.54),
			MaxText = 20,
			Parent = col,
		})
	end
	local cols = strip:GetChildren()
	local frames = {}
	for _, c in ipairs(cols) do
		if c:IsA("Frame") then
			table.insert(frames, c)
		end
	end
	if #frames > MAX_STRIP then
		table.sort(frames, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		frames[1]:Destroy()
	end
end

local function clearHistory()
	for _, c in ipairs(strip:GetChildren()) do
		if c:IsA("Frame") then
			c:Destroy()
		end
	end
end

local coopBtn = button("COOPERATE [C]", COLORS.green, {
	Size = UDim2.fromScale(0.44, 0.2),
	Position = UDim2.fromScale(0.03, 0.65),
	Parent = gameScreen,
})
local defectBtn = button("DEFECT [D]", COLORS.red, {
	Size = UDim2.fromScale(0.44, 0.2),
	Position = UDim2.fromScale(0.53, 0.65),
	Parent = gameScreen,
})
local walkAwayBtn = button("WALK AWAY", COLORS.dim, {
	Size = UDim2.fromScale(0.16, 0.07),
	Position = UDim2.fromScale(0.84, 0),
	Parent = gameScreen,
})
local hint = label({
	Text = "",
	TextColor3 = COLORS.dim,
	Size = UDim2.fromScale(1, 0.06),
	Position = UDim2.fromScale(0, 0.9),
	MaxText = 22,
	Parent = gameScreen,
})

---------------------------------------------------------------------------
-- RESULT SCREEN
---------------------------------------------------------------------------
local resultTitle = label({ Text = "GAME OVER", TextColor3 = COLORS.yellow, Size = UDim2.fromScale(1, 0.1), MaxText = 60, Parent = resultScreen })
local resultBody = label({
	Text = "",
	Size = UDim2.fromScale(1, 0.4),
	Position = UDim2.fromScale(0, 0.12),
	MaxText = 30,
	Parent = resultScreen,
})
local brainLabel = label({
	Text = "",
	TextColor3 = COLORS.cyan,
	Size = UDim2.fromScale(1, 0.3),
	Position = UDim2.fromScale(0, 0.53),
	MaxText = 22,
	Font = Enum.Font.Code,
	Parent = resultScreen,
})
local backBtn1 = button("CONTINUE?", COLORS.green, {
	Size = UDim2.fromScale(0.3, 0.1),
	Position = UDim2.fromScale(0.35, 0.87),
	Parent = resultScreen,
})

---------------------------------------------------------------------------
-- TOURNAMENT SCREEN
---------------------------------------------------------------------------
label({
	Text = "AXELROD TOURNAMENT - " .. Config.TOURNAMENT_ROUNDS .. " ROUNDS PER MATCH",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(1, 0.08),
	MaxText = 36,
	Parent = tourneyScreen,
})
local board = new("Frame", {
	Size = UDim2.fromScale(0.8, 0.72),
	Position = UDim2.fromScale(0.1, 0.11),
	BackgroundTransparency = 1,
	Parent = tourneyScreen,
}, {
	new("UIListLayout", { Padding = UDim.new(0.005, 0), SortOrder = Enum.SortOrder.LayoutOrder }),
})
local backBtn2 = button("BACK", COLORS.green, {
	Size = UDim2.fromScale(0.3, 0.1),
	Position = UDim2.fromScale(0.35, 0.87),
	Parent = tourneyScreen,
})

---------------------------------------------------------------------------
-- EVOLUTION SCREEN
---------------------------------------------------------------------------
local EVO_HISTORY = Config.EVOLUTION.HISTORY
local HUMANS = Config.EVOLUTION.HUMANS

local speciesColors = {} -- filled from server snapshots (player-built bots have their own colours)
local function speciesColor(name)
	local c = speciesColors[name] or Config.SPECIES_COLORS[name]
	return c and Color3.fromRGB(c[1], c[2], c[3]) or COLORS.dim
end

local evoHeader = label({
	Text = "EVOLUTION",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(1, 0.06),
	MaxText = 32,
	Parent = evoScreen,
})
local eraBlurb = label({
	Text = "",
	TextColor3 = COLORS.cyan,
	Size = UDim2.fromScale(1, 0.045),
	Position = UDim2.fromScale(0, 0.065),
	MaxText = 22,
	Parent = evoScreen,
})

local function progressBar(y, color, text)
	local frame = new("Frame", {
		Size = UDim2.fromScale(0.62, 0.04),
		Position = UDim2.fromScale(0, y),
		BackgroundColor3 = COLORS.panel,
		Parent = evoScreen,
	}, {
		new("UIStroke", { Color = color, Thickness = 2 }),
	})
	local fill = new("Frame", {
		Size = UDim2.fromScale(0, 1),
		BackgroundColor3 = color,
		BorderSizePixel = 0,
		Parent = frame,
	})
	label({
		Text = text,
		TextColor3 = Color3.new(1, 1, 1),
		TextStrokeTransparency = 0,
		Size = UDim2.fromScale(1, 1),
		ZIndex = 2,
		MaxText = 18,
		Parent = frame,
	})
	return fill
end
local genFill = progressBar(0.12, COLORS.green, "NEXT GENERATION")
local eraFill = progressBar(0.175, COLORS.magenta, "ERA PROGRESS")

-- Stacked area graph: each column is one generation, each colour band a species
local graphFrame = new("Frame", {
	Size = UDim2.fromScale(0.62, 0.48),
	Position = UDim2.fromScale(0, 0.235),
	BackgroundColor3 = COLORS.panel,
	ClipsDescendants = true,
	Parent = evoScreen,
}, {
	new("UIStroke", { Color = COLORS.dim, Thickness = 2 }),
})
local graph = new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Parent = graphFrame })
label({
	Text = "<- PAST                POPULATION SHARE                NOW ->",
	TextColor3 = COLORS.dim,
	Size = UDim2.fromScale(0.62, 0.03),
	Position = UDim2.fromScale(0, 0.72),
	MaxText = 16,
	Parent = evoScreen,
})

-- Legend, sorted by share
local legend = new("ScrollingFrame", {
	Size = UDim2.fromScale(0.36, 0.6),
	Position = UDim2.fromScale(0.64, 0.12),
	BackgroundTransparency = 1,
	BorderSizePixel = 0,
	ScrollBarThickness = 4,
	AutomaticCanvasSize = Enum.AutomaticSize.Y,
	CanvasSize = UDim2.new(),
	Parent = evoScreen,
}, {
	new("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0.005, 0) }),
})
local legendRows = {}
local function legendRow(name)
	local row = new("Frame", { Size = UDim2.new(1, -6, 0, 24), BackgroundTransparency = 1, Parent = legend })
	new("Frame", {
		Size = UDim2.fromScale(0.05, 0.7),
		Position = UDim2.fromScale(0, 0.15),
		BackgroundColor3 = speciesColor(name),
		BorderSizePixel = 0,
		Parent = row,
	})
	local text = label({
		Text = "",
		Font = Enum.Font.Code,
		TextColor3 = speciesColor(name),
		TextXAlignment = Enum.TextXAlignment.Left,
		Size = UDim2.fromScale(0.93, 1),
		Position = UDim2.fromScale(0.07, 0),
		MaxText = 20,
		Parent = row,
	})
	legendRows[name] = { row = row, text = text }
	return legendRows[name]
end

local humanPanel = label({
	Text = "",
	TextColor3 = Color3.new(1, 1, 1),
	TextXAlignment = Enum.TextXAlignment.Left,
	Size = UDim2.fromScale(0.62, 0.14),
	Position = UDim2.fromScale(0, 0.76),
	MaxText = 20,
	Parent = evoScreen,
})
local eventFeed = label({
	Text = "",
	Font = Enum.Font.Code,
	TextColor3 = COLORS.yellow,
	TextXAlignment = Enum.TextXAlignment.Left,
	TextYAlignment = Enum.TextYAlignment.Top,
	Size = UDim2.fromScale(0.36, 0.2),
	Position = UDim2.fromScale(0.64, 0.73),
	MaxText = 16,
	Parent = evoScreen,
})
local ecoPlayBtn = button("PLAY THE ECOSYSTEM", COLORS.green, {
	Size = UDim2.fromScale(0.3, 0.075),
	Position = UDim2.fromScale(0, 0.92),
	Parent = evoScreen,
})
local evoBackBtn = button("BACK", COLORS.dim, {
	Size = UDim2.fromScale(0.15, 0.075),
	Position = UDim2.fromScale(0.32, 0.92),
	Parent = evoScreen,
})

local genTween = nil
local function renderEvolution(snap)
	if not snap then
		return
	end
	for i, name in ipairs(snap.species) do
		speciesColors[name] = snap.colors and snap.colors[i]
	end
	-- species that left (a player's bot whose creator left the server)
	local present = {}
	for _, name in ipairs(snap.species) do
		present[name] = true
	end
	for name, r in pairs(legendRows) do
		if not present[name] then
			r.row:Destroy()
			legendRows[name] = nil
		end
	end
	evoHeader.Text = string.format(
		"GENERATION %d  -  ERA %d/%d: %s  -  NOISE %s",
		snap.generation,
		snap.eraIndex,
		snap.eraCount,
		snap.eraName,
		pct(snap.noise)
	)
	eraBlurb.Text = snap.eraBlurb
	eraFill.Size = UDim2.fromScale(snap.eraProgress, 1)

	-- countdown to the next generation
	if genTween then
		genTween:Cancel()
	end
	local total = snap.generationSeconds
	genFill.Size = UDim2.fromScale(math.clamp(1 - snap.secondsToNext / total, 0, 1), 1)
	genTween = TweenService:Create(genFill, TweenInfo.new(snap.secondsToNext, Enum.EasingStyle.Linear), {
		Size = UDim2.fromScale(1, 1),
	})
	genTween:Play()

	-- stacked area graph, newest generation on the right
	graph:ClearAllChildren()
	local offset = EVO_HISTORY - #snap.history
	for k, shares in ipairs(snap.history) do
		local col = new("Frame", {
			Size = UDim2.fromScale(1 / EVO_HISTORY, 1),
			Position = UDim2.fromScale((offset + k - 1) / EVO_HISTORY, 0),
			BackgroundTransparency = 1,
			Parent = graph,
		})
		local cum = 0
		for i, name in ipairs(snap.species) do
			local share = shares[i] or 0
			if share > 0.002 then
				new("Frame", {
					Size = UDim2.fromScale(1, share),
					Position = UDim2.fromScale(0, 1 - cum - share),
					BackgroundColor3 = speciesColor(name),
					BorderSizePixel = 0,
					Parent = col,
				})
			end
			cum = cum + share
		end
	end

	-- legend, ranked by share, with the trend since last generation
	local prev = snap.history[#snap.history - 1]
	local order = {}
	for i = 1, #snap.species do
		order[i] = i
	end
	table.sort(order, function(a, b)
		return snap.shares[a] > snap.shares[b]
	end)
	for rank, i in ipairs(order) do
		local name = snap.species[i]
		local r = legendRows[name] or legendRow(name)
		r.row.LayoutOrder = rank
		local share = snap.shares[i]
		local trend = " "
		if prev and prev[i] then
			if share > prev[i] + 0.001 then
				trend = "+"
			elseif share < prev[i] - 0.001 then
				trend = "-"
			end
		end
		local shown = string.upper(name) .. ((name == HUMANS) and " (YOU)" or "")
		if share < Config.EVOLUTION.EXTINCT then
			r.text.Text = string.format("%-22s EXTINCT", shown)
		else
			r.text.Text = string.format("%-22s %3d%% %s", shown, math.floor(share * 100 + 0.5), trend)
		end
	end

	-- the human species
	local h = snap.human
	local trendWord = ""
	if h.fitnessAtEraStart and h.fitness > 0 then
		if h.fitness < h.fitnessAtEraStart - 0.05 then
			trendWord = "  THE WORLD IS ADAPTING TO YOU. CHANGE OR FADE."
		elseif h.fitness > h.fitnessAtEraStart + 0.05 then
			trendWord = "  YOUR STYLE IS THRIVING THIS ERA."
		end
	end
	humanPanel.Text = string.format(
		"HUMANS (EVERY PLAYER HERE) PLAY LIKE: %s\nCOOPERATE: FIRST MOVE %s | AFTER THEY C %s | AFTER THEY D %s\nSHARE %s | EARNING %.2f PTS/ROUND (POPULATION AVG %.2f)%s",
		string.upper(h.closest),
		pct(h.first),
		pct(h.afterC),
		pct(h.afterD),
		pct(h.share),
		h.fitness,
		snap.avgFitness,
		trendWord
	)
	eventFeed.Text = table.concat(snap.events, "\n")
end

---------------------------------------------------------------------------
-- BOT BUILDER SCREEN
---------------------------------------------------------------------------
label({
	Text = "BOT BUILDER - DESIGN A STRATEGY, THEN RELEASE IT INTO THE WORLD",
	TextColor3 = COLORS.yellow,
	Size = UDim2.fromScale(1, 0.07),
	MaxText = 30,
	Parent = builderScreen,
})
local nameBox = new("TextBox", {
	Text = "",
	PlaceholderText = "TYPE A NAME FOR YOUR BOT",
	PlaceholderColor3 = COLORS.dim,
	ClearTextOnFocus = false,
	Font = FONT,
	TextScaled = true,
	TextColor3 = COLORS.cyan,
	BackgroundColor3 = COLORS.panel,
	Size = UDim2.fromScale(0.5, 0.08),
	Position = UDim2.fromScale(0, 0.1),
	Parent = builderScreen,
}, {
	new("UIStroke", { Color = COLORS.cyan, Thickness = 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }),
	new("UITextSizeConstraint", { MaxTextSize = 30 }),
})

local design = { first = 1, afterC = 1, afterD = 0 } -- starts as Tit For Tat
local STEP = Config.BOT_BUILDER.STEP

local function builderRow(y, text)
	label({
		Text = text,
		TextXAlignment = Enum.TextXAlignment.Left,
		Size = UDim2.fromScale(0.3, 0.08),
		Position = UDim2.fromScale(0, y),
		MaxText = 22,
		Parent = builderScreen,
	})
end
builderRow(0.22, "FIRST MOVE")
builderRow(0.33, "IF THEY COOPERATED, CHANCE I COOPERATE")
builderRow(0.44, "IF THEY DEFECTED, CHANCE I COOPERATE")

local firstBtn = button("COOPERATE", COLORS.green, {
	Size = UDim2.fromScale(0.2, 0.08),
	Position = UDim2.fromScale(0.31, 0.22),
	Parent = builderScreen,
})
local function stepper(y, key)
	local minus = button("-", COLORS.red, { Size = UDim2.fromScale(0.05, 0.08), Position = UDim2.fromScale(0.31, y), Parent = builderScreen })
	local value = label({ Text = "", Size = UDim2.fromScale(0.09, 0.08), Position = UDim2.fromScale(0.365, y), MaxText = 30, Parent = builderScreen })
	local plus = button("+", COLORS.green, { Size = UDim2.fromScale(0.05, 0.08), Position = UDim2.fromScale(0.46, y), Parent = builderScreen })
	return minus, value, plus
end
local cMinus, cValue, cPlus = stepper(0.33, "afterC")
local dMinus, dValue, dPlus = stepper(0.44, "afterD")

-- one-click starting points
local presets = {
	{ "SAINT", 1, 1, 1 },
	{ "MIRROR", 1, 1, 0 },
	{ "FORGIVER", 1, 1, 0.3 },
	{ "SHARK", 0, 0, 0 },
	{ "TRICKSTER", 1, 0.8, 0.2 },
}
local presetButtons = {}
for i, p in ipairs(presets) do
	presetButtons[i] = button(p[1], COLORS.magenta, {
		Size = UDim2.fromScale(0.095, 0.065),
		Position = UDim2.fromScale((i - 1) * 0.103, 0.56),
		Parent = builderScreen,
	})
end

local preview = label({
	Text = "",
	TextColor3 = COLORS.cyan,
	TextXAlignment = Enum.TextXAlignment.Left,
	Size = UDim2.fromScale(0.45, 0.35),
	Position = UDim2.fromScale(0.55, 0.1),
	MaxText = 24,
	Parent = builderScreen,
})
local deployBtn = button("DEPLOY INTO THE ARENA", COLORS.green, {
	Size = UDim2.fromScale(0.3, 0.09),
	Position = UDim2.fromScale(0, 0.7),
	Parent = builderScreen,
})
local builderBack = button("BACK", COLORS.dim, {
	Size = UDim2.fromScale(0.12, 0.09),
	Position = UDim2.fromScale(0.32, 0.7),
	Parent = builderScreen,
})
local builderStatus = label({
	Text = "YOUR BOT WEARS YOUR AVATAR, STANDS IN THE OUTER RING, AND COMPETES IN THE EVOLUTION ECOSYSTEM.",
	TextColor3 = COLORS.dim,
	Size = UDim2.fromScale(1, 0.1),
	Position = UDim2.fromScale(0, 0.83),
	MaxText = 22,
	Parent = builderScreen,
})

local function refreshBuilder()
	firstBtn.Text = (design.first >= 0.5) and "COOPERATE" or "DEFECT"
	cValue.Text = pct(design.afterC)
	dValue.Text = pct(design.afterD)

	-- Live preview: who does it resemble, and how would it do in a tournament?
	local custom = Strategies.makeReactive("Your Bot", "", function()
		return design
	end)
	local entrants = { custom }
	for _, def in ipairs(Strategies.list) do
		table.insert(entrants, def)
	end
	local results = MatchEngine.runTournament(Config.PAYOFF, entrants, 100)
	local rank, avg = #results, 0
	for i, r in ipairs(results) do
		if r.name == "Your Bot" then
			rank, avg = i, r.avg
		end
	end
	preview.Text = string.format(
		"PLAYS LIKE: %s\n\nPREDICTED TOURNAMENT RANK:\n%d OF %d  (%.2f PTS/ROUND)\n\nNICE: %s\nRETALIATES: %s\nFORGIVES: %s",
		string.upper(Evolution.classifyReactive(design)),
		rank,
		#results,
		avg,
		(design.first >= 0.5 and design.afterC >= 0.8) and "YES" or "NO",
		(design.afterD <= 0.5) and "YES" or "NO",
		(design.afterD > 0 and design.afterD <= 0.5) and "YES" or ((design.afterD > 0.5) and "TOO MUCH" or "NEVER")
	)
end

local function nudge(key, delta)
	design[key] = math.clamp(math.floor((design[key] + delta) / STEP + 0.5) * STEP, 0, 1)
	refreshBuilder()
end
firstBtn.Activated:Connect(function()
	design.first = (design.first >= 0.5) and 0 or 1
	refreshBuilder()
end)
cMinus.Activated:Connect(function() nudge("afterC", -STEP) end)
cPlus.Activated:Connect(function() nudge("afterC", STEP) end)
dMinus.Activated:Connect(function() nudge("afterD", -STEP) end)
dPlus.Activated:Connect(function() nudge("afterD", STEP) end)
for i, p in ipairs(presets) do
	presetButtons[i].Activated:Connect(function()
		design.first, design.afterC, design.afterD = p[2], p[3], p[4]
		if nameBox.Text == "" then
			nameBox.Text = p[1]
		end
		refreshBuilder()
	end)
end

local deploying = false
deployBtn.Activated:Connect(function()
	if deploying then
		return
	end
	deploying = true
	builderStatus.Text = "DEPLOYING..."
	builderStatus.TextColor3 = COLORS.yellow
	local result = Remotes.CreateBot:InvokeServer(nameBox.Text, design.first, design.afterC, design.afterD)
	deploying = false
	if result and result.ok then
		builderStatus.Text = "DEPLOYED! " .. string.upper(result.name) .. " IS IN THE OUTER RING. GO CHALLENGE IT."
		builderStatus.TextColor3 = COLORS.green
	else
		builderStatus.Text = (result and result.error) or "SOMETHING WENT WRONG"
		builderStatus.TextColor3 = COLORS.red
	end
end)

---------------------------------------------------------------------------
-- ARENA HUD (shown while walking around)
---------------------------------------------------------------------------
hud = new("Frame", {
	Size = UDim2.fromScale(1, 1),
	BackgroundTransparency = 1,
	Visible = false,
	Parent = gui,
})
local hudTicker = label({
	Text = "",
	TextColor3 = COLORS.cyan,
	TextStrokeTransparency = 0,
	Size = UDim2.fromScale(0.6, 0.04),
	Position = UDim2.fromScale(0.2, 0.02),
	MaxText = 22,
	Parent = hud,
})
local hudMenuBtn = button("[M] MENU", COLORS.yellow, {
	Size = UDim2.fromScale(0.14, 0.06),
	Position = UDim2.fromScale(0.43, 0.88),
	Parent = hud,
})
label({
	Text = "WALK UP TO A BOT AND PRESS E TO CHALLENGE IT",
	TextColor3 = Color3.new(1, 1, 1),
	TextStrokeTransparency = 0,
	Size = UDim2.fromScale(0.6, 0.035),
	Position = UDim2.fromScale(0.2, 0.95),
	MaxText = 20,
	Parent = hud,
})
local toast = label({
	Text = "",
	TextColor3 = COLORS.yellow,
	TextStrokeTransparency = 0,
	Size = UDim2.fromScale(0.8, 0.05),
	Position = UDim2.fromScale(0.1, 0.08),
	ZIndex = 60,
	MaxText = 26,
	Parent = gui,
})
local toastId = 0
local function showToast(text)
	toastId += 1
	local id = toastId
	toast.Text = text
	flash(toast)
	task.delay(5, function()
		if toastId == id then
			toast.Text = ""
		end
	end)
end

local function updateHud(snap)
	if snap then
		hudTicker.Text = string.format(
			"GEN %d | %s | NOISE %s | LEADER: %s",
			snap.generation,
			snap.eraName,
			pct(snap.noise),
			string.upper(snap.leader)
		)
	end
end

---------------------------------------------------------------------------
-- LOGIC
---------------------------------------------------------------------------
local selected = nil
local returnScreen = menuScreen -- nil means "back to the arena"
local currentNpc = nil
local finalRound = false -- the server said this match is over; results are coming
local lastSubmitAt = 0
local strategyButtons = {}
local inMatch = false
local awaiting = false

local function selectStrategy(info)
	selected = info.name
	descLabel.Text = string.upper(info.description)
	for name, b in pairs(strategyButtons) do
		b:FindFirstChildOfClass("UIStroke").Color = (name == selected) and COLORS.yellow or COLORS.dim
	end
end

local strategies = Remotes:WaitForChild("GetStrategies"):InvokeServer()
for i, info in ipairs(strategies) do
	local b = button(string.upper(info.name), COLORS.green, { LayoutOrder = i, Parent = list })
	b:FindFirstChildOfClass("UIStroke").Color = COLORS.dim
	b.Activated:Connect(function()
		selectStrategy(info)
	end)
	strategyButtons[info.name] = b
end
selectStrategy(strategies[1])

local function setButtonsEnabled(on)
	coopBtn.Active = on
	defectBtn.Active = on
	coopBtn.TextTransparency = on and 0 or 0.6
	defectBtn.TextTransparency = on and 0 or 0.6
end

local function submit(move)
	if not inMatch or awaiting or finalRound then
		return
	end
	awaiting = true
	lastSubmitAt = os.clock()
	setButtonsEnabled(false)
	resultLabel.Text = "..."
	Remotes.SubmitMove:FireServer(move)
	-- safety net: never stay stuck waiting for a reply
	local sentAt = lastSubmitAt
	task.delay(4, function()
		if awaiting and inMatch and lastSubmitAt == sentAt then
			awaiting = false
			setButtonsEnabled(true)
			resultLabel.Text = "NO REPLY - TRY AGAIN"
		end
	end)
end

-- The bot you're facing talks in a chat bubble
local function botSays(text)
	local head = currentNpc and currentNpc.Parent and currentNpc:FindFirstChild("Head")
	if head then
		pcall(function()
			TextChatService:DisplayBubble(head, text)
		end)
	end
end

Remotes.RoundRejected.OnClientEvent:Connect(function(reason)
	if reason == "NOMATCH" then
		return -- the match just ended; MatchOver is on its way
	end
	awaiting = false
	setButtonsEnabled(true)
	resultLabel.Text = "MAKE YOUR MOVE"
end)

walkAwayBtn.Activated:Connect(function()
	if not inMatch then
		return
	end
	inMatch = false
	awaiting = false
	Remotes.QuitMatch:FireServer()
	botSays("COME BACK ANY TIME.")
	show(returnScreen)
end)

coopBtn.Activated:Connect(function()
	submit("C")
end)
defectBtn.Activated:Connect(function()
	submit("D")
end)
UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.M and not inMatch then
		if root.Visible then
			show(nil)
		else
			show(menuScreen)
		end
		return
	end
	if not gameScreen.Visible then
		return
	end
	if input.KeyCode == Enum.KeyCode.C then
		submit("C")
	elseif input.KeyCode == Enum.KeyCode.D then
		submit("D")
	end
end)

playBtn.Activated:Connect(function()
	if selected then
		returnScreen = menuScreen
		Remotes.StartMatch:FireServer(selected)
	end
end)

Remotes.MatchStarted.OnClientEvent:Connect(function(data)
	inMatch = true
	finalRound = false
	currentNpc = data.npc
	if data.fromWorld then
		returnScreen = nil
	end
	botSays("LET'S PLAY. COOPERATE... OR NOT?")
	awaiting = false
	clearHistory()
	opponentLabel.Text = "VS " .. string.upper(data.opponent)
	roundLabel.Text = "ROUND 1"
	youScore.Text = "YOU 0"
	botScore.Text = "0 BOT"
	resultLabel.Text = "MAKE YOUR MOVE"
	resultLabel.TextColor3 = COLORS.green
	if data.ecosystem then
		hint.Text = data.eraName .. " - NOISE " .. pct(data.noise) .. ": MOVES CAN COME OUT WRONG!"
	else
		hint.Text = "THE MATCH COULD END AFTER ANY ROUND..."
	end
	setButtonsEnabled(true)
	show(gameScreen)
end)

local OUTCOME_TEXT = {
	CC = { "BOTH COOPERATED! +%d", COLORS.green },
	CD = { "YOU GOT SUCKERED! +%d", COLORS.red },
	DC = { "YOU BETRAYED THEM! +%d", COLORS.yellow },
	DD = { "MUTUAL BETRAYAL. +%d", COLORS.dim },
}

Remotes.RoundResult.OnClientEvent:Connect(function(r)
	local o = OUTCOME_TEXT[r.playerMove .. r.botMove]
	resultLabel.Text = string.format(o[1], r.playerPoints)
	resultLabel.TextColor3 = o[2]
	if r.playerSlipped then
		resultLabel.Text = "NOISE! YOUR " .. r.intendedMove .. " CAME OUT AS " .. r.playerMove .. "\n" .. resultLabel.Text
	elseif r.botSlipped then
		resultLabel.Text = "NOISE! THE BOT'S MOVE SLIPPED\n" .. resultLabel.Text
	end
	flash(resultLabel)
	youScore.Text = "YOU " .. r.playerScore
	botScore.Text = r.botScore .. " BOT"
	roundLabel.Text = "ROUND " .. (r.round + 1)
	addHistory(r.round, r.playerMove, r.botMove)
	if r.botSlipped then
		botSays("OOPS! MY HAND SLIPPED.")
	elseif r.botMove == "C" then
		botSays(r.playerMove == "C" and "TOGETHER WE WIN." or "I TRUSTED YOU...")
	else
		botSays(r.playerMove == "C" and "SORRY, NOTHING PERSONAL." or "TWO CAN PLAY THIS GAME.")
	end
	awaiting = false
	if r.final then
		finalRound = true
		roundLabel.Text = "FINAL ROUND!"
		setButtonsEnabled(false)
	else
		setButtonsEnabled(true)
	end
end)

Remotes.MatchOver.OnClientEvent:Connect(function(s)
	inMatch = false
	local outcome = (s.playerScore > s.botScore) and "YOU WIN!"
		or ((s.playerScore < s.botScore) and "YOU LOSE" or "DRAW")
	resultTitle.Text = outcome
	resultTitle.TextColor3 = (s.playerScore >= s.botScore) and COLORS.green or COLORS.red
	if s.playerScore > s.botScore then
		botSays("WELL PLAYED.")
	elseif s.playerScore < s.botScore then
		botSays("BETTER LUCK NEXT TIME.")
	else
		botSays("A FAIR SPLIT.")
	end

	local lines = {
		"MATCH ENDED AFTER " .. s.rounds .. " ROUNDS",
		(s.wasMystery and "THE MYSTERY OPPONENT WAS: " or "OPPONENT: ") .. string.upper(s.opponent),
		"SCORE  YOU " .. s.playerScore .. "  -  " .. s.botScore .. " BOT",
		"COOPERATION  YOU " .. pct(s.playerCoop) .. "  /  BOT " .. pct(s.botCoop),
		s.verdict,
	}
	if s.ecosystemShare then
		table.insert(lines, 3, "THEIR SPECIES IS " .. pct(s.ecosystemShare) .. " OF THE POPULATION")
	end
	resultBody.Text = table.concat(lines, "\n")

	if s.policy then
		local b = { "Q-LEARNER BRAIN (SHARED BY THE WHOLE SERVER)", "LAST ROUND -> NEXT MOVE   Q(C)    Q(D)" }
		for _, row in ipairs(s.policy) do
			table.insert(b, string.format("%-5s -> %s            %6.2f  %6.2f", row.state, row.best, row.qC, row.qD))
		end
		brainLabel.Text = table.concat(b, "\n")
	else
		brainLabel.Text = ""
	end
	show(resultScreen)
end)

local tourneyBusy = false
tourneyBtn.Activated:Connect(function()
	if tourneyBusy then
		return
	end
	tourneyBusy = true
	tourneyBtn.Text = "SIMULATING..."
	local results = Remotes.RunTournament:InvokeServer()
	tourneyBtn.Text = "TOURNAMENT"
	tourneyBusy = false
	if not results then
		descLabel.Text = "TOURNAMENT COOLING DOWN. TRY AGAIN IN A FEW SECONDS."
		return
	end

	for _, c in ipairs(board:GetChildren()) do
		if c:IsA("TextLabel") then
			c:Destroy()
		end
	end
	local rowHeight = 1 / (#results + 1)
	for i, r in ipairs(results) do
		local color = (i == 1) and COLORS.yellow or ((i <= 3) and COLORS.green or COLORS.dim)
		label({
			Text = string.format("%2d. %-18s %.2f PTS/ROUND", i, string.upper(r.name), r.avg),
			TextColor3 = color,
			Font = Enum.Font.Code,
			TextXAlignment = Enum.TextXAlignment.Left,
			Size = UDim2.fromScale(1, rowHeight),
			LayoutOrder = i,
			MaxText = 28,
			Parent = board,
		})
	end
	show(tourneyScreen)
end)

backBtn1.Activated:Connect(function()
	if returnScreen == evoScreen then
		renderEvolution(Remotes.GetEvolution:InvokeServer())
	end
	show(returnScreen)
end)

evoBtn.Activated:Connect(function()
	renderEvolution(Remotes.GetEvolution:InvokeServer())
	show(evoScreen)
end)
evoBackBtn.Activated:Connect(function()
	show(menuScreen)
end)
closeMenuBtn.Activated:Connect(function()
	show(nil)
end)
hudMenuBtn.Activated:Connect(function()
	show(menuScreen)
end)
buildBtn.Activated:Connect(function()
	refreshBuilder()
	show(builderScreen)
end)
builderBack.Activated:Connect(function()
	show(menuScreen)
end)
Remotes.Notify.OnClientEvent:Connect(showToast)
ecoPlayBtn.Activated:Connect(function()
	returnScreen = evoScreen
	Remotes.StartMatch:FireServer("Ecosystem")
end)
Remotes.EvolutionUpdate.OnClientEvent:Connect(function(snap)
	updateHud(snap)
	if evoScreen.Visible then
		renderEvolution(snap)
	end
end)
backBtn2.Activated:Connect(function()
	show(menuScreen)
end)

updateHud(Remotes.GetEvolution:InvokeServer())
show(nil) -- start in the arena
showToast("WELCOME TO THE ARCADE. PRESS M FOR THE MENU.")
