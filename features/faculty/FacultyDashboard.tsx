import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BookOpen, ClipboardCheck, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { StatCard } from "@/features/app-shell/WorkspaceShell";
import {
  EmptyPanel,
  LoadingPanel,
  RecordTable,
} from "@/features/workspace/WorkspacePrimitives";
import { api } from "@/lib/api";
import {
  itemVariants,
  staggerVariants,
} from "@/components/motion/MotionPrimitives";

type FacultyOverview = {
  criteria?: Array<{
    id: string;
    description: string;
    category: string;
    score: number;
  }>;
  activePeriod: { id: string; school_year: string; semester: string } | null;
  responseCount: number;
  assignedResponseCount: number;
  overallScore: number | null;
  interpretation: string | null;
  categoryScores: Array<{ name: string; score: number }>;
  history: Array<{
    period_id: string;
    response_count: number | string;
    overall_score: number | string;
    interpretation: string;
    period: { school_year: string; semester: string } | null;
  }>;
};

export function FacultyDashboard({
  initialTab = "summary",
}: {
  initialTab?: "summary" | "history";
}) {
  const [tab, setTab] = useState<"summary" | "history">(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const overview = useQuery({
    queryKey: ["dashboard", "faculty-overview"],
    queryFn: () =>
      api<{ data: FacultyOverview }>("/dashboard/faculty-overview"),
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
  });

  if (overview.isLoading)
    return (
      <LoadingPanel label="Loading your evaluation results from Supabase…" />
    );
  if (overview.error || !overview.data)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {overview.error?.message ??
          "Faculty dashboard data could not be loaded."}
      </div>
    );

  const data = overview.data.data;
  const periodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";
  const score = data.overallScore;

  return (
    <>
      <motion.div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        variants={staggerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants}>
          <StatCard
            label="Overall performance"
            value={score?.toFixed(2) ?? "—"}
            note={data.interpretation ?? "No scored evaluations yet"}
            icon={Star}
            tone="bg-warning-muted"
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            label="Live responses"
            value={`${data.responseCount} / ${data.assignedResponseCount}`}
            note={`Submitted / assigned · ${periodLabel}`}
            icon={ClipboardCheck}
            tone="bg-info-muted"
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            label="Categories scored"
            value={String(data.categoryScores.length)}
            note={
              data.categoryScores.length
                ? "Current-period category averages"
                : "No category averages yet"
            }
            icon={BookOpen}
            tone="bg-destructive-muted"
          />
        </motion.div>
      </motion.div>
      <div className="mt-6 flex w-fit gap-1 bg-muted p-1">
        <button
          onClick={() => setTab("summary")}
          aria-pressed={tab === "summary"}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "summary" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          Score summary
        </button>
        <button
          onClick={() => setTab("history")}
          aria-pressed={tab === "history"}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "history" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          History
        </button>
      </div>
      {tab === "summary" ? (
        <section className="mt-4 rounded-xl border border-border bg-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className="font-display text-[27px] text-foreground">
                Current-period category averages
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-subtle">
                {periodLabel}. Scores update as students submit their
                evaluations.
              </p>
            </div>
            <div className="bg-info-muted px-4 py-3 text-center">
              <p className="font-display text-[30px] leading-none text-info">
                {score?.toFixed(2) ?? "—"}
              </p>
              <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-success">
                {data.interpretation ?? "Awaiting responses"}
              </p>
            </div>
          </div>
          {!!data.criteria?.length && (
            <div className="my-6 space-y-3">
              <h3 className="font-semibold">Question breakdown</h3>
              {data.criteria.map(question => (
                <div
                  key={question.id}
                  className="flex justify-between gap-4 border-b py-2 text-sm"
                >
                  <span>{question.description}</span>
                  <span className="tabular-nums">
                    {Number(question.score).toFixed(2)} / 4
                  </span>
                </div>
              ))}
            </div>
          )}
          {data.categoryScores.length === 0 ? (
            <EmptyPanel label="No scored responses have been recorded for the active period." />
          ) : (
            <motion.div
              className="mt-9 space-y-7"
              variants={staggerVariants}
              initial="hidden"
              animate="visible"
            >
              {data.categoryScores.map((category, index) => (
                <motion.div key={category.name} variants={itemVariants}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-muted-foreground">
                      {category.name}
                    </span>
                    <span className="font-display text-[22px] text-foreground">
                      {category.score.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden bg-muted">
                    <motion.div
                      className={
                        index % 2 ? "h-full bg-info" : "h-full bg-accent"
                      }
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: category.score / 4 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: "left" }}
                    />
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </section>
      ) : (
        <section className="mt-4 rounded-xl border border-border bg-card p-6">
          <h2 className="font-display text-[25px] text-foreground">
            Evaluation history
          </h2>
          <RecordTable
            headers={["Period", "Responses", "Overall score", "Interpretation"]}
            rows={data.history.map(item => [
              item.period
                ? `${item.period.semester} · ${item.period.school_year}`
                : "Archived period",
              String(item.response_count),
              Number(item.overall_score).toFixed(2),
              item.interpretation,
            ])}
            emptyLabel="No scored evaluation periods are available yet."
          />
        </section>
      )}
    </>
  );
}
