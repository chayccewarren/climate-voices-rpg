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
  const layout = document.querySelector(".layout");
  const sidebar = document.querySelector(".sidebar");
  const mapInfo = document.getElementById("world-map-info");
  const mapToolbar = document.getElementById("map-toolbar");
  const mapLevelSelect = document.getElementById("map-level-select");
  const mapPlayButton = document.getElementById("map-play");
  const tile = 32;

  const stationsByLevel = {
    1: [
      { x: 5, y: 8, label: "MANGROVES", action: "BUILD", npc: "Lina, a local fisher", task: "Replant the mangrove coast", effect: "mangroves" },
      { x: 19, y: 5, label: "SHELTER", action: "ACT", npc: "Tomas, a barangay volunteer", task: "Evacuate the barangay to the storm shelter", effect: "shelter" }
    ],
    15: [
      { x: 4, y: 6, label: "FIREBREAK", action: "BUILD", npc: "Rae, a forest crew leader", task: "Cut safe firebreaks in the Western forests", effect: "firebreak" },
      { x: 10, y: 9, label: "SHELTER", action: "ACT", npc: "Jordan, a Colorado volunteer", task: "Open emergency shelters in Colorado", effect: "shelter" },
      { x: 17, y: 5, label: "MIAMI", action: "BUILD", npc: "Dr. Alvarez, a coastal engineer", task: "Retrofit Miami's coastal foundations", effect: "barrier" },
      { x: 21, y: 10, label: "POWER", action: "ACT", npc: "Nia, an energy organizer", task: "Shut down major fossil-fuel plants", effect: "cleanPower" }
    ]
  };

  let level;
  let stations = [];
  let player = { x: 400, y: 350, speed: 150 };
  let secondsLeft = 90;
  let elapsed = 0;
  let mode = "menu";
  let mapReturnMode = "menu";
  let selectedMapLevel = 1;
  let currentStation = null;
  let ended = false;
  let ending = false;
  let lastFrame = 0;
  let lastWind = 0;
  let windDirection = 1;
  let shortcutUsed = false;
  let dialogueQueue = [];
  let dialogueAfter = null;

  const byId = (id) => LevelRegistry.find((entry) => entry.id === id);
  const lines = (speaker, text) => [{ speaker, text }];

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
    if (id === 15 && usePreviewSetup) gameState.seedEarlierRegions(Number(priorWinsSelect.value));
    levelSelect.value = String(id);
    finaleSetup.classList.toggle("hidden", id !== 15);
    stations = (stationsByLevel[id] || []).map((station) => ({ ...station, done: false, talked: false }));
    player = { x: 400, y: 350, speed: 150 };
    secondsLeft = level.timer * gameState.timerMultiplier();
    elapsed = 0;
    lastWind = 0;
    windDirection = 1;
    currentStation = null;
    ended = false;
    ending = false;
    shortcutUsed = false;
    mode = "playing";
    overlay.classList.add("hidden");
    mapToolbar.classList.add("hidden");
    layout.classList.remove("map-mode");
    sidebar.classList.remove("map-mode");
    canvas.setAttribute("aria-label", `Level ${level.id} gameplay map: ${level.place}`);
    const opening = id === 1
      ? [
          { speaker: "Mother Nature", text: "Grandma Nature is coming home to check on me. The storm is already gathering over this coastal barangay." },
          { speaker: "Mother Nature", text: "I cannot heal every wound alone. People are living with the consequences too. Will you help us listen, repair harm, and protect this home?" }
        ]
      : [
          { speaker: "Mother Nature", text: "From wildfire smoke to Colorado's snow and floods, and Miami's rising seas, these crises are connected." },
          { speaker: "Mother Nature", text: "We cannot control every storm, but we can change how much harm we cause and how we prepare. Are we on a runaway train, flying too close like Icarus?" }
        ];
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
    return nearestDistance <= 76 ? nearest : null;
  }

  function interact() {
    const station = activeStation();
    if (!station) {
      setDialogue(lines("Mother Nature", "Move close to a marked location. Press E there to hear from someone in the community."));
      return;
    }
    currentStation = station;
    setDialogue(lines(station.npc, station.talked
      ? `We still need help here: ${station.task.toLowerCase()}.`
      : `The storm is closing in. ${station.task} We need a plan that protects everyone.`));
    station.talked = true;
  }

  function useCommand(command) {
    if (mode !== "playing" || ended) return;
    const station = currentStation && !currentStation.done ? currentStation : activeStation();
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
    gameState.adjustEmissions(level.id === 1 ? 10 : 15);
    if (level.id === 1) {
      gameState.villagersHostile = true;
      setDialogue(lines("Corporate Liaison", "The resort seawall is up quickly. It was cheaper to protect the people who bring in money, but the fishing village is exposed. People will remember who was left behind."));
    } else {
      gameState.buildingWarningsIgnored = true;
      setDialogue(lines("Corporate Liaison", "Keep the coal plants running and postpone inspections; it saves money now. But smoke thickens and the foundations keep failing. It won't affect us in our lifetime, right?"));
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
      showOverlay(verdict.title, verdict.text, "Restart the run", () => loadLevel(1, false));
      setDialogue(lines("Grandma Nature", verdict.text));
    } else if (stabilized) {
      showOverlay("Region stabilized", "The barangay is safer, and your choices will travel with you. See where the journey leads next on the world map.", "Choose next region on map", () => {
        selectedMapLevel = 15;
        priorWinsSelect.value = String(gameState.disasters_prevented);
        enterWorldMap("menu");
      });
      setDialogue(lines("Mother Nature", "We did it together. The storm still carries the consequences of our choices into the future."));
    } else {
      showOverlay("The disaster struck", "The region was not stabilized in time. People are displaced, and those consequences will follow the world into the finale.", "Try the region again", () => loadLevel(level.id, false));
      setDialogue(lines("Mother Nature", "We ran out of time. The disaster has struck, and the people displaced here will need support in the next region."));
    }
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
    mapReturnMode = returnMode;
    mode = "map";
    overlay.classList.add("hidden");
    mapToolbar.classList.remove("hidden");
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
    const playable = selected.id === 1 || selected.id === 15;
    document.getElementById("map-level-status").textContent = playable
      ? "Playable prototype"
      : "Mapped campaign region · gameplay not built yet";
    mapPlayButton.disabled = !playable;
    mapPlayButton.textContent = playable ? `Enter Level ${selected.id}` : "Planned region — not playable yet";
    canvas.setAttribute("aria-label", `World map. Level ${selected.id}, ${selected.place} selected.`);
    drawWorldMap();
  }

  function leaveWorldMap() {
    layout.classList.remove("map-mode");
    sidebar.classList.remove("map-mode");
    mapToolbar.classList.add("hidden");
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
    const nearby = activeStation();
    document.getElementById("nearby-hint").textContent = nearby
      ? `${nearby.npc} is nearby. E to talk · ${nearby.action} to ${nearby.task.toLowerCase()}.`
      : "Move near a marked place and press E. TALK reveals what the community needs.";
    renderDialogue();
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
    if (key === "e") interact();
    if (key === "enter" || key === " ") advanceDialogue();
    if (key === "1") useCommand("ACT");
    if (key === "2") useCommand("BUILD");
    if (key === "3") useCommand("TALK");
    if (key === "4") useCommand("SHORTCUT");
  }

  const keys = new Set();
  window.addEventListener("keydown", (event) => {
    keyDown(event);
    if (mode === "playing") keys.add(event.key.toLowerCase());
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  document.querySelectorAll("[data-command]").forEach((button) => {
    button.addEventListener("click", () => useCommand(button.dataset.command));
  });
  canvas.addEventListener("click", selectMapMarker);
  mapLevelSelect.addEventListener("change", () => updateMapSelection(mapLevelSelect.value));
  mapPlayButton.addEventListener("click", () => {
    if (selectedMapLevel === 1 || selectedMapLevel === 15) {
      loadLevel(selectedMapLevel, selectedMapLevel === 15 && mapReturnMode === "menu");
    }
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
  document.getElementById("restart").addEventListener("click", () => {
    Object.assign(gameState, new GameState());
    priorWinsSelect.value = "0";
    selectedMapLevel = 1;
    loadLevel(1, false);
    showStartMenu();
  });

  function update(delta) {
    if (mode === "playing") {
      dialogue.update(delta);
      renderDialogue();
    }
    if (mode === "playing" && !ended) {
      let dx = 0;
      let dy = 0;
      if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
      if (keys.has("arrowright") || keys.has("d")) dx += 1;
      if (keys.has("arrowup") || keys.has("w")) dy -= 1;
      if (keys.has("arrowdown") || keys.has("s")) dy += 1;
      const magnitude = Math.hypot(dx, dy) || 1;
      player.x = Math.max(12, Math.min(canvas.width - 12, player.x + dx / magnitude * player.speed * delta));
      player.y = Math.max(12, Math.min(canvas.height - 12, player.y + dy / magnitude * player.speed * delta));
      elapsed += delta;
      secondsLeft -= delta;
      if (level.id === 1 && elapsed - lastWind >= 5) {
        lastWind = elapsed;
        windDirection *= -1;
        player.x = Math.max(18, Math.min(canvas.width - 18, player.x + windDirection * 12));
      }
      if (secondsLeft <= 0) {
        secondsLeft = 0;
        finishLevel(false);
      }
      updatePanels();
    }
  }

  function draw() {
    if (!level) return;
    const progress = 1 - Math.max(0, secondsLeft) / level.timer;
    const palette = paletteFor(level, progress);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < 15; y += 1) {
      for (let x = 0; x < 25; x += 1) {
        drawTile(x, y, palette);
      }
    }
    drawWorldLabels();
    for (const station of stations) drawStation(station);
    drawPlayer();
    if (level.id === 15) drawClimateEffects(progress);
    else if (level.id === 1) drawStorm(progress);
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
    ctx.fillText("WORLD CAMPAIGN MAP", 18, 24);
    for (const entry of LevelRegistry) {
      const point = mapMarkerPoint(entry);
      const selected = entry.id === selectedMapLevel;
      const playable = entry.id === 1 || entry.id === 15;
      if (selected) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = "#f5cf7224";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(point.x, point.y, selected ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = selected ? "#f5cf72" : (playable ? "#9de0a8" : "#d5d9c8");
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
      if (nearest.id === 1 || nearest.id === 15) {
        loadLevel(nearest.id, nearest.id === 15 && mapReturnMode === "menu");
      }
    }
  }

  function paletteFor(currentLevel, progress) {
    const recovered = shortcutUsed ? 0 : stations.filter((station) => station.done).length / Math.max(1, stations.length);
    if (currentLevel.id === 1) return {
      land: recovered ? "#5d9b69" : "#84734c", grass: recovered ? "#81b66b" : "#69734b",
      water: `rgb(${Math.round(34 + progress * 22)},${Math.round(103 - progress * 28)},${Math.round(138 - progress * 18)})`,
      sand: recovered ? "#b6a36a" : "#9c8761", roof: "#815649"
    };
    return {
      land: recovered > .45 ? "#537c51" : "#625d4c", grass: recovered > .45 ? "#759b5a" : "#5c644e",
      water: `rgb(${Math.round(39 + progress * 22)},${Math.round(91 - progress * 26)},${Math.round(128 - progress * 16)})`,
      sand: "#918265", roof: "#7b5142"
    };
  }

  function drawTile(x, y, palette) {
    const px = x * tile;
    const py = y * tile;
    let color = palette.land;
    if (level.id === 1) {
      if (y >= 11) color = palette.water;
      else if (y >= 9) color = palette.sand;
      else color = (x + y) % 4 === 0 ? palette.grass : palette.land;
      if (y < 8 && (x * 3 + y * 7) % 11 === 0) color = "#305b3e";
    } else if (level.id === 15) {
      if (x < 8) color = (x + y) % 4 === 0 ? "#594b3d" : "#736048";
      else if (x < 16) color = y < 5 ? "#b2c1c0" : "#788876";
      else if (y > 10) color = palette.water;
      else color = (x + y) % 3 === 0 ? "#b19c71" : "#888268";
      if (x < 8 && (x * 5 + y * 7) % 9 === 0) color = "#3e503f";
    }
    ctx.fillStyle = color;
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = "#ffffff0b";
    ctx.fillRect(px, py, tile, 2);
    ctx.fillStyle = "#08130d1a";
    ctx.fillRect(px, py + tile - 2, tile, 2);
    if ((x * 17 + y * 31 + level.id) % 13 === 0) {
      ctx.fillStyle = level.id === 1 ? "#ead38b75" : "#d9d3b078";
      ctx.fillRect(px + 7, py + 8, 3, 3);
    }
    if (level.id === 1 && y >= 11 && (x + y) % 3 === 0) {
      ctx.fillStyle = "#b9dbe05a";
      ctx.fillRect(px + 2, py + 12, 19, 2);
    }
  }

  function drawWorldLabels() {
    ctx.save();
    ctx.font = "500 12px monospace";
    ctx.textAlign = "center";
    if (level.id === 1) {
      ctx.fillStyle = "#f3e7c9";
      ctx.fillText("BARANGAY", 400, 48);
      ctx.fillStyle = "#d9e7d4";
      ctx.fillText("STORM SHELTER", 624, 128);
      ctx.fillStyle = "#e9f1d8";
      ctx.fillText("FISHING VILLAGE", 164, 320);
    } else {
      ctx.fillStyle = "#fff2d6";
      ctx.fillText("WESTERN FORESTS", 128, 34);
      ctx.fillText("COLORADO", 400, 34);
      ctx.fillText("MIAMI COAST", 672, 34);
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
