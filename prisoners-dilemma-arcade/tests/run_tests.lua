-- Offline tests for the shared game-theory modules (run with any Lua 5.1+ interpreter):
--   lua tests/run_tests.lua
package.path = "./src/shared/?.lua;" .. package.path
math.randomseed(42)

local Config = require("GameConfig")
local Strategies = require("Strategies")
local Engine = require("MatchEngine")

local passed, failed = 0, 0
local function test(name, fn)
	local ok, err = pcall(fn)
	if ok then passed = passed + 1; print("  PASS  " .. name)
	else failed = failed + 1; print("  FAIL  " .. name .. ": " .. tostring(err)) end
end
local function eq(a, b, msg) if a ~= b then error((msg or "") .. " expected " .. tostring(b) .. ", got " .. tostring(a), 2) end end
local function bot(name) return Strategies.byName[name].new() end

print("Payoff matrix")
test("is a valid Prisoner's Dilemma (T > R > P > S, 2R > T + S)", function()
	local P = Config.PAYOFF
	local T, R, Pn, S = P.D.C, P.C.C, P.D.D, P.C.D
	assert(T > R and R > Pn and Pn > S, "ordering")
	assert(2 * R > T + S, "cooperation must beat alternating exploitation")
end)
test("(D,D) is the unique Nash equilibrium of the one-shot game", function()
	local P = Config.PAYOFF
	-- D strictly dominates C for any opponent move
	assert(P.D.C > P.C.C and P.D.D > P.C.D)
end)

print("Strategies")
test("Tit For Tat opens with C then mirrors", function()
	local s = bot("Tit For Tat")
	eq(s:choose({}, {}), "C")
	eq(s:choose({ "C" }, { "D" }), "D")
	eq(s:choose({ "C", "D" }, { "D", "C" }), "C")
end)
test("Grim Trigger never forgives", function()
	local s = bot("Grim Trigger")
	eq(s:choose({ "C", "C" }, { "D", "C" }), "D")
end)
test("Tit For Two Tats needs two defections", function()
	local s = bot("Tit For Two Tats")
	eq(s:choose({ "C" }, { "D" }), "C")
	eq(s:choose({ "C", "C" }, { "D", "D" }), "D")
end)
test("Pavlov: win-stay, lose-shift", function()
	local s = bot("Pavlov")
	eq(s:choose({ "C" }, { "C" }), "C") -- won with C -> stay
	eq(s:choose({ "C" }, { "D" }), "D") -- lost with C -> shift
	eq(s:choose({ "D" }, { "D" }), "C") -- lost with D -> shift
end)
test("TFT vs TFT cooperates every round", function()
	local a, b = Engine.playMatch(Config.PAYOFF, bot("Tit For Tat"), bot("Tit For Tat"), 100)
	eq(a, 300); eq(b, 300)
end)
test("Always Defect beats Always Cooperate head-to-head", function()
	local a, b = Engine.playMatch(Config.PAYOFF, bot("Always Defect"), bot("Always Cooperate"), 10)
	eq(a, 50); eq(b, 0)
end)
test("TFT never beats its opponent but never loses by more than T - S", function()
	local a, b = Engine.playMatch(Config.PAYOFF, bot("Tit For Tat"), bot("Always Defect"), 100)
	assert(b - a == Config.PAYOFF.D.C - Config.PAYOFF.C.D, "margin " .. (b - a))
end)

print("Q-Learner")
test("learns to cooperate with Tit For Tat", function()
	local brain = {}
	for _ = 1, 300 do
		Engine.playMatch(Config.PAYOFF, Strategies.QLearner.new(brain), bot("Tit For Tat"), 20)
	end
	local greedy = Strategies.QLearner.new(brain, { epsilon = 0 })
	local q = Engine.playMatch(Config.PAYOFF, greedy, bot("Tit For Tat"), 50)
	assert(q >= 140, "expected near-full cooperation (150), got " .. q)
end)
test("learns to defect against Always Cooperate", function()
	local brain = {}
	for _ = 1, 300 do
		Engine.playMatch(Config.PAYOFF, Strategies.QLearner.new(brain), bot("Always Cooperate"), 20)
	end
	local greedy = Strategies.QLearner.new(brain, { epsilon = 0 })
	local q = Engine.playMatch(Config.PAYOFF, greedy, bot("Always Cooperate"), 50)
	eq(q, 250, "should exploit a pure cooperator")
end)

print("Match rules")
test("hidden horizon respects MIN/MAX rounds", function()
	assert(not Engine.shouldEnd(Config, Config.MIN_ROUNDS - 1, 1.0))
	assert(Engine.shouldEnd(Config, Config.MAX_ROUNDS, 0.0))
	assert(Engine.shouldEnd(Config, Config.MIN_ROUNDS, 0.95))
	assert(not Engine.shouldEnd(Config, Config.MIN_ROUNDS, 0.5))
end)
test("rejects invalid moves", function()
	assert(Engine.isValidMove("C") and Engine.isValidMove("D"))
	assert(not Engine.isValidMove("X") and not Engine.isValidMove(nil) and not Engine.isValidMove(1))
end)

print("Tournament")
local results
test("round-robin produces a sorted leaderboard of every strategy", function()
	results = Engine.runTournament(Config.PAYOFF, Strategies.list, Config.TOURNAMENT_ROUNDS)
	eq(#results, #Strategies.list)
	for i = 2, #results do assert(results[i - 1].avg >= results[i].avg) end
end)
if results then
	print("\n  Sample leaderboard:")
	for i, r in ipairs(results) do print(string.format("   %2d. %-18s %.2f pts/round", i, r.name, r.avg)) end
end

print(string.format("\n%d passed, %d failed", passed, failed))
if failed > 0 then os.exit(1) end
