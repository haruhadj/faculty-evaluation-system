import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Archive,
  KeyRound,
  Mail,
  MoreHorizontal,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  periodSchema,
  assignmentSchema,
  bulkAssignmentSchema,
  createFacultySchema,
  emailSchema,
  passwordSchema,
} from "@shared/schemas";
import { COLLEGE_COURSES, COLLEGE_YEAR_LEVELS } from "@shared/const";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Account = {
  id: string;
  full_name: string;
  role: string;
  archived_at: string | null;
  email: string | null;
  google_linked_email: string | null;
  last_sign_in_at: string | null;
  password_change_required: boolean;
  access_state:
    | "archived"
    | "password_change_required"
    | "active"
    | "invitation_pending"
    | "admin_provisioned_never_signed_in";
};
type Period = {
  id: string;
  school_year: string;
  semester: string;
  state: "draft" | "open" | "frozen" | "closed";
  is_active: boolean;
  opened_at: string | null;
  due_at: string | null;
};
type Field = {
  name: string;
  label: string;
  value?: string;
  type?: string;
  autoComplete?: string;
  options?: { value: string; label: string }[];
};

function formatPeriodDate(value: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function AdminForm({
  title,
  path,
  fields,
  schema,
  method = "POST",
  transform = value => value,
  description = "Review the details before saving.",
  trigger,
  dialogOpen,
  onDialogOpenChange,
  renderTrigger = true,
}: {
  title: string;
  path: string;
  fields: Field[];
  schema: z.ZodType;
  method?: string;
  transform?: (value: Record<string, string>) => unknown;
  description?: string;
  trigger?: React.ReactNode;
  dialogOpen?: boolean;
  onDialogOpenChange?: (open: boolean) => void;
  renderTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = dialogOpen ?? internalOpen;
  const setOpen = onDialogOpenChange ?? setInternalOpen;
  const [validation, setValidation] = useState("");
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (data: unknown) =>
      api(path, { method, body: JSON.stringify(data) }),
    onSuccess: async () => {
      await cache.invalidateQueries();
      setOpen(false);
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!save.isPending) {
          setOpen(next);
          save.reset();
          setValidation("");
        }
      }}
    >
      {renderTrigger && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button size="sm" variant="outline">
              {title}
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault();
            if (save.isPending) return;
            const values = Object.fromEntries(
              new FormData(event.currentTarget)
            ) as Record<string, string>;
            const result = schema.safeParse(transform(values));
            if (!result.success) {
              setValidation(
                result.error.issues
                  .map(e => `${e.path.join(".")}: ${e.message}`)
                  .join("; ")
              );
              return;
            }
            setValidation("");
            save.mutate(result.data);
          }}
        >
          <fieldset disabled={save.isPending} className="space-y-3">
            {fields.map(field => (
              <label key={field.name} className="block text-sm">
                {field.label}
                {field.options ? (
                  <select
                    name={field.name}
                    defaultValue={field.value}
                    className="mt-1 w-full rounded border bg-background p-2"
                  >
                    {field.options.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "password" ? (
                  <PasswordInput
                    name={field.name}
                    defaultValue={field.value}
                    autoComplete={field.autoComplete ?? "new-password"}
                    className="mt-1 w-full rounded border bg-background p-2"
                  />
                ) : (
                  <input
                    name={field.name}
                    type={field.type ?? "text"}
                    defaultValue={field.value}
                    autoComplete={field.autoComplete}
                    className="mt-1 w-full rounded border bg-background p-2"
                  />
                )}
              </label>
            ))}
          </fieldset>
          {(validation || save.error) && (
            <p role="alert" className="text-sm text-destructive">
              {validation || save.error?.message}
            </p>
          )}
          <Button disabled={save.isPending} type="submit">
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteAccount({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api(`/admin/accounts/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await cache.invalidateQueries();
      setOpen(false);
    },
  });
  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (mutation.isPending) return;
        setOpen(next);
        if (!next) mutation.reset();
      }}
    >
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive" aria-label={`Delete ${name}`}>
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name} permanently?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the account, sign-in identity, academic
            records, assignments, evaluations, and evaluation history. This
            action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={mutation.isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event => {
              event.preventDefault();
              mutation.mutate();
            }}
          >
            {mutation.isPending ? "Deleting…" : "Delete permanently"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ArchiveAccount({
  id,
  name,
  archived,
}: {
  id: string;
  name: string;
  archived: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const action = archived ? "Restore" : "Archive";
  const mutation = useMutation({
    mutationFn: () =>
      api(`/admin/accounts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ archived: !archived }),
      }),
    onSuccess: async () => {
      await cache.invalidateQueries();
      setOpen(false);
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (mutation.isPending) return;
        setOpen(next);
        if (!next) mutation.reset();
      }}
    >
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`${action} ${name}`}>
          {archived ? (
            <RotateCcw className="size-4" />
          ) : (
            <Archive className="size-4" />
          )}
          {action}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {action} {name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {archived
              ? "This restores the account so the person can sign in and participate again."
              : "This immediately blocks sign-in while preserving assignments and evaluation history."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={mutation.isPending}
            onClick={event => {
              event.preventDefault();
              mutation.mutate();
            }}
          >
            {mutation.isPending ? `${action}ing…` : action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function CredentialActions({
  id,
  email,
  name,
  role,
  archived = false,
  compact = false,
}: {
  id: string;
  email?: string | null;
  name?: string;
  role?: string;
  archived?: boolean;
  compact?: boolean;
}) {
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);

  if (archived) return null;

  if (compact) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="More account actions"
              title="More account actions"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Account actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setResetPasswordOpen(true)}>
              <KeyRound className="size-4" />
              Reset password
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setChangeEmailOpen(true)}>
              <Mail className="size-4" />
              Change email
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AdminForm
          title="Reset password"
          path={`/admin/accounts/${id}/password`}
          method="PATCH"
          fields={[
            {
              name: "password",
              label: "New password",
              type: "password",
              autoComplete: "new-password",
            },
          ]}
          schema={passwordSchema}
          description="Set a temporary password. The user must choose a new password when they sign in."
          dialogOpen={resetPasswordOpen}
          onDialogOpenChange={setResetPasswordOpen}
          renderTrigger={false}
        />
        <AdminForm
          title="Change email"
          path={`/admin/accounts/${id}/email`}
          method="PATCH"
          fields={[
            {
              name: "email",
              label: "New email address",
              type: "email",
              autoComplete: "email",
              value: email ?? "",
            },
            {
              name: "confirmEmail",
              label: "Enter new email again",
              type: "email",
              autoComplete: "off",
            },
          ]}
          schema={emailSchema}
          description={`Changing ${name ?? "this account"}${role ? ` (${role})` : ""}'s email immediately changes their sign-in and recovery destination. This does not verify mailbox ownership.`}
          dialogOpen={changeEmailOpen}
          onDialogOpenChange={setChangeEmailOpen}
          renderTrigger={false}
        />
      </>
    );
  }

  return (
    <>
      <AdminForm
        title="Reset password"
        path={`/admin/accounts/${id}/password`}
        method="PATCH"
        fields={[
          {
            name: "password",
            label: "New password",
            type: "password",
            autoComplete: "new-password",
          },
        ]}
        schema={passwordSchema}
        description="Set a temporary password. The user must choose a new password when they sign in."
      />
      <AdminForm
        title="Change email"
        path={`/admin/accounts/${id}/email`}
        method="PATCH"
        fields={[
          {
            name: "email",
            label: "New email address",
            type: "email",
            autoComplete: "email",
            value: email ?? "",
          },
          {
            name: "confirmEmail",
            label: "Enter new email again",
            type: "email",
            autoComplete: "off",
          },
        ]}
        schema={emailSchema}
        description={`Changing ${name ?? "this account"}${role ? ` (${role})` : ""}'s email immediately changes their sign-in and recovery destination. This does not verify mailbox ownership.`}
      />
    </>
  );
}

