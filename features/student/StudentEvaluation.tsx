import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ClipboardCheck,
  LifeBuoy,
} from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Assignment = {
  faculty_id: string;
  course_code: string | null;
  faculty: {
    id: string;
    department: string;
    position: string;
    profile: { full_name: string } | Array<{ full_name: string }>;
  };
  period: { id: string; school_year: string; semester: string };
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
  period: { school_year: string; semester: string; is_active: boolean };
};

const labels = ["", "Strongly Disagree", "Disagree", "Agree", "Strongly Agree"];
const personName = (profile: Assignment["faculty"]["profile"]) =>
  Array.isArray(profile)
    ? (profile[0]?.full_name ?? "Faculty member")
    : profile.full_name;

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

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center text-[12px] font-semibold text-muted-foreground">
      {label}
    </div>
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

  if (pending.isLoading)
    return <LoadingBlock label="Loading your evaluation assignments…" />;
  if (pending.error) return <LoadingBlock label={pending.error.message} />;

  const assignments = pending.data?.data ?? [];
  const submittedCount =
    history.data?.data.filter(item => item.period.is_active).length ?? 0;
  const total = submittedCount + assignments.length;
  const progress = total ? Math.round((submittedCount / total) * 100) : 0;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-xl border border-border bg-warning-muted p-6 sm:p-8">
          <h2 className="max-w-xl font-display text-[30px] leading-tight text-foreground">
            Your feedback matters to the people teaching you.
          </h2>
          <p className="mt-3 max-w-md text-[12px] font-semibold leading-6 text-warning-foreground">
            Take a few minutes to share thoughtful, confidential feedback about
            this semester.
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
        </section>
        <section className="rounded-xl bg-primary p-6 text-primary-foreground sm:p-8">
          <p className="text-[11px] font-bold text-accent">Semester progress</p>
          <div className="mt-5 flex items-end justify-between">
            <p className="font-display text-[42px] leading-none">
              {submittedCount}{" "}
              <span className="font-sans text-[16px] text-primary-foreground/55">
                of {total}
              </span>
            </p>
            <span className="text-[10px] font-bold text-accent">submitted</span>
          </div>
          <div className="mt-6 h-2 overflow-hidden bg-primary-foreground/15">
            <div
              className="h-full bg-accent"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-4 text-[11px] leading-5 text-primary-foreground/70">
            Submitted evaluations are final. Your responses are only presented
            as part of an aggregate report.
          </p>
        </section>
      </div>
      <div className="mt-8 flex items-end justify-between">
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
      </div>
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
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {assignments.map(item => {
            const name = personName(item.faculty.profile);
            return (
              <article
                key={`${item.faculty_id}-${item.period.id}`}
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
              </article>
            );
          })}
        </div>
      )}
      <div className="mt-7 rounded-xl border border-border bg-muted p-5">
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
      </div>
    </>
  );
}

export function StudentHistoryConnected() {
  const history = useQuery({
    queryKey: ["evaluations", "mine"],
    queryFn: () => api<{ data: HistoryItem[] }>("/evaluations/mine"),
  });
  if (history.isLoading)
    return <LoadingBlock label="Loading your submission history…" />;
  if (history.error) return <LoadingBlock label={history.error.message} />;
  const items = history.data?.data ?? [];
  return (
    <section className="rounded-xl border border-border bg-card">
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
        <div className="divide-y divide-border/70">
          {items.map(item => {
            const name = personName(item.faculty.profile);
            return (
              <div
                key={item.id}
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
                  </div>
                  <span className="bg-info-muted px-2.5 py-1 text-[9px] font-extrabold text-info">
                    Recorded
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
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
  const [ratings, setRatings] = useState<Record<string, 1 | 2 | 3 | 4>>({});
  const [comment, setComment] = useState("");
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

  if (pending.isLoading || questionnaire.isLoading)
    return <LoadingBlock label="Preparing the evaluation form…" />;
  if (pending.error || questionnaire.error)
    return (
      <LoadingBlock
        label={
          (pending.error ?? questionnaire.error)?.message ??
          "The form could not be loaded"
        }
      />
    );
  if (!assignment && step !== "done")
    return (
      <LoadingBlock label="This evaluation is not pending for your account." />
    );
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
      <header className="mb-5 rounded-xl bg-primary p-6 text-primary-foreground shadow-[0_14px_30px_rgba(9,35,54,0.16)] sm:p-8 lg:sticky lg:top-[84px] lg:z-20">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-[11px] font-bold text-accent">
              Faculty evaluation
            </p>
            <h1 className="mt-3 font-display text-[29px]">{name}</h1>
            <p className="mt-1 text-[11px] text-primary-foreground/70">
              {assignment?.faculty.position} · {assignment?.faculty.department}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-bold text-primary-foreground/60">
              Progress
            </p>
            <p className="mt-1 font-display text-[24px] text-accent">
              {answered}{" "}
              <span className="font-sans text-[13px] text-primary-foreground/60">
                / {criteriaCount}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-7 h-1.5 overflow-hidden bg-primary-foreground/15">
          <div
            className="h-full bg-accent"
            style={{
              width: `${criteriaCount ? (answered / criteriaCount) * 100 : 0}%`,
            }}
          />
        </div>
      </header>
      {step === "review" ? (
        <section className="rounded-xl border border-border bg-card p-6 sm:p-8">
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
        </section>
      ) : (
        <div className="space-y-5">
          {categories.map(category => (
            <section
              key={category.id}
              className="scroll-mt-24 rounded-xl border border-border bg-card p-5 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-[23px] text-foreground">
                    {category.name}
                  </h2>
                </div>
                <span className="text-[10px] font-bold text-subtle">
                  {category.criteria.filter(item => ratings[item.id]).length} /{" "}
                  {category.criteria.length} answered
                </span>
              </div>
              <div className="mt-6 space-y-5">
                {category.criteria.map((criterion, index) => (
                  <fieldset
                    key={criterion.id}
                    className="border-t border-border/70 pt-5 first:border-t-0 first:pt-0"
                  >
                    <legend className="w-full text-[12px] font-semibold leading-6 text-muted-foreground">
                      <span className="mr-2 text-[10px] font-extrabold text-subtle">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {criterion.description}
                    </legend>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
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
                          className={`min-h-16 rounded-lg border px-2 py-2 text-center ${ratings[criterion.id] === value ? "border-primary bg-primary text-primary-foreground shadow-[0_6px_16px_rgba(9,35,54,0.16)]" : "border-border bg-background text-muted-foreground hover:border-info hover:bg-info-muted"}`}
                        >
                          <span className="block font-display text-[18px]">
                            {value}
                          </span>
                          <span className="mt-1 block text-[11px] font-bold leading-4">
                            {labels[value]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>
          ))}
          <section className="rounded-xl border border-border bg-card p-5 sm:p-7">
            <label
              htmlFor="overall-comment"
              className="font-display text-[23px] text-foreground"
            >
              Anything else to share?
            </label>
            <textarea
              id="overall-comment"
              value={comment}
              onChange={event => setComment(event.target.value)}
              maxLength={2000}
              placeholder="Share a specific observation or suggestion (optional)"
              className="mt-5 min-h-28 w-full resize-y rounded-lg border border-input bg-background p-4 text-[12px] leading-6 text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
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
        </div>
      )}
    </div>
  );
}
