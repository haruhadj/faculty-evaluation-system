import { Button } from "@/components/ui/button";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground sm:px-8">
      <section className="w-full max-w-2xl rounded-xl border border-border bg-card p-7 sm:p-10">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-info-muted text-info">
          <FileQuestion size={22} aria-hidden="true" />
        </div>
        <p className="mt-8 tabular-nums text-[13px] font-bold text-info">
          Error 404
        </p>
        <h1 className="mt-2 max-w-lg font-display text-[clamp(2rem,6vw,3.5rem)] leading-tight tracking-[-0.03em]">
          This page is not in the evaluation record.
        </h1>
        <p className="mt-4 max-w-xl text-[14px] leading-7 text-muted-foreground">
          The address may be incorrect, or the page may have moved. Return to
          your workspace and continue from the navigation provided for your
          account role.
        </p>
        <Button
          onClick={() => setLocation("/")}
          className="mt-8 h-11 rounded-lg bg-primary px-5 text-[12px] font-bold text-primary-foreground hover:bg-primary/90"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Return to workspace
        </Button>
      </section>
    </main>
  );
}
