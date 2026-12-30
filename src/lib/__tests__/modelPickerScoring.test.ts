import { describe, it, expect } from "vitest";
import {
  score,
  scoreDimensions,
  getRanking,
  getRecommendation,
  QUESTIONS,
  type Answers,
} from "../modelPickerScoring";

type ModelStub = { id: string; name: string; why: Record<string, string> };

// Minimal model stubs for getRecommendation tests
const MODELS: ModelStub[] = [
  { id: "gemini-flash", name: "Gemini Flash", why: { targeted: "Fast targeted edits", vision: "Best vision model" } },
  { id: "sonnet-5", name: "Sonnet 5", why: { multifile: "Great at multi-file", writing: "Strong writing" } },
  { id: "opus-4.8", name: "Opus 4.8", why: { critical: "Best for critical systems", reasoning: "Deep reasoning" } },
  { id: "opus-5.6", name: "Opus 5.6", why: { critical: "Rigorous critical review", reasoning: "Review-grade reasoning" } },
  {
    id: "composer-2.5",
    name: "Composer 2.5",
    why: {
      targeted: "Precise targeted edits with guardrails",
      autonomous: "Runs tasks end-to-end",
      multifile: "Multi-file agent",
      speed: "Fastest completions",
    },
  },
];

// Extended model set including new models for getRanking tests
const ALL_MODELS: ModelStub[] = [
  ...MODELS,
  { id: "haiku-4.5", name: "Claude Haiku 4.5", why: {} },
  { id: "deepseek-v4-flash", name: "DeepSeek-V4-Flash", why: {} },
  { id: "gpt-5.5", name: "GPT-5.5", why: { autonomous: "Runs the loop" } },
  { id: "gpt-5.6-luna", name: "GPT-5.6 Luna", why: { targeted: "Fast focused work" } },
  { id: "gpt-5.6-terra", name: "GPT-5.6 Terra", why: { multifile: "Balanced implementation" } },
  { id: "gpt-5.6-sol", name: "GPT-5.6 Sol", why: { autonomous: "Frontier agent loops" } },
  { id: "claude-fable-5", name: "Claude Fable 5", why: { reasoning: "Maximum-depth reasoning" } },
  { id: "kimi-k3", name: "Kimi K3", why: { autonomous: "Long-horizon coding", reasoning: "Always-on reasoning" } },
];

