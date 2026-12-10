import { useState } from "react";
import Papa from "papaparse";
import { useQueryClient } from "@tanstack/react-query";
import { rosterStudentSchema } from "@shared/schemas";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
type ImportRow = {
  input: Record<string, string>;
  error: string;
  valid: boolean;
  sent: boolean;
};
export function StudentImport() {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]),
    [error, setError] = useState("");
  const cache = useQueryClient();
  async function load(file?: File) {
    if (!file) return;
    setError("");
    setRows([]);
    if (file.size > 1024 * 1024) {
      setError("Choose a CSV under 1 MB.");
      return;
    }
    setReading(true);
    try {
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
      });
      if (parsed.errors.length) {
        setError(parsed.errors.map(e => e.message).join("; "));
        return;
      }
      if (parsed.data.length > 100) {
        setError("Import at most 100 students at a time.");
        return;
      }
      const numbers = new Set<string>();
      const preview = parsed.data.map(input => {
        const result = rosterStudentSchema.safeParse(input);
        const number = input.studentNumber?.trim().toLowerCase();
        const duplicate = numbers.has(number);
        numbers.add(number);
        return {
          input,
          error: !result.success
            ? result.error.issues
                .map(i => `${String(i.path[0])}: ${i.message}`)
                .join("; ")
            : duplicate
              ? "Duplicate student number in this file"
              : "",
          valid: result.success && !duplicate,
          sent: false,
        };
      });
      const valid = preview.filter(row => row.valid);
      if (valid.length) {
        const results = await api<
          { id: string; status: "existing" | "new" | "conflict" }[]
        >("/roster/preview", {
          method: "POST",
          body: JSON.stringify(
            valid.map(row => rosterStudentSchema.parse(row.input))
          ),
        });
        const statuses = new Map(
          results.map(result => [result.id, result.status])
        );
        for (const row of valid) {
          const status = statuses.get(row.input.studentNumber.trim());
          if (status === "existing") {
            row.valid = false;
            row.error = "Already on roster";
          }
          if (status === "conflict") {
            row.valid = false;
            row.error = "ID already belongs to a different roster entry";
          }
        }
      }
      setRows(preview);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The CSV could not be previewed."
      );
    } finally {
      setReading(false);
    }
  }
  async function send() {
    setBusy(true);
    const next = [...rows];
    for (let i = 0; i < next.length; i++) {
      if (next[i].sent || !next[i].valid) continue;
      try {
        await api("/roster", {
          method: "POST",
          body: JSON.stringify({
            ...rosterStudentSchema.parse(next[i].input),
            role: "student",
          }),
        });
        next[i] = { ...next[i], sent: true, error: "" };
      } catch (cause) {
        next[i] = {
          ...next[i],
          error: cause instanceof Error ? cause.message : "Could not import",
        };
      }
      setRows([...next]);
    }
    try {
      await cache.invalidateQueries();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={value => {
        if (!busy && !reading) setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">Import students</Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        showCloseButton={!busy && !reading}
      >
        <DialogHeader>
          <DialogTitle>Import students</DialogTitle>
          <DialogDescription>
            Review up to 100 students. Existing matching entries are kept. Year
            level must be from 1 to 4.
          </DialogDescription>
        </DialogHeader>
        <a
          className="text-sm underline"
          download="students-template.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent("fullName,studentNumber,course,yearLevel\n")}`}
        >
          Download CSV template
        </a>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy || reading}
          onChange={e => void load(e.target.files?.[0])}
          aria-label="Student CSV file"
        />
        {error && <p role="alert">{error}</p>}
        <ul className="max-h-72 overflow-auto text-sm">
          {rows.map((row, i) => (
            <li key={i} className="border-b py-2">
              Row {i + 2}: {row.input.fullName} —{" "}
              {row.sent ? "Imported" : row.error || "Ready"}
            </li>
          ))}
        </ul>
        <Button
          className="h-auto min-h-11 whitespace-normal"
          disabled={
            busy || reading || !rows.some(row => !row.sent && row.valid)
          }
          onClick={() => void send()}
        >
          {reading
            ? "Reading CSV…"
            : busy
              ? "Importing…"
              : "Confirm import / retry"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
