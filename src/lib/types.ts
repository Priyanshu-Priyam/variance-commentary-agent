export type AnalysisStatus = "draft" | "generating" | "in_review" | "completed";

export type LineItemStatus = "pending" | "approved" | "edited" | "flagged";

export interface Analysis {
  id: string;
  name: string;
  periodCurrent: string;
  periodPrior: string;
  thresholdAmount: number;
  thresholdPct: number;
  contextNotes: string;
  status: AnalysisStatus;
  createdAt: string;
}

export interface LineItem {
  id: string;
  analysisId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  currentBalance: number;
  priorBalance: number;
  varianceAmount: number;
  variancePct: number;
  isMaterial: boolean;
  draftCommentary: string | null;
  finalCommentary: string | null;
  qualityScore: number | null;
  qualityFlags: QualityFlags | null;
  status: LineItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface QualityFlags {
  numericalAccuracy: number;
  directionalCorrectness: number;
  completeness: number;
  causalPlausibility: number;
}

export interface AuditEvent {
  id: string;
  analysisId: string;
  lineItemId: string | null;
  eventType: string;
  actor: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface ParsedRow {
  accountCode: string;
  accountName: string;
  balance: number;
}

export interface ColumnMapping {
  accountCode: string;
  accountName: string;
  balance: string;
}

export interface ParseResult {
  headers: string[];
  rows: ParsedRow[];
  mapping: ColumnMapping;
  confidence: number;
}

export interface UploadPayload {
  currentPeriodFile: File;
  priorPeriodFile: File;
  thresholdAmount: number;
  thresholdPct: number;
  contextNotes: string;
  periodCurrent: string;
  periodPrior: string;
}
