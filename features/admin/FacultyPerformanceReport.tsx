"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  Download,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
} from "@/features/workspace/WorkspacePrimitives";
import { api } from "@/lib/api";
import { FeedbackComments } from "@/features/workspace/FeedbackComments";
import type { PerformanceRow } from "@/features/admin/PerformanceReports";

type Period = {
  id: string;
  semester: string;
  school_year: string;
  is_active?: boolean;
};

type CriterionScore = {
  id: string;
  description: string;
  category: string;
  score: number;
};

type CriterionChartDatum = CriterionScore & {
  shortDescription: string;
  chartLabel: string;
  color?: string;
};

type FacultySummary = {
  comments?: string[];
  overallScore: number | null;
  interpretation: string | null;
  criteria: CriterionScore[];
  responseDistribution?: Array<{ rating: number; count: number }>;
  criterionDistribution?: Array<{
    criterionId: string;
    rating: number;
    count: number;
  }>;
  criterionHistory?: Array<{
    criterionId: string;
    description: string;
    periodId: string;
    score: number;
  }>;
};

type FacultyPerformanceReportProps = {
  facultyId: string;
  onNavigate: (href: string) => void;
};

type DimensionView = "overview" | "compare" | "trends" | "responses";
type CriterionView = "ranked" | "categories" | "distribution" | "history";

const dimensionViewOptions: Array<{ id: DimensionView; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "compare", label: "Compare" },
  { id: "trends", label: "Trends" },
  { id: "responses", label: "Responses" },
];

const dimensionViewDescriptions: Record<DimensionView, string> = {
  overview:
    "See how the three evaluation dimensions balance against the four-point scale.",
  compare:
    "Compare dimension averages directly to spot the strongest and weakest areas.",
  trends:
    "Track overall score and response volume across completed evaluation periods.",
  responses:
    "See how submitted ratings are distributed across the four-point scale.",
};

const criterionViewOptions: Array<{ id: CriterionView; label: string }> = [
  { id: "ranked", label: "Ranked" },
  { id: "categories", label: "Categories" },
  { id: "distribution", label: "Distribution" },
  { id: "history", label: "History" },
];

const criterionViewDescriptions: Record<CriterionView, string> = {
  ranked:
    "Ranked averages surface where the clearest strengths and attention areas sit.",
  categories:
    "Group criterion averages by evaluation dimension to compare related signals.",
  distribution:
    "See the aggregate spread of submitted ratings for every criterion.",
  history: "Follow one criterion across completed evaluation periods.",
};

const categoryChartColors = ["var(--primary)", "var(--info)", "var(--success)"];

const chartTooltipStyle = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "8px",
  color: "var(--popover-foreground)",
  fontSize: "11px",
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

function scoreBand(score: number) {
  if (score >= 3.25) return "Strongly Agree";
  if (score >= 2.5) return "Agree";
  if (score >= 1.75) return "Disagree";
  return "Strongly Disagree";
}

function periodOrder(period: Period | undefined) {
  if (!period) return 0;
  const year = Number(period.school_year.slice(0, 4)) || 0;
  const semester = period.semester.toLowerCase();
  const term =
    semester.includes("2") || semester.includes("second")
      ? 2
      : semester.includes("summer")
        ? 3
        : 1;
  return year * 10 + term;
}

function shortLabel(description: string) {
  return description.length > 34
    ? `${description.slice(0, 31).trimEnd()}…`
    : description;
}

function criterionChartLabel(description: string) {
  return description.length > 25
    ? `${description.slice(0, 22).trimEnd()}…`
    : description;
}

function dimensionChartLabel(category: string) {
  const normalized = category.toLowerCase();
  if (normalized.includes("academic")) return "Academic";
  if (normalized.includes("learning")) return "Learning";
  if (normalized.includes("attitude")) return "Attitude";
  return shortLabel(category);
}

