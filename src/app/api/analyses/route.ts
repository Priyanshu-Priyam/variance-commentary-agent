import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyses, lineItems } from "@/lib/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const allAnalyses = db
      .select({
        id: analyses.id,
        name: analyses.name,
        periodCurrent: analyses.periodCurrent,
        periodPrior: analyses.periodPrior,
        thresholdAmount: analyses.thresholdAmount,
        thresholdPct: analyses.thresholdPct,
        status: analyses.status,
        createdAt: analyses.createdAt,
        totalItems: sql<number>`count(${lineItems.id})`,
        materialItems: sql<number>`sum(case when ${lineItems.isMaterial} = 1 then 1 else 0 end)`,
        approvedItems: sql<number>`sum(case when ${lineItems.status} = 'approved' then 1 else 0 end)`,
        generatedItems: sql<number>`sum(case when ${lineItems.draftCommentary} is not null then 1 else 0 end)`,
      })
      .from(analyses)
      .leftJoin(lineItems, eq(analyses.id, lineItems.analysisId))
      .groupBy(analyses.id)
      .orderBy(desc(analyses.createdAt))
      .all();

    return NextResponse.json(allAnalyses);
  } catch (error) {
    console.error("List analyses error:", error);
    return NextResponse.json(
      { error: "Failed to list analyses" },
      { status: 500 }
    );
  }
}
