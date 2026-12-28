-- GameServer: authoritative match logic, the evolution ecosystem, the 3D arena and
-- player-built bots. The client only ever sends choices; the server decides everything.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("GameConfig"))
local Strategies = require(Shared:WaitForChild("Strategies"))
local MatchEngine = require(Shared:WaitForChild("MatchEngine"))
local Evolution = require(Shared:WaitForChild("Evolution"))
local World = require(script.Parent:WaitForChild("World"))

local EVO = Config.EVOLUTION
local BUILDER = Config.BOT_BUILDER

-- Remotes -----------------------------------------------------------------
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
remotes.Parent = ReplicatedStorage

local function makeRemote(className, name)
	local r = Instance.new(className)
	r.Name = name
	r.Parent = remotes
	return r
end

local StartMatch = makeRemote("RemoteEvent", "StartMatch")
local SubmitMove = makeRemote("RemoteEvent", "SubmitMove")
local QuitMatch = makeRemote("RemoteEvent", "QuitMatch")
local MatchStarted = makeRemote("RemoteEvent", "MatchStarted")
local RoundResult = makeRemote("RemoteEvent", "RoundResult")
local RoundRejected = makeRemote("RemoteEvent", "RoundRejected")
local MatchOver = makeRemote("RemoteEvent", "MatchOver")
local Notify = makeRemote("RemoteEvent", "Notify")
local GetStrategies = makeRemote("RemoteFunction", "GetStrategies")
local RunTournament = makeRemote("RemoteFunction", "RunTournament")
local GetEvolution = makeRemote("RemoteFunction", "GetEvolution")
local EvolutionUpdate = makeRemote("RemoteEvent", "EvolutionUpdate")
local CreateBot = makeRemote("RemoteFunction", "CreateBot")

-- State -------------------------------------------------------------------
local MYSTERY = "Mystery"
local ECOSYSTEM = "Ecosystem"
local sharedBrain = {} -- the Q-Learner's Q-table, shared by every match on this server
local matches = {} -- [player] = match state
local lastMoveTime = {} -- [player] = os.clock()
local lastTournament = {} -- [player] = os.clock()
local lastDeploy = {} -- [player] = os.clock()
local customBots = {} -- [userId] = { def, bot, slot }
local botsByName = {} -- [species name] = world bot (built-in and custom)
local rng = Random.new()

for _, def in ipairs(Strategies.list) do
	def.color = Config.SPECIES_COLORS[def.name]
end

-- Evolution ecosystem ----------------------------------------------------
-- Every player's real choices feed one shared model of "how humans play",
-- which competes in the ecosystem as its own species.
local humanProfile = Evolution.newProfile()
local humansDef = Strategies.makeReactive(EVO.HUMANS, "Every player on this server, modelled from their real moves.", function()
	return Evolution.profileProbs(humanProfile)
end)
humansDef.color = Config.SPECIES_COLORS[EVO.HUMANS]

local species = {}
for _, def in ipairs(Strategies.list) do
	table.insert(species, def)
end
table.insert(species, humansDef)

local ecosystem = Evolution.new({
	species = species,
	engine = MatchEngine,
	payoff = Config.PAYOFF,
	config = EVO,
})
local nextGenerationAt = os.clock() + EVO.GENERATION_SECONDS
local humanFitnessAtEraStart = nil

local function findDef(name)
	if Strategies.byName[name] then
		return Strategies.byName[name]
	end
	for _, c in pairs(customBots) do
		if c.def.name == name then
			return c.def
		end
	end
	return nil
end

local function evolutionSnapshot()
	local snap = ecosystem:snapshot()
	local probs = Evolution.profileProbs(humanProfile)
	local hi = ecosystem:indexOf(EVO.HUMANS)
	if snap.eraProgress == 0 or humanFitnessAtEraStart == nil then
		humanFitnessAtEraStart = ecosystem.fitness[hi]
	end
	snap.secondsToNext = math.max(0, nextGenerationAt - os.clock())
	snap.generationSeconds = EVO.GENERATION_SECONDS
	snap.human = {
		first = probs.first,
		afterC = probs.afterC,
		afterD = probs.afterD,
		closest = Evolution.classifyReactive(probs),
		share = ecosystem.shares[hi],
		fitness = ecosystem.fitness[hi],
		fitnessAtEraStart = humanFitnessAtEraStart,
	}
	return snap