export function FacultyPerformanceReport({
  facultyId,
  onNavigate,
}: FacultyPerformanceReportProps) {
  const searchParams = useSearchParams();
  const requestedPeriodId = searchParams.get("periodId") ?? "";
  const [periodId, setPeriodId] = useState(requestedPeriodId);
  const [dimensionView, setDimensionView] = useState<DimensionView>("compare");
  const [criterionView, setCriterionView] = useState<CriterionView>("ranked");
  const [historyCriterionId, setHistoryCriterionId] = useState("");
  const periods = useQuery({
    queryKey: ["admin", "periods"],
    queryFn: () => api<{ data: Period[] }>("/evaluation-periods"),
  });
  const report = useQuery({
    queryKey: ["reports", "faculty", facultyId],
    queryFn: () =>
      api<{ data: PerformanceRow[] }>("/reports/faculty-performance"),
  });
  const allRows = report.data?.data ?? [];
  const facultyRows = allRows.filter(row => row.faculty_id === facultyId);
  const activePeriod = periods.data?.data.find(period => period.is_active);
  const defaultPeriodId =
    requestedPeriodId ||
    periodId ||
    facultyRows[0]?.period_id ||
    activePeriod?.id ||
    "";
  const selectedPeriodId = periodId || defaultPeriodId;
  const summary = useQuery({
    queryKey: ["reports", "faculty", facultyId, "summary", selectedPeriodId],
    queryFn: () =>
      api<{ data: FacultySummary }>(
        `/evaluations/faculty/${facultyId}/summary?periodId=${selectedPeriodId}`
      ),
    enabled: Boolean(selectedPeriodId),
  });

  const selectedRow = facultyRows.find(
    row => row.period_id === selectedPeriodId
  );
  const selectedPeriod = periods.data?.data.find(
    period => period.id === selectedPeriodId
  );
  const facultyName = selectedRow?.faculty_name ?? "Faculty report";
  const summaryCriteria = summary.data?.data.criteria;
  const criteria = useMemo(() => summaryCriteria ?? [], [summaryCriteria]);
  const score = selectedRow ? Number(selectedRow.overall_score) : null;

  const categoryData = useMemo(() => {
    const categories = new Map<string, number[]>();
    criteria.forEach(criterion => {
      const scores = categories.get(criterion.category) ?? [];
      scores.push(Number(criterion.score));
      categories.set(criterion.category, scores);
    });
    return Array.from(categories.entries()).map(([category, scores]) => ({
      category,
      chartLabel: dimensionChartLabel(category),
      score: Number(
        (
          scores.reduce((total, value) => total + value, 0) / scores.length
        ).toFixed(2)
      ),
    }));
  }, [criteria]);

  const criterionData = useMemo<CriterionChartDatum[]>(
    () =>
      criteria
        .map(criterion => ({
          ...criterion,
          score: Number(criterion.score),
          shortDescription: shortLabel(criterion.description),
          chartLabel: criterionChartLabel(criterion.description),
        }))
        .sort((left, right) => left.score - right.score),
    [criteria]
  );

  const categoryCriterionData = useMemo(() => {
    const categories = Array.from(
      new Set(criterionData.map(criterion => criterion.category))
    ).sort((left, right) => left.localeCompare(right));
    const colorByCategory = new Map(
      categories.map((category, index) => [
        category,
        categoryChartColors[index % categoryChartColors.length],
      ])
    );

    return [...criterionData]
      .sort(
        (left, right) =>
          left.category.localeCompare(right.category) ||
          right.score - left.score
      )
      .map(criterion => ({
        ...criterion,
        color: colorByCategory.get(criterion.category) ?? "var(--primary)",
      }));
  }, [criterionData]);

  const criterionDistributionData = useMemo(() => {
    const countsByCriterion = new Map<string, Map<number, number>>();
    (summary.data?.data.criterionDistribution ?? []).forEach(item => {
      const counts = countsByCriterion.get(item.criterionId) ?? new Map();
      counts.set(Number(item.rating), Number(item.count));
      countsByCriterion.set(item.criterionId, counts);
    });

    return criterionData.map(criterion => {
      const counts = countsByCriterion.get(criterion.id) ?? new Map();
      const total = Array.from(counts.values()).reduce(
        (sum, count) => sum + count,
        0
      );
      const percentageFor = (rating: number) => {
        const count = counts.get(rating) ?? 0;
        return total ? Number(((count / total) * 100).toFixed(1)) : 0;
      };

      return {
        ...criterion,
        rating1: percentageFor(1),
        rating2: percentageFor(2),
        rating3: percentageFor(3),
        rating4: percentageFor(4),
      };
    });
  }, [criterionData, summary.data?.data.criterionDistribution]);

  const historyCriterionOptions = useMemo(() => {
    const historyByCriterion = new Map<
      string,
      { description: string; periods: Set<string> }
    >();
    (summary.data?.data.criterionHistory ?? []).forEach(point => {
      const criterion = historyByCriterion.get(point.criterionId) ?? {
        description: point.description,
        periods: new Set<string>(),
      };
      criterion.periods.add(point.periodId);
      historyByCriterion.set(point.criterionId, criterion);
    });

    return Array.from(historyByCriterion.entries())
      .filter(([, criterion]) => criterion.periods.size >= 2)
      .map(([id, criterion]) => ({ id, description: criterion.description }))
      .sort((left, right) => left.description.localeCompare(right.description));
  }, [summary.data?.data.criterionHistory]);

  const activeHistoryCriterionId = historyCriterionOptions.some(
    criterion => criterion.id === historyCriterionId
  )
    ? historyCriterionId
    : (historyCriterionOptions[0]?.id ?? "");

  const criterionHistoryData = useMemo(
    () =>
      (summary.data?.data.criterionHistory ?? [])
        .filter(point => point.criterionId === activeHistoryCriterionId)
        .map(point => {
          const period = periods.data?.data.find(
            candidate => candidate.id === point.periodId
          );
          return {
            ...point,
            period: formatPeriod(period, point.periodId),
            order: periodOrder(period),
          };
        })
        .sort((left, right) => left.order - right.order),
    [
      activeHistoryCriterionId,
      periods.data?.data,
      summary.data?.data.criterionHistory,
    ]
  );

  const trendData = useMemo(
    () =>
      facultyRows
        .map(row => {
          const period = periods.data?.data.find(
            candidate => candidate.id === row.period_id
          );
          return {
            period: formatPeriod(period, row.period_id),
            score: Number(row.overall_score),
            responses: Number(row.response_count),
            order: periodOrder(period),
          };
        })
        .sort((left, right) => left.order - right.order),
    [facultyRows, periods.data?.data]
  );

  const distributionData = useMemo(() => {
    const counts = new Map(
      (summary.data?.data.responseDistribution ?? []).map(item => [
        Number(item.rating),
        Number(item.count),
      ])
    );
    const total = Array.from(counts.values()).reduce(
      (sum, count) => sum + count,
      0
    );

    return [1, 2, 3, 4].map(rating => {
      const count = counts.get(rating) ?? 0;
      return {
        rating,
        count,
        percentage: total ? Math.round((count / total) * 100) : 0,
      };
    });
  }, [summary.data?.data.responseDistribution]);

  const hasTrendData = trendData.length >= 2;
  const hasResponseData = distributionData.some(item => item.count > 0);
  const hasCriterionDistributionData = criterionDistributionData.some(
    criterion =>
      criterion.rating1 +
        criterion.rating2 +
        criterion.rating3 +
        criterion.rating4 >
      0
  );
  const hasCriterionHistoryData = historyCriterionOptions.length > 0;
  const availableDimensionViews = useMemo(
    () =>
      dimensionViewOptions.filter(view => {
        if (view.id === "trends") return hasTrendData;
        if (view.id === "responses") return hasResponseData;
        return true;
      }),
    [hasResponseData, hasTrendData]
  );

  useEffect(() => {
    if (!availableDimensionViews.some(view => view.id === dimensionView)) {
      setDimensionView("compare");
    }
  }, [availableDimensionViews, dimensionView]);

  const availableCriterionViews = useMemo(
    () =>
      criterionViewOptions.filter(view => {
        if (view.id === "distribution") return hasCriterionDistributionData;
        if (view.id === "history") return hasCriterionHistoryData;
        return true;
      }),
    [hasCriterionDistributionData, hasCriterionHistoryData]
  );

  useEffect(() => {
    if (!availableCriterionViews.some(view => view.id === criterionView)) {
      setCriterionView("ranked");
    }
  }, [availableCriterionViews, criterionView]);

  useEffect(() => {
    if (activeHistoryCriterionId !== historyCriterionId) {
      setHistoryCriterionId(activeHistoryCriterionId);
    }
  }, [activeHistoryCriterionId, historyCriterionId]);

  const highestCriterion = criterionData.at(-1);
  const lowestCriterion = criterionData[0];
  const isLoading = report.isLoading || periods.isLoading || summary.isLoading;
  const error = report.error || periods.error || summary.error;

  if (isLoading) return <LoadingPanel label="Loading faculty report…" />;
  if (error) {
    return (
      <ErrorPanel
        message={error.message}
        onRetry={() => {
          void report.refetch();
          void periods.refetch();
          if (selectedPeriodId) void summary.refetch();
        }}
        retrying={report.isFetching || periods.isFetching || summary.isFetching}
      />
    );
  }
  if (!selectedRow) {
    return (
      <section className="space-y-4">
        <EmptyPanel label="No released results are available for this faculty member in the selected period. Results require a closed period and at least three responses." />
        <Button variant="outline" onClick={() => onNavigate("/admin/reports")}>
          Back to report register
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-7">
      <div className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button
            type="button"
            onClick={() => onNavigate("/admin/reports")}
            className="mb-4 inline-flex items-center gap-2 rounded-md text-[11px] font-extrabold text-info hover:text-primary focus-visible:outline-none"
          >
            <ArrowLeft size={14} /> Back to report register
          </button>
          <h2 className="font-display text-[32px] leading-tight text-foreground sm:text-[40px]">
            {facultyName}
          </h2>
          <p className="mt-2 text-[12px] font-semibold text-muted-foreground">
            {selectedRow.department}
            {selectedRow.position ? ` · ${selectedRow.position}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-col gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
            Report period
            <select
              value={selectedPeriodId}
              onChange={event => setPeriodId(event.target.value)}
              className="h-10 min-w-[210px] rounded-md border border-input bg-background px-3 text-[12px] font-semibold normal-case tracking-normal text-foreground"
            >
              {facultyRows.map(row => {
                const period = periods.data?.data.find(
                  candidate => candidate.id === row.period_id
                );
                return (
                  <option key={row.period_id} value={row.period_id}>
                    {formatPeriod(period, row.period_id)}
                  </option>
                );
              })}
            </select>
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            title="Print or save this report as PDF"
          >
            <Download size={14} /> Print / save PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="border border-border bg-brand p-6 text-brand-foreground sm:p-8">
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-brand-foreground/65">
                Overall evaluation score
              </p>
              <p className="mt-5 font-display text-[64px] leading-none tracking-[-0.04em]">
                {score?.toFixed(2) ?? "—"}
                <span className="ml-2 text-[18px] tracking-normal text-brand-foreground/60">
                  / 4.00
                </span>
              </p>
              <p className="mt-4 text-[12px] font-bold text-brand-foreground/80">
                {selectedPeriod
                  ? formatPeriod(selectedPeriod, selectedPeriodId)
                  : "Selected evaluation period"}
              </p>
            </div>
            <div className="border border-brand-foreground/20 bg-brand-foreground/10 px-4 py-3 sm:min-w-[170px]">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-brand-foreground/60">
                Interpretation
              </p>
              <p className="mt-2 text-[16px] font-extrabold text-accent">
                {selectedRow.interpretation}
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-brand-foreground/15 pt-5 text-[11px] leading-relaxed text-brand-foreground/70">
            This report summarizes confidential student feedback at the faculty
            level. Scores are contextual evidence for institutional review, not
            a public ranking.
          </div>
        </section>

        <section className="border border-border bg-card p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[23px] text-foreground">
                Response coverage
              </h3>
              <p className="mt-1 text-[11px] text-subtle">
                Evaluations included in this period
              </p>
            </div>
            <ClipboardList size={19} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-8 font-display text-[54px] leading-none text-foreground">
            {selectedRow.response_count}
          </p>
          <p className="mt-3 text-[12px] font-semibold text-muted-foreground">
            completed student response
            {Number(selectedRow.response_count) === 1 ? "" : "s"}
          </p>
          <div className="mt-7 flex items-start gap-3 border-t border-border pt-5">
            <ShieldCheck
              size={17}
              className="mt-0.5 shrink-0 text-success"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-relaxed text-subtle">
              Results are shown only in aggregate to protect respondent
              confidentiality.
            </p>
          </div>
        </section>
      </div>

      {criteria.length === 0 ? (
        <EmptyPanel label="Criterion-level detail is not available for this period." />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-[1fr_1.25fr]">
            <ChartSection
              title="Dimension profile"
              description={dimensionViewDescriptions[dimensionView]}
              icon={Target}
              actions={
                <div
                  role="group"
                  aria-label="Dimension profile chart view"
                  className="inline-flex flex-wrap rounded-md border border-border bg-muted/40 p-1"
                >
                  {availableDimensionViews.map(view => (
                    <button
                      key={view.id}
                      type="button"
                      aria-pressed={dimensionView === view.id}
                      onClick={() => setDimensionView(view.id)}
                      className={`rounded px-2.5 py-1.5 text-[10px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        dimensionView === view.id
                          ? "bg-card text-foreground shadow-sm"
                          : "text-subtle hover:text-foreground"
                      }`}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              }
            >
              <div
                id="dimension-profile-chart"
                role="img"
                className="h-[280px] w-full"
                aria-label={`${
                  dimensionView === "overview"
                    ? "Radar chart"
                    : dimensionView === "compare"
                      ? "Bar chart"
                      : dimensionView === "trends"
                        ? "Line chart"
                        : "Distribution chart"
                } of faculty evaluation data`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  {dimensionView === "overview" ? (
                    <RadarChart data={categoryData} outerRadius="72%">
                      <PolarGrid stroke="var(--border)" />
                      <PolarAngleAxis
                        dataKey="category"
                        tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                      />
                      <PolarRadiusAxis
                        domain={[1, 4]}
                        tick={false}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Radar
                        name="Score"
                        dataKey="score"
                        stroke="var(--primary)"
                        fill="var(--primary)"
                        fillOpacity={0.22}
                        strokeWidth={2}
                      />
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </RadarChart>
                  ) : dimensionView === "compare" ? (
                    <BarChart
                      data={categoryData}
                      layout="vertical"
                      margin={{ top: 8, right: 18, bottom: 8, left: -6 }}
                    >
                      <CartesianGrid
                        horizontal={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        type="number"
                        domain={[1, 4]}
                        ticks={[1, 2, 3, 4]}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="chartLabel"
                        width={78}
                        tickMargin={4}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        x={2.5}
                        stroke="var(--accent)"
                        strokeDasharray="4 4"
                      />
                      <Bar
                        dataKey="score"
                        name="Dimension score"
                        radius={[0, 3, 3, 0]}
                      >
                        {categoryData.map(category => (
                          <Cell key={category.category} fill="var(--primary)" />
                        ))}
                      </Bar>
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </BarChart>
                  ) : dimensionView === "trends" ? (
                    <LineChart
                      data={trendData}
                      margin={{ top: 8, right: 12, bottom: 8, left: -18 }}
                    >
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="score"
                        domain={[1, 4]}
                        ticks={[1, 2, 3, 4]}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis yAxisId="responses" orientation="right" hide />
                      <ReferenceLine
                        y={2.5}
                        yAxisId="score"
                        stroke="var(--accent)"
                        strokeDasharray="4 4"
                      />
                      <Line
                        yAxisId="score"
                        type="monotone"
                        dataKey="score"
                        name="Overall score"
                        stroke="var(--primary)"
                        strokeWidth={3}
                        dot={{
                          fill: "var(--primary)",
                          r: 4,
                          strokeWidth: 2,
                          stroke: "var(--card)",
                        }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        yAxisId="responses"
                        type="monotone"
                        dataKey="responses"
                        name="Responses"
                        stroke="var(--success)"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </LineChart>
                  ) : (
                    <BarChart
                      data={distributionData}
                      margin={{ top: 8, right: 12, bottom: 8, left: -12 }}
                    >
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="rating"
                        ticks={[1, 2, 3, 4]}
                        tick={{ fill: "var(--subtle)", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Bar
                        dataKey="count"
                        name="Submitted ratings"
                        fill="var(--primary)"
                        radius={[3, 3, 0, 0]}
                      >
                        {distributionData.map(item => (
                          <Cell key={item.rating} fill="var(--primary)" />
                        ))}
                      </Bar>
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
              {dimensionView === "trends" && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-3 text-[10px] font-bold text-subtle">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-primary" /> Overall
                    score
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-success" />{" "}
                    Responses
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-accent" /> Agree
                    threshold
                  </span>
                </div>
              )}
              {dimensionView === "responses" && (
                <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-4">
                  {distributionData.map(item => (
                    <div
                      key={item.rating}
                      className="text-[10px] font-semibold text-subtle"
                    >
                      <p className="font-extrabold text-foreground">
                        Rating {item.rating}
                      </p>
                      <p className="mt-1 tabular-nums">
                        {item.count} ratings · {item.percentage}%
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid gap-2 border-t border-border pt-3 text-[10px] font-semibold text-subtle sm:grid-cols-4">
                {[
                  [1, "Strongly Disagree"],
                  [2, "Disagree"],
                  [3, "Agree"],
                  [4, "Strongly Agree"],
                ].map(([score, label]) => (
                  <span key={score} className="leading-tight">
                    <span className="mr-1 font-extrabold tabular-nums text-foreground">
                      {score}
                    </span>
                    {label}
                  </span>
                ))}
              </div>
              <div className="mt-4 grid gap-2 border-t border-border pt-4 sm:grid-cols-3">
                {categoryData.map(category => (
                  <div key={category.category}>
                    <p className="text-[10px] font-bold text-subtle">
                      {category.category}
                    </p>
                    <p
                      className={`mt-1 font-display text-[20px] ${scoreTone(category.score)}`}
                    >
                      {category.score.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            </ChartSection>

            <ChartSection
              title="Criterion signal"
              description={criterionViewDescriptions[criterionView]}
              icon={BarChart3}
              actions={
                <div
                  role="group"
                  aria-label="Criterion signal chart view"
                  className="inline-flex flex-wrap rounded-md border border-border bg-muted/40 p-1"
                >
                  {availableCriterionViews.map(view => (
                    <button
                      key={view.id}
                      type="button"
                      aria-pressed={criterionView === view.id}
                      onClick={() => setCriterionView(view.id)}
                      className={`rounded px-2.5 py-1.5 text-[10px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        criterionView === view.id
                          ? "bg-card text-foreground shadow-sm"
                          : "text-subtle hover:text-foreground"
                      }`}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              }
            >
              {criterionView === "history" && (
                <label className="mb-4 flex max-w-sm flex-col gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
                  Criterion
                  <select
                    value={activeHistoryCriterionId}
                    onChange={event =>
                      setHistoryCriterionId(event.target.value)
                    }
                    className="h-10 rounded-md border border-input bg-background px-3 text-[12px] font-semibold normal-case tracking-normal text-foreground"
                  >
                    {historyCriterionOptions.map(criterion => (
                      <option key={criterion.id} value={criterion.id}>
                        {criterion.description}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div
                className="h-[345px] w-full"
                role="img"
                aria-label={`${criterionView} chart of criterion evaluation data`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  {criterionView === "ranked" ||
                  criterionView === "categories" ? (
                    <BarChart
                      data={
                        criterionView === "ranked"
                          ? criterionData
                          : categoryCriterionData
                      }
                      layout="vertical"
                      margin={{ top: 4, right: 18, bottom: 4, left: -6 }}
                    >
                      <CartesianGrid
                        horizontal={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        type="number"
                        domain={[1, 4]}
                        ticks={[1, 2, 3, 4]}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="chartLabel"
                        width={108}
                        tickMargin={4}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        x={2.5}
                        stroke="var(--accent)"
                        strokeDasharray="4 4"
                      />
                      <Bar dataKey="score" radius={[0, 3, 3, 0]}>
                        {(criterionView === "ranked"
                          ? criterionData
                          : categoryCriterionData
                        ).map(criterion => (
                          <Cell
                            key={criterion.id}
                            fill={
                              criterionView === "ranked"
                                ? criterion.score >= 3.25
                                  ? "var(--success)"
                                  : criterion.score >= 2.5
                                    ? "var(--primary)"
                                    : "var(--warning)"
                                : (criterion.color ?? "var(--primary)")
                            }
                          />
                        ))}
                      </Bar>
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </BarChart>
                  ) : criterionView === "distribution" ? (
                    <BarChart
                      data={criterionDistributionData}
                      layout="vertical"
                      margin={{ top: 4, right: 18, bottom: 4, left: -6 }}
                    >
                      <CartesianGrid
                        horizontal={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={value => `${value}%`}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="chartLabel"
                        width={108}
                        tickMargin={4}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Bar
                        dataKey="rating1"
                        stackId="ratings"
                        name="1 · Strongly Disagree"
                        fill="var(--destructive)"
                      />
                      <Bar
                        dataKey="rating2"
                        stackId="ratings"
                        name="2 · Disagree"
                        fill="var(--warning)"
                      />
                      <Bar
                        dataKey="rating3"
                        stackId="ratings"
                        name="3 · Agree"
                        fill="var(--info)"
                      />
                      <Bar
                        dataKey="rating4"
                        stackId="ratings"
                        name="4 · Strongly Agree"
                        fill="var(--success)"
                      />
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </BarChart>
                  ) : (
                    <LineChart
                      data={criterionHistoryData}
                      margin={{ top: 8, right: 12, bottom: 8, left: -18 }}
                    >
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[1, 4]}
                        ticks={[1, 2, 3, 4]}
                        tick={{ fill: "var(--subtle)", fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={2.5}
                        stroke="var(--accent)"
                        strokeDasharray="4 4"
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        name="Criterion average"
                        stroke="var(--primary)"
                        strokeWidth={3}
                        dot={{
                          fill: "var(--primary)",
                          r: 4,
                          strokeWidth: 2,
                          stroke: "var(--card)",
                        }}
                        activeDot={{ r: 6 }}
                      />
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
              {criterionView === "categories" && (
                <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-[10px] font-bold text-subtle">
                  {Array.from(
                    new Map(
                      categoryCriterionData.map(criterion => [
                        criterion.category,
                        criterion.color,
                      ])
                    ).entries()
                  ).map(([category, color]) => (
                    <span
                      key={category}
                      className="inline-flex items-center gap-2"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      {category}
                    </span>
                  ))}
                </div>
              )}
              {criterionView === "distribution" && (
                <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-[10px] font-bold text-subtle">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-destructive" /> 1 ·
                    Strongly Disagree
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-warning" /> 2 ·
                    Disagree
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-info" /> 3 · Agree
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-success" /> 4 ·
                    Strongly Agree
                  </span>
                </div>
              )}
              {criterionView !== "distribution" && (
                <p className="border-t border-border pt-4 text-[10px] leading-relaxed text-subtle">
                  The gold reference line marks the lower edge of the “Agree”
                  interpretation band at 2.50.
                </p>
              )}
            </ChartSection>
          </div>

          <section className="border border-border bg-card">
            <div className="border-b border-border p-5 sm:p-6">
              <h3 className="font-display text-[23px] text-foreground">
                Criterion detail
              </h3>
              <p className="mt-1 text-[11px] text-subtle">
                Every criterion average included in the selected period.
              </p>
            </div>
            <div className="grid gap-0 lg:grid-cols-2">
              {criterionData.map(criterion => (
                <div
                  key={criterion.id}
                  className="flex items-center justify-between gap-5 border-b border-border/70 px-5 py-4 last:border-0 lg:even:border-l sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold leading-relaxed text-foreground">
                      {criterion.description}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold text-subtle">
                      {criterion.category}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-display text-[19px] ${scoreTone(criterion.score)}`}
                    >
                      {criterion.score.toFixed(2)}
                    </p>
                    <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                      {scoreBand(criterion.score)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <InsightBlock
              label="Highest-scoring criterion"
              criterion={highestCriterion}
              tone="success"
            />
            <InsightBlock
              label="Lowest-scoring criterion"
              criterion={lowestCriterion}
              tone="warning"
            />
          </section>
          <FeedbackComments comments={summary.data?.data.comments ?? []} />
        </>
      )}
    </section>
  );
}

function ChartSection({
  title,
  description,
  icon: Icon,
  actions,
  children,
}: {
  title: string;
  description: string;
  icon: typeof BarChart3;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-display text-[23px] text-foreground">{title}</h3>
          <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-subtle">
            {description}
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-3">
          {actions}
          <Icon size={18} className="mt-1 text-info" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function InsightBlock({
  label,
  criterion,
  tone,
}: {
  label: string;
  criterion: (CriterionScore & { shortDescription: string }) | undefined;
  tone: "success" | "warning";
}) {
  return (
    <div className="border border-border bg-card p-5 sm:p-6">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-subtle">
        {label}
      </p>
      {criterion ? (
        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[12px] font-extrabold leading-relaxed text-foreground">
              {criterion.description}
            </p>
            <p className="mt-2 text-[10px] font-semibold text-subtle">
              {criterion.category}
            </p>
          </div>
          <p
            className={`font-display text-[25px] ${tone === "success" ? "text-success" : "text-warning"}`}
          >
            {criterion.score.toFixed(2)}
          </p>
        </div>
      ) : (
        <p className="mt-4 text-[12px] font-semibold text-subtle">
          No criterion signal is available.
        </p>
      )}
    </div>
  );
}
