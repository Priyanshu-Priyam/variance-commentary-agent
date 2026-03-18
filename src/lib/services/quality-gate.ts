import { callBedrock } from "./bedrock";
import {
  QUALITY_CHECK_SYSTEM,
  buildQualityCheckPrompt,
} from "@/lib/prompts";
import type { QualityFlags } from "@/lib/types";

interface QualityCheckInput {
  accountName: string;
  varianceAmount: number;
  variancePct: number;
  currentBalance: number;
  priorBalance: number;
  commentary: string;
  contextNotes: string;
}

interface QualityResult {
  score: number;
  flags: QualityFlags;
}

function checkNumericalAccuracy(
  commentary: string,
  input: QualityCheckInput
): number {
  const numbersInText = commentary.match(/[\d,]+\.?\d*/g) || [];
  if (numbersInText.length === 0) return 70;

  const sourceNumbers = [
    Math.abs(input.currentBalance),
    Math.abs(input.priorBalance),
    Math.abs(input.varianceAmount),
    Math.abs(input.variancePct),
    Math.abs(input.currentBalance / 1000),
    Math.abs(input.priorBalance / 1000),
    Math.abs(input.varianceAmount / 1000),
    Math.abs(input.currentBalance / 1000000),
    Math.abs(input.priorBalance / 1000000),
    Math.abs(input.varianceAmount / 1000000),
  ].filter((n) => n > 0);

  let matchedCount = 0;
  let totalChecked = 0;

  for (const numStr of numbersInText) {
    const parsed = parseFloat(numStr.replace(/,/g, ""));
    if (isNaN(parsed) || parsed === 0) continue;

    totalChecked++;
    const isMatch = sourceNumbers.some((source) => {
      const tolerance = Math.max(source * 0.02, 1);
      return Math.abs(parsed - source) <= tolerance;
    });

    if (isMatch) matchedCount++;
  }

  if (totalChecked === 0) return 80;
  return Math.round((matchedCount / totalChecked) * 100);
}

function checkDirectionalCorrectness(
  commentary: string,
  varianceAmount: number
): number {
  const lowerText = commentary.toLowerCase();
  const isPositive = varianceAmount > 0;
  const isNegative = varianceAmount < 0;

  const increaseWords = ["increase", "higher", "grew", "growth", "rise", "rose", "up", "gained"];
  const decreaseWords = ["decrease", "lower", "decline", "declined", "fell", "drop", "dropped", "down", "reduced", "reduction"];

  const hasIncreaseWord = increaseWords.some((w) => lowerText.includes(w));
  const hasDecreaseWord = decreaseWords.some((w) => lowerText.includes(w));

  if (isPositive && hasIncreaseWord && !hasDecreaseWord) return 100;
  if (isNegative && hasDecreaseWord && !hasIncreaseWord) return 100;
  if (isPositive && hasDecreaseWord && !hasIncreaseWord) return 0;
  if (isNegative && hasIncreaseWord && !hasDecreaseWord) return 0;

  if (!hasIncreaseWord && !hasDecreaseWord) return 60;

  return 50;
}

function checkCompleteness(
  commentary: string,
  accountName: string,
  varianceAmount: number
): number {
  let score = 0;

  const nameParts = accountName.toLowerCase().split(/\s+/);
  const lowerCommentary = commentary.toLowerCase();
  const nameMatch = nameParts.some(
    (part) => part.length > 2 && lowerCommentary.includes(part)
  );
  if (nameMatch) score += 40;

  const absVariance = Math.abs(varianceAmount);
  const varianceStr = absVariance.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
  const varianceK = (absVariance / 1000).toFixed(0);
  const varianceM = (absVariance / 1000000).toFixed(1);

  if (
    commentary.includes(varianceStr) ||
    commentary.includes(`${varianceK}K`) ||
    commentary.includes(`${varianceK}k`) ||
    commentary.includes(`$${varianceK}`) ||
    commentary.includes(`${varianceM}M`) ||
    commentary.includes(`${varianceM}m`)
  ) {
    score += 30;
  } else {
    score += 10;
  }

  const sentenceCount = commentary.split(/[.!?]+/).filter((s) => s.trim().length > 10).length;
  if (sentenceCount >= 2 && sentenceCount <= 5) score += 30;
  else if (sentenceCount === 1) score += 15;
  else score += 20;

  return score;
}

async function checkCausalPlausibility(
  input: QualityCheckInput
): Promise<number> {
  try {
    const prompt = buildQualityCheckPrompt({
      accountName: input.accountName,
      varianceAmount: input.varianceAmount,
      variancePct: input.variancePct,
      commentary: input.commentary,
      contextNotes: input.contextNotes,
    });

    const response = await callBedrock(QUALITY_CHECK_SYSTEM, prompt, {
      temperature: 0.1,
      maxTokens: 200,
    });

    const jsonMatch = response.match(/\{[^}]+\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return Math.min(100, Math.max(0, parsed.score ?? 50));
    }
    return 50;
  } catch {
    return 50;
  }
}

export async function runQualityGate(
  input: QualityCheckInput
): Promise<QualityResult> {
  const numericalAccuracy = checkNumericalAccuracy(input.commentary, input);
  const directionalCorrectness = checkDirectionalCorrectness(
    input.commentary,
    input.varianceAmount
  );
  const completeness = checkCompleteness(
    input.commentary,
    input.accountName,
    input.varianceAmount
  );
  const causalPlausibility = await checkCausalPlausibility(input);

  const compositeScore = Math.round(
    numericalAccuracy * 0.4 +
      directionalCorrectness * 0.2 +
      completeness * 0.15 +
      causalPlausibility * 0.25
  );

  return {
    score: compositeScore,
    flags: {
      numericalAccuracy,
      directionalCorrectness,
      completeness,
      causalPlausibility,
    },
  };
}
