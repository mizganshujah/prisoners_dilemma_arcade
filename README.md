# Prisoner's Dilemma Arcade 🕹️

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

### Tournament mode
**RUN TOURNAMENT** runs an Axelrod-style round-robin: every strategy plays every other strategy for 200 rounds, and the strategies are ranked by average points per round.

## Project structure
```
default.project.json            Rojo project file
src/shared/GameConfig.lua       Payoff matrix and match rules
src/shared/Strategies.lua       All AI strategies, including the Q-Learner
src/shared/MatchEngine.lua      Scoring, matches, tournament (pure Lua, testable)
src/server/GameServer.server.lua  Server-side match logic (the client can't cheat)
src/client/RetroUI.client.lua   Retro CRT-style UI, built entirely in code
tests/run_tests.lua             Offline unit tests for the game-theory logic
```

## Setup

### Option A: Rojo (recommended)
1. Install [Rojo](https://rojo.space) and the Rojo plugin for Roblox Studio.
2. Run `rojo serve` in this folder.
3. In Studio, open a new **Baseplate**, click **Connect** in the Rojo plugin, then press **Play**.

### Option B: copy and paste into Studio
1. **ReplicatedStorage**: add a **Folder** named `Shared` containing three **ModuleScripts** named `GameConfig`, `Strategies` and `MatchEngine`. Paste in the matching files.
2. **ServerScriptService**: add a **Script** named `GameServer` and paste in `GameServer.server.lua`.
3. **StarterPlayer → StarterPlayerScripts**: add a **LocalScript** named `RetroUI` and paste in `RetroUI.client.lua`.
4. Press **Play**.

## Tests
The shared modules don't use any Roblox APIs, so the game-theory logic can be tested outside Roblox:
```
lua tests/run_tests.lua
```
The tests check the payoff matrix, each strategy's rules, that the Q-Learner learns to cooperate with Tit For Tat and to exploit Always Cooperate, the match-ending rules, and the tournament.

## Ideas to extend it
- Save the Q-Learner's brain with `DataStoreService` so it keeps learning across servers
- Player-vs-player matches between two real players
- Noise (a chance that a move gets flipped by mistake), which is where Generous TFT and Pavlov beat plain TFT
- An evolutionary mode where the strategies with the most points reproduce
