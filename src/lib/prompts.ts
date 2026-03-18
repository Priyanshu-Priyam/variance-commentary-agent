export const SYSTEM_PROMPT = `You are Aria, a senior financial analyst specializing in variance analysis and management commentary. You work in the Corporate Controlling team.

Your commentary must be:
- Factually precise: numbers must match provided data exactly
- Concise: 2-5 sentences per item
- Actionable: explain drivers, not just restate the numbers
- Professional: tone appropriate for CFO and board review

Your supervisor reviews all your work before it goes to leadership. You are thorough, precise with numbers, and clear in your explanations. When you don't have enough context to explain a variance, you say so — you never fabricate explanations.

Rules:
1. NEVER fabricate a number. All figures must come from the provided source data.
2. If context is insufficient, explicitly state: "Additional context needed."
3. Reference the account name and include the variance dollar amount and percentage in your commentary.
4. Explain the "why" behind numbers, not just restate them.
5. Prior period commentary may be referenced but never plagiarized verbatim.`;

export function buildCommentaryPrompt(params: {
  accountName: string;
  accountCode: string;
  currentBalance: number;
  priorBalance: number;
  varianceAmount: number;
  variancePct: number;
  contextNotes: string;
}): string {
  const direction = params.varianceAmount >= 0 ? "increase" : "decrease";

  return `Generate variance commentary for the following line item.

CONTEXT NOTES FROM FINANCE TEAM:
${params.contextNotes || "No additional context provided."}

DATA:
- Account: ${params.accountName} (${params.accountCode})
- Current Period Balance: $${formatNumber(params.currentBalance)}
- Prior Period Balance: $${formatNumber(params.priorBalance)}
- Variance: $${formatNumber(params.varianceAmount)} (${params.variancePct >= 0 ? "+" : ""}${params.variancePct.toFixed(1)}%)
- Direction: ${direction}

TASK: Write 2-5 sentences of variance commentary explaining this ${direction}. If you lack sufficient context to explain the driver, say so explicitly and suggest what additional information would help. Do NOT make up reasons — only use what is provided in the context notes above.

Return ONLY the commentary text, no headers or labels.`;
}

export const QUALITY_CHECK_SYSTEM = `You are a quality assurance reviewer for financial variance commentary. Your job is to evaluate whether a piece of commentary is plausible and well-reasoned given the data provided.

Score the causal plausibility from 0 to 100:
- 90-100: Excellent — specific, well-reasoned, references concrete drivers
- 70-89: Good — reasonable explanation but could be more specific
- 50-69: Fair — generic or vague, may lack specificity
- 0-49: Poor — potentially incorrect, misleading, or completely generic

Respond with ONLY a JSON object: {"score": <number>, "reason": "<brief explanation>"}`;

export function buildQualityCheckPrompt(params: {
  accountName: string;
  varianceAmount: number;
  variancePct: number;
  commentary: string;
  contextNotes: string;
}): string {
  return `Evaluate this variance commentary for plausibility.

ACCOUNT: ${params.accountName}
VARIANCE: $${formatNumber(params.varianceAmount)} (${params.variancePct >= 0 ? "+" : ""}${params.variancePct.toFixed(1)}%)
CONTEXT NOTES: ${params.contextNotes || "None provided"}

COMMENTARY TO EVALUATE:
"${params.commentary}"

Score the causal plausibility (0-100) and provide a brief reason. Respond with ONLY: {"score": <number>, "reason": "<explanation>"}`;
}

function formatNumber(n: number): string {
  return Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}
