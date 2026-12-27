-- GameConfig: the rules of the game, in one place.
-- Classic Prisoner's Dilemma payoffs satisfy T > R > P > S and 2R > T + S.
--   T (Temptation) = 5, R (Reward) = 3, P (Punishment) = 1, S (Sucker) = 0

local GameConfig = {}

-- PAYOFF[myMove][theirMove] = my points
GameConfig.PAYOFF = {
	C = { C = 3, D = 0 },
	D = { C = 5, D = 1 },
}

-- "Shadow of the future": the match length is hidden from the player.
-- After MIN_ROUNDS, each round has a (1 - CONTINUE_PROB) chance of being the last.
-- If players knew the final round, backward induction says "always defect".
GameConfig.MIN_ROUNDS = 5
GameConfig.MAX_ROUNDS = 25
GameConfig.CONTINUE_PROB = 0.9

-- Round-robin tournament (Axelrod, 1980)
GameConfig.TOURNAMENT_ROUNDS = 200
GameConfig.TOURNAMENT_COOLDOWN = 5 -- seconds per player

-- Evolution mode: an ecosystem of strategies that changes as time passes -------
GameConfig.EVOLUTION = {
	GENERATION_SECONDS = 15, -- real time between generations
	ROUNDS = 60, -- rounds per pairing each generation
	SAMPLES = 2, -- matches per pairing (averages out noise)
	BETA = 1.5, -- selection strength: how fast winners take over
	MUTATION = 0.01, -- fraction of the population that switches to a random strategy
	EXTINCT = 0.005, -- below this share a species counts as extinct
	HISTORY = 40, -- generations shown on the graph
	HUMAN_MEMORY = 0.85, -- how much of the human behaviour model is kept each generation
	HUMANS = "Humans",
	-- Time passes in eras. Each one adds noise, so what worked before stops working.
	ERAS = {
		{ name = "GARDEN OF EDEN", noise = 0.0, generations = 12, blurb = "NO MISTAKES. NICE, RETALIATING STRATEGIES BLOOM." },
		{ name = "THE FOG", noise = 0.02, generations = 12, blurb = "RARE MISTAKES. GRUDGES START TO BACKFIRE." },
		{ name = "THE STORM", noise = 0.05, generations = 12, blurb = "MISTAKES EVERYWHERE. FORGIVENESS BECOMES SURVIVAL." },
		{ name = "THE CHAOS", noise = 0.10, generations = 12, blurb = "ONE MOVE IN TEN IS A MISTAKE. WHO CAN STILL TRUST?" },
	},
}

-- Graph colours for each species (RGB)
GameConfig.SPECIES_COLORS = {
	["Always Cooperate"] = { 120, 255, 120 },
	["Always Defect"] = { 255, 40, 40 },
	["Tit For Tat"] = { 0, 200, 255 },
	["Tit For Two Tats"] = { 120, 120, 255 },
	["Grim Trigger"] = { 150, 0, 0 },
	["Pavlov"] = { 255, 160, 0 },
	["Generous TFT"] = { 0, 255, 200 },
	["Joss"] = { 255, 0, 200 },
	["Random"] = { 140, 140, 140 },
	["Q-Learner"] = { 255, 255, 0 },
	["Humans"] = { 255, 255, 255 },
}

return GameConfig
