"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Download, FileBarChart2, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
} from "@/features/workspace/WorkspacePrimitives";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export type PerformanceRow = {
  faculty_id: string;
  period_id: string;
  faculty_name: string;
  department: string;
  position?: string;
  response_count: number;
  overall_score: number;
  interpretation: string;
};
type ReportAvailability = "period_open" | "below_threshold" | "available";
type ReportAvailabilityMetadata = {
  periodState: "draft" | "open" | "frozen" | "closed" | null;
  availability: ReportAvailability;
};
type PerformanceReportResponse = {
  data: PerformanceRow[];
  availability: ReportAvailability;
  reportAvailability: ReportAvailabilityMetadata;
};

type Period = {
  id: string;
  semester: string;
  school_year: string;
  is_active?: boolean;
};

function formatPeriod(period: Period | undefined, fallback: string) {
  return period ? `${period.semester} · ${period.school_year}` : fallback;
}

function scoreTone(score: number) {
  if (score >= 3.25) return "text-success";
  if (score >= 2.5) return "text-info";
  if (score >= 1.75) return "text-warning";
  return "text-destructive";
}

export function PerformanceReports() {
  const searchParams = useSearchParams();
  const [periodId, setPeriod] = useState(
    () => searchParams.get("periodId") ?? ""
  );
  const [department, setDepartment] = useState(
    () => searchParams.get("department") ?? ""
  );
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const periods = useQuery({
    queryKey: ["admin", "periods"],
    queryFn: () => api<{ data: Period[] }>("/evaluation-periods"),
  });
  const departments = useQuery({
    queryKey: ["admin", "faculty", "departments"],
    queryFn: () => api<{ data: string[] }>("/faculty/departments"),
  });
  const filters = new URLSearchParams({
    ...(periodId ? { periodId } : {}),
    ...(department ? { department } : {}),
  }).toString();
  const report = useQuery({
    queryKey: ["reports", filters],
    queryFn: () =>
      api<PerformanceReportResponse>(`/reports/faculty-performance?${filters}`),
  });

  async function download(format: "csv" | "pdf") {
    setExporting(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch(
        `/api/reports/faculty-performance/export?${filters}&format=${format}`,
        {
          headers: {
            Authorization: `Bearer ${data.session?.access_token ?? ""}`,
          },
        }
      );
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.message ?? "Export failed");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `faculty-performance.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const rows = report.data?.data ?? [];
  const availability = report.data?.reportAvailability.availability;
  const responseTotal = rows.reduce(
    (total, row) => total + Number(row.response_count),
    0
  );
  const averageScore = rows.length
    ? rows.reduce((total, row) => total + Number(row.overall_score), 0) /
      rows.length
    : null;
  const selectedPeriod = periods.data?.data.find(
    period => period.id === periodId
  );

  return (
    <section className="space-y-7">
      <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-info">
            Faculty-level evidence
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-foreground sm:text-[32px]">
            Read each result in context.
          </h2>
          <p className="mt-3 max-w-xl text-[12px] leading-relaxed text-muted-foreground">
            Open a faculty report to compare dimensions, inspect criterion-level
            signal, and trace changes across evaluation periods.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={
              exporting ||
              report.isFetching ||
              Boolean(report.error) ||
              !report.data?.data.length
            }
            onClick={() => download("csv")}
          >
            <Download size={14} /> Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={
              exporting ||
              report.isFetching ||
              Boolean(report.error) ||
              !report.data?.data.length
            }
            onClick={() => download("pdf")}
          >
            <FileBarChart2 size={14} /> Export PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <ReportMetric
          label="Faculty-period results"
          value={report.isLoading ? "—" : String(rows.length)}
          note={
            periodId
              ? `Across ${formatPeriod(selectedPeriod, "the selected period")}`
              : "Across all released periods"
          }
          icon={Users}
        />
        <ReportMetric
          label="Responses represented"
          value={report.isLoading ? "—" : String(responseTotal)}
          note="Submitted evaluations included"
          icon={FileBarChart2}
        />
        <ReportMetric
          label="Average score"
          value={averageScore === null ? "—" : averageScore.toFixed(2)}
          note="Four-point institutional scale"
          icon={ArrowUpRight}
        />
      </div>

      <div className="flex flex-col gap-3 border border-border bg-card p-4 sm:flex-row sm:items-end sm:p-5">
        <label className="flex min-w-0 flex-1 flex-col gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
          Evaluation period
          <select
            value={periodId}
            onChange={event => setPeriod(event.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-[12px] font-semibold normal-case tracking-normal text-foreground"
          >
            <option value="">All periods</option>
            {periods.data?.data.map(period => (
              <option key={period.id} value={period.id}>
                {formatPeriod(period, period.id)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
          Department
          <select
            value={department}
            onChange={event => setDepartment(event.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-[12px] font-semibold normal-case tracking-normal text-foreground"
          >
            <option value="">All departments</option>
            {departments.data?.data.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[11px] leading-relaxed text-subtle sm:max-w-[250px]">
          Scores are aggregated by faculty and period. They are not a public
          ranking.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-destructive/40 bg-destructive-muted p-4 text-[12px] font-semibold text-destructive"
        >
          {error}
        </div>
      )}

      {report.isLoading ? (
        <LoadingPanel label="Loading faculty reports…" />
      ) : report.error ? (
        <ErrorPanel
          message={report.error.message}
          onRetry={() => void report.refetch()}
          retrying={report.isFetching}
        />
      ) : rows.length === 0 ? (
        <EmptyPanel
          label={
            availability === "period_open"
              ? "Reports are unavailable until the selected evaluation period is closed."
              : availability === "below_threshold"
                ? "Reports remain confidential until at least three responses are available for a faculty-period."
                : "No scored evaluations match these filters."
          }
        />
      ) : (
        <div className="overflow-hidden border border-border bg-card">
          <div className="flex flex-col justify-between gap-2 border-b border-border p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-[23px] text-foreground">
                Faculty report register
              </h2>
              <p className="mt-1 text-[11px] text-subtle">
                Select a faculty member to open the complete report.
              </p>
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
              {rows.length} result{rows.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="space-y-2 p-3 md:hidden">
            {rows.map(row => {
              const score = Number(row.overall_score);
              const detailUrl = `/admin/reports/${row.faculty_id}?periodId=${row.period_id}`;
              const period = periods.data?.data.find(
                candidate => candidate.id === row.period_id
              );

              return (
                <Link
                  key={`${row.faculty_id}-${row.period_id}`}
                  href={detailUrl}
                  className="group block rounded-lg border border-border/80 bg-background p-4 transition-colors hover:border-primary/50 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-extrabold text-foreground group-hover:text-primary">
                        {row.faculty_name}
                      </p>
                      <p className="mt-1 truncate text-[10px] font-semibold text-subtle">
                        {row.department}
                        {row.position ? ` · ${row.position}` : ""}
                      </p>
                    </div>
                    <ArrowUpRight
                      size={17}
                      className="shrink-0 text-subtle transition-colors group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/70 pt-3">
                    <div>
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                        Period
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                        {formatPeriod(period, row.period_id)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                        Responses
                      </p>
                      <p className="mt-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                        {row.response_count}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="text-[9px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                          Overall score
                        </span>
                        <span
                          className={`font-display text-[20px] ${scoreTone(score)}`}
                        >
                          {score.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 bg-muted" aria-hidden="true">
                        <div
                          className="h-full bg-primary"
                          style={{
                            width: `${Math.max(0, Math.min(100, (score / 4) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-right text-[10px] font-extrabold ${scoreTone(score)}`}
                    >
                      {row.interpretation}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-border bg-background text-[10px] font-extrabold uppercase tracking-[0.13em] text-subtle">
                  <th className="px-5 py-4">Faculty</th>
                  <th className="px-5 py-4">Period</th>
                  <th className="px-5 py-4">Responses</th>
                  <th className="px-5 py-4">Overall score</th>
                  <th className="px-5 py-4">Interpretation</th>
                  <th className="px-5 py-4">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const score = Number(row.overall_score);
                  const detailUrl = `/admin/reports/${row.faculty_id}?periodId=${row.period_id}`;
                  return (
                    <tr
                      key={`${row.faculty_id}-${row.period_id}`}
                      className="border-b border-border/70 last:border-0 hover:bg-muted/45"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={detailUrl}
                          className="group block rounded-md focus-visible:outline-none"
                        >
                          <span className="block text-[12px] font-extrabold text-foreground group-hover:text-primary">
                            {row.faculty_name}
                          </span>
                          <span className="mt-1 block text-[10px] font-semibold text-subtle">
                            {row.department}
                            {row.position ? ` · ${row.position}` : ""}
                          </span>
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        {formatPeriod(
                          periods.data?.data.find(
                            period => period.id === row.period_id
                          ),
                          row.period_id
                        )}
                      </td>
                      <td className="px-5 py-4 text-[12px] font-semibold tabular-nums text-muted-foreground">
                        {row.response_count}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex min-w-[150px] items-center gap-3">
                          <span
                            className={`font-display text-[19px] ${scoreTone(score)}`}
                          >
                            {score.toFixed(2)}
                          </span>
                          <div
                            className="h-2 flex-1 bg-muted"
                            aria-hidden="true"
                          >
                            <div
                              className="h-full bg-primary"
                              style={{
                                width: `${Math.max(0, Math.min(100, (score / 4) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td
                        className={`px-5 py-4 text-[11px] font-extrabold ${scoreTone(score)}`}
                      >
                        {row.interpretation}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={detailUrl}
                          aria-label={`Open report for ${row.faculty_name}`}
                          className="inline-flex rounded-md p-2 text-subtle hover:bg-secondary hover:text-primary focus-visible:outline-none"
                        >
                          <ArrowUpRight size={16} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function ReportMetric({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: typeof Users;
}) {
  return (
    <div className="border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-subtle">
          {label}
        </span>
        <Icon size={16} className="text-info" aria-hidden="true" />
      </div>
      <p className="mt-5 font-display text-[30px] leading-none text-foreground">
        {value}
      </p>
      <p className="mt-2 text-[10px] font-semibold text-subtle">{note}</p>
    </div>
  );
}
