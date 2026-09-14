import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  periodSchema,
  assignmentSchema,
  createFacultySchema,
  passwordSchema,
} from "@shared/schemas";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Account = {
  id: string;
  full_name: string;
  role: string;
  archived_at: string | null;
};
type Period = {
  id: string;
  school_year: string;
  semester: string;
  is_active: boolean;
  due_at: string | null;
};
type Field = {
  name: string;
  label: string;
  value?: string;
  type?: string;
  options?: { value: string; label: string }[];
};

export function AdminForm({
  title,
  path,
  fields,
  schema,
  method = "POST",
  transform = value => value,
}: {
  title: string;
  path: string;
  fields: Field[];
  schema: z.ZodType;
  method?: string;
  transform?: (value: Record<string, string>) => unknown;
}) {
  const [open, setOpen] = useState(false);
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
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {title}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Review the details before saving.
          </DialogDescription>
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
                ) : (
                  <input
                    name={field.name}
                    type={field.type ?? "text"}
                    defaultValue={field.value}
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

export function ArchiveAccount({
  id,
  archived,
}: {
  id: string;
  archived: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: () =>
      api(`/admin/accounts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ archived: !archived }),
      }),
    onSuccess: async () => {
      await cache.invalidateQueries();
      setConfirm(false);
    },
  });
  return (
    <Dialog
      open={confirm}
      onOpenChange={next => {
        if (!mutation.isPending) setConfirm(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {archived ? "Restore" : "Archive"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {archived ? "Restore account" : "Archive account"}
          </DialogTitle>
          <DialogDescription>
            {archived
              ? "Restore access and eligibility for new assignments."
              : "Disable access and new assignments. Historical evaluations will be preserved."}
          </DialogDescription>
        </DialogHeader>
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? "Saving…" : "Confirm"}
        </Button>
      </DialogContent>
    </Dialog>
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
  const fields = (p?: Period): Field[] => [
    { name: "schoolYear", label: "School year", value: p?.school_year },
    { name: "semester", label: "Semester", value: p?.semester },
    {
      name: "isActive",
      label: "Status",
      value: String(p?.is_active ?? false),
      options: [
        { value: "false", label: "Closed / draft" },
        { value: "true", label: "Open" },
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
    isActive: v.isActive === "true",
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
        )}
      </div>
      <ul className="divide-y">
        {periods.data?.data.map(p => (
          <li
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <span>
              {p.semester} {p.school_year} · {p.is_active ? "Open" : "Closed"}
            </span>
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
                {a.entity.replaceAll("_", " ")} · {a.action.toLowerCase()}
              </span>
              <time>{new Date(a.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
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
          Creating an administrator sends an invitation. Archiving preserves all
          academic history.
        </p>
        {accounts.error && <p role="alert">{accounts.error.message}</p>}
        <ul className="divide-y">
          {accounts.data?.data.map(account => (
            <li
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <span>
                {account.full_name} · {account.role} ·{" "}
                {account.archived_at ? "Archived" : "Active"}
              </span>
              <div className="flex gap-2">
                {!account.archived_at && (
                  <AdminForm
                    title="Set password"
                    path={`/admin/accounts/${account.id}/password`}
                    method="PATCH"
                    fields={[
                      {
                        name: "password",
                        label: "New password",
                        type: "password",
                      },
                    ]}
                    schema={passwordSchema}
                  />
                )}
                <ArchiveAccount
                  id={account.id}
                  archived={!!account.archived_at}
                />
                {!account.archived_at && (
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
