(function (global) {
  "use strict";

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  class Dialogue {
    constructor() {
      this.lines = [];
      this.lineIndex = 0;
      this.visibleCharacters = 0;
      this.speed = 34;
      this.elapsed = 0;
    }

    set(lines) {
      this.lines = lines.map((line) => ({
        speaker: line.speaker || "Mother Nature",
        text: line.text
      }));
      this.lineIndex = 0;
      this.visibleCharacters = 0;
      this.elapsed = 0;
    }

    update(deltaSeconds) {
      const line = this.current();
      if (!line) return;
      this.elapsed += deltaSeconds;
      this.visibleCharacters = Math.min(line.text.length, Math.floor(this.elapsed * this.speed));
    }

    advance() {
      const line = this.current();
      if (!line) return false;
      if (this.visibleCharacters < line.text.length) {
        this.visibleCharacters = line.text.length;
        return true;
      }
      this.lineIndex += 1;
      this.visibleCharacters = 0;
      this.elapsed = 0;
      return Boolean(this.current());
    }

    current() {
      return this.lines[this.lineIndex] || null;
    }

    get text() {
      const line = this.current();
      return line ? line.text.slice(0, this.visibleCharacters) : "";
    }

    get complete() {
      return !this.current();
    }
  }

  class GameState {
    constructor() {
      this.greed_vs_stewardship = 0;
      this.carbon_emissions_level = 75;
      this.disasters_prevented = 0;
      this.outcomes = {};
      this.villagersHostile = false;
      this.refugeesProtected = false;
      this.mangrovesRestored = false;
      this.firebreakBuilt = false;
      this.coastalBarrierBuilt = false;
      this.cleanPowerOnline = false;
      this.buildingWarningsIgnored = false;
      this.displacedCommunities = false;
      this.regionalSmoke = false;
      this.extremeWeather = false;
    }

    adjustStewardship(amount) {
      this.greed_vs_stewardship = clamp(this.greed_vs_stewardship + amount, -100, 100);
    }

    adjustEmissions(amount) {
      this.carbon_emissions_level = clamp(this.carbon_emissions_level + amount, 0, 100);
    }

    recordRegion(levelId, stabilized) {
      const key = String(levelId);
      const previous = this.outcomes[key];
      if (previous === Boolean(stabilized)) return;
      this.outcomes[key] = Boolean(stabilized);
      if (stabilized) this.disasters_prevented = clamp(this.disasters_prevented + 1, 0, 15);
      else if (previous === true) this.disasters_prevented = clamp(this.disasters_prevented - 1, 0, 15);
    }

    seedEarlierRegions(count) {
      const safeCount = clamp(Math.floor(count), 0, 14);
      this.disasters_prevented = safeCount;
      this.outcomes = {};
      for (let i = 1; i <= safeCount; i += 1) this.outcomes[String(i)] = true;
    }

    timerMultiplier() {
      return clamp(1 - (this.carbon_emissions_level - 75) * 0.01, 0.75, 1.1);
    }

    disasterIntensity() {
      return clamp(Math.round(this.carbon_emissions_level), 0, 100);
    }

    ending() {
      const wins = this.disasters_prevented;
      if (wins >= 10) {
        return {
          title: "AMAZING — A home worth returning to",
          text: "Grandma Nature beams with pride. Earth glows green and blue. Mother Nature hugs you: together, people helped repair the damage and protect their home."
        };
      }
      if (wins >= 7) {
        return {
          title: "HAPPY — You stood together",
          text: "Grandma Nature smiles warmly. “You have scars, and some storms were rough, but you stood together and helped your home recover.”"
        };
      }
      if (wins >= 4) {
        return {
          title: "OKAY — There is more work to do",
          text: "Grandma Nature sees the care you showed, and the places still waiting for help. “You made a start. Keep listening, learning, and working together.”"
        };
      }
      return {
        title: "MAD — The cost of looking away",
        text: "Grandma Nature is furious; thunder shakes the screen. Earth is scorched and flooded. “You knew your home was in trouble, but too few of its people helped. The damage is real, and the work is still yours to do.”"
      };
    }
  }

  global.GameState = GameState;
  global.Dialogue = Dialogue;
})(window);
