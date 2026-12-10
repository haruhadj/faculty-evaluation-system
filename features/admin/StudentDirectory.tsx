import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  GraduationCap,
  Search,
  X,
} from "lucide-react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useState } from "react";
import { COLLEGE_COURSES, COLLEGE_YEAR_LEVELS } from "@shared/const";
import {
  CredentialActions,
  DeleteAccount,
} from "@/features/admin/Administration";
import { RosterCodes } from "./RosterCodes";
import { PersonEditor } from "@/features/admin/PersonEditor";
import { StudentImport } from "@/features/admin/StudentImport";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { rowVariants } from "@/components/motion/MotionPrimitives";
import {
  ErrorPanel,
  LoadingPanel,
} from "@/features/workspace/WorkspacePrimitives";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const pageSize = 25;
const allFilterValue = "__all_filter__";

type Student = {
  id: string;
  student_number: string;
  course: string;
  year_level: number;
  profile: {
    full_name: string;
    archived_at: string | null;
    activation_pending?: boolean;
    roster_managed?: boolean;
    session_version?: number;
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
  const settledSearch = useDebouncedValue(search);
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("");
  const [status, setStatus] = useState<StudentStatus>("all");
  const [page, setPage] = useState(1);

  const courses = useQuery<{ data: string[] }>({
    queryKey: ["admin", "students", "courses"],
    queryFn: () => api<{ data: string[] }>("/students/courses"),
  });
  const students = useQuery<StudentDirectoryResponse>({
    placeholderData: keepPreviousData,
    queryKey: [
      "admin",
      "students",
      settledSearch,
      course,
      yearLevel,
      status,
      page,
    ],
    queryFn: ({ signal }) =>
      api<StudentDirectoryResponse>(
        `/students?${buildStudentQuery({ search: settledSearch, course, yearLevel, status, page })}`,
        { signal }
      ),
  });

  const pagination = students.data?.pagination;
  const courseOptions = mergeCourseOptions(courses.data?.data);
  const hasActiveFilters = Boolean(
    search || course || yearLevel || status !== "all"
  );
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

  function clearFilters() {
    setSearch("");
    setCourse("");
    setYearLevel("");
    setStatus("all");
    setPage(1);
  }

  return (
    <>
      <section className="space-y-5">
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div className="flex gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-info-muted text-info">
                <GraduationCap size={21} aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-[22px] text-foreground">
                  College students
                </h2>
                <p className="mt-1 max-w-xl text-[12px] leading-5 text-muted-foreground">
                  Keep student records aligned with the college curriculum. All
                  programs use four year levels, from Year 1 to Year 4.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <StudentImport />
              <PersonEditor type="students" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-4 text-[11px] font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-2 text-foreground">
              <span
                className="size-2 rounded-full bg-success"
                aria-hidden="true"
              />
              {pagination?.total
                ? `Showing ${firstResult}–${lastResult} of ${pagination.total} student records`
                : "No matching student records"}
            </span>
            <span className="text-subtle">Curriculum range: Years 1–4</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <Filter className="mt-0.5 size-4 text-info" aria-hidden="true" />
              <div>
                <h2 className="text-[13px] font-extrabold text-foreground">
                  Filter student records
                </h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Search by identity, program, year, or account status.
                </p>
              </div>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 self-start text-[11px] font-bold text-info hover:text-primary sm:self-auto"
              >
                <X size={14} aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(210px,0.9fr)_150px_170px]">
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                Search
              </span>
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                  size={16}
                  aria-hidden="true"
                />
                <input
                  value={search}
                  onChange={event => updateSearch(event.target.value)}
                  placeholder="Search name or student number…"
                  className="h-11 w-full rounded-lg border border-input bg-muted pl-10 pr-3 text-[12px] font-semibold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
                />
              </div>
            </label>
            <div>
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                Program
              </span>
              <Select
                value={course || allFilterValue}
                onValueChange={value =>
                  updateCourse(value === allFilterValue ? "" : value)
                }
              >
                <SelectTrigger
                  aria-label="Filter by program"
                  className="h-11 w-full rounded-lg border-input bg-muted text-[11px] font-bold text-foreground"
                >
                  <SelectValue placeholder="All programs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allFilterValue}>All programs</SelectItem>
                  {courseOptions.map(option => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                Year level
              </span>
              <Select
                value={yearLevel || allFilterValue}
                onValueChange={value =>
                  updateYearLevel(value === allFilterValue ? "" : value)
                }
              >
                <SelectTrigger
                  aria-label="Filter by year level"
                  className="h-11 w-full rounded-lg border-input bg-muted text-[11px] font-bold text-foreground"
                >
                  <SelectValue placeholder="All year levels" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allFilterValue}>
                    All year levels
                  </SelectItem>
                  {COLLEGE_YEAR_LEVELS.map(level => (
                    <SelectItem key={level} value={String(level)}>
                      Year {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                Account status
              </span>
              <Select
                value={status}
                onValueChange={value => updateStatus(value as StudentStatus)}
              >
                <SelectTrigger
                  aria-label="Filter by account status"
                  className="h-11 w-full rounded-lg border-input bg-muted text-[11px] font-bold text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {students.error && (
          <ErrorPanel
            message={students.error.message}
            onRetry={() => void students.refetch()}
            retrying={students.isFetching}
          />
        )}
        {students.isLoading && <LoadingPanel label="Loading students…" />}
        <div
          aria-busy={students.isFetching}
          inert={
            students.isPlaceholderData ||
            search !== settledSearch ||
            Boolean(students.error)
          }
          className="overflow-hidden border border-border bg-card"
        >
          <p className="border-b border-border px-4 py-2 text-xs text-subtle lg:hidden">
            Scroll horizontally to see all columns and actions.
          </p>
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Student records"
          >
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
                      <td
                        className="max-w-[280px] px-5 py-4 text-[11px] font-semibold leading-4 text-muted-foreground"
                        title={student.course}
                      >
                        {student.course}
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        <span className="inline-flex rounded-full bg-info-muted px-2.5 py-1 text-[10px] font-extrabold text-info">
                          Year {student.year_level}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                        {student.student_number}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-extrabold ${student.profile.archived_at ? "bg-muted text-subtle" : "bg-success-muted text-success"}`}
                        >
                          {student.profile.archived_at
                            ? "Archived"
                            : student.profile.activation_pending
                              ? "First sign-in pending"
                              : "Active"}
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
                          {student.profile.roster_managed &&
                            !student.profile.archived_at &&
                            (!student.profile.activation_pending ||
                              (student.profile.session_version ?? 0) > 0) && (
                              <RosterCodes
                                ids={[student.id]}
                                recovery={!student.profile.activation_pending}
                              />
                            )}
                          {!student.profile.roster_managed && (
                            <CredentialActions
                              id={student.id}
                              archived={Boolean(student.profile.archived_at)}
                              compact
                              allowEmailChange={false}
                            />
                          )}
                          <DeleteAccount
                            id={student.id}
                            name={student.profile.full_name}
                          />
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {!students.isLoading &&
                  !students.error &&
                  !students.data?.data.length && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-[12px] font-semibold text-subtle"
                      >
                        <p>No students match the current filters.</p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-2 font-bold text-info hover:text-primary"
                          >
                            Clear filters and show all students
                          </button>
                        )}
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
    </>
  );
}

function mergeCourseOptions(existingCourses: string[] | undefined) {
  return [...new Set([...COLLEGE_COURSES, ...(existingCourses ?? [])])];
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
