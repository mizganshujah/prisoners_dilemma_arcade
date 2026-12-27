-- Evolution: Axelrod's "ecological" tournament, running continuously as time passes.
--
-- The server holds a population of strategies (species). Every generation:
--   1. Every species plays every other species (with the current era's noise).
--   2. Fitness = average points per round against the CURRENT population mix.
--   3. Replicator dynamics: species that beat the average grow, the rest shrink.
--      share_i <- share_i * exp(beta * (fitness_i - averageFitness))
--   4. Mutation: a small fraction of the population switches to a random strategy,
--      so "extinct" strategies can come back and invade when conditions change.
--
-- Time passes in ERAS with rising noise (moves get flipped by mistake), so a strategy
-- that dominated one era can collapse in the next. The human players are a species
-- too: their real choices are modelled as a reactive strategy that competes here.
--
-- Pure Lua (no Roblox APIs); MatchEngine is passed in so this file needs no requires.

local Evolution = {}
Evolution.__index = Evolution

local function normalize(t)
	local sum = 0
	for i = 1, #t do
		sum = sum + t[i]
	end
	if sum <= 0 then
		for i = 1, #t do
			t[i] = 1 / #t
		end
		return t
	end
	for i = 1, #t do
		t[i] = t[i] / sum
	end
	return t
end

local function copy(t)
	local c = {}
	for i = 1, #t do
		c[i] = t[i]
	end
	return c
end

-- opts = { species = {defs}, engine = MatchEngine, payoff = PAYOFF, config = EVOLUTION, initialShares = {[name]=w} }
function Evolution.new(opts)
	local self = setmetatable({}, Evolution)
	local c = opts.config
	self.species = opts.species
	self.engine = opts.engine
	self.payoff = opts.payoff
	self.rounds = c.ROUNDS
	self.samples = c.SAMPLES
	self.beta = c.BETA
	self.mutation = c.MUTATION
	self.extinct = c.EXTINCT
	self.historyLength = c.HISTORY
	self.eras = c.ERAS

	self.generation = 0
	self.shares = {}
	for i, def in ipairs(self.species) do
		if opts.initialShares then
			self.shares[i] = opts.initialShares[def.name] or 0
		else
			self.shares[i] = 1
		end
	end
	normalize(self.shares)

	self.fitness = {}
	for i = 1, #self.species do
		self.fitness[i] = 0
	end
	self.avgFitness = 0
	self.history = { copy(self.shares) }
	self.events = {}
	self.leader = self:leaderIndex()
	self.lastEraIndex = nil
	return self
end

function Evolution:indexOf(name)
	for i, def in ipairs(self.species) do
		if def.name == name then
			return i
		end
	end
	return nil
end

function Evolution:shareOf(name)
	local i = self:indexOf(name)
	return i and self.shares[i] or 0
end

function Evolution:leaderIndex()
	local best, bestShare = 1, -1
	for i, s in ipairs(self.shares) do
		if s > bestShare then
			best, bestShare = i, s
		end
	end
	return best
end

-- Which era is the NEXT generation in? Eras loop forever.
function Evolution:eraInfo()
	local total = 0
	for _, e in ipairs(self.eras) do
		total = total + e.generations
	end
	local g = self.generation % total
	for i, e in ipairs(self.eras) do
		if g < e.generations then
			return e, i, g / e.generations
		end
		g = g - e.generations
	end
	return self.eras[1], 1, 0
end

-- A[i][j] = average points per round species i earns against species j
function Evolution:payoffMatrix(noise)
	local n = #self.species
	local A = {}
	for i = 1, n do
		A[i] = {}
	end
	local perPair = self.samples * self.rounds
	for i = 1, n do
		for j = i, n do
			local si, sj = 0, 0
			for _ = 1, self.samples do
				local a, b = self.engine.playMatch(
					self.payoff,
					self.species[i].new(),
					self.species[j].new(),
					self.rounds,
					noise
				)
				si, sj = si + a, sj + b
			end
			if i == j then
				A[i][i] = (si + sj) / (2 * perPair)
			else
				A[i][j] = si / perPair
				A[j][i] = sj / perPair
			end
		end
	end
	return A
end

function Evolution:log(msg)
	table.insert(self.events, 1, "GEN " .. self.generation .. ": " .. msg)
	while #self.events > 6 do
		table.remove(self.events)
	end
end

-- Advance one generation. Returns the new events (newest first).
function Evolution:step()
	local era, eraIndex = self:eraInfo()
	local newEvents = {}
	local function event(msg)
		self:log(msg)
		table.insert(newEvents, self.events[1])
	end
	if eraIndex ~= self.lastEraIndex then
		event("A NEW ERA BEGINS: " .. era.name)
		self.lastEraIndex = eraIndex
	end

	local n = #self.species
	local A = self:payoffMatrix(era.noise)
	local old = copy(self.shares)

	-- fitness against the current mix
	local avg = 0
	for i = 1, n do
		local f = 0
		for j = 1, n do
			f = f + old[j] * A[i][j]
		end
		self.fitness[i] = f
		avg = avg + old[i] * f
	end
	self.avgFitness = avg

	-- replicator dynamics + mutation
	local new = {}
	for i = 1, n do
		new[i] = old[i] * math.exp(self.beta * (self.fitness[i] - avg))
	end
	normalize(new)
	for i = 1, n do
		new[i] = (1 - self.mutation) * new[i] + self.mutation / n
	end
	normalize(new)
	self.shares = new
	self.generation = self.generation + 1
	self.lastNoise = era.noise

	-- story events
	for i = 1, n do
		local name = string.upper(self.species[i].name)
		if old[i] >= self.extinct and new[i] < self.extinct then
			event(name .. " WENT EXTINCT")
		elseif old[i] < self.extinct and new[i] >= self.extinct then
			event(name .. " RE-EMERGED BY MUTATION")
		end
	end
	local leader = self:leaderIndex()
	-- small margin so two close rivals don't flip the title every generation
	if leader ~= self.leader and new[leader] > new[self.leader] + 0.05 then
		self.leader = leader
		event(string.upper(self.species[leader].name) .. " NOW DOMINATES")
	end

	table.insert(self.history, copy(new))
	while #self.history > self.historyLength do
		table.remove(self.history, 1)
	end
	return newEvents
end

-- A new species joins (e.g. a bot built by a player). It takes `share` of the
-- population; everyone else shrinks proportionally to make room.
function Evolution:addSpecies(def, share)
	share = math.max(0, math.min(0.5, share)) -- (plain Lua: no math.clamp)
	for i = 1, #self.shares do
		self.shares[i] = self.shares[i] * (1 - share)
	end
	table.insert(self.species, def)
	table.insert(self.shares, share)
	table.insert(self.fitness, 0)
	for _, h in ipairs(self.history) do
		h[#self.species] = 0
	end
	self:log(string.upper(def.name) .. " ENTERED THE ECOSYSTEM")
end

-- A species leaves (e.g. its creator left the server). Its share is redistributed.
function Evolution:removeSpecies(name)
	local idx = self:indexOf(name)
	if not idx then
		return false
	end
	table.remove(self.species, idx)
	table.remove(self.shares, idx)
	table.remove(self.fitness, idx)
	for _, h in ipairs(self.history) do
		table.remove(h, idx)
	end
	normalize(self.shares)
	self.leader = self:leaderIndex()
	self:log(string.upper(name) .. " LEFT THE ECOSYSTEM")
	return true
end

-- Weighted random pick from the population. rand() returns [0,1).
function Evolution:sample(rand, exclude)
	exclude = exclude or {}
	local total = 0
	for i, def in ipairs(self.species) do
		if not exclude[def.name] then
			total = total + self.shares[i]
		end
	end
	local r = rand() * total
	local lastValid
	for i, def in ipairs(self.species) do
		if not exclude[def.name] then
			lastValid = def
			r = r - self.shares[i]
			if r <= 0 then
				return def
			end
		end
	end
	return lastValid
end

---------------------------------------------------------------------------
-- Human behaviour model
-- Players are summarised as a REACTIVE strategy (Nowak & Sigmund):
--   first   = P(cooperate on the first move)
--   afterC  = P(cooperate | opponent cooperated last round)
--   afterD  = P(cooperate | opponent defected last round)
-- Counts decay every generation, so the model tracks how players behave NOW.
---------------------------------------------------------------------------
function Evolution.newProfile()
	-- Laplace prior: one cooperate, one defect in each situation
	return {
		first = { c = 1, n = 2 },
		afterC = { c = 1, n = 2 },
		afterD = { c = 1, n = 2 },
	}
end

function Evolution.recordHuman(profile, oppLastMove, move)
	local bucket
	if oppLastMove == nil then
		bucket = profile.first
	elseif oppLastMove == "C" then
		bucket = profile.afterC
	else
		bucket = profile.afterD
	end
	bucket.n = bucket.n + 1
	if move == "C" then
		bucket.c = bucket.c + 1
	end
end

function Evolution.decayProfile(profile, factor)
	for _, b in pairs(profile) do
		-- shrink toward the prior, never below it
		b.c = 0.5 + (b.c - 0.5) * factor
		b.n = 1 + (b.n - 1) * factor
	end
end

function Evolution.profileProbs(profile)
	return {
		first = profile.first.c / profile.first.n,
		afterC = profile.afterC.c / profile.afterC.n,
		afterD = profile.afterD.c / profile.afterD.n,
	}
end

local ARCHETYPES = {
	{ name = "Always Cooperate", first = 1, afterC = 1, afterD = 1 },
	{ name = "Always Defect", first = 0, afterC = 0, afterD = 0 },
	{ name = "Tit For Tat", first = 1, afterC = 1, afterD = 0 },
	{ name = "Generous TFT", first = 1, afterC = 1, afterD = 0.33 },
	{ name = "Suspicious TFT", first = 0, afterC = 1, afterD = 0 },
	{ name = "Random", first = 0.5, afterC = 0.5, afterD = 0.5 },
	{ name = "Contrarian", first = 0.5, afterC = 0, afterD = 1 },
}

-- Which classic strategy does this behaviour look most like?
function Evolution.classifyReactive(p)
	local best, bestDist = ARCHETYPES[1].name, math.huge
	for _, a in ipairs(ARCHETYPES) do
		-- the first move matters less than the two reactions
		local d = 0.5 * (p.first - a.first) ^ 2 + (p.afterC - a.afterC) ^ 2 + (p.afterD - a.afterD) ^ 2
		if d < bestDist then
			best, bestDist = a.name, d
		end
	end
	return best
end

-- Network-friendly summary for the client
function Evolution:snapshot()
	local era, eraIndex, eraProgress = self:eraInfo()
	local names, colors = {}, {}
	for i, def in ipairs(self.species) do
		names[i] = def.name
		colors[i] = def.color or { 200, 200, 200 }
	end
	return {
		generation = self.generation,
		eraIndex = eraIndex,
		eraCount = #self.eras,
		eraName = era.name,
		eraBlurb = era.blurb,
		eraProgress = eraProgress,
		noise = era.noise,
		species = names,
		colors = colors,
		shares = copy(self.shares),
		fitness = copy(self.fitness),
		avgFitness = self.avgFitness,
		history = self.history,
		events = self.events,
		leader = names[self.leader],
	}
end

return Evolution
