import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";

export const analyses = sqliteTable("analyses", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  periodCurrent: text("period_current").notNull(),
  periodPrior: text("period_prior").notNull(),
  thresholdAmount: real("threshold_amount").notNull().default(50000),
  thresholdPct: real("threshold_pct").notNull().default(10),
  contextNotes: text("context_notes").notNull().default(""),
  status: text("status").notNull().default("draft"),
  createdAt: text("created_at").notNull(),
});

export const lineItems = sqliteTable("line_items", {
  id: text("id").primaryKey(),
  analysisId: text("analysis_id")
    .notNull()
    .references(() => analyses.id),
  accountCode: text("account_code").notNull(),
  accountName: text("account_name").notNull(),
  accountType: text("account_type").notNull().default(""),
  currentBalance: real("current_balance").notNull(),
  priorBalance: real("prior_balance").notNull(),
  varianceAmount: real("variance_amount").notNull(),
  variancePct: real("variance_pct").notNull(),
  isMaterial: integer("is_material", { mode: "boolean" }).notNull(),
  draftCommentary: text("draft_commentary"),
  finalCommentary: text("final_commentary"),
  qualityScore: real("quality_score"),
  qualityFlags: text("quality_flags"),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const auditEvents = sqliteTable("audit_events", {
  id: text("id").primaryKey(),
  analysisId: text("analysis_id")
    .notNull()
    .references(() => analyses.id),
  lineItemId: text("line_item_id"),
  eventType: text("event_type").notNull(),
  actor: text("actor").notNull(),
  details: text("details").notNull().default("{}"),
  createdAt: text("created_at").notNull(),
});