end

-- Push the ecosystem state into the 3D world: bot sizes, ghosts, the big sign
local function refreshWorld(snap)
	for i, name in ipairs(snap.species) do
		local bot = botsByName[name]
		if bot then
			World.setShare(bot, snap.shares[i], snap.shares[i] < EVO.EXTINCT)
		end
	end
	World.setSign(string.format(
		"GEN %d - %s - NOISE %d%%\nLEADER: %s",
		snap.generation,
		snap.eraName,
		math.floor(snap.noise * 100 + 0.5),
		string.upper(snap.leader)
	))
end

local function broadcastEvolution()
	local snap = evolutionSnapshot()
	refreshWorld(snap)
	EvolutionUpdate:FireAllClients(snap)
end

GetEvolution.OnServerInvoke = function()
	return evolutionSnapshot()
end

-- Matches -----------------------------------------------------------------
local function setFrozen(player, frozen)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.WalkSpeed = frozen and 0 or 16
		humanoid.JumpPower = frozen and 0 or 50
	end
end

local function endMatch(player)
	local match = matches[player]
	matches[player] = nil
	setFrozen(player, false)
	if match and match.bot and match.bot.model.Parent then
		World.standOnPad(match.bot)
	end
end

local function beginMatch(player, def, opts)
	opts = opts or {}
	if matches[player] then
		endMatch(player)
	end

	local agent
	if def == Strategies.QLearner then
		agent = def.new(sharedBrain)
	else
		agent = def.new()
	end

	local bot = opts.bot
	matches[player] = {
		def = def,
		agent = agent,
		mystery = opts.mystery or false,
		ecosystem = opts.ecosystem or false,
		noise = opts.noise or 0,
		bot = bot,
		playerHist = {},
		botHist = {},
		playerScore = 0,
		botScore = 0,
		round = 0,
	}

	-- In the arena: the player stands still and the bot turns to face them
	if bot then
		setFrozen(player, true)
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if root then
			World.standOnPad(bot, root.Position)
		end
	end

	MatchStarted:FireClient(player, {
		opponent = opts.mystery and "???" or def.name,
		ecosystem = opts.ecosystem or false,
		noise = opts.noise or 0,
		eraName = opts.ecosystem and (ecosystem:eraInfo()).name or nil,
		npc = bot and bot.model or nil,
		fromWorld = bot ~= nil,
	})
end

local function attachPrompt(bot)
	bot.prompt.Triggered:Connect(function(player)
		if matches[player] then
			return -- already busy
		end
		beginMatch(player, bot.def, { bot = bot })
	end)
end

