import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  UserRound,
  Search,
  X,
} from "lucide-react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useState } from "react";
import {
  CredentialActions,
  DeleteAccount,
} from "@/features/admin/Administration";
import { RosterCodes } from "./RosterCodes";
import { PersonEditor } from "@/features/admin/PersonEditor";
import { FACULTY_PROGRAMS } from "@shared/const";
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

type FacultyProfile = {
  full_name: string;
  archived_at: string | null;
  activation_pending?: boolean;
  roster_managed?: boolean;
};

type Faculty = {
  id: string;
  employee_number: string;
  department: string;
  position: string;
  programs: string[];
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
  const settledSearch = useDebouncedValue(search);
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<FacultyStatus>("all");
  const [page, setPage] = useState(1);

  const departments = useQuery<{ data: string[] }>({
    queryKey: ["admin", "faculty", "departments"],
    queryFn: () => api<{ data: string[] }>("/faculty/departments"),
  });
  const faculty = useQuery<FacultyDirectoryResponse>({
    placeholderData: keepPreviousData,
    queryKey: ["admin", "faculty", settledSearch, department, status, page],
    queryFn: ({ signal }) =>
      api<FacultyDirectoryResponse>(
        `/faculty?${buildFacultyQuery({ search: settledSearch, department, status, page })}`,
        { signal }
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

  function clearFilters() {
    setSearch("");
    setDepartment("");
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
                <UserRound size={21} aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-[22px] text-foreground">
                  Faculty members
                </h2>
                <p className="mt-1 max-w-xl text-[12px] leading-5 text-muted-foreground">
                  Maintain teaching profiles used for assignments, evaluations,
                  and performance reports.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <PersonEditor type="faculty" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-4 text-[11px] font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-2 text-foreground">
              <span
                className="size-2 rounded-full bg-success"
                aria-hidden="true"
              />
              {pagination?.total
                ? `Showing ${firstResult}–${lastResult} of ${pagination.total} faculty members`
                : "No matching faculty records"}
            </span>
            <span className="text-subtle">
              Use department and account status to narrow the list.
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <Filter className="mt-0.5 size-4 text-info" aria-hidden="true" />
              <div>
                <h2 className="text-[13px] font-extrabold text-foreground">
                  Filter faculty records
                </h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Search by identity, department, or account status.
                </p>
              </div>
            </div>
            {(search || department || status !== "all") && (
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
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(210px,0.9fr)_170px]">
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
                  placeholder="Search name or employee number…"
                  className="h-11 w-full rounded-lg border border-input bg-muted pl-10 pr-3 text-[12px] font-semibold text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
                />
              </div>
            </label>
            <div>
              <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                Department
              </span>
              <Select
                value={department || allFilterValue}
                onValueChange={value =>
                  updateDepartment(value === allFilterValue ? "" : value)
                }
              >
                <SelectTrigger
                  aria-label="Filter by department"
                  className="h-11 w-full border-input bg-muted text-[11px] font-bold text-foreground"
                >
                  <SelectValue placeholder="All departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allFilterValue}>
                    All departments
                  </SelectItem>
                  {departments.data?.data.map(option => (
                    <SelectItem key={option} value={option}>
                      {option}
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
                onValueChange={value => updateStatus(value as FacultyStatus)}
              >
                <SelectTrigger
                  aria-label="Filter by account status"
                  className="h-11 w-full border-input bg-muted text-[11px] font-bold text-foreground"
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

        {faculty.error && (
          <ErrorPanel
            message={faculty.error.message}
            onRetry={() => void faculty.refetch()}
            retrying={faculty.isFetching}
          />
        )}
        {faculty.isLoading && <LoadingPanel label="Loading faculty…" />}
        <div
          aria-busy={faculty.isFetching}
          inert={
            faculty.isPlaceholderData ||
            search !== settledSearch ||
            Boolean(faculty.error)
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
            aria-label="Faculty records"
          >
            <table className="w-full min-w-[1200px] text-left">
              <thead>
                <tr className="border-b border-border/70 bg-background text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                  {[
                    "Faculty member",
                    "Department",
                    "Position",
                    "Programs taught",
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
                        <td
                          className="max-w-[230px] px-5 py-4 text-[11px] font-semibold leading-4 text-muted-foreground"
                          title={person.department}
                        >
                          {person.department}
                        </td>
                        <td
                          className="max-w-[190px] px-5 py-4 text-[11px] font-semibold leading-4 text-muted-foreground"
                          title={person.position}
                        >
                          {person.position}
                        </td>
                        <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                          {person.programs.length
                            ? FACULTY_PROGRAMS.filter(program =>
                                person.programs.includes(program)
                              ).join(", ")
                            : "Not set"}
                        </td>
                        <td className="px-5 py-4 text-[11px] font-semibold text-muted-foreground">
                          {person.employee_number}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-extrabold ${profile.archived_at ? "bg-muted text-subtle" : "bg-success-muted text-success"}`}
                          >
                            {profile.archived_at
                              ? "Archived"
                              : profile.activation_pending
                                ? "Awaiting activation"
                                : "Active"}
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
                                programs: person.programs,
                              }}
                            />
                            {profile.roster_managed && !profile.archived_at && (
                              <RosterCodes
                                ids={[person.id]}
                                recovery={!profile.activation_pending}
                              />
                            )}
                            {!profile.roster_managed && (
                              <CredentialActions
                                id={person.id}
                                archived={Boolean(profile.archived_at)}
                                compact
                                allowEmailChange={false}
                              />
                            )}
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
                {!faculty.isLoading &&
                  !faculty.error &&
                  !faculty.data?.data.length && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-[12px] font-semibold text-subtle"
                      >
                        <p>No faculty members match the current filters.</p>
                        {(search || department || status !== "all") && (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-2 font-bold text-info hover:text-primary"
                          >
                            Clear filters and show all faculty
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
    </>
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
