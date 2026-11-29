-- GameServer: authoritative match logic. The client only sends "C" or "D";
-- the server picks the bot's move, scores the round, and decides when the match ends.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("GameConfig"))
local Strategies = require(Shared:WaitForChild("Strategies"))
local MatchEngine = require(Shared:WaitForChild("MatchEngine"))

-- Pure arcade-screen game: no avatars needed
Players.CharacterAutoLoads = false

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
local MatchStarted = makeRemote("RemoteEvent", "MatchStarted")
local RoundResult = makeRemote("RemoteEvent", "RoundResult")
local MatchOver = makeRemote("RemoteEvent", "MatchOver")
local GetStrategies = makeRemote("RemoteFunction", "GetStrategies")
local RunTournament = makeRemote("RemoteFunction", "RunTournament")

-- State -------------------------------------------------------------------
local MYSTERY = "Mystery"
local sharedBrain = {} -- the Q-Learner's Q-table, shared by every match on this server
local matches = {} -- [player] = match state
local lastMoveTime = {} -- [player] = os.clock()
local lastTournament = {} -- [player] = os.clock()
local rng = Random.new()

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

	local mystery = strategyName == MYSTERY
	local def
	if mystery then
		def = Strategies.list[rng:NextInteger(1, #Strategies.list)]
	else
		def = Strategies.byName[strategyName]
	end
	if not def then
		return
	end

	local agent
	if def == Strategies.QLearner then
		agent = def.new(sharedBrain)
	else
		agent = def.new()
	end

	matches[player] = {
		def = def,
		agent = agent,
		mystery = mystery,
		playerHist = {},
		botHist = {},
		playerScore = 0,
		botScore = 0,
		round = 0,
	}

	MatchStarted:FireClient(player, { opponent = mystery and "???" or def.name })
end)

SubmitMove.OnServerEvent:Connect(function(player, move)
	local match = matches[player]
	if not match or not MatchEngine.isValidMove(move) then
		return
	end

	-- simple rate limit
	local now = os.clock()
	if lastMoveTime[player] and now - lastMoveTime[player] < 0.15 then
		return
	end
	lastMoveTime[player] = now

	-- The bot decides BEFORE seeing this round's player move (simultaneous game)
	local botMove = match.agent:choose(match.botHist, match.playerHist)
	local playerPts, botPts = MatchEngine.score(Config.PAYOFF, move, botMove)
	match.agent:observe(botMove, move, botPts)

	table.insert(match.playerHist, move)
	table.insert(match.botHist, botMove)
	match.playerScore += playerPts
	match.botScore += botPts
	match.round += 1

	RoundResult:FireClient(player, {
		round = match.round,
		playerMove = move,
		botMove = botMove,
		playerPoints = playerPts,
		botPoints = botPts,
		playerScore = match.playerScore,
		botScore = match.botScore,
	})

	if MatchEngine.shouldEnd(Config, match.round, rng:NextNumber()) then
		matches[player] = nil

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
		if match.def == Strategies.QLearner then
			summary.policy = Strategies.QLearner.describePolicy(sharedBrain)
		end

		task.wait(0.6) -- let the last round animate first
		MatchOver:FireClient(player, summary)
	end
end)

RunTournament.OnServerInvoke = function(player)
	local now = os.clock()
	if lastTournament[player] and now - lastTournament[player] < Config.TOURNAMENT_COOLDOWN then
		return nil
	end
	lastTournament[player] = now
	-- Fresh agents (including a fresh Q-Learner) so the tournament is a fair comparison
	return MatchEngine.runTournament(Config.PAYOFF, Strategies.list, Config.TOURNAMENT_ROUNDS)
end
