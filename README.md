# Prisoner's Dilemma Arcade 

A retro arcade Roblox game built on the **Iterated Prisoner's Dilemma**, the best-known model in game theory for trust and cooperation. You play against AI opponents that use classic strategies, including a **Q-learning agent that keeps learning from every match played on the server**.

## The arena
You spawn as **your own avatar** in a neon, retro arena at night. The bots stand on glowing pads in a ring:
- **Walk up to a bot and press `E`** to challenge it. You stand still, the bot turns to face you, and it reacts to each round in a chat bubble.
- **Bots grow and shrink with their species' population share** in the evolution ecosystem (below). Extinct species turn into see-through ghosts.
- **A giant screen** shows the current generation, era, noise level and leading species.
- **Press `M`** for the menu: quick play, tournament, the evolution graphs and the Bot Builder. **Walk away** ends a match at any time.

### Bot Builder: release your own strategy into the world
Design a strategy with three settings: your first move, the chance you cooperate after the opponent cooperated, and the chance you cooperate after they defected. Presets (Saint, Mirror, Forgiver, Shark, Trickster) give you a starting point. While you edit, the builder:
- tells you which classic strategy your design resembles
- runs a live tournament on your device and predicts your bot's rank
- checks Axelrod's qualities: is it nice, does it retaliate, does it forgive?

**Deploy** spawns your bot in the outer ring **wearing your avatar**. Other players can challenge it, it enters the tournament, and it competes in the evolution ecosystem, where it thrives or goes extinct based on how well it actually does. Bot names go through Roblox's text filter, and a bot leaves when its creator leaves.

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

## The Long Game (web edition)

`web/` is a browser game hub about the evolution of cooperation, built with Vite and TypeScript, with no framework. There are seven chapters, and each one teaches a concept and then puts it in a new setting:

| # | Chapter | Concept | What you do |
|---|---------|---------|-------------|
| 1 | Midnight Exchange | One-shot dilemma, dominance, Nash equilibrium | Swap sealed briefcases with strangers, then derive the equilibrium yourself |
| 2 | The Silk Ledger | Repeated games, the shadow of the future | Trade with masked merchants and identify each one's hidden rule (probing costs gold) |
| 3 | The Grand Tournament | Axelrod's tournament, his four properties | Design a strategy from four parameters and place in the top 4 |
| 4 | The Island | Replicator dynamics | Predict how a colony of vampire bats evolves, then watch the population chart |
| 5 | The Frontier | Network reciprocity (Nowak & May) | Place a few settlers on a grid so they take over the map |
| 6 | The Static | Noise and generosity | Feel an echo feud, then tune forgiveness to win in a light storm and a heavy one |
| 7 | The Long Game | Synthesis | Real-world cases (trenches, bats, arms control), plus a profile of your own play |

Other parts of the site:

- **Codex**: one card per strategy. Each card explains how the strategy thinks, how it plays against you, its weak spot and its origin, and shows the exact function the game runs. Cards unlock as you meet each strategy on the journey.
- **Lab**: unlocks after chapter 3. It has a tournament sandbox, an evolution sandbox (noise, mutation), and a Q-learning agent that only learns to cooperate with Tit for Tat when it values the future.
- **Library**: the key concepts, plus the papers, books and courses to study next.

```bash
cd web
npm install
npm run dev      # local dev server
npm test         # engine tests (Vitest)
npm run build    # static site in web/dist
```

The engine is in `web/src/engine`: strategies, matches, tournaments, replicator dynamics, the spatial grid, the Q-learner and player profiles. The chapters are in `web/src/chapters`.

## Project structure
```
default.project.json            Rojo project file
src/shared/GameConfig.lua       Payoff matrix and match rules
src/shared/Strategies.lua       All AI strategies, including the Q-Learner
src/shared/MatchEngine.lua      Scoring, noise, matches, tournament (pure Lua, testable)
src/shared/Evolution.lua        Replicator dynamics, eras, mutation, human model
src/server/GameServer.server.lua  Server: matches, ecosystem, bot builder (the client can't cheat)
src/server/World.lua            Builds the 3D arena and the bot NPCs
src/client/RetroUI.client.lua   Retro CRT-style UI, built entirely in code
tests/run_tests.lua             Offline unit tests for the game-theory logic
tests/evolution_tests.lua       Tests for the evolutionary dynamics
tests/headless/                 Headless play-through: a mock Roblox engine runs the real scripts
```

## Setup

### Option A: Rojo (recommended)
1. Install [Rojo](https://rojo.space) and the Rojo plugin for Roblox Studio.
2. Run `rojo serve` inside the `prisoners-dilemma-arcade/` folder.
3. In Studio, open a new **Baseplate**, click **Connect** in the Rojo plugin, then press **Play**.

### Option B: copy and paste into Studio
1. **ReplicatedStorage**: add a **Folder** named `Shared` containing four **ModuleScripts** named `GameConfig`, `Strategies`, `MatchEngine` and `Evolution`. Paste in the matching files.
2. **ServerScriptService**: add a **Folder** named `Server`. Inside it, add a **Script** named `GameServer` (paste in `GameServer.server.lua`) and a **ModuleScript** named `World` (paste in `World.lua`).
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

### Headless play-through
`tests/headless/` contains a small mock of the Roblox engine: instances, remotes with replication checks, players and a virtual clock. It runs the **real** server and client scripts together in one Luau process while a scripted player plays: opening menus, playing matches at full speed, deploying a bot, challenging it with a proximity prompt, walking away, and letting generations pass. It needs the [Luau](https://github.com/luau-lang/luau/releases) command-line tool:
```
python3 tests/headless/bundle.py build/headless.luau
luau build/headless.luau
```

The evolution suite checks results from the research literature:
- An exploiter (Always Defect) booms while there are cooperators to feed on, then collapses once they're gone.
- A small cluster of Tit For Tat can invade a world of defectors.
- Under noise, Generous TFT out-survives plain Tit For Tat.
- A human species that always defects gets out-competed by strategies that retaliate.

## Ideas to extend it
- Save the Q-Learner's brain with `DataStoreService` so it keeps learning across servers
- Player-vs-player matches: walk up to another player and challenge them
- A spatial version where strategies live on a grid and only play their neighbours, so cooperators can survive in clusters
