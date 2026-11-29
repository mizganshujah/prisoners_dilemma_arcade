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

return GameConfig
