import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative border border-border bg-card p-3">
      <Search
        className="absolute left-6 top-1/2 -translate-y-1/2 text-subtle"
        size={16}
        aria-hidden="true"
      />
      <input
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full bg-muted pl-10 pr-4 text-[12px] font-semibold text-foreground outline-none focus:ring-2 focus:ring-success-muted"
      />
    </div>
  );
}

export function RecordTable({
  headers,
  rows,
  emptyLabel,
}: {
  headers: string[];
  rows: ReactNode[][];
  emptyLabel: string;
}) {
  if (rows.length === 0) return <EmptyPanel label={emptyLabel} />;

  return (
    <div className="overflow-hidden border border-border bg-card">
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Evaluation records"
      >
        <table className="w-full min-w-[650px] text-left">
          <thead>
            <tr className="border-b border-border/70 bg-background text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
              {headers.map(header => (
                <th key={header} className="px-5 py-4">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={`${row.join("-")}-${index}`}
                className="border-b border-border/70 last:border-0"
              >
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${cell}-${cellIndex}`}
                    className={`px-5 py-4 text-[11px] ${cellIndex === 0 ? "font-extrabold text-foreground" : "font-semibold text-muted-foreground"}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LoadingPanel({ label }: { label: string }) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-8 text-center text-[12px] font-semibold text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <span>{label}</span>
      <div className="mx-auto mt-4 flex max-w-xs gap-2" aria-hidden="true">
        <Skeleton className="h-1.5 flex-1" />
        <Skeleton className="h-1.5 w-1/4" />
        <Skeleton className="h-1.5 w-1/6" />
      </div>
    </div>
  );
}

export function EmptyPanel({ label }: { label: string }) {
  return (
    <div className="border border-dashed border-border bg-card p-8 text-center text-[12px] font-semibold text-muted-foreground">
      {label}
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <section
      role="alert"
      className="space-y-3 rounded-xl border border-destructive/40 bg-destructive-muted p-6"
    >
      <p className="text-sm font-semibold text-destructive">{message}</p>
      <Button variant="outline" onClick={onRetry} disabled={retrying}>
        {retrying ? "Trying again…" : "Try again"}
      </Button>
    </section>
  );
}
