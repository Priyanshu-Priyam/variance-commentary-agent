import { callBedrock } from "./bedrock";
import {
  SYSTEM_PROMPT,
  buildCommentaryPrompt,
} from "@/lib/prompts";
import { db } from "@/lib/db";
import { lineItems } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const BATCH_SIZE = 5;

interface GenerationItem {
  id: string;
  accountName: string;
  accountCode: string;
  currentBalance: number;
  priorBalance: number;
  varianceAmount: number;
  variancePct: number;
}

export async function generateCommentaryForItem(
  item: GenerationItem,
  contextNotes: string
): Promise<string> {
  const prompt = buildCommentaryPrompt({
    accountName: item.accountName,
    accountCode: item.accountCode,
    currentBalance: item.currentBalance,
    priorBalance: item.priorBalance,
    varianceAmount: item.varianceAmount,
    variancePct: item.variancePct,
    contextNotes,
  });

  return callBedrock(SYSTEM_PROMPT, prompt, {
    temperature: 0.3,
    maxTokens: 512,
  });
}

export async function generateCommentaryBatch(
  items: GenerationItem[],
  contextNotes: string,
  onProgress?: (completed: number, total: number) => void
): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  let completed = 0;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);

    const batchResults = await Promise.allSettled(
      batch.map(async (item) => {
        const commentary = await generateCommentaryForItem(item, contextNotes);
        return { id: item.id, commentary };
      })
    );

    for (const result of batchResults) {
      if (result.status === "fulfilled") {
        results.set(result.value.id, result.value.commentary);

        await db
          .update(lineItems)
          .set({
            draftCommentary: result.value.commentary,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(lineItems.id, result.value.id));
      } else {
        console.error("Commentary generation failed:", result.reason);
      }
      completed++;
    }

    onProgress?.(completed, items.length);
  }

  return results;
}
