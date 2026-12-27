# Prisoner's Dilemma Arcade 

A retro arcade Roblox game built on the **Iterated Prisoner's Dilemma**, the best-known model in game theory for trust and cooperation. You play against AI opponents that use classic strategies, including a **Q-learning agent that keeps learning from every match played on the server**.

## How to play
Each round, you and the bot secretly choose **COOPERATE** or **DEFECT**:

|             | Bot: C | Bot: D |
|-------------|:------:|:------:|
| **You: C**  | 3 / 3  | 0 / 5  |
| **You: D**  | 5 / 0  | 1 / 1  |

- **Nash equilibrium:** (D, D). Defecting is the best reply to anything in a single round.
- **Pareto optimum:** (C, C). Both players do better if they can learn to trust each other.
- **Shadow of the future:** you don't know how many rounds a match has. After round 5, each round has a 10% chance of being the last. With a known final round, backward induction says always defect. Leaving the end uncertain makes cooperation rational.

Keys: `C` = cooperate, `D` = defect.

## AI opponents
| Strategy | Behaviour |
|---|---|
| Always Cooperate / Always Defect | Fixed baselines |
| Tit For Tat | Cooperates first, then copies your last move (won Axelrod's 1980 tournament) |
| Tit For Two Tats | Retaliates only after two defections in a row |
| Grim Trigger | Defects forever after your first defection |
| Pavlov | Win-Stay, Lose-Shift |
| Generous TFT | Tit For Tat that forgives 10% of the time |
| Joss | Tit For Tat that sneakily defects 10% of the time |
| Random | Coin flip |
| **Q-Learner** | Tabular reinforcement learning (see below) |
| Mystery | A hidden random strategy, revealed at the end |

### Q-Learner
- **State:** the last round's outcome (`START`, `CC`, `CD`, `DC`, `DD`)
- **Actions:** `C` / `D`, chosen epsilon-greedy (ε = 0.1)
- **Update:** `Q(s,a) ← Q(s,a) + α·(r + γ·maxₐ' Q(s',a') − Q(s,a))`, with α = 0.2 and γ = 0.9
- One Q-table is shared across the whole server, so the bot adapts to how real players behave. After each match against it, the game shows its current "brain" (its Q-values and the move it prefers in each state).

## Evolution mode: time passes, strategies rise and fall
The **EVOLUTION** screen shows a live ecosystem of strategies that changes every 15 seconds. It's based on Robert Axelrod's *ecological* tournament and later work by Martin Nowak and Karl Sigmund on noise and forgiveness:

1. **Every generation**, each species plays every other species.
2. **Fitness** is a species' average points per round against the *current* population mix, so how well a strategy does depends on who else is around.
3. **Replicator dynamics:** species that beat the average grow and the rest shrink: `share ← share · e^(β·(fitness − average))`.
4. **Mutation:** 1% of the population switches to a random strategy each generation, so an extinct strategy can come back and invade when conditions change.

**Eras make what worked before stop working.** Time passes through four eras, each adding more *noise* (a chance that a move comes out as the opposite of what was intended):

| Era | Noise | What tends to happen |
|---|---|---|
| Garden of Eden | 0% | Nice strategies that retaliate (Tit For Tat, Grim Trigger, Pavlov) push out exploiters |
| The Fog | 2% | Single mistakes set off endless revenge; Grim Trigger and Tit For Tat start to decline |
| The Storm | 5% | Forgiving strategies (Generous TFT, Tit For Two Tats) take over |
| The Chaos | 10% | Only the most forgiving keep cooperation going; then the cycle starts again |

The screen shows a **countdown bar** to the next generation, an **era progress bar**, a **stacked area graph** of each species' share over the last 40 generations, a ranked legend with trends, and a feed of events such as *"Always Defect went extinct"* or *"Joss re-emerged by mutation"*.

### Humans are a species too
Every move made by any player on the server updates a model of **how humans play**, stored as a *reactive strategy*: the chance of cooperating on the first move, after the opponent cooperated, and after the opponent defected. This model competes in the ecosystem as the **Humans** species. The game tells you which classic strategy humans currently resemble and whether their style is thriving or being out-competed.

The model slowly forgets old moves, so it reflects how people are playing *now*. If players stick to one style, the ecosystem adapts: strategies that beat that style grow and the ones it exploited die out, so the same choice earns less and less. To survive, you have to change strategy.

**PLAY THE ECOSYSTEM** draws your opponent from the current population, with its share revealed at the end, and plays under the current era's noise, so your own moves can slip.

### Tournament mode
**RUN TOURNAMENT** runs an Axelrod-style round-robin: every strategy plays every other strategy for 200 rounds, and the strategies are ranked by average points per round.

## Project structure
```
default.project.json            Rojo project file
src/shared/GameConfig.lua       Payoff matrix and match rules
src/shared/Strategies.lua       All AI strategies, including the Q-Learner
src/shared/MatchEngine.lua      Scoring, noise, matches, tournament (pure Lua, testable)
src/shared/Evolution.lua        Replicator dynamics, eras, mutation, human model
src/server/GameServer.server.lua  Server-side match logic (the client can't cheat)
src/client/RetroUI.client.lua   Retro CRT-style UI, built entirely in code
tests/run_tests.lua             Offline unit tests for the game-theory logic
tests/evolution_tests.lua       Tests for the evolutionary dynamics
```

## Setup

### Option A: Rojo (recommended)
1. Install [Rojo](https://rojo.space) and the Rojo plugin for Roblox Studio.
2. Run `rojo serve` inside the `prisoners-dilemma-arcade/` folder.
3. In Studio, open a new **Baseplate**, click **Connect** in the Rojo plugin, then press **Play**.

### Option B: copy and paste into Studio
1. **ReplicatedStorage**: add a **Folder** named `Shared` containing four **ModuleScripts** named `GameConfig`, `Strategies`, `MatchEngine` and `Evolution`. Paste in the matching files.
2. **ServerScriptService**: add a **Script** named `GameServer` and paste in `GameServer.server.lua`.
3. **StarterPlayer → StarterPlayerScripts**: add a **LocalScript** named `RetroUI` and paste in `RetroUI.client.lua`.
4. Press **Play**.

## Tests
The shared modules don't use any Roblox APIs, so the game-theory logic can be tested outside Roblox:
```
cd prisoners-dilemma-arcade
lua tests/run_tests.lua
lua tests/evolution_tests.lua
```
The first suite checks the payoff matrix, each strategy's rules, that the Q-Learner learns to cooperate with Tit For Tat and to exploit Always Cooperate, the match-ending rules, and the tournament.

The evolution suite checks results from the research literature:
- An exploiter (Always Defect) booms while there are cooperators to feed on, then collapses once they're gone.
- A small cluster of Tit For Tat can invade a world of defectors.
- Under noise, Generous TFT out-survives plain Tit For Tat.
- A human species that always defects gets out-competed by strategies that retaliate.

## Ideas to extend it
- Save the Q-Learner's brain with `DataStoreService` so it keeps learning across servers
- Player-vs-player matches between two real players
- A spatial version where strategies live on a grid and only play their neighbours, so cooperators can survive in clusters
