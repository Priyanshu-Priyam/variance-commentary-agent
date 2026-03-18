import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyses, lineItems, auditEvents } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { generateCommentaryForItem } from "@/lib/services/commentary-generator";
import { runQualityGate } from "@/lib/services/quality-gate";
import { v4 as uuid } from "uuid";

export const maxDuration = 300;

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const analysis = db
      .select()
      .from(analyses)
      .where(eq(analyses.id, id))
      .get();

    if (!analysis) {
      return NextResponse.json(
        { error: "Analysis not found" },
        { status: 404 }
      );
    }

    db.update(analyses)
      .set({ status: "generating" })
      .where(eq(analyses.id, id))
      .run();

    const materialItems = db
      .select()
      .from(lineItems)
      .where(
        and(eq(lineItems.analysisId, id), eq(lineItems.isMaterial, true))
      )
      .all();

    const BATCH_SIZE = 5;
    let processed = 0;

    for (let i = 0; i < materialItems.length; i += BATCH_SIZE) {
      const batch = materialItems.slice(i, i + BATCH_SIZE);

      const results = await Promise.allSettled(
        batch.map(async (item) => {
          const commentary = await generateCommentaryForItem(
            {
              id: item.id,
              accountName: item.accountName,
              accountCode: item.accountCode,
              currentBalance: item.currentBalance,
              priorBalance: item.priorBalance,
              varianceAmount: item.varianceAmount,
              variancePct: item.variancePct,
            },
            analysis.contextNotes
          );

          const quality = await runQualityGate({
            accountName: item.accountName,
            varianceAmount: item.varianceAmount,
            variancePct: item.variancePct,
            currentBalance: item.currentBalance,
            priorBalance: item.priorBalance,
            commentary,
            contextNotes: analysis.contextNotes,
          });

          const now = new Date().toISOString();

          db.update(lineItems)
            .set({
              draftCommentary: commentary,
              qualityScore: quality.score,
              qualityFlags: JSON.stringify(quality.flags),
              status: quality.score < 80 ? "flagged" : "pending",
              updatedAt: now,
            })
            .where(eq(lineItems.id, item.id))
            .run();

          db.insert(auditEvents)
            .values({
              id: uuid(),
              analysisId: id,
              lineItemId: item.id,
              eventType: "commentary_generated",
              actor: "aria",
              details: JSON.stringify({
                qualityScore: quality.score,
                qualityFlags: quality.flags,
              }),
              createdAt: now,
            })
            .run();

          return { id: item.id, commentary, quality };
        })
      );

      processed += results.length;
      console.log(
        `Generated ${processed}/${materialItems.length} commentaries`
      );
    }

    db.update(analyses)
      .set({ status: "in_review" })
      .where(eq(analyses.id, id))
      .run();

    return NextResponse.json({
      success: true,
      generated: processed,
      total: materialItems.length,
    });
  } catch (error) {
    console.error("Generate error:", error);

    const { id } = await params;
    db.update(analyses)
      .set({ status: "draft" })
      .where(eq(analyses.id, id))
      .run();

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate commentary",
      },
      { status: 500 }
    );
  }
}
