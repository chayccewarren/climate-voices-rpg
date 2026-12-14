(function () {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const gameState = new GameState();
  const dialogue = new Dialogue();
  const levelSelect = document.getElementById("level-select");
  const priorWinsSelect = document.getElementById("prior-wins");
  const finaleSetup = document.getElementById("finale-setup");
  const overlay = document.getElementById("overlay");
  const shell = document.querySelector(".shell");
  const hudToggle = document.getElementById("hud-toggle");
  const viewToggle = document.getElementById("view-toggle");
  const layout = document.querySelector(".layout");
  const sidebar = document.querySelector(".sidebar");
  const mapInfo = document.getElementById("world-map-info");
  const mapToolbar = document.getElementById("map-toolbar");
  const mapLevelSelect = document.getElementById("map-level-select");
  const mapPlayButton = document.getElementById("map-play");
  const tile = 32;
  const interactionRange = 76;

  const stationLocations = {
    1: [[5, 8], [19, 5]],
    2: [[4, 7], [20, 5], [12, 12]],
    3: [[4, 10], [12, 5], [20, 10]],
    4: [[5, 4], [20, 5], [12, 11]],
    5: [[4, 8], [20, 8], [12, 4]],
    6: [[4, 5], [20, 10], [12, 7]],
    7: [[4, 10], [20, 4], [12, 12]],
    8: [[4, 5], [20, 10], [12, 4]],
    9: [[4, 8], [20, 8], [12, 3]],
    10: [[5, 10], [20, 6], [12, 3]],
    11: [[4, 5], [20, 5], [12, 12]],
    12: [[4, 5], [20, 7], [12, 12]],
    13: [[4, 6], [20, 6], [12, 12]],
    14: [[6, 7], [18, 5], [12, 8]],
    15: [[4, 6], [10, 9], [17, 5], [21, 10]]
  };

  function stationsForLevel(entry) {
    return entry.missions.map((mission, index) => {
      const [x, y] = stationLocations[entry.id][index];
      return { ...mission, x, y, done: false, talked: false };
    });
  }

  function blockedByObstacle(x, y) {
    return level.obstacles.some((obstacle) => {
      const centerX = obstacle.x * tile + tile / 2;
      const centerY = obstacle.y * tile + tile / 2;
      const nearestX = Math.max(centerX - 13, Math.min(centerX + 13, x));
      const nearestY = Math.max(centerY - 11, Math.min(centerY + 11, y));
      return Math.hypot(x - nearestX, y - nearestY) < 9;
    });
  }

  function blockedByMissionLandmark(x, y) {
    return stations.some((station) => {
      const centerX = station.x * tile + tile / 2;
      const centerY = station.y * tile + tile / 2;
      return Math.hypot(x - centerX, y - centerY) < 17;
    });
  }

  function movePlayerBy(dx, dy) {
    if (!blockedByObstacle(player.x + dx, player.y) && !blockedByMissionLandmark(player.x + dx, player.y)) player.x += dx;
    if (!blockedByObstacle(player.x, player.y + dy) && !blockedByMissionLandmark(player.x, player.y + dy)) player.y += dy;
  }

  let level;
  let stations = [];
  let player = { x: 400, y: 350, speed: 150 };
  let secondsLeft = 90;
  let elapsed = 0;
  let mode = "menu";
  let viewMode = "fps";
  let pulseUntil = 0;
  let mapReturnMode = "menu";
  let selectedMapLevel = 1;
  let currentStation = null;
  let ended = false;
  let ending = false;
  let lastFrame = 0;
  let lastWind = 0;
  let windDirection = 1;
  let shortcutUsed = false;
  let hazardClock = 0;
  let nextHazardAt = 6;
  let nextFireSpread = 7;
  let hazardHitCooldown = 0;
  let hazardEvents = [];
  let fireTiles = [];
  let heat = 0;
  let food = 100;
  let scrambledUntil = 0;
  let erosionSteps = 0;
  let lastErosionAnnounced = 0;
  let phaseAnnounced = false;
  let dialogueQueue = [];
  let dialogueAfter = null;

  const byId = (id) => LevelRegistry.find((entry) => entry.id === id);
  const lines = (speaker, text) => [{ speaker, text }];
  const hazardBriefings = {
    wind: "Wind gusts and flying debris can push you off course.",
    icefall: "Watch for warning circles before falling ice impacts.",
    heat: "Heat builds in open sun; the marked shade helps you recover.",
    fire: "Fire spreads over time. Stay clear of burning patches.",
    flood: "Flash-flood currents periodically sweep across the road.",
    dust: "Dust devils periodically scramble your direction.",
    sandstorm: "Sand gusts push across the valley. Hold your route.",
    whiplash: "Heat drains stamina first; flash flooding begins halfway through.",
    conflict: "Water-sharing tensions slow travel. Mediate a fair treaty.",
    saltwater: "Saltwater is advancing from the coast into fields and wells.",
    food: "Food supplies decrease over time; get the cooperative food bank running.",
    landslide: "Watch the hillside for a sliding-rock warning.",
    hurricane: "Hurricane winds push hard; warning circles mark dangerous impacts.",
    erosion: "Shore tiles collapse every 15 seconds. Stay inside the highlighted coast.",
    compound: "Smoke, snowmelt floods, and coastal water are converging."
  };

  for (const entry of LevelRegistry) {
    const option = document.createElement("option");
    option.value = String(entry.id);
    option.textContent = `${String(entry.id).padStart(2, "0")} · ${entry.place} — ${entry.title}`;
    levelSelect.append(option);
  }

  function setDialogue(messages, after) {
    dialogue.set(messages);
    dialogueQueue = messages.slice(1);
    dialogueAfter = after || null;
    renderDialogue();
  }

  function renderDialogue() {
    const line = dialogue.current();
    document.getElementById("speaker").textContent = line ? line.speaker : "Mother Nature";
    document.getElementById("dialogue-text").textContent = dialogue.text || " ";
    document.getElementById("dialogue-progress").textContent = line
      ? `${dialogue.lineIndex + 1} / ${dialogue.lines.length}`
      : "";
  }

  function loadLevel(id, usePreviewSetup) {
    level = byId(id);
    if (!level) return;
    selectedMapLevel = id;
    if (id === 15 && usePreviewSetup) gameState.seedEarlierRegions(Number(priorWinsSelect.value));
    levelSelect.value = String(id);
    finaleSetup.classList.toggle("hidden", id !== 15);
    stations = stationsForLevel(level);
    player = { x: 400, y: 350, speed: 150, angle: -Math.PI / 2 };
    const firstStation = stations[0];
    if (firstStation) {
      player.angle = Math.atan2(firstStation.y * tile + tile / 2 - player.y, firstStation.x * tile + tile / 2 - player.x);
      let targetX = firstStation.x * tile + tile / 2;
      let targetY = firstStation.y * tile + tile / 2;
      let targetDistance = Math.hypot(targetX - player.x, targetY - player.y);
      if (targetDistance > interactionRange || castRay(player.angle).distance + 4 < targetDistance) {
        let bestSpawn = null;
        let bestScore = Infinity;
        for (let y = 160; y <= 416; y += 32) {
          for (let x = 160; x <= 640; x += 32) {
            if (blockedByObstacle(x, y) || blockedByMissionLandmark(x, y)) continue;
            const dx = targetX - x;
            const dy = targetY - y;
            const distance = Math.hypot(dx, dy);
            if (distance > interactionRange) continue;
            const angle = Math.atan2(dy, dx);
            player.x = x;
            player.y = y;
            const clearPath = castRay(angle).distance + tile * .4 >= distance;
            const score = Math.hypot(x - 400, y - 350) + distance * .08;
            if (clearPath && score < bestScore) {
              bestSpawn = { x, y, angle };
              bestScore = score;
            }
          }
        }
        if (bestSpawn) Object.assign(player, bestSpawn);
        else {
          player.x = 400;
          player.y = 350;
        }
      }
    }
    secondsLeft = level.timer * gameState.timerMultiplier();
    elapsed = 0;
    lastWind = 0;
    windDirection = 1;
    hazardClock = 0;
    nextHazardAt = 6;
    nextFireSpread = 7;
    hazardHitCooldown = 0;
    hazardEvents = [];
    fireTiles = id === 4 ? [{ x: 8, y: 7 }, { x: 16, y: 9 }] : [];
    heat = 0;
    food = 100;
    scrambledUntil = 0;
    erosionSteps = 0;
    lastErosionAnnounced = 0;
    phaseAnnounced = false;
    currentStation = null;
    ended = false;
    ending = false;
    shortcutUsed = false;
    mode = "playing";
    overlay.classList.add("hidden");
    mapToolbar.classList.add("hidden");
    layout.classList.remove("map-mode");
    sidebar.classList.remove("map-mode");
    mapInfo.classList.add("hidden");
    canvas.setAttribute("aria-label", `Level ${level.id} gameplay map: ${level.place}`);
    document.getElementById("hazard-status").textContent = hazardBriefings[level.hazardType];
    const opening = id === 1
      ? [
          { speaker: "Mother Nature", text: "Grandma Nature is coming home to check on me. The storm is already gathering over this coastal barangay." },
          { speaker: "Mother Nature", text: "I cannot heal every wound alone. People are living with the consequences too. Will you help us listen, repair harm, and protect this home?" }
        ]
      : [{
          speaker: "Mother Nature",
          text: `We have reached ${level.place}, where people are facing ${level.crisis.toLowerCase()}. We cannot control every hazard, but we can choose how to prepare and who to protect.`
        }];
    setDialogue(opening);
    updatePanels();
    draw();
  }

  function activeStation() {
    if (!level || ended) return null;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const station of stations) {
      if (station.done) continue;
      const dx = player.x - (station.x * tile + tile / 2);
      const dy = player.y - (station.y * tile + tile / 2);
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = station;
      }
    }
    return nearestDistance <= interactionRange ? nearest : null;
  }

  function stationInSight() {
    if (!level || ended || viewMode !== "fps") return null;
    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const wall = castRay(player.angle);
    let nearest = null;
    let nearestDepth = Infinity;
    for (const station of stations) {
      if (station.done) continue;
      const dx = station.x * tile + tile / 2 - player.x;
      const dy = station.y * tile + tile / 2 - player.y;
      const depth = dx * directionX + dy * directionY;
      const lateral = Math.abs(-dx * directionY + dy * directionX);
      if (depth < 20 || depth > interactionRange || lateral > Math.max(12, depth * .1)) continue;
      if (wall.distance + 4 < depth || depth >= nearestDepth) continue;
      nearest = station;
      nearestDepth = depth;
    }
    return nearest;
  }

  function focusedStation() {
    return stationInSight() || activeStation();
  }

  function interact() {
    const station = focusedStation();
    if (!station) {
      setDialogue(lines("Mother Nature", viewMode === "fps"
        ? "Walk right up to a resident or mission landmark, then aim at them and press E or click."
        : "Move close to a marked location. Press E there to hear from someone in the community."));
      return;
    }
    currentStation = station;
    setDialogue(lines(station.npc, station.talked
      ? `We still need help here: ${station.task.toLowerCase()}.`
      : `${level.hazard} Our community needs you to ${station.task.toLowerCase()}. We need a plan that protects everyone.`));
    station.talked = true;
  }

  function useCommand(command) {
    if (mode !== "playing" || ended) return;
    const station = focusedStation();
    if (command === "SHORTCUT") {
      takeShortcut();
      return;
    }
    if (!station) {
      setDialogue(lines("Mother Nature", "Go to a marked location first. Each person there has a different way you can help."));
      return;
    }
    currentStation = station;
    if (command === "TALK") {
      station.talked = true;
      let consequence = " The community is ready to work with you.";
      if (idHasHostility()) consequence = " People remember that the fishing village was left behind.";
      if (gameState.displacedCommunities) consequence += " Families displaced by an earlier disaster need safe shelter.";
      if (gameState.regionalSmoke) consequence += " Smoke from earlier fires is making the response harder.";
      setDialogue(lines(station.npc, `${station.task}. What can our community do together?${consequence}`));
      return;
    }
    if (command === "ACT") {
      if (station.action !== "ACT") {
        setDialogue(lines(station.npc, `I can help organize people, but this needs a hands-on build. Choose BUILD here to ${station.task.toLowerCase()}.`));
        return;
      }
      completeTask(station);
      return;
    }
    if (command === "BUILD") {
      if (station.action !== "BUILD") {
        setDialogue(lines(station.npc, "People need to be guided to safety here. Choose ACT to coordinate the response."));
        return;
      }
      completeTask(station);
    }
  }

  function idHasHostility() {
    return Boolean(gameState.villagersHostile && level.id !== 1);
  }

  function completeTask(station) {
    station.done = true;
    gameState.adjustStewardship(8);
    gameState.adjustEmissions(-4);
    gameState[station.effect] = true;
    if (level.id === 11) food = Math.min(100, food + (station.effect === "cooperative" ? 45 : 12));
    if (station.effect === "mangroves") gameState.mangrovesRestored = true;
    if (station.effect === "shelter") gameState.refugeesProtected = true;
    if (station.effect === "firebreak") gameState.firebreakBuilt = true;
    if (station.effect === "barrier") gameState.coastalBarrierBuilt = true;
    if (station.effect === "cleanPower") gameState.cleanPowerOnline = true;
    setDialogue(lines("Mother Nature", taskResponse(station)));
    if (stations.every((entry) => entry.done)) {
      window.setTimeout(() => {
        if (!ended) finishLevel(true);
      }, 1100);
    }
    updatePanels();
  }

  function taskResponse(station) {
    if (station.response) return station.response;
    if (station.effect === "mangroves") return "The mangroves are taking root. Their tangled roots will soften the waves and shelter marine life.";
    if (station.effect === "shelter" && level.id === 1) return "Families are safe in the storm shelter. The village chose to protect everyone, not just the resort.";
    if (station.effect === "shelter") return "The Colorado shelter is open. Neighbors have a warm, safe place while the snow and flood warnings pass.";
    if (station.effect === "firebreak") return "The firebreak is clear. Crews and wildlife now have a safer corridor away from the advancing flames.";
    if (station.effect === "barrier") return "The coastal foundations are reinforced. A nature-based barrier will absorb waves and protect the shoreline.";
    return "The fossil-fuel plants are offline. Cleaner power slows the warming pressure on every region.";
  }

  function takeShortcut() {
    if (shortcutUsed || ended) {
      setDialogue(lines("Mother Nature", "That shortcut has already been used here. The remaining work is still possible."));
      return;
    }
    shortcutUsed = true;
    gameState.adjustStewardship(-12);
    gameState.adjustEmissions(level.id === 4 || level.id === 15 ? 15 : 10);
    if (level.id === 1) {
      gameState.villagersHostile = true;
      setDialogue(lines("Corporate Liaison", level.shortcut));
    } else {
      gameState.buildingWarningsIgnored = true;
      setDialogue(lines("Corporate Liaison", level.shortcut));
      secondsLeft = Math.min(level.timer, secondsLeft + 8);
    }
    for (const station of stations) station.done = true;
    updatePanels();
    window.setTimeout(() => {
      if (!ended) finishLevel(true);
    }, 1400);
  }

  function finishLevel(stabilized) {
    if (ended) return;
    ended = true;
    gameState.recordRegion(level.id, stabilized);
    if (!stabilized) {
      gameState.displacedCommunities = true;
      gameState.regionalSmoke = true;
      gameState.extremeWeather = true;
    }
    updatePanels();
    if (level.id === 15) {
      ending = true;
      const verdict = gameState.ending();
      showOverlay(verdict.title, verdict.text, "Restart the run", startNewRun);
      setDialogue(lines("Grandma Nature", verdict.text));
    } else if (stabilized) {
      const next = byId(level.id + 1);
      showOverlay("Region stabilized", `The community has a safer path forward. Your choices will shape the conditions in ${next.place}.`, `Continue to Level ${next.id}`, () => loadLevel(next.id, false));
      setDialogue(lines("Mother Nature", `We did it together. ${next.place} is next, and our choices will travel with us.`));
    } else {
      gameState.displacedCommunities = true;
      gameState.regionalSmoke = true;
      gameState.extremeWeather = true;
      const next = byId(level.id + 1);
      showOverlay("The disaster struck", "The region was not stabilized in time. Displaced families, smoke, and harsher weather will follow the campaign.", `Continue to Level ${next.id}`, () => loadLevel(next.id, false));
      setDialogue(lines("Mother Nature", "We ran out of time. The disaster has struck, and the people displaced here will need support in the next region."));
    }
  }

  function startNewRun() {
    Object.assign(gameState, new GameState());
    priorWinsSelect.value = "0";
    selectedMapLevel = 1;
    loadLevel(1, false);
    showStartMenu();
  }

  function showOverlay(title, text, buttonText, callback) {
    showPanel(title, text, [{ label: buttonText, action: callback }]);
  }

  function showPanel(title, text, actions) {
    overlay.innerHTML = "";
    const panel = document.createElement("div");
    panel.className = "overlay-panel";
    const heading = document.createElement("h2");
    heading.textContent = title;
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    const buttons = document.createElement("div");
    buttons.className = "overlay-actions";
    for (const item of actions) {
      const button = document.createElement("button");
      button.className = item.primary ? "primary-button" : "quiet-button";
      button.type = "button";
      button.textContent = item.label;
      button.addEventListener("click", item.action, { once: true });
      buttons.append(button);
    }
    panel.append(heading, paragraph, buttons);
    overlay.append(panel);
    overlay.classList.remove("hidden");
  }

  function showStartMenu() {
    mode = "menu";
    layout.classList.remove("map-mode");
    sidebar.classList.remove("map-mode");
    mapToolbar.classList.add("hidden");
    showPanel(
      "Hear Our Voices",
      "Grandma Nature is coming home. Mother Nature needs help repairing the harm and preparing communities for what comes next. Your choices leave a mark.",
      [
        { label: "Begin story", primary: true, action: () => runCutscene(0) },
        { label: "World map", action: () => enterWorldMap("menu") }
      ]
    );
  }

  const cutscenePages = [
    {
      title: "Grandma is coming home",
      text: "Mother Nature hears that her mother, Grandma Nature, is returning from a long journey to see how Earth is doing. The planet's ecosystems are under strain, and Mother Nature cannot mend every wound alone."
    },
    {
      title: "People are part of the story",
      text: "Across 15 regions, people face storms, fires, floods, heat, drought, and changing coastlines. Climate change does not cause every disaster, but it can make some hazards worse. Communities also have different resources and different risks."
    },
    {
      title: "Your objective",
      text: "You represent humanity. Work with local people to reduce harm, prepare for disasters, and choose who gets protected. You cannot control every storm, but your decisions affect emissions, safety, and recovery. Grandma Nature will judge the campaign by how many regions people helped stabilize."
    }
  ];

  function runCutscene(pageIndex) {
    mode = "intro";
    const page = cutscenePages[pageIndex];
    if (!page) {
      enterWorldMap("menu");
      return;
    }
    showPanel(page.title, page.text, [
      { label: pageIndex === cutscenePages.length - 1 ? "View world map" : "Continue", primary: true, action: () => runCutscene(pageIndex + 1) },
      { label: "Skip to map", action: () => enterWorldMap("menu") }
    ]);
  }

  function enterWorldMap(returnMode) {
    setHudVisible(true);
    mapReturnMode = returnMode;
    mode = "map";
    overlay.classList.add("hidden");
    mapToolbar.classList.remove("hidden");
    mapInfo.classList.remove("hidden");
    layout.classList.add("map-mode");
    sidebar.classList.add("map-mode");
    if (!mapLevelSelect.options.length) {
      for (const entry of LevelRegistry) {
        const option = document.createElement("option");
        option.value = String(entry.id);
        option.textContent = `${String(entry.id).padStart(2, "0")} · ${entry.place}`;
        mapLevelSelect.append(option);
      }
    }
    updateMapSelection(selectedMapLevel);
    drawWorldMap();
  }

  function updateMapSelection(id) {
    const selected = byId(Number(id));
    if (!selected) return;
    selectedMapLevel = selected.id;
    mapLevelSelect.value = String(selected.id);
    document.getElementById("map-level-title").textContent = `Level ${selected.id} · ${selected.place}`;
    document.getElementById("map-level-crisis").textContent = `${selected.crisis}: ${selected.impact}`;
    document.getElementById("map-level-status").textContent = `Ready · ${selected.timer}s · ${selected.hazard}`;
    mapPlayButton.disabled = false;
    mapPlayButton.textContent = `Enter Level ${selected.id}`;
    canvas.setAttribute("aria-label", `World map. Level ${selected.id}, ${selected.place} selected.`);
    drawWorldMap();
  }

  function leaveWorldMap() {
    layout.classList.remove("map-mode");
    sidebar.classList.remove("map-mode");
    mapToolbar.classList.add("hidden");
    mapInfo.classList.add("hidden");
    if (mapReturnMode === "playing") {
      mode = "playing";
      overlay.classList.add("hidden");
    } else if (mapReturnMode === "paused") {
      mode = "paused";
      showPauseMenu();
    } else {
      showStartMenu();
    }
  }

  function showPauseMenu() {
    mode = "paused";
    keys.clear();
    showPanel("Game paused", "The disaster timer is stopped. Resume when you’re ready, or check the world map.", [
      { label: "Resume", primary: true, action: () => { mode = "playing"; overlay.classList.add("hidden"); } },
      { label: "World map", action: () => enterWorldMap("paused") },
      { label: "Main menu", action: showStartMenu }
    ]);
  }

  function updatePanels() {
    if (!level) return;
    document.getElementById("level-title").textContent = `Level ${level.id} · ${level.place}`;
    document.getElementById("level-description").textContent = level.theme;
    document.getElementById("level-impact").textContent = `${level.crisis}: ${level.impact}`;
    document.getElementById("hazard").textContent = `HAZARD: ${level.hazard}`;
    document.getElementById("timer").textContent = `${Math.max(0, Math.ceil(secondsLeft))}s`;
    document.getElementById("timer-meter").style.width = `${Math.max(0, secondsLeft / (level.timer * gameState.timerMultiplier()) * 100)}%`;
    document.getElementById("karma-value").textContent = `${gameState.greed_vs_stewardship > 0 ? "+" : ""}${gameState.greed_vs_stewardship}`;
    document.getElementById("karma-meter").style.width = `${(gameState.greed_vs_stewardship + 100) / 2}%`;
    document.getElementById("carbon-value").textContent = `${gameState.carbon_emissions_level} / 100`;
    document.getElementById("carbon-meter").style.width = `${gameState.carbon_emissions_level}%`;
    document.getElementById("prevented-value").textContent = `${gameState.disasters_prevented} / 15`;
    updateHazardMeter();
    const consequences = [
      idHasHostility() ? "Fishing villagers distrust you." : "",
      gameState.displacedCommunities ? "Displaced families need shelter." : "",
      gameState.regionalSmoke ? "Smoke haze carries forward." : "",
      gameState.extremeWeather ? "Extreme weather is worsening." : ""
    ].filter(Boolean).join(" ");
    document.getElementById("world-effects").textContent = `Stewardship: positive is community care. Emissions: ${gameState.disasterIntensity()} intensity · future timer ×${gameState.timerMultiplier().toFixed(2)}.${consequences ? ` ${consequences}` : ""}`;
    const objectiveList = document.getElementById("objectives");
    objectiveList.innerHTML = "";
    for (const station of stations) {
      const item = document.createElement("li");
      item.textContent = station.task;
      item.classList.toggle("done", station.done);
      objectiveList.append(item);
    }
    const nearby = focusedStation();
    document.getElementById("nearby-hint").textContent = nearby
      ? `${nearby.npc} ${viewMode === "fps" ? "is in your sights" : "is nearby"}. E to talk · ${nearby.action} to ${nearby.task.toLowerCase()}.`
      : viewMode === "fps"
        ? "Walk up close to a resident or mission landmark to interact."
        : "Move near a marked place and press E. TALK reveals what the community needs.";
    renderDialogue();
  }

  function updateHazardMeter() {
    const card = document.getElementById("hazard-meter-card");
    const type = level.hazardType;
    const visible = type === "heat" || type === "food" || type === "whiplash";
    card.classList.toggle("hidden", !visible);
    if (!visible) return;
    const label = document.getElementById("hazard-meter-label");
    const value = document.getElementById("hazard-meter-value");
    const meter = document.getElementById("hazard-meter");
    if (type === "food") {
      label.textContent = "Community food supply";
      value.textContent = `${Math.ceil(food)}%`;
      meter.style.width = `${food}%`;
      meter.style.background = food < 30 ? "#ff8875" : "#f1a365";
    } else if (type === "whiplash") {
      const floodPhase = elapsed >= level.timer / 2;
      label.textContent = "Weather cycle";
      value.textContent = floodPhase ? "Flood" : "Heat";
      meter.style.width = `${Math.min(100, elapsed / 90 * 100)}%`;
      meter.style.background = floodPhase ? "#6ec8e0" : "#f1a365";
    } else {
      label.textContent = "Heat strain";
      value.textContent = `${Math.ceil(heat)}%`;
      meter.style.width = `${heat}%`;
      meter.style.background = heat > 70 ? "#ff8875" : "#f1a365";
    }
  }

  function advanceDialogue() {
    const hadLine = !dialogue.complete;
    dialogue.advance();
    renderDialogue();
    if (!hadLine && dialogueAfter) {
      const callback = dialogueAfter;
      dialogueAfter = null;
      callback();
    }
  }

  function keyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === "escape") {
      if (mode === "playing" && !ended) showPauseMenu();
      else if (mode === "paused") {
        mode = "playing";
        overlay.classList.add("hidden");
      }
      return;
    }
    if (mode !== "playing") return;
    if (key === "v") {
      const modes = ["fps", "isometric", "topdown"];
      setViewMode(modes[(modes.indexOf(viewMode) + 1) % modes.length]);
      return;
    }
    if (key === "h") {
      setHudVisible(shell.classList.contains("hud-collapsed"));
      return;
    }
    if (key === "e") interact();
    if (key === "enter" || key === " ") advanceDialogue();
    if (key === "1") useCommand("ACT");
    if (key === "2") useCommand("BUILD");
    if (key === "3") useCommand("TALK");
    if (key === "4") useCommand("SHORTCUT");
  }

  const keys = new Set();
  const sidebarTablist = document.querySelector(".sidebar-tabs");
  const sidebarTabs = [...sidebarTablist.querySelectorAll('[role="tab"]')];

  function activateSidebarTab(tab, moveFocus = false) {
    for (const button of sidebarTabs) {
      const selected = button === tab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
      button.classList.toggle("active", selected);
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      panel.hidden = !selected;
      panel.classList.toggle("active", selected);
    }
    if (moveFocus) tab.focus();
  }

  sidebarTabs.forEach((tab) => tab.addEventListener("click", () => activateSidebarTab(tab)));
  sidebarTablist.addEventListener("keydown", (event) => {
    const currentIndex = sidebarTabs.indexOf(document.activeElement);
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (Math.max(0, currentIndex) + direction + sidebarTabs.length) % sidebarTabs.length;
      activateSidebarTab(sidebarTabs[nextIndex], true);
    }
  });

  hudToggle.addEventListener("click", () => {
    const visible = shell.classList.contains("hud-collapsed");
    setHudVisible(visible);
  });

  function setHudVisible(visible) {
    shell.classList.toggle("hud-collapsed", !visible);
    hudToggle.setAttribute("aria-expanded", String(visible));
    hudToggle.setAttribute("aria-label", `${visible ? "Hide" : "Show"} game interface`);
  }

  function setViewMode(nextMode) {
    viewMode = nextMode;
    const labels = {
      fps: ["FPS", "Change camera from first-person view to isometric view"],
      isometric: ["ISO", "Change camera from isometric view to top-down view"],
      topdown: ["2D", "Change camera from top-down view to first-person view"]
    };
    viewToggle.textContent = labels[viewMode][0];
    viewToggle.setAttribute("aria-pressed", String(viewMode === "fps"));
    viewToggle.setAttribute("aria-label", labels[viewMode][1]);
    document.getElementById("movement-help").innerHTML = viewMode === "fps"
      ? "<kbd>WASD</kbd> move · <kbd>←→</kbd> look"
      : "<kbd>WASD</kbd> / <kbd>↑↓←→</kbd> move";
  }

  viewToggle.addEventListener("click", () => {
    const modes = ["fps", "isometric", "topdown"];
    setViewMode(modes[(modes.indexOf(viewMode) + 1) % modes.length]);
  });

  window.addEventListener("keydown", (event) => {
    keyDown(event);
    if (mode === "playing") keys.add(event.key.toLowerCase());
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  document.querySelectorAll("[data-command]").forEach((button) => {
    button.addEventListener("click", () => useCommand(button.dataset.command));
  });
  canvas.addEventListener("click", (event) => {
    if (mode === "map") selectMapMarker(event);
    else if (mode === "playing" && viewMode === "fps" && !ended) fireRestorationPulse();
  });
  mapLevelSelect.addEventListener("change", () => updateMapSelection(mapLevelSelect.value));
  mapPlayButton.addEventListener("click", () => {
    loadLevel(selectedMapLevel, selectedMapLevel === 15 && mapReturnMode === "menu");
  });
  document.getElementById("map-back").addEventListener("click", leaveWorldMap);
  document.getElementById("world-map-button").addEventListener("click", () => {
    const returnMode = mode === "paused" ? "paused" : mode === "playing" && !ended ? "playing" : "menu";
    enterWorldMap(returnMode);
  });
  document.getElementById("pause-button").addEventListener("click", () => {
    if (mode === "playing" && !ended) showPauseMenu();
    else if (mode === "paused") {
      mode = "playing";
      overlay.classList.add("hidden");
    }
  });
  levelSelect.addEventListener("change", () => loadLevel(Number(levelSelect.value), true));
  priorWinsSelect.addEventListener("change", () => {
    if (level && level.id === 15 && !ending) {
      gameState.seedEarlierRegions(Number(priorWinsSelect.value));
      updatePanels();
    }
  });
  document.getElementById("restart").addEventListener("click", startNewRun);

  function update(delta) {
    if (mode === "playing") {
      dialogue.update(delta);
      renderDialogue();
    }
    if (mode === "playing" && !ended) {
      elapsed += delta;
      hazardClock += delta;
      const objectivesComplete = stations.length > 0 && stations.every((station) => station.done);
      if (!objectivesComplete) secondsLeft -= delta;
      let dx = 0;
      let dy = 0;
      let speed = player.speed;
      if ((level.hazardType === "heat" && heat > 75) || (level.hazardType === "whiplash" && elapsed < level.timer / 2 && heat > 75)) speed *= .72;
      if (level.hazardType === "conflict" && !stations.some((station) => station.effect === "treaty" && station.done)
        && Math.hypot(player.x - 400, player.y - 224) < 70) speed *= .5;
      if (viewMode === "fps") {
        const turn = Number(keys.has("arrowright")) - Number(keys.has("arrowleft"));
        player.angle = (player.angle + turn * 2.25 * delta) % (Math.PI * 2);
        let forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
        let strafe = Number(keys.has("d")) - Number(keys.has("a"));
        if (elapsed < scrambledUntil) {
          forward *= -1;
          strafe *= -1;
        }
        const magnitude = Math.hypot(forward, strafe) || 1;
        forward /= magnitude;
        strafe /= magnitude;
        dx = (Math.cos(player.angle) * forward - Math.sin(player.angle) * strafe) * speed * delta;
        dy = (Math.sin(player.angle) * forward + Math.cos(player.angle) * strafe) * speed * delta;
      } else {
        if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
        if (keys.has("arrowright") || keys.has("d")) dx += 1;
        if (keys.has("arrowup") || keys.has("w")) dy -= 1;
        if (keys.has("arrowdown") || keys.has("s")) dy += 1;
        if (elapsed < scrambledUntil) {
          dx *= -1;
          dy *= -1;
        }
        const magnitude = Math.hypot(dx, dy) || 1;
        dx = dx / magnitude * speed * delta;
        dy = dy / magnitude * speed * delta;
      }
      const moveX = dx;
      const moveY = dy;
      movePlayerBy(moveX, moveY);
      if (level.hazardType === "erosion") {
        erosionSteps = Math.min(5, Math.floor(elapsed / 15));
      }
      const bounds = safeBounds();
      player.x = Math.max(bounds.left, Math.min(bounds.right, player.x));
      player.y = Math.max(bounds.top, Math.min(bounds.bottom, player.y));
      if (!objectivesComplete) updateRegionalHazards(delta);
      player.x = Math.max(bounds.left, Math.min(bounds.right, player.x));
      player.y = Math.max(bounds.top, Math.min(bounds.bottom, player.y));
      if (secondsLeft <= 0) {
        secondsLeft = 0;
        finishLevel(false);
      }
      updatePanels();
    }
  }

  function safeBounds() {
    const margin = level && level.hazardType === "erosion" ? erosionSteps * 24 : 0;
    return {
      left: 12 + margin,
      right: canvas.width - 12 - margin,
      top: 76 + margin,
      bottom: canvas.height - 12 - margin
    };
  }

  function updateRegionalHazards(delta) {
    const type = level.hazardType;
    hazardHitCooldown = Math.max(0, hazardHitCooldown - delta);

    if (type === "heat" || (type === "whiplash" && elapsed < level.timer / 2)) {
      const shaded = player.x > 260 && player.x < 540 && player.y < 255;
      heat = Math.max(0, Math.min(100, heat + delta * (shaded ? -18 : 7)));
      if (heat >= 100) {
        heat = 55;
        secondsLeft -= 3;
        document.getElementById("hazard-status").textContent = "Heat exhaustion: find shade to recover.";
      }
    }

    if (type === "food") {
      food = Math.max(0, food - delta * .34);
      if (food === 0 && Math.floor(hazardClock) % 8 === 0) secondsLeft -= delta * 1.8;
    }

    if (type === "dust" && hazardClock >= nextHazardAt) {
      scrambledUntil = elapsed + 2.2;
      nextHazardAt = hazardClock + 9;
    }

    if (type === "fire" && hazardClock >= nextFireSpread && fireTiles.length < 12) {
      const source = fireTiles[Math.floor(Math.random() * fireTiles.length)] || { x: 12, y: 7 };
      fireTiles.push({
        x: Math.max(2, Math.min(22, source.x + Math.floor(Math.random() * 5) - 2)),
        y: Math.max(2, Math.min(12, source.y + Math.floor(Math.random() * 5) - 2))
      });
      nextFireSpread = hazardClock + 8;
    }

    if (["wind", "sandstorm", "hurricane", "compound"].includes(type) && hazardClock >= nextHazardAt) {
      lastWind = hazardClock;
      windDirection *= -1;
      const strength = type === "hurricane" ? 34 : type === "compound" ? 22 : type === "sandstorm" ? 20 : 16;
      movePlayerBy(windDirection * strength, 0);
      nextHazardAt = hazardClock + (type === "hurricane" ? 4.5 : 6);
      if (type === "hurricane" || type === "compound" || type === "wind") spawnImpactWarning();
    }

    if (type === "flood" || (type === "whiplash" && elapsed >= level.timer / 2)) {
      if (hazardClock >= nextHazardAt) {
        if (player.y > 170 && player.y < 420) movePlayerBy(windDirection * 28, 0);
        windDirection *= -1;
        nextHazardAt = hazardClock + 6;
      }
    }

    if (type === "icefall" || type === "landslide") {
      if (hazardClock >= nextHazardAt) {
        spawnImpactWarning();
        nextHazardAt = hazardClock + (type === "icefall" ? 7 : 6.5);
      }
    }

    if (type === "whiplash" && elapsed >= level.timer / 2 && !phaseAnnounced) {
      phaseAnnounced = true;
      document.getElementById("hazard-status").textContent = "Weather flip: flash-flood currents are sweeping the basin.";
    }

    if (type === "erosion") {
      if (erosionSteps > lastErosionAnnounced) {
        lastErosionAnnounced = erosionSteps;
        document.getElementById("hazard-status").textContent = `The coast receded. Safe map area: ${Math.max(28, 100 - erosionSteps * 14)}%.`;
      }
    }

    if (type === "saltwater" && Math.floor(elapsed / 15) > Math.floor((elapsed - delta) / 15)) {
      document.getElementById("hazard-status").textContent = "Saltwater is spreading inland. Stay off the pale, contaminated tiles.";
    }

    if (type === "conflict" && !stations.some((station) => station.effect === "treaty" && station.done)) {
      document.getElementById("hazard-status").textContent = "Water-sharing tensions are slowing travel. Mediate a fair treaty.";
    } else if (type === "dust" && elapsed < scrambledUntil) {
      document.getElementById("hazard-status").textContent = "Dust devil! Controls are briefly scrambled.";
    } else if (type === "fire" && fireTiles.length > 2) {
      document.getElementById("hazard-status").textContent = "Fire is spreading. Re-wet peatland and avoid the burning patches.";
    } else if (type === "food" && food < 35) {
      document.getElementById("hazard-status").textContent = "Food supplies are running low. Get the cooperative food bank running.";
    } else if (type === "heat" && heat > 65) {
      document.getElementById("hazard-status").textContent = "Heat is building. Cool off in shade between tasks.";
    } else if (type === "icefall") {
      document.getElementById("hazard-status").textContent = "Icefall warnings appear before each impact. Keep moving.";
    } else if (type === "landslide") {
      document.getElementById("hazard-status").textContent = "Watch the hillside for a sliding-rock warning.";
    } else if (type === "wind" || type === "hurricane") {
      document.getElementById("hazard-status").textContent = "Strong gusts can push you off course. Keep an eye on the wind.";
    } else if (type === "sandstorm") {
      document.getElementById("hazard-status").textContent = "Sand gusts push across the valley. Hold your route.";
    } else if (type === "flood") {
      document.getElementById("hazard-status").textContent = "Flood currents periodically sweep across the road.";
    } else if (type === "whiplash" && elapsed < level.timer / 2) {
      document.getElementById("hazard-status").textContent = "Heat drains stamina first; the basin floods after the weather flips.";
    } else if (type === "saltwater") {
      document.getElementById("hazard-status").textContent = "The saltwater edge is advancing from the coast.";
    } else if (type === "dust") {
      document.getElementById("hazard-status").textContent = "Dust devils periodically scramble your direction.";
    } else if (type === "erosion") {
      document.getElementById("hazard-status").textContent = "Shore tiles collapse every 15 seconds. Stay inside the highlighted coast.";
    } else if (type === "compound") {
      document.getElementById("hazard-status").textContent = "Smoke, snowmelt floods, and coastal water are converging.";
    }

    for (const event of hazardEvents) {
      event.life -= delta;
      if (!event.hit && event.life <= 0) {
        event.hit = true;
        if (Math.hypot(player.x - event.x, player.y - event.y) < 52 && hazardHitCooldown === 0) {
          movePlayerBy(player.x < event.x ? -38 : 38, player.y < event.y ? -26 : 26);
          secondsLeft = Math.max(0, secondsLeft - 3);
          hazardHitCooldown = 2;
          document.getElementById("hazard-status").textContent = "A hazard struck nearby! You lost a few seconds.";
        }
      }
    }
    hazardEvents = hazardEvents.filter((event) => event.life > -.5);

    if (type === "fire" && hazardHitCooldown === 0 && fireTiles.some((spot) => Math.hypot(player.x - (spot.x * tile + 16), player.y - (spot.y * tile + 16)) < 28)) {
      secondsLeft = Math.max(0, secondsLeft - 2);
      movePlayerBy(player.x < 400 ? -20 : 20, 0);
      hazardHitCooldown = 2;
    }
  }

  function spawnImpactWarning() {
    hazardEvents.push({
      x: 65 + Math.random() * (canvas.width - 130),
      y: 75 + Math.random() * (canvas.height - 150),
      life: 1.5,
      hit: false
    });
  }

  function drawRegionalHazards() {
    const type = level.hazardType;
    ctx.save();

    if (type === "heat" || (type === "whiplash" && elapsed < level.timer / 2)) {
      ctx.fillStyle = `rgba(247,174,88,${.025 + heat / 800})`;
      ctx.fillRect(0, 32, canvas.width, canvas.height - 32);
      ctx.fillStyle = "#fff1bd55";
      ctx.fillRect(276, 142, 248, 106);
      ctx.strokeStyle = "#f4e3a9aa";
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(276, 142, 248, 106);
      ctx.setLineDash([]);
      ctx.fillStyle = "#f7f0d7";
      ctx.font = "10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("COOLING SHADE", 400, 136);
    }

    if (type === "flood" || (type === "whiplash" && elapsed >= level.timer / 2)) {
      const currentY = type === "whiplash" ? 210 + Math.sin(elapsed * 1.8) * 55 : 300 + Math.sin(elapsed * 1.4) * 22;
      ctx.fillStyle = "rgba(60,163,190,.34)";
      ctx.fillRect(0, currentY, canvas.width, 48);
      ctx.strokeStyle = "#c2edf1a8";
      ctx.lineWidth = 2;
      for (let x = 0; x < canvas.width; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x + (elapsed * 45) % 44, currentY + 18);
        ctx.lineTo(x + 22 + (elapsed * 45) % 44, currentY + 18);
        ctx.stroke();
      }
    }

    if (type === "fire") {
      for (const spot of fireTiles) {
        const x = spot.x * tile;
        const y = spot.y * tile;
        ctx.fillStyle = "#e45d2d88";
        ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        ctx.fillStyle = "#ffc45a";
        ctx.beginPath();
        ctx.moveTo(x + 7, y + 27);
        ctx.lineTo(x + 14, y + 8 - Math.sin(elapsed * 8 + spot.x) * 3);
        ctx.lineTo(x + 19, y + 21);
        ctx.lineTo(x + 26, y + 4 - Math.cos(elapsed * 7 + spot.y) * 3);
        ctx.lineTo(x + 25, y + 28);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(78,57,51,.12)";
      ctx.fillRect(0, 32, canvas.width, canvas.height - 32);
    }

    if (type === "saltwater") {
      const frontRow = 14 - Math.min(7, Math.floor(elapsed / 15));
      ctx.fillStyle = "rgba(226,225,192,.35)";
      ctx.fillRect(0, frontRow * tile, canvas.width, canvas.height - frontRow * tile);
      ctx.strokeStyle = "#fff4d1";
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(0, frontRow * tile);
      ctx.lineTo(canvas.width, frontRow * tile);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (type === "erosion") {
      const bounds = safeBounds();
      ctx.fillStyle = "rgba(28,50,53,.77)";
      ctx.fillRect(0, 0, canvas.width, bounds.top);
      ctx.fillRect(0, bounds.bottom, canvas.width, canvas.height - bounds.bottom);
      ctx.fillRect(0, bounds.top, bounds.left, bounds.bottom - bounds.top);
      ctx.fillRect(bounds.right, bounds.top, canvas.width - bounds.right, bounds.bottom - bounds.top);
      ctx.strokeStyle = "#e5d7a4";
      ctx.lineWidth = 2;
      ctx.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
    }

    if (type === "conflict" && !stations.some((station) => station.effect === "treaty" && station.done)) {
      for (const [x, color] of [[376, "#d88958"], [424, "#81a3ba"]]) {
        ctx.fillStyle = "#372f29";
        ctx.fillRect(x - 9, 224, 18, 30);
        ctx.fillStyle = color;
        ctx.fillRect(x - 8, 205, 16, 20);
        ctx.fillStyle = "#f3d9b4";
        ctx.fillRect(x - 5, 194, 10, 11);
      }
      ctx.fillStyle = "#f7ecd0";
      ctx.font = "10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("WATER DISPUTE", 400, 185);
    }

    if (type === "dust" || type === "sandstorm" || type === "hurricane" || type === "compound") {
      const alpha = type === "hurricane" ? .11 : type === "sandstorm" ? .09 : .055;
      ctx.strokeStyle = `rgba(237,221,184,${alpha + Math.sin(elapsed * 2) * .025})`;
      ctx.lineWidth = type === "hurricane" ? 3 : 2;
      for (let i = 0; i < 10; i += 1) {
        const y = (i * 59 + elapsed * (type === "hurricane" ? 28 : 18)) % canvas.height;
        const x = (i * 113 + elapsed * windDirection * 24) % canvas.width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 48, y - 10);
        ctx.stroke();
      }
    }

    for (const event of hazardEvents) {
      if (event.hit) continue;
      const radius = event.life > 0 ? 14 + (1.5 - event.life) * 13 : 34;
      ctx.beginPath();
      ctx.arc(event.x, event.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = event.life > 0 ? "#ffcd5460" : "#ff765f62";
      ctx.fill();
      ctx.strokeStyle = event.life > 0 ? "#ffe39b" : "#ffd0bb";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fff4dc";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(event.life > 0 ? "!" : "!", event.x, event.y + 4);
    }

    ctx.restore();
  }

  const obstacleLooks = {
    debris: ["#72665b", "#c5a989", "WOOD"],
    ice: ["#91c9d6", "#efffff", "ICE"],
    boulder: ["#806f57", "#d0b985", "ROCK"],
    fire: ["#b7442e", "#ffcb59", "FIRE"],
    flood: ["#347f99", "#a9e3e8", "LOG"],
    scrub: ["#777044", "#b2a25f", "THORN"],
    dune: ["#b99158", "#f0d48b", "SAND"],
    reed: ["#667d4b", "#d1c16d", "REED"],
    rock: ["#777064", "#c8bd9f", "ROCK"],
    salt: ["#d0cdb7", "#fff4d4", "SALT"],
    crop: ["#8a784a", "#d7bc68", "CROP"],
    log: ["#644d39", "#b08756", "LOG"],
    wire: ["#4c5450", "#d49a59", "WIRE"],
    reef: ["#786b57", "#cfb891", "REEF"],
    rubble: ["#726d66", "#c7b5a2", "RUBBLE"]
  };

  function drawObstacles() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const obstacle of level.obstacles) {
      const x = obstacle.x * tile;
      const y = obstacle.y * tile;
      const [fill, highlight, label] = obstacleLooks[obstacle.type];
      ctx.fillStyle = "#1019128c";
      ctx.fillRect(x + 3, y + 23, 26, 6);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 22);
      ctx.lineTo(x + 7, y + 10);
      ctx.lineTo(x + 14, y + 4);
      ctx.lineTo(x + 24, y + 7);
      ctx.lineTo(x + 29, y + 19);
      ctx.lineTo(x + 24, y + 25);
      ctx.lineTo(x + 8, y + 25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = highlight;
      ctx.font = "bold 6px ui-monospace, monospace";
      ctx.fillText(label, x + tile / 2, y + 17);
    }
    ctx.restore();
  }

  function draw() {
    if (!level) return;
    const progress = 1 - Math.max(0, secondsLeft) / level.timer;
    const palette = paletteFor(level, progress);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#091513";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (viewMode === "fps") {
      drawFirstPerson(palette, progress);
      drawWorldLabels();
      return;
    }
    ctx.save();
    if (viewMode === "isometric") {
      ctx.setTransform(.6, .3, -.6, .3, 300, 20);
      drawIsometricPlatform();
    }
    for (let y = 0; y < 15; y += 1) {
      for (let x = 0; x < 25; x += 1) {
        drawTile(x, y, palette);
      }
    }
    if (level.id === 15) drawClimateEffects(progress);
    if (level.id === 1) drawStorm(progress);
    drawRegionalHazards(progress);
    if (viewMode === "topdown") {
      drawObstacles();
      for (const station of stations) drawStation(station);
      drawPlayer();
    }
    ctx.restore();
    if (viewMode === "isometric") drawIsometricEntities();
    drawWorldLabels();
  }

  function castRay(angle) {
    const rayX = Math.cos(angle);
    const rayY = Math.sin(angle);
    let mapX = Math.floor(player.x / tile);
    let mapY = Math.floor(player.y / tile);
    const deltaX = Math.abs(1 / (rayX || 1e-12));
    const deltaY = Math.abs(1 / (rayY || 1e-12));
    const stepX = rayX < 0 ? -1 : 1;
    const stepY = rayY < 0 ? -1 : 1;
    let sideX = rayX < 0 ? (player.x / tile - mapX) * deltaX : (mapX + 1 - player.x / tile) * deltaX;
    let sideY = rayY < 0 ? (player.y / tile - mapY) * deltaY : (mapY + 1 - player.y / tile) * deltaY;
    let side = 0;
    let distance = 0;
    let obstacle = null;
    for (let steps = 0; steps < 40; steps += 1) {
      if (sideX < sideY) {
        mapX += stepX;
        distance = sideX;
        sideX += deltaX;
        side = 0;
      } else {
        mapY += stepY;
        distance = sideY;
        sideY += deltaY;
        side = 1;
      }
      if (mapX < 0 || mapX >= 25 || mapY < 0 || mapY >= 15) break;
      obstacle = level.obstacles.find((item) => item.x === mapX && item.y === mapY) || null;
      if (obstacle) break;
    }
    return { distance: Math.max(1, distance * tile), side, obstacle };
  }

  function shadeColor(color, brightness) {
    const value = Number.parseInt(color.slice(1), 16);
    const red = Math.round(((value >> 16) & 255) * brightness);
    const green = Math.round(((value >> 8) & 255) * brightness);
    const blue = Math.round((value & 255) * brightness);
    return `rgb(${red}, ${green}, ${blue})`;
  }

  function drawFirstPerson(palette, progress) {
    const horizon = 198;
    const projection = canvas.width / 2;
    const columns = 400;
    const columnWidth = canvas.width / columns;
    const depthBuffer = new Float32Array(columns);
    const obstacleBuffer = new Array(columns);
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#20394b");
    sky.addColorStop(1, "#b2b18a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, horizon);
    ctx.fillStyle = "#d4c987";
    ctx.globalAlpha = .12;
    for (let i = 0; i < 7; i += 1) {
      const x = (i * 149 + level.id * 31) % canvas.width;
      ctx.fillRect(x, 62 + i % 3 * 20, 72, 2);
    }
    ctx.globalAlpha = 1;
    const ground = ctx.createLinearGradient(0, horizon, 0, canvas.height);
    ground.addColorStop(0, palette.land || "#66754f");
    ground.addColorStop(1, "#17271f");
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, canvas.width, canvas.height - horizon);
    for (let row = horizon + 4; row < canvas.height; row += 4) {
      const distance = projection * 24 / (row - horizon);
      for (let x = 0; x < canvas.width; x += 8) {
        const camera = 2 * x / canvas.width - 1;
        const angle = player.angle + Math.atan(camera * .72);
        const worldX = player.x + Math.cos(angle) * distance;
        const worldY = player.y + Math.sin(angle) * distance;
        const cellX = Math.floor(worldX / tile);
        const cellY = Math.floor(worldY / tile);
        if (cellX < 0 || cellX >= 25 || cellY < 0 || cellY >= 15) continue;
        const variation = (cellX * 17 + cellY * 31 + level.id) % 9;
        const base = variation === 0 ? palette.grass : variation === 1 ? palette.sand : palette.land;
        const shade = Math.max(.28, 1 - distance / 1050);
        ctx.fillStyle = shadeColor(base, shade);
        ctx.fillRect(x, row, 8, 4);
      }
    }

    for (let column = 0; column < columns; column += 1) {
      const camera = 2 * column / columns - 1;
      const angle = player.angle + Math.atan(camera * .72);
      const hit = castRay(angle);
      const correctedDistance = Math.max(1, hit.distance * Math.cos(angle - player.angle));
      depthBuffer[column] = correctedDistance;
      obstacleBuffer[column] = hit.obstacle;
      if (hit.obstacle) continue;
      const wallHeight = Math.min(canvas.height * 1.5, tile * projection / correctedDistance);
      const top = horizon - wallHeight / 2;
      let base = palette.accent || "#718260";
      if (hit.distance > 720) base = "#3e5043";
      const brightness = Math.max(.25, 1 - correctedDistance / 850) * (hit.side ? .72 : 1);
      ctx.fillStyle = shadeColor(base, brightness);
      ctx.fillRect(column * columnWidth, top, columnWidth + 1, wallHeight);
      if (column % 16 === 0) {
        ctx.fillStyle = `rgba(230, 226, 190, ${.06 * brightness})`;
        ctx.fillRect(column * columnWidth, top, columnWidth + 1, wallHeight);
      }
    }

    drawFirstPersonEntities(depthBuffer, obstacleBuffer, projection, horizon, columns);
    if (level.id === 1 || level.hazardType === "wind" || level.hazardType === "sandstorm") {
      ctx.fillStyle = `rgba(204, 218, 198, ${.04 + Math.sin(elapsed * 4) * .025})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (level.hazardType === "flood" && elapsed % 6 > 3) {
      ctx.fillStyle = "rgba(57, 130, 155, .08)";
      ctx.fillRect(0, horizon + 65, canvas.width, canvas.height - horizon - 65);
    }
    drawFirstPersonOverlay();
  }

  function drawFirstPersonEntities(depthBuffer, obstacleBuffer, projection, horizon, columns) {
    const entities = [
      ...level.obstacles.map((obstacle) => ({
        type: "obstacle", obstacle,
        x: obstacle.x * tile + tile / 2,
        y: obstacle.y * tile + tile / 2
      })),
      ...stations.map((station) => ({
        type: "station", station,
        x: station.x * tile + tile / 2,
        y: station.y * tile + tile / 2
      })),
      ...fireTiles.map((spot) => ({
        type: "fire", x: spot.x * tile + tile / 2, y: spot.y * tile + tile / 2
      }))
    ];
    entities.sort((a, b) => {
      return Math.hypot(b.x - player.x, b.y - player.y) - Math.hypot(a.x - player.x, a.y - player.y);
    });
    for (const entity of entities) {
      const dx = entity.x - player.x;
      const dy = entity.y - player.y;
      const depth = dx * Math.cos(player.angle) + dy * Math.sin(player.angle);
      if (depth < 18 || depth > Math.hypot(canvas.width, canvas.height)) continue;
      const lateral = -dx * Math.sin(player.angle) + dy * Math.cos(player.angle);
      const screenX = canvas.width / 2 + lateral * projection / depth;
      const size = Math.min(190, tile * projection / depth);
      const column = Math.max(0, Math.min(columns - 1, Math.floor(screenX / canvas.width * columns)));
      const blockingObstacle = obstacleBuffer[column];
      if (entity.type === "obstacle") {
        if (blockingObstacle !== entity.obstacle && depthBuffer[column] + tile * .35 < depth) continue;
      } else if (depthBuffer[column] + tile * .35 < depth) continue;
      const groundY = horizon + projection * 30 / depth;
      if (entity.type === "station") {
        const station = entity.station;
        ctx.save();
        drawMissionLandmark(screenX, groundY, size, station);
        const speaker = dialogue.current();
        const talking = speaker && speaker.speaker === station.npc;
        if (size > 32) drawResident(screenX - size * .39, groundY, size, station.done, talking);
        if (size > 48 && !station.done) {
          ctx.font = `600 ${Math.max(7, Math.min(11, size * .11))}px ui-monospace, monospace`;
          const label = station.npc.toUpperCase();
          const width = Math.min(160, ctx.measureText(label).width + 12);
          ctx.fillStyle = "#10251de8";
          ctx.fillRect(screenX - width / 2, groundY - size * 1.08, width, 15);
          ctx.fillStyle = "#fff4d4";
          ctx.fillText(label, screenX, groundY - size * 1.08 + 8);
        }
        ctx.restore();
      } else if (entity.type === "fire") {
        ctx.save();
        ctx.fillStyle = "#e45d2d";
        ctx.beginPath();
        ctx.ellipse(screenX, groundY - size * .18, size * .2, size * .3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffc45a";
        ctx.beginPath();
        ctx.ellipse(screenX, groundY - size * .19, size * .1, size * .2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (size > 8) {
        drawFirstPersonObstacle(screenX, groundY, size, entity.obstacle);
      }
    }
  }

  function drawMissionLandmark(x, groundY, size, station) {
    const effect = station.effect;
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(size, size);
    ctx.globalAlpha = station.done ? .68 : 1;
    ctx.fillStyle = "#10191299";
    ctx.beginPath();
    ctx.ellipse(0, -.015, .42, .075, 0, 0, Math.PI * 2);
    ctx.fill();

    if (effect === "shelter" || effect === "powerlines") {
      ctx.fillStyle = "#47372b";
      ctx.beginPath();
      ctx.moveTo(.19, -.39);
      ctx.lineTo(.29, -.44);
      ctx.lineTo(.29, -.08);
      ctx.lineTo(.19, -.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#795b40";
      ctx.fillRect(-.29, -.4, .58, .34);
      ctx.fillStyle = "#d8c49a";
      ctx.fillRect(-.26, -.37, .52, .3);
      ctx.fillStyle = "#bea77e";
      ctx.fillRect(-.26, -.37, .045, .3);
      ctx.fillStyle = "#a88e68";
      ctx.fillRect(-.29, -.08, .58, .025);
      ctx.fillStyle = "#326c65";
      ctx.beginPath();
      ctx.moveTo(-.38, -.39);
      ctx.lineTo(0, -.72);
      ctx.lineTo(.38, -.39);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#244f4c";
      ctx.beginPath();
      ctx.moveTo(-.29, -.52);
      ctx.lineTo(0, -.75);
      ctx.lineTo(.29, -.52);
      ctx.lineTo(.38, -.39);
      ctx.lineTo(0, -.68);
      ctx.lineTo(-.38, -.39);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#86aaa0";
      ctx.lineWidth = .018;
      ctx.beginPath();
      ctx.moveTo(-.25, -.45);
      ctx.lineTo(0, -.67);
      ctx.moveTo(-.12, -.54);
      ctx.lineTo(-.12, -.44);
      ctx.moveTo(.08, -.57);
      ctx.lineTo(.08, -.45);
      ctx.stroke();
      ctx.fillStyle = "#513a2b";
      ctx.fillRect(-.075, -.205, .15, .205);
      ctx.strokeStyle = "#d4bd94";
      ctx.lineWidth = .015;
      ctx.strokeRect(-.075, -.205, .15, .205);
      ctx.fillStyle = "#edcf87";
      ctx.beginPath();
      ctx.arc(.045, -.105, .012, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e7d8b7";
      ctx.fillRect(-.1, -.02, .2, .035);
      ctx.fillStyle = "#a9d8de";
      ctx.fillRect(-.235, -.315, .12, .1);
      ctx.fillRect(.105, -.315, .12, .1);
      ctx.strokeStyle = "#765f47";
      ctx.lineWidth = .018;
      ctx.strokeRect(-.235, -.315, .12, .1);
      ctx.strokeRect(.105, -.315, .12, .1);
      ctx.fillStyle = "#e8d8b5";
      ctx.fillRect(-.18, -.315, .018, .1);
      ctx.fillRect(-.235, -.27, .12, .016);
      ctx.fillRect(.16, -.315, .018, .1);
      ctx.fillRect(.105, -.27, .12, .016);
      ctx.fillStyle = "#436b50";
      ctx.fillRect(.205, -.365, .07, .075);
      ctx.fillStyle = "#eef0d3";
      ctx.fillRect(.234, -.35, .012, .045);
      ctx.fillRect(.218, -.334, .045, .012);
      ctx.fillStyle = "#ece3c4";
      ctx.fillRect(-.255, -.075, .51, .035);
      ctx.fillStyle = "#f4d276";
      ctx.fillRect(-.2, -.455, .4, .058);
      ctx.fillStyle = "#293525";
      ctx.font = "bold .04px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SHELTER", 0, -.426);
    } else if (["mangroves", "windbreak", "nativeTrees", "wetlands"].includes(effect)) {
      ctx.fillStyle = "#73543a";
      ctx.fillRect(-.035, -.35, .07, .32);
      ctx.fillStyle = effect === "mangroves" || effect === "wetlands" ? "#47795b" : "#537b49";
      for (const [cx, cy, radius] of [[-.17, -.35, .18], [.02, -.48, .23], [.2, -.34, .17]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#b0c978";
      ctx.fillRect(-.25, -.15, .5, .035);
      if (effect === "mangroves" || effect === "wetlands") {
        ctx.strokeStyle = "#a78355";
        ctx.lineWidth = .018;
        for (const rootX of [-.16, 0, .16]) {
          ctx.beginPath();
          ctx.moveTo(rootX, -.08);
          ctx.lineTo(rootX - .08, .005);
          ctx.moveTo(rootX, -.08);
          ctx.lineTo(rootX + .08, .005);
          ctx.stroke();
        }
      }
    } else if (["aquifer", "water", "well", "purifier", "fognets", "cistern"].includes(effect)) {
      ctx.fillStyle = "#416c74";
      ctx.fillRect(-.24, -.42, .48, .36);
      ctx.fillStyle = "#80bbc1";
      ctx.fillRect(-.205, -.37, .41, .12);
      ctx.fillStyle = "#d7d2b0";
      ctx.fillRect(-.29, -.12, .58, .05);
      ctx.fillRect(-.2, -.06, .08, .06);
      ctx.fillRect(.12, -.06, .08, .06);
      ctx.fillStyle = "#b9e2dd";
      ctx.fillRect(-.065, -.62, .13, .2);
      ctx.fillRect(-.14, -.55, .28, .07);
      ctx.fillStyle = "#f2d077";
      ctx.fillRect(-.04, -.5, .08, .045);
    } else if (["sensors", "shade", "cleanPower"].includes(effect)) {
      ctx.fillStyle = "#6b563d";
      ctx.fillRect(-.035, -.33, .07, .33);
      ctx.fillStyle = "#396574";
      ctx.beginPath();
      ctx.moveTo(-.34, -.45);
      ctx.lineTo(.34, -.45);
      ctx.lineTo(.25, -.27);
      ctx.lineTo(-.25, -.27);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#a7d7d6";
      ctx.lineWidth = .018;
      ctx.beginPath();
      ctx.moveTo(-.18, -.43);
      ctx.lineTo(-.12, -.29);
      ctx.moveTo(0, -.43);
      ctx.lineTo(0, -.29);
      ctx.moveTo(.18, -.43);
      ctx.lineTo(.12, -.29);
      ctx.stroke();
      ctx.fillStyle = "#f2d077";
      ctx.beginPath();
      ctx.arc(0, -.58, .1, 0, Math.PI * 2);
      ctx.fill();
    } else if (["rice", "seeds", "grain", "foodbank", "drip", "soil", "cooperative", "calendar"].includes(effect)) {
      ctx.fillStyle = "#805e3b";
      ctx.fillRect(-.3, -.27, .6, .24);
      ctx.fillStyle = "#c9a264";
      ctx.beginPath();
      ctx.moveTo(-.34, -.27);
      ctx.lineTo(0, -.47);
      ctx.lineTo(.34, -.27);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8d39b";
      ctx.fillRect(-.22, -.2, .44, .12);
      ctx.fillStyle = "#557c47";
      for (const cropX of [-.16, -.05, .06, .17]) {
        ctx.fillRect(cropX, -.08, .025, .11);
        ctx.fillRect(cropX - .04, -.1, .05, .025);
      }
    } else if (["rescue", "fleet"].includes(effect)) {
      ctx.fillStyle = "#6b4931";
      ctx.beginPath();
      ctx.moveTo(-.38, -.16);
      ctx.lineTo(.38, -.16);
      ctx.lineTo(.27, -.04);
      ctx.lineTo(-.25, -.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e4d8b7";
      ctx.fillRect(-.04, -.43, .08, .27);
      ctx.fillStyle = "#f5e8c7";
      ctx.beginPath();
      ctx.moveTo(.05, -.4);
      ctx.lineTo(.29, -.2);
      ctx.lineTo(.05, -.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#457f93";
      ctx.fillRect(-.3, -.015, .6, .035);
    } else if (["reefs", "wetland", "barrier", "embankment"].includes(effect)) {
      ctx.fillStyle = "#397980";
      ctx.fillRect(-.4, -.12, .8, .14);
      ctx.fillStyle = "#d5b68b";
      for (const reefX of [-.27, -.09, .1, .28]) {
        ctx.beginPath();
        ctx.arc(reefX, -.16, .08, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = "#d4e4cb";
      ctx.fillRect(-.35, -.34, .7, .045);
      ctx.fillRect(-.28, -.41, .05, .11);
      ctx.fillRect(.23, -.41, .05, .11);
    } else if (effect === "firebreak") {
      ctx.fillStyle = "#293b31";
      ctx.fillRect(-.38, -.18, .76, .15);
      ctx.fillStyle = "#685643";
      ctx.fillRect(-.29, -.17, .58, .12);
      ctx.fillStyle = "#35342b";
      ctx.fillRect(-.24, -.2, .48, .045);
      ctx.fillStyle = "#74604a";
      ctx.fillRect(-.34, -.08, .12, .09);
      ctx.fillRect(.2, -.09, .12, .1);
      ctx.fillStyle = "#537b49";
      for (const treeX of [-.35, -.27, .29, .37]) {
        ctx.beginPath();
        ctx.moveTo(treeX - .045, -.2);
        ctx.lineTo(treeX, -.38);
        ctx.lineTo(treeX + .045, -.2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#d6b16d";
      ctx.fillRect(-.015, -.16, .03, .04);
    } else if (["canals", "rewet", "drainage", "canal", "checkdam", "topsoil", "route", "trail", "slope"].includes(effect)) {
      ctx.fillStyle = "#907952";
      ctx.beginPath();
      ctx.moveTo(-.38, -.06);
      ctx.lineTo(-.3, -.32);
      ctx.lineTo(-.14, -.24);
      ctx.lineTo(0, -.37);
      ctx.lineTo(.17, -.22);
      ctx.lineTo(.32, -.3);
      ctx.lineTo(.4, -.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#c2a570";
      ctx.fillRect(-.32, -.09, .64, .035);
      ctx.fillStyle = "#69a3a0";
      ctx.fillRect(-.2, -.16, .4, .06);
      if (effect === "checkdam" || effect === "drainage" || effect === "canal") {
        ctx.fillStyle = "#a99a78";
        for (const [stoneX, stoneY] of [[-.25, -.19], [-.16, -.22], [-.06, -.18], [.05, -.22], [.16, -.19], [.25, -.22]]) {
          ctx.fillRect(stoneX, stoneY, .1, .055);
        }
      } else {
        ctx.fillStyle = "#785c3f";
        ctx.fillRect(.2, -.39, .035, .3);
        ctx.fillStyle = "#e5d5ad";
        ctx.fillRect(.04, -.4, .32, .13);
        ctx.fillStyle = "#53684a";
        ctx.fillRect(.065, -.375, .27, .08);
      }
    } else {
      ctx.fillStyle = "#637c56";
      ctx.fillRect(-.25, -.29, .5, .24);
      ctx.fillStyle = "#d6c393";
      ctx.fillRect(-.2, -.24, .4, .15);
      ctx.fillStyle = "#456c4b";
      ctx.fillRect(-.06, -.46, .12, .19);
      ctx.fillStyle = "#f3d37e";
      ctx.beginPath();
      ctx.arc(0, -.52, .11, 0, Math.PI * 2);
      ctx.fill();
    }

    if (station.done) {
      ctx.fillStyle = "#b8f0a8";
      ctx.beginPath();
      ctx.arc(.31, -.61, .11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#24583c";
      ctx.lineWidth = .025;
      ctx.beginPath();
      ctx.moveTo(.25, -.61);
      ctx.lineTo(.29, -.57);
      ctx.lineTo(.37, -.66);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawResident(x, groundY, size, helped, speaking) {
    const now = performance.now();
    const talkMotion = speaking ? Math.sin(now * .022) : Math.sin(now * .002);
    ctx.save();
    ctx.translate(x, groundY + talkMotion * size * .008);
    ctx.scale(size, size);
    ctx.fillStyle = "#10191299";
    ctx.beginPath();
    ctx.ellipse(0, -.012, .12, .027, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#283b34";
    ctx.fillRect(-.045, -.16, .035, .14 + talkMotion * .008);
    ctx.fillRect(.012, -.16, .035, .14 - talkMotion * .008);
    ctx.fillStyle = "#59483d";
    ctx.fillRect(-.06, -.025, .06, .025);
    ctx.fillRect(.005, -.025, .06, .025);
    ctx.fillStyle = helped ? "#6d9d70" : "#557b76";
    ctx.fillRect(-.085, -.34, .17, .18);
    ctx.fillStyle = "#e0b48d";
    ctx.fillRect(-.035, -.38, .07, .055);
    ctx.beginPath();
    ctx.arc(0, -.425, .073, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#493c34";
    ctx.beginPath();
    ctx.arc(0, -.45, .076, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-.076, -.45, .025, .045);
    ctx.fillStyle = "#45382f";
    ctx.fillRect(-.038, -.445, .012, .012);
    ctx.fillRect(.026, -.445, .012, .012);
    ctx.fillStyle = "#804c43";
    ctx.fillRect(-.018, -.405, .036, speaking && Math.sin(now * .03) > 0 ? .022 : .008);
    ctx.fillStyle = helped ? "#6d9d70" : "#557b76";
    ctx.fillRect(-.12, -.325 + talkMotion * .012, .035, .1);
    ctx.fillRect(.085, -.325 - talkMotion * .012, .035, .1);
    ctx.fillStyle = "#e8c19a";
    ctx.fillRect(-.12, -.24 + talkMotion * .012, .035, .025);
    ctx.fillRect(.085, -.24 - talkMotion * .012, .035, .025);
    ctx.fillStyle = "#edd27d";
    ctx.fillRect(-.058, -.245, .116, .025);
    ctx.restore();
  }

  function drawFirstPersonObstacle(x, groundY, size, obstacle) {
    const [base, highlight, label] = obstacleLooks[obstacle.type];
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(size, size);
    ctx.fillStyle = "#101912aa";
    ctx.beginPath();
    ctx.ellipse(0, -.015, .38, .08, 0, 0, Math.PI * 2);
    ctx.fill();

    if (["rock", "boulder", "rubble", "debris", "ice", "salt"].includes(obstacle.type)) {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(-.36, -.08);
      ctx.lineTo(-.31, -.28);
      ctx.lineTo(-.13, -.43);
      ctx.lineTo(.1, -.47);
      ctx.lineTo(.31, -.32);
      ctx.lineTo(.38, -.12);
      ctx.lineTo(.29, -.04);
      ctx.lineTo(-.26, -.035);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shadeColor(base, .66);
      ctx.beginPath();
      ctx.moveTo(-.36, -.08);
      ctx.lineTo(-.31, -.28);
      ctx.lineTo(-.13, -.43);
      ctx.lineTo(-.08, -.16);
      ctx.lineTo(-.18, -.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shadeColor(highlight, .94);
      ctx.beginPath();
      ctx.moveTo(-.13, -.43);
      ctx.lineTo(.1, -.47);
      ctx.lineTo(.31, -.32);
      ctx.lineTo(.08, -.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadeColor(highlight, .75);
      ctx.lineWidth = .018;
      ctx.beginPath();
      ctx.moveTo(-.08, -.3);
      ctx.lineTo(.02, -.18);
      ctx.lineTo(-.03, -.09);
      ctx.moveTo(.13, -.31);
      ctx.lineTo(.2, -.22);
      ctx.stroke();
      if (obstacle.type === "ice") {
        ctx.fillStyle = "#e6f4f3";
        ctx.beginPath();
        ctx.moveTo(-.18, -.34);
        ctx.lineTo(-.1, -.43);
        ctx.lineTo(.02, -.45);
        ctx.lineTo(-.02, -.35);
        ctx.closePath();
        ctx.fill();
      }
    } else if (obstacle.type === "log") {
      ctx.fillStyle = "#76563a";
      ctx.beginPath();
      ctx.ellipse(-.23, -.2, .11, .13, 0, 0, Math.PI * 2);
      ctx.ellipse(.23, -.2, .11, .13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-.23, -.33, .46, .26);
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.ellipse(-.23, -.2, .085, .1, 0, 0, Math.PI * 2);
      ctx.ellipse(.23, -.2, .085, .1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.fillRect(-.18, -.29, .36, .035);
      ctx.fillStyle = "#d4bd96";
      ctx.beginPath();
      ctx.ellipse(-.23, -.2, .035, .05, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (["scrub", "reed", "crop"].includes(obstacle.type)) {
      const leaf = obstacle.type === "crop" ? "#a3a65b" : highlight;
      ctx.strokeStyle = base;
      ctx.lineWidth = .035;
      for (const stemX of [-.23, -.12, 0, .13, .24]) {
        ctx.beginPath();
        ctx.moveTo(stemX, -.05);
        ctx.lineTo(stemX + (stemX > 0 ? -.035 : .035), obstacle.type === "reed" ? -.48 : -.32);
        ctx.stroke();
        ctx.fillStyle = leaf;
        ctx.beginPath();
        ctx.ellipse(stemX - .045, -.22, .09, .04, -.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(stemX + .045, -.29, .085, .035, .4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (obstacle.type === "reed") {
        ctx.fillStyle = "#83624a";
        for (const seedX of [-.19, 0, .2]) ctx.fillRect(seedX, -.5, .045, .12);
      }
    } else if (obstacle.type === "dune") {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(-.38, -.06);
      ctx.quadraticCurveTo(-.2, -.44, .02, -.31);
      ctx.quadraticCurveTo(.19, -.19, .38, -.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = .025;
      ctx.beginPath();
      ctx.quadraticCurveTo(-.1, -.34, .28, -.13);
      ctx.stroke();
    } else if (obstacle.type === "wire") {
      ctx.fillStyle = base;
      ctx.fillRect(-.3, -.48, .055, .48);
      ctx.fillRect(.25, -.48, .055, .48);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = .018;
      ctx.beginPath();
      ctx.moveTo(-.27, -.45);
      ctx.quadraticCurveTo(0, -.34, .28, -.45);
      ctx.moveTo(-.27, -.38);
      ctx.quadraticCurveTo(0, -.28, .28, -.38);
      ctx.stroke();
      ctx.fillStyle = "#d4c29b";
      ctx.fillRect(-.34, -.5, .14, .06);
      ctx.fillRect(.21, -.5, .14, .06);
    } else if (obstacle.type === "fire") {
      ctx.fillStyle = "#9c482d";
      ctx.fillRect(-.34, -.08, .68, .06);
      for (const flameX of [-.22, -.05, .13, .27]) {
        ctx.fillStyle = "#e45d2d";
        ctx.beginPath();
        ctx.moveTo(flameX - .08, -.08);
        ctx.quadraticCurveTo(flameX - .12, -.3, flameX, -.45 - Math.sin(performance.now() / 120 + flameX * 20) * .04);
        ctx.quadraticCurveTo(flameX + .12, -.26, flameX + .08, -.08);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffc45a";
        ctx.beginPath();
        ctx.moveTo(flameX - .035, -.08);
        ctx.quadraticCurveTo(flameX - .06, -.23, flameX, -.32);
        ctx.quadraticCurveTo(flameX + .06, -.2, flameX + .035, -.08);
        ctx.closePath();
        ctx.fill();
      }
    } else if (obstacle.type === "reef") {
      ctx.fillStyle = "#347984";
      ctx.fillRect(-.38, -.1, .76, .12);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = .045;
      for (const coralX of [-.25, -.08, .12, .28]) {
        ctx.beginPath();
        ctx.moveTo(coralX, -.08);
        ctx.lineTo(coralX, -.33);
        ctx.moveTo(coralX, -.22);
        ctx.lineTo(coralX - .09, -.31);
        ctx.moveTo(coralX, -.18);
        ctx.lineTo(coralX + .08, -.27);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(-.34, -.04);
      ctx.lineTo(-.3, -.27);
      ctx.lineTo(-.12, -.39);
      ctx.lineTo(.12, -.36);
      ctx.lineTo(.32, -.21);
      ctx.lineTo(.37, -.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.fillRect(-.22, -.15, .12, .05);
      ctx.fillRect(.05, -.27, .16, .04);
    }

    ctx.restore();
    if (size > 62) {
      ctx.save();
      ctx.fillStyle = "#10251de8";
      ctx.fillRect(x - 34, groundY - size * .63, 68, 13);
      ctx.fillStyle = "#f4edd4";
      ctx.font = "bold 8px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(label, x, groundY - size * .63 + 9);
      ctx.restore();
    }
  }

  function drawFirstPersonOverlay() {
    const focused = stationInSight();
    ctx.save();
    ctx.strokeStyle = focused ? "#ffe594" : "#e7f2dc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(391, 240);
    ctx.lineTo(397, 240);
    ctx.moveTo(403, 240);
    ctx.lineTo(409, 240);
    ctx.moveTo(400, 231);
    ctx.lineTo(400, 237);
    ctx.moveTo(400, 243);
    ctx.lineTo(400, 249);
    ctx.stroke();
    if (focused) {
      ctx.fillStyle = "#10251de8";
      ctx.fillRect(300, 267, 200, 24);
      ctx.fillStyle = "#fff4d4";
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`E / CLICK  ·  ${focused.npc.toUpperCase()}`, 400, 283);
    }
    ctx.fillStyle = "#10251de8";
    ctx.beginPath();
    ctx.moveTo(565, 480);
    ctx.lineTo(635, 480);
    ctx.lineTo(620, 395);
    ctx.lineTo(590, 395);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#526c56";
    ctx.fillRect(590, 392, 30, 45);
    ctx.fillStyle = "#d8bc76";
    ctx.fillRect(594, 386, 22, 16);
    ctx.fillStyle = "#b8cdb5";
    ctx.fillRect(600, 375, 10, 15);
    if (performance.now() < pulseUntil) {
      ctx.strokeStyle = "#b8f5d1";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(603, 383);
      ctx.lineTo(400, 240);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(400, 240, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function fireRestorationPulse() {
    pulseUntil = performance.now() + 180;
    if (focusedStation()) interact();
    else setDialogue(lines("Restoration sprayer", "Aim at a glowing community beacon to connect. Your tools support people and ecosystems; they are never weapons."));
  }

  function projectWorldPoint(x, y) {
    return {
      x: 300 + x * .6 - y * .6,
      y: 20 + x * .3 + y * .3
    };
  }

  function drawIsometricEntities() {
    const entities = [
      ...level.obstacles.map((obstacle) => ({
        type: "obstacle",
        obstacle,
        x: obstacle.x * tile + tile / 2,
        y: obstacle.y * tile + tile / 2
      })),
      ...stations.map((station) => ({
        type: "station",
        station,
        x: station.x * tile + tile / 2,
        y: station.y * tile + tile / 2
      })),
      { type: "player", x: player.x, y: player.y }
    ];
    entities.sort((a, b) => a.y - b.y);
    for (const entity of entities) {
      if (entity.type === "obstacle") drawIsometricObstacle(entity.obstacle, entity.x, entity.y);
      else if (entity.type === "station") drawIsometricStation(entity.station, entity.x, entity.y);
      else drawIsometricPlayer(entity.x, entity.y);
    }
  }

  function drawIsometricObstacle(obstacle, worldX, worldY) {
    const point = projectWorldPoint(worldX, worldY);
    const [fill, highlight, label] = obstacleLooks[obstacle.type];
    ctx.save();
    ctx.fillStyle = "#10191299";
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 3, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(point.x - 10, point.y);
    ctx.lineTo(point.x - 8, point.y - 13);
    ctx.lineTo(point.x - 2, point.y - 20);
    ctx.lineTo(point.x + 8, point.y - 16);
    ctx.lineTo(point.x + 11, point.y - 5);
    ctx.lineTo(point.x + 7, point.y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f4ead4";
    ctx.font = "bold 6px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(label, point.x, point.y + 5);
    ctx.restore();
  }

  function drawIsometricStation(station, worldX, worldY) {
    const point = projectWorldPoint(worldX, worldY);
    ctx.save();
    ctx.fillStyle = "#10191288";
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 4, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = station.done ? "#b5f0a8" : "#f4d276";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - 2);
    ctx.lineTo(point.x, point.y - 19);
    ctx.stroke();
    ctx.fillStyle = station.done ? "#b5f0a8" : "#f4d276";
    ctx.beginPath();
    ctx.arc(point.x, point.y - 20, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = station.done ? "#275b3b" : "#493b1e";
    ctx.font = "bold 8px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(station.done ? "✓" : station.label, point.x, point.y - 20);
    ctx.restore();
  }

  function drawIsometricPlayer(worldX, worldY) {
    const point = projectWorldPoint(worldX, worldY);
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    ctx.save();
    ctx.fillStyle = "#10191299";
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e5e3c9";
    ctx.fillRect(x - 6, y - 1, 4, 7);
    ctx.fillRect(x + 2, y - 1, 4, 7);
    ctx.fillStyle = "#3d6882";
    ctx.fillRect(x - 8, y - 13, 16, 13);
    ctx.fillStyle = "#e6b987";
    ctx.fillRect(x - 6, y - 24, 12, 11);
    ctx.fillStyle = "#252321";
    ctx.fillRect(x - 3, y - 20, 2, 2);
    ctx.fillRect(x + 2, y - 20, 2, 2);
    ctx.restore();
  }

  function drawIsometricPlatform() {
    ctx.fillStyle = "#26352f";
    ctx.beginPath();
    ctx.moveTo(800, 0);
    ctx.lineTo(800, 480);
    ctx.lineTo(824, 480);
    ctx.lineTo(824, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#35463b";
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(800, 480);
    ctx.lineTo(800, 504);
    ctx.lineTo(0, 504);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#98ad8a";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(800, 0);
    ctx.lineTo(800, 480);
    ctx.lineTo(0, 480);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#b5c89b";
    ctx.stroke();
  }

  const landmasses = [
    [[-168, 70], [-145, 72], [-128, 58], [-124, 48], [-117, 32], [-105, 22], [-98, 17], [-82, 9], [-77, 25], [-66, 45], [-53, 52], [-63, 61], [-82, 69], [-112, 73]],
    [[-81, 12], [-70, 10], [-52, -2], [-44, -15], [-50, -30], [-67, -56], [-75, -45], [-79, -15]],
    [[-11, 36], [0, 50], [15, 58], [31, 70], [58, 68], [80, 74], [105, 70], [135, 57], [160, 62], [178, 52], [158, 42], [143, 35], [129, 31], [123, 19], [111, 7], [103, 1], [92, 9], [80, 7], [72, 19], [59, 25], [45, 37], [33, 37], [25, 32], [10, 36], [-1, 35]],
    [[-17, 36], [3, 37], [32, 31], [43, 12], [50, -12], [35, -35], [18, -35], [5, -25], [-4, -5], [-16, 15]],
    [[112, -11], [130, -10], [151, -20], [154, -31], [137, -39], [116, -34]],
    [[-53, 60], [-43, 82], [-23, 80], [-19, 65], [-35, 59]]
  ];

  function mapPoint(longitude, latitude) {
    return {
      x: (longitude + 180) / 360 * canvas.width,
      y: (90 - latitude) / 180 * canvas.height
    };
  }

  function mapMarkerPoint(entry) {
    const [longitude, latitude] = entry.coordinates;
    const point = mapPoint(longitude, latitude);
    const clusterOffsets = {
      2: [-4, -12], 5: [-12, 10], 7: [0, -13], 10: [14, 11],
      8: [-12, -9], 9: [11, 8], 3: [10, -8], 14: [-4, -9]
    };
    const offset = clusterOffsets[entry.id] || [0, 0];
    return { x: point.x + offset[0], y: point.y + offset[1] };
  }

  function drawWorldMap() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#14394a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#b8d7dc20";
    ctx.lineWidth = 1;
    for (let longitude = -150; longitude <= 150; longitude += 30) {
      const x = mapPoint(longitude, 0).x;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let latitude = -60; latitude <= 60; latitude += 30) {
      const y = mapPoint(0, latitude).y;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    for (const landmass of landmasses) {
      ctx.beginPath();
      landmass.forEach(([longitude, latitude], index) => {
        const point = mapPoint(longitude, latitude);
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.closePath();
      ctx.fillStyle = "#60805c";
      ctx.fill();
      ctx.strokeStyle = "#a9c28a";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = "#d5e8d2";
    ctx.font = "500 12px ui-monospace, monospace";
    ctx.fillText("WORLD CAMPAIGN MAP", 18, 66);
    for (const entry of LevelRegistry) {
      const point = mapMarkerPoint(entry);
      const selected = entry.id === selectedMapLevel;
      if (selected) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = "#f5cf7224";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(point.x, point.y, selected ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = selected ? "#f5cf72" : "#9de0a8";
      ctx.fill();
      ctx.lineWidth = selected ? 3 : 1;
      ctx.strokeStyle = selected ? "#fff3c9" : "#173027";
      ctx.stroke();
      ctx.fillStyle = "#183029";
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(entry.id), point.x, point.y + .5);
    }
    const selectedEntry = byId(selectedMapLevel);
    if (selectedEntry) {
      const point = mapMarkerPoint(selectedEntry);
      const label = `${String(selectedEntry.id).padStart(2, "0")} · ${selectedEntry.place}`;
      ctx.font = "600 12px system-ui, sans-serif";
      const width = ctx.measureText(label).width + 18;
      const labelX = Math.max(8, Math.min(canvas.width - width - 8, point.x + 17));
      const labelY = Math.max(32, Math.min(canvas.height - 18, point.y - 20));
      ctx.fillStyle = "#10251fee";
      ctx.strokeStyle = "#f5cf72";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(labelX, labelY - 14, width, 25, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f0f5e9";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, labelX + 9, labelY - 1);
    }
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
  }

  function selectMapMarker(event) {
    if (mode !== "map") return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
    let nearest = null;
    let distance = 20;
    for (const entry of LevelRegistry) {
      const point = mapMarkerPoint(entry);
      const currentDistance = Math.hypot(point.x - x, point.y - y);
      if (currentDistance < distance) {
        nearest = entry;
        distance = currentDistance;
      }
    }
    if (nearest) {
      updateMapSelection(nearest.id);
      loadLevel(nearest.id, nearest.id === 15 && mapReturnMode === "menu");
    }
  }

  function paletteFor(currentLevel, progress) {
    const recovered = shortcutUsed ? 0 : stations.filter((station) => station.done).length / Math.max(1, stations.length);
    const paletteByBiome = {
      coast: { land: "#6d7950", grass: "#8aa35c", water: "#26718a", sand: "#b69e68", accent: "#326343" },
      glacier: { land: "#8b9b99", grass: "#71837c", water: "#3d9bb4", sand: "#c5d8d6", accent: "#e5f0ec" },
      savanna: { land: "#aa7548", grass: "#b58d50", water: "#337d8b", sand: "#c59b5e", accent: "#786642" },
      forest: { land: "#365d42", grass: "#4b7747", water: "#326c65", sand: "#92774d", accent: "#82945a" },
      flood: { land: "#9b8a54", grass: "#84904c", water: "#3e899a", sand: "#b09c65", accent: "#718744" },
      desert: { land: "#a77a4e", grass: "#77794a", water: "#40818a", sand: "#c59a61", accent: "#89603d" },
      delta: { land: "#68864f", grass: "#83a95b", water: "#3c8994", sand: "#b8a06a", accent: "#a6b267" },
      finale: { land: "#736249", grass: "#77885d", water: "#347d98", sand: "#b29c71", accent: "#a3b8b0" }
    };
    const palette = { ...paletteByBiome[currentLevel.map] };
    if (recovered > 0) {
      palette.grass = recovered > .55 ? "#97bd70" : "#86aa62";
      palette.accent = recovered > .55 ? "#bad88b" : "#94b875";
    }
    if (shortcutUsed) {
      palette.land = "#68584b";
      palette.grass = "#6b6849";
      palette.accent = "#8c5c43";
    }
    palette.water = currentLevel.map === "coast" || currentLevel.map === "delta"
      ? `rgb(${Math.round(38 + progress * 22)},${Math.round(116 - progress * 24)},${Math.round(139 - progress * 18)})`
      : palette.water;
    return {
      ...palette,
      land: palette.land,
      roof: "#815649"
    };
  }

  function drawTile(x, y, palette) {
    const px = x * tile;
    const py = y * tile;
    const biome = level.map;
    let color = (x + y) % 4 === 0 ? palette.grass : palette.land;

    if (biome === "coast") {
      if (y >= 11 || (level.id === 13 && x > 21 && y > 5)) color = palette.water;
      else if (y >= 9) color = palette.sand;
      if (y < 9 && (x * 3 + y * 7) % 9 === 0) color = palette.accent;
    } else if (biome === "glacier") {
      const waterline = 11 - Math.min(3, Math.floor(elapsed / 30));
      color = y >= waterline && x > 15 ? palette.water : (x + y) % 5 === 0 ? palette.land : palette.sand;
      if (x % 6 === 0 && y > 2 && y < 10) color = "#afc4c0";
    } else if (biome === "savanna") {
      color = (x * 7 + y * 3) % 5 === 0 ? palette.sand : palette.land;
      if (y === 9 || (y === 8 && x % 4 === 0)) color = palette.water;
      if ((x * 13 + y * 11) % 17 === 0) color = "#d1a462";
    } else if (biome === "forest") {
      color = (x * 5 + y * 3) % 7 === 0 ? palette.land : palette.grass;
      if (level.id === 12 && (x > 14 && y < 7)) color = palette.sand;
      if (level.id === 4 && ((x + y * 2) % 11 === 0)) color = "#746044";
    } else if (biome === "flood") {
      color = (x % 4 === 0 || y % 3 === 0) ? palette.grass : palette.sand;
      if (y === 10 || (y === 9 && (x + Math.floor(elapsed * 2)) % 6 < 2)) color = palette.water;
      if ((x * 3 + y * 5) % 19 === 0) color = "#c5b16b";
    } else if (biome === "desert") {
      color = (x * 3 + y * 7) % 5 === 0 ? palette.sand : palette.land;
      if ((x + y) % 13 === 0) color = palette.accent;
      if (y > 10 && x > 10 && x < 14) color = palette.water;
    } else if (biome === "delta") {
      color = (x % 5 === 0 || y % 4 === 0) ? palette.water : palette.grass;
      if (y >= 10 && x % 3 !== 0) color = palette.sand;
      if (y >= 14 - Math.min(7, Math.floor(elapsed / 15))) color = "#d1c9a0";
    } else if (biome === "finale") {
      if (x < 8) color = (x + y) % 4 === 0 ? "#55483b" : "#756044";
      else if (x < 16) color = y < 5 ? "#b2c8ce" : "#718474";
      else if (y > 10) color = palette.water;
      else color = (x + y) % 3 === 0 ? "#b19c71" : "#858267";
      if (x < 8 && (x * 5 + y * 7) % 9 === 0) color = "#3e503f";
    }

    ctx.fillStyle = color;
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = "#ffffff0b";
    ctx.fillRect(px, py, tile, 2);
    ctx.fillStyle = "#08130d1a";
    ctx.fillRect(px, py + tile - 2, tile, 2);
    drawTileDetail(x, y, px, py, biome, palette);
  }

  function drawTileDetail(x, y, px, py, biome, palette) {
    const seed = (x * 17 + y * 31 + level.id) % 13;
    if (biome === "forest" && seed < 3) {
      ctx.fillStyle = "#254734";
      ctx.fillRect(px + 13, py + 8, 7, 18);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(px + 6, py + 3, 21, 14);
      ctx.fillStyle = "#b4c37c";
      ctx.fillRect(px + 11, py + 7, 4, 3);
    } else if (biome === "coast" && y < 8 && seed === 0) {
      ctx.fillStyle = "#75563e";
      ctx.fillRect(px + 12, py + 15, 5, 13);
      ctx.fillStyle = "#628b55";
      ctx.fillRect(px + 4, py + 5, 21, 14);
    } else if (biome === "glacier" && seed < 2) {
      ctx.fillStyle = "#e9f4f1";
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 27);
      ctx.lineTo(px + 16, py + 5);
      ctx.lineTo(px + 28, py + 27);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#9cc5cb";
      ctx.fillRect(px + 14, py + 13, 4, 9);
    } else if ((biome === "flood" || biome === "delta") && seed === 0) {
      ctx.fillStyle = "#d9c985";
      ctx.fillRect(px + 8, py + 6, 2, 20);
      ctx.fillRect(px + 22, py + 8, 2, 18);
    } else if ((biome === "savanna" || biome === "desert") && seed === 0) {
      ctx.fillStyle = "#716248";
      ctx.fillRect(px + 10, py + 17, 12, 8);
      ctx.fillStyle = "#ccb06d";
      ctx.fillRect(px + 13, py + 13, 5, 5);
    }
  }

  function drawWorldLabels() {
    ctx.save();
    ctx.fillStyle = "#10251db8";
    ctx.fillRect(0, 0, canvas.width, 31);
    ctx.font = "600 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0f3e8";
    ctx.fillText(`LEVEL ${level.id}  ·  ${level.place.toUpperCase()}  ·  ${level.title.toUpperCase()}`, 400, 20);
    if (viewMode === "isometric") {
      const labels = level.id === 1
        ? [["BARANGAY", 400, 100], ["STORM SHELTER", 624, 176], ["FISHING VILLAGE", 160, 320]]
        : level.id === 15
          ? [["WESTERN FORESTS", 128, 240], ["COLORADO", 400, 180], ["MIAMI COAST", 672, 240]]
          : [[level.crisis.toUpperCase(), 400, 240]];
      for (const [label, worldX, worldY] of labels) {
        const point = projectWorldPoint(worldX, worldY);
        ctx.font = "600 10px ui-monospace, monospace";
        const width = ctx.measureText(label).width + 10;
        ctx.fillStyle = "#10251dc9";
        ctx.fillRect(point.x - width / 2, point.y - 20, width, 16);
        ctx.fillStyle = "#f4edd4";
        ctx.fillText(label, point.x, point.y - 8);
      }
      ctx.restore();
      return;
    }
    if (viewMode === "fps") {
      ctx.restore();
      return;
    }
    if (level.id === 1) {
      ctx.fillStyle = "#f3e7c9";
      ctx.fillText("BARANGAY", 400, 60);
      ctx.fillStyle = "#d9e7d4";
      ctx.fillText("STORM SHELTER", 624, 128);
      ctx.fillStyle = "#e9f1d8";
      ctx.fillText("FISHING VILLAGE", 164, 320);
    } else if (level.id === 15) {
      ctx.fillStyle = "#fff2d6";
      ctx.fillText("WESTERN FORESTS", 128, 52);
      ctx.fillText("COLORADO", 400, 52);
      ctx.fillText("MIAMI COAST", 672, 52);
    } else {
      ctx.fillStyle = "#f4edd4";
      ctx.fillText(level.crisis.toUpperCase(), 400, 52);
    }
    ctx.restore();
  }

  function drawStation(station) {
    const x = station.x * tile + tile / 2;
    const y = station.y * tile + tile / 2;
    ctx.save();
    ctx.fillStyle = station.done ? "#b5f0a8" : "#f4d276";
    ctx.globalAlpha = station.done ? .5 : .95;
    ctx.beginPath();
    ctx.arc(x, y, station.done ? 18 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = station.done ? "#275b3b" : "#493b1e";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(station.done ? "✓" : station.label, x, y + 3);
    ctx.restore();
  }

  function drawPlayer() {
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    ctx.fillStyle = "#152019";
    ctx.fillRect(x - 9, y + 8, 18, 5);
    ctx.fillStyle = "#e6b987";
    ctx.fillRect(x - 6, y - 10, 12, 12);
    ctx.fillStyle = "#3d6882";
    ctx.fillRect(x - 8, y + 1, 16, 11);
    ctx.fillStyle = "#e5e3c9";
    ctx.fillRect(x - 5, y + 12, 4, 5);
    ctx.fillRect(x + 2, y + 12, 4, 5);
    ctx.fillStyle = "#252321";
    ctx.fillRect(x - 3, y - 5, 2, 2);
    ctx.fillRect(x + 2, y - 5, 2, 2);
  }

  function drawStorm(progress) {
    ctx.save();
    ctx.globalAlpha = .1 + progress * .23;
    ctx.fillStyle = "#33294d";
    for (let i = 0; i < 8; i += 1) {
      const cloudX = (i * 137 + elapsed * (i % 2 ? 10 : -6)) % (canvas.width + 140) - 70;
      ctx.beginPath();
      ctx.ellipse(cloudX, 40 + (i % 3) * 28, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = .25;
    ctx.strokeStyle = "#d9e9ee";
    ctx.lineWidth = 2;
    for (let i = 0; i < 15; i += 1) {
      const rx = (i * 79 + elapsed * 35) % canvas.width;
      const ry = (i * 53 + elapsed * 90) % canvas.height;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawClimateEffects(progress) {
    ctx.save();
    if (gameState.carbon_emissions_level > 75 || gameState.regionalSmoke || progress > .5) {
      const haze = gameState.regionalSmoke ? .19 : .04;
      ctx.fillStyle = `rgba(94,70,53,${Math.min(.24, haze + progress * .18)})`;
      ctx.fillRect(0, 0, 256, canvas.height);
    }
    if (progress > .25) {
      ctx.fillStyle = `rgba(190,220,235,${Math.min(.32, (progress - .2) * .3)})`;
      ctx.fillRect(256, 0, 256, 160);
    }
    if (progress > .58) {
      ctx.fillStyle = `rgba(38,84,120,${Math.min(.34, (progress - .5) * .5)})`;
      ctx.fillRect(512, 350, 288, 130);
    }
    if (gameState.extremeWeather) {
      ctx.fillStyle = "rgba(113,131,150,.08)";
      ctx.fillRect(256, 0, 256, canvas.height);
    }
    ctx.restore();
  }

  function frame(timestamp) {
    const delta = Math.min(.05, (timestamp - (lastFrame || timestamp)) / 1000);
    lastFrame = timestamp;
    update(delta);
    if (mode === "map") drawWorldMap();
    else if (level && mode !== "map") draw();
    requestAnimationFrame(frame);
  }

  loadLevel(1, false);
  mode = "menu";
  showStartMenu();
  requestAnimationFrame(frame);
})();
