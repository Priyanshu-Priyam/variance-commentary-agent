"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Check,
  Pencil,
  RefreshCw,
  Flag,
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  Loader2,
} from "lucide-react";

interface CommentaryCardProps {
  item: {
    id: string;
    accountCode: string;
    accountName: string;
    currentBalance: number;
    priorBalance: number;
    varianceAmount: number;
    variancePct: number;
    draftCommentary: string | null;
    finalCommentary: string | null;
    qualityScore: number | null;
    status: string;
  };
  onApprove: (id: string) => void;
  onEdit: (id: string, commentary: string) => void;
  onRegenerate: (id: string, additionalContext: string) => Promise<void>;
  onFlag: (id: string) => void;
}

function formatCurrency(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

function getScoreBadge(score: number | null) {
  if (score === null) return <Badge variant="secondary">--</Badge>;
  if (score >= 90)
    return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">{score}%</Badge>;
  if (score >= 70)
    return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">{score}%</Badge>;
  return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">{score}%</Badge>;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "approved":
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>;
    case "edited":
      return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Edited</Badge>;
    case "flagged":
      return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Flagged</Badge>;
    default:
      return <Badge variant="secondary">Pending</Badge>;
  }
}

export function CommentaryCard({
  item,
  onApprove,
  onEdit,
  onRegenerate,
  onFlag,
}: CommentaryCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(
    item.finalCommentary || item.draftCommentary || ""
  );
  const [showRegenInput, setShowRegenInput] = useState(false);
  const [regenContext, setRegenContext] = useState("");
  const [regenerating, setRegenerating] = useState(false);

  const commentary = item.finalCommentary || item.draftCommentary;
  const varianceSign = item.varianceAmount >= 0 ? "+" : "";

  return (
    <div className="border rounded-lg bg-card">
      <div
        className="flex items-center gap-4 px-4 py-3 cursor-pointer hover:bg-muted/50"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground shrink-0">
              {item.accountCode}
            </span>
            <span className="font-medium text-sm">
              {item.accountName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-6 text-sm shrink-0">
          <div className="text-right w-20">
            <div className="font-mono">
              {formatCurrency(item.currentBalance)}
            </div>
          </div>
          <div className="text-right w-20">
            <div className="font-mono">
              {formatCurrency(item.priorBalance)}
            </div>
          </div>
          <div
            className={`text-right w-24 font-mono font-medium ${
              item.varianceAmount >= 0 ? "text-green-700" : "text-red-700"
            }`}
          >
            {varianceSign}{formatCurrency(item.varianceAmount)}
            <div className="text-xs">
              {varianceSign}{item.variancePct.toFixed(1)}%
            </div>
          </div>
          <div className="w-16 text-center">
            {getScoreBadge(item.qualityScore)}
          </div>
          <div className="w-20 text-center">
            {getStatusBadge(item.status)}
          </div>
          <div className="w-6">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t">
          <div className="mt-3">
            {editing ? (
              <div className="space-y-2">
                <Textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={4}
                  className="text-sm"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      onEdit(item.id, editText);
                      setEditing(false);
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditText(commentary || "");
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-foreground/90 bg-muted/30 rounded-md p-3">
                {commentary || (
                  <span className="text-muted-foreground italic">
                    No commentary generated yet.
                  </span>
                )}
              </p>
            )}
          </div>

          {showRegenInput && (
            <div className="mt-3 space-y-2">
              <Textarea
                placeholder="Provide additional context for regeneration (e.g., 'This variance was due to the lease renewal, not revenue growth')"
                value={regenContext}
                onChange={(e) => setRegenContext(e.target.value)}
                rows={2}
                className="text-sm"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={regenerating}
                  onClick={async () => {
                    setRegenerating(true);
                    await onRegenerate(item.id, regenContext);
                    setRegenerating(false);
                    setShowRegenInput(false);
                    setRegenContext("");
                  }}
                >
                  {regenerating && (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  )}
                  Regenerate
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowRegenInput(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {!editing && !showRegenInput && (
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onApprove(item.id)}
                disabled={item.status === "approved"}
                className="text-green-700 border-green-300 hover:bg-green-50"
              >
                <Check className="h-3 w-3 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(true)}
              >
                <Pencil className="h-3 w-3 mr-1" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowRegenInput(true)}
              >
                <MessageSquarePlus className="h-3 w-3 mr-1" />
                Add Context
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  setRegenerating(true);
                  await onRegenerate(item.id, "");
                  setRegenerating(false);
                }}
                disabled={regenerating}
              >
                {regenerating ? (
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3 mr-1" />
                )}
                Regenerate
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onFlag(item.id)}
                className="text-red-700 border-red-300 hover:bg-red-50"
              >
                <Flag className="h-3 w-3 mr-1" />
                Flag
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
