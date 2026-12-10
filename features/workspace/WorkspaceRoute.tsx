"use client";

import { useAuth } from "@/hooks/useAuth";
import { AccountSettingsDialog } from "@/components/AccountSettingsDialog";
import { AdminDashboard } from "@/features/admin/AdminDashboard";
import {
  AdminDataPage,
  type AdminDataPageType,
} from "@/features/admin/AdminDataPage";
import {
  AdministratorAccountsPage,
  RecentActivity,
  ReportingControl,
} from "@/features/admin/Administration";
import { EvaluationMonitor } from "@/features/admin/EvaluationMonitor";
import { PerformanceReports } from "@/features/admin/PerformanceReports";
import { FacultyPerformanceReport } from "@/features/admin/FacultyPerformanceReport";
import { FacultyDashboard } from "@/features/faculty/FacultyDashboard";
import {
  BackupRecoveryCodePage,
  LoginPage,
  ResetPasswordPage,
} from "@/features/auth/AuthScreens";
import {
  EvaluationConnected,
  StudentDashboardConnected,
  StudentHistoryConnected,
} from "@/features/student/StudentEvaluation";
import { Shell } from "@/features/app-shell/WorkspaceShell";
import {
  SessionRestoreScreen,
  WorkspaceBusyOverlay,
  WorkspaceFrameLoading,
} from "@/features/workspace/WorkspaceLoading";
import { useEffect, useState } from "react";
import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { progress } from "@/lib/progress";
import {
  defaultWorkspacePath,
  type WorkspaceRouteKey,
} from "@/features/app-shell/navigation";
import type { Role } from "@shared/schemas";
import { Button } from "@/components/ui/button";

type RouteKey = WorkspaceRouteKey;

export type WorkspacePage =
  | "dashboard"
  | "evaluate"
  | "faculty"
  | "students"
  | "accounts"
  | "criteria"
  | "forms"
  | "reports"
  | "history";

type WorkspaceRouteProps = {
  page?: WorkspacePage;
  requiredRole?: Role;
  facultyId?: string;
  isAuthenticationPage?: boolean;
};

function isWorkspacePageForRole(role: Role, requiredRole: Role | undefined) {
  return !requiredRole || role === requiredRole;
}

export function WorkspaceRoute(props: WorkspaceRouteProps) {
  return (
    <Suspense fallback={<SessionRestoreScreen />}>
      <WorkspaceRouteContent {...props} />
    </Suspense>
  );
}

function WorkspaceRouteContent({
  page,
  requiredRole,
  facultyId,
  isAuthenticationPage = false,
}: WorkspaceRouteProps) {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    session,
    profile,
    initializing,
    loading,
    recoveryMode,
    backupRecoveryCode,
    dismissBackupRecoveryCode,
    mustChangePassword,
    error,
    refreshProfile,
    signOut,
  } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const firstName = profile?.full_name.trim().split(/\s+/)[0] ?? "there";
  const activeRole = profile?.role ?? "student";

  function navigate(href: string) {
    const currentUrl = `${pathname}${window.location.search}`;
    if (href === currentUrl) return;

    progress.startNavigation();
    router.push(href);
  }

  useEffect(() => {
    if (initializing || recoveryMode || backupRecoveryCode) return;

    if (!session) {
      if (!isAuthenticationPage) {
        progress.startNavigation();
        router.replace("/login");
      }
      return;
    }

    const requiresWorkspaceRedirect =
      isAuthenticationPage ||
      !page ||
      !isWorkspacePageForRole(profile?.role ?? "student", requiredRole);
    if (profile && requiresWorkspaceRedirect) {
      progress.startNavigation();
      router.replace(defaultWorkspacePath[profile.role]);
    }
  }, [
    initializing,
    isAuthenticationPage,
    page,
    profile,
    backupRecoveryCode,
    recoveryMode,
    requiredRole,
    router,
    session,
  ]);

  if (backupRecoveryCode)
    return (
      <BackupRecoveryCodePage
        code={backupRecoveryCode}
        loading={loading}
        onContinue={dismissBackupRecoveryCode}
      />
    );
  if (recoveryMode || mustChangePassword) return <ResetPasswordPage />;
  if (session && !profile) {
    if (initializing || loading) return <WorkspaceFrameLoading />;
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <section className="max-w-md space-y-4" role="alert">
          <h1 className="font-display text-2xl">
            Your workspace could not be loaded
          </h1>
          <p className="text-muted-foreground">
            {error ?? "Check your connection and try again."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => void refreshProfile().catch(() => undefined)}
            >
              Try again
            </Button>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </section>
      </main>
    );
  }

  const isRedirectingToLogin =
    !initializing && !session && !isAuthenticationPage;
  const profileRole = profile?.role;
  const isRedirectingToWorkspace =
    !initializing &&
    profileRole !== undefined &&
    (isAuthenticationPage ||
      !page ||
      !isWorkspacePageForRole(profileRole, requiredRole));
  if (initializing || isRedirectingToLogin || isRedirectingToWorkspace) {
    return <SessionRestoreScreen />;
  }
  if (!session || !profile || !page) return <LoginPage />;

  const currentKey: RouteKey =
    activeRole === "faculty" && searchParams.get("tab") === "history"
      ? "history"
      : page;
  const pageByRole = getPageContext(activeRole, currentKey, firstName);
  const content = renderWorkspaceContent({
    activeRole,
    currentKey,
    facultyId,
    navigate,
  });

  return (
    <>
      <Shell
        role={activeRole}
        currentKey={currentKey}
        title={pageByRole.title}
        eyebrow={pageByRole.eyebrow}
        onSettings={() => setSettingsOpen(true)}
      >
        {content}
      </Shell>
      <AccountSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      {loading && <WorkspaceBusyOverlay />}
    </>
  );
}

