-- Scenario: a scripted player walks through the whole game.
-- Runs inside the bundle produced by bundle.py (Mock, ServerMain and ClientMain are in scope).

local checks, failures = 0, 0
local function check(cond, name)
	checks += 1
	if cond then
		print("  PASS  " .. name)
	else
		failures += 1
		print("  FAIL  " .. name)
	end
end

local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")

print("Boot")
task.spawn(ServerMain, serverScript, Mock.makeRequire())
Mock.advance(1)
local arcade = workspace:FindFirstChild("Arcade")
check(arcade ~= nil, "server builds the arena")
check(workspace:FindFirstChild("Tit For Tat", true) ~= nil, "built-in bots stand in the arena")
check(RS:FindFirstChild("Remotes") ~= nil, "remotes exist")

local player = Mock.addPlayer("Tester", 12345)
Mock.advance(0.5)
task.spawn(ClientMain, clientScript, Mock.makeRequire())
Mock.advance(2)
local gui = player.PlayerGui:FindFirstChild("RetroUI")
check(gui ~= nil, "client UI loads")
local function visible(text)
	local t = Mock.findText(gui, text)
	return t ~= nil and Mock.visibleChain(t)
end
check(visible("[M] MENU"), "player starts in the arena with the HUD")

print("Menu match: the freeze bug")
Mock.key("M")
check(visible("SELECT YOUR OPPONENT"), "M opens the menu")
Mock.click(gui, "PLAY")
Mock.advance(0.1)
check(visible("COOPERATE [C]"), "match screen opens")

local rejected = 0
RS.Remotes.RoundRejected.OnClientEvent:Connect(function()
	rejected += 1
end)
-- spam the server directly, like a very fast click right after a result
RS.Remotes.SubmitMove:FireServer("C")
RS.Remotes.SubmitMove:FireServer("C")
Mock.advance(0.1)
check(rejected >= 1, "a too-fast move gets an answer instead of silence")

local resultLabel = Mock.findText(gui, "BOTH COOPERATED! +3")
-- play quickly until the match ends: every move must get a reply
local rounds, stuck = 0, false
while not visible("CONTINUE?") and rounds < 40 do
	Mock.key(rounds % 3 == 0 and "D" or "C")
	Mock.advance(0.02)
	local label = nil
	for _, d in ipairs(gui:GetDescendants()) do
		if d._props.Text == "..." and Mock.visibleChain(d) then
			label = d
		end
	end
	if label then
		Mock.advance(1)
		if label._props.Text == "..." then
			stuck = true
			break
		end
	end
	rounds += 1
	Mock.advance(0.3)
end
Mock.advance(1)
check(not stuck, "never stuck on '...'")
check(visible("CONTINUE?"), "match reaches the results screen")
Mock.click(gui, "CONTINUE?")
check(visible("SELECT YOUR OPPONENT"), "continue returns to the menu")

print("Evolution")
Mock.click(gui, "EVOLUTION")
Mock.advance(16)
local header
for _, d in ipairs(gui:GetDescendants()) do
	if type(d._props.Text) == "string" and d._props.Text:find("^GENERATION") then
		header = d._props.Text
	end
end
check(header ~= nil and header:find("GENERATION 1") ~= nil, "a generation passes and the screen updates (" .. tostring(header) .. ")")

Mock.click(gui, "PLAY THE ECOSYSTEM")
Mock.advance(0.2)
check(visible("COOPERATE [C]"), "ecosystem match starts")
for _ = 1, 30 do
	if visible("CONTINUE?") then
		break
	end
	Mock.key("C")
	Mock.advance(0.3)
end
Mock.advance(1)
check(visible("CONTINUE?"), "ecosystem match finishes")
Mock.click(gui, "CONTINUE?")
check(visible("PLAY THE ECOSYSTEM"), "returns to the evolution screen")
Mock.click(gui, "BACK")

print("Bot Builder")
Mock.click(gui, "BUILD A BOT")
check(visible("DEPLOY INTO THE ARENA"), "builder opens")
local preview
for _, d in ipairs(gui:GetDescendants()) do
	if type(d._props.Text) == "string" and d._props.Text:find("^PLAYS LIKE") then
		preview = d._props.Text
	end
end
check(preview ~= nil and preview:find("TIT FOR TAT") ~= nil, "live preview classifies the default design")
Mock.click(gui, "FORGIVER")
local nameBox = gui:FindFirstChildWhichIsA("Frame") and nil
for _, d in ipairs(gui:GetDescendants()) do
	if d.ClassName == "TextBox" then
		nameBox = d
	end
end
nameBox.Text = "Sneaky"
Mock.click(gui, "DEPLOY INTO THE ARENA")
Mock.advance(1)
local deployed = false
for _, d in ipairs(gui:GetDescendants()) do
	if type(d._props.Text) == "string" and d._props.Text:find("^DEPLOYED!") then
		deployed = true
	end
end
check(deployed, "bot deploys")
local botModel = arcade:FindFirstChild("SNEAKY (Tester)")
check(botModel ~= nil, "the bot appears in the arena")

print("Challenge a bot in the world")
Mock.click(gui, "BACK")
Mock.click(gui, "X BACK TO ARENA")
check(visible("[M] MENU"), "back in the arena")
local bubblesBefore = #Mock.bubbles
botModel.HumanoidRootPart.ChallengePrompt.Triggered:Fire(player)
Mock.advance(0.2)
check(visible("COOPERATE [C]"), "pressing E on a bot starts a match")
check(player.Character.Humanoid.WalkSpeed == 0, "player stands still during the match")
Mock.key("C")
Mock.advance(0.3)
check(#Mock.bubbles > bubblesBefore, "the bot talks in chat bubbles")
Mock.click(gui, "WALK AWAY")
Mock.advance(0.2)
check(visible("[M] MENU"), "walking away returns to the arena")
check(player.Character.Humanoid.WalkSpeed == 16, "player can move again")

print("Tournament with the custom bot")
Mock.key("M")
Mock.click(gui, "TOURNAMENT")
Mock.advance(0.5)
local listed = false
for _, d in ipairs(gui:GetDescendants()) do
	if type(d._props.Text) == "string" and d._props.Text:find("SNEAKY") and d._props.Text:find("PTS/ROUND") then
		listed = true
	end
end
check(listed, "player-built bot competes in the tournament")
Mock.click(gui, "BACK")

print("Time passes")
Mock.advance(200)
local scaled = false
for _, d in ipairs(arcade:GetChildren()) do
	if d.ClassName == "Model" and d._props.__scale and d._props.__scale ~= 1 then
		scaled = true
	end
end
check(scaled, "bots grow or shrink with their population share")

print("Player leaves")
Mock.removePlayer(player)
check(arcade:FindFirstChild("SNEAKY (Tester)") == nil, "their bot leaves with them")
Mock.advance(20)

print(string.format("\n%d checks, %d failed, %d script errors", checks, failures, #Mock.errors))
if failures > 0 or #Mock.errors > 0 then
	error("headless scenario failed")
end
