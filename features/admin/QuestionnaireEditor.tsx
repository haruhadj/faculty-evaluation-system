import gsap from "gsap";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { categorySchema, criterionSchema } from "@shared/schemas";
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

type EditorProps =
  | { kind: "category"; id?: string; name?: string; orderIndex?: number }
  | {
      kind: "question";
      id?: string;
      categoryId: string;
      description?: string;
      weight?: string | number;
      isActive?: boolean;
    };

export function QuestionnaireEditor(props: EditorProps) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const queryClient = useQueryClient();
  const category = props.kind === "category";
  const noun = category ? "category" : "question";
  const mutation = useMutation({
    mutationFn: (input: unknown) =>
      api(
        `/criteria${category ? "/categories" : ""}${props.id ? `/${props.id}` : ""}`,
        {
          method: props.id ? "PATCH" : "POST",
          body: JSON.stringify(input),
        }
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "criteria"] });
      setOpen(false);
    },
  });

  useLayoutEffect(() => {
    const form = formRef.current;
    if (!open || !form) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const context = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(form, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        form,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.2, ease: "power2.out" }
      );
    }, form);

    return () => context.revert();
  }, [open]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const form = new FormData(event.currentTarget);
    const input = category
      ? { name: form.get("name"), orderIndex: form.get("orderIndex") }
      : {
          categoryId: props.categoryId,
          description: form.get("description"),
          weight: form.get("weight"),
          isActive: form.get("isActive") === "on",
        };
    const parsed = (category ? categorySchema : criterionSchema).safeParse(
      input
    );
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map(issue => [
            String(issue.path[0]),
            issue.message,
          ])
        )
      );
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  }

  function errorFor(name: string) {
    return errors[name] ? (
      <span id={`${formId}-${name}`} className="block text-xs text-destructive">
        {errors[name]}
      </span>
    ) : null;
  }
  const inputClass =
    "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (mutation.isPending) return;
        setOpen(next);
        setErrors({});
        mutation.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant={props.id ? "outline" : "default"}>
          {props.id ? `Edit ${noun}` : `Add ${noun}`}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!mutation.isPending}
      >
        <DialogHeader>
          <DialogTitle>
            {props.id ? "Edit" : "Add"} {noun}
          </DialogTitle>
          <DialogDescription>
            {category
              ? "Organize the evaluation questionnaire into ordered categories."
              : "Use a positive relative weight. Weights do not need to total 100."}
          </DialogDescription>
        </DialogHeader>
        <form ref={formRef} onSubmit={submit} noValidate className="space-y-4">
          <fieldset
            disabled={mutation.isPending}
            className="space-y-4 text-sm font-medium"
          >
            {props.kind === "category" ? (
              <>
                <label className="block">
                  Category name
                  <input
                    name="name"
                    defaultValue={props.name ?? ""}
                    className={inputClass}
                    aria-invalid={!!errors.name}
                    aria-describedby={`${formId}-name`}
                  />
                  {errorFor("name")}
                </label>
                <label className="block">
                  Display order
                  <input
                    name="orderIndex"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={props.orderIndex ?? 0}
                    className={inputClass}
                    aria-invalid={!!errors.orderIndex}
                    aria-describedby={`${formId}-orderIndex`}
                  />
                  {errorFor("orderIndex")}
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  Question
                  <textarea
                    name="description"
                    rows={4}
                    defaultValue={props.description ?? ""}
                    className={inputClass}
                    aria-invalid={!!errors.description}
                    aria-describedby={`${formId}-description`}
                  />
                  {errorFor("description")}
                </label>
                <label className="block">
                  Relative weight
                  <select
                    name="weight"
                    defaultValue={String(props.weight ?? 1)}
                    className={inputClass}
                    aria-invalid={!!errors.weight}
                    aria-describedby={`${formId}-weight`}
                  >
                    <option value="1">1 — Standard importance</option>
                    <option value="2">2 — Important</option>
                    <option value="3">3 — Highly important</option>
                  </select>
                  {errorFor("weight")}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    name="isActive"
                    type="checkbox"
                    defaultChecked={props.isActive ?? true}
                  />
                  Active question
                </label>
              </>
            )}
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
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
