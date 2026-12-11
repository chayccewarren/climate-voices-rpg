# Hear Our Voices: A Climate RPG

A no-build-tools, pixel-art RPG prototype for the Clayton County “Hear Our Voices” competition. It uses plain HTML, CSS, and classic JavaScript scripts; there are no packages, network requests, or asset downloads.

## Run it

Open `index.html` directly in a modern browser, including on a Chromebook. The game also works when served from any basic static web server.

## Play

- The start menu opens the story cutscene, which explains the premise and objective. Continue through it to reach the world map.
- The world map shows all 15 regions at approximate geographic locations. Click a playable numbered pin to enter it, or choose a region in the side panel. Levels 1 and 15 are playable in this prototype; the other locations are campaign placeholders.
- Press **Escape** or click **Pause** during a level to pause the timer. The pause menu can resume, open the world map, or return to the start menu.
- Use **World map** in the header to inspect the map while keeping the current level paused; choose **Back** to return.
- Move with **WASD** or the arrow keys.
- Walk near a marked location and press **E** to hear from a local community member.
- Choose **ACT**, **BUILD**, or **TALK** to coordinate the matching response. The objective panel shows which action is needed at each location.
- Choose **SHORTCUT** for a fast, high-emissions choice that protects only temporarily and changes future conditions.
- Press **Enter** to reveal/advance dialogue. Number keys **1–4** activate the four action buttons.
- Level 1 and the Level 15 finale are playable. When starting the finale directly, “Earlier campaign wins” is a preview control for trying the four ending paths; it represents the unimplemented Levels 2–14. The finale evaluates prevented regions: 0–3 Mad, 4–6 OK, 7–9 Happy, and 10–15 Amazing.
- Continuing from Level 1 preserves its result and world-state choices. Changing the preview count while in the finale replaces the prior-win count for testing.
- The registry includes concise, cautious impact summaries for every region. Check primary sources before adding precise statistics to the competition presentation.

## Project files

- `gameState.js` — bounded karma/emissions/prevented-region state, timer and disaster modifiers, ending judgment, and typewriter dialogue.
- `levelRegistry.js` — metadata and approximate longitude/latitude map positions for all 15 campaign regions.
- `game.js` — start/cutscene/pause flow, interactive geographic world map, canvas rendering, movement, hazards, NPC interactions, objective logic, and the two playable scenarios.
- `style.css` — responsive game layout and menus.
