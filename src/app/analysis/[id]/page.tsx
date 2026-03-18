"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { CommentaryCard } from "@/components/commentary-card";
import {
  ArrowLeft,
  Download,
  CheckCheck,
  Loader2,
  RefreshCw,
  Filter,
} from "lucide-react";

interface LineItemData {
  id: string;
  accountCode: string;
  accountName: string;
  currentBalance: number;
  priorBalance: number;
  varianceAmount: number;
  variancePct: number;
  isMaterial: boolean;
  draftCommentary: string | null;
  finalCommentary: string | null;
  qualityScore: number | null;
  qualityFlags: Record<string, number> | null;
  status: string;
}

interface AnalysisData {
  id: string;
  name: string;
  periodCurrent: string;
  periodPrior: string;
  thresholdAmount: number;
  thresholdPct: number;
  contextNotes: string;
  status: string;
  createdAt: string;
  lineItems: LineItemData[];
}

type FilterType = "all" | "pending" | "approved" | "flagged" | "edited";
type SortType = "variance" | "score" | "name";

export default function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [sortBy, setSortBy] = useState<SortType>("variance");
  const [exporting, setExporting] = useState(false);

  const fetchAnalysis = useCallback(async () => {
    try {
      const res = await fetch(`/api/analyses/${id}`);
      const data = await res.json();
      setAnalysis(data);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  // Poll while generating
  useEffect(() => {
    if (analysis?.status === "generating") {
      const interval = setInterval(fetchAnalysis, 3000);
      return () => clearInterval(interval);
    }
  }, [analysis?.status, fetchAnalysis]);

  const handleApprove = async (itemId: string) => {
    await fetch(`/api/line-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "approved" }),
    });
    fetchAnalysis();
  };

  const handleEdit = async (itemId: string, commentary: string) => {
    await fetch(`/api/line-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        finalCommentary: commentary,
        status: "edited",
      }),
    });
    fetchAnalysis();
  };

  const handleRegenerate = async (
    itemId: string,
    additionalContext: string
  ) => {
    await fetch(`/api/line-items/${itemId}/regenerate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ additionalContext }),
    });
    fetchAnalysis();
  };

  const handleFlag = async (itemId: string) => {
    await fetch(`/api/line-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "flagged" }),
    });
    fetchAnalysis();
  };

  const handleBulkApprove = async () => {
    const materialItems = analysis?.lineItems.filter((i) => i.isMaterial) || [];
    const highConfidence = materialItems.filter(
      (i) =>
        i.qualityScore !== null &&
        i.qualityScore >= 80 &&
        i.status === "pending"
    );

    for (const item of highConfidence) {
      await fetch(`/api/line-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      });
    }

    fetchAnalysis();
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch(`/api/analyses/${id}/export?format=xlsx`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `variance-commentary-${analysis?.periodCurrent}-vs-${analysis?.periodPrior}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Analysis not found</p>
          <Link href="/">
            <Button variant="outline">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  const materialItems = analysis.lineItems.filter((i) => i.isMaterial);
  const totalMaterial = materialItems.length;
  const approvedCount = materialItems.filter(
    (i) => i.status === "approved"
  ).length;
  const editedCount = materialItems.filter(
    (i) => i.status === "edited"
  ).length;
  const flaggedCount = materialItems.filter(
    (i) => i.status === "flagged"
  ).length;
  const pendingCount = materialItems.filter(
    (i) => i.status === "pending"
  ).length;
  const generatedCount = materialItems.filter(
    (i) => i.draftCommentary
  ).length;

  const approvalPct =
    totalMaterial > 0
      ? Math.round(((approvedCount + editedCount) / totalMaterial) * 100)
      : 0;

  let filtered = materialItems;
  if (filter !== "all") {
    filtered = materialItems.filter((i) => i.status === filter);
  }

  filtered = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "score":
        return (b.qualityScore ?? 0) - (a.qualityScore ?? 0);
      case "name":
        return a.accountName.localeCompare(b.accountName);
      default:
        return Math.abs(b.varianceAmount) - Math.abs(a.varianceAmount);
    }
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4 mb-3">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
            </Link>
            <div className="flex-1">
              <h1 className="text-xl font-semibold tracking-tight">
                {analysis.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Commentary Review &mdash;{" "}
                {new Date(analysis.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={exporting}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-1" />
                )}
                Export
              </Button>
            </div>
          </div>

          {/* Summary Bar */}
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="text-muted-foreground">Total Accounts:</span>{" "}
              <span className="font-medium">{analysis.lineItems.length}</span>
            </div>
            <Separator orientation="vertical" className="h-4" />
            <div>
              <span className="text-muted-foreground">Material:</span>{" "}
              <span className="font-medium">{totalMaterial}</span>
            </div>
            <Separator orientation="vertical" className="h-4" />
            <div>
              <span className="text-muted-foreground">Generated:</span>{" "}
              <span className="font-medium">
                {generatedCount}/{totalMaterial}
              </span>
            </div>
            <Separator orientation="vertical" className="h-4" />
            <div className="flex items-center gap-2 flex-1">
              <span className="text-muted-foreground">Approval:</span>
              <Progress value={approvalPct} className="h-2 w-32" />
              <span className="font-medium">{approvalPct}%</span>
            </div>
          </div>

          {analysis.status === "generating" && (
            <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 flex items-center gap-2 text-sm text-amber-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              Aria is generating commentary... ({generatedCount}/
              {totalMaterial} complete)
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <div className="flex gap-1">
              {(
                [
                  ["all", `All (${totalMaterial})`],
                  ["pending", `Pending (${pendingCount})`],
                  ["approved", `Approved (${approvedCount})`],
                  ["edited", `Edited (${editedCount})`],
                  ["flagged", `Flagged (${flaggedCount})`],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  variant={filter === key ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(key)}
                  className="text-xs"
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Sort:</span>
            {(
              [
                ["variance", "By Variance"],
                ["score", "By Score"],
                ["name", "By Name"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                variant={sortBy === key ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSortBy(key)}
                className="text-xs"
              >
                {label}
              </Button>
            ))}
            <Separator orientation="vertical" className="h-6 mx-2" />
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkApprove}
              className="text-xs"
            >
              <CheckCheck className="h-3 w-3 mr-1" />
              Approve All High-Confidence
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchAnalysis}
              className="text-xs"
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Column Headers */}
        <div className="flex items-center gap-4 px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          <div className="flex-1">Account</div>
          <div className="flex items-center gap-6 shrink-0">
            <div className="text-right w-20">Current</div>
            <div className="text-right w-20">Prior</div>
            <div className="text-right w-24">Variance</div>
            <div className="w-16 text-center">Score</div>
            <div className="w-20 text-center">Status</div>
            <div className="w-6" />
          </div>
        </div>

        <Separator className="mb-2" />

        {/* Line Items */}
        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {analysis.status === "generating"
                ? "Commentary is being generated..."
                : "No items match the current filter."}
            </div>
          ) : (
            filtered.map((item) => (
              <CommentaryCard
                key={item.id}
                item={item}
                onApprove={handleApprove}
                onEdit={handleEdit}
                onRegenerate={handleRegenerate}
                onFlag={handleFlag}
              />
            ))
          )}
        </div>

        {/* Bottom Stats */}
        <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground border-t pt-4">
          <div className="flex gap-4">
            <span>
              Approved:{" "}
              <Badge variant="secondary" className="ml-1">
                {approvedCount}/{totalMaterial}
              </Badge>
            </span>
            <span>
              Edited:{" "}
              <Badge variant="secondary" className="ml-1">
                {editedCount}/{totalMaterial}
              </Badge>
            </span>
            <span>
              Flagged:{" "}
              <Badge variant="secondary" className="ml-1">
                {flaggedCount}/{totalMaterial}
              </Badge>
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-1" />
            )}
            Export Commentary Pack
          </Button>
        </div>
      </main>
    </div>
  );
}