function getPageContext(role: Role, currentKey: RouteKey, firstName: string) {
  if (role === "student") {
    return {
      title:
        currentKey === "history"
          ? "Your evaluation history"
          : `Welcome back, ${firstName}.`,
      eyebrow:
        currentKey === "history" ? "Student portal" : "Student dashboard",
    };
  }
  if (role === "faculty") {
    return { title: "Your teaching pulse", eyebrow: "Faculty dashboard" };
  }

  const adminContext: Record<
    Exclude<RouteKey, "dashboard" | "evaluate" | "history">,
    { title: string; eyebrow: string }
  > = {
    faculty: { title: "Faculty directory", eyebrow: "People & records" },
    students: { title: "Student directory", eyebrow: "People & records" },
    accounts: {
      title: "Administrator accounts",
      eyebrow: "Access management",
    },
    criteria: { title: "Questionnaires", eyebrow: "Evaluation design" },
    forms: { title: "Evaluation monitor", eyebrow: "People & records" },
    reports: { title: "Performance reports", eyebrow: "Insights & reporting" },
  };

  if (currentKey === "dashboard") {
    return { title: `Welcome back, ${firstName}.`, eyebrow: "Admin dashboard" };
  }
  return adminContext[currentKey as keyof typeof adminContext];
}

function renderWorkspaceContent({
  activeRole,
  currentKey,
  facultyId,
  navigate,
}: {
  activeRole: Role;
  currentKey: RouteKey;
  facultyId?: string;
  navigate: (href: string) => void;
}) {
  if (currentKey === "evaluate") {
    return (
      <EvaluationConnected
        key={facultyId}
        facultyId={facultyId ?? ""}
        onNavigate={navigate}
      />
    );
  }
  if (activeRole === "student" && currentKey === "history") {
    return <StudentHistoryConnected />;
  }
  if (activeRole === "student") {
    return <StudentDashboardConnected onNavigate={navigate} />;
  }
  if (activeRole === "faculty") {
    return (
      <FacultyDashboard
        initialTab={currentKey === "history" ? "history" : "summary"}
      />
    );
  }
  if (currentKey === "dashboard") {
    return (
      <>
        <AdminDashboard onNavigate={navigate} />
        <ReportingControl />
        <RecentActivity />
      </>
    );
  }
  if (currentKey === "accounts") return <AdministratorAccountsPage />;
  if (currentKey === "reports") {
    return facultyId ? (
      <FacultyPerformanceReport
        key={facultyId}
        facultyId={facultyId}
        onNavigate={navigate}
      />
    ) : (
      <PerformanceReports />
    );
  }
  if (currentKey === "forms") return <EvaluationMonitor />;

  return <AdminDataPage type={currentKey as AdminDataPageType} />;
}