export function PeriodAdministration() {
  const periods = useQuery({
    queryKey: ["admin", "periods"],
    queryFn: () => api<{ data: Period[] }>("/evaluation-periods"),
  });
  const accounts = useQuery({
    queryKey: ["admin", "accounts"],
    queryFn: () => api<{ data: Account[] }>("/admin/accounts"),
  });
  const courses = useQuery<{ data: string[] }>({
    queryKey: ["admin", "students", "courses"],
    queryFn: () => api<{ data: string[] }>("/students/courses"),
  });
  const courseOptions = [
    ...new Set([...COLLEGE_COURSES, ...(courses.data?.data ?? [])]),
  ];
  const fields = (p?: Period): Field[] => [
    { name: "schoolYear", label: "School year", value: p?.school_year },
    { name: "semester", label: "Semester", value: p?.semester },
    {
      name: "state",
      label: "Status",
      value: p?.state ?? "draft",
      options: [
        { value: "draft", label: "Draft" },
        { value: "open", label: "Open" },
        { value: "frozen", label: "Frozen — no submissions or reports" },
        { value: "closed", label: "Closed — eligible reports released" },
      ],
    },
    {
      name: "dueAt",
      label: "Due date (optional, your local time)",
      type: "datetime-local",
      value: p?.due_at
        ? new Date(
            new Date(p.due_at).getTime() -
              new Date(p.due_at).getTimezoneOffset() * 60000
          )
            .toISOString()
            .slice(0, 16)
        : "",
    },
  ];
  const convert = (v: Record<string, string>) => ({
    ...v,
    dueAt: v.dueAt ? new Date(v.dueAt).toISOString() : null,
  });
  const people = accounts.data?.data.filter(p => !p.archived_at) ?? [];
  return (
    <section className="space-y-4 rounded border bg-card p-5">
      <h2 className="font-semibold">Evaluation setup</h2>
      <p className="text-sm text-muted-foreground">
        Opening a period freezes its questionnaire. Close the current period
        before opening another.
      </p>
      {(periods.error || accounts.error) && (
        <p role="alert">{periods.error?.message ?? accounts.error?.message}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <AdminForm
          title="Add period"
          path="/admin/periods"
          fields={fields()}
          schema={periodSchema}
          transform={convert}
        />
        {periods.data && accounts.data && (
          <>
            <AdminForm
              title="Add assignment"
              path="/admin/assignments"
              schema={assignmentSchema}
              fields={[
                {
                  name: "periodId",
                  label: "Period",
                  options: periods.data.data.map(p => ({
                    value: p.id,
                    label: `${p.semester} ${p.school_year}`,
                  })),
                },
                {
                  name: "facultyId",
                  label: "Faculty",
                  options: people
                    .filter(p => p.role === "faculty")
                    .map(p => ({ value: p.id, label: p.full_name })),
                },
                {
                  name: "studentId",
                  label: "Student",
                  options: people
                    .filter(p => p.role === "student")
                    .map(p => ({ value: p.id, label: p.full_name })),
                },
                { name: "courseCode", label: "Course code" },
              ]}
            />
            <AdminForm
              title="Assign matching students"
              path="/admin/assignment-rules"
              schema={bulkAssignmentSchema}
              description="Assign every active student matching the optional program and Year 1–4 filters. New matching students will be assigned automatically while this period is open."
              fields={[
                {
                  name: "periodId",
                  label: "Open period",
                  options: periods.data.data
                    .filter(p => p.is_active)
                    .map(p => ({
                      value: p.id,
                      label: `${p.semester} ${p.school_year}`,
                    })),
                },
                {
                  name: "facultyId",
                  label: "Faculty",
                  options: people
                    .filter(p => p.role === "faculty")
                    .map(p => ({ value: p.id, label: p.full_name })),
                },
                {
                  name: "studentCourse",
                  label: "Student program (optional)",
                  options: [
                    { value: "", label: "All programs" },
                    ...courseOptions.map(course => ({
                      value: course,
                      label: course,
                    })),
                  ],
                },
                {
                  name: "yearLevel",
                  label: "Year level (optional)",
                  options: [
                    { value: "", label: "All year levels" },
                    ...COLLEGE_YEAR_LEVELS.map(level => ({
                      value: String(level),
                      label: `Year ${level}`,
                    })),
                  ],
                },
                { name: "courseCode", label: "Faculty course code (optional)" },
              ]}
              transform={values => ({
                ...values,
                studentCourse: values.studentCourse || undefined,
                yearLevel: values.yearLevel || undefined,
                courseCode: values.courseCode || undefined,
              })}
            />
          </>
        )}
      </div>
      <ul className="divide-y">
        {periods.data?.data.map(p => (
          <li
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <div>
              <p>
                {p.semester} {p.school_year} · {p.state}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Submission window: {formatPeriodDate(p.opened_at)} →{" "}
                {p.due_at ? formatPeriodDate(p.due_at) : "No deadline"}
              </p>
            </div>
            <AdminForm
              title="Edit period"
              path={`/admin/periods/${p.id}`}
              method="PATCH"
              fields={fields(p)}
              schema={periodSchema}
              transform={convert}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RecentActivity() {
  const result = useQuery({
    queryKey: ["admin", "activity"],
    queryFn: () =>
      api<{
        data: {
          id: string;
          actor_name: string;
          target_name: string | null;
          reason_category: string | null;
          entity: string;
          action: string;
          created_at: string;
        }[];
      }>("/admin/activity"),
  });
  return (
    <section className="mt-6 border bg-card p-5">
      <h2 className="font-semibold">Recent activity</h2>
      {result.error ? (
        <p role="alert">{result.error.message}</p>
      ) : result.isLoading ? (
        <p>Loading activity…</p>
      ) : (
        <ul className="mt-3 divide-y text-sm">
          {result.data?.data.length === 0 && <li>No activity recorded yet.</li>}
          {result.data?.data.map(a => (
            <li className="flex justify-between gap-4 py-2" key={a.id}>
              <span>
                {a.actor_name} · {a.action.replaceAll("_", " ").toLowerCase()}
                {a.target_name ? ` · ${a.target_name}` : ""}
                {a.reason_category
                  ? ` · ${a.reason_category.replaceAll("_", " ")}`
                  : ""}
              </span>
              <time>{new Date(a.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReportingControl() {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const control = useQuery({
    queryKey: ["admin", "reporting-control"],
    queryFn: () =>
      api<{ data: { reports_enabled: boolean; updated_at: string } }>(
        "/admin/reporting-control"
      ),
  });
  const update = useMutation({
    mutationFn: (reportsEnabled: boolean) =>
      api<{ data: { reports_enabled: boolean; updated_at: string } }>(
        "/admin/reporting-control",
        { method: "PATCH", body: JSON.stringify({ reportsEnabled }) }
      ),
    onSuccess: () => {
      setConfirmOpen(false);
      queryClient.invalidateQueries({
        queryKey: ["admin", "reporting-control"],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "activity"] });
    },
  });
  const enabled = control.data?.data.reports_enabled;

  return (
    <section
      className="mt-6 border bg-card p-5"
      aria-labelledby="reporting-control-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2
            id="reporting-control-title"
            className="flex items-center gap-2 font-semibold"
          >
            <ShieldAlert className="size-4" aria-hidden="true" />
            Reporting emergency control
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {enabled === false
              ? "Reports and exports are disabled. Evaluation submissions are unaffected."
              : enabled === true
                ? "Reports and exports are available."
                : "Reporting availability has not been confirmed."}
          </p>
        </div>
        {control.error ? (
          <p role="alert" className="text-sm">
            {control.error.message}
          </p>
        ) : enabled === undefined ? (
          <p className="text-sm text-muted-foreground">Checking status…</p>
        ) : (
          <AlertDialog
            open={confirmOpen}
            onOpenChange={value => {
              if (!update.isPending) {
                setConfirmOpen(value);
                if (value) update.reset();
              }
            }}
          >
            <AlertDialogTrigger asChild>
              <Button
                variant={enabled ? "destructive" : "default"}
                disabled={update.isPending}
              >
                {enabled
                  ? "Disable reports and exports"
                  : "Enable reports and exports"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {enabled
                    ? "Disable reports and exports?"
                    : "Enable reports and exports?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {enabled
                    ? "Use this when a confidentiality issue is suspected. It does not stop evaluation submissions; freeze the affected period separately."
                    : "Only re-enable reporting after the issue has been reviewed and the required checks have passed."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {update.error && <p role="alert">{update.error.message}</p>}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={update.isPending}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={update.isPending}
                  onClick={event => {
                    event.preventDefault();
                    update.mutate(!enabled);
                  }}
                >
                  {update.isPending ? "Saving…" : "Confirm"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </section>
  );
}

export function AccountAdministration() {
  const accounts = useQuery({
    queryKey: ["admin", "accounts"],
    queryFn: () => api<{ data: Account[] }>("/admin/accounts"),
  });
  return (
    <details className="mt-6 border bg-card p-5">
      <summary className="cursor-pointer font-semibold">
        User account administration
      </summary>
      <div className="mt-4 space-y-3">
        <AdminForm
          title="Add administrator"
          path="/admin/create-administrator"
          schema={createFacultySchema.pick({ fullName: true, email: true })}
          fields={[
            { name: "fullName", label: "Full name" },
            { name: "email", label: "Email for invitation", type: "email" },
          ]}
        />
        <p className="text-sm text-muted-foreground">
          Creating an administrator sends an invitation. Archive blocks access
          while preserving history; Delete permanently removes the account and
          its related records.
        </p>
        {accounts.error && <p role="alert">{accounts.error.message}</p>}
        <ul className="divide-y">
          {accounts.data?.data.map(account => (
            <li
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <span>
                <span className="font-semibold">{account.full_name}</span>{" "}
                <span className="text-muted-foreground">
                  · {account.role} · {account.email ?? "No email"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {
                    {
                      archived: "Archived",
                      password_change_required: "Password change required",
                      active: "Active",
                      invitation_pending: "Invitation pending",
                      admin_provisioned_never_signed_in:
                        "Admin-provisioned — never signed in",
                    }[account.access_state]
                  }
                </span>
                {account.google_linked_email &&
                  account.google_linked_email.toLowerCase() !==
                    account.email?.toLowerCase() && (
                    <span className="block text-xs text-muted-foreground">
                      Google linked — different address
                    </span>
                  )}
              </span>
              <div className="flex flex-wrap justify-end gap-2">
                <CredentialActions
                  id={account.id}
                  email={account.email}
                  name={account.full_name}
                  role={account.role}
                  archived={Boolean(account.archived_at)}
                />
                <ArchiveAccount
                  id={account.id}
                  name={account.full_name}
                  archived={Boolean(account.archived_at)}
                />
                <DeleteAccount id={account.id} name={account.full_name} />
                {!account.archived_at && !account.last_sign_in_at && (
                  <AdminForm
                    title="Resend invitation"
                    path={`/admin/accounts/${account.id}/invitation`}
                    fields={[]}
                    schema={z.object({})}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
