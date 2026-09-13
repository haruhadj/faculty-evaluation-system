import { useAuth } from "@/hooks/useAuth";
import { AccountSettingsDialog } from "@/components/AccountSettingsDialog";
import { PersonEditor } from "@/features/admin/PersonEditor";
import { QuestionnaireEditor } from "@/features/admin/QuestionnaireEditor";
import {
  ArchiveAccount,
  PeriodAdministration,
  RecentActivity,
  AccountAdministration,
} from "@/features/admin/Administration";
import { StudentImport } from "@/features/admin/StudentImport";
import { EvaluationMonitor } from "@/features/admin/EvaluationMonitor";
import { PerformanceReports } from "@/features/admin/PerformanceReports";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  EvaluationConnected,
  StudentDashboardConnected,
  StudentHistoryConnected,
} from "@/features/student/StudentEvaluation";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { progress } from "@/lib/progress";
import { useTheme } from "../contexts/ThemeContext";

type Role = "admin" | "student" | "faculty";
type RouteKey =
  | "dashboard"
  | "faculty"
  | "students"
  | "criteria"
  | "forms"
  | "reports"
  | "evaluate"
  | "history";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href: string;
  key: RouteKey;
};

const faculty = [
  {
    id: "1",
    name: "Dr. Maria Santos",
    department: "BS Computer Science",
    position: "Associate Professor",
    score: 3.72,
    evaluations: 48,
    initials: "MS",
    tone: "coral",
  },
  {
    id: "2",
    name: "Adrian Andrew Balita",
    department: "BS Business Administration",
    position: "Assistant Professor",
    score: 3.61,
    evaluations: 41,
    initials: "AR",
    tone: "teal",
  },
  {
    id: "3",
    name: "Martin Bonifacio",
    department: "BS Computer Science",
    position: "Professor",
    score: 3.48,
    evaluations: 36,
    initials: "LV",
    tone: "amber",
  },
  {
    id: "4",
    name: "Marion Acierto-Ringor",
    department: "College of Arts and Sciences",
    position: "Instructor",
    score: 3.34,
    evaluations: 29,
    initials: "PC",
    tone: "lavender",
  },
];

const criteria = [
  {
    id: "academic",
    title: "Academic Performance",
    description: "Subject mastery, preparation, and clarity of instruction",
    count: 5,
    weight: 40,
    color: "saffron",
  },
  {
    id: "learning",
    title: "Learning Experience",
    description: "Engagement, feedback, and an inclusive classroom",
    count: 5,
    weight: 35,
    color: "teal",
  },
  {
    id: "attitude",
    title: "Student Attitude",
    description: "Professionalism, respect, and availability",
    count: 4,
    weight: 25,
    color: "coral",
  },
];

const pendingFaculty = [
  {
    ...faculty[0],
    course: "CS 204 · Human Computer Interaction",
    due: "Due in 6 days",
  },
  {
    ...faculty[2],
    course: "CS 302 · Software Engineering",
    due: "Due in 9 days",
  },
];

const chartData = [
  { label: "Academic", value: 3.78, width: "94%", color: "bg-accent" },
  { label: "Learning", value: 3.69, width: "87%", color: "bg-info" },
  { label: "Attitude", value: 3.86, width: "97%", color: "bg-accent" },
];

const roleInfo: Record<
  Role,
  { label: string; name: string; initials: string; color: string }
> = {
  admin: {
    label: "Administrator",
    name: "Helena Dela Cruz",
    initials: "HD",
    color: "bg-primary",
  },
  student: {
    label: "Student",
    name: "Nadine Flores",
    initials: "NF",
    color: "bg-destructive",
  },
  faculty: {
    label: "Faculty member",
    name: "Dr. Maria Santos",
    initials: "MS",
    color: "bg-info",
  },
};

const roleRoutes: Record<Role, string> = {
  admin: "/admin/dashboard",
  student: "/student/dashboard",
  faculty: "/faculty/dashboard",
};

function initials(name: string) {
  return name
    .split(" ")
    .map(word => word[0])
    .slice(0, 2)
    .join("");
}

function Avatar({
  name,
  tone = "ink",
  size = "md",
}: {
  name: string;
  tone?: string;
  size?: "sm" | "md" | "lg";
}) {
  const palette: Record<string, string> = {
    ink: "bg-primary text-primary-foreground",
    coral: "bg-destructive-muted text-destructive",
    teal: "bg-info-muted text-info",
    amber: "bg-warning-muted text-warning",
    lavender: "bg-info-muted text-info",
  };
  const sizes = {
    sm: "h-8 w-8 text-[10px]",
    md: "h-10 w-10 text-xs",
    lg: "h-14 w-14 text-sm",
  };
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${palette[tone] ?? palette.ink} ${sizes[size]}`}
    >
      {initials(name)}
    </div>
  );
}

function Logo({
  compact = false,
  inverse = false,
}: {
  compact?: boolean;
  inverse?: boolean;
}) {
  const logoSource = inverse
    ? "/app-logo/app-logo-dark.png"
    : "/app-logo/app-logo-light.png";

  return (
    <div
      className={`flex items-center ${compact ? "justify-center" : "gap-3"}`}
    >
      <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-xl">
        <img
          src={logoSource}
          alt=""
          width={1254}
          height={1254}
          className={`h-full w-full object-cover ${inverse ? "scale-[1.16]" : ""}`}
        />
      </span>
      {compact ? (
        <span className="sr-only">Our Lady of Assumption College</span>
      ) : (
        <span>
          <span
            className={`block font-display text-[18px] leading-none ${inverse ? "text-brand-foreground" : "text-foreground"}`}
          >
            Our Lady of Assumption
          </span>
          <span
            className={`mt-1 block text-[9px] font-bold uppercase tracking-[0.13em] ${inverse ? "text-brand-foreground/65" : "text-subtle"}`}
          >
            College · Est. 1989
          </span>
        </span>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  trend,
}: {
  label: string;
  value: string;
  note: string;
  icon: typeof Users;
  tone: string;
  trend?: string;
}) {
  return (
    <div className="metric-enter group relative overflow-hidden rounded-xl border border-border bg-card px-5 py-4 transition hover:border-info/50">
      <div className={`absolute left-0 top-0 h-full w-1 ${tone}`} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-subtle">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground">
          <Icon size={15} strokeWidth={1.8} />
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-2">
        <p className="font-display text-[32px] leading-none tracking-tight text-foreground">
          {value}
        </p>
        {trend && (
          <span className="dark-trend-badge mb-0.5 flex items-center gap-1 border border-info/30 bg-info-muted px-2 py-1 text-[9px] font-extrabold text-info">
            <ArrowUpRight size={11} />
            {trend}
          </span>
        )}
      </div>
      <p className="mt-3 text-[10px] font-medium text-subtle">{note}</p>
    </div>
  );
}

// Sidebar: persistent role-aware navigation with collapsible desktop and mobile drawer states.
function Sidebar({
  role,
  currentKey,
  collapsed,
  onCollapse,
  onNavigate,
  mobile = false,
}: {
  role: Role;
  currentKey: RouteKey;
  collapsed: boolean;
  onCollapse: () => void;
  onNavigate: (href: string) => void;
  mobile?: boolean;
}) {
  const adminNav: NavItem[] = [
    {
      label: "Dashboard",
      icon: LayoutDashboard,
      href: "/admin/dashboard",
      key: "dashboard",
    },
    {
      label: "Faculty",
      icon: GraduationCap,
      href: "/admin/faculty",
      key: "faculty",
    },
    {
      label: "Students",
      icon: Users,
      href: "/admin/students",
      key: "students",
    },
    {
      label: "Evaluation forms",
      icon: ClipboardCheck,
      href: "/admin/evaluation-forms",
      key: "forms",
    },
    {
      label: "Questionnaires",
      icon: FileText,
      href: "/admin/criteria",
      key: "criteria",
    },
    {
      label: "Reports",
      icon: BarChart3,
      href: "/admin/reports",
      key: "reports",
    },
  ];
  const studentNav: NavItem[] = [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/student/dashboard",
      key: "dashboard",
    },
    {
      label: "My evaluations",
      icon: ClipboardCheck,
      href: "/student/history",
      key: "history",
    },
  ];
  const facultyNav: NavItem[] = [
    {
      label: "My overview",
      icon: LayoutDashboard,
      href: "/faculty/dashboard",
      key: "dashboard",
    },
    {
      label: "Evaluation history",
      icon: ClipboardCheck,
      href: "/faculty/dashboard?tab=history",
      key: "history",
    },
  ];
  const items =
    role === "admin" ? adminNav : role === "student" ? studentNav : facultyNav;
  return (
    <aside
      className={`${mobile ? "flex" : "hidden lg:flex"} sticky top-0 h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 text-sidebar-foreground transition-all duration-200 ${collapsed ? "w-[76px]" : "w-[232px]"}`}
    >
      <div
        className={`flex items-center ${collapsed ? "justify-center" : "justify-between px-2"}`}
      >
        <Logo compact={collapsed} />
        {!collapsed && (
          <button
            onClick={onCollapse}
            className="rounded-lg p-2 text-subtle transition hover:bg-muted hover:text-foreground"
            aria-label="Collapse navigation"
          >
            <PanelLeftClose size={16} />
          </button>
        )}
        {collapsed && (
          <button
            onClick={onCollapse}
            className="absolute left-[63px] top-7 rounded-lg bg-card p-1.5 text-subtle shadow-sm"
            aria-label="Expand navigation"
          >
            <PanelLeftOpen size={14} />
          </button>
        )}
      </div>
      <div className={`mt-12 ${collapsed ? "px-0" : "px-2"}`}>
        <p
          className={`mb-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-subtle ${collapsed ? "text-center" : ""}`}
        >
          {collapsed ? "·" : role === "admin" ? "Workspace" : "Portal"}
        </p>
        <nav className="space-y-1">
          {items.map(item => {
            const active = item.key === currentKey;
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => onNavigate(item.href)}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[12px] font-bold transition ${active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_8px_20px_rgba(9,35,54,0.18)]" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"} ${collapsed ? "justify-center px-0" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>
      <div className="mt-auto space-y-1">
        {!collapsed && (
          <div className="mb-5 border-t border-sidebar-border px-1 pt-5">
            <div className="mb-3 flex items-center gap-2 text-success">
              <Sparkles size={15} />
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                Good to know
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Evaluation availability follows the current period configured by
              your administrator.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

// TopNav: sticky institutional context bar with semester, theme, role, and profile controls.
function Topbar({
  role,
  onMobileMenu,
  onSettings,
}: {
  role: Role;
  onMobileMenu: () => void;
  onSettings: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { profile, signOut } = useAuth();
  const periods = useQuery({
    queryKey: ["evaluation-periods"],
    queryFn: () =>
      api<{
        data: Array<{
          id: string;
          school_year: string;
          semester: string;
          is_active: boolean;
        }>;
      }>("/evaluation-periods"),
  });
  const activePeriod = periods.data?.data.find(period => period.is_active);
  const activePeriodLabel = activePeriod
    ? `${activePeriod.semester} ${activePeriod.school_year}`
    : periods.isLoading
      ? "Loading active period…"
      : "No active evaluation period";
  const info = profile
    ? {
        ...roleInfo[role],
        name: profile.full_name,
        initials: initials(profile.full_name),
      }
    : roleInfo[role];
  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-border bg-card/95 px-5 backdrop-blur-xl sm:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenu}
          aria-label="Open navigation"
          className="rounded-[8px] p-2 text-muted-foreground hover:bg-muted lg:hidden"
        >
          <Menu size={20} />
        </button>
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="hidden items-center gap-2 text-[10px] font-semibold text-subtle sm:flex">
          <span>OLAC</span>
          <ChevronRight size={13} />
          <span className="text-foreground">{activePeriodLabel}</span>
        </div>
      </div>
      <div className="flex-1" />
      <div className="relative flex items-center gap-2">
        <button
          onClick={toggleTheme}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <div className="hidden items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-[11px] font-bold text-muted-foreground sm:flex">
          <span
            className={`h-2 w-2 rounded-full ${role === "admin" ? "bg-accent" : role === "student" ? "bg-accent" : "bg-info"}`}
          />
          {info.label} portal
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Open account menu"
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-extrabold text-primary-foreground ${info.color}`}
              >
                {info.initials}
              </div>
              <span className="hidden sm:block">
                <span className="block text-[11px] font-extrabold text-foreground">
                  {info.name}
                </span>
                <span className="block text-[10px] text-subtle">
                  {info.label}
                </span>
              </span>
              <ChevronDown
                size={14}
                className="text-subtle"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <span className="block text-[11px] font-bold text-foreground">
                {info.name}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {info.label} portal
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onSettings}>
              <Settings2 size={15} />
              Account settings
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => void signOut()}
            >
              <LogOut size={15} />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

