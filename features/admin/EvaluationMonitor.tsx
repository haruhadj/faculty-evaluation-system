import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Search, RotateCcw } from "lucide-react";
import { assignmentSchema, resetSubmissionSchema } from "@shared/schemas";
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

function ResetSubmission({
  formId,
  studentName,
}: {
  formId: string;
  studentName: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<
    | "technical_issue"
    | "accidental_submission"
    | "student_requested_reset"
    | "authorized_test_reset"
    | "administrative_correction"
  >("technical_issue");
  const cache = useQueryClient();
  const removal = useMutation({
    mutationFn: () =>
      api(`/evaluations/${formId}/reset`, {
        method: "POST",
        body: JSON.stringify(
          resetSubmissionSchema.parse({ reason_category: reason })
        ),
      }),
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
          aria-label={`Reset ${studentName}'s submission`}
          title="Reset submission"
        >
          <RotateCcw />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset this submission?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes {studentName}&apos;s submitted response and returns the
            assignment to pending. The category is recorded; response content is
            not.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <label className="block text-sm">
          Reason category
          <select
            value={reason}
            onChange={event => setReason(event.target.value as typeof reason)}
            className="mt-1 w-full rounded border bg-background p-2"
          >
            <option value="technical_issue">Technical issue</option>
            <option value="accidental_submission">Accidental submission</option>
            <option value="student_requested_reset">
              Student-requested reset
            </option>
            <option value="authorized_test_reset">Authorized test reset</option>
            <option value="administrative_correction">
              Administrative correction
            </option>
          </select>
        </label>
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
            {removal.isPending ? "Resetting…" : "Reset submission"}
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
                            <ResetSubmission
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
