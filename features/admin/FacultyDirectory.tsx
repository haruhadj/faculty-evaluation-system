import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import {
  CredentialActions,
  DeleteAccount,
} from "@/features/admin/Administration";
import { PersonEditor } from "@/features/admin/PersonEditor";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  ContentTransition,
  rowVariants,
} from "@/components/motion/MotionPrimitives";
import { LoadingPanel } from "@/features/workspace/WorkspacePrimitives";

const pageSize = 25;

type FacultyProfile = {
  full_name: string;
  archived_at: string | null;
};

type Faculty = {
  id: string;
  employee_number: string;
  department: string;
  position: string;
  profile: FacultyProfile | FacultyProfile[];
};

type FacultyDirectoryResponse = {
  data: Faculty[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

type FacultyStatus = "all" | "active" | "archived";

const statusOptions: Array<{ value: FacultyStatus; label: string }> = [
  { value: "all", label: "All accounts" },
  { value: "active", label: "Active only" },
  { value: "archived", label: "Archived only" },
];

export function FacultyDirectory() {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<FacultyStatus>("all");
  const [page, setPage] = useState(1);

  const departments = useQuery<{ data: string[] }>({
    queryKey: ["admin", "faculty", "departments"],
    queryFn: () => api<{ data: string[] }>("/faculty/departments"),
  });
  const faculty = useQuery<FacultyDirectoryResponse>({
    queryKey: ["admin", "faculty", search, department, status, page],
    queryFn: () =>
      api<FacultyDirectoryResponse>(
        `/faculty?${buildFacultyQuery({ search, department, status, page })}`
      ),
  });

  const pagination = faculty.data?.pagination;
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

  function updateDepartment(value: string) {
    setDepartment(value);
    setPage(1);
  }

  function updateStatus(value: FacultyStatus) {
    setStatus(value);
    setPage(1);
  }

  if (faculty.error)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {faculty.error.message}
      </div>
    );

  return (
    <ContentTransition
      isLoading={faculty.isLoading}
      loading={<LoadingPanel label="Loading faculty from Supabase…" />}
    >
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
          <p className="text-[11px] font-semibold text-muted-foreground">
            {pagination?.total
              ? `Showing ${firstResult}–${lastResult} of ${pagination.total} faculty members`
              : "No faculty members match the current filters"}
          </p>
          <PersonEditor type="faculty" />
        </div>

        <div className="border border-border bg-card p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_180px]">
            <label className="relative block">
              <span className="sr-only">Search faculty</span>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
                size={16}
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={event => updateSearch(event.target.value)}
                placeholder="Search by name, department, or employee number…"
                className="h-11 w-full rounded-lg border border-input bg-muted pl-10 pr-3 text-[12px] font-semibold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
            </label>
            <label>
              <span className="sr-only">Filter by department</span>
              <select
                value={department}
                onChange={event => updateDepartment(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-muted px-3 text-[11px] font-bold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              >
                <option value="">All departments</option>
                {departments.data?.data.map(option => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by account status</span>
              <select
                value={status}
                onChange={event =>
                  updateStatus(event.target.value as FacultyStatus)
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

          {departments.data?.data.length ? (
            <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-border/70 pt-4">
              <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
                Browse by department
              </span>
              <button
                type="button"
                aria-pressed={!department}
                onClick={() => updateDepartment("")}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${!department ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-info hover:text-info"}`}
              >
                All
              </button>
              {departments.data.data.map(option => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={department === option}
                  onClick={() => updateDepartment(option)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${department === option ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-info hover:text-info"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left">
              <thead>
                <tr className="border-b border-border/70 bg-background text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                  {[
                    "Faculty member",
                    "Department",
                    "Position",
                    "Employee number",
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
                  {faculty.data?.data.map(person => {
                    const profile = unwrapProfile(person.profile);
                    return (
                      <motion.tr
                        key={person.id}
                        variants={rowVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        layout
                        className="border-b border-border/70 last:border-0"
                      >
                        <td className="px-5 py-4 text-[11px] font-extrabold text-foreground">
                          {profile.full_name}
                        </td>
                        <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                          {person.department}
                        </td>
                        <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                          {person.position}
                        </td>
                        <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                          {person.employee_number}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-extrabold ${profile.archived_at ? "bg-muted text-subtle" : "bg-success-muted text-success"}`}
                          >
                            {profile.archived_at ? "Archived" : "Active"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-2">
                            <PersonEditor
                              type="faculty"
                              id={person.id}
                              initialValues={{
                                fullName: profile.full_name,
                                employeeNumber: person.employee_number,
                                department: person.department,
                                position: person.position,
                              }}
                            />
                            <CredentialActions
                              id={person.id}
                              archived={Boolean(profile.archived_at)}
                            />
                            <DeleteAccount
                              id={person.id}
                              name={profile.full_name}
                            />
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
                {!faculty.data?.data.length && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-[12px] font-semibold text-subtle"
                    >
                      No faculty members match the current filters.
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
                disabled={page <= 1 || faculty.isFetching}
                onClick={() => setPage(current => current - 1)}
              >
                <ChevronLeft size={14} /> Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages || faculty.isFetching}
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

function buildFacultyQuery(filters: {
  search: string;
  department: string;
  status: FacultyStatus;
  page: number;
}) {
  const params = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(pageSize),
    status: filters.status,
  });
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.department) params.set("department", filters.department);
  return params.toString();
}

function unwrapProfile(profile: Faculty["profile"]): FacultyProfile {
  return Array.isArray(profile)
    ? (profile[0] ?? { full_name: "Unknown person", archived_at: null })
    : profile;
}
