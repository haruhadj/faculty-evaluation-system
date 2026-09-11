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
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#dce8f2] text-[11px] font-extrabold text-[#275b83]">
      {initials}
    </div>
  );
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="border border-[#d9e1e8] bg-white p-8 text-center text-[12px] font-semibold text-[#70817f]">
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
  const submittedCount = history.data?.data.filter(item => item.period.is_active).length ?? 0;
  const total = submittedCount + assignments.length;
  const progress = total ? Math.round((submittedCount / total) * 100) : 0;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
        <section className="border-l-4 border-[#d2ad45] bg-[#f3e8bd] p-6 sm:p-8">
          <p className="text-[11px] font-bold text-[#785519]">
            Student feedback
          </p>
          <h2 className="mt-4 max-w-xl font-display text-[30px] leading-tight text-[#163b5c]">
            Your feedback matters to the people teaching you.
          </h2>
          <p className="mt-3 max-w-md text-[12px] font-semibold leading-6 text-[#695124]">
            Take a few minutes to share thoughtful, confidential feedback about
            this semester.
          </p>
          {assignments[0] && (
            <Button
              onClick={() =>
                onNavigate(`/student/evaluate/${assignments[0].faculty_id}`)
              }
              className="mt-7 bg-[#163b5c] px-4 py-3 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
            >
              Start an evaluation
            </Button>
          )}
        </section>
        <section className="bg-[#163b5c] p-6 text-white sm:p-8">
          <p className="text-[11px] font-bold text-[#eab25f]">
            Semester progress
          </p>
          <div className="mt-5 flex items-end justify-between">
            <p className="font-display text-[42px] leading-none">
              {submittedCount}{" "}
              <span className="font-sans text-[16px] text-white/55">
                of {total}
              </span>
            </p>
            <span className="text-[10px] font-bold text-[#eab25f]">
              submitted
            </span>
          </div>
          <div className="mt-6 h-2 overflow-hidden bg-white/15">
            <div
              className="h-full bg-[#e7cf83]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-4 text-[11px] leading-5 text-white/70">
            Submitted evaluations are final. Your responses are only presented
            as part of an aggregate report.
          </p>
        </section>
      </div>
      <div className="mt-8 flex items-end justify-between">
        <div>
          <p className="text-[11px] font-bold text-[#9b7a25]">To do next</p>
          <h2 className="mt-2 font-display text-[25px] text-[#163b5c]">
            Faculty waiting for your feedback
          </h2>
        </div>
        <button
          onClick={() => onNavigate("/student/history")}
          className="text-[11px] font-extrabold text-[#275b83]"
        >
          View history
        </button>
      </div>
      {assignments.length === 0 ? (
        <div className="mt-4 border border-[#d9e1e8] bg-white p-8 text-center">
          <Check className="mx-auto text-[#2c9992]" />
          <h3 className="mt-4 font-display text-[22px] text-[#163b5c]">
            You're all caught up.
          </h3>
          <p className="mt-2 text-[12px] text-[#70817f]">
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
                className="border border-[#d9e1e8] bg-white p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={name} />
                    <div>
                      <h3 className="text-[12px] font-extrabold text-[#163b5c]">
                        {name}
                      </h3>
                      <p className="mt-1 text-[10px] text-[#70817f]">
                        {item.faculty.position}
                      </p>
                    </div>
                  </div>
                  <span className="bg-[#fff3df] px-2 py-1 text-[9px] font-extrabold text-[#9a6d20]">
                    Pending
                  </span>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[#e7edf2] pt-4">
                  <div>
                    <p className="text-[10px] font-extrabold text-[#607370]">
                      {item.course_code || item.faculty.department}
                    </p>
                    <p className="mt-1 text-[10px] text-[#899794]">
                      {item.period.semester} · {item.period.school_year}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      onNavigate(`/student/evaluate/${item.faculty_id}`)
                    }
                    className="flex items-center gap-1 bg-[#163b5c] px-3 py-2.5 text-[10px] font-extrabold text-white"
                  >
                    Evaluate <ChevronRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <div className="mt-7 border border-[#d9e1e8] bg-[#edf2f6] p-5">
        <div className="flex items-start gap-3">
          <LifeBuoy className="mt-0.5 text-[#275b83]" size={18} />
          <div>
            <p className="text-[11px] font-extrabold text-[#385c59]">
              A little reminder
            </p>
            <p className="mt-1 text-[11px] leading-5 text-[#607370]">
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
    <section className="border border-[#d9e1e8] bg-white">
      <header className="border-b border-[#e7edf2] p-5 sm:p-6">
        <p className="text-[11px] font-bold text-[#9b7a25]">Your submissions</p>
        <h2 className="mt-2 font-display text-[25px] text-[#163b5c]">
          Evaluation history
        </h2>
        <p className="mt-1 text-[11px] text-[#70817f]">
          Submitted evaluations are final and cannot be edited.
        </p>
      </header>
      {items.length === 0 ? (
        <p className="p-8 text-center text-[12px] text-[#70817f]">
          Your completed evaluations will appear here.
        </p>
      ) : (
        <div className="divide-y divide-[#edf0eb]">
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
                    <p className="text-[12px] font-extrabold text-[#163b5c]">
                      {name}
                    </p>
                    <p className="mt-1 text-[10px] text-[#70817f]">
                      {item.faculty.department}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div>
                    <p className="text-[9px] font-extrabold text-[#899794]">
                      Submitted
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#607370]">
                      {new Intl.DateTimeFormat("en-PH", {
                        dateStyle: "long",
                      }).format(new Date(item.submitted_at))}
                    </p>
                  </div>
                  <span className="bg-[#e3edf4] px-2.5 py-1 text-[9px] font-extrabold text-[#275b83]">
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
      <div className="mx-auto max-w-2xl border border-[#d9e1e8] bg-white p-8 text-center sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#dce8f2] text-[#275b83]">
          <Check size={28} />
        </div>
        <h2 className="mt-5 font-display text-[32px] text-[#163b5c]">
          Evaluation submitted
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[12px] leading-6 text-[#70817f]">
          Your feedback has been recorded and can no longer be edited. It will
          only be shared as part of an aggregate report.
        </p>
        <Button
          onClick={() => onNavigate("/student/dashboard")}
          className="mt-8 bg-[#163b5c] px-5 py-3 text-white"
        >
          Return to overview
        </Button>
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl">
      <button
        onClick={() => onNavigate("/student/dashboard")}
        className="mb-6 flex items-center gap-2 text-[11px] font-extrabold text-[#70817f]"
      >
        <ArrowLeft size={15} /> Back to overview
      </button>
      <header className="mb-5 bg-[#163b5c] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-[11px] font-bold text-[#eab25f]">
              Faculty evaluation
            </p>
            <h1 className="mt-3 font-display text-[29px]">{name}</h1>
            <p className="mt-1 text-[11px] text-white/70">
              {assignment?.faculty.position} · {assignment?.faculty.department}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-bold text-white/60">Progress</p>
            <p className="mt-1 font-display text-[24px] text-[#eab25f]">
              {answered}{" "}
              <span className="font-sans text-[13px] text-white/60">
                / {criteriaCount}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-7 h-1.5 overflow-hidden bg-white/15">
          <div
            className="h-full bg-[#e7cf83]"
            style={{
              width: `${criteriaCount ? (answered / criteriaCount) * 100 : 0}%`,
            }}
          />
        </div>
      </header>
      {step === "review" ? (
        <section className="border border-[#d9e1e8] bg-white p-6 sm:p-8">
          <p className="text-[11px] font-bold text-[#275b83]">
            Review before submitting
          </p>
          <h2 className="mt-2 font-display text-[27px] text-[#163b5c]">
            Your feedback is ready.
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {categories.map(category => {
              const values = category.criteria.map(item => ratings[item.id]);
              const average =
                values.reduce<number>((sum, value) => sum + value, 0) /
                values.length;
              return (
                <div key={category.id} className="bg-[#edf2f6] p-4">
                  <p className="text-[10px] font-extrabold text-[#607370]">
                    {category.name}
                  </p>
                  <p className="mt-2 font-display text-[26px] text-[#163b5c]">
                    {average.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[9px] font-bold text-[#899794]">
                    category average
                  </p>
                </div>
              );
            })}
          </div>
          <div className="mt-5 border border-[#e7edf2] p-4">
            <p className="text-[10px] font-extrabold text-[#899794]">
              Overall comment
            </p>
            <p className="mt-2 text-[12px] leading-6 text-[#607370]">
              {comment || "No comment added."}
            </p>
          </div>
          {submit.error && (
            <p
              role="alert"
              className="mt-4 bg-[#fff0ed] p-3 text-[11px] font-semibold text-[#875143]"
            >
              {submit.error.message}
            </p>
          )}
          <div className="mt-7 flex flex-col-reverse justify-between gap-3 sm:flex-row">
            <button
              onClick={() => setStep("form")}
              className="px-4 py-3 text-[11px] font-extrabold text-[#70817f]"
            >
              Edit responses
            </button>
            <Button
              disabled={submit.isPending}
              onClick={() => submit.mutate()}
              className="bg-[#d2ad45] px-5 py-3 text-[11px] font-extrabold text-white hover:bg-[#b18d2e]"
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
              className="border border-[#d9e1e8] bg-white p-5 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold text-[#275b83]">
                    Evaluation category
                  </p>
                  <h2 className="mt-2 font-display text-[23px] text-[#163b5c]">
                    {category.name}
                  </h2>
                </div>
                <span className="text-[10px] font-bold text-[#899794]">
                  {category.criteria.filter(item => ratings[item.id]).length} /{" "}
                  {category.criteria.length} answered
                </span>
              </div>
              <div className="mt-6 space-y-5">
                {category.criteria.map((criterion, index) => (
                  <fieldset
                    key={criterion.id}
                    className="border-t border-[#e7edf2] pt-5 first:border-t-0 first:pt-0"
                  >
                    <legend className="w-full text-[12px] font-semibold leading-6 text-[#526664]">
                      <span className="mr-2 text-[10px] font-extrabold text-[#899794]">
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
                          className={`min-h-16 border px-2 py-2 text-center ${ratings[criterion.id] === value ? "border-[#163b5c] bg-[#163b5c] text-white" : "border-[#d9e1e8] bg-[#f8fafc] text-[#607370] hover:border-[#4f82a8]"}`}
                        >
                          <span className="block font-display text-[18px]">
                            {value}
                          </span>
                          <span className="mt-1 block text-[9px] font-bold leading-3">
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
          <section className="border border-[#d9e1e8] bg-white p-5 sm:p-7">
            <label
              htmlFor="overall-comment"
              className="font-display text-[23px] text-[#163b5c]"
            >
              Anything else to share?
            </label>
            <textarea
              id="overall-comment"
              value={comment}
              onChange={event => setComment(event.target.value)}
              maxLength={2000}
              placeholder="Share a specific observation or suggestion (optional)"
              className="mt-5 min-h-28 w-full resize-y border border-[#d9e1e8] bg-[#f8fafc] p-4 text-[12px] leading-6 text-[#163b5c] outline-none focus:border-[#4f82a8] focus:ring-2 focus:ring-[#dce8f2]"
            />
            <div className="mt-6 flex justify-end">
              <Button
                disabled={!criteriaCount || answered !== criteriaCount}
                onClick={() => setStep("review")}
                className="bg-[#163b5c] px-5 py-3 text-[11px] font-extrabold text-white disabled:bg-[#d3dbd7]"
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
