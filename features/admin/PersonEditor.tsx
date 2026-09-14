import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createFacultySchema,
  createStudentSchema,
  updateFacultySchema,
  updateStudentSchema,
} from "@shared/schemas";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type PersonEditorProps = {
  type: "faculty" | "students";
  id?: string;
  initialValues?: Record<string, string>;
};

export function PersonEditor({
  type,
  id,
  initialValues = {},
}: PersonEditorProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const isFaculty = type === "faculty";
  const noun = isFaculty ? "faculty member" : "student";
  const fields = [
    { name: "fullName", label: "Full name" },
    ...(id
      ? []
      : [{ name: "email", label: "Email address", inputType: "email" }]),
    ...(isFaculty
      ? [
          { name: "employeeNumber", label: "Employee number" },
          { name: "department", label: "Department" },
          { name: "position", label: "Position" },
        ]
      : [
          { name: "studentNumber", label: "Student number" },
          { name: "course", label: "Course" },
          { name: "yearLevel", label: "Year level (1–6)", inputType: "number" },
        ]),
  ];
  const mutation = useMutation({
    mutationFn: (input: unknown) =>
      api(`/${type}${id ? `/${id}` : ""}`, {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", type] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setOpen(false);
    },
  });

  function changeOpen(next: boolean) {
    if (mutation.isPending) return;
    if (next) {
      setValues(initialValues);
      setErrors({});
      mutation.reset();
    }
    setOpen(next);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    const schema = isFaculty
      ? id
        ? updateFacultySchema
        : createFacultySchema
      : id
        ? updateStudentSchema
        : createStudentSchema;
    const formValues = Object.fromEntries(
      fields.map(field => [field.name, values[field.name] ?? ""])
    );
    const parsed = schema.safeParse(formValues);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map(issue => {
            const name = String(issue.path[0]);
            const label =
              fields.find(field => field.name === name)?.label.toLowerCase() ??
              name;
            return [
              name,
              !formValues[name] ? `Enter ${label}.` : issue.message,
            ];
          })
        )
      );
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          variant={id ? "outline" : "default"}
          size={id ? "sm" : "default"}
        >
          {id ? "Edit" : `Add ${noun}`}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!mutation.isPending}
      >
        <DialogHeader>
          <DialogTitle>
            {id ? "Edit" : "Add"} {noun}
          </DialogTitle>
          <DialogDescription>
            {id
              ? "Update this person's academic record."
              : "Saving creates an account and sends an email invitation to set a password."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <fieldset disabled={mutation.isPending} className="space-y-4">
            {fields.map(field => (
              <label key={field.name} className="block text-sm font-medium">
                {field.label}
                <input
                  name={field.name}
                  type={"inputType" in field ? field.inputType : "text"}
                  value={values[field.name] ?? ""}
                  onChange={event =>
                    setValues(previous => ({
                      ...previous,
                      [field.name]: event.target.value,
                    }))
                  }
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={
                    errors[field.name]
                      ? `person-${id ?? type}-${field.name}-error`
                      : undefined
                  }
                  className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                {errors[field.name] && (
                  <span
                    id={`person-${id ?? type}-${field.name}-error`}
                    className="mt-1 block text-xs text-destructive"
                  >
                    {errors[field.name]}
                  </span>
                )}
              </label>
            ))}
          </fieldset>
          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error.message}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => changeOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saving…"
                : id
                  ? "Save changes"
                  : "Create and send invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
