import type { ParsedRow } from "@/lib/types";

export interface VarianceResult {
  accountCode: string;
  accountName: string;
  currentBalance: number;
  priorBalance: number;
  varianceAmount: number;
  variancePct: number;
  isMaterial: boolean;
}

export function calculateVariances(
  currentRows: ParsedRow[],
  priorRows: ParsedRow[],
  thresholdAmount: number,
  thresholdPct: number
): VarianceResult[] {
  const priorMap = new Map<string, ParsedRow>();
  for (const row of priorRows) {
    priorMap.set(row.accountCode, row);
  }

  const results: VarianceResult[] = [];

  for (const current of currentRows) {
    const prior = priorMap.get(current.accountCode);
    const priorBalance = prior?.balance ?? 0;
    const currentBalance = current.balance;

    const varianceAmount = currentBalance - priorBalance;
    const variancePct =
      priorBalance !== 0
        ? (varianceAmount / Math.abs(priorBalance)) * 100
        : currentBalance !== 0
          ? 100
          : 0;

    const isMaterial =
      Math.abs(varianceAmount) >= thresholdAmount ||
      Math.abs(variancePct) >= thresholdPct;

    results.push({
      accountCode: current.accountCode,
      accountName: current.accountName || prior?.accountName || "",
      currentBalance,
      priorBalance,
      varianceAmount,
      variancePct: Math.round(variancePct * 100) / 100,
      isMaterial,
    });
  }

  // Include accounts only in prior (disappeared in current)
  for (const prior of priorRows) {
    if (!currentRows.find((c) => c.accountCode === prior.accountCode)) {
      const varianceAmount = -prior.balance;
      const variancePct = prior.balance !== 0 ? -100 : 0;
      const isMaterial =
        Math.abs(varianceAmount) >= thresholdAmount ||
        Math.abs(variancePct) >= thresholdPct;

      results.push({
        accountCode: prior.accountCode,
        accountName: prior.accountName,
        currentBalance: 0,
        priorBalance: prior.balance,
        varianceAmount,
        variancePct,
        isMaterial,
      });
    }
  }

  return results.sort(
    (a, b) => Math.abs(b.varianceAmount) - Math.abs(a.varianceAmount)
  );
}
