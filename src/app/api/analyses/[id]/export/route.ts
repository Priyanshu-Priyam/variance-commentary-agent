import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyses, lineItems } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import * as XLSX from "xlsx";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const format = req.nextUrl.searchParams.get("format") || "xlsx";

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
      .where(
        and(eq(lineItems.analysisId, id), eq(lineItems.isMaterial, true))
      )
      .all();

    if (format === "xlsx") {
      const data = items.map((item) => ({
        "Account Code": item.accountCode,
        "Account Name": item.accountName,
        [`${analysis.periodCurrent} Balance`]: item.currentBalance,
        [`${analysis.periodPrior} Balance`]: item.priorBalance,
        "Variance ($)": item.varianceAmount,
        "Variance (%)": item.variancePct,
        "Quality Score": item.qualityScore,
        Status: item.status,
        Commentary: item.finalCommentary || item.draftCommentary || "",
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Variance Commentary");

      const colWidths = [
        { wch: 15 },
        { wch: 30 },
        { wch: 18 },
        { wch: 18 },
        { wch: 15 },
        { wch: 12 },
        { wch: 12 },
        { wch: 10 },
        { wch: 60 },
      ];
      ws["!cols"] = colWidths;

      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      return new NextResponse(buffer, {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="variance-commentary-${analysis.periodCurrent}-vs-${analysis.periodPrior}.xlsx"`,
        },
      });
    }

    // JSON export as fallback
    const data = items.map((item) => ({
      accountCode: item.accountCode,
      accountName: item.accountName,
      currentBalance: item.currentBalance,
      priorBalance: item.priorBalance,
      varianceAmount: item.varianceAmount,
      variancePct: item.variancePct,
      qualityScore: item.qualityScore,
      status: item.status,
      commentary: item.finalCommentary || item.draftCommentary || "",
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "Failed to export analysis" },
      { status: 500 }
    );
  }
}
