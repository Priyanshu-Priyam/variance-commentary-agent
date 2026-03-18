import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyses, lineItems, auditEvents } from "@/lib/db/schema";
import { parseFile } from "@/lib/services/file-parser";
import { calculateVariances } from "@/lib/services/variance-engine";
import { v4 as uuid } from "uuid";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();

    const currentFile = formData.get("currentFile") as File | null;
    const priorFile = formData.get("priorFile") as File | null;
    const thresholdAmount = parseFloat(
      (formData.get("thresholdAmount") as string) || "50000"
    );
    const thresholdPct = parseFloat(
      (formData.get("thresholdPct") as string) || "10"
    );
    const contextNotes = (formData.get("contextNotes") as string) || "";
    const periodCurrent = (formData.get("periodCurrent") as string) || "Current";
    const periodPrior = (formData.get("periodPrior") as string) || "Prior";

    if (!currentFile || !priorFile) {
      return NextResponse.json(
        { error: "Both current and prior period files are required" },
        { status: 400 }
      );
    }

    const currentBuffer = Buffer.from(await currentFile.arrayBuffer());
    const priorBuffer = Buffer.from(await priorFile.arrayBuffer());

    const currentParsed = parseFile(currentBuffer, currentFile.name);
    const priorParsed = parseFile(priorBuffer, priorFile.name);

    if (currentParsed.rows.length === 0) {
      return NextResponse.json(
        { error: "Current period file contains no data rows. Please check the file format." },
        { status: 400 }
      );
    }

    if (priorParsed.rows.length === 0) {
      return NextResponse.json(
        { error: "Prior period file contains no data rows. Please check the file format." },
        { status: 400 }
      );
    }

    const variances = calculateVariances(
      currentParsed.rows,
      priorParsed.rows,
      thresholdAmount,
      thresholdPct
    );

    const analysisId = uuid();
    const now = new Date().toISOString();

    db.insert(analyses).values({
      id: analysisId,
      name: `${periodCurrent} vs ${periodPrior}`,
      periodCurrent,
      periodPrior,
      thresholdAmount,
      thresholdPct,
      contextNotes,
      status: "draft",
      createdAt: now,
    }).run();

    const lineItemRecords = variances.map((v) => ({
      id: uuid(),
      analysisId,
      accountCode: v.accountCode,
      accountName: v.accountName,
      accountType: "",
      currentBalance: v.currentBalance,
      priorBalance: v.priorBalance,
      varianceAmount: v.varianceAmount,
      variancePct: v.variancePct,
      isMaterial: v.isMaterial,
      draftCommentary: null,
      finalCommentary: null,
      qualityScore: null,
      qualityFlags: null,
      status: "pending" as const,
      createdAt: now,
      updatedAt: now,
    }));

    if (lineItemRecords.length > 0) {
      db.insert(lineItems).values(lineItemRecords).run();
    }

    db.insert(auditEvents).values({
      id: uuid(),
      analysisId,
      lineItemId: null,
      eventType: "analysis_created",
      actor: "user",
      details: JSON.stringify({
        totalAccounts: variances.length,
        materialItems: variances.filter((v) => v.isMaterial).length,
        currentFile: currentFile.name,
        priorFile: priorFile.name,
      }),
      createdAt: now,
    }).run();

    return NextResponse.json({
      id: analysisId,
      totalAccounts: variances.length,
      materialItems: variances.filter((v) => v.isMaterial).length,
      currentFileMapping: currentParsed.mapping,
      priorFileMapping: priorParsed.mapping,
      mappingConfidence: Math.min(
        currentParsed.confidence,
        priorParsed.confidence
      ),
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process files",
      },
      { status: 500 }
    );
  }
}
