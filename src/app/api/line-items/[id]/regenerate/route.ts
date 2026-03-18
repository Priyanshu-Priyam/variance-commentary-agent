import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lineItems, analyses, auditEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { generateCommentaryForItem } from "@/lib/services/commentary-generator";
import { runQualityGate } from "@/lib/services/quality-gate";
import { v4 as uuid } from "uuid";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const additionalContext = (body.additionalContext as string) || "";

    const item = db
      .select()
      .from(lineItems)
      .where(eq(lineItems.id, id))
      .get();

    if (!item) {
      return NextResponse.json(
        { error: "Line item not found" },
        { status: 404 }
      );
    }

    const analysis = db
      .select()
      .from(analyses)
      .where(eq(analyses.id, item.analysisId))
      .get();

    const contextNotes = [analysis?.contextNotes || "", additionalContext]
      .filter(Boolean)
      .join("\n");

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
      contextNotes
    );

    const quality = await runQualityGate({
      accountName: item.accountName,
      varianceAmount: item.varianceAmount,
      variancePct: item.variancePct,
      currentBalance: item.currentBalance,
      priorBalance: item.priorBalance,
      commentary,
      contextNotes,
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
      .where(eq(lineItems.id, id))
      .run();

    db.insert(auditEvents)
      .values({
        id: uuid(),
        analysisId: item.analysisId,
        lineItemId: id,
        eventType: "commentary_regenerated",
        actor: "aria",
        details: JSON.stringify({
          additionalContext,
          qualityScore: quality.score,
        }),
        createdAt: now,
      })
      .run();

    return NextResponse.json({
      commentary,
      qualityScore: quality.score,
      qualityFlags: quality.flags,
    });
  } catch (error) {
    console.error("Regenerate error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to regenerate commentary",
      },
      { status: 500 }
    );
  }
}
