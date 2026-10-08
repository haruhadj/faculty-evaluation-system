import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  LifeBuoy,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  ErrorPanel,
  EmptyPanel,
  LoadingPanel,
} from "@/features/workspace/WorkspacePrimitives";
import {
  ContentTransition,
  itemVariants,
  staggerVariants,
} from "@/components/motion/MotionPrimitives";

type Assignment = {
  faculty_id: string;
  course_code: string | null;
  faculty: {
    id: string;
    department: string;
    position: string;
    profile: { full_name: string } | Array<{ full_name: string }>;
  };
  period: {
    id: string;
    school_year: string;
    semester: string;
    opened_at: string | null;
    due_at: string | null;
  };
};

type Criterion = {
  id: string;
  description: string;
  weight: string | number;
  is_active: boolean;
};
type Category = {
  id: string;
  name: string;
  order_index: number;
  criteria: Criterion[];
};
type HistoryItem = {
  id: string;
  submitted_at: string;
  faculty: {
    department: string;
    position: string;
    profile: { full_name: string } | Array<{ full_name: string }>;
  };
  period: {
    school_year: string;
    semester: string;
    is_active: boolean;
    opened_at: string | null;
    due_at: string | null;
  };
};

const labels = ["", "Strongly Disagree", "Disagree", "Agree", "Strongly Agree"];
type Ratings = Record<string, 1 | 2 | 3 | 4>;
const personName = (profile: Assignment["faculty"]["profile"]) =>
  Array.isArray(profile)
    ? (profile[0]?.full_name ?? "Faculty member")
    : profile.full_name;

function formatSubmissionDate(value: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function isLateSubmission(submittedAt: string, dueAt: string | null) {
  return Boolean(dueAt && Date.parse(submittedAt) > Date.parse(dueAt));
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map(part => part[0])
    .slice(0, 2)
    .join("");
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-info-muted text-[11px] font-extrabold text-info">
      {initials}
    </div>
  );
}

