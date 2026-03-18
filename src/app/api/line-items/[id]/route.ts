import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lineItems, auditEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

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

    const now = new Date().toISOString();
    const updates: Record<string, unknown> = { updatedAt: now };

    if (body.status) updates.status = body.status;
    if (body.finalCommentary !== undefined)
      updates.finalCommentary = body.finalCommentary;
    if (body.draftCommentary !== undefined)
      updates.draftCommentary = body.draftCommentary;

    db.update(lineItems).set(updates).where(eq(lineItems.id, id)).run();

    const eventType =
      body.status === "approved"
        ? "item_approved"
        : body.status === "flagged"
          ? "item_flagged"
          : body.finalCommentary !== undefined
            ? "item_edited"
            : "item_updated";

    db.insert(auditEvents)
      .values({
        id: uuid(),
        analysisId: item.analysisId,
        lineItemId: id,
        eventType,
        actor: "user",
        details: JSON.stringify({
          previousStatus: item.status,
          newStatus: body.status || item.status,
          edited: body.finalCommentary !== undefined,
        }),
        createdAt: now,
      })
      .run();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update line item error:", error);
    return NextResponse.json(
      { error: "Failed to update line item" },
      { status: 500 }
    );
  }
}
