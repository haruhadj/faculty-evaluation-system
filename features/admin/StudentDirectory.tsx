import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import {
  CredentialActions,
  DeleteAccount,
} from "@/features/admin/Administration";
import { PersonEditor } from "@/features/admin/PersonEditor";
import { StudentImport } from "@/features/admin/StudentImport";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  ContentTransition,
  rowVariants,
} from "@/components/motion/MotionPrimitives";
import { LoadingPanel } from "@/features/workspace/WorkspacePrimitives";

const pageSize = 25;

type Student = {
  id: string;
  student_number: string;
  course: string;
  year_level: number;
  profile: {
    full_name: string;
    archived_at: string | null;
  };
};

type StudentDirectoryResponse = {
  data: Student[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

type StudentStatus = "all" | "active" | "archived";

const statusOptions: Array<{ value: StudentStatus; label: string }> = [
  { value: "all", label: "All accounts" },
  { value: "active", label: "Active only" },
  { value: "archived", label: "Archived only" },
];

export function StudentDirectory() {
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("");
  const [status, setStatus] = useState<StudentStatus>("all");
  const [page, setPage] = useState(1);

  const courses = useQuery<{ data: string[] }>({
    queryKey: ["admin", "students", "courses"],
    queryFn: () => api<{ data: string[] }>("/students/courses"),
  });
  const students = useQuery<StudentDirectoryResponse>({
    queryKey: ["admin", "students", search, course, yearLevel, status, page],
    queryFn: () =>
      api<StudentDirectoryResponse>(
        `/students?${buildStudentQuery({ search, course, yearLevel, status, page })}`
      ),
  });

  const pagination = students.data?.pagination;
  const firstResult = pagination?.total
    ? (pagination.page - 1) * pagination.pageSize + 1
    : 0;
  const lastResult = pagination
    ? Math.min(pagination.page * pagination.pageSize, pagination.total)
    : 0;

  function updateSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function updateCourse(value: string) {
    setCourse(value);
    setPage(1);
  }

  function updateYearLevel(value: string) {
    setYearLevel(value);
    setPage(1);
  }

  function updateStatus(value: StudentStatus) {
    setStatus(value);
    setPage(1);
  }

  if (students.error)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {students.error.message}
      </div>
    );

  return (
    <ContentTransition
      isLoading={students.isLoading}
      loading={<LoadingPanel label="Loading students from Supabase…" />}
    >
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
          <p className="text-[11px] font-semibold text-muted-foreground">
            {pagination?.total
              ? `Showing ${firstResult}–${lastResult} of ${pagination.total} students`
              : "No students match the current filters"}
          </p>
          <div className="flex flex-wrap gap-2">
            <StudentImport />
            <PersonEditor type="students" />
          </div>
        </div>

        <div className="border border-border bg-card p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_150px_180px]">
            <label className="relative block">
              <span className="sr-only">Search students</span>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                size={16}
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={event => updateSearch(event.target.value)}
                placeholder="Search by name, course, or student number…"
                className="h-11 w-full rounded-lg border border-input bg-muted pl-10 pr-3 text-[12px] font-semibold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
            </label>
            <label>
              <span className="sr-only">Filter by course</span>
              <select
                value={course}
                onChange={event => updateCourse(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-muted px-3 text-[11px] font-bold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              >
                <option value="">All courses</option>
                {courses.data?.data.map(option => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by year level</span>
              <select
                value={yearLevel}
                onChange={event => updateYearLevel(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-muted px-3 text-[11px] font-bold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              >
                <option value="">All year levels</option>
                {[1, 2, 3, 4, 5, 6].map(level => (
                  <option key={level} value={level}>
                    Year {level}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by account status</span>
              <select
                value={status}
                onChange={event =>
                  updateStatus(event.target.value as StudentStatus)
                }
                className="h-11 w-full rounded-lg border border-input bg-muted px-3 text-[11px] font-bold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              >
                {statusOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {courses.data?.data.length ? (
            <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-border/70 pt-4">
              <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
                Browse by course
              </span>
              <button
                type="button"
                aria-pressed={!course}
                onClick={() => updateCourse("")}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${!course ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-info hover:text-info"}`}
              >
                All
              </button>
              {courses.data.data.map(option => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={course === option}
                  onClick={() => updateCourse(option)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${course === option ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-info hover:text-info"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left">
              <thead>
                <tr className="border-b border-border/70 bg-background text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                  {[
                    "Student",
                    "Course",
                    "Year level",
                    "Student number",
                    "Status",
                    "Actions",
                  ].map(header => (
                    <th key={header} className="px-5 py-4">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {students.data?.data.map(student => (
                    <motion.tr
                      key={student.id}
                      variants={rowVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      layout
                      className="border-b border-border/70 last:border-0"
                    >
                      <td className="px-5 py-4 text-[11px] font-extrabold text-foreground">
                        {student.profile.full_name}
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        {student.course}
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        Year {student.year_level}
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        {student.student_number}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-extrabold ${student.profile.archived_at ? "bg-muted text-subtle" : "bg-success-muted text-success"}`}
                        >
                          {student.profile.archived_at ? "Archived" : "Active"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex gap-2">
                          <PersonEditor
                            type="students"
                            id={student.id}
                            initialValues={{
                              fullName: student.profile.full_name,
                              studentNumber: student.student_number,
                              course: student.course,
                              yearLevel: String(student.year_level),
                            }}
                          />
                          <CredentialActions
                            id={student.id}
                            archived={Boolean(student.profile.archived_at)}
                          />
                          <DeleteAccount
                            id={student.id}
                            name={student.profile.full_name}
                          />
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {!students.data?.data.length && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-[12px] font-semibold text-subtle"
                    >
                      No students match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {pagination && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-semibold text-subtle">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || students.isFetching}
                onClick={() => setPage(current => current - 1)}
              >
                <ChevronLeft size={14} /> Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages || students.isFetching}
                onClick={() => setPage(current => current + 1)}
              >
                Next <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </section>
    </ContentTransition>
  );
}

function buildStudentQuery(filters: {
  search: string;
  course: string;
  yearLevel: string;
  status: StudentStatus;
  page: number;
}) {
  const params = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(pageSize),
    status: filters.status,
  });
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.course) params.set("course", filters.course);
  if (filters.yearLevel) params.set("yearLevel", filters.yearLevel);
  return params.toString();
}
