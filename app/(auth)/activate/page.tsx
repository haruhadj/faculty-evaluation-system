"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { BackupRecoveryCodePage } from "@/features/auth/AuthScreens";

export default function ActivatePage() {
  const [person, setPerson] = useState<{
    name: string;
    course: string | null;
    year: number | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (recoveryCode)
    return (
      <BackupRecoveryCodePage
        code={recoveryCode}
        onContinue={() => window.location.assign("/login")}
      />
    );
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Activate your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Enter the roster ID and setup code from your administrator. After
        confirming your details, choose a password to use when signing in.
      </p>
      <form
        method="post"
        className="mt-6 grid gap-4"
        onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          setError("");
          setBusy(true);
          try {
            const result = await api<
              NonNullable<typeof person> & { recovery_code?: string }
            >("/auth/activate", {
              method: "POST",
              body: JSON.stringify(Object.fromEntries(data)),
            });
            if (person && result.recovery_code)
              setRecoveryCode(result.recovery_code);
            else if (person) window.location.assign("/login");
            else setPerson(result);
          } catch (cause) {
            setError(
              cause instanceof Error ? cause.message : "Activation failed"
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Roster ID
          <input
            className="block w-full rounded border p-2"
            name="id"
            required
            readOnly={!!person}
          />
        </label>
        <label>
          Private setup code
          <input
            className="block w-full rounded border p-2"
            name="code"
            type="password"
            required
            readOnly={!!person}
            autoComplete="one-time-code"
          />
        </label>
        {person && (
          <>
            <p>
              Confirm this is your account: <strong>{person.name}</strong>{" "}
              {person.course} {person.year && `· Year ${person.year}`}
            </p>
            <label>
              Choose a password (10 or more characters)
              <input
                className="block w-full rounded border p-2"
                name="password"
                type="password"
                minLength={10}
                maxLength={128}
                required
                autoComplete="new-password"
              />
            </label>
            <button type="button" onClick={() => setPerson(null)}>
              Use a different code
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy || !ready}>
          {person ? "Confirm and set password" : "Check setup code"}
        </Button>
        <a href="/login">Return to sign in</a>
      </form>
    </main>
  );
}
