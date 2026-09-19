import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Search, Trash2 } from "lucide-react";
import { assignmentSchema } from "@shared/schemas";
import { api } from "@/lib/api";
import { AdminForm, PeriodAdministration } from "./Administration";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ContentTransition,
  rowVariants,
} from "@/components/motion/MotionPrimitives";
import { LoadingPanel } from "@/features/workspace/WorkspacePrimitives";

type Assignment = {
  faculty_id: string;
  student_id: string;
  course_code: string | null;
  formId: string | null;
  submittedAt: string | null;
  isSubmitted: boolean;
  status: string;
  faculty: { profile: { full_name: string } };
  student: { profile: { full_name: string } };
};

type EvaluationDetails = {
  submitted_at: string;
  overall_comment: string | null;
  faculty: { profile: { full_name: string } };
  student: {
    student_number: string;
    course: string;
    year_level: number;
    profile: { full_name: string };
  };
  period: { school_year: string; semester: string };
  scores: Array<{
    criteriaId: string;
    rating: number;
    description: string;
    category: string;
  }>;
};

const statusClasses: Record<string, string> = {
  Submitted: "border-success/30 bg-success-muted text-success",
  "Submitted late":
    "border-warning/30 bg-warning-muted text-warning-foreground",
  Overdue: "border-destructive/30 bg-destructive-muted text-destructive",
  Pending: "border-border bg-muted text-muted-foreground",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function EvaluationResponseDialog({ formId }: { formId: string }) {
  const [open, setOpen] = useState(false);
  const details = useQuery({
    queryKey: ["admin", "evaluation", formId],
    queryFn: () => api<{ data: EvaluationDetails }>(`/evaluations/${formId}`),
    enabled: open,
  });
  const data = details.data?.data;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Eye />
          View response
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Submitted evaluation</DialogTitle>
          <DialogDescription>
            Read-only response details for administrative review.
          </DialogDescription>
        </DialogHeader>
        {details.isLoading && <p>Loading response…</p>}
        {details.error && (
          <p role="alert" className="text-sm text-destructive">
            {details.error.message}
          </p>
        )}
        {data && (
          <div className="space-y-5 text-sm">
            <dl className="grid gap-3 border bg-muted/20 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Student</dt>
                <dd className="font-medium">
                  {data.student.profile.full_name}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Faculty</dt>
                <dd className="font-medium">
                  {data.faculty.profile.full_name}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Student number</dt>
                <dd>{data.student.student_number}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Submitted</dt>
                <dd>{formatDate(data.submitted_at)}</dd>
              </div>
            </dl>
            <div className="overflow-x-auto border">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="p-3">Category</th>
                    <th className="p-3">Criterion</th>
                    <th className="p-3 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {data.scores.map(score => (
                    <tr key={score.criteriaId} className="border-t">
                      <td className="p-3 text-muted-foreground">
                        {score.category}
                      </td>
                      <td className="p-3">{score.description}</td>
                      <td className="p-3 text-right font-semibold tabular-nums">
                        {score.rating} / 4
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border bg-muted/20 p-4">
              <p className="font-medium">Overall comment</p>
              <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                {data.overall_comment || "No comment provided."}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RemoveSubmission({
  formId,
  studentName,
}: {
  formId: string;
  studentName: string;
}) {
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const removal = useMutation({
    mutationFn: () => api(`/evaluations/${formId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin", "forms"] });
      setOpen(false);
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (removal.isPending) return;
        setOpen(next);
        if (!next) removal.reset();
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant="destructive"
          aria-label={`Remove ${studentName}'s submission`}
          title="Remove submission"
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove this submission?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes {studentName}&apos;s submitted ratings and
            comment. The assignment will become pending again so the student can
            submit a new response. This action is recorded and cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {removal.error && (
          <p role="alert" className="text-sm text-destructive">
            {removal.error.message}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={removal.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={removal.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event => {
              event.preventDefault();
              removal.mutate();
            }}
          >
            {removal.isPending ? "Removing…" : "Remove submission"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EvaluationMonitor() {
  const [periodId, setPeriod] = useState(""),
    [status, setStatus] = useState(""),
    [search, setSearch] = useState("");
  const periods = useQuery({
    queryKey: ["admin", "periods"],
    queryFn: () =>
      api<{ data: { id: string; semester: string; school_year: string }[] }>(
        "/evaluation-periods"
      ),
  });
  const monitor = useQuery({
    queryKey: ["admin", "forms", periodId],
    queryFn: () =>
      api<{
        data: {
          activePeriod: {
            id: string;
            school_year: string;
            semester: string;
            opened_at: string | null;
            due_at: string | null;
          } | null;
          assignments: Assignment[];
        };
      }>(`/evaluations/monitor${periodId ? `?periodId=${periodId}` : ""}`),
  });
  const activePeriod = monitor.data?.data.activePeriod;
  const assignments = useMemo(
    () => monitor.data?.data.assignments ?? [],
    [monitor.data]
  );
  const summary = useMemo(() => {
    const submitted = assignments.filter(a => a.isSubmitted).length;
    const pending = assignments.filter(a => a.status === "Pending").length;
    const overdue = assignments.filter(a => a.status === "Overdue").length;
    return {
      submitted,
      pending,
      overdue,
      completion: assignments.length
        ? Math.round((submitted / assignments.length) * 100)
        : 0,
    };
  }, [assignments]);
  const rows = assignments.filter(
    a =>
      (!status || a.status === status) &&
      [a.faculty.profile.full_name, a.student.profile.full_name, a.course_code]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
  );
  return (
    <div className="space-y-5">
      <PeriodAdministration />
      <section className="border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Submission window
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">
              {activePeriod
                ? `${activePeriod.semester} ${activePeriod.school_year}`
                : "No active evaluation period"}
            </h2>
          </div>
          <Badge variant="outline">
            {activePeriod?.due_at ? "Deadline set" : "No deadline"}
          </Badge>
        </div>
        {activePeriod ? (
          <>
            <dl className="mt-4 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Opened</dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDate(activePeriod.opened_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Due</dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDate(activePeriod.due_at)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Submissions after the due date are still accepted and labeled{" "}
              <span className="font-semibold text-warning-foreground">
                Submitted late
              </span>
              .
            </p>
          </>
        ) : (
          <p className="mt-4 border-t border-border/70 pt-4 text-sm text-muted-foreground">
            Open a period to start receiving student evaluations.
          </p>
        )}
      </section>
      <section
        className="grid overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Evaluation summary"
      >
        {[
          [
            "Completion",
            `${summary.completion}%`,
            `${summary.submitted} submitted`,
          ],
          ["Submitted", summary.submitted, "Responses received"],
          ["Pending", summary.pending, "Awaiting response"],
          ["Overdue", summary.overdue, "Past the due date"],
        ].map(([label, value, detail], index) => (
          <div
            key={label}
            className={`p-4 ${index ? "border-t sm:border-l sm:border-t-0" : ""}`}
          >
            <p className="text-xs font-semibold text-muted-foreground">
              {label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">
              {value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          </div>
        ))}
      </section>
      <div className="flex flex-wrap items-end gap-3 border border-border bg-card p-4">
        <label className="text-sm">
          Period
          <select
            className="mt-1 block rounded border bg-background p-2"
            value={periodId}
            onChange={e => setPeriod(e.target.value)}
          >
            <option value="">Active period</option>
            {periods.data?.data.map(p => (
              <option key={p.id} value={p.id}>
                {p.semester} {p.school_year}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Status
          <select
            className="mt-1 block rounded border bg-background p-2"
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            {["", "Pending", "Overdue", "Submitted", "Submitted late"].map(
              s => (
                <option key={s} value={s}>
                  {s || "All statuses"}
                </option>
              )
            )}
          </select>
        </label>
        <label className="min-w-60 flex-1 text-sm">
          Search
          <span className="relative mt-1 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="w-full rounded border bg-background py-2 pl-9 pr-3"
              aria-label="Search assignments"
              placeholder="Student, faculty, or course"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </span>
        </label>
        {(status || search) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatus("");
              setSearch("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
      {monitor.error && <p role="alert">{monitor.error.message}</p>}
      <ContentTransition
        isLoading={monitor.isLoading}
        loading={<LoadingPanel label="Loading assignments…" />}
      >
        <div className="overflow-x-auto border bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {[
                  "Faculty",
                  "Student",
                  "Course",
                  "Status",
                  "Submitted",
                  "Actions",
                ].map(h => (
                  <th key={h} className="p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {rows.map(a => {
                  const payload = {
                    facultyId: a.faculty_id,
                    studentId: a.student_id,
                    periodId: monitor.data!.data.activePeriod!.id,
                  };
                  return (
                    <motion.tr
                      key={`${a.faculty_id}-${a.student_id}`}
                      variants={rowVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      layout
                      className="border-t"
                    >
                      <td className="p-3">{a.faculty.profile.full_name}</td>
                      <td className="p-3">{a.student.profile.full_name}</td>
                      <td className="p-3">{a.course_code || "—"}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={statusClasses[a.status]}
                        >
                          {a.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {formatDate(a.submittedAt)}
                      </td>
                      <td className="p-3">
                        {a.isSubmitted && a.formId ? (
                          <div className="flex flex-wrap gap-2">
                            <EvaluationResponseDialog formId={a.formId} />
                            <RemoveSubmission
                              formId={a.formId}
                              studentName={a.student.profile.full_name}
                            />
                          </div>
                        ) : (
                          <>
                            <AdminForm
                              title="Edit course"
                              path="/admin/assignments"
                              method="PATCH"
                              schema={assignmentSchema}
                              fields={[
                                {
                                  name: "courseCode",
                                  label: "Course code",
                                  value: a.course_code ?? "",
                                },
                              ]}
                              transform={v => ({ ...payload, ...v })}
                            />
                            <AdminForm
                              title="Remove assignment"
                              path="/admin/assignments"
                              method="DELETE"
                              schema={assignmentSchema}
                              fields={[]}
                              transform={() => payload}
                            />
                          </>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <p className="font-medium">No matching assignments</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Try another period, status, or search term.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ContentTransition>
    </div>
  );
}
