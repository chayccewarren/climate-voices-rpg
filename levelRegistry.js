(function (global) {
  "use strict";

  const levels = [
    { id: 1, place: "Philippines", title: "Typhoon Alley", coordinates: [121, 13], timer: 30, theme: "Tropical coastal barangay, stilt houses, fishing boats, dark purple storm clouds, and rising tide.", hazard: "Wind gusts push you back; flying debris crosses the shore.", stewardship: "Replant coastal mangroves and evacuate villagers to storm shelters.", shortcut: "Protect the tourist resort seawall; fishing villages are left exposed.", tasks: ["Replant the mangrove coast", "Evacuate the barangay to the storm shelter"], map: "coast" },
    { id: 2, place: "Nepal", title: "Glacial Meltdown", coordinates: [84, 28], timer: 30, theme: "Steep Himalayan cliffs, a cracking blue glacier, and a swelling moraine lake.", hazard: "Falling ice boulders and rising water tiles.", stewardship: "Install solar flood sensors, drain the lake safely, and guide yak herders uphill.", shortcut: "Blast the ice dam recklessly; lower valley farms flood.", map: "glacier" },
    { id: 3, place: "South Sudan", title: "The Boiling Nile", coordinates: [31, 7], timer: 30, theme: "Cracked orange savanna beside an overflowing Nile, shimmering in extreme heat.", hazard: "Heat stamina drains unless you find shade or water.", stewardship: "Build cooling canopies, distribute clean-water filters, and restore wetland buffers.", shortcut: "Hoard water at VIP checkpoints.", map: "savanna" },
    { id: 4, place: "Indonesia", title: "Peatland Inferno", coordinates: [117, -2], timer: 30, theme: "Dense rainforest and dried peat bogs beneath a toxic orange smoke haze.", hazard: "Spreading fire tiles and smoke that limits visibility.", stewardship: "Block illegal drainage, re-wet peatlands, extinguish fires, and distribute masks.", shortcut: "Allow corporations to burn cleared land for quick fire-retardant drops.", map: "forest" },
    { id: 5, place: "Pakistan", title: "Monsoon Deluge", coordinates: [69, 30], timer: 30, theme: "Patchwork farmland switching from dust to blinding monsoon downpours.", hazard: "Flash-flood currents sweep across roads.", stewardship: "Clear irrigation canals, rescue families by boat, and secure grain silos.", shortcut: "Divert floodwaters toward rural districts to save city factories.", map: "flood" },
    { id: 6, place: "Somalia", title: "The Endless Dry", coordinates: [46, 5], timer: 30, theme: "Parched red earth, empty riverbeds, and withered livestock pens.", hazard: "Dust devils briefly scramble movement controls.", stewardship: "Drill solar aquifers, distribute drought-hardy seeds, and establish food banks.", shortcut: "Rely on imported bottled water trucks that run out halfway through.", map: "desert" },
    { id: 7, place: "Afghanistan", title: "Sands of Dust", coordinates: [66, 34], timer: 30, theme: "Mountain valleys where sand dunes have swallowed most green ground.", hazard: "Blinding sandstorms push you off course.", stewardship: "Plant saxaul windbreaks, build stone check-dams, and protect topsoil.", shortcut: "Over-pump groundwater for instant green tiles, leaving permanent sinkholes.", map: "desert" },
    { id: 8, place: "Chad", title: "Whiplash Basin", coordinates: [18, 15], timer: 30, theme: "Shrinking Lake Chad, surrounded by mudflats that flood mid-level.", hazard: "Heat drain shifts to flash flooding halfway through.", stewardship: "Build elevated granaries and underground rainwater cisterns.", shortcut: "Build cheap ground-level storage that washes away in the weather flip.", map: "flood" },
    { id: 9, place: "Yemen", title: "The Last Drop", coordinates: [48, 15], timer: 30, theme: "Ancient stone mountain terraces under a blazing sun and severe water scarcity.", hazard: "NPCs block paths amid water conflicts.", stewardship: "Mediate water-sharing treaties and repair fog-harvesting nets.", shortcut: "Bribe local militias to force pipes open.", map: "desert" },
    { id: 10, place: "Bangladesh", title: "Saltwater Tide", coordinates: [90, 24], timer: 30, theme: "A lush delta turning gray-white as saltwater invades wells and rice paddies.", hazard: "Saltwater tiles ruin crops on contact.", stewardship: "Plant salt-tolerant rice, raise earthen embankments, and install desalination units.", shortcut: "Abandon rural farmers for unprepared urban slums.", map: "delta" },
    { id: 11, place: "Syria", title: "Dust Bowl Exodus", coordinates: [38, 35], timer: 30, theme: "Cracked wheat fields beneath a heat dome; families pack carts for crowded cities.", hazard: "Falling crop yields reduce the food-supply meter.", stewardship: "Install drip irrigation, restore soil, and fund rural farming cooperatives.", shortcut: "Subsidize water-hungry export crops.", map: "savanna" },
    { id: 12, place: "Democratic Republic of Congo", title: "Mudslide Ridge", coordinates: [23, -3], timer: 30, theme: "Clear-cut rainforest slopes tower above a riverside town.", hazard: "Mudslide avalanches roll down deforested lanes.", stewardship: "Plant native trees and guide residents along safe evacuation trails.", shortcut: "Cut more trees for retaining walls that collapse in heavy rain.", map: "forest" },
    { id: 13, place: "St. Vincent & The Grenadines", title: "Supercharged Surge", coordinates: [-61, 13], timer: 30, theme: "A Caribbean island port beneath an approaching Category 5 hurricane.", hazard: "Extreme wind, storm surge, and snapping power lines.", stewardship: "Bury grid cables, reinforce community roofs, and anchor fishing fleets in coves.", shortcut: "Reinforce only the shipping harbor.", map: "coast" },
    { id: 14, place: "Guinea-Bissau", title: "Shifting Shores", coordinates: [-15, 12], timer: 30, theme: "Mangrove coast, crumbling shorelines, and erratic rain clouds.", hazard: "Coastal tiles collapse every 15 seconds, shrinking the safe map.", stewardship: "Restore oyster reefs and wetlands; adapt village planting calendars to shifting rains.", shortcut: "Dredge beach sand for concrete and accelerate shoreline collapse.", map: "coast" },
    { id: 15, place: "United States & Canada", title: "Fire, Ice & Rising Seas", coordinates: [-103, 39], timer: 30, theme: "Three connected fronts: Western wildfires, Colorado snow and burn-scar floods, and Miami's corroding coast.", hazard: "Wildfire smoke, flash floods, storm damage, and a compounding climate timer.", stewardship: "Cut firebreaks, open Red Cross shelters, retrofit Miami pilings, and shut down major fossil plants.", shortcut: "Ignore building inspections and keep coal plants running for extra speed.", tasks: ["Cut safe firebreaks in the Western forests", "Open emergency shelters in Colorado", "Retrofit Miami's coastal foundations", "Shut down major fossil-fuel plants"], map: "finale" }
  ];

  const missionPlans = {
    1: [
      { task: "Replant the mangrove coast", action: "BUILD", npc: "Lina, a local fisher", label: "MANGROVES", effect: "mangroves", response: "The mangroves are taking root. Their tangled roots will soften waves and shelter marine life." },
      { task: "Evacuate the barangay to the storm shelter", action: "ACT", npc: "Tomas, a barangay volunteer", label: "SHELTER", effect: "shelter", response: "Families are safe in the storm shelter. The village chose to protect everyone, not just the resort." }
    ],
    2: [
      { task: "Install solar-powered lake flood sensors", action: "BUILD", npc: "Tenzin, a mountain technician", label: "SENSORS", effect: "sensors", response: "The sensors are online, giving the valley time to respond to a rising lake." },
      { task: "Dig a controlled drainage channel", action: "BUILD", npc: "Maya, a local engineer", label: "DRAIN", effect: "drainage", response: "A safe channel is guiding meltwater away from homes and farms." },
      { task: "Guide yak herders to the high ridge", action: "ACT", npc: "Pema, a yak herder", label: "RIDGE", effect: "evacuation", response: "Families and herds have reached higher ground together." }
    ],
    3: [
      { task: "Raise community cooling canopies", action: "BUILD", npc: "Ari, a community health worker", label: "SHADE", effect: "shade", response: "The cooling canopy gives neighbors a place to rest out of the heat." },
      { task: "Distribute clean-water filter kits", action: "ACT", npc: "Deng, a water organizer", label: "FILTERS", effect: "water", response: "Clean water is reaching more households, not just a privileged few." },
      { task: "Restore the natural wetland buffer", action: "BUILD", npc: "Nyandeng, a local farmer", label: "WETLAND", effect: "wetland", response: "Wetlands are holding floodwater and supporting local livelihoods." }
    ],
    4: [
      { task: "Block illegal peatland drainage canals", action: "BUILD", npc: "Sari, a village ranger", label: "BLOCK", effect: "canals", response: "The drainage is blocked; water can return to the carbon-rich peat." },
      { task: "Re-wet the peatland firebreak", action: "BUILD", npc: "Rafi, a fire crew lead", label: "RE-WET", effect: "rewet", response: "The damp peat is harder to ignite and helps slow the fire's spread." },
      { task: "Give protective masks to nearby families", action: "ACT", npc: "Ayu, a clinic volunteer", label: "MASKS", effect: "masks", response: "Families have masks and clear guidance to reduce smoke exposure." }
    ],
    5: [
      { task: "Clear silt from the irrigation canal", action: "BUILD", npc: "Amina, a rice farmer", label: "CANAL", effect: "canal", response: "The canal is flowing again, carrying water where farms need it." },
      { task: "Rescue stranded families by boat", action: "ACT", npc: "Bilal, a boat captain", label: "RESCUE", effect: "rescue", response: "The rescue boat has brought families to higher, safer ground." },
      { task: "Raise and secure the community grain store", action: "BUILD", npc: "Sadia, a food-bank organizer", label: "GRAIN", effect: "grain", response: "The grain store is protected from floodwater, helping the community prepare." }
    ],
    6: [
      { task: "Power a shared solar aquifer pump", action: "BUILD", npc: "Hawa, a water engineer", label: "AQUIFER", effect: "aquifer", response: "The solar pump is running, drawing water for the whole community." },
      { task: "Distribute drought-hardy sorghum seeds", action: "ACT", npc: "Abdi, a cooperative farmer", label: "SEEDS", effect: "seeds", response: "Farmers have resilient seed varieties for the next growing season." },
      { task: "Open a cooperative food bank", action: "ACT", npc: "Fadumo, a neighborhood organizer", label: "FOOD BANK", effect: "foodbank", response: "The food bank is open and neighbors are sharing supplies." }
    ],
    7: [
      { task: "Plant drought-tolerant saxaul windbreaks", action: "BUILD", npc: "Farid, a local grower", label: "TREES", effect: "windbreak", response: "Young saxaul trees will slow the wind and help hold the soil." },
      { task: "Build stone check-dams to trap snowmelt", action: "BUILD", npc: "Laila, a watershed steward", label: "CHECK-DAM", effect: "checkdam", response: "The check-dams slow runoff and help water soak into the valley." },
      { task: "Organize neighbors to protect topsoil", action: "ACT", npc: "Nasir, a village teacher", label: "TOPSOIL", effect: "topsoil", response: "Neighbors are protecting the thin soil that keeps their farms productive." }
    ],
    8: [
      { task: "Build an elevated flood-proof granary", action: "BUILD", npc: "Mariam, a grain keeper", label: "GRANARY", effect: "granary", response: "Food stores are above the flood line and ready for the dry season too." },
      { task: "Dig an underground rainwater cistern", action: "BUILD", npc: "Ousmane, a well builder", label: "CISTERN", effect: "cistern", response: "The cistern is ready to collect rain for the next dry spell." },
      { task: "Plan a safe route between high and dry ground", action: "ACT", npc: "Amina, a local guide", label: "SAFE ROUTE", effect: "route", response: "The community has a clear route to higher ground as the weather shifts." }
    ],
    9: [
      { task: "Mediate a fair water-sharing agreement", action: "ACT", npc: "Salma, a village mediator", label: "TREATY", effect: "treaty", response: "Both villages agreed to share water fairly and keep talking." },
      { task: "Repair the community fog-harvesting nets", action: "BUILD", npc: "Yusuf, a terrace farmer", label: "FOG NETS", effect: "fognets", response: "The repaired nets are catching droplets for the community." },
      { task: "Restore a shared village water point", action: "BUILD", npc: "Rasha, a local water steward", label: "WELL", effect: "well", response: "The shared water point is working, with a plan for fair access." }
    ],
    10: [
      { task: "Plant salt-tolerant rice with local farmers", action: "ACT", npc: "Shila, a rice grower", label: "RICE", effect: "rice", response: "Farmers are tending rice varieties suited to brackish conditions." },
      { task: "Raise a community earthen embankment", action: "BUILD", npc: "Rahim, an embankment steward", label: "BANK", effect: "embankment", response: "The embankment is reinforced while leaving space for the river to flow." },
      { task: "Set up a shared rainwater purification unit", action: "BUILD", npc: "Mita, a clean-water technician", label: "WATER", effect: "purifier", response: "The unit is providing fresh rainwater without excluding rural families." }
    ],
    11: [
      { task: "Install a water-saving drip-irrigation line", action: "BUILD", npc: "Omar, a farmer", label: "DRIP LINE", effect: "drip", response: "The drip line is delivering water directly to crops with less waste." },
      { task: "Restore soil health with local compost", action: "BUILD", npc: "Rima, a soil scientist", label: "SOIL", effect: "soil", response: "Healthy organic matter is returning to the field." },
      { task: "Organize a farmer-run seed and food cooperative", action: "ACT", npc: "Khaled, a cooperative organizer", label: "CO-OP", effect: "cooperative", response: "Farmers are sharing seed, knowledge, and support through their cooperative." }
    ],
    12: [
      { task: "Plant native trees on the bare slope", action: "BUILD", npc: "Amani, a forest steward", label: "NATIVE TREES", effect: "nativeTrees", response: "Native roots are beginning to anchor the slope." },
      { task: "Clear a safe evacuation trail with residents", action: "ACT", npc: "Jean, a neighborhood guide", label: "TRAIL", effect: "trail", response: "Residents have marked an evacuation trail together." },
      { task: "Stabilize the hillside with living barriers", action: "BUILD", npc: "Mado, a local engineer", label: "SLOPE", effect: "slope", response: "Living barriers help slow runoff without cutting more forest." }
    ],
    13: [
      { task: "Reinforce community roofs before landfall", action: "BUILD", npc: "Celia, a builder", label: "ROOFS", effect: "roofs", response: "Roofs across the neighborhood are secured, not only the port." },
      { task: "Anchor fishing boats in a protected cove", action: "ACT", npc: "André, a fisher", label: "FLEET", effect: "fleet", response: "Fishing boats are anchored safely in the protected cove." },
      { task: "Secure exposed power lines and open a shelter", action: "BUILD", npc: "Jules, a power-line worker", label: "POWER", effect: "powerlines", response: "The most exposed lines are secured and a community shelter is ready." }
    ],
    14: [
      { task: "Restore oyster reefs along the shore", action: "BUILD", npc: "Binta, a shellfish harvester", label: "REEFS", effect: "reefs", response: "Oyster reefs are returning as living buffers for the coastline." },
      { task: "Replant coastal wetland and mangrove seedlings", action: "BUILD", npc: "Iara, a community ecologist", label: "WETLAND", effect: "wetlands", response: "Wetland seedlings can help absorb wave energy and shelter wildlife." },
      { task: "Adjust planting calendars with local farmers", action: "ACT", npc: "Mansu, a rice farmer", label: "CALENDAR", effect: "calendar", response: "Farmers have a shared planting calendar that reflects changing rains." }
    ],
    15: [
      { task: "Cut safe firebreaks in the Western forests", action: "BUILD", npc: "Rae, a forest crew leader", label: "FIREBREAK", effect: "firebreak", response: "The firebreak is clear. Crews and wildlife now have a safer corridor away from advancing flames." },
      { task: "Open emergency shelters in Colorado", action: "ACT", npc: "Jordan, a Colorado volunteer", label: "SHELTER", effect: "shelter", response: "The Colorado shelter is open. Neighbors have a warm, safe place while snow and flood warnings pass." },
      { task: "Retrofit Miami's coastal foundations", action: "BUILD", npc: "Dr. Alvarez, a coastal engineer", label: "MIAMI", effect: "barrier", response: "The coastal foundations are reinforced. A nature-based barrier will absorb waves and protect the shoreline." },
      { task: "Shut down major fossil-fuel plants", action: "ACT", npc: "Nia, an energy organizer", label: "CLEAN POWER", effect: "cleanPower", response: "The fossil-fuel plants are offline. Cleaner power slows the warming pressure on every region." }
    ]
  };

  const obstaclePlans = {
    1: [{ x: 9, y: 6, type: "debris" }, { x: 15, y: 7, type: "debris" }, { x: 8, y: 12, type: "debris" }],
    2: [{ x: 8, y: 4, type: "ice" }, { x: 16, y: 7, type: "ice" }, { x: 7, y: 11, type: "ice" }],
    3: [{ x: 8, y: 7, type: "boulder" }, { x: 16, y: 7, type: "boulder" }, { x: 12, y: 12, type: "boulder" }],
    4: [{ x: 9, y: 7, type: "fire" }, { x: 17, y: 9, type: "fire" }, { x: 7, y: 12, type: "fire" }],
    5: [{ x: 8, y: 5, type: "flood" }, { x: 16, y: 6, type: "flood" }, { x: 12, y: 12, type: "flood" }],
    6: [{ x: 8, y: 9, type: "scrub" }, { x: 16, y: 5, type: "scrub" }, { x: 6, y: 12, type: "scrub" }],
    7: [{ x: 8, y: 6, type: "dune" }, { x: 16, y: 8, type: "dune" }, { x: 6, y: 12, type: "dune" }],
    8: [{ x: 8, y: 7, type: "reed" }, { x: 16, y: 7, type: "reed" }, { x: 12, y: 12, type: "reed" }],
    9: [{ x: 8, y: 5, type: "rock" }, { x: 16, y: 6, type: "rock" }, { x: 12, y: 11, type: "rock" }],
    10: [{ x: 9, y: 7, type: "salt" }, { x: 16, y: 10, type: "salt" }, { x: 6, y: 12, type: "salt" }],
    11: [{ x: 8, y: 8, type: "crop" }, { x: 16, y: 8, type: "crop" }, { x: 6, y: 11, type: "crop" }],
    12: [{ x: 8, y: 5, type: "log" }, { x: 16, y: 5, type: "log" }, { x: 6, y: 10, type: "log" }],
    13: [{ x: 8, y: 4, type: "wire" }, { x: 16, y: 9, type: "wire" }, { x: 6, y: 10, type: "wire" }],
    14: [{ x: 9, y: 5, type: "reef" }, { x: 15, y: 7, type: "reef" }, { x: 4, y: 11, type: "reef" }],
    15: [{ x: 8, y: 5, type: "rubble" }, { x: 13, y: 7, type: "rubble" }, { x: 18, y: 8, type: "rubble" }]
  };

  const hazardTypes = {
    1: "wind", 2: "icefall", 3: "heat", 4: "fire", 5: "flood",
    6: "dust", 7: "sandstorm", 8: "whiplash", 9: "conflict", 10: "saltwater",
    11: "food", 12: "landslide", 13: "hurricane", 14: "erosion", 15: "compound"
  };

  for (const level of levels) {
    level.missions = missionPlans[level.id];
    level.obstacles = obstaclePlans[level.id];
    level.hazardType = hazardTypes[level.id];
  }

  const researchNotes = {
    1: ["Tropical storms & cyclones", "Recurring cyclones threaten coastal homes, livelihoods, and local infrastructure."],
    2: ["Glacier collapse & floods", "Rapid glacier melt can destabilize mountain lakes and raise the risk of destructive floods for nearby villages."],
    3: ["Extreme heat & historic flooding", "Extreme heat and Nile flooding can threaten health, homes, crops, and people's ability to remain safely in their communities."],
    4: ["Mega-wildfires & haze", "Dry conditions can fuel forest and peat fires; smoke harms health and burning peat releases stored carbon."],
    5: ["Erratic monsoon flooding", "Unpredictable monsoon rain can bring both dry spells and intense floods that damage homes, crops, and food security."],
    6: ["Catastrophic drought", "Repeated failed rainy seasons put water, grazing, farming, and food security under pressure."],
    7: ["Severe desertification", "Prolonged drought and loss of vegetation can degrade soil, reduce harvests, and heighten food insecurity."],
    8: ["Compounding flood & drought", "Alternating drought and severe floods disrupt livelihoods and make reliable food and water harder to secure."],
    9: ["Water depletion & arid heat", "Heat and declining water availability strain rural agriculture and can intensify local resource tensions."],
    10: ["Sea-level rise & coastal flooding", "Coastal flooding and saltwater intrusion can contaminate freshwater and damage rice crops."],
    11: ["Prolonged agricultural drought", "Heat and drought threaten harvests and rural incomes, contributing to pressure on families to leave."],
    12: ["Torrents & landslides", "Intense rain on vulnerable slopes can trigger landslides and floods that destroy infrastructure and displace people."],
    13: ["Supercharged hurricanes", "Powerful Atlantic storms can devastate coastal communities, homes, and economic infrastructure."],
    14: ["Sea-level rise & erratic rain", "Coastal erosion and shifting rainfall threaten local biodiversity, fishing, and crop yields."],
    15: ["Extreme heat domes & wildfires", "Hot, dry conditions increase wildfire risk and smoke exposure; heavy rain on burn scars can cause floods, while rising seas stress Miami's coast."]
  };
  for (const level of levels) {
    [level.crisis, level.impact] = researchNotes[level.id];
  }

  global.LevelRegistry = levels;
})(window);
