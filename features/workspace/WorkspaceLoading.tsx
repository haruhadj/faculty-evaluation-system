import { Logo } from "@/features/app-shell/WorkspaceShell";

export function WorkspaceFrameLoading() {
  return (
    <main
      className="relative min-h-screen overflow-hidden bg-background text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-h-screen" aria-hidden="true">
        <aside className="hidden w-[232px] shrink-0 border-r border-sidebar-border bg-sidebar px-3 py-5 lg:block">
          <div className="px-2">
            <Logo href="/" />
          </div>
          <div className="mt-12 space-y-4 px-2">
            <div className="h-2 w-24 rounded-sm bg-sidebar-accent" />
            <div className="h-2 w-36 rounded-sm bg-sidebar-accent" />
            <div className="h-2 w-28 rounded-sm bg-sidebar-accent" />
          </div>
        </aside>
        <section className="min-w-0 flex-1">
          <header className="flex h-[68px] items-center justify-between border-b border-border bg-card px-5 sm:px-8">
            <div className="h-3 w-32 rounded-sm bg-muted" />
            <div className="h-9 w-9 rounded-full bg-muted" />
          </header>
          <div className="mx-auto max-w-[1480px] px-5 pb-12 pt-7 sm:px-8 lg:px-12">
            <div className="mb-8 border-b border-border pb-6">
              <div className="h-11 w-72 max-w-full rounded-sm bg-muted" />
              <div className="mt-3 h-3 w-44 max-w-[70%] rounded-sm bg-muted" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="h-28 rounded-xl border border-border bg-card" />
              <div className="h-28 rounded-xl border border-border bg-card" />
              <div className="h-28 rounded-xl border border-border bg-card" />
            </div>
            <div className="mt-5 h-56 rounded-xl border border-border bg-card" />
          </div>
        </section>
      </div>
      <div className="absolute inset-x-0 bottom-10 flex justify-center px-6">
        <div className="flex items-center gap-3 text-[12px] font-semibold text-muted-foreground">
          <WorkspaceLoader />
          Restoring secure session
        </div>
      </div>
    </main>
  );
}

export function WorkspaceBusyOverlay() {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-background/70 px-6 text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-[12px] font-semibold text-foreground">
        <WorkspaceLoader />
        Updating workspace
      </div>
    </div>
  );
}

export function SessionRestoreScreen() {
  return (
    <main
      className="min-h-screen bg-background text-foreground"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Loading application</span>
    </main>
  );
}

function WorkspaceLoader() {
  return (
    <div className="workspace-loader" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}
