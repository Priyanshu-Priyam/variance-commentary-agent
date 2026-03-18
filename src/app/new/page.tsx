"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { FileDropzone } from "@/components/file-dropzone";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";

export default function NewAnalysis() {
  const router = useRouter();
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [priorFile, setPriorFile] = useState<File | null>(null);
  const [thresholdAmount, setThresholdAmount] = useState("50000");
  const [thresholdPct, setThresholdPct] = useState("10");
  const [contextNotes, setContextNotes] = useState("");
  const [periodCurrent, setPeriodCurrent] = useState("March 2026");
  const [periodPrior, setPeriodPrior] = useState("February 2026");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = currentFile && priorFile && !uploading;

  async function handleSubmit() {
    if (!currentFile || !priorFile) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("currentFile", currentFile);
      formData.append("priorFile", priorFile);
      formData.append("thresholdAmount", thresholdAmount);
      formData.append("thresholdPct", thresholdPct);
      formData.append("contextNotes", contextNotes);
      formData.append("periodCurrent", periodCurrent);
      formData.append("periodPrior", periodPrior);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) {
        const data = await uploadRes.json();
        throw new Error(data.error || "Upload failed");
      }

      const { id } = await uploadRes.json();

      // Trigger commentary generation in background
      fetch(`/api/analyses/${id}/generate`, { method: "POST" }).catch(
        console.error
      );

      router.push(`/analysis/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setUploading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              New Analysis
            </h1>
            <p className="text-sm text-muted-foreground">
              Upload trial balances and configure your analysis
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Period Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reporting Periods</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Current Period</Label>
              <Input
                value={periodCurrent}
                onChange={(e) => setPeriodCurrent(e.target.value)}
                placeholder="e.g. March 2026"
              />
            </div>
            <div className="space-y-2">
              <Label>Comparison Period</Label>
              <Input
                value={periodPrior}
                onChange={(e) => setPeriodPrior(e.target.value)}
                placeholder="e.g. February 2026"
              />
            </div>
          </CardContent>
        </Card>

        {/* File Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload Trial Balances</CardTitle>
            <CardDescription>
              Upload CSV or Excel files containing your trial balance data. Aria
              will auto-detect account codes, names, and balances.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <FileDropzone
              label="Drop current period file here"
              file={currentFile}
              onFileSelect={setCurrentFile}
            />
            <FileDropzone
              label="Drop comparison period file here"
              file={priorFile}
              onFileSelect={setPriorFile}
            />
          </CardContent>
        </Card>

        {/* Materiality Thresholds */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Materiality Thresholds</CardTitle>
            <CardDescription>
              Items exceeding either threshold will be flagged as material and
              receive commentary.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Dollar Threshold ($)</Label>
              <Input
                type="number"
                value={thresholdAmount}
                onChange={(e) => setThresholdAmount(e.target.value)}
                placeholder="50000"
              />
            </div>
            <div className="space-y-2">
              <Label>Percentage Threshold (%)</Label>
              <Input
                type="number"
                value={thresholdPct}
                onChange={(e) => setThresholdPct(e.target.value)}
                placeholder="10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Context Notes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Context Notes{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </CardTitle>
            <CardDescription>
              Provide business context that helps Aria write more accurate
              commentary. The more context you provide, the better the output.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={contextNotes}
              onChange={(e) => setContextNotes(e.target.value)}
              placeholder={`• APAC distribution deal signed Sep 2025\n• Headcount freeze lifted in Oct — expect higher payroll\n• One-time legal settlement of $340K in Professional Fees`}
              rows={5}
              className="text-sm"
            />
          </CardContent>
        </Card>

        <Separator />

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            size="lg"
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Commentary
              </>
            )}
          </Button>
        </div>
      </main>
    </div>
  );
}
