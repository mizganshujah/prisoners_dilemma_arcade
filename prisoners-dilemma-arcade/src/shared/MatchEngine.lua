-- MatchEngine: pure game-theory logic (scoring, bot-vs-bot matches, tournaments).
-- No Roblox APIs, and no requires: dependencies are passed in, so it is easy to unit test.

local MatchEngine = {}

-- Returns points for (a, b) given moves a and b
function MatchEngine.score(payoff, moveA, moveB)
	return payoff[moveA][moveB], payoff[moveB][moveA]
end

function MatchEngine.isValidMove(move)
	return move == "C" or move == "D"
end

function MatchEngine.flip(move)
	return (move == "C") and "D" or "C"
end

-- Noise: with probability `noise`, a move comes out as the opposite of what was intended
-- (a misunderstanding, a typo, a bad day). Returns the actual move and whether it slipped.
function MatchEngine.applyNoise(move, noise, randomValue)
	if noise and noise > 0 and (randomValue or math.random()) < noise then
		return MatchEngine.flip(move), true
	end
	return move, false
end

-- Play two agents against each other for a fixed number of rounds.
-- Agents see (and learn from) the ACTUAL moves, so a slip looks like a real betrayal.
function MatchEngine.playMatch(payoff, agentA, agentB, rounds, noise)
	local histA, histB = {}, {}
	local scoreA, scoreB = 0, 0
	for _ = 1, rounds do
		local a = MatchEngine.applyNoise(agentA:choose(histA, histB), noise)
		local b = MatchEngine.applyNoise(agentB:choose(histB, histA), noise)
		local pa, pb = MatchEngine.score(payoff, a, b)
		agentA:observe(a, b, pa)
		agentB:observe(b, a, pb)
		histA[#histA + 1] = a
		histB[#histB + 1] = b
		scoreA = scoreA + pa
		scoreB = scoreB + pb
	end
	return scoreA, scoreB, histA, histB
end

-- Round-robin tournament: every strategy plays every other strategy once.
-- Returns a leaderboard sorted by average points per round.
function MatchEngine.runTournament(payoff, defs, rounds)
	local totals = {}
	for i = 1, #defs do
		totals[i] = { name = defs[i].name, total = 0, rounds = 0 }
	end
	for i = 1, #defs do
		for j = i + 1, #defs do
			local sa, sb = MatchEngine.playMatch(payoff, defs[i].new(), defs[j].new(), rounds)
			totals[i].total = totals[i].total + sa
			totals[j].total = totals[j].total + sb
			totals[i].rounds = totals[i].rounds + rounds
			totals[j].rounds = totals[j].rounds + rounds
		end
	end
	for _, t in ipairs(totals) do
		t.avg = (t.rounds > 0) and (t.total / t.rounds) or 0
	end
	table.sort(totals, function(x, y)
		return x.avg > y.avg
	end)
	return totals
end

function MatchEngine.coopRate(history)
	if #history == 0 then
		return 0
	end
	local c = 0
	for i = 1, #history do
		if history[i] == "C" then
			c = c + 1
		end
	end
	return c / #history
end

-- Decide whether the match ends after `round` (hidden horizon)
function MatchEngine.shouldEnd(config, round, randomValue)
	if round >= config.MAX_ROUNDS then
		return true
	end
	return round >= config.MIN_ROUNDS and randomValue > config.CONTINUE_PROB
end

-- A short "game theory lesson" based on how the match went
function MatchEngine.verdict(playerCoop, botCoop, playerScore, botScore)
	if playerCoop >= 0.8 and botCoop >= 0.8 then
		return "MUTUAL COOPERATION! YOU BOTH BEAT THE NASH EQUILIBRIUM."
	elseif playerCoop <= 0.2 and botCoop <= 0.2 then
		return "STUCK IN (D,D). THE NASH EQUILIBRIUM IS NOBODY'S FRIEND."
	elseif playerScore > botScore then
		return "YOU EXPLOITED THEIR TRUST. BUT WOULD IT WORK TWICE?"
	elseif playerScore < botScore then
		return "YOU GOT EXPLOITED. TRUST, BUT VERIFY."
	end
	return "A DEAD HEAT. EQUILIBRIUM ACHIEVED."
end

return MatchEngine
