import * as XLSX from "xlsx";
import Papa from "papaparse";
import type { ParsedRow, ColumnMapping, ParseResult } from "@/lib/types";

const ACCOUNT_CODE_PATTERNS = [
  "account_code",
  "account code",
  "accountcode",
  "acct_code",
  "acct code",
  "acctcode",
  "gl_code",
  "gl code",
  "glcode",
  "account_number",
  "account number",
  "accountnumber",
  "acct_no",
  "acct no",
  "acctno",
  "account_id",
  "account id",
  "account",
  "acct",
  "code",
  "gl",
];

const ACCOUNT_NAME_PATTERNS = [
  "account_name",
  "account name",
  "accountname",
  "account_description",
  "account description",
  "description",
  "gl_description",
  "gl description",
  "name",
  "acct_name",
  "acct name",
  "acctname",
  "line_item",
  "line item",
  "label",
];

const BALANCE_PATTERNS = [
  "balance",
  "amount",
  "total",
  "net",
  "net_amount",
  "net amount",
  "ending_balance",
  "ending balance",
  "closing_balance",
  "closing balance",
  "debit",
  "credit",
  "value",
  "ytd",
  "mtd",
  "period_balance",
  "period balance",
];

function normalizeHeader(header: string): string {
  return header.toLowerCase().trim().replace(/[^a-z0-9]/g, "_");
}

function matchColumn(
  headers: string[],
  patterns: string[]
): { index: number; confidence: number } | null {
  const normalized = headers.map(normalizeHeader);

  for (const pattern of patterns) {
    const normPattern = normalizeHeader(pattern);
    const exactIdx = normalized.indexOf(normPattern);
    if (exactIdx !== -1) return { index: exactIdx, confidence: 1.0 };
  }

  for (const pattern of patterns) {
    const normPattern = normalizeHeader(pattern);
    const partialIdx = normalized.findIndex(
      (h) => h.includes(normPattern) || normPattern.includes(h)
    );
    if (partialIdx !== -1) return { index: partialIdx, confidence: 0.7 };
  }

  return null;
}

function detectMapping(headers: string[]): {
  mapping: ColumnMapping;
  confidence: number;
} {
  const codeMatch = matchColumn(headers, ACCOUNT_CODE_PATTERNS);
  const nameMatch = matchColumn(headers, ACCOUNT_NAME_PATTERNS);
  const balanceMatch = matchColumn(headers, BALANCE_PATTERNS);

  const usedIndices = new Set<number>();
  let totalConfidence = 0;
  let matched = 0;

  let codeCol = "";
  let nameCol = "";
  let balanceCol = "";

  if (codeMatch && !usedIndices.has(codeMatch.index)) {
    codeCol = headers[codeMatch.index];
    usedIndices.add(codeMatch.index);
    totalConfidence += codeMatch.confidence;
    matched++;
  }

  if (nameMatch && !usedIndices.has(nameMatch.index)) {
    nameCol = headers[nameMatch.index];
    usedIndices.add(nameMatch.index);
    totalConfidence += nameMatch.confidence;
    matched++;
  }

  if (balanceMatch && !usedIndices.has(balanceMatch.index)) {
    balanceCol = headers[balanceMatch.index];
    usedIndices.add(balanceMatch.index);
    totalConfidence += balanceMatch.confidence;
    matched++;
  }

  if (!codeCol && headers.length > 0) {
    for (let i = 0; i < headers.length; i++) {
      if (!usedIndices.has(i)) {
        codeCol = headers[i];
        usedIndices.add(i);
        totalConfidence += 0.3;
        matched++;
        break;
      }
    }
  }

  if (!nameCol) {
    for (let i = 0; i < headers.length; i++) {
      if (!usedIndices.has(i)) {
        nameCol = headers[i];
        usedIndices.add(i);
        totalConfidence += 0.3;
        matched++;
        break;
      }
    }
  }

  if (!balanceCol) {
    for (let i = 0; i < headers.length; i++) {
      if (!usedIndices.has(i)) {
        balanceCol = headers[i];
        usedIndices.add(i);
        totalConfidence += 0.3;
        matched++;
        break;
      }
    }
  }

  return {
    mapping: {
      accountCode: codeCol,
      accountName: nameCol,
      balance: balanceCol,
    },
    confidence: matched > 0 ? totalConfidence / matched : 0,
  };
}

function parseNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[$,()]/g, "").trim();
    if (cleaned.startsWith("(") || value.includes("(")) {
      return -parseFloat(cleaned.replace(/[()]/g, "")) || 0;
    }
    return parseFloat(cleaned) || 0;
  }
  return 0;
}

function extractRows(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawRows: Record<string, any>[],
  mapping: ColumnMapping
): ParsedRow[] {
  return rawRows
    .filter((row) => {
      const code = row[mapping.accountCode];
      const balance = row[mapping.balance];
      return code !== undefined && code !== null && code !== "" && balance !== undefined;
    })
    .map((row) => ({
      accountCode: String(row[mapping.accountCode] ?? "").trim(),
      accountName: String(row[mapping.accountName] ?? "").trim(),
      balance: parseNumber(row[mapping.balance]),
    }));
}

export function parseCSV(buffer: Buffer): ParseResult {
  const text = buffer.toString("utf-8");
  const result = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  const headers = result.meta.fields ?? [];
  const { mapping, confidence } = detectMapping(headers);
  const rows = extractRows(
    result.data as Record<string, unknown>[],
    mapping
  );

  return { headers, rows, mapping, confidence };
}

export function parseExcel(buffer: Buffer): ParseResult {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet) as Record<string, unknown>[];
  const headers = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];
  const { mapping, confidence } = detectMapping(headers);
  const rows = extractRows(rawRows, mapping);

  return { headers, rows, mapping, confidence };
}

export function parseFile(buffer: Buffer, filename: string): ParseResult {
  const ext = filename.toLowerCase().split(".").pop();
  if (ext === "csv") return parseCSV(buffer);
  if (ext === "xlsx" || ext === "xls") return parseExcel(buffer);
  throw new Error(`Unsupported file format: .${ext}. Please upload .csv or .xlsx files.`);
}
