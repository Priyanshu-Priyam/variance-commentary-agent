"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Plus,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

interface AnalysisSummary {
  id: string;
  name: string;
  periodCurrent: string;
  periodPrior: string;
  status: string;
  createdAt: string;
  totalItems: number;
  materialItems: number;
  approvedItems: number;
  generatedItems: number;
}

function getStatusConfig(status: string) {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        className: "bg-green-100 text-green-800",
        icon: CheckCircle2,
      };
    case "in_review":
      return {
        label: "In Review",
        className: "bg-blue-100 text-blue-800",
        icon: FileSpreadsheet,
      };
    case "generating":
      return {
        label: "Generating...",
        className: "bg-amber-100 text-amber-800",
        icon: Clock,
      };
    default:
      return {
        label: "Draft",
        className: "bg-gray-100 text-gray-800",
        icon: AlertCircle,
      };
  }
}

export default function Dashboard() {
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analyses")
      .then((res) => res.json())
      .then((data) => {
        setAnalyses(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Aria
              <span className="text-muted-foreground font-normal ml-2 text-sm">
                Variance Commentary Agent
              </span>
            </h1>
          </div>
          <Link href="/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Analysis
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-muted-foreground">Loading...</div>
          </div>
        ) : analyses.length === 0 ? (
          <Card className="max-w-lg mx-auto mt-16">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <FileSpreadsheet className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Welcome to Aria</CardTitle>
              <CardDescription className="text-base">
                Upload your current and prior period trial balances to get
                started. Aria will generate draft variance commentary for every
                material line item in about 90 seconds.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center pb-8">
              <Link href="/new">
                <Button size="lg">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Analysis
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <h2 className="text-lg font-medium">Analysis History</h2>
            {analyses.map((analysis) => {
              const statusConfig = getStatusConfig(analysis.status);
              const StatusIcon = statusConfig.icon;
              const approvalPct =
                analysis.materialItems > 0
                  ? Math.round(
                      ((analysis.approvedItems ?? 0) /
                        analysis.materialItems) *
                        100
                    )
                  : 0;

              return (
                <Link
                  key={analysis.id}
                  href={`/analysis/${analysis.id}`}
                >
                  <Card className="hover:shadow-md transition-shadow cursor-pointer mb-3">
                    <CardContent className="flex items-center gap-6 py-4">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                        <StatusIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium">{analysis.name}</span>
                          <Badge
                            className={statusConfig.className}
                            variant="secondary"
                          >
                            {statusConfig.label}
                          </Badge>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {analysis.totalItems} accounts &middot;{" "}
                          {analysis.materialItems} material variances &middot;
                          Created{" "}
                          {new Date(analysis.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="w-48 shrink-0">
                        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                          <span>Approval Progress</span>
                          <span>{approvalPct}%</span>
                        </div>
                        <Progress value={approvalPct} className="h-2" />
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
