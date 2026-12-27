-- Offline tests for the evolution ecosystem:  lua tests/evolution_tests.lua
package.path = "./src/shared/?.lua;" .. package.path
math.randomseed(7)

local Config = require("GameConfig")
local Strategies = require("Strategies")
local Engine = require("MatchEngine")
local Evolution = require("Evolution")

local passed, failed = 0, 0
local function test(name, fn)
	local ok, err = pcall(fn)
	if ok then passed = passed + 1; print("  PASS  " .. name)
	else failed = failed + 1; print("  FAIL  " .. name .. ": " .. tostring(err)) end
end

local function pick(names)
	local t = {}
	for _, n in ipairs(names) do t[#t + 1] = Strategies.byName[n] end
	return t
end

-- config with a single fixed era
local function cfg(noise, overrides)
	local c = {}
	for k, v in pairs(Config.EVOLUTION) do c[k] = v end
	c.ERAS = { { name = "TEST", noise = noise, generations = 1000, blurb = "" } }
	for k, v in pairs(overrides or {}) do c[k] = v end
	return c
end

local function world(names, noise, init, overrides)
	return Evolution.new({ species = pick(names), engine = Engine, payoff = Config.PAYOFF, config = cfg(noise, overrides), initialShares = init })
end

local function run(evo, gens) for _ = 1, gens do evo:step() end return evo end

print("Replicator dynamics")
test("population shares always sum to 1", function()
	local evo = run(world({ "Tit For Tat", "Always Defect", "Random" }, 0.05), 10)
	local s = 0
	for _, x in ipairs(evo.shares) do s = s + x end
	assert(math.abs(s - 1) < 1e-9, "sum " .. s)
end)

test("the exploiter rises, then collapses once its prey is gone", function()
	local evo = world({ "Always Cooperate", "Always Defect", "Tit For Tat" }, 0,
		{ ["Always Cooperate"] = 0.6, ["Always Defect"] = 0.2, ["Tit For Tat"] = 0.2 }, { MUTATION = 0 })
	local peak = evo:shareOf("Always Defect")
	for _ = 1, 60 do
		evo:step()
		peak = math.max(peak, evo:shareOf("Always Defect"))
	end
	assert(peak > 0.3, "Always Defect should boom first (peak " .. peak .. ")")
	assert(evo:shareOf("Always Defect") < 0.05, "then bust (final " .. evo:shareOf("Always Defect") .. ")")
	assert(evo:shareOf("Tit For Tat") > 0.5, "Tit For Tat inherits the world")
end)

test("a small cluster of Tit For Tat invades a world of defectors", function()
	local evo = run(world({ "Always Defect", "Tit For Tat" }, 0,
		{ ["Always Defect"] = 0.9, ["Tit For Tat"] = 0.1 }, { MUTATION = 0 }), 30)
	assert(evo:shareOf("Tit For Tat") > 0.9, "TFT share " .. evo:shareOf("Tit For Tat"))
end)

test("without noise, nice strategies take over from an even start", function()
	local evo = run(world({ "Always Cooperate", "Always Defect", "Tit For Tat", "Grim Trigger", "Joss", "Random" }, 0), 40)
	local nice = evo:shareOf("Always Cooperate") + evo:shareOf("Tit For Tat") + evo:shareOf("Grim Trigger")
	assert(nice > 0.8, "nice share " .. nice)
end)

test("with noise, Generous TFT out-survives plain Tit For Tat", function()
	local evo = run(world({ "Tit For Tat", "Generous TFT" }, 0.05, nil, { SAMPLES = 4, ROUNDS = 100, MUTATION = 0 }), 30)
	assert(evo:shareOf("Generous TFT") > 0.6, "GTFT share " .. evo:shareOf("Generous TFT"))
end)

test("mutation lets an extinct strategy come back", function()
	local evo = world({ "Tit For Tat", "Always Defect" }, 0, { ["Tit For Tat"] = 1, ["Always Defect"] = 0 })
	evo:step()
	assert(evo:shareOf("Always Defect") > 0, "mutants should appear")
end)

test("eras advance and loop as time passes", function()
	local c = cfg(0)
	c.ERAS = { { name = "A", noise = 0, generations = 2, blurb = "" }, { name = "B", noise = 0.1, generations = 2, blurb = "" } }
	local evo = Evolution.new({ species = pick({ "Tit For Tat", "Random" }), engine = Engine, payoff = Config.PAYOFF, config = c })
	local seen = {}
	for _ = 1, 5 do local e = evo:eraInfo(); seen[#seen + 1] = e.name; evo:step() end
	assert(table.concat(seen) == "AABBA", table.concat(seen))
end)

test("weighted sampling respects exclusions", function()
	local evo = world({ "Tit For Tat", "Random" }, 0)
	for _ = 1, 50 do
		assert(evo:sample(math.random, { ["Random"] = true }).name == "Tit For Tat")
	end
end)

test("a player-built species can join and leave", function()
	local evo = run(world({ "Tit For Tat", "Always Defect" }, 0), 3)
	local custom = Strategies.makeReactive("Custom", "", function() return { first = 1, afterC = 1, afterD = 0.3 } end)
	evo:addSpecies(custom, 0.1)
	assert(math.abs(evo:shareOf("Custom") - 0.1) < 1e-9, "starts at 10%")
	evo:step()
	assert(#evo.history[#evo.history] == 3, "history tracks the new species")
	assert(evo:removeSpecies("Custom"), "removed")
	local s = 0
	for _, x in ipairs(evo.shares) do s = s + x end
	assert(math.abs(s - 1) < 1e-9 and #evo.species == 2, "population renormalised")
	for _, h in ipairs(evo.history) do assert(#h == 2, "history trimmed") end
end)

print("Human model")
test("records and classifies a Tit For Tat-like player", function()
	local p = Evolution.newProfile()
	Evolution.recordHuman(p, nil, "C")
	for _ = 1, 20 do Evolution.recordHuman(p, "C", "C"); Evolution.recordHuman(p, "D", "D") end
	local eq = Evolution.classifyReactive(Evolution.profileProbs(p))
	assert(eq == "Tit For Tat", eq)
end)
test("decay forgets old habits", function()
	local p = Evolution.newProfile()
	for _ = 1, 50 do Evolution.recordHuman(p, "C", "D") end
	local before = Evolution.profileProbs(p).afterC
	for _ = 1, 40 do Evolution.decayProfile(p, 0.85) end
	local after = Evolution.profileProbs(p).afterC
	assert(before < 0.05 and after > 0.4, before .. " -> " .. after)
end)
test("an always-defecting human species gets out-competed by retaliators", function()
	local defector = Strategies.makeReactive("Humans", "", function() return { first = 0, afterC = 0, afterD = 0 } end)
	local species = pick({ "Always Cooperate", "Tit For Tat", "Grim Trigger" })
	species[#species + 1] = defector
	local evo = Evolution.new({ species = species, engine = Engine, payoff = Config.PAYOFF, config = cfg(0) })
	local peak = 0
	for _ = 1, 50 do evo:step(); peak = math.max(peak, evo:shareOf("Humans")) end
	assert(evo:shareOf("Humans") < peak / 2, "peak " .. peak .. " final " .. evo:shareOf("Humans"))
end)

print("\nFull ecosystem, all eras (sample run):")
local species = {}
for _, d in ipairs(Strategies.list) do species[#species + 1] = d end
local evo = Evolution.new({ species = species, engine = Engine, payoff = Config.PAYOFF, config = Config.EVOLUTION })
for g = 1, 48 do
	evo:step()
	if g % 12 == 0 then
		local s = evo:snapshot()
		local rows = {}
		for i, name in ipairs(s.species) do rows[#rows + 1] = { name, s.shares[i] } end
		table.sort(rows, function(a, b) return a[2] > b[2] end)
		print(string.format("  end of %-15s top: %s %d%%, %s %d%%, %s %d%%", evo.eras[g / 12].name,
			rows[1][1], math.floor(rows[1][2] * 100), rows[2][1], math.floor(rows[2][2] * 100), rows[3][1], math.floor(rows[3][2] * 100)))
	end
end
for i = #evo.events, 1, -1 do print("   " .. evo.events[i]) end

print(string.format("\n%d passed, %d failed", passed, failed))
if failed > 0 then os.exit(1) end
