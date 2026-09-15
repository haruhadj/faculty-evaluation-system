import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { assignmentSchema } from "@shared/schemas";
import { api } from "@/lib/api";
import { AdminForm, PeriodAdministration } from "./Administration";
import {
  ContentTransition,
  rowVariants,
} from "@/components/motion/MotionPrimitives";
import { LoadingPanel } from "@/features/workspace/WorkspacePrimitives";

type Assignment = {
  faculty_id: string;
  student_id: string;
  course_code: string | null;
  isSubmitted: boolean;
  status: string;
  faculty: { profile: { full_name: string } };
  student: { profile: { full_name: string } };
};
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
          activePeriod: { id: string } | null;
          assignments: Assignment[];
        };
      }>(`/evaluations/monitor${periodId ? `?periodId=${periodId}` : ""}`),
  });
  const rows =
    monitor.data?.data.assignments.filter(
      a =>
        (!status || a.status === status) &&
        [
          a.faculty.profile.full_name,
          a.student.profile.full_name,
          a.course_code,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase())
    ) ?? [];
  return (
    <div className="space-y-5">
      <PeriodAdministration />
      <div className="flex flex-wrap gap-3">
        <label>
          Period{" "}
          <select
            className="border bg-background p-2"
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
        <label>
          Status{" "}
          <select
            className="border bg-background p-2"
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
        <input
          className="border bg-background p-2"
          aria-label="Search assignments"
          placeholder="Search assignments"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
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
                {["Faculty", "Student", "Course", "Status", "Actions"].map(
                  h => (
                    <th key={h} className="p-3">
                      {h}
                    </th>
                  )
                )}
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
                      <td className="p-3">{a.status}</td>
                      <td className="flex gap-2 p-3">
                        {!a.isSubmitted && (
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
                  <td colSpan={5} className="p-6 text-center">
                    No matching assignments.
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
