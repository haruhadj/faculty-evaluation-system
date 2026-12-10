import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  rosterFacultySchema,
  rosterStudentSchema,
  updateFacultySchema,
  updateStudentSchema,
} from "@shared/schemas";
import {
  COLLEGE_COURSES,
  COLLEGE_YEAR_LEVELS,
  FACULTY_PROGRAMS,
} from "@shared/const";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PersonEditorProps = {
  type: "faculty" | "students";
  id?: string;
  initialValues?: Record<string, string | string[]>;
};

export function PersonEditor({
  type,
  id,
  initialValues = {},
}: PersonEditorProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] =
    useState<Record<string, string | string[]>>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [requestId, setRequestId] = useState("");
  const queryClient = useQueryClient();
  const isFaculty = type === "faculty";
  const noun = isFaculty ? "faculty member" : "student";
  const courses = useQuery<{ data: string[] }>({
    queryKey: ["admin", "students", "courses"],
    queryFn: () => api<{ data: string[] }>("/students/courses"),
    enabled: !isFaculty,
  });
  const courseOptions = mergeCourseOptions(
    courses.data?.data,
    typeof values.course === "string" ? values.course : undefined
  );
  const getTextValue = (name: string) =>
    typeof values[name] === "string" ? values[name] : "";
  const fields = [
    { name: "fullName", label: "Full name" },
    ...(isFaculty
      ? [
          { name: "employeeNumber", label: "Employee number" },
          { name: "department", label: "Department" },
          { name: "position", label: "Position" },
          { name: "programs", label: "Programs taught" },
        ]
      : [
          { name: "studentNumber", label: "Student number" },
          { name: "course", label: "Course" },
          { name: "yearLevel", label: "Year level" },
        ]),
  ];
  const mutation = useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      api(id ? `/${type}/${id}` : "/roster", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(
          id
            ? input
            : { ...input, role: isFaculty ? "faculty" : "student", requestId }
        ),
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
      setRequestId(crypto.randomUUID());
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
        : rosterFacultySchema
      : id
        ? updateStudentSchema
        : rosterStudentSchema;
    const formValues = Object.fromEntries(
      fields.map(field => [
        field.name,
        field.name === "programs"
          ? Array.isArray(values.programs)
            ? values.programs
            : []
          : (values[field.name] ?? ""),
      ])
    );
    if (isFaculty)
      for (const key of ["department", "position", "employeeNumber"])
        if (formValues[key] === "") delete formValues[key];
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
              ? "Update this person’s academic record."
              : isFaculty
                ? "Add the faculty member to the roster. Issue a setup code if they need access."
                : "Add the student to the roster. Their student ID is their initial password."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <fieldset disabled={mutation.isPending} className="space-y-4">
            {fields.map(field => (
              <div key={field.name} className="block text-sm font-medium">
                {field.label}
                {field.name === "course" ? (
                  <Select
                    value={getTextValue(field.name)}
                    onValueChange={value =>
                      setValues(previous => ({
                        ...previous,
                        [field.name]: value,
                      }))
                    }
                  >
                    <SelectTrigger
                      aria-label={field.label}
                      aria-invalid={Boolean(errors[field.name])}
                      aria-describedby={
                        errors[field.name]
                          ? `person-${id ?? type}-${field.name}-error`
                          : undefined
                      }
                      className="mt-1 h-10 w-full border-input bg-background text-sm"
                    >
                      <SelectValue placeholder="Select a college program" />
                    </SelectTrigger>
                    <SelectContent>
                      {courseOptions.map(option => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.name === "yearLevel" ? (
                  <Select
                    value={getTextValue(field.name)}
                    onValueChange={value =>
                      setValues(previous => ({
                        ...previous,
                        [field.name]: value,
                      }))
                    }
                  >
                    <SelectTrigger
                      aria-label={field.label}
                      aria-invalid={Boolean(errors[field.name])}
                      aria-describedby={
                        errors[field.name]
                          ? `person-${id ?? type}-${field.name}-error`
                          : undefined
                      }
                      className="mt-1 h-10 w-full border-input bg-background text-sm"
                    >
                      <SelectValue placeholder="Select year level" />
                    </SelectTrigger>
                    <SelectContent>
                      {COLLEGE_YEAR_LEVELS.map(level => (
                        <SelectItem key={level} value={String(level)}>
                          Year {level}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.name === "programs" ? (
                  <div className="mt-2 space-y-2">
                    <p className="text-xs font-normal text-muted-foreground">
                      Choose every program this faculty member teaches.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {FACULTY_PROGRAMS.map(program => {
                        const selectedPrograms = Array.isArray(values.programs)
                          ? values.programs
                          : [];
                        return (
                          <label
                            key={program}
                            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring"
                          >
                            <input
                              type="checkbox"
                              checked={selectedPrograms.includes(program)}
                              onChange={event => {
                                const checked = event.target.checked;
                                setValues(previous => {
                                  const currentPrograms = Array.isArray(
                                    previous.programs
                                  )
                                    ? previous.programs
                                    : [];
                                  return {
                                    ...previous,
                                    programs: checked
                                      ? [...currentPrograms, program]
                                      : currentPrograms.filter(
                                          item => item !== program
                                        ),
                                  };
                                });
                              }}
                              className="size-4 accent-primary"
                            />
                            {program}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <input
                    name={field.name}
                    type="text"
                    value={getTextValue(field.name)}
                    aria-label={field.label}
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
                    className="mt-1 block h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                )}
                {field.name === "yearLevel" && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    College students may be enrolled in Year 1 through Year 4.
                  </span>
                )}
                {field.name === "email" && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Secondary: used for sign-in and password recovery.
                  </span>
                )}
                {errors[field.name] && (
                  <span
                    id={`person-${id ?? type}-${field.name}-error`}
                    className="mt-1 block text-xs text-destructive"
                  >
                    {errors[field.name]}
                  </span>
                )}
              </div>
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
                  : "Create account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function mergeCourseOptions(
  existingCourses: string[] | undefined,
  current?: string
) {
  return [
    ...new Set([
      ...COLLEGE_COURSES,
      ...(existingCourses ?? []),
      ...(current ? [current] : []),
    ]),
  ];
}