function EvaluationCategorySection({
  category,
  ratings,
  setRatings,
}: {
  category: Category;
  ratings: Ratings;
  setRatings: React.Dispatch<React.SetStateAction<Ratings>>;
}) {
  const [expanded, setExpanded] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const context = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(content, {
          height: expanded ? "auto" : 0,
          opacity: expanded ? 1 : 0,
        });
        return;
      }

      if (expanded) {
        gsap.fromTo(
          content,
          { height: 0, opacity: 0 },
          {
            height: "auto",
            opacity: 1,
            duration: 0.22,
            ease: "power2.out",
            clearProps: "height",
          }
        );
      } else {
        gsap.to(content, {
          height: 0,
          opacity: 0,
          duration: 0.16,
          ease: "power2.in",
        });
      }
    }, content);

    return () => context.revert();
  }, [expanded]);

  const answered = category.criteria.filter(item => ratings[item.id]).length;

  return (
    <section className="scroll-mt-24 rounded-xl border border-border bg-card p-5 sm:p-8">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(current => !current)}
        className="flex w-full items-start justify-between gap-4 text-left"
      >
        <span>
          <span className="block font-display text-[27px] leading-tight text-foreground sm:text-[29px]">
            {category.name}
          </span>
          <span className="mt-2 block text-[12px] font-bold text-subtle">
            {answered} / {category.criteria.length} answered
          </span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`mt-1 shrink-0 text-subtle transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      <div
        ref={contentRef}
        className="overflow-hidden"
        inert={!expanded}
        aria-hidden={!expanded}
      >
        <div className="mt-6 space-y-5">
          {category.criteria.map((criterion, index) => (
            <fieldset
              key={criterion.id}
              className="border-t border-border/70 pt-5 first:border-t-0 first:pt-0"
            >
              <legend className="w-full text-[15px] font-semibold leading-7 text-muted-foreground sm:text-[16px]">
                <span className="mr-2 text-[12px] font-extrabold text-subtle">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {criterion.description}
              </legend>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {([1, 2, 3, 4] as const).map(value => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={ratings[criterion.id] === value}
                    onClick={() =>
                      setRatings(current => ({
                        ...current,
                        [criterion.id]: value,
                      }))
                    }
                    className={`min-h-20 rounded-lg border px-2 py-3 text-center ${ratings[criterion.id] === value ? "border-primary bg-primary text-primary-foreground shadow-[0_6px_16px_rgba(9,35,54,0.16)]" : "border-border bg-background text-muted-foreground hover:border-info hover:bg-info-muted"}`}
                  >
                    <span className="block font-display text-[22px]">
                      {value}
                    </span>
                    <span className="mt-1 block text-[12px] font-bold leading-5 sm:text-[13px]">
                      {labels[value]}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
    </section>
  );
}

export function StudentDashboardConnected({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  const pending = useQuery({
    queryKey: ["evaluations", "pending"],
    queryFn: () => api<{ data: Assignment[] }>("/evaluations/pending"),
  });
  const history = useQuery({
    queryKey: ["evaluations", "mine"],
    queryFn: () => api<{ data: HistoryItem[] }>("/evaluations/mine"),
  });

  if (pending.error || history.error)
    return (
      <ErrorPanel
        message={(pending.error ?? history.error)!.message}
        onRetry={() => {
          void pending.refetch();
          void history.refetch();
        }}
        retrying={pending.isFetching || history.isFetching}
      />
    );

  const assignments = pending.data?.data ?? [];
  const submittedCount =
    history.data?.data.filter(item => item.period.is_active).length ?? 0;
  const total = submittedCount + assignments.length;
  const progress = total ? Math.round((submittedCount / total) * 100) : 0;

  return (
    <ContentTransition
      isLoading={pending.isLoading}
      loading={<LoadingPanel label="Loading your evaluation assignments…" />}
    >
      <motion.div variants={staggerVariants} initial="hidden" animate="visible">
        <motion.div
          variants={staggerVariants}
          className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]"
        >
          <motion.section
            variants={itemVariants}
            className="rounded-xl border border-border bg-warning-muted p-6 sm:p-8"
          >
            <h2 className="max-w-xl font-display text-[30px] leading-tight text-foreground">
              Your feedback matters to the people teaching you.
            </h2>
            <p className="mt-3 max-w-md text-[12px] font-semibold leading-6 text-warning-foreground">
              Take a few minutes to share thoughtful, confidential feedback
              about this semester.
            </p>
            {assignments[0] && (
              <Button
                onClick={() =>
                  onNavigate(`/student/evaluate/${assignments[0].faculty_id}`)
                }
                className="mt-7 bg-primary px-4 py-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
              >
                Start an evaluation
              </Button>
            )}
          </motion.section>
          <motion.section
            variants={itemVariants}
            className="rounded-xl bg-primary p-6 text-primary-foreground sm:p-8"
          >
            <p className="text-[11px] font-bold text-accent dark:text-primary-foreground">
              Semester progress
            </p>
            <div className="mt-5 flex items-end justify-between">
              <p className="font-display text-[42px] leading-none">
                {submittedCount}{" "}
                <span className="font-sans text-[16px] text-primary-foreground">
                  of {total}
                </span>
              </p>
              <span className="text-[10px] font-bold text-accent dark:text-primary-foreground">
                submitted
              </span>
            </div>
            <div className="mt-6 h-2 overflow-hidden bg-primary-foreground/15">
              <motion.div
                className="h-full bg-accent"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progress / 100 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: "left" }}
              />
            </div>
            <p className="mt-4 text-[11px] leading-5 text-primary-foreground">
              Submitted evaluations are final. Your responses are only presented
              as part of an aggregate report.
            </p>
          </motion.section>
        </motion.div>
        <motion.div
          variants={itemVariants}
          className="mt-8 flex items-end justify-between"
        >
          <div>
            <p className="text-[11px] font-bold text-warning">To do next</p>
            <h2 className="mt-2 font-display text-[25px] text-foreground">
              Faculty waiting for your feedback
            </h2>
          </div>
          <button
            onClick={() => onNavigate("/student/history")}
            className="text-[11px] font-extrabold text-info"
          >
            View history
          </button>
        </motion.div>
        {assignments.length === 0 ? (
          <div className="mt-4 rounded-xl border border-border bg-card p-8 text-center">
            <Check className="mx-auto text-success" />
            <h3 className="mt-4 font-display text-[22px] text-foreground">
              You're all caught up.
            </h3>
            <p className="mt-2 text-[12px] text-muted-foreground">
              There are no pending evaluations this term.
            </p>
          </div>
        ) : (
          <motion.div
            className="mt-4 grid gap-4 md:grid-cols-2"
            variants={staggerVariants}
            initial="hidden"
            animate="visible"
          >
            {assignments.map(item => {
              const name = personName(item.faculty.profile);
              return (
                <motion.article
                  key={`${item.faculty_id}-${item.period.id}`}
                  variants={itemVariants}
                  whileHover={{
                    scale: 1.01,
                    boxShadow: "0 10px 24px rgb(9 35 54 / 0.08)",
                  }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-xl border border-border bg-card p-5 transition hover:border-info/60"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={name} />
                      <div>
                        <h3 className="text-[12px] font-extrabold text-foreground">
                          {name}
                        </h3>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {item.faculty.position}
                        </p>
                      </div>
                    </div>
                    <span className="bg-warning-muted px-2 py-1 text-[9px] font-extrabold text-warning">
                      Pending
                    </span>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
                    <div>
                      <p className="text-[10px] font-extrabold text-muted-foreground">
                        {item.course_code || item.faculty.department}
                      </p>
                      <p className="mt-1 text-[10px] text-subtle">
                        {item.period.semester} · {item.period.school_year}
                      </p>
                      <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Submission window
                        </span>
                        <br />
                        {formatSubmissionDate(item.period.opened_at)} →{" "}
                        {item.period.due_at
                          ? formatSubmissionDate(item.period.due_at)
                          : "No deadline"}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        onNavigate(`/student/evaluate/${item.faculty_id}`)
                      }
                      className="flex items-center gap-1 rounded-lg bg-primary px-3 py-2.5 text-[10px] font-extrabold text-primary-foreground hover:bg-primary/90"
                    >
                      Evaluate <ChevronRight size={13} />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
        <motion.div
          variants={itemVariants}
          className="mt-7 rounded-xl border border-border bg-muted p-5"
        >
          <div className="flex items-start gap-3">
            <LifeBuoy className="mt-0.5 text-info" size={18} />
            <div>
              <p className="text-[11px] font-extrabold text-success">
                A little reminder
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                Choose the response that best matches your experience. The
                four-point scale intentionally has no neutral option.
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </ContentTransition>
  );
}

export function StudentHistoryConnected() {
  const history = useQuery({
    queryKey: ["evaluations", "mine"],
    queryFn: () => api<{ data: HistoryItem[] }>("/evaluations/mine"),
  });
  if (history.error)
    return (
      <ErrorPanel
        message={history.error.message}
        onRetry={() => void history.refetch()}
        retrying={history.isFetching}
      />
    );
  const items = history.data?.data ?? [];
  return (
    <ContentTransition
      isLoading={history.isLoading}
      loading={<LoadingPanel label="Loading your submission history…" />}
    >
      <motion.section
        className="rounded-xl border border-border bg-card"
        initial={{ y: 4 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <header className="border-b border-border/70 p-5 sm:p-6">
          <p className="text-[11px] font-bold text-warning">Your submissions</p>
          <h2 className="mt-2 font-display text-[25px] text-foreground">
            Evaluation history
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Submitted evaluations are final and cannot be edited.
          </p>
        </header>
        {items.length === 0 ? (
          <p className="p-8 text-center text-[12px] text-muted-foreground">
            Your completed evaluations will appear here.
          </p>
        ) : (
          <motion.div className="divide-y divide-border/70" layout>
            <AnimatePresence initial={false} mode="popLayout">
              {items.map(item => {
                const name = personName(item.faculty.profile);
                const late = isLateSubmission(
                  item.submitted_at,
                  item.period.due_at
                );
                return (
                  <motion.div
                    key={item.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={name} />
                      <div>
                        <p className="text-[12px] font-extrabold text-foreground">
                          {name}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {item.faculty.department}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div>
                        <p className="text-[9px] font-extrabold text-subtle">
                          Submitted
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                          {new Intl.DateTimeFormat("en-PH", {
                            dateStyle: "long",
                          }).format(new Date(item.submitted_at))}
                        </p>
                        <p className="mt-1 text-[10px] text-subtle">
                          Due: {formatSubmissionDate(item.period.due_at)}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 text-[9px] font-extrabold ${
                          !item.period.due_at
                            ? "bg-info-muted text-info"
                            : late
                              ? "bg-warning-muted text-warning-foreground"
                              : "bg-success-muted text-success"
                        }`}
                      >
                        {!item.period.due_at
                          ? "No deadline"
                          : late
                            ? "Submitted late"
                            : "Submitted on time"}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </motion.section>
    </ContentTransition>
  );
}

