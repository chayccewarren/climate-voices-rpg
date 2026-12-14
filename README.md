# Hear Our Voices: A Climate RPG

A no-build-tools, pixel-art RPG prototype for the Clayton County “Hear Our Voices” competition. It uses plain HTML, CSS, and classic JavaScript scripts; there are no packages, network requests, or asset downloads.

## Run it

Open `index.html` directly in a modern browser, including on a Chromebook. The game also works when served from any basic static web server.

## Play

- The start menu opens the story cutscene, which explains the premise and objective. Continue through it to reach the world map.
- The game uses one full-screen view, with Mission, World, and Objectives tabs to keep the HUD compact inside the playfield.
- Levels open in a native Canvas first-person 3D view with ray-cast terrain, regional obstacles, and visible community beacons. Use **WASD** to move, **←/→** to look, and press **V** or the view button to cycle through first-person, isometric, and top-down views.
- The HUD is hidden by default for an unobstructed view; use the **HUD** button or press **H** to show or hide objectives, stats, dialogue, and controls. The player stays below the level title.
- The world map shows all 15 regions at approximate geographic locations. Click a numbered pin to enter its level, or choose a region in the side panel. Every registry region has its own tasks, environment, and hazard sequence.
- Every level starts with a 30-second timer; emissions choices can still shorten later countdowns.
- Press **Escape** or click **Pause** during a level to pause the timer. The pause menu can resume, open the world map, or return to the start menu.
- Use **World map** in the header to inspect the map while keeping the current level paused; choose **Back** to return.
- In first-person view, click a visible community beacon or press **E** while aiming at it to connect with local residents. The restoration sprayer is a nonviolent interaction tool.
- In isometric and top-down views, move with **WASD** or the arrow keys and walk near a marked location to interact.
- Avoid the clearly marked, collision-blocking obstacles in each region; their types match local hazards and terrain.
- Movement slides around obstacle edges, and weather knockback cannot push the player through an obstacle.
- If time runs out, the campaign moves forward with that region recorded as a failure; the region cannot be retried during the run.
- Walk near a marked location and press **E** to hear from a local community member.
- Choose **ACT**, **BUILD**, or **TALK** to coordinate the matching response. The objective panel shows which action is needed at each location.
- Choose **SHORTCUT** for a fast, high-emissions choice that protects only temporarily and changes future conditions.
- Press **Enter** to reveal/advance dialogue. Number keys **1–4** activate the four action buttons.
- All 15 campaign levels are playable. The finale evaluates prevented regions: 0–3 Mad, 4–6 OK, 7–9 Happy, and 10–15 Amazing.
- Continuing through the campaign preserves world-state choices between regions. Starting the finale directly offers a preview control for setting earlier campaign wins.
- The registry includes concise, cautious impact summaries for every region. Check primary sources before adding precise statistics to the competition presentation.

## Project files

- `gameState.js` — bounded karma/emissions/prevented-region state, timer and disaster modifiers, ending judgment, and typewriter dialogue.
- `levelRegistry.js` — metadata, regional mission plans, and approximate longitude/latitude map positions for all 15 campaign regions.
- `game.js` — start/cutscene/pause flow, interactive geographic world map, regional canvas art, hazards, NPC interactions, objective logic, and campaign progression.
- `style.css` — responsive game layout and menus.