// App shell: combines the sticky navigation system, role workspace context, and responsive page frame.
function Shell({
  role,
  currentKey,
  children,
  title,
  eyebrow,
  action,
  onNavigate,
  onSettings,
}: {
  role: Role;
  currentKey: RouteKey;
  children: React.ReactNode;
  title: string;
  eyebrow: string;
  action?: React.ReactNode;
  onNavigate: (href: string) => void;
  onSettings: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <Sidebar
          role={role}
          currentKey={currentKey}
          collapsed={collapsed}
          onCollapse={() => setCollapsed(!collapsed)}
          onNavigate={onNavigate}
        />
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-primary/25 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="h-full w-[270px] bg-background p-4"
              onClick={event => event.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <Logo />
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="rounded-lg p-2 text-subtle"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="-mx-4 mt-8">
                <Sidebar
                  mobile
                  role={role}
                  currentKey={currentKey}
                  collapsed={false}
                  onCollapse={() => setMobileOpen(false)}
                  onNavigate={href => {
                    setMobileOpen(false);
                    onNavigate(href);
                  }}
                />
              </div>
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Topbar
            role={role}
            onMobileMenu={() => setMobileOpen(true)}
            onSettings={onSettings}
          />
          <main className="mx-auto max-w-[1480px] px-5 pb-12 pt-7 sm:px-8 lg:px-12">
            <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
              <div>
                <h1 className="font-display text-[36px] leading-[1.03] tracking-[-0.025em] text-foreground sm:text-[46px]">
                  {title}
                </h1>
                <p className="mt-3 flex items-center gap-2 text-[11px] font-bold text-muted-foreground">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${role === "faculty" ? "bg-info" : "bg-accent"}`}
                  />
                  {eyebrow}
                </p>
              </div>
              {action}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

type AdminDashboardData = {
  facultyCount: number;
  studentCount: number;
  activePeriod: { id: string; school_year: string; semester: string } | null;
  expectedEvaluations: number;
  submittedEvaluations: number;
  completionRate: number;
  overallAverage: number | null;
  departments: Array<{
    name: string;
    expectedEvaluations: number;
    submittedEvaluations: number;
    completionRate: number;
  }>;
};

function AdminDashboard({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  const overview = useQuery({
    queryKey: ["dashboard", "admin-overview"],
    queryFn: () =>
      api<{ data: AdminDashboardData }>("/dashboard/admin-overview"),
  });

  if (overview.isLoading) {
    return (
      <div className="grid gap-5" aria-label="Loading dashboard data">
        <div className="h-28 animate-pulse border border-border bg-card" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map(item => (
            <div
              key={item}
              className="h-36 animate-pulse border border-border bg-card"
            />
          ))}
        </div>
      </div>
    );
  }
  if (overview.error || !overview.data) {
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {overview.error?.message ?? "Dashboard data could not be loaded."}
      </div>
    );
  }

  const data = overview.data.data;
  const activePeriodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[23px] font-semibold tracking-[-0.025em] text-foreground">
              {data.activePeriod
                ? `Active period: ${activePeriodLabel}`
                : activePeriodLabel}
            </h2>
            <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
              {data.activePeriod
                ? `${data.submittedEvaluations} of ${data.expectedEvaluations} assigned evaluations have been submitted.`
                : "Create an active period before assigning evaluations."}
            </p>
          </div>
          <button
            onClick={() => onNavigate("/admin/evaluation-forms")}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 py-2.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90 lg:self-auto"
          >
            Open evaluation monitor <ArrowUpRight size={15} />
          </button>
        </div>
      </section>

      <section
        aria-label="Evaluation overview"
        className="grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-2 xl:grid-cols-4"
      >
        <article className="border-b border-border p-5 md:border-r xl:border-b-0">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Faculty members
            </p>
            <GraduationCap size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.facultyCount}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Current faculty records
          </p>
        </article>
        <article className="border-b border-border p-5 xl:border-b-0 xl:border-r">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Active students
            </p>
            <Users size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.studentCount}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Current student records
          </p>
        </article>
        <article className="border-b border-border p-5 md:border-b-0 md:border-r">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Evaluation completion
            </p>
            <ClipboardCheck
              size={18}
              className="text-info"
              aria-hidden="true"
            />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.submittedEvaluations}/{data.expectedEvaluations}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {data.completionRate}% of assignments submitted
          </p>
        </article>
        <article className="p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Overall average
            </p>
            <Star size={18} className="text-info" aria-hidden="true" />
          </div>
          <p className="mt-5 tabular-nums text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">
            {data.overallAverage?.toFixed(2) ?? "—"}
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {data.overallAverage === null
              ? "No scored evaluations yet"
              : "Average on a 4-point scale"}
          </p>
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(19rem,0.8fr)]">
        <article className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col justify-between gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-[16px] font-semibold text-foreground">
                Submission progress
              </h2>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Evaluation activity by department
              </p>
            </div>
            <span className="text-[12px] font-medium text-info">
              {activePeriodLabel}
            </span>
          </div>
          {data.activePeriod && data.departments.length > 0 ? (
            <div className="divide-y divide-border/70">
              {data.departments.map(department => (
                <div key={department.name} className="px-5 py-5 sm:px-6">
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <h3 className="text-[13px] font-semibold text-foreground">
                        {department.name}
                      </h3>
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        {department.submittedEvaluations} of{" "}
                        {department.expectedEvaluations} evaluations submitted
                      </p>
                    </div>
                    <span className="tabular-nums text-[15px] font-semibold text-foreground">
                      {department.completionRate}%
                    </span>
                  </div>
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                    aria-label={`${department.name} completion: ${department.completionRate}%`}
                  >
                    <div
                      className="h-full rounded-full bg-info"
                      style={{ width: `${department.completionRate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <ClipboardCheck
                size={22}
                className="mx-auto text-muted-foreground"
                aria-hidden="true"
              />
              <p className="mt-3 text-[13px] font-medium text-muted-foreground">
                No evaluation progress to show
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-muted-foreground">
                {data.activePeriod
                  ? "Create student-to-faculty assignments to begin tracking progress."
                  : "Create an active evaluation period before assigning evaluations."}
              </p>
            </div>
          )}
        </article>

        <aside className="overflow-hidden rounded-xl border border-border bg-muted/40">
          <div className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-[16px] font-semibold text-foreground">
              At a glance
            </h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Current administrative status
            </p>
          </div>
          <dl className="divide-y divide-border px-5 sm:px-6">
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Evaluation period
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-foreground">
                {activePeriodLabel}
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Assigned evaluations
              </dt>
              <dd className="mt-1 tabular-nums text-[13px] font-semibold text-foreground">
                {data.expectedEvaluations} total
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[12px] font-medium text-muted-foreground">
                Scoring status
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-foreground">
                {data.overallAverage === null
                  ? "No scores recorded"
                  : `${data.overallAverage.toFixed(2)} / 4.00 average`}
              </dd>
            </div>
          </dl>
          <div className="border-t border-border p-3">
            <button
              onClick={() => onNavigate("/admin/faculty")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              Manage faculty <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              onClick={() => onNavigate("/admin/students")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              Manage students <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              onClick={() => onNavigate("/admin/reports")}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-foreground hover:bg-card"
            >
              View reports <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}

type PersonProfile = { full_name: string } | Array<{ full_name: string }>;
type AdminRecords = {
  data: Array<any> | { activePeriod: any | null; assignments: Array<any> };
};

function profileName(profile: PersonProfile | null | undefined) {
  if (!profile) return "Unknown person";
  return Array.isArray(profile)
    ? (profile[0]?.full_name ?? "Unknown person")
    : profile.full_name;
}

function AdminDataPage({
  type,
}: {
  type: "faculty" | "students" | "criteria" | "forms";
}) {
  const [search, setSearch] = useState("");
  const records = useQuery<AdminRecords>({
    queryKey: ["admin", type],
    queryFn: () => {
      if (type === "faculty") return api<AdminRecords>("/faculty");
      if (type === "students") return api<AdminRecords>("/students");
      if (type === "criteria") return api<AdminRecords>("/criteria");
      return api<AdminRecords>("/evaluations/monitor");
    },
  });

  if (records.isLoading)
    return <LoadingPanel label="Loading records from Supabase…" />;
  if (records.error)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {records.error.message}
      </div>
    );

  if (type === "criteria") {
    const groups = (records.data?.data as Array<any> | undefined) ?? [];
    const filtered = groups.filter((group: any) =>
      [
        group.name,
        ...group.criteria.map((criterion: any) => criterion.description),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
    return (
      <section className="space-y-4">
        <div className="flex justify-end">
          <QuestionnaireEditor kind="category" />
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search questionnaire categories or questions…"
        />
        {filtered.length === 0 ? (
          <EmptyPanel label="No questionnaire categories match your search." />
        ) : (
          filtered.map((group: any) => {
            const activeCriteria = group.criteria.filter(
              (criterion: any) => criterion.is_active
            );
            const weight = group.criteria.reduce(
              (total: number, criterion: any) =>
                total + Number(criterion.weight),
              0
            );
            return (
              <article
                key={group.id}
                className="rounded-xl border border-border bg-card p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-info-muted text-info">
                      <BookOpen size={18} />
                    </div>
                    <div>
                      <h2 className="font-display text-[22px] text-foreground">
                        {group.name}
                      </h2>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {activeCriteria.length} active of{" "}
                        {group.criteria.length} question
                        {group.criteria.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  <span className="bg-info-muted px-3 py-1.5 text-[10px] font-extrabold text-info">
                    {weight.toFixed(2)} total relative weight
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <QuestionnaireEditor
                    kind="category"
                    id={group.id}
                    name={group.name}
                    orderIndex={group.order_index}
                  />
                  <QuestionnaireEditor kind="question" categoryId={group.id} />
                </div>
                <ul className="mt-5 divide-y divide-border/70 border-t border-border/70">
                  {group.criteria.map((criterion: any) => (
                    <li
                      key={criterion.id}
                      className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 text-[11px] text-muted-foreground sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                    >
                      <span className="col-span-2 sm:col-span-1">
                        {criterion.description}
                      </span>
                      <span className="shrink-0 font-bold text-muted-foreground">
                        {Number(criterion.weight).toFixed(2)} weight ·{" "}
                        {criterion.is_active ? "Active" : "Inactive"}
                      </span>
                      <QuestionnaireEditor
                        kind="question"
                        id={criterion.id}
                        categoryId={group.id}
                        description={criterion.description}
                        weight={criterion.weight}
                        isActive={criterion.is_active}
                      />
                    </li>
                  ))}
                </ul>
              </article>
            );
          })
        )}
      </section>
    );
  }

  if (type === "forms") {
    const monitor = (records.data?.data as
      { activePeriod: any | null; assignments: Array<any> } | undefined) ?? {
      activePeriod: null,
      assignments: [],
    };
    const filtered = monitor.assignments.filter((assignment: any) =>
      [
        profileName(assignment.faculty?.profile),
        profileName(assignment.student?.profile),
        assignment.course_code,
        assignment.faculty?.department,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
    return (
      <section className="space-y-4">
        <PeriodAdministration />
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-subtle">
            Active period
          </p>
          <p className="mt-1 font-display text-[22px] text-foreground">
            {monitor.activePeriod
              ? `${monitor.activePeriod.semester} · ${monitor.activePeriod.school_year}`
              : "No active evaluation period"}
          </p>
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search assignments by faculty, student, or course…"
        />
        <RecordTable
          headers={["Faculty", "Student", "Course", "Status"]}
          rows={filtered.map((assignment: any) => [
            profileName(assignment.faculty?.profile),
            profileName(assignment.student?.profile),
            assignment.course_code || "No course code",
            assignment.isSubmitted ? "Submitted" : "Pending",
          ])}
          emptyLabel={
            monitor.activePeriod
              ? "No active evaluation assignments match your search."
              : "Create an active period and assignments to monitor submissions."
          }
        />
      </section>
    );
  }

  const people = (records.data?.data as Array<any> | undefined) ?? [];
  const filtered = people.filter((person: any) =>
    [
      profileName(person.profile),
      person.department,
      person.position,
      person.employee_number,
      person.course,
      person.student_number,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const isFaculty = type === "faculty";
  return (
    <section className="space-y-4">
      <div className="flex justify-end gap-3">
        {!isFaculty && <StudentImport />}
        <PersonEditor type={isFaculty ? "faculty" : "students"} />
      </div>
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder={
          isFaculty
            ? "Search faculty by name, department, or employee number…"
            : "Search students by name, course, or student number…"
        }
      />
      <RecordTable
        headers={
          isFaculty
            ? [
                "Faculty member",
                "Department",
                "Position",
                "Employee number",
                "Actions",
              ]
            : ["Student", "Course", "Year level", "Student number", "Actions"]
        }
        rows={filtered.map((person: any) =>
          isFaculty
            ? [
                profileName(person.profile),
                person.department,
                person.position,
                person.employee_number,
                <div key={person.id} className="flex gap-2">
                  <PersonEditor
                    type="faculty"
                    id={person.id}
                    initialValues={{
                      fullName: profileName(person.profile),
                      employeeNumber: person.employee_number,
                      department: person.department,
                      position: person.position,
                    }}
                  />
                  <ArchiveAccount
                    id={person.id}
                    archived={!!person.profile?.archived_at}
                  />
                </div>,
              ]
            : [
                profileName(person.profile),
                person.course,
                `Year ${person.year_level}`,
                person.student_number,
                <div key={person.id} className="flex gap-2">
                  <PersonEditor
                    type="students"
                    id={person.id}
                    initialValues={{
                      fullName: profileName(person.profile),
                      studentNumber: person.student_number,
                      course: person.course,
                      yearLevel: String(person.year_level),
                    }}
                  />
                  <ArchiveAccount
                    id={person.id}
                    archived={!!person.profile?.archived_at}
                  />
                </div>,
              ]
        )}
        emptyLabel={`No ${isFaculty ? "faculty" : "student"} records match your search.`}
      />
    </section>
  );
}

function SearchInput({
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

function RecordTable({
  headers,
  rows,
  emptyLabel,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  emptyLabel: string;
}) {
  return (
    <div className="overflow-hidden border border-border bg-card">
      <div className="overflow-x-auto">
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
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={headers.length}
                  className="px-5 py-12 text-center text-[12px] font-semibold text-subtle"
                >
                  {emptyLabel}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center text-[12px] font-semibold text-muted-foreground">
      {label}
    </div>
  );
}

function EmptyPanel({ label }: { label: string }) {
  return (
    <div className="border border-dashed border-border bg-card p-8 text-center text-[12px] font-semibold text-muted-foreground">
      {label}
    </div>
  );
}

type ReportOverview = {
  activePeriod: { id: string; school_year: string; semester: string } | null;
  faculty: Array<{
    faculty_id: string;
    faculty_name: string;
    department: string;
    position: string;
    response_count: number | string;
    overall_score: number | string;
    interpretation: string;
  }>;
  categoryScores: Array<{ name: string; score: number }>;
  responseCount: number;
};

function ReportsConnected() {
  const [department, setDepartment] = useState("All departments");
  const report = useQuery({
    queryKey: ["reports", "overview"],
    queryFn: () => api<{ data: ReportOverview }>("/reports/overview"),
  });
  if (report.isLoading)
    return <LoadingPanel label="Loading report data from Supabase…" />;
  if (report.error || !report.data)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {report.error?.message ?? "Report data could not be loaded."}
      </div>
    );

  const data = report.data.data;
  const departments = Array.from(
    new Set(data.faculty.map(faculty => faculty.department))
  ).sort();
  const faculty = data.faculty.filter(
    person =>
      department === "All departments" || person.department === department
  );
  const periodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3 border border-border bg-card p-3">
        <label className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-subtle">
          Department
        </label>
        <select
          value={department}
          onChange={event => setDepartment(event.target.value)}
          className="h-10 border border-border/70 bg-card px-3 text-[11px] font-bold text-muted-foreground outline-none"
        >
          <option>All departments</option>
          {departments.map(item => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <span className="ml-auto text-[11px] font-semibold text-muted-foreground">
          {periodLabel}
        </span>
      </div>
      {data.activePeriod === null ? (
        <EmptyPanel label="Create an active evaluation period before viewing performance reports." />
      ) : faculty.length === 0 ? (
        <EmptyPanel label="No scored evaluations are available for this period and department yet." />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-display text-[23px] text-foreground">
              Faculty performance
            </h2>
            <p className="mt-1 text-[11px] text-subtle">
              {data.responseCount} submitted evaluation
              {data.responseCount === 1 ? "" : "s"}
            </p>
            <div className="mt-8 space-y-5">
              {faculty.map((person, index) => {
                const score = Number(person.overall_score);
                return (
                  <div
                    key={person.faculty_id}
                    className="flex items-center gap-3"
                  >
                    <span className="w-5 text-center font-display text-[18px] text-subtle">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Avatar name={person.faculty_name} tone="teal" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-extrabold text-foreground">
                            {person.faculty_name}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {person.department}
                          </p>
                        </div>
                        <span className="font-display text-[18px] text-foreground">
                          {score.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden bg-muted">
                        <div
                          className="h-full bg-info"
                          style={{ width: `${(score / 4) * 100}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {person.response_count} response
                        {Number(person.response_count) === 1 ? "" : "s"} ·{" "}
                        {person.interpretation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="border border-border bg-muted p-5 sm:p-6">
            <h2 className="font-display text-[23px] text-foreground">
              Category averages
            </h2>
            <div className="mt-8 space-y-6">
              {data.categoryScores.map(category => (
                <div key={category.name}>
                  <div className="mb-2 flex items-end justify-between">
                    <span className="text-[11px] font-extrabold text-muted-foreground">
                      {category.name}
                    </span>
                    <span className="font-display text-[25px] text-foreground">
                      {category.score.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden bg-card">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${(category.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

type FacultyOverview = {
  criteria?: Array<{ id: string; description: string; score: number }>;
  activePeriod: { id: string; school_year: string; semester: string } | null;
  responseCount: number;
  overallScore: number | null;
  interpretation: string | null;
  categoryScores: Array<{ name: string; score: number }>;
  history: Array<{
    period_id: string;
    response_count: number | string;
    overall_score: number | string;
    interpretation: string;
    period: { school_year: string; semester: string } | null;
  }>;
};

function FacultyDashboardConnected() {
  const [tab, setTab] = useState<"summary" | "history">("summary");
  const overview = useQuery({
    queryKey: ["dashboard", "faculty-overview"],
    queryFn: () =>
      api<{ data: FacultyOverview }>("/dashboard/faculty-overview"),
  });
  if (overview.isLoading)
    return (
      <LoadingPanel label="Loading your evaluation results from Supabase…" />
    );
  if (overview.error || !overview.data)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {overview.error?.message ??
          "Faculty dashboard data could not be loaded."}
      </div>
    );

  const data = overview.data.data;
  const periodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";
  const score = data.overallScore;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Overall performance"
          value={score?.toFixed(2) ?? "—"}
          note={data.interpretation ?? "No scored evaluations yet"}
          icon={Star}
          tone="bg-warning-muted"
        />
        <StatCard
          label="Responses received"
          value={String(data.responseCount)}
          note={periodLabel}
          icon={ClipboardCheck}
          tone="bg-info-muted"
        />
        <StatCard
          label="Categories scored"
          value={String(data.categoryScores.length)}
          note={
            data.categoryScores.length
              ? "Current-period category averages"
              : "No category averages yet"
          }
          icon={BookOpen}
          tone="bg-destructive-muted"
        />
      </div>
      <div className="mt-6 flex w-fit gap-1 bg-muted p-1">
        <button
          onClick={() => setTab("summary")}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "summary" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          Score summary
        </button>
        <button
          onClick={() => setTab("history")}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "history" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          History
        </button>
      </div>
      {tab === "summary" ? (
        <section className="mt-4 rounded-xl border border-border bg-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className="font-display text-[27px] text-foreground">
                Current-period category averages
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-subtle">
                {periodLabel}. Results only appear after student evaluations are
                submitted.
              </p>
            </div>
            <div className="bg-info-muted px-4 py-3 text-center">
              <p className="font-display text-[30px] leading-none text-info">
                {score?.toFixed(2) ?? "—"}
              </p>
              <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-success">
                {data.interpretation ?? "Awaiting responses"}
              </p>
            </div>
          </div>
          {!!data.criteria?.length && (
            <div className="my-6 space-y-3">
              <h3 className="font-semibold">Question breakdown</h3>
              {data.criteria.map(q => (
                <div
                  key={q.id}
                  className="flex justify-between gap-4 border-b py-2 text-sm"
                >
                  <span>{q.description}</span>
                  <span className="tabular-nums">
                    {Number(q.score).toFixed(2)} / 4
                  </span>
                </div>
              ))}
            </div>
          )}
          {data.categoryScores.length === 0 ? (
            <EmptyPanel label="No scored responses have been recorded for the active period." />
          ) : (
            <div className="mt-9 space-y-7">
              {data.categoryScores.map((category, index) => (
                <div key={category.name}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-muted-foreground">
                      {category.name}
                    </span>
                    <span className="font-display text-[22px] text-foreground">
                      {category.score.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden bg-muted">
                    <div
                      className={
                        index % 2 ? "h-full bg-info" : "h-full bg-accent"
                      }
                      style={{ width: `${(category.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="mt-4 rounded-xl border border-border bg-card p-6">
          <h2 className="font-display text-[25px] text-foreground">
            Evaluation history
          </h2>
          <RecordTable
            headers={["Period", "Responses", "Overall score", "Interpretation"]}
            rows={data.history.map(item => [
              item.period
                ? `${item.period.semester} · ${item.period.school_year}`
                : "Archived period",
              String(item.response_count),
              Number(item.overall_score).toFixed(2),
              item.interpretation,
            ])}
            emptyLabel="No scored evaluation periods are available yet."
          />
        </section>
      )}
    </>
  );
}

// Data table workspace: filterable records, semantic statuses, row selection, and bulk actions.
function AdminListPage({
  type,
  onNavigate,
}: {
  type: "faculty" | "students" | "criteria" | "forms";
  onNavigate: (href: string) => void;
}) {
  const titles = {
    faculty: [
      "Faculty directory",
      "Manage faculty records and monitor performance.",
    ],
    students: [
      "Student directory",
      "Keep student profiles and enrollment details up to date.",
    ],
    criteria: [
      "Questionnaires",
      "Shape the questions behind every evaluation.",
    ],
    forms: [
      "Evaluation monitor",
      "Track submissions, completion, and active period status.",
    ],
  } as const;
  const [title, description] = titles[type];
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState("All statuses");
  const [selected, setSelected] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);
  const isFaculty = type === "faculty";
  const isStudents = type === "students";
  const isCriteria = type === "criteria";
  const rows = isFaculty
    ? faculty
    : isStudents
      ? [
          {
            name: "Nadine Flores",
            id: "2024-01842",
            course: "BS Computer Science",
            year: "3rd year",
            status: "Active",
            department: "BS Computer Science",
          },
          {
            name: "Gabriel Lim",
            id: "2023-00917",
            course: "BS Business Administration",
            year: "4th year",
            status: "Active",
            department: "BS Business Administration",
          },
          {
            name: "Sofia Mendoza",
            id: "2025-02104",
            course: "BS Computer Science",
            year: "2nd year",
            status: "Active",
            department: "BS Computer Science",
          },
          {
            name: "Jared Tan",
            id: "2022-00631",
            course: "College of Arts and Sciences",
            year: "4th year",
            status: "On leave",
            department: "College of Arts and Sciences",
          },
        ]
      : isCriteria
        ? criteria
        : [
            {
              name: "Dr. Maria Santos",
              id: "CS 204",
              course: "48 of 52 responses",
              year: "92% complete",
              status: "Open",
              department: "BS Computer Science",
            },
            {
              name: "Adrian Andrew Balita",
              id: "IT 301",
              course: "41 of 48 responses",
              year: "85% complete",
              status: "Open",
              department: "BS Business Administration",
            },
            {
              name: "Martin Bonifacio",
              id: "CS 302",
              course: "36 of 44 responses",
              year: "82% complete",
              status: "Open",
              department: "BS Computer Science",
            },
            {
              name: "Marion Acierto-Ringor",
              id: "MMA 105",
              course: "29 of 38 responses",
              year: "76% complete",
              status: "Open",
              department: "College of Arts and Sciences",
            },
          ];
  const filtered = rows.filter(
    (row: any) =>
      JSON.stringify(row).toLowerCase().includes(search.toLowerCase()) &&
      (department === "All departments" || row.department === department) &&
      (status === "All statuses" || row.status === status)
  );
  const ids = filtered.map((row: any) => row.id ?? row.name);
  const allSelected = ids.length > 0 && ids.every(id => selected.includes(id));
  const toggleAll = () =>
    setSelected(
      allSelected
        ? selected.filter(id => !ids.includes(id))
        : Array.from(new Set([...selected, ...ids]))
    );
  const bulk = (action: string) => {
    toast(
      `${action} ${selected.length} selected ${isFaculty ? "faculty records" : "student records"}.`
    );
    setSelected([]);
  };
  if (isCriteria)
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
              size={16}
            />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search criteria..."
              className="h-11 w-full bg-muted pl-10 pr-4 text-[12px] font-semibold text-foreground outline-none focus:ring-2 focus:ring-success-muted"
            />
          </div>
          <Button
            onClick={() => setShowModal(true)}
            className="h-11 bg-primary px-4 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
          >
            <Plus size={15} /> Add criterion
          </Button>
        </div>
        {criteria.map(group => (
          <div
            key={group.id}
            className="rounded-xl border border-border bg-card p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="flex h-10 w-10 items-center justify-center bg-info-muted text-info">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 className="font-display text-[21px] text-foreground">
                    {group.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-subtle">
                    {group.description}
                  </p>
                </div>
              </div>
              <span className="bg-info-muted px-3 py-1.5 text-[10px] font-extrabold text-info">
                {group.weight}% weight
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 border border-border bg-card p-3">
        <div className="flex flex-col gap-2 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
              size={16}
            />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={
                isFaculty
                  ? "Search faculty by name, department, or ID"
                  : "Search students by name, course, or ID"
              }
              className="h-11 w-full bg-muted pl-10 pr-4 text-[12px] font-semibold text-foreground outline-none focus:ring-2 focus:ring-success-muted"
            />
          </div>
          <select
            value={department}
            onChange={event => setDepartment(event.target.value)}
            className="h-11 border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground outline-none"
          >
            <option>All departments</option>
            <option>BS Computer Science</option>
            <option>BS Business Administration</option>
            <option>College of Arts and Sciences</option>
          </select>
          <select
            value={status}
            onChange={event => setStatus(event.target.value)}
            className="h-11 border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground outline-none"
          >
            <option>All statuses</option>
            <option>Active</option>
            <option>On leave</option>
            <option>Open</option>
          </select>
          <Button
            onClick={() => setShowModal(true)}
            className="h-11 bg-accent px-4 text-[11px] font-extrabold text-accent-foreground hover:bg-accent/90"
          >
            <Plus size={15} /> Add {isFaculty ? "faculty" : "student"}
          </Button>
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="text-[11px] font-extrabold text-foreground">
              {selected.length} selected
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => bulk("Export")}
                className="border border-border px-3 py-2 text-[10px] font-extrabold text-muted-foreground"
              >
                Export
              </button>
              <button
                onClick={() => bulk(isFaculty ? "Archive" : "Message")}
                className="bg-primary px-3 py-2 text-[10px] font-extrabold text-primary-foreground"
              >
                {isFaculty ? "Archive" : "Message"}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="table-surface overflow-hidden border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-border/70 bg-background text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                <th className="w-10 px-5 py-4">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all visible records"
                  />
                </th>
                <th className="py-4">
                  {isFaculty ? "Faculty member" : "Student"}
                </th>
                <th className="py-4">{isFaculty ? "Department" : "Course"}</th>
                <th className="py-4">
                  {isFaculty ? "Evaluations" : "Year level"}
                </th>
                <th className="py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row: any) => {
                const id = row.id ?? row.name;
                const checked = selected.includes(id);
                const displayStatus = row.status ?? "On track";
                return (
                  <tr
                    key={id}
                    className={`border-b border-border/70 last:border-0 ${checked ? "bg-info-muted/40" : ""}`}
                  >
                    <td className="px-5 py-4">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelected(
                            checked
                              ? selected.filter(value => value !== id)
                              : [...selected, id]
                          )
                        }
                        aria-label={`Select ${row.name}`}
                      />
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        {isFaculty ? (
                          <Avatar name={row.name} tone={row.tone} size="sm" />
                        ) : (
                          <Avatar name={row.name} tone="teal" size="sm" />
                        )}
                        <div>
                          <p className="text-[11px] font-extrabold text-foreground">
                            {row.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-subtle">
                            {isFaculty ? row.position : row.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-muted-foreground">
                      {isFaculty ? row.department : row.course}
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-muted-foreground">
                      {isFaculty ? row.evaluations : row.year}
                    </td>
                    <td className="py-4">
                      <span
                        className={`px-2.5 py-1 text-[9px] font-extrabold ${displayStatus === "On leave" ? "bg-warning-muted text-warning" : "bg-info-muted text-info"}`}
                      >
                        {displayStatus}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() =>
                          toast(
                            "Record actions will be connected to the backend later."
                          )
                        }
                        className="p-2 text-subtle hover:bg-muted"
                      >
                        <MoreHorizontal size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-[12px] font-semibold text-subtle"
                  >
                    No records match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border/70 px-5 py-4 text-[10px] font-bold text-subtle">
          <span>
            Showing {filtered.length} of {rows.length} records
          </span>
          <button
            onClick={() => {
              setSearch("");
              setDepartment("All departments");
              setStatus("All statuses");
            }}
            className="text-success"
          >
            Clear filters
          </button>
        </div>
      </div>
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/30 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md border border-border bg-card p-6"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[22px] text-foreground">
                Add {isFaculty ? "faculty member" : "student"}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
              This frontend form is ready for backend wiring. Your selected
              filters and table state remain intact.
            </p>
            <Button
              onClick={() => setShowModal(false)}
              className="mt-6 w-full bg-primary text-primary-foreground"
            >
              Close preview
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function ReportsPage() {
  const [department, setDepartment] = useState("All departments");
  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-[18px] border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            value={department}
            onChange={event => setDepartment(event.target.value)}
            className="h-10 rounded-[8px] border border-border/70 bg-card px-3 text-[11px] font-bold text-muted-foreground outline-none"
          >
            <option>All departments</option>
            <option>BS Computer Science</option>
            <option>BS Business Administration</option>
            <option>College of Arts and Sciences</option>
          </select>
          <button
            onClick={() => toast("Period selector is ready for API wiring.")}
            className="flex h-10 items-center gap-2 rounded-[8px] border border-border/70 px-3 text-[11px] font-bold text-muted-foreground"
          >
            <Filter size={14} /> First semester 2026–2027
          </button>
        </div>
        <Button
          onClick={() =>
            toast(
              "CSV export is a frontend placeholder until the report endpoint is connected."
            )
          }
          className="h-10 rounded-[8px] bg-primary px-4 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
        >
          <Download size={15} /> Export report
        </Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-[23px] text-foreground">
                Faculty performance
              </h2>
              <p className="mt-1 text-[11px] text-subtle">
                {department} · 1,096 submitted forms
              </p>
            </div>
            <button
              onClick={() =>
                toast("Chart range controls are a frontend preview.")
              }
              className="rounded-lg p-2 text-subtle hover:bg-muted"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
          <div className="mt-8 space-y-5">
            {faculty.map((person, index) => (
              <div key={person.id} className="flex items-center gap-3">
                <span className="w-4 text-center font-display text-[18px] text-subtle">
                  0{index + 1}
                </span>
                <Avatar name={person.name} tone={person.tone} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <p className="truncate text-[11px] font-extrabold text-foreground">
                      {person.name}
                    </p>
                    <span className="font-display text-[18px] text-foreground">
                      {person.score}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${index === 0 ? "bg-accent" : index === 1 ? "bg-info" : index === 2 ? "bg-accent" : "bg-info"}`}
                      style={{ width: `${(person.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-[12px] border border-border bg-muted p-5 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-6">
          <h2 className="font-display text-[23px] text-foreground">
            Where the pulse is strongest
          </h2>
          <div className="mt-8 space-y-7">
            {chartData.map(item => (
              <div key={item.label}>
                <div className="mb-2 flex items-end justify-between">
                  <span className="text-[11px] font-extrabold text-muted-foreground">
                    {item.label}
                  </span>
                  <span className="font-display text-[25px] text-foreground">
                    {item.value}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-card">
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: item.width }}
                  />
                </div>
                <p className="mt-2 text-[10px] text-subtle">
                  {item.label === "Academic"
                    ? "Clear, prepared, and knowledgeable"
                    : item.label === "Learning"
                      ? "Engaging and feedback-rich"
                      : "Respectful and available"}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-9 rounded-[10px] bg-card px-4 py-3">
            <div className="flex items-center gap-2 text-[10px] font-extrabold text-success">
              <ShieldCheck size={15} /> All scores use the 4-point Likert scale
            </div>
            <p className="mt-1 pl-5 text-[10px] leading-relaxed text-subtle">
              3.25–4.00 is interpreted as Strongly Agree.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function StudentDashboard({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
        <div className="relative overflow-hidden rounded-[12px] border border-border/70 bg-warning-muted p-6 shadow-sm sm:p-8">
          <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border-[24px] border-white/15" />
          <div className="absolute -bottom-16 right-16 h-36 w-36 rounded-full border-[18px] border-foreground/10" />
          <div className="relative max-w-md">
            <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-[8px] bg-card/40 text-warning-foreground">
              <Sparkles size={19} />
            </div>
            <h2 className="font-display text-[32px] leading-tight text-foreground">
              Your feedback matters to the people teaching you.
            </h2>
            <p className="mt-3 max-w-sm text-[12px] font-semibold leading-relaxed text-warning-foreground">
              Take a few minutes to share thoughtful feedback with the faculty
              members guiding your semester.
            </p>
            <Button
              onClick={() => onNavigate("/student/evaluate/1")}
              className="mt-7 rounded-[8px] bg-primary px-4 py-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
            >
              Start an evaluation <ArrowDownRight size={15} />
            </Button>
          </div>
        </div>
        <div className="rounded-[12px] border border-border bg-primary p-6 text-primary-foreground shadow-[0_4px_16px_rgba(15,54,91,0.12)] sm:p-8">
          <div className="mt-3 flex items-end justify-between">
            <h2 className="font-display text-[44px] leading-none">
              1{" "}
              <span className="font-sans text-[18px] font-semibold text-primary-foreground/45">
                of 3
              </span>
            </h2>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
              submitted
            </span>
          </div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-primary-foreground/15">
            <div className="h-full w-1/3 rounded-full bg-accent" />
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-primary-foreground/55">
            You have 2 faculty evaluations left to complete before{" "}
            <span className="font-bold text-primary-foreground/80">
              September 27
            </span>
            .
          </p>
        </div>
      </div>
      <div className="mt-7 flex items-center justify-between">
        <div>
          <h2 className="font-display text-[25px] text-foreground">
            Faculty waiting for your feedback
          </h2>
        </div>
        <button
          onClick={() => onNavigate("/student/history")}
          className="hidden items-center gap-1 text-[11px] font-extrabold text-warning sm:flex"
        >
          View history <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {pendingFaculty.map((person, index) => (
          <div
            key={person.id}
            className="group border border-border bg-card p-5 transition hover:border-info/40 hover:shadow-[0_18px_34px_rgba(32,61,64,0.08)]"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Avatar name={person.name} tone={person.tone} />
                <div>
                  <p className="text-[12px] font-extrabold text-foreground">
                    {person.name}
                  </p>
                  <p className="mt-1 text-[10px] text-subtle">
                    {person.position}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-warning-muted px-2 py-1 text-[9px] font-extrabold text-warning">
                Pending
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
              <div>
                <p className="text-[10px] font-extrabold text-muted-foreground">
                  {person.course}
                </p>
                <p className="mt-1 text-[10px] text-subtle">{person.due}</p>
              </div>
              <button
                onClick={() => onNavigate(`/student/evaluate/${person.id}`)}
                className="flex items-center gap-1 rounded-[8px] bg-primary px-3 py-2.5 text-[10px] font-extrabold text-primary-foreground transition hover:bg-primary/90"
              >
                Evaluate <ChevronRight size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-7 rounded-[10px] border border-border bg-muted p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-card text-success">
            <LifeBuoy size={17} />
          </div>
          <div>
            <p className="text-[11px] font-extrabold text-success">
              A little reminder
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-subtle">
              Your responses are confidential and are only shared as part of an
              aggregated faculty report.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function StudentHistory() {
  return (
    <div className="rounded-[12px] border border-border bg-card shadow-[0_2px_10px_rgba(15,54,91,0.05)]">
      <div className="border-b border-border/70 p-5 sm:p-6">
        <h2 className="font-display text-[25px] text-foreground">
          Evaluation history
        </h2>
        <p className="mt-1 text-[11px] text-subtle">
          Submitted evaluations are final and cannot be edited.
        </p>
      </div>
      <div className="divide-y divide-border/70">
        {[
          {
            person: faculty[3],
            course: "MMA 105 · Digital Design",
            date: "September 04, 2026",
          },
          {
            person: faculty[1],
            course: "IT 301 · Systems Administration",
            date: "August 28, 2026",
          },
        ].map(item => (
          <div
            key={item.person.id}
            className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="flex items-center gap-3">
              <Avatar name={item.person.name} tone={item.person.tone} />
              <div>
                <p className="text-[12px] font-extrabold text-foreground">
                  {item.person.name}
                </p>
                <p className="mt-1 text-[10px] text-subtle">{item.course}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 sm:pr-3">
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-subtle">
                  Submitted
                </p>
                <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                  {item.date}
                </p>
              </div>
              <span className="rounded-full bg-info-muted px-2.5 py-1 text-[9px] font-extrabold text-info">
                Submitted
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Evaluation form wizard: sticky progress context, sectioned Likert inputs, review, and completion states.
function EvaluationPage({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const selectedFaculty = faculty[1];
  const totalQuestions = criteria.reduce((sum, item) => sum + item.count, 0);
  const answered = Object.keys(ratings).length;
  const ratingLabels = [
    "",
    "Strongly Disagree",
    "Disagree",
    "Agree",
    "Strongly Agree",
  ];
  const handleRating = (id: string, value: number) =>
    setRatings(current => ({ ...current, [id]: value }));
  const computedAverage = answered
    ? (
        Object.values(ratings).reduce((sum, value) => sum + value, 0) / answered
      ).toFixed(2)
    : "—";
  if (step === "done")
    return (
      <div className="mx-auto max-w-2xl rounded-[14px] border border-border bg-card p-8 text-center shadow-[0_12px_30px_rgba(32,61,64,0.06)] sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-info-muted text-info">
          <Check size={28} />
        </div>
        <h2 className="font-display text-[34px] text-foreground">
          Thank you for your feedback.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[12px] leading-relaxed text-subtle">
          Your response about {selectedFaculty.name} has been securely recorded
          for the first semester of 2026–2027.
        </p>
        <Button
          onClick={() => onNavigate("/student/dashboard")}
          className="mt-8 rounded-[8px] bg-primary px-5 py-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
        >
          Return to overview
        </Button>
      </div>
    );
  return (
    <div className="mx-auto max-w-4xl">
      <button
        onClick={() => onNavigate("/student/dashboard")}
        className="mb-6 flex items-center gap-2 text-[11px] font-extrabold text-subtle hover:text-foreground"
      >
        <ArrowLeft size={15} /> Back to overview
      </button>
      <div className="mb-5 rounded-[12px] bg-primary p-6 text-primary-foreground sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div className="flex items-center gap-4">
            <Avatar name={selectedFaculty.name} tone="coral" size="lg" />
            <div>
              <h1 className="font-display text-[29px] text-primary-foreground">
                {selectedFaculty.name}
              </h1>
              <p className="mt-1 text-[11px] text-primary-foreground/55">
                {selectedFaculty.position} · {selectedFaculty.department}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary-foreground/45">
              Progress
            </p>
            <p className="mt-1 font-display text-[24px] text-accent">
              {answered}{" "}
              <span className="font-sans text-[13px] text-primary-foreground/45">
                / {totalQuestions}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-7 h-1.5 overflow-hidden rounded-full bg-primary-foreground/15">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{
              width: `${Math.max(4, (answered / totalQuestions) * 100)}%`,
            }}
          />
        </div>
      </div>
      {step === "review" ? (
        <div className="rounded-[12px] border border-border bg-card p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-8">
          <h2 className="font-display text-[27px] text-foreground">
            Your feedback is ready.
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {criteria.map(item => (
              <div key={item.id} className="rounded-[10px] bg-muted p-4">
                <p className="text-[10px] font-extrabold text-muted-foreground">
                  {item.title}
                </p>
                <p className="mt-2 font-display text-[26px] text-foreground">
                  {(
                    Object.entries(ratings)
                      .slice(0, item.count)
                      .reduce((sum, [, value]) => sum + value, 0) /
                    Math.max(1, Math.min(item.count, answered))
                  ).toFixed(2)}
                </p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-subtle">
                  weighted preview
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-[10px] border border-border/70 p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-subtle">
              Overall comment
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              {comment || "No comment added."}
            </p>
          </div>
          <div className="mt-7 flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
            <button
              onClick={() => setStep("form")}
              className="rounded-[8px] px-4 py-3 text-[11px] font-extrabold text-subtle hover:bg-muted"
            >
              Edit responses
            </button>
            <Button
              onClick={() => setStep("done")}
              className="rounded-[8px] bg-accent px-5 py-3 text-[11px] font-extrabold text-accent-foreground hover:bg-accent/90"
            >
              <Check size={15} /> Submit evaluation
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {criteria.map(group => (
            <div
              key={group.id}
              className="rounded-xl border border-border bg-card p-5 sm:p-7"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <h2 className="font-display text-[23px] text-foreground">
                    {group.title}
                  </h2>
                  <p className="mt-1 text-[11px] text-subtle">
                    {group.description} · {group.weight}% of overall score
                  </p>
                </div>
                <span className="text-[10px] font-bold text-subtle">
                  {Math.min(group.count, answered)} / {group.count} answered
                </span>
              </div>
              <div className="mt-6 space-y-5">
                {Array.from({ length: group.count }).map((_, index) => {
                  const id = `${group.id}-${index}`;
                  const prompt = [
                    "Demonstrates strong command of the subject matter.",
                    "Explains lessons clearly and thoroughly.",
                    "Provides fair and accurate assessment of student work.",
                    "Uses class time effectively.",
                    "Treats students with respect and fairness.",
                  ][index % 5];
                  return (
                    <div
                      key={id}
                      className="border-t border-border/70 pt-5 first:border-t-0 first:pt-0"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="max-w-lg text-[12px] font-semibold leading-relaxed text-muted-foreground">
                          <span className="mr-2 text-[10px] font-extrabold text-subtle/60">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          {prompt}
                        </p>
                        <div className="grid grid-cols-4 gap-1.5 sm:w-[300px]">
                          {[1, 2, 3, 4].map(value => (
                            <button
                              key={value}
                              onClick={() => handleRating(id, value)}
                              className={`rounded-[8px] px-1 py-2.5 text-center transition ${ratings[id] === value ? "bg-primary text-primary-foreground shadow-[0_6px_12px_rgba(32,61,64,0.14)]" : "bg-muted text-subtle hover:bg-success-muted hover:text-success"}`}
                            >
                              <span className="block font-display text-[17px]">
                                {value}
                              </span>
                              <span className="mt-0.5 block whitespace-normal px-0.5 text-[8px] leading-[1.05] font-bold uppercase tracking-wide">
                                {ratingLabels[value]}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-7">
            <h2 className="font-display text-[23px] text-foreground">
              Anything else to share?
            </h2>
            <textarea
              value={comment}
              onChange={event => setComment(event.target.value)}
              placeholder="Share a specific observation or suggestion (optional)"
              className="mt-5 min-h-[115px] w-full resize-none rounded-[10px] border border-border/70 bg-background p-4 text-[12px] font-semibold leading-relaxed text-foreground outline-none placeholder:text-subtle focus:border-success focus:ring-2 focus:ring-success-muted"
            />
            <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-[10px] font-semibold text-subtle">
                Your average so far:{" "}
                <span className="font-display text-[18px] text-foreground">
                  {computedAverage}
                </span>{" "}
                / 4.00
              </p>
              <Button
                disabled={answered < totalQuestions}
                onClick={() => setStep("review")}
                className="rounded-[8px] bg-primary px-5 py-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted"
              >
                Review responses <ChevronRight size={15} />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FacultyDashboard() {
  const [tab, setTab] = useState<"summary" | "history">("summary");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall performance"
          value="3.72"
          note="Strongly Agree · 4-point scale"
          icon={Star}
          tone="bg-warning-muted"
          trend="0.18"
        />
        <StatCard
          label="Responses received"
          value="48"
          note="Across 3 active subjects"
          icon={ClipboardCheck}
          tone="bg-info-muted"
          trend="9"
        />
        <StatCard
          label="Academic performance"
          value="3.78"
          note="40% of overall score"
          icon={BookOpen}
          tone="bg-destructive-muted"
        />
        <StatCard
          label="Learning experience"
          value="3.69"
          note="35% of overall score"
          icon={Sparkles}
          tone="bg-info-muted"
        />
      </div>
      <div className="mt-6 flex gap-1 rounded-[8px] bg-muted p-1 w-fit">
        <button
          onClick={() => setTab("summary")}
          className={`rounded-lg px-4 py-2 text-[11px] font-extrabold ${tab === "summary" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          Score summary
        </button>
        <button
          onClick={() => setTab("history")}
          className={`rounded-lg px-4 py-2 text-[11px] font-extrabold ${tab === "history" ? "bg-card text-foreground shadow-sm" : "text-subtle"}`}
        >
          History
        </button>
      </div>
      {tab === "summary" ? (
        <div className="mt-4 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[12px] border border-border bg-card p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="font-display text-[27px] text-foreground">
                  What students are noticing.
                </h2>
                <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-subtle">
                  Your results are aggregated across student evaluations and
                  presented as a read-only summary.
                </p>
              </div>
              <div className="rounded-[10px] bg-info-muted px-4 py-3 text-center">
                <p className="font-display text-[30px] leading-none text-info">
                  3.72
                </p>
                <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-success">
                  Strongly Agree
                </p>
              </div>
            </div>
            <div className="mt-9 space-y-7">
              {chartData.map(item => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-muted-foreground">
                      {item.label}
                    </span>
                    <span className="font-display text-[22px] text-foreground">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: item.width }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-[9px] font-bold text-subtle">
                    <span>
                      {item.label === "Academic"
                        ? "Subject mastery & clarity"
                        : item.label === "Learning"
                          ? "Engagement & feedback"
                          : "Professionalism & respect"}
                    </span>
                    <span>
                      {item.label === "Academic"
                        ? "40% weight"
                        : item.label === "Learning"
                          ? "35% weight"
                          : "25% weight"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[12px] bg-primary p-6 text-primary-foreground shadow-[0_4px_16px_rgba(15,54,91,0.12)] sm:p-8">
            <h2 className="font-display text-[27px] text-primary-foreground">
              Read your results with context.
            </h2>
            <div className="mt-8 space-y-5">
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-accent">01</div>
                <div>
                  <p className="text-[11px] font-extrabold text-primary-foreground/90">
                    4.00 is the highest score
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-primary-foreground/50">
                    The evaluation uses a four-point Likert scale with no
                    neutral response.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-accent">02</div>
                <div>
                  <p className="text-[11px] font-extrabold text-primary-foreground/90">
                    Scores are aggregated
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-primary-foreground/50">
                    Individual student responses remain confidential in this
                    view.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-accent">03</div>
                <div>
                  <p className="text-[11px] font-extrabold text-primary-foreground/90">
                    Use the breakdown to grow
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-primary-foreground/50">
                    The category view can guide conversations and development
                    plans.
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={() =>
                toast(
                  "Printable report will be wired to the export endpoint later."
                )
              }
              className="mt-9 flex items-center gap-2 rounded-[8px] bg-primary-foreground/10 px-4 py-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary-foreground/15"
            >
              <Download size={15} /> Download my report
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-[12px] border border-border bg-card p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)]">
          <h2 className="font-display text-[25px] text-foreground">
            Evaluation history
          </h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-border/70 text-[10px] font-extrabold uppercase tracking-wider text-subtle">
                  <th className="pb-3">Period</th>
                  <th className="pb-3">Responses</th>
                  <th className="pb-3">Overall score</th>
                  <th className="pb-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["First semester 2026–2027", "48", "3.72"],
                  ["Second semester 2025–2026", "52", "3.54"],
                  ["First semester 2025–2026", "46", "3.47"],
                ].map(row => (
                  <tr
                    key={row[0]}
                    className="border-b border-border/70 last:border-0"
                  >
                    <td className="py-4 text-[11px] font-extrabold text-foreground">
                      {row[0]}
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-muted-foreground">
                      {row[1]}
                    </td>
                    <td className="py-4 font-display text-[20px] text-foreground">
                      {row[2]}
                    </td>
                    <td className="py-4 text-right">
                      <button
                        onClick={() =>
                          toast("Report download is a frontend placeholder.")
                        }
                        className="text-[10px] font-extrabold text-success"
                      >
                        View report{" "}
                        <ArrowUpRight size={13} className="inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

function LoginPage() {
  const { signIn, sendPasswordReset, loading, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    try {
      if (forgotMode) {
        await sendPasswordReset(email);
        setResetSent(true);
      } else {
        await signIn(email, password);
      }
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : forgotMode
            ? "Password reset could not be requested"
            : "Sign in failed"
      );
    }
  };

  const showForgotPassword = () => {
    setForgotMode(true);
    setResetSent(false);
    setFormError(null);
  };

  const showSignIn = () => {
    setForgotMode(false);
    setResetSent(false);
    setFormError(null);
  };

  return (
    <main className="login-page min-h-screen w-full max-w-full overflow-x-hidden bg-brand text-brand-foreground">
      <div className="relative min-h-screen overflow-hidden bg-brand">
        <div className="login-nav absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-6 sm:px-10 lg:px-14">
          <Logo inverse />
          <a
            href="#sign-in-form"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-foreground underline decoration-brand-foreground/35 underline-offset-4 lg:hidden"
          >
            Sign in <ChevronDown size={14} aria-hidden="true" />
          </a>
          <span className="hidden items-center gap-2 text-[11px] font-semibold text-foreground/70 lg:flex">
            <ShieldCheck size={15} className="text-warning" /> Protected access
          </span>
        </div>

        <div className="mx-auto grid min-h-screen max-w-[1600px] grid-flow-dense lg:grid-cols-12">
          <section className="relative flex min-h-[660px] flex-col justify-end overflow-hidden px-6 pb-12 pt-32 sm:px-10 sm:pb-16 lg:col-span-7 lg:min-h-screen lg:px-14 lg:pb-20">
            <div
              className="absolute inset-x-6 top-28 h-px bg-white/15 sm:inset-x-10 lg:inset-x-14"
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-2xl">
              <h1 className="font-display max-w-2xl text-[clamp(2.75rem,5vw,5rem)] font-bold leading-[0.98] tracking-[-0.035em] text-brand-foreground">
                <span className="login-title-word inline-block">
                  Clear feedback
                </span>{" "}
                <span className="login-title-word inline-block">builds a</span>{" "}
                <span className="login-title-word inline-block text-accent">
                  stronger
                </span>{" "}
                <span className="login-title-word inline-block">college.</span>
              </h1>
              <p className="login-copy mt-7 max-w-xl text-[15px] leading-7 text-brand-foreground/75 sm:text-[17px]">
                A private workspace for thoughtful student feedback, faculty
                growth, and a more responsive learning community at Our Lady of
                Assumption College.
              </p>
            </div>
            <div className="relative z-10 mt-12 grid grid-flow-dense divide-y divide-brand-foreground/15 border-y border-brand-foreground/15 text-brand-foreground/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                ["Students", "Share experience with confidence."],
                ["Faculty", "Understand patterns, not identities."],
                ["Administrators", "Keep the evaluation cycle accountable."],
              ].map(([title, detail]) => (
                <div
                  key={title}
                  className="group min-h-24 px-0 py-4 first:pt-4 sm:px-5 sm:py-2 sm:first:pl-0"
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                    {title}
                  </p>
                  <p className="mt-2 max-w-[15rem] text-[11px] leading-5 text-brand-foreground/60 transition duration-700 group-hover:text-brand-foreground">
                    {detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="login-panel relative flex items-center bg-card px-6 py-16 text-foreground sm:px-10 lg:col-span-5 lg:px-14">
            <form
              id="sign-in-form"
              onSubmit={submit}
              className="login-form mx-auto w-full max-w-md scroll-mt-6"
            >
              <h2 className="font-display text-[clamp(2.35rem,4.2vw,4rem)] font-bold leading-[1.02] tracking-[-0.035em] text-foreground">
                {forgotMode ? "Choose a new path in." : "Enter your workspace."}
              </h2>
              <p className="mt-5 max-w-sm text-[13px] leading-6 text-muted-foreground">
                {forgotMode
                  ? "Enter the email registered to your account and we will send a secure reset link."
                  : "Use the email and password assigned to your student, faculty, or administrator account."}
              </p>

              <div className="mt-10 space-y-6">
                <div>
                  <label
                    className="block text-[11px] font-extrabold text-foreground"
                    htmlFor="email"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    className="mt-2 h-13 w-full border-b-2 border-input bg-transparent px-0 text-[15px] text-foreground outline-none placeholder:text-subtle focus:border-brand"
                    placeholder="name@olac.edu.ph"
                  />
                </div>
                {!forgotMode && (
                  <div>
                    <label
                      className="block text-[11px] font-extrabold text-foreground"
                      htmlFor="password"
                    >
                      Password
                    </label>
                    <input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      className="mt-2 h-13 w-full border-b-2 border-input bg-transparent px-0 text-[15px] text-foreground outline-none focus:border-brand"
                    />
                  </div>
                )}
              </div>

              {forgotMode && resetSent && (
                <p className="mt-6 rounded-lg border border-success/40 bg-success-muted px-4 py-3 text-[12px] leading-5 text-success">
                  If this email belongs to a configured account, a password
                  reset link is on its way.
                </p>
              )}
              {(formError || error) && (
                <p
                  role="alert"
                  className="mt-6 rounded-lg border border-destructive/40 bg-destructive-muted px-4 py-3 text-[12px] leading-5 text-destructive"
                >
                  {formError || error}
                </p>
              )}

              <Button
                type="submit"
                disabled={loading || resetSent}
                className="mt-9 h-13 w-full bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {loading
                  ? forgotMode
                    ? "Sending reset link…"
                    : "Signing in…"
                  : forgotMode
                    ? "Send reset link"
                    : "Sign in securely"}
              </Button>
              <button
                type="button"
                onClick={forgotMode ? showSignIn : showForgotPassword}
                className="mt-5 w-full text-center text-[12px] font-bold text-info underline decoration-info/35 underline-offset-4 hover:text-brand"
              >
                {forgotMode ? "Return to sign in" : "Forgot your password?"}
              </button>
              <p className="mt-9 border-t border-border pt-5 text-[10px] leading-5 text-muted-foreground">
                Access is role-based. Individual evaluation responses remain
                confidential and are only presented in aggregate.
              </p>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

function ResetPasswordPage() {
  const { updatePassword, loading, error } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (password.length < 8) {
      setFormError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setFormError("Passwords do not match.");
      return;
    }
    try {
      await updatePassword(password);
      setUpdated(true);
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Password update failed"
      );
    }
  };

  return (
    <div className="min-h-screen bg-primary p-4 text-primary-foreground sm:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-32px)] max-w-xl flex-col justify-center bg-background p-6 text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.2)] sm:min-h-[calc(100vh-64px)] sm:p-10">
        <Logo />
        <div className="mt-10 border-t-4 border-accent bg-card p-6 shadow-[0_18px_40px_rgba(32,61,64,0.08)] sm:p-8">
          <h1 className="font-display text-[29px]">Choose a new password</h1>
          {updated ? (
            <>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                Your password has been updated. You can continue to your
                workspace.
              </p>
              <a
                href="/login"
                className="mt-6 inline-flex h-11 w-full items-center justify-center bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90"
              >
                Return to sign in
              </a>
            </>
          ) : (
            <form onSubmit={submit}>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                Set a new password for your faculty evaluation account.
              </p>
              <label
                className="mt-7 block text-[11px] font-bold text-muted-foreground"
                htmlFor="new-password"
              >
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="mt-2 h-11 w-full border border-border bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
              <label
                className="mt-5 block text-[11px] font-bold text-muted-foreground"
                htmlFor="confirm-password"
              >
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmation}
                onChange={event => setConfirmation(event.target.value)}
                className="mt-2 h-11 w-full border border-border bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
              {(formError || error) && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-destructive/40 bg-destructive-muted px-3 py-2 text-[11px] font-semibold text-destructive"
                >
                  {formError || error}
                </p>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="mt-6 h-11 w-full bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {loading ? "Updating password…" : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function WorkspaceFrameLoading() {
  return (
    <main
      className="relative min-h-screen overflow-hidden bg-background text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-h-screen" aria-hidden="true">
        <aside className="hidden w-[232px] shrink-0 border-r border-sidebar-border bg-sidebar px-3 py-5 lg:block">
          <div className="px-2">
            <Logo />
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
          <div className="workspace-loader" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          Restoring secure session
        </div>
      </div>
    </main>
  );
}

function WorkspaceBusyOverlay() {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-background/70 px-6 text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-[12px] font-semibold text-foreground">
        <div className="workspace-loader" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        Updating workspace
      </div>
    </div>
  );
}

function SessionRestoreScreen() {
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

export default function Home() {
  const location = usePathname() ?? "/";
  const router = useRouter();
  const { session, profile, initializing, loading, recoveryMode } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const firstName = profile?.full_name.trim().split(/\s+/)[0] ?? "there";
  const activeRole = profile?.role ?? "student";
  const navigate = (href: string) => {
    const currentUrl = `${location}${window.location.search}`;
    if (href === currentUrl) return;

    progress.startNavigation();
    router.push(href);
  };

  useEffect(() => {
    if (initializing || recoveryMode) return;

    if (!session) {
      if (location !== "/login") {
        progress.startNavigation();
        router.replace("/login");
      }
      return;
    }

    if (
      profile &&
      (location === "/" ||
        location === "/login" ||
        !location.startsWith(`/${profile.role}`))
    ) {
      progress.startNavigation();
      router.replace(roleRoutes[profile.role]);
    }
  }, [initializing, location, profile, recoveryMode, router, session]);

  if (recoveryMode) return <ResetPasswordPage />;
  if (session && !profile) return <WorkspaceFrameLoading />;
  const isRedirectingToLogin =
    !initializing && !session && location !== "/login";
  const profileRole = profile?.role;
  const isRedirectingToWorkspace =
    !initializing &&
    Boolean(profileRole) &&
    (location === "/" ||
      location === "/login" ||
      !location.startsWith(`/${profileRole}`));
  if (initializing || isRedirectingToLogin || isRedirectingToWorkspace) {
    return <SessionRestoreScreen />;
  }
  if (!session || !profile) return <LoginPage />;

  const currentKey: RouteKey = location.includes("/evaluate/")
    ? "evaluate"
    : location.startsWith("/admin/faculty")
      ? "faculty"
      : location.includes("/students")
        ? "students"
        : location.includes("/criteria")
          ? "criteria"
          : location.includes("/evaluation-forms")
            ? "forms"
            : location.includes("/reports")
              ? "reports"
              : location.includes("/history") ||
                  location.includes("tab=history")
                ? "history"
                : "dashboard";
  const pageByRole =
    activeRole === "student"
      ? {
          title:
            currentKey === "history"
              ? "Your evaluation history"
              : `Welcome back, ${firstName}.`,
          eyebrow:
            currentKey === "history" ? "Student portal" : "Student dashboard",
        }
      : activeRole === "faculty"
        ? { title: "Your teaching pulse", eyebrow: "Faculty dashboard" }
        : currentKey === "dashboard"
          ? { title: `Welcome back, ${firstName}.`, eyebrow: "Admin dashboard" }
          : currentKey === "faculty"
            ? { title: "Faculty directory", eyebrow: "People & records" }
            : currentKey === "students"
              ? { title: "Student directory", eyebrow: "People & records" }
              : currentKey === "criteria"
                ? { title: "Questionnaires", eyebrow: "Evaluation design" }
                : currentKey === "forms"
                  ? { title: "Evaluation monitor", eyebrow: "People & records" }
                  : {
                      title: "Performance reports",
                      eyebrow: "Insights & reporting",
                    };
  const content =
    currentKey === "evaluate" ? (
      <EvaluationConnected
        facultyId={location.split("/evaluate/")[1]?.split(/[?#]/)[0] ?? ""}
        onNavigate={navigate}
      />
    ) : activeRole === "student" && currentKey === "history" ? (
      <StudentHistoryConnected />
    ) : activeRole === "student" ? (
      <StudentDashboardConnected onNavigate={navigate} />
    ) : activeRole === "faculty" ? (
      <FacultyDashboardConnected />
    ) : currentKey === "dashboard" ? (
      <>
        <AdminDashboard onNavigate={navigate} />
        <RecentActivity />
        <AccountAdministration />
      </>
    ) : currentKey === "reports" ? (
      <PerformanceReports />
    ) : currentKey === "forms" ? (
      <EvaluationMonitor />
    ) : (
      <AdminDataPage
        type={currentKey as "faculty" | "students" | "criteria" | "forms"}
      />
    );
  const action = undefined;
  return (
    <>
      <Shell
        role={activeRole}
        currentKey={currentKey}
        title={pageByRole.title}
        eyebrow={pageByRole.eyebrow}
        action={action}
        onNavigate={navigate}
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