export function EvaluationConnected({
  facultyId,
  onNavigate,
}: {
  facultyId: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [ratings, setRatings] = useState<Ratings>({});
  const [comment, setComment] = useState("");
  const [startedPeriodId, setStartedPeriodId] = useState<string | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const pending = useQuery({
    queryKey: ["evaluations", "pending"],
    queryFn: () => api<{ data: Assignment[] }>("/evaluations/pending"),
  });
  const questionnaire = useQuery({
    queryKey: ["criteria"],
    queryFn: () => api<{ data: Category[] }>("/criteria"),
  });
  const submit = useMutation({
    mutationFn: () =>
      api<{ data: string }>("/evaluations", {
        method: "POST",
        body: JSON.stringify({
          facultyId,
          periodId: startedPeriodId ?? assignment?.period.id,
          scores: Object.entries(ratings).map(([criteriaId, rating]) => ({
            criteriaId,
            rating,
          })),
          overallComment: comment || undefined,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["evaluations"] });
      setStep("done");
    },
  });

  const assignment = pending.data?.data.find(
    item => item.faculty_id === facultyId
  );
  useEffect(() => {
    if (assignment && !startedPeriodId)
      setStartedPeriodId(assignment.period.id);
  }, [assignment, startedPeriodId]);
  const categories = useMemo(
    () =>
      (questionnaire.data?.data ?? [])
        .map(category => ({
          ...category,
          criteria: category.criteria.filter(item => item.is_active),
        }))
        .filter(category => category.criteria.length),
    [questionnaire.data]
  );
  const criteriaCount = categories.reduce(
    (total, category) => total + category.criteria.length,
    0
  );
  const answered = Object.keys(ratings).length;

  useLayoutEffect(() => {
    const progressBar = progressBarRef.current;
    if (!progressBar) return;

    const progress = criteriaCount ? Math.min(answered / criteriaCount, 1) : 0;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const context = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(progressBar, { scaleX: progress });
        return;
      }
      gsap.to(progressBar, {
        scaleX: progress,
        duration: 0.24,
        ease: "power2.out",
      });
    }, progressBar);

    return () => context.revert();
  }, [answered, criteriaCount]);

  if (pending.isLoading || questionnaire.isLoading)
    return <LoadingPanel label="Preparing the evaluation form…" />;
  if (pending.error || questionnaire.error)
    return (
      <ErrorPanel
        message={(pending.error ?? questionnaire.error)!.message}
        onRetry={() => {
          void pending.refetch();
          void questionnaire.refetch();
        }}
        retrying={pending.isFetching || questionnaire.isFetching}
      />
    );
  if (!assignment && step !== "done")
    return (
      <section className="space-y-4">
        <EmptyPanel label="This evaluation is not pending for your account." />
        <Button onClick={() => onNavigate("/student/dashboard")}>
          Return to overview
        </Button>
      </section>
    );
  if (
    assignment &&
    startedPeriodId &&
    assignment.period.id !== startedPeriodId
  ) {
    return (
      <section role="alert" className="space-y-4 p-6">
        <p>
          The evaluation period changed. Return to your overview and start a new
          evaluation.
        </p>
        <Button onClick={() => onNavigate("/student/dashboard")}>
          Return to overview
        </Button>
      </section>
    );
  }
  const name = assignment
    ? personName(assignment.faculty.profile)
    : "Faculty member";

  if (step === "done")
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-8 text-center sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-info-muted text-info">
          <Check size={28} />
        </div>
        <h2 className="mt-5 font-display text-[32px] text-foreground">
          Evaluation submitted
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[12px] leading-6 text-muted-foreground">
          Your feedback has been recorded and can no longer be edited. It will
          only be shared as part of an aggregate report.
        </p>
        <Button
          onClick={() => onNavigate("/student/dashboard")}
          className="mt-8 bg-primary px-5 py-3 text-primary-foreground"
        >
          Return to overview
        </Button>
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl">
      <button
        onClick={() => onNavigate("/student/dashboard")}
        className="mb-6 flex items-center gap-2 text-[11px] font-extrabold text-muted-foreground"
      >
        <ArrowLeft size={15} /> Back to overview
      </button>
      <header className="mb-5 rounded-xl bg-primary p-6 text-primary-foreground shadow-[0_14px_30px_rgba(9,35,54,0.16)] sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-[12px] font-bold text-accent dark:text-primary-foreground">
              Faculty evaluation
            </p>
            <h1 className="mt-3 font-display text-[32px] leading-tight sm:text-[36px]">
              {name}
            </h1>
            <p className="mt-2 text-[13px] text-primary-foreground">
              {assignment?.faculty.position} · {assignment?.faculty.department}
            </p>
            <div className="mt-5 border-t border-primary-foreground/20 pt-4">
              <p className="text-[10px] font-bold text-accent dark:text-primary-foreground">
                Submission window
              </p>
              <p className="mt-1 text-[12px] text-primary-foreground">
                {formatSubmissionDate(assignment?.period.opened_at ?? null)} →{" "}
                {assignment?.period.due_at
                  ? formatSubmissionDate(assignment.period.due_at)
                  : "No deadline"}
              </p>
              <p className="mt-1 text-[10px] leading-4 text-primary-foreground/80">
                {assignment?.period.due_at
                  ? "Responses after the due date are accepted but marked late."
                  : "No deadline has been set for this evaluation period."}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-[12px] font-bold text-primary-foreground">
              Progress
            </p>
            <p className="mt-1 font-display text-[28px] text-accent dark:text-primary-foreground">
              {answered}{" "}
              <span className="font-sans text-[15px] text-primary-foreground">
                / {criteriaCount}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-7 h-1.5 overflow-hidden bg-primary-foreground/15">
          <div
            className="h-full bg-accent"
            ref={progressBarRef}
            style={{ transform: "scaleX(0)", transformOrigin: "left" }}
          />
        </div>
      </header>
      <AnimatePresence initial={false} mode="wait">
        {step === "review" ? (
          <motion.section
            key="review"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-border bg-card p-6 sm:p-8"
          >
            <h2 className="font-display text-[27px] text-foreground">
              Your feedback is ready.
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {categories.map(category => {
                const values = category.criteria.map(item => ratings[item.id]);
                const average =
                  values.reduce<number>((sum, value) => sum + value, 0) /
                  values.length;
                return (
                  <div key={category.id} className="rounded-lg bg-muted p-4">
                    <p className="text-[10px] font-extrabold text-muted-foreground">
                      {category.name}
                    </p>
                    <p className="mt-2 font-display text-[26px] text-foreground">
                      {average.toFixed(2)}
                    </p>
                    <p className="mt-1 text-[9px] font-bold text-subtle">
                      category average
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 rounded-lg border border-border/70 p-4">
              <p className="text-[10px] font-extrabold text-subtle">
                Overall comment
              </p>
              <p className="mt-2 text-[12px] leading-6 text-muted-foreground">
                {comment || "No comment added."}
              </p>
            </div>
            {submit.error && (
              <p
                role="alert"
                className="mt-4 bg-destructive-muted p-3 text-[11px] font-semibold text-destructive"
              >
                {submit.error.message}
              </p>
            )}
            <div className="mt-7 flex flex-col-reverse justify-between gap-3 sm:flex-row">
              <button
                onClick={() => setStep("form")}
                className="px-4 py-3 text-[11px] font-extrabold text-muted-foreground"
              >
                Edit responses
              </button>
              <Button
                disabled={submit.isPending}
                onClick={() => submit.mutate()}
                className="bg-accent px-5 py-3 text-[11px] font-extrabold text-accent-foreground hover:bg-accent/90"
              >
                <Check size={15} />{" "}
                {submit.isPending ? "Submitting…" : "Submit evaluation"}
              </Button>
            </div>
          </motion.section>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            {categories.map(category => (
              <EvaluationCategorySection
                key={category.id}
                category={category}
                ratings={ratings}
                setRatings={setRatings}
              />
            ))}
            <section className="rounded-xl border border-border bg-card p-5 sm:p-7">
              <label
                htmlFor="overall-comment"
                className="font-display text-[27px] leading-tight text-foreground"
              >
                Anything else to share?
              </label>
              <textarea
                id="overall-comment"
                value={comment}
                onChange={event => setComment(event.target.value)}
                maxLength={2000}
                placeholder="Share a specific observation or suggestion (optional)"
                className="mt-5 min-h-32 w-full resize-y rounded-lg border border-input bg-background p-4 text-[14px] leading-7 text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
              <div className="mt-6 flex justify-end">
                <Button
                  disabled={!criteriaCount || answered !== criteriaCount}
                  onClick={() => setStep("review")}
                  className="bg-primary px-5 py-3 text-[11px] font-extrabold text-primary-foreground disabled:bg-muted disabled:text-subtle"
                >
                  Review responses <ClipboardCheck size={15} />
                </Button>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
