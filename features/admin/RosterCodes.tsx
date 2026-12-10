import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";

export function RosterCodes({
  ids,
  course,
  yearLevel,
  recovery = false,
}: {
  ids?: string[];
  course?: string;
  yearLevel?: number;
  recovery?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [slips, setSlips] = useState<
    { name: string; loginId: string; code: string }[]
  >([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const cache = useQueryClient();
  const label = recovery
    ? "Issue recovery code"
    : ids
      ? "Issue setup code"
      : "Class setup codes";
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (busy) return;
        setOpen(next);
        setSlips([]);
        setError("");
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>
          {recovery
            ? "Verify the person’s identity first. Issuing this code suspends access and signs them out."
            : "Hand each code privately to its owner. New codes replace previous codes and expire in seven days."}
        </DialogDescription>
        {error && <p role="alert">{error}</p>}
        {slips.length ? (
          <>
            <div className="max-h-80 overflow-auto">
              {slips.map(s => (
                <p key={s.loginId}>
                  {s.name} · {s.loginId} · <code>{s.code}</code>
                </p>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const contents = slips
                  .map(s =>
                    [
                      s.name,
                      "Roster ID: " + s.loginId,
                      "Setup code: " + s.code,
                      window.location.origin + "/activate",
                    ].join("\n")
                  )
                  .join("\n\n");
                const url = URL.createObjectURL(
                  new Blob([contents], { type: "text/plain" })
                );
                const link = document.createElement("a");
                link.href = url;
                link.download = "private-setup-slips.txt";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Download private slips
            </Button>
          </>
        ) : (
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const result = await api<{ slips: typeof slips }>(
                  "/roster/codes",
                  {
                    method: "POST",
                    body: JSON.stringify({ ids, course, yearLevel, recovery }),
                  }
                );
                setSlips(result.slips);
                if (!result.slips.length)
                  setError(
                    "No students in this class are awaiting activation."
                  );
                await cache.invalidateQueries({ queryKey: ["admin"] });
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Could not issue codes"
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Generate {recovery ? "recovery" : "setup"} code{ids ? "" : "s"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
