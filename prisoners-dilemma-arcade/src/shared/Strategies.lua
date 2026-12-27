-- Strategies: the AI opponents.
--
-- Every strategy is a definition { name, description, new(...) }.
-- new() returns an agent with two methods:
--   agent:choose(myHistory, oppHistory) -> "C" or "D"
--   agent:observe(myMove, oppMove, reward)   (learning hook; most bots ignore it)
--
-- Pure Lua (no Roblox APIs), so it runs in Roblox and in the offline test harness.

local C, D = "C", "D"

local Strategies = {}
Strategies.list = {}
Strategies.byName = {}

local function last(t)
	return t[#t]
end

local function countMove(t, move)
	local n = 0
	for i = 1, #t do
		if t[i] == move then
			n = n + 1
		end
	end
	return n
end

-- Helper for stateless / history-only strategies
local function register(name, description, chooseFn)
	local def = {
		name = name,
		description = description,
		new = function()
			return {
				choose = function(_, my, opp)
					return chooseFn(my, opp)
				end,
				observe = function() end,
			}
		end,
	}
	table.insert(Strategies.list, def)
	Strategies.byName[name] = def
	return def
end

register("Always Cooperate", "A saint. Cooperates no matter what you do.", function()
	return C
end)

register("Always Defect", "Plays the Nash equilibrium every round. Trusts no one.", function()
	return D
end)

register("Tit For Tat", "Cooperates first, then copies your last move. Winner of Axelrod's tournament.", function(_, opp)
	return last(opp) or C
end)

register("Tit For Two Tats", "Only retaliates after you defect twice in a row. Forgiving.", function(_, opp)
	local n = #opp
	if n >= 2 and opp[n] == D and opp[n - 1] == D then
		return D
	end
	return C
end)

register("Grim Trigger", "Cooperates until you defect once. Then defects forever.", function(_, opp)
	if countMove(opp, D) > 0 then
		return D
	end
	return C
end)

register("Pavlov", "Win-Stay, Lose-Shift. Cooperates if both players made the same move last round.", function(my, opp)
	if #my == 0 then
		return C
	end
	if last(my) == last(opp) then
		return C
	end
	return D
end)

register("Generous TFT", "Tit For Tat, but forgives a defection 10% of the time.", function(_, opp)
	if last(opp) == D and math.random() > 0.1 then
		return D
	end
	return C
end)

register("Joss", "Tit For Tat that sneakily defects 10% of the time.", function(_, opp)
	local move = last(opp) or C
	if move == C and math.random() < 0.1 then
		return D
	end
	return move
end)

register("Random", "Flips a coin every round. Pure noise.", function()
	if math.random() < 0.5 then
		return C
	end
	return D
end)

---------------------------------------------------------------------------
-- Q-Learner: a reinforcement-learning agent.
--
-- State  = the previous round's outcome as seen by the agent: "START", "CC", "CD", "DC", "DD"
--          (first letter = agent's move, second = opponent's move)
-- Action = C or D
-- Update = Q(s,a) <- Q(s,a) + alpha * (r + gamma * max_a' Q(s',a') - Q(s,a))
-- Policy = epsilon-greedy
--
-- Passing a shared Q-table to new() lets one "brain" keep learning across many matches,
-- so on a live server the bot adapts to how the players actually behave.
---------------------------------------------------------------------------
local QLearner = {
	name = "Q-Learner",
	description = "Reinforcement learning AI. Learns from every match played on this server.",
}

local function stateKey(my, opp)
	if #my == 0 then
		return "START"
	end
	return last(my) .. last(opp)
end
QLearner.stateKey = stateKey
QLearner.STATES = { "START", "CC", "CD", "DC", "DD" }

function QLearner.new(sharedQ, params)
	params = params or {}
	local agent = {
		Q = sharedQ or {},
		alpha = params.alpha or 0.2, -- learning rate
		gamma = params.gamma or 0.9, -- discount factor (how much the future matters)
		epsilon = params.epsilon or 0.1, -- exploration rate
		lastState = nil,
	}

	function agent:getQ(s)
		local q = self.Q[s]
		if not q then
			q = { C = 0, D = 0 }
			self.Q[s] = q
		end
		return q
	end

	function agent:choose(my, opp)
		local s = stateKey(my, opp)
		self.lastState = s
		if math.random() < self.epsilon then
			return (math.random() < 0.5) and C or D
		end
		local q = self:getQ(s)
		if q.D > q.C then
			return D
		end
		return C
	end

	function agent:observe(myMove, oppMove, reward)
		local s = self.lastState
		if not s then
			return
		end
		local nextQ = self:getQ(myMove .. oppMove)
		local target = reward + self.gamma * math.max(nextQ.C, nextQ.D)
		local q = self:getQ(s)
		q[myMove] = q[myMove] + self.alpha * (target - q[myMove])
	end

	return agent
end

-- Human-readable summary of what the Q-Learner currently believes
function QLearner.describePolicy(Q)
	local rows = {}
	for _, s in ipairs(QLearner.STATES) do
		local q = Q[s] or { C = 0, D = 0 }
		table.insert(rows, {
			state = s,
			best = (q.D > q.C) and D or C,
			qC = q.C,
			qD = q.D,
		})
	end
	return rows
end

---------------------------------------------------------------------------
-- Reactive strategy built from a live probability profile (used for the human players).
-- getProfile() returns { first, afterC, afterD } = probabilities of cooperating.
-- Not added to Strategies.list: the server creates it for the evolution ecosystem.
---------------------------------------------------------------------------
function Strategies.makeReactive(name, description, getProfile)
	return {
		name = name,
		description = description,
		reactive = true,
		new = function()
			local p = getProfile()
			return {
				choose = function(_, _, opp)
					local prob
					if #opp == 0 then
						prob = p.first
					elseif last(opp) == C then
						prob = p.afterC
					else
						prob = p.afterD
					end
					return (math.random() < prob) and C or D
				end,
				observe = function() end,
			}
		end,
	}
end

table.insert(Strategies.list, QLearner)
Strategies.byName[QLearner.name] = QLearner
Strategies.QLearner = QLearner

return Strategies
