import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ClipboardCheck,
  GraduationCap,
  Star,
  Users,
  ChevronRight,
} from "lucide-react";
import { ErrorPanel } from "@/features/workspace/WorkspacePrimitives";
import { api } from "@/lib/api";
import {
  itemVariants,
  staggerVariants,
} from "@/components/motion/MotionPrimitives";

export type AdminDashboardData = {
  facultyCount: number;
  studentCount: number;
  activePeriod: { id: string; school_year: string; semester: string } | null;
  expectedEvaluations: number;
  submittedEvaluations: number;
  completionRate: number;
  overallAverage: number | null;
  departments: Array<{
    name: string;
    expectedEvaluations: number;
    submittedEvaluations: number;
    completionRate: number;
  }>;
  facultyProgress: Array<{
    facultyId: string;
    name: string;
    department: string;
    expectedEvaluations: number;
    submittedEvaluations: number;
    completionRate: number;
  }>;
};

export function AdminDashboard({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  const overview = useQuery({
    queryKey: ["dashboard", "admin-overview"],
    queryFn: () =>
      api<{ data: AdminDashboardData }>("/dashboard/admin-overview"),
  });

  if (overview.isLoading) {
    return (
      <div className="grid gap-5" aria-label="Loading dashboard data">
        <div className="h-28 animate-pulse border border-border bg-card" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map(item => (
            <div
              key={item}
              className="h-36 animate-pulse border border-border bg-card"
            />
          ))}
        </div>
      </div>
    );
  }
  if (overview.error || !overview.data)
    return (
      <ErrorPanel
        message={
          overview.error?.message ?? "Dashboard data could not be loaded."
        }
        onRetry={() => void overview.refetch()}
        retrying={overview.isFetching}
      />
    );

  const data = overview.data.data;
  const activePeriodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";

  return (
    <motion.div
      className="space-y-6"
      variants={staggerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.section
        variants={itemVariants}
        className="rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[23px] font-semibold tracking-[-0.025em] text-foreground">
              {data.activePeriod
                ? `Active period: ${activePeriodLabel}`
                : activePeriodLabel}
            </h2>
            <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
              {data.activePeriod
                ? `${data.submittedEvaluations} of ${data.expectedEvaluations} assigned evaluations have been submitted.`
                : "Create an active period before assigning evaluations."}
            </p>
          </div>
          <button
            onClick={() => onNavigate("/admin/evaluation-forms")}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 py-2.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90 lg:self-auto"
          >
            Open evaluation monitor <ArrowUpRight size={15} />
          </button>
        </div>
      </motion.section>

      <motion.section
        variants={itemVariants}
        aria-label="Evaluation overview"
        className="grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-2 xl:grid-cols-4"
      >
        <motion.article
          variants={itemVariants}
          className="border-b border-border p-5 md:border-r xl:border-b-0"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Faculty members
            </p>
            <GraduationCap size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.facultyCount}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Current faculty records
          </p>
        </motion.article>
        <motion.article
          variants={itemVariants}
          className="border-b border-border p-5 xl:border-b-0 xl:border-r"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Active students
            </p>
            <Users size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.studentCount}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Current student records
          </p>
        </motion.article>
        <motion.article
          variants={itemVariants}
          className="border-b border-border p-5 md:border-b-0 md:border-r"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Evaluation completion
            </p>
            <ClipboardCheck
              size={18}
              className="text-info"
              aria-hidden="true"
            />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.submittedEvaluations}/{data.expectedEvaluations}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {data.completionRate}% of assignments submitted
          </p>
        </motion.article>
        <motion.article variants={itemVariants} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Overall average
            </p>
            <Star size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.overallAverage?.toFixed(2) ?? "—"}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {data.overallAverage === null
              ? "No scored evaluations yet"
              : "Average on a 4-point scale"}
          </p>
        </motion.article>
      </motion.section>

      <motion.section
        variants={staggerVariants}
        className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(19rem,0.8fr)]"
      >
        <motion.article
          variants={itemVariants}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-[16px] font-semibold text-foreground">
                Submission progress
              </h2>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Evaluation activity by faculty
              </p>
            </div>
            <span className="text-[12px] font-medium text-info">
              {activePeriodLabel}
            </span>
          </div>
          {data.activePeriod && data.facultyProgress.length > 0 ? (
            <motion.div
              className="divide-y divide-border/70"
              variants={staggerVariants}
              initial="hidden"
              animate="visible"
            >
              {data.facultyProgress.map(faculty => (
                <motion.div
                  key={faculty.facultyId}
                  variants={itemVariants}
                  className="px-5 py-5 sm:px-6"
                >
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <h3 className="text-[13px] font-semibold text-foreground">
                        {faculty.name}
                      </h3>
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        {faculty.department} · {faculty.submittedEvaluations} of{" "}
                        {faculty.expectedEvaluations} evaluations submitted
                      </p>
                    </div>
                    <span className="tabular-nums text-[15px] font-semibold text-foreground">
                      {faculty.completionRate}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-4">
                    <div
                      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label={`${faculty.name} completion`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={faculty.completionRate}
                    >
                      <motion.div
                        className="h-full rounded-full bg-info"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: faculty.completionRate / 100 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        style={{ transformOrigin: "left" }}
                      />
                    </div>
                    <button
                      onClick={() =>
                        onNavigate(
                          `/admin/reports/${faculty.facultyId}?periodId=${data.activePeriod?.id ?? ""}`
                        )
                      }
                      aria-label={`Open report for ${faculty.name}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-md text-[10px] font-extrabold text-info hover:text-primary focus-visible:outline-none"
                    >
                      Open faculty report{" "}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <div className="px-6 py-12 text-center">
              <ClipboardCheck
                size={22}
                className="mx-auto text-muted-foreground"
                aria-hidden="true"
              />
              <p className="mt-3 text-[13px] font-medium text-muted-foreground">
                No evaluation progress to show
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-muted-foreground">
                {data.activePeriod
                  ? "Create student-to-faculty assignments to begin tracking progress."
                  : "Create an active evaluation period before assigning evaluations."}
              </p>
            </div>
          )}
        </motion.article>

        <motion.aside
          variants={itemVariants}
          className="overflow-hidden rounded-xl border border-border bg-muted/40"
        >
          <div className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-[16px] font-semibold text-foreground">
              At a glance
            </h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Current administrative status
            </p>
          </div>
          <dl className="divide-y divide-border px-5 sm:px-6">
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Evaluation period
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-foreground">
                {activePeriodLabel}
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Assigned evaluations
              </dt>
              <dd className="mt-1 tabular-nums text-[13px] font-semibold text-foreground">
                {data.expectedEvaluations} total
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Scoring status
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-foreground">
                {data.overallAverage === null
                  ? "No scores recorded"
                  : `${data.overallAverage.toFixed(2)} / 4.00 average`}
              </dd>
            </div>
          </dl>
          <div className="border-t border-border p-3">
            <button
              onClick={() => onNavigate("/admin/faculty")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              Manage faculty <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              onClick={() => onNavigate("/admin/students")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              Manage students <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              onClick={() => onNavigate("/admin/accounts")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              Manage administrator accounts{" "}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              onClick={() => onNavigate("/admin/reports")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              View reports <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      </motion.section>
    </motion.div>
  );
}
