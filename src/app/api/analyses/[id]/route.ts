import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyses, lineItems } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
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

    const items = db
      .select()
      .from(lineItems)
      .where(eq(lineItems.analysisId, id))
      .all();

    const parsed = items.map((item) => ({
      ...item,
      qualityFlags: item.qualityFlags ? JSON.parse(item.qualityFlags) : null,
    }));

    return NextResponse.json({
      ...analysis,
      lineItems: parsed,
    });
  } catch (error) {
    console.error("Get analysis error:", error);
    return NextResponse.json(
      { error: "Failed to get analysis" },
      { status: 500 }
    );
  }
}