-- Arena -------------------------------------------------------------------
World.build(Config)
for i, def in ipairs(Strategies.list) do
	local bot = World.spawnBot(def, { radius = Config.WORLD.INNER_RADIUS, index = i, count = #Strategies.list })
	botsByName[def.name] = bot
	attachPrompt(bot)
end
refreshWorld(evolutionSnapshot())

task.spawn(function()
	while true do
		task.wait(EVO.GENERATION_SECONDS)
		Evolution.decayProfile(humanProfile, EVO.HUMAN_MEMORY)
		ecosystem:step()
		nextGenerationAt = os.clock() + EVO.GENERATION_SECONDS
		broadcastEvolution()
	end
end)

-- Player-built bots -------------------------------------------------------
local function removeCustomBot(userId)
	local c = customBots[userId]
	if not c then
		return
	end
	customBots[userId] = nil
	botsByName[c.def.name] = nil
	ecosystem:removeSpecies(c.def.name)
	World.removeBot(c.bot)
end

local function freeSlot()
	local used = {}
	for _, c in pairs(customBots) do
		used[c.slot] = true
	end
	for slot = 1, Config.WORLD.CUSTOM_SLOTS do
		if not used[slot] then
			return slot
		end
	end
	return nil
end

local function snapProbability(x)
	if type(x) ~= "number" or x ~= x then
		return nil
	end
	return math.clamp(math.floor(x / BUILDER.STEP + 0.5) * BUILDER.STEP, 0, 1)
end

CreateBot.OnServerInvoke = function(player, rawName, first, afterC, afterD)
	local now = os.clock()
	if lastDeploy[player] and now - lastDeploy[player] < BUILDER.COOLDOWN then
		return { ok = false, error = "WAIT A FEW SECONDS BEFORE DEPLOYING AGAIN" }
	end
	if type(rawName) ~= "string" then
		return { ok = false, error = "GIVE YOUR BOT A NAME" }
	end
	local name = rawName:gsub("^%s+", ""):gsub("%s+$", "")
	if #name == 0 or #name > BUILDER.MAX_NAME then
		return { ok = false, error = "NAME MUST BE 1-" .. BUILDER.MAX_NAME .. " CHARACTERS" }
	end
	local profile = { first = snapProbability(first), afterC = snapProbability(afterC), afterD = snapProbability(afterD) }
	if not (profile.first and profile.afterC and profile.afterD) then
		return { ok = false, error = "INVALID STRATEGY" }
	end

	-- Roblox requires filtering any player text that other players will see
	local ok, filtered = pcall(function()
		return TextService:FilterStringAsync(name, player.UserId):GetNonChatStringForBroadcastAsync()
	end)
	if not ok then
		return { ok = false, error = "NAME CHECK FAILED, TRY AGAIN" }
	end
	lastDeploy[player] = now

	removeCustomBot(player.UserId)
	local slot = freeSlot()
	if not slot then
		return { ok = false, error = "THE ARENA IS FULL" }
	end

	local speciesName = string.upper(filtered) .. " (" .. player.DisplayName .. ")"
	if findDef(speciesName) then
		speciesName = speciesName .. " " .. slot
	end
	local def = Strategies.makeReactive(speciesName, "Built by " .. player.DisplayName, function()
		return profile
	end)
	def.color = BUILDER.PALETTE[slot]
	def.custom = true

	ecosystem:addSpecies(def, BUILDER.START_SHARE)
	local bot = World.spawnBot(def, {
		radius = Config.WORLD.OUTER_RADIUS,
		index = slot,
		count = Config.WORLD.CUSTOM_SLOTS,
		userId = player.UserId,
		subtitle = "BUILT BY " .. string.upper(player.DisplayName),
	})
	attachPrompt(bot)
	customBots[player.UserId] = { def = def, bot = bot, slot = slot }
	botsByName[speciesName] = bot

	broadcastEvolution()
	Notify:FireAllClients(string.upper(player.DisplayName) .. " DEPLOYED A NEW BOT: " .. string.upper(filtered))
	return { ok = true, name = speciesName, closest = Evolution.classifyReactive(profile) }
end

-- Leaderstats -------------------------------------------------------------
Players.PlayerAdded:Connect(function(player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	stats.Parent = player

	local score = Instance.new("IntValue")
	score.Name = "Points"
	score.Parent = stats

	local wins = Instance.new("IntValue")
	wins.Name = "Wins"
	wins.Parent = stats
end)

Players.PlayerRemoving:Connect(function(player)
	matches[player] = nil
	lastMoveTime[player] = nil
	lastTournament[player] = nil
	lastDeploy[player] = nil
	removeCustomBot(player.UserId)
	broadcastEvolution()
end)

-- Handlers ----------------------------------------------------------------
GetStrategies.OnServerInvoke = function()
	local out = {}
	for _, def in ipairs(Strategies.list) do
		table.insert(out, { name = def.name, description = def.description })
	end
	table.insert(out, { name = MYSTERY, description = "A hidden strategy. Figure out who you're playing!" })
	return out
end

StartMatch.OnServerEvent:Connect(function(player, strategyName)
	if type(strategyName) ~= "string" then
		return
	end
	if strategyName == ECOSYSTEM then
		-- opponent drawn from the CURRENT population, playing under this era's noise
		local def = ecosystem:sample(function()
			return rng:NextNumber()
		end, { [EVO.HUMANS] = true })
		beginMatch(player, def, { mystery = true, ecosystem = true, noise = (ecosystem:eraInfo()).noise })
	elseif strategyName == MYSTERY then
		beginMatch(player, Strategies.list[rng:NextInteger(1, #Strategies.list)], { mystery = true })
	else
		local def = findDef(strategyName)
		if def then
			beginMatch(player, def, {})
		end
	end
end)

QuitMatch.OnServerEvent:Connect(function(player)
	endMatch(player)
end)

SubmitMove.OnServerEvent:Connect(function(player, move)
	-- Always answer: a client waiting on a reply that never comes looks frozen
	local match = matches[player]
	if not match then
		RoundRejected:FireClient(player, "NOMATCH")
		return
	end
	if not MatchEngine.isValidMove(move) then
		RoundRejected:FireClient(player, "INVALID")
		return
	end
	local now = os.clock()
	if lastMoveTime[player] and now - lastMoveTime[player] < 0.05 then
		RoundRejected:FireClient(player, "TOOFAST")
		return
	end
	lastMoveTime[player] = now

	-- Feed the human behaviour model with what the player INTENDED
	Evolution.recordHuman(humanProfile, match.botHist[#match.botHist], move)

	-- The bot decides BEFORE seeing this round's player move (simultaneous game)
	local intendedMove = move
	local botMove = match.agent:choose(match.botHist, match.playerHist)

	-- Era noise (ecosystem matches only): a move can come out as the opposite
	local playerSlipped, botSlipped
	move, playerSlipped = MatchEngine.applyNoise(move, match.noise, rng:NextNumber())
	botMove, botSlipped = MatchEngine.applyNoise(botMove, match.noise, rng:NextNumber())

	local playerPts, botPts = MatchEngine.score(Config.PAYOFF, move, botMove)
	match.agent:observe(botMove, move, botPts)

	table.insert(match.playerHist, move)
	table.insert(match.botHist, botMove)
	match.playerScore += playerPts
	match.botScore += botPts
	match.round += 1

	local ended = MatchEngine.shouldEnd(Config, match.round, rng:NextNumber())

	RoundResult:FireClient(player, {
		round = match.round,
		playerMove = move,
		botMove = botMove,
		intendedMove = intendedMove,
		playerSlipped = playerSlipped,
		botSlipped = botSlipped,
		playerPoints = playerPts,
		botPoints = botPts,
		playerScore = match.playerScore,
		botScore = match.botScore,
		final = ended,
	})

	if ended then
		endMatch(player)

		local stats = player:FindFirstChild("leaderstats")
		if stats then
			stats.Points.Value += match.playerScore
			if match.playerScore > match.botScore then
				stats.Wins.Value += 1
			end
		end

		local playerCoop = MatchEngine.coopRate(match.playerHist)
		local botCoop = MatchEngine.coopRate(match.botHist)

		local summary = {
			opponent = match.def.name,
			wasMystery = match.mystery,
			rounds = match.round,
			playerScore = match.playerScore,
			botScore = match.botScore,
			playerCoop = playerCoop,
			botCoop = botCoop,
			verdict = MatchEngine.verdict(playerCoop, botCoop, match.playerScore, match.botScore),
		}
		if match.ecosystem then
			summary.ecosystemShare = ecosystem:shareOf(match.def.name)
		end
		if match.def == Strategies.QLearner then
			summary.policy = Strategies.QLearner.describePolicy(sharedBrain)
		end

		task.wait(0.8) -- let the last round animate first
		MatchOver:FireClient(player, summary)
	end
end)

RunTournament.OnServerInvoke = function(player)
	local now = os.clock()
	if lastTournament[player] and now - lastTournament[player] < Config.TOURNAMENT_COOLDOWN then
		return nil
	end
	lastTournament[player] = now
	-- Built-in strategies plus every player-built bot, all with fresh agents
	local entrants = {}
	for _, def in ipairs(Strategies.list) do
		table.insert(entrants, def)
	end
	for _, c in pairs(customBots) do
		table.insert(entrants, c.def)
	end
	return MatchEngine.runTournament(Config.PAYOFF, entrants, Config.TOURNAMENT_ROUNDS)
end