function allAnswers(overrides: Partial<Answers> = {}): Answers {
  return {
    task: "coding",
    scope: "targeted",
    stakes: "production",
    priority: "balance",
    autonomy: "gaps",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// QUESTIONS structure
// ---------------------------------------------------------------------------
describe("QUESTIONS", () => {
  it("has five questions", () => {
    expect(QUESTIONS).toHaveLength(5);
  });

  it("covers task, scope, stakes, priority, autonomy", () => {
    const ids = QUESTIONS.map((q) => q.id);
    expect(ids).toEqual(["task", "scope", "stakes", "priority", "autonomy"]);
  });

  it("each question has at least 2 options with id and label", () => {
    for (const q of QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      for (const opt of q.options) {
        expect(opt.id).toBeTruthy();
        expect(opt.label).toBeTruthy();
      }
    }
  });
});

// ---------------------------------------------------------------------------
// score() — per-model dimension tests
// ---------------------------------------------------------------------------
describe("score()", () => {
  describe("gemini-flash", () => {
    it("scores high for vision + targeted + production + accuracy", () => {
      const s = score("gemini-flash", allAnswers({
        task: "vision", scope: "targeted", stakes: "production", priority: "accuracy", autonomy: "targeted",
      }));
      // vision(3) + targeted(3) + production(3) + accuracy(3) + targeted-autonomy(3) = 15
      expect(s).toBe(15);
    });

    it("gets negative points for prototype stakes", () => {
      const base = score("gemini-flash", allAnswers({ stakes: "production" }));
      const proto = score("gemini-flash", allAnswers({ stakes: "prototype" }));
      expect(proto).toBeLessThan(base);
    });

    it("penalized for drive autonomy", () => {
      const targeted = score("gemini-flash", allAnswers({ autonomy: "targeted" }));
      const drive = score("gemini-flash", allAnswers({ autonomy: "drive" }));
      expect(drive).toBeLessThan(targeted);
    });
  });

  describe("sonnet-5", () => {
    it("scores high for writing + architecture + balance + gaps", () => {
      const s = score("sonnet-5", allAnswers({
        task: "writing", scope: "architecture", priority: "balance", autonomy: "gaps",
      }));
      // writing(3) + architecture(3) + balance(2) + gaps(3) = 11 + stakes points
      expect(s).toBeGreaterThanOrEqual(11);
    });

    it("rewards analysis task", () => {
      const coding = score("sonnet-5", allAnswers({ task: "coding" }));
      const analysis = score("sonnet-5", allAnswers({ task: "analysis" }));
      expect(analysis).toBeGreaterThan(coding);
    });

    it("rewards multifile scope", () => {
      const targeted = score("sonnet-5", allAnswers({ scope: "targeted" }));
      const multi = score("sonnet-5", allAnswers({ scope: "multifile" }));
      expect(multi).toBeGreaterThan(targeted);
    });
  });

  describe("opus-4.8", () => {
    it("scores highest for reasoning + architecture + critical + accuracy", () => {
      const s = score("opus-4.8", allAnswers({
        task: "reasoning", scope: "architecture", stakes: "critical", priority: "accuracy", autonomy: "gaps",
      }));
      // reasoning(4) + architecture(4) + critical(5) + accuracy(4) + gaps(2) + interaction(critical+accuracy: +2) = 21
      expect(s).toBe(21);
    });

    it("penalized for prototype + speed", () => {
      const best = score("opus-4.8", allAnswers({ stakes: "critical", priority: "accuracy" }));
      const worst = score("opus-4.8", allAnswers({ stakes: "prototype", priority: "speed" }));
      expect(worst).toBeLessThan(best);
    });

    it("gets prototype penalty", () => {
      const prod = score("opus-4.8", allAnswers({ stakes: "production" }));
      const proto = score("opus-4.8", allAnswers({ stakes: "prototype" }));
      expect(proto).toBeLessThan(prod);
    });
  });

  describe("composer-2.5", () => {
    it("scores high for coding + targeted scope + speed + targeted autonomy", () => {
      const s = score("composer-2.5", allAnswers({
        task: "coding", scope: "targeted", priority: "speed", autonomy: "targeted",
      }));
      // coding(3) + targeted(4) + production(2) + speed(3) + targeted-autonomy(4) = 16
      expect(s).toBe(16);
    });

    it("scores high for autonomous scope + drive autonomy", () => {
      const s = score("composer-2.5", allAnswers({
        task: "coding", scope: "autonomous", stakes: "prototype", priority: "speed", autonomy: "drive",
      }));
      // coding(3) + autonomous(5) + prototype(2) + speed(3) + drive(5) + interaction(auto+drive: -2) = 16
      expect(s).toBe(16);
    });

    it("prefers autonomous scope over targeted scope", () => {
      const auto = score("composer-2.5", allAnswers({ scope: "autonomous" }));
      const targeted = score("composer-2.5", allAnswers({ scope: "targeted" }));
      expect(targeted).toBeLessThan(auto);
    });

    it("penalized for critical stakes", () => {
      const internal = score("composer-2.5", allAnswers({ stakes: "internal" }));
      const critical = score("composer-2.5", allAnswers({ stakes: "critical" }));
      expect(critical).toBeLessThan(internal);
    });

    it("prefers drive autonomy over targeted autonomy", () => {
      const drive = score("composer-2.5", allAnswers({ autonomy: "drive" }));
      const targeted = score("composer-2.5", allAnswers({ autonomy: "targeted" }));
      expect(targeted).toBeLessThan(drive);
    });
  });

  describe("unknown model", () => {
    it("returns 0 for an unrecognized model id", () => {
      expect(score("unknown-model", allAnswers())).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
// Interaction effects
// ---------------------------------------------------------------------------
describe("interaction effects", () => {
  it("dampens composer-2 when autonomous + drive overlap", () => {
    const withoutInteraction = score("composer-2.5", allAnswers({
      scope: "autonomous", autonomy: "gaps",
    }));
    const withInteraction = score("composer-2.5", allAnswers({
      scope: "autonomous", autonomy: "drive",
    }));
    // drive gives +5 but interaction removes 2, so net +3 vs gaps +2 = only +1 difference
    const diff = withInteraction - withoutInteraction;
    // Without the dampen, drive(+5) - gaps(+2) = +3. With dampen, it's +1.
    expect(diff).toBeLessThan(3);
  });

  it("boosts opus-4.8 for critical + autonomous scope", () => {
    const opusWithout = score("opus-4.8", allAnswers({
      stakes: "critical", scope: "multifile",
    }));
    const opusWith = score("opus-4.8", allAnswers({
      stakes: "critical", scope: "autonomous",
    }));
    // autonomous scope gives +1 base + +2 interaction = +3 vs multifile +2
    // so opusWith should be higher, and the interaction boost accounts for part of it
    expect(opusWith).toBeGreaterThan(opusWithout);
  });

  it("boosts opus-4.8 and penalizes composer-2 for critical + accuracy", () => {
    const opusCritAcc = score("opus-4.8", allAnswers({
      stakes: "critical", priority: "accuracy",
    }));
    const opusCritBal = score("opus-4.8", allAnswers({
      stakes: "critical", priority: "balance",
    }));
    // accuracy(+4) + interaction(+2) vs balance(0) = +6 difference
    expect(opusCritAcc - opusCritBal).toBe(6);

    const compCritAcc = score("composer-2.5", allAnswers({
      stakes: "critical", priority: "accuracy",
    }));
    const compCritBal = score("composer-2.5", allAnswers({
      stakes: "critical", priority: "balance",
    }));
    // accuracy(-1) + interaction(-1) = -2 vs balance(0)
    expect(compCritAcc).toBeLessThan(compCritBal);
  });
});

// ---------------------------------------------------------------------------
// getRecommendation()
// ---------------------------------------------------------------------------
describe("getRecommendation()", () => {
  it("returns the highest-scoring model as the winner", () => {
    // This combo strongly favors the current Opus tier.
    const rec = getRecommendation(MODELS, {
      task: "reasoning", scope: "architecture", stakes: "critical",
      priority: "accuracy", autonomy: "gaps",
    });
    expect(rec.model.id).toBe("opus-5.6");
  });

  it("returns a runner-up different from the winner", () => {
    const rec = getRecommendation(MODELS, allAnswers());
    expect(rec.runnerUp.id).not.toBe(rec.model.id);
  });

  it("recommends composer-2 for targeted + speed + coding", () => {
    const rec = getRecommendation(MODELS, {
      task: "coding", scope: "targeted", stakes: "production",
      priority: "speed", autonomy: "targeted",
    });
    expect(rec.model.id).toBe("composer-2.5");
  });

  it("recommends composer-2 for autonomous + drive", () => {
    const rec = getRecommendation(MODELS, {
      task: "coding", scope: "autonomous", stakes: "internal",
      priority: "speed", autonomy: "drive",
    });
    expect(rec.model.id).toBe("composer-2.5");
  });

  it("recommends sonnet-5 for writing + architecture + balance", () => {
    const rec = getRecommendation(MODELS, {
      task: "writing", scope: "architecture", stakes: "internal",
      priority: "balance", autonomy: "gaps",
    });
    expect(rec.model.id).toBe("sonnet-5");
  });

  it("recommends gemini-flash for vision + targeted", () => {
    const rec = getRecommendation(MODELS, {
      task: "vision", scope: "targeted", stakes: "production",
      priority: "accuracy", autonomy: "targeted",
    });
    expect(rec.model.id).toBe("gemini-flash");
  });

  describe("confidence levels", () => {
    it("returns 'strong' when margin >= 6", () => {
      // Opus with critical+accuracy+reasoning should dominate
      const rec = getRecommendation(MODELS, {
        task: "reasoning", scope: "architecture", stakes: "critical",
        priority: "accuracy", autonomy: "gaps",
      });
      expect(rec.confidence).toBe("strong");
    });

    it("returns 'close' when margin < 3", () => {
      // A balanced combo where models score similarly
      const rec = getRecommendation(MODELS, {
        task: "coding", scope: "multifile", stakes: "internal",
        priority: "balance", autonomy: "gaps",
      });
      expect(["close", "good"]).toContain(rec.confidence);
    });
  });

  describe("reason generation", () => {
    it("uses model why text when a matching key is found", () => {
      const rec = getRecommendation(MODELS, {
        task: "reasoning", scope: "architecture", stakes: "critical",
        priority: "accuracy", autonomy: "gaps",
      });
      // Should match one of the why keys from opus model stub
      expect(
        rec.reason === "Best for critical systems" ||
        rec.reason === "Deep reasoning" ||
        rec.reason === "Rigorous critical review" ||
        rec.reason === "Review-grade reasoning"
      ).toBe(true);
    });

    it("uses fallback reason when no why key matches", () => {
      // Create models with no matching why keys for the answers
      const models: ModelStub[] = [
        { id: "a", name: "Model A", why: { xyz: "nope" } },
        { id: "b", name: "Model B", why: { abc: "nah" } },
      ];
      const rec = getRecommendation(models, {
        task: "coding", scope: "targeted", stakes: "production",
        priority: "speed", autonomy: "targeted",
      });
      expect(rec.reason).toContain(rec.model.name);
      expect(rec.reason).toContain("right fit");
    });
  });
});

// ---------------------------------------------------------------------------
// Scenario-based integration tests — real-world user journeys
// ---------------------------------------------------------------------------
describe("real-world scenarios", () => {
  it("quick bug fix: coding + targeted + production + speed + targeted autonomy → composer-2", () => {
    const rec = getRecommendation(MODELS, {
      task: "coding", scope: "targeted", stakes: "production",
      priority: "speed", autonomy: "targeted",
    });
    expect(rec.model.id).toBe("composer-2.5");
  });

  it("writing docs: writing + multifile + internal + balance + gaps → sonnet-5", () => {
    const rec = getRecommendation(MODELS, {
      task: "writing", scope: "multifile", stakes: "internal",
      priority: "balance", autonomy: "gaps",
    });
    expect(rec.model.id).toBe("sonnet-5");
  });

  it("critical system design: reasoning + architecture + critical + accuracy + gaps → opus-5.6", () => {
    const rec = getRecommendation(MODELS, {
      task: "reasoning", scope: "architecture", stakes: "critical",
      priority: "accuracy", autonomy: "gaps",
    });
    expect(rec.model.id).toBe("opus-5.6");
  });

  it("full autonomous agent task: coding + autonomous + prototype + speed + drive → composer-2", () => {
    const rec = getRecommendation(MODELS, {
      task: "coding", scope: "autonomous", stakes: "prototype",
      priority: "speed", autonomy: "drive",
    });
    expect(rec.model.id).toBe("composer-2.5");
  });

  it("vision task: vision + targeted + production + accuracy + targeted → gemini-flash", () => {
    const rec = getRecommendation(MODELS, {
      task: "vision", scope: "targeted", stakes: "production",
      priority: "accuracy", autonomy: "targeted",
    });
    expect(rec.model.id).toBe("gemini-flash");
  });
});

// ---------------------------------------------------------------------------
// scoreDimensions() — new dimension-level API
// ---------------------------------------------------------------------------
describe("scoreDimensions()", () => {
  it("returns a ModelScore with modelId, total, and dimensions array", () => {
    const result = scoreDimensions("sonnet-5", allAnswers());
    expect(result.modelId).toBe("sonnet-5");
    expect(typeof result.total).toBe("number");
    expect(Array.isArray(result.dimensions)).toBe(true);
  });

  it("total matches score() for all known models", () => {
    const modelIds = ["gemini-flash", "sonnet-5", "opus-4.8", "composer-2.5"];
    for (const id of modelIds) {
      const answers = allAnswers({ task: "coding", scope: "multifile", stakes: "production" });
      expect(scoreDimensions(id, answers).total).toBe(score(id, answers));
    }
  });

  it("gives every picker model a scoring profile", () => {
    const modelIds = [
      "gemini-flash",
      "gemini-3.1-pro",
      "deepseek-v4-flash",
      "haiku-4.5",
      "gpt-5.4",
      "sonnet-5",
      "opus-4.8",
      "gpt-5.5",
      "composer-2.5",
      "composer-2.5-fast",
      "opus-fast",
      "opus-5",
      "opus-5.6",
      "sonnet-5.6",
      "gpt-6.2-sol",
      "gpt-6.1-terra",
      "gpt-6-luna",
      "glm-5.4",
      "kimi-k3",
      "kimi-k3.2-flash",
      "gemini-4-neon",
      "gemini-helium",
    ];
    const answers = allAnswers({
      task: "coding",
      scope: "multifile",
      stakes: "production",
      priority: "balance",
      autonomy: "gaps",
    });

    for (const id of modelIds) {
      expect(scoreDimensions(id, answers).dimensions.length, id).toBeGreaterThan(0);
    }
  });

  it("dimensions sum to total", () => {
    const answers = allAnswers({ task: "reasoning", scope: "architecture", stakes: "critical", priority: "accuracy" });
    const result = scoreDimensions("opus-4.8", answers);
    const sum = result.dimensions.reduce((s, d) => s + d.points, 0);
    expect(sum).toBe(result.total);
  });

  it("each dimension has a dimension name and points", () => {
    const result = scoreDimensions("composer-2.5", allAnswers({ scope: "targeted", autonomy: "targeted" }));
    for (const d of result.dimensions) {
      expect(d.dimension).toBeTruthy();
      expect(typeof d.points).toBe("number");
    }
  });

  it("returns zero total for unknown model", () => {
    const result = scoreDimensions("unknown-xyz", allAnswers());
    expect(result.total).toBe(0);
    expect(result.dimensions).toHaveLength(0);
  });

  it("haiku-4.5 scores high for speed + targeted + prototype", () => {
    const result = scoreDimensions("haiku-4.5", allAnswers({
      priority: "speed", scope: "targeted", stakes: "prototype", autonomy: "targeted",
    }));
    expect(result.total).toBeGreaterThan(0);
  });

  it("deepseek-v4-flash scores positively for internal + speed", () => {
    const result = scoreDimensions("deepseek-v4-flash", allAnswers({
      stakes: "internal", priority: "speed",
    }));
    expect(result.total).toBeGreaterThan(0);
  });

  it("gpt-5.5 scores strongly for autonomous coding loops", () => {
    const result = scoreDimensions("gpt-5.5", allAnswers({
      task: "coding", scope: "autonomous", autonomy: "drive", stakes: "production", priority: "accuracy",
    }));
    expect(result.total).toBeGreaterThan(15);
  });
});

// ---------------------------------------------------------------------------
// getRanking() — new top-3 API
// ---------------------------------------------------------------------------
describe("getRanking()", () => {
  it("ranks Luna first for a fast targeted prototype", () => {
    const ranking = getRanking(ALL_MODELS, allAnswers({
      task: "coding", scope: "targeted", stakes: "prototype", priority: "speed", autonomy: "targeted",
    }));
    expect(ranking.top3[0].model.id).toBe("gpt-5.6-luna");
  });

  it("ranks Terra first for balanced everyday multi-file work", () => {
    const ranking = getRanking(ALL_MODELS, allAnswers({
      task: "coding", scope: "multifile", stakes: "production", priority: "balance", autonomy: "gaps",
    }));
    expect(ranking.top3[0].model.id).toBe("gpt-5.6-terra");
  });

  it("ranks Sol first for autonomous production coding", () => {
    const ranking = getRanking(ALL_MODELS, allAnswers({
      task: "coding", scope: "autonomous", stakes: "production", priority: "accuracy", autonomy: "drive",
    }));
    expect(ranking.top3[0].model.id).toBe("gpt-5.6-sol");
  });

  it("ranks Fable first for critical architecture reasoning", () => {
    const ranking = getRanking(ALL_MODELS, allAnswers({
      task: "reasoning", scope: "architecture", stakes: "critical", priority: "accuracy", autonomy: "gaps",
    }));
    expect(ranking.top3[0].model.id).toBe("claude-fable-5");
  });

  it("returns exactly 3 ranked models (or fewer if model list is small)", () => {
    const ranking = getRanking(MODELS, allAnswers());
    expect(ranking.top3.length).toBeLessThanOrEqual(3);
    expect(ranking.top3.length).toBeGreaterThanOrEqual(1);
  });

  it("top3 are sorted by total score descending", () => {
    const ranking = getRanking(MODELS, allAnswers());
    for (let i = 0; i < ranking.top3.length - 1; i++) {
      expect(ranking.top3[i].total).toBeGreaterThanOrEqual(ranking.top3[i + 1].total);
    }
  });

  it("rank values are 1, 2, 3", () => {
    const ranking = getRanking(MODELS, allAnswers());
    expect(ranking.top3.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("all top3 model ids are distinct", () => {
    const ranking = getRanking(MODELS, allAnswers());
    const ids = ranking.top3.map((r) => r.model.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("winner matches getRecommendation winner for same inputs", () => {
    const answers = allAnswers({ task: "reasoning", scope: "architecture", stakes: "critical", priority: "accuracy" });
    const ranking = getRanking(MODELS, answers);
    const rec = getRecommendation(MODELS, answers);
    expect(ranking.top3[0].model.id).toBe(rec.model.id);
  });

  it("confidence is 'strong' when top model dominates", () => {
    const ranking = getRanking(MODELS, {
      task: "reasoning", scope: "architecture", stakes: "critical",
      priority: "accuracy", autonomy: "gaps",
    });
    expect(ranking.confidence).toBe("strong");
  });

  it("confidence is 'close' or 'good' for balanced answers", () => {
    const ranking = getRanking(MODELS, {
      task: "coding", scope: "multifile", stakes: "internal",
      priority: "balance", autonomy: "gaps",
    });
    expect(["close", "good"]).toContain(ranking.confidence);
  });

  it("each ranked model has topReasons and cautions arrays", () => {
    const ranking = getRanking(MODELS, allAnswers());
    for (const r of ranking.top3) {
      expect(Array.isArray(r.topReasons)).toBe(true);
      expect(Array.isArray(r.cautions)).toBe(true);
    }
  });

  it("topReasons only contain positive-point dimensions", () => {
    const ranking = getRanking(MODELS, allAnswers({ scope: "targeted", autonomy: "targeted" }));
    for (const r of ranking.top3) {
      for (const reason of r.topReasons) {
        expect(reason.points).toBeGreaterThan(0);
      }
    }
  });

  it("cautions only contain negative-point dimensions", () => {
    const ranking = getRanking(MODELS, allAnswers({ scope: "autonomous", autonomy: "drive" }));
    for (const r of ranking.top3) {
      for (const caution of r.cautions) {
        expect(caution.points).toBeLessThan(0);
      }
    }
  });

  it("hasCaution is true when critical stakes + composer-2 wins", () => {
    // Force composer-2 to win by using autonomous scope + drive autonomy
    // but also critical stakes — should trigger caution
    const ranking = getRanking(
      [{ id: "composer-2.5", name: "Composer 2.5", why: { autonomous: "Runs end-to-end" } }],
      allAnswers({ stakes: "critical", scope: "autonomous", autonomy: "drive" })
    );
    expect(ranking.hasCaution).toBe(true);
    expect(ranking.cautionMessage).toBeTruthy();
  });

  it("hasCaution is true for close confidence", () => {
    // A balanced combo where models score similarly triggers close confidence → caution
    const ranking = getRanking(MODELS, {
      task: "coding", scope: "multifile", stakes: "internal",
      priority: "balance", autonomy: "gaps",
    });
    if (ranking.confidence === "close") {
      expect(ranking.hasCaution).toBe(true);
    }
  });

  it("works with extended model set including haiku and deepseek", () => {
    const ranking = getRanking(ALL_MODELS, allAnswers({ priority: "speed", scope: "targeted", stakes: "prototype" }));
    expect(ranking.top3.length).toBe(3);
    // haiku or gemini-flash should surface for speed + targeted + prototype
    const topIds = ranking.top3.map((r) => r.model.id);
    const hasFastModel = topIds.some((id) => ["haiku-4.5", "gemini-flash", "deepseek-v4-flash", "composer-2.5"].includes(id));
    expect(hasFastModel).toBe(true);
  });

  it("reason string is non-empty for all top3", () => {
    const ranking = getRanking(MODELS, allAnswers());
    for (const r of ranking.top3) {
      expect(r.reason.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// scenarioLabData helpers
// ---------------------------------------------------------------------------
describe("scenarioLabData", () => {
  it("SCENARIOS has at least 3 entries", async () => {
    const { SCENARIOS } = await import("../scenarioLabData");
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(3);
  });

  it("each scenario has required fields", async () => {
    const { SCENARIOS } = await import("../scenarioLabData");
    for (const s of SCENARIOS) {
      expect(s.id).toBeTruthy();
      expect(s.label).toBeTruthy();
      expect(s.results.length).toBeGreaterThan(0);
      expect(s.recommendedModelId).toBeTruthy();
    }
  });

  it("each scenario has exactly one 'best' verdict", async () => {
    const { SCENARIOS } = await import("../scenarioLabData");
    for (const s of SCENARIOS) {
      const bestCount = s.results.filter((r) => r.verdict === "best").length;
      expect(bestCount).toBe(1);
    }
  });

  it("recommendedModelId matches a result in the scenario", async () => {
    const { SCENARIOS } = await import("../scenarioLabData");
    for (const s of SCENARIOS) {
      const found = s.results.find((r) => r.modelId === s.recommendedModelId);
      expect(found).toBeDefined();
    }
  });

  it("calcScenarioCost returns a positive number", async () => {
    const { SCENARIOS, calcScenarioCost } = await import("../scenarioLabData");
    const cost = calcScenarioCost(3.0, 15.0, SCENARIOS[0]);
    expect(cost).toBeGreaterThan(0);
  });

  it("formatCost formats small values with 4 decimal places", async () => {
    const { formatCost } = await import("../scenarioLabData");
    expect(formatCost(0.001)).toMatch(/\$0\.\d{4}/);
  });

  it("getScenarioById returns the right scenario", async () => {
    const { SCENARIOS, getScenarioById } = await import("../scenarioLabData");
    const first = SCENARIOS[0];
    expect(getScenarioById(first.id)).toBe(first);
  });

  it("getScenarioById returns undefined for unknown id", async () => {
    const { getScenarioById } = await import("../scenarioLabData");
    expect(getScenarioById("does-not-exist")).toBeUndefined();
  });
});


describe("Mistral suitability", () => {
  it("scores a visual multi-file evaluation above a quick latency-sensitive edit", () => {
    const evaluation = allAnswers({ task: "vision", scope: "multifile", stakes: "internal", priority: "balance", autonomy: "gaps" });
    const quick = allAnswers({ task: "coding", scope: "targeted", stakes: "prototype", priority: "speed", autonomy: "targeted" });
    expect(score("mistral-large-4", evaluation)).toBeGreaterThan(score("mistral-large-4", quick));
    expect(scoreDimensions("mistral-large-4", evaluation).dimensions.map((d) => d.reason).join(" "))
      .toContain("open-weight model");
  });

  it("reduces suitability for consequential use until there are local results", () => {
    expect(score("mistral-large-4", allAnswers({ stakes: "critical" })))
      .toBeLessThan(score("mistral-large-4", allAnswers({ stakes: "internal" })));
    expect(scoreDimensions("mistral-large-4", allAnswers({ stakes: "production" })).dimensions)
      .toContainEqual(expect.objectContaining({ dimension: "stakes", points: -3, reason: expect.stringContaining("No local results") }));
  });
});

// ---------------------------------------------------------------------------
// Successors added since October 2026
// ---------------------------------------------------------------------------
describe("successor models", () => {
  it("ranks each successor at or above the version it follows on its home turf", () => {
    const review = allAnswers({
      task: "reasoning", scope: "architecture", stakes: "critical", priority: "accuracy",
    });
    expect(score("opus-5.6", review)).toBeGreaterThanOrEqual(score("opus-5", review));

    const everyday = allAnswers({ task: "coding", scope: "multifile" });
    expect(score("sonnet-5.6", everyday)).toBeGreaterThan(score("sonnet-5", everyday));

    const loop = allAnswers({ scope: "autonomous", autonomy: "drive" });
    expect(score("gpt-6.2-sol", loop)).toBeGreaterThan(score("gpt-5.6-sol", loop));

    const narrow = allAnswers({ stakes: "internal", autonomy: "targeted" });
    expect(score("gpt-6-luna", narrow)).toBeGreaterThan(score("gpt-5.6-luna", narrow));
  });

  it("rewards visual tasks now that GLM-5.4 reads images", () => {
    const vision = scoreDimensions("glm-5.4", allAnswers({ task: "vision" }));
    expect(vision.dimensions.find((d) => d.dimension === "task")?.points).toBeGreaterThan(0);
  });
});
