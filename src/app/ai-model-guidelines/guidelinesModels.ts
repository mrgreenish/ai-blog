import {
  MODEL_BY_ID,
  PRICING_META,
  estimateModelCost,
  type ModelSpec,
} from "@/lib/modelSpecs";
import { formatCost } from "@/lib/scenarioLabData";

/** All model IDs referenced by the guidelines document — must exist in MODEL_REGISTRY */
export const GUIDELINES_MODEL_IDS = [
  "mistral-large-4",
  "gemini-helium",
  "deepseek-v4.1-flash",
  "gpt-6.3-astra",
  "gemini-3.1-pro",
  "composer-2.5",
  "composer-2.5-fast",
  "gpt-6-luna",
  "haiku-5.5",
  "gpt-6.1-terra",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gpt-6.2-sol",
  "claude-fable-5.2",
  "opus-5.6",
  "glm-5.4",
  "kimi-k3.1-pro",
  "kimi-k3.2-flash",
  "sonnet-5.6",
  "opus-fast",
] as const;

export type GuidelinesModelId = (typeof GUIDELINES_MODEL_IDS)[number];

/** Ordered list for the pricing table */
export const GUIDELINES_PRICING_MODEL_IDS: GuidelinesModelId[] = [
  "mistral-large-4",
  "composer-2.5",
  "composer-2.5-fast",
  "gpt-6-luna",
  "haiku-5.5",
  "gpt-6.1-terra",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gemini-helium",
  "deepseek-v4.1-flash",
  "gpt-6.3-astra",
  "gemini-3.1-pro",
  "sonnet-5.6",
  "gpt-6.2-sol",
  "glm-5.4",
  "claude-fable-5.2",
  "opus-5.6",
  "kimi-k3.1-pro",
  "kimi-k3.2-flash",
  "opus-fast",
];

export function getGuidelinesModel(id: GuidelinesModelId): ModelSpec {
  const model = MODEL_BY_ID[id];
  if (!model) {
    throw new Error(`Unknown guidelines model ID: ${id}`);
  }
  return model;
}

export function getModelDisplayName(id: GuidelinesModelId): string {
  return getGuidelinesModel(id).name;
}

export function formatModelNames(ids: GuidelinesModelId[]): string {
  return ids.map((id) => getModelDisplayName(id)).join(", ");
}

export function formatPricePer1M(inputPer1M: number, outputPer1M: number): string {
  const inPrice =
    inputPer1M >= 10
      ? `$${inputPer1M.toFixed(0)}`
      : `$${inputPer1M.toFixed(2).replace(/\.?0+$/, "")}`;
  const outPrice =
    outputPer1M >= 10
      ? `$${outputPer1M.toFixed(0)}`
      : `$${outputPer1M.toFixed(2).replace(/\.?0+$/, "")}`;
  return `${inPrice} input / ${outPrice} output`;
}

export function formatPriceForModel(id: GuidelinesModelId): string {
  const m = getGuidelinesModel(id);
  const standard = formatPricePer1M(m.inputPer1M, m.outputPer1M);
  const promotion = m.promotionalPricing;
  // This document is prerendered and exported: keep dated offers independent of build time.
  if (!promotion) return standard;
  return `${standard} (standard); ${formatPricePer1M(promotion.inputPer1M, promotion.outputPer1M)} (${promotion.startsAt}–${promotion.endsAt} inclusive; ${promotion.label})`;

}

export function calcGuidelinesCost(
  id: GuidelinesModelId,
  inputTokens: number,
  outputTokens: number
): number {
  return estimateModelCost(id, inputTokens, outputTokens);
}

export function formatAboutCost(
  id: GuidelinesModelId,
  inputTokens: number,
  outputTokens: number
): string {
  const cost = calcGuidelinesCost(id, inputTokens, outputTokens);
  return `about ${formatCost(cost)}`;
}

export function formatPricingVerifiedDate(): string {
  const [year, month, day] = PRICING_META.verifiedDate.split("-");
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export { PRICING_META };
