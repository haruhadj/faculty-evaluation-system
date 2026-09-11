import { useAuth } from "@/hooks/useAuth";
import { AccountSettingsDialog } from "@/components/AccountSettingsDialog";
import { Button } from "@/components/ui/button";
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
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useTheme } from "../contexts/ThemeContext";

gsap.registerPlugin(ScrollTrigger, useGSAP);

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
  { label: "Academic", value: 3.78, width: "94%", color: "bg-[#e7cf83]" },
  { label: "Learning", value: 3.69, width: "87%", color: "bg-[#4f82a8]" },
  { label: "Attitude", value: 3.86, width: "97%", color: "bg-[#d2ad45]" },
];

const roleInfo: Record<
  Role,
  { label: string; name: string; initials: string; color: string }
> = {
  admin: {
    label: "Administrator",
    name: "Helena Dela Cruz",
    initials: "HD",
    color: "bg-[#163b5c]",
  },
  student: {
    label: "Student",
    name: "Nadine Flores",
    initials: "NF",
    color: "bg-[#c8685b]",
  },
  faculty: {
    label: "Faculty member",
    name: "Dr. Maria Santos",
    initials: "MS",
    color: "bg-[#4f82a8]",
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
    ink: "bg-[#163b5c] text-white",
    coral: "bg-[#ead9d0] text-[#875143]",
    teal: "bg-[#dce8f2] text-[#275b83]",
    amber: "bg-[#f2e6bd] text-[#80651e]",
    lavender: "bg-[#e3e0ef] text-[#625083]",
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

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[#d2ad45] bg-[#163b5c] text-[#f4df9a] shadow-[0_3px_10px_rgba(15,54,91,0.15)]">
        <div className="absolute inset-[5px] rounded-full border border-[#f4df9a]/80" />
        <span className="relative font-display text-[15px] leading-none">
          O
        </span>
      </div>
      {!compact && (
        <div>
          <p className="font-display text-[18px] leading-none text-[#163b5c]">
            Our Lady of Assumption
          </p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.13em] text-[#73879a]">
            College · Est. 1989
          </p>
        </div>
      )}
    </div>
  );
}

function SectionEyebrow({
  children,
  color = "coral",
}: {
  children: React.ReactNode;
  color?: "coral" | "teal" | "saffron";
}) {
  const dots = {
    coral: "bg-[#d2ad45]",
    teal: "bg-[#4f82a8]",
    saffron: "bg-[#e7cf83]",
  };
  return (
    <div className="mb-3 flex items-center gap-2 text-[11px] font-bold text-[#73879a]">
      <span className={`h-2 w-2 rounded-full ${dots[color]}`} />
      {children}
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
    <div className="metric-enter group relative overflow-hidden border border-[#d9e1e8] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,54,91,0.04)] transition hover:-translate-y-0.5 hover:border-[#9fb7c9] hover:shadow-[0_12px_28px_rgba(15,54,91,0.09)]">
      <div className={`absolute left-0 top-0 h-full w-1 ${tone}`} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#788988]">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#d9e1e8] bg-[#f8fafc] text-[#163b5c]">
          <Icon size={15} strokeWidth={1.8} />
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-2">
        <p className="font-display text-[32px] leading-none tracking-tight text-[#163b5c]">
          {value}
        </p>
        {trend && (
          <span className="dark-trend-badge mb-0.5 flex items-center gap-1 border border-[#c9dce7] bg-[#eef5f8] px-2 py-1 text-[9px] font-extrabold text-[#275b83]">
            <ArrowUpRight size={11} />
            {trend}
          </span>
        )}
      </div>
      <p className="mt-3 text-[10px] font-medium text-[#9aa6a3]">{note}</p>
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
  onSettings,
  mobile = false,
}: {
  role: Role;
  currentKey: RouteKey;
  collapsed: boolean;
  onCollapse: () => void;
  onNavigate: (href: string) => void;
  onSettings: () => void;
  mobile?: boolean;
}) {
  const { signOut, profile } = useAuth();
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
  const info = profile
    ? {
        ...roleInfo[role],
        name: profile.full_name,
        initials: initials(profile.full_name),
      }
    : roleInfo[role];
  return (
    <aside
      className={`${mobile ? "flex" : "hidden lg:flex"} min-h-screen shrink-0 flex-col border-r border-[#d9e1e8] bg-[#f4f7fa] px-3 py-5 transition-all duration-200 ${collapsed ? "w-[76px]" : "w-[224px]"}`}
    >
      <div
        className={`flex items-center ${collapsed ? "justify-center" : "justify-between px-2"}`}
      >
        <Logo compact={collapsed} />
        {!collapsed && (
          <button
            onClick={onCollapse}
            className="rounded-lg p-2 text-[#9aa6a3] transition hover:bg-[#eef2ed] hover:text-[#163b5c]"
            aria-label="Collapse navigation"
          >
            <PanelLeftClose size={16} />
          </button>
        )}
        {collapsed && (
          <button
            onClick={onCollapse}
            className="absolute left-[63px] top-7 rounded-lg bg-white p-1.5 text-[#899794] shadow-sm"
            aria-label="Expand navigation"
          >
            <PanelLeftOpen size={14} />
          </button>
        )}
      </div>
      <div className={`mt-12 ${collapsed ? "px-0" : "px-2"}`}>
        <p
          className={`mb-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#abb5b2] ${collapsed ? "text-center" : ""}`}
        >
          {collapsed ? "·" : role === "admin" ? "Workspace" : "Portal"}
        </p>
        {/* use this fix: dark-mode hover labels use black text on the light hover surface; active items retain white text. */}
        <nav className="space-y-1">
          {items.map(item => {
            const active = item.key === currentKey;
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => onNavigate(item.href)}
                className={`group flex w-full items-center gap-3 rounded-[8px] px-3 py-3 text-left text-[12px] font-bold transition ${active ? "bg-[#163b5c] text-white shadow-[0_8px_16px_rgba(32,61,64,0.16)]" : "text-[#70817f] hover:bg-[#eef2ed] hover:text-[#163b5c] dark:hover:text-black"} ${collapsed ? "justify-center px-0" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                {!collapsed && <span>{item.label}</span>}
                {!collapsed && item.key === "forms" && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[9px] ${active ? "bg-white/15 text-white" : "bg-[#f7e3ba] text-[#91691e]"}`}
                  >
                    12
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
      <div className="mt-auto space-y-1">
        {!collapsed && (
          <div className="mb-5 rounded-[10px] bg-[#edf2f6] p-4">
            <div className="mb-3 flex items-center gap-2 text-[#2c9992]">
              <Sparkles size={15} />
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                Good to know
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#567371]">
              The active term closes in{" "}
              <span className="font-extrabold text-[#163b5c]">18 days</span>.
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#d8e9e2]">
              <div className="h-full w-[78%] rounded-full bg-[#4f82a8]" />
            </div>
          </div>
        )}
        <button
          className={`flex w-full items-center gap-3 rounded-[8px] px-3 py-3 text-left text-[12px] font-bold text-[#8b9996] transition hover:bg-[#eef2ed] hover:text-[#163b5c] dark-nav-secondary ${collapsed ? "justify-center px-0" : ""}`}
          onClick={onSettings}
        >
          <Settings2 size={17} />
          {!collapsed && "Settings"}
        </button>
        <button
          className={`flex w-full items-center gap-3 rounded-[8px] px-3 py-3 text-left text-[12px] font-bold text-[#8b9996] transition hover:bg-[#fff0ed] hover:text-[#b05248] dark-nav-danger ${collapsed ? "justify-center px-0" : ""}`}
          onClick={() => void signOut()}
        >
          <LogOut size={17} />
          {!collapsed && "Sign out"}
        </button>
      </div>
      {!collapsed && (
        <div className="mt-5 flex items-center gap-3 border-t border-[#d9e1e8] px-2 pt-5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-extrabold text-white ${info.color}`}
          >
            {info.initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-extrabold text-[#163b5c] dark:text-white">
              {info.name}
            </p>
            <p className="mt-0.5 text-[10px] text-[#97a4a1] dark:text-white/50">
              {info.label}
            </p>
          </div>
          <ChevronDown className="ml-auto text-[#9aa6a3]" size={14} />
        </div>
      )}
    </aside>
  );
}

// TopNav: sticky institutional context bar with semester, theme, role, and profile controls.
function Topbar({
  role,
  setRole,
  onMobileMenu,
  onSettings,
}: {
  role: Role;
  setRole: (role: Role) => void;
  onMobileMenu: () => void;
  onSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { profile } = useAuth();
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
    <header className="flex h-[68px] items-center justify-between border-b border-[#d9e1e8] bg-[#f8fafc]/90 px-5 backdrop-blur-xl dark:border-white/10 dark:bg-[#102f4c]/90 sm:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenu}
          className="rounded-[8px] p-2 text-[#70817f] hover:bg-[#eef2ed] lg:hidden"
        >
          <Menu size={20} />
        </button>
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="hidden items-center gap-2 text-[10px] font-semibold text-[#9ba6a4] sm:flex">
          <span>OLAC</span>
          <ChevronRight size={13} />
          <span className="text-[#163b5c]">{activePeriodLabel}</span>
        </div>
      </div>
      <div className="flex-1" />
      <div className="relative flex items-center gap-2">
        <button
          onClick={toggleTheme}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#d9e1e8] bg-white text-[#163b5c] hover:bg-[#f1f4f7] dark:border-white/15 dark:bg-white/10 dark:text-[#f4df9a] dark:hover:bg-white/15"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          onClick={() => setOpen(!open)}
          className="hidden items-center gap-2 rounded-[8px] border border-[#d9e1e8] bg-white px-3 py-2 text-[11px] font-bold text-[#526664] transition hover:border-[#c5d1cc] sm:flex"
        >
          <span
            className={`h-2 w-2 rounded-full ${role === "admin" ? "bg-[#d2ad45]" : role === "student" ? "bg-[#e7cf83]" : "bg-[#4f82a8]"}`}
          />
          Viewing as {info.label}
          <ChevronDown size={14} />
        </button>
        {open && (
          <div className="absolute right-0 top-12 z-30 w-52 rounded-[10px] border border-[#d9e1e8] bg-white p-2 shadow-[0_20px_40px_rgba(32,61,64,0.14)]">
            {(Object.keys(roleInfo) as Role[]).map(item => (
              <button
                key={item}
                onClick={() => {
                  setRole(item);
                  setOpen(false);
                }}
                className={`dark-menu-item flex w-full items-center gap-3 rounded-[8px] px-3 py-2.5 text-left text-[11px] font-bold transition hover:bg-[#f1f5f0] ${role === item ? "bg-[#edf2f6] text-[#163b5c]" : "text-[#73827f]"}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${item === "admin" ? "bg-[#d2ad45]" : item === "student" ? "bg-[#e7cf83]" : "bg-[#4f82a8]"}`}
                />
                {roleInfo[item].label}
                {role === item && (
                  <Check size={14} className="ml-auto text-[#2c9992]" />
                )}
              </button>
            ))}
          </div>
        )}
        <button className="flex items-center gap-2.5" onClick={onSettings}>
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-extrabold text-white ${info.color}`}
          >
            {info.initials}
          </div>
          <span className="hidden text-left sm:block">
            <span className="block text-[11px] font-extrabold text-[#163b5c]">
              {info.name}
            </span>
            <span className="block text-[10px] text-[#97a4a1]">
              {info.label}
            </span>
          </span>
        </button>
      </div>
    </header>
  );
}

// App shell: combines the sticky navigation system, role workspace context, and responsive page frame.
function Shell({
  role,
  setRole,
  currentKey,
  children,
  title,
  eyebrow,
  action,
  onNavigate,
  onSettings,
  hidePageHeader = false,
}: {
  role: Role;
  setRole: (role: Role) => void;
  currentKey: RouteKey;
  children: React.ReactNode;
  title: string;
  eyebrow: string;
  action?: React.ReactNode;
  onNavigate: (href: string) => void;
  onSettings: () => void;
  hidePageHeader?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f4f7fa] text-[#163b5c]">
      <div className="flex min-h-screen">
        <Sidebar
          role={role}
          currentKey={currentKey}
          collapsed={collapsed}
          onCollapse={() => setCollapsed(!collapsed)}
          onNavigate={onNavigate}
          onSettings={onSettings}
        />
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#163b5c]/25 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="h-full w-[270px] bg-[#f8fafc] p-4"
              onClick={event => event.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <Logo />
                <button
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-2 text-[#8b9996]"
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
                  onSettings={onSettings}
                />
              </div>
            </div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Topbar
            role={role}
            setRole={setRole}
            onMobileMenu={() => setMobileOpen(true)}
            onSettings={onSettings}
          />
          <main className="mx-auto max-w-[1480px] px-5 pb-12 pt-7 sm:px-8 lg:px-12">
            {!hidePageHeader && (
              <div className="mb-7 flex flex-col justify-between gap-4 border-b border-[#d9e1e8] pb-6 md:flex-row md:items-end">
                <div>
                  <SectionEyebrow
                    color={
                      role === "student"
                        ? "saffron"
                        : role === "faculty"
                          ? "teal"
                          : "coral"
                    }
                  >
                    {eyebrow}
                  </SectionEyebrow>
                  <h1 className="font-display text-[36px] leading-[1.03] tracking-[-0.025em] text-[#163b5c] sm:text-[46px]">
                    {title}
                  </h1>
                </div>
                {action}
              </div>
            )}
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
    queryFn: () => api<{ data: AdminDashboardData }>("/dashboard/admin-overview"),
  });
  const dashboardRoot = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (
        !overview.data ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;

      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      timeline
        .from(".admin-hero-copy", { y: 30, opacity: 0, duration: 0.7 })
        .from(".admin-hero-panel", { x: 24, opacity: 0, duration: 0.65 }, "-=0.45")
        .from(".admin-bento-card", { y: 22, opacity: 0, stagger: 0.1, duration: 0.55 }, "-=0.3");

      const media = gsap.matchMedia();
      media.add("(min-width: 1024px)", () =>
        ScrollTrigger.create({
          trigger: ".admin-workflow-section",
          start: "top top+=110",
          end: "bottom bottom-=120",
          pin: ".admin-pinned-title",
          pinSpacing: false,
        })
      );
      gsap.utils.toArray<HTMLElement>(".admin-stack-card").forEach((card, index) => {
        gsap.from(card, {
          y: 34 + index * 12,
          opacity: 0,
          duration: 0.65,
          scrollTrigger: { trigger: card, start: "top 84%" },
        });
      });
      return () => media.revert();
    },
    { scope: dashboardRoot, dependencies: [overview.isSuccess] }
  );

  if (overview.isLoading) {
    return (
      <div className="border border-[#d9e1e8] bg-white p-8 text-center text-[12px] font-semibold text-[#70817f]">
        Loading live dashboard data…
      </div>
    );
  }
  if (overview.error || !overview.data) {
    return (
      <div
        role="alert"
        className="border border-[#e3bdb7] bg-[#fff0ed] p-6 text-[12px] font-semibold text-[#875143]"
      >
        {overview.error?.message ?? "Dashboard data could not be loaded."}
      </div>
    );
  }

  const data = overview.data.data;
  const activePeriodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";
  const departmentColors = ["#e6c95d", "#6aa6cf", "#55c0b7", "#d8897d"];
  const workflowCards = [
    {
      title: "Faculty records",
      detail: `${data.facultyCount} faculty record${data.facultyCount === 1 ? "" : "s"} in the directory`,
      action: "Open faculty directory",
      href: "/admin/faculty",
      icon: GraduationCap,
      color: "bg-[#dce8f2] text-[#163b5c]",
    },
    {
      title: "Student records",
      detail: `${data.studentCount} student record${data.studentCount === 1 ? "" : "s"} available to assign`,
      action: "Open student directory",
      href: "/admin/students",
      icon: Users,
      color: "bg-[#f2e6bd] text-[#163b5c]",
    },
    {
      title: "Evaluation monitor",
      detail: `${data.submittedEvaluations} of ${data.expectedEvaluations} assigned evaluation${data.expectedEvaluations === 1 ? "" : "s"} submitted`,
      action: "Review assignments",
      href: "/admin/evaluation-forms",
      icon: ClipboardCheck,
      color: "bg-[#e3e0ef] text-[#163b5c]",
    },
  ];
  const marqueeItems = [
    activePeriodLabel,
    `${data.facultyCount} faculty records`,
    `${data.studentCount} student records`,
    `${data.submittedEvaluations}/${data.expectedEvaluations} evaluations submitted`,
  ];

  return (
    <div ref={dashboardRoot} className="admin-dashboard overflow-x-hidden">
      <section className="grid grid-flow-dense gap-4 lg:grid-cols-12">
        <article className="admin-hero-copy relative overflow-hidden bg-[#0b263f] p-7 text-white sm:p-10 lg:col-span-7 lg:min-h-[390px]">
          <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full border border-white/15" />
          <div className="absolute bottom-0 right-0 h-64 w-64 bg-[radial-gradient(circle_at_center,rgba(230,201,93,0.45),transparent_62%)]" />
          <div className="relative flex h-full flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e6c95d]">
                Administration workspace
              </p>
              <h1 className="admin-display mt-6 max-w-5xl text-[clamp(2.75rem,5vw,5.5rem)] font-bold leading-[0.9] tracking-[-0.07em] text-white">
                Keep the evaluation cycle moving with clarity.
              </h1>
              <p className="mt-6 max-w-xl text-[14px] leading-6 text-white/70 sm:text-[16px]">
                See the active period, evaluate progress, and move directly into the records that need attention.
              </p>
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate("/admin/evaluation-forms")}
                className="bg-[#f5f0e2] px-5 py-3 text-[11px] font-extrabold text-[#0b263f] transition hover:bg-white"
              >
                Open evaluation monitor
              </button>
              <button
                onClick={() => onNavigate("/admin/reports")}
                className="border border-white/30 bg-white/5 px-5 py-3 text-[11px] font-extrabold text-white transition hover:bg-white/15"
              >
                View performance reports
              </button>
            </div>
          </div>
        </article>

        <article className="admin-hero-panel relative overflow-hidden bg-[#e6c95d] p-7 text-[#0b263f] sm:p-9 lg:col-span-5">
          <div className="absolute -right-14 -top-14 h-48 w-48 rounded-full border-[20px] border-[#0b263f]/10" />
          <div className="relative flex h-full flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0b263f]/65">
                Active period
              </p>
              <p className="admin-display mt-4 max-w-sm text-[clamp(2rem,3.5vw,3.25rem)] font-bold leading-[0.94] tracking-[-0.06em]">
                {activePeriodLabel}
              </p>
            </div>
            <div className="mt-12 border-t border-[#0b263f]/15 pt-5">
              <p className="text-[11px] font-semibold text-[#0b263f]/70">
                Evaluation completion
              </p>
              <div className="mt-3 flex items-end justify-between gap-4">
                <span className="admin-display text-6xl font-bold leading-none tracking-[-0.07em]">
                  {data.completionRate}%
                </span>
                <span className="pb-1 text-right text-[11px] font-bold text-[#0b263f]/70">
                  {data.submittedEvaluations} of {data.expectedEvaluations} submitted
                </span>
              </div>
              <div className="mt-4 h-2 overflow-hidden bg-[#0b263f]/15">
                <div className="h-full bg-[#0b263f]" style={{ width: `${data.completionRate}%` }} />
              </div>
            </div>
          </div>
        </article>

        <article className="admin-bento-card border border-[#d9e1e8] bg-white p-6 lg:col-span-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#70817f]">People</p>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div>
              <p className="admin-display text-5xl font-bold leading-none tracking-[-0.06em] text-[#0b263f]">{data.facultyCount}</p>
              <p className="mt-2 text-[11px] font-semibold text-[#607370]">Faculty records</p>
            </div>
            <div className="border-l border-[#d9e1e8] pl-4">
              <p className="admin-display text-5xl font-bold leading-none tracking-[-0.06em] text-[#0b263f]">{data.studentCount}</p>
              <p className="mt-2 text-[11px] font-semibold text-[#607370]">Student records</p>
            </div>
          </div>
        </article>
        <article className="admin-bento-card border border-[#d9e1e8] bg-[#eaf1f5] p-6 lg:col-span-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#456b86]">Evaluation load</p>
          <p className="admin-display mt-6 text-5xl font-bold leading-none tracking-[-0.06em] text-[#0b263f]">
            {data.expectedEvaluations}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#526664]">Assigned evaluations in the active period</p>
        </article>
        <article className="admin-bento-card border border-[#d9e1e8] bg-[#f4eee2] p-6 lg:col-span-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#866a23]">Overall average</p>
          <p className="admin-display mt-6 text-5xl font-bold leading-none tracking-[-0.06em] text-[#0b263f]">
            {data.overallAverage?.toFixed(2) ?? "—"}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#526664]">
            {data.overallAverage === null ? "Awaiting scored evaluations" : "Weighted score on a four-point scale"}
          </p>
        </article>
      </section>

      <div className="mt-4 overflow-hidden border-y border-[#d9e1e8] bg-white py-3">
        <div className="admin-marquee flex w-max items-center gap-8 whitespace-nowrap text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#607370]">
          {[...marqueeItems, ...marqueeItems].map((item, index) => (
            <span key={`${item}-${index}`} className="flex items-center gap-8">
              {item}<span className="h-1.5 w-1.5 rounded-full bg-[#d2ad45]" />
            </span>
          ))}
        </div>
      </div>

      <section className="admin-workflow-section mt-12 grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="admin-pinned-title lg:col-span-4 lg:self-start">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#b27135]">Operational flow</p>
          <h2 className="admin-display mt-4 max-w-md text-[clamp(2.35rem,4vw,4.5rem)] font-bold leading-[0.92] tracking-[-0.065em] text-[#0b263f]">
            Direct attention where the cycle needs it.
          </h2>
          <p className="mt-5 max-w-sm text-[13px] leading-6 text-[#607370]">
            These routes use the current Supabase records, so the next step always reflects the current state of the evaluation period.
          </p>
        </div>
        <div className="space-y-4 lg:col-span-8">
          {workflowCards.map(({ title, detail, action, href, icon: Icon, color }, index) => (
            <button
              key={title}
              onClick={() => onNavigate(href)}
              className="admin-stack-card group grid w-full grid-cols-[auto_1fr_auto] items-center gap-4 overflow-hidden border border-[#d9e1e8] bg-white p-5 text-left transition duration-700 hover:-translate-y-1 hover:border-[#8cacbf] hover:shadow-[0_18px_45px_rgba(15,59,92,0.12)] sm:p-6"
            >
              <span className={`flex h-12 w-12 items-center justify-center ${color}`}><Icon size={20} /></span>
              <span>
                <span className="admin-display block text-[24px] font-bold tracking-[-0.04em] text-[#0b263f]">{title}</span>
                <span className="mt-1 block text-[11px] font-semibold text-[#607370]">{detail}</span>
              </span>
              <span className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#1d6980]">
                {action}<ArrowUpRight size={15} className="transition duration-700 group-hover:translate-x-1 group-hover:-translate-y-1" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-16 border-t border-[#d9e1e8] pt-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#1d6980]">Department pulse</p>
            <h2 className="admin-display mt-3 text-[clamp(2rem,3.3vw,3.5rem)] font-bold leading-none tracking-[-0.06em] text-[#0b263f]">Live progress by department</h2>
          </div>
          <button onClick={() => onNavigate("/admin/evaluation-forms")} className="text-[11px] font-extrabold text-[#1d6980] hover:text-[#0b263f]">
            Review every assignment <ArrowUpRight size={14} className="ml-1 inline" />
          </button>
        </div>
        {data.activePeriod && data.departments.length > 0 ? (
          <div className="mt-8 grid grid-flow-dense gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.departments.map((department, index) => (
              <article key={department.name} className="group overflow-hidden border border-[#d9e1e8] bg-white p-6 transition duration-700 hover:-translate-y-1 hover:shadow-[0_18px_45px_rgba(15,59,92,0.1)]">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="admin-display text-[24px] font-bold leading-none tracking-[-0.045em] text-[#0b263f]">{department.name}</h3>
                  <span className="admin-display text-[32px] font-bold leading-none tracking-[-0.06em] text-[#0b263f]">{department.completionRate}%</span>
                </div>
                <p className="mt-5 text-[11px] font-semibold text-[#607370]">{department.submittedEvaluations} of {department.expectedEvaluations} evaluations submitted</p>
                <div className="mt-5 h-2 overflow-hidden bg-[#eef2ed]">
                  <div className="h-full transition-all duration-700 group-hover:brightness-110" style={{ width: `${department.completionRate}%`, backgroundColor: departmentColors[index % departmentColors.length] }} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-8 border border-dashed border-[#d9e1e8] bg-white p-8 text-center text-[12px] font-semibold text-[#70817f]">
            {data.activePeriod ? "Create student-to-faculty assignments to begin tracking progress." : "Create an active evaluation period before assigning evaluations."}
          </div>
        )}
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
      if (type === "faculty")
        return api<AdminRecords>("/faculty");
      if (type === "students")
        return api<AdminRecords>("/students");
      if (type === "criteria")
        return api<AdminRecords>("/criteria");
      return api<AdminRecords>("/evaluations/monitor");
    },
  });

  if (records.isLoading)
    return <LoadingPanel label="Loading records from Supabase…" />;
  if (records.error)
    return (
      <div
        role="alert"
        className="border border-[#e3bdb7] bg-[#fff0ed] p-6 text-[12px] font-semibold text-[#875143]"
      >
        {records.error.message}
      </div>
    );

  if (type === "criteria") {
    const groups = (records.data?.data as Array<any> | undefined) ?? [];
    const filtered = groups.filter((group: any) =>
      [group.name, ...group.criteria.map((criterion: any) => criterion.description)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
    return (
      <section className="space-y-4">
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
              (total: number, criterion: any) => total + Number(criterion.weight),
              0
            );
            return (
              <article
                key={group.id}
                className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#dce8f2] text-[#275b83]">
                      <BookOpen size={18} />
                    </div>
                    <div>
                      <h2 className="font-display text-[22px] text-[#163b5c]">
                        {group.name}
                      </h2>
                      <p className="mt-1 text-[11px] text-[#70817f]">
                        {activeCriteria.length} active of {group.criteria.length} question
                        {group.criteria.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  <span className="bg-[#eef5f8] px-3 py-1.5 text-[10px] font-extrabold text-[#275b83]">
                    {weight.toFixed(2)}% total weight
                  </span>
                </div>
                <ul className="mt-5 divide-y divide-[#e7edf2] border-t border-[#e7edf2]">
                  {group.criteria.map((criterion: any) => (
                    <li
                      key={criterion.id}
                      className="flex items-center justify-between gap-4 py-3 text-[11px] text-[#526664]"
                    >
                      <span>{criterion.description}</span>
                      <span className="shrink-0 font-bold text-[#70817f]">
                        {Number(criterion.weight).toFixed(2)}% · {criterion.is_active ? "Active" : "Inactive"}
                      </span>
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
    const monitor =
      (records.data?.data as
        | { activePeriod: any | null; assignments: Array<any> }
        | undefined) ?? { activePeriod: null, assignments: [] };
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
        <div className="border border-[#d9e1e8] bg-white p-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-[#9aa6a3]">
            Active period
          </p>
          <p className="mt-1 font-display text-[22px] text-[#163b5c]">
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
            ? ["Faculty member", "Department", "Position", "Employee number"]
            : ["Student", "Course", "Year level", "Student number"]
        }
        rows={filtered.map((person: any) =>
          isFaculty
            ? [
                profileName(person.profile),
                person.department,
                person.position,
                person.employee_number,
              ]
            : [
                profileName(person.profile),
                person.course,
                `Year ${person.year_level}`,
                person.student_number,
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
    <div className="relative border border-[#d9e1e8] bg-white p-3 shadow-[0_1px_2px_rgba(15,54,91,0.04)]">
      <Search
        className="absolute left-6 top-1/2 -translate-y-1/2 text-[#9ba6a4]"
        size={16}
      />
      <input
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-11 w-full bg-[#f1f4f7] pl-10 pr-4 text-[12px] font-semibold text-[#163b5c] outline-none focus:ring-2 focus:ring-[#d2ece9]"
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
  rows: string[][];
  emptyLabel: string;
}) {
  return (
    <div className="overflow-hidden border border-[#d9e1e8] bg-white shadow-[0_1px_2px_rgba(15,54,91,0.04)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left">
          <thead>
            <tr className="border-b border-[#e7edf2] bg-[#f8fafc] text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#a2aeab]">
              {headers.map(header => (
                <th key={header} className="px-5 py-4">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.join("-")}-${index}`} className="border-b border-[#e7edf2] last:border-0">
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${cell}-${cellIndex}`}
                    className={`px-5 py-4 text-[11px] ${cellIndex === 0 ? "font-extrabold text-[#163b5c]" : "font-semibold text-[#70817f]"}`}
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
                  className="px-5 py-12 text-center text-[12px] font-semibold text-[#9aa6a3]"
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
    <div className="border border-[#d9e1e8] bg-white p-8 text-center text-[12px] font-semibold text-[#70817f]">
      {label}
    </div>
  );
}

function EmptyPanel({ label }: { label: string }) {
  return (
    <div className="border border-dashed border-[#d9e1e8] bg-white p-8 text-center text-[12px] font-semibold text-[#70817f]">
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
        className="border border-[#e3bdb7] bg-[#fff0ed] p-6 text-[12px] font-semibold text-[#875143]"
      >
        {report.error?.message ?? "Report data could not be loaded."}
      </div>
    );

  const data = report.data.data;
  const departments = Array.from(
    new Set(data.faculty.map(faculty => faculty.department))
  ).sort();
  const faculty = data.faculty.filter(
    person => department === "All departments" || person.department === department
  );
  const periodLabel = data.activePeriod
    ? `${data.activePeriod.semester} · ${data.activePeriod.school_year}`
    : "No active evaluation period";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3 border border-[#d9e1e8] bg-white p-3">
        <label className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#9aa6a3]">
          Department
        </label>
        <select
          value={department}
          onChange={event => setDepartment(event.target.value)}
          className="h-10 border border-[#e2e7e2] bg-white px-3 text-[11px] font-bold text-[#607370] outline-none"
        >
          <option>All departments</option>
          {departments.map(item => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <span className="ml-auto text-[11px] font-semibold text-[#70817f]">
          {periodLabel}
        </span>
      </div>
      {data.activePeriod === null ? (
        <EmptyPanel label="Create an active evaluation period before viewing performance reports." />
      ) : faculty.length === 0 ? (
        <EmptyPanel label="No scored evaluations are available for this period and department yet." />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <section className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-6">
            <SectionEyebrow color="coral">Ranked overview</SectionEyebrow>
            <h2 className="font-display text-[23px] text-[#163b5c]">
              Faculty performance
            </h2>
            <p className="mt-1 text-[11px] text-[#94a19e]">
              {data.responseCount} submitted evaluation{data.responseCount === 1 ? "" : "s"}
            </p>
            <div className="mt-8 space-y-5">
              {faculty.map((person, index) => {
                const score = Number(person.overall_score);
                return (
                  <div key={person.faculty_id} className="flex items-center gap-3">
                    <span className="w-5 text-center font-display text-[18px] text-[#adb8b5]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Avatar name={person.faculty_name} tone="teal" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-extrabold text-[#163b5c]">
                            {person.faculty_name}
                          </p>
                          <p className="text-[10px] text-[#70817f]">{person.department}</p>
                        </div>
                        <span className="font-display text-[18px] text-[#163b5c]">
                          {score.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden bg-[#edf1ed]">
                        <div className="h-full bg-[#4f82a8]" style={{ width: `${(score / 4) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-[10px] text-[#70817f]">
                        {person.response_count} response{Number(person.response_count) === 1 ? "" : "s"} · {person.interpretation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="border border-[#d9e1e8] bg-[#edf2f6] p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-6">
            <SectionEyebrow color="teal">Score breakdown</SectionEyebrow>
            <h2 className="font-display text-[23px] text-[#163b5c]">
              Category averages
            </h2>
            <div className="mt-8 space-y-6">
              {data.categoryScores.map(category => (
                <div key={category.name}>
                  <div className="mb-2 flex items-end justify-between">
                    <span className="text-[11px] font-extrabold text-[#5d716e]">
                      {category.name}
                    </span>
                    <span className="font-display text-[25px] text-[#163b5c]">
                      {category.score.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden bg-white">
                    <div className="h-full bg-[#d2ad45]" style={{ width: `${(category.score / 4) * 100}%` }} />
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
    queryFn: () => api<{ data: FacultyOverview }>("/dashboard/faculty-overview"),
  });
  if (overview.isLoading)
    return <LoadingPanel label="Loading your evaluation results from Supabase…" />;
  if (overview.error || !overview.data)
    return (
      <div
        role="alert"
        className="border border-[#e3bdb7] bg-[#fff0ed] p-6 text-[12px] font-semibold text-[#875143]"
      >
        {overview.error?.message ?? "Faculty dashboard data could not be loaded."}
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
          tone="bg-[#f2e6bd]"
        />
        <StatCard
          label="Responses received"
          value={String(data.responseCount)}
          note={periodLabel}
          icon={ClipboardCheck}
          tone="bg-[#dce8f2]"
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
          tone="bg-[#ead9d0]"
        />
      </div>
      <div className="mt-6 flex w-fit gap-1 bg-[#f1f4ef] p-1">
        <button
          onClick={() => setTab("summary")}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "summary" ? "bg-white text-[#163b5c] shadow-sm" : "text-[#879794]"}`}
        >
          Score summary
        </button>
        <button
          onClick={() => setTab("history")}
          className={`px-4 py-2 text-[11px] font-extrabold ${tab === "history" ? "bg-white text-[#163b5c] shadow-sm" : "text-[#879794]"}`}
        >
          History
        </button>
      </div>
      {tab === "summary" ? (
        <section className="mt-4 border border-[#d9e1e8] bg-white p-6 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-8">
          <SectionEyebrow color="teal">Your feedback profile</SectionEyebrow>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className="font-display text-[27px] text-[#163b5c]">
                Current-period category averages
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-[#94a19e]">
                {periodLabel}. Results only appear after student evaluations are submitted.
              </p>
            </div>
            <div className="bg-[#e3edf4] px-4 py-3 text-center">
              <p className="font-display text-[30px] leading-none text-[#275b83]">
                {score?.toFixed(2) ?? "—"}
              </p>
              <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-[#61938a]">
                {data.interpretation ?? "Awaiting responses"}
              </p>
            </div>
          </div>
          {data.categoryScores.length === 0 ? (
            <EmptyPanel label="No scored responses have been recorded for the active period." />
          ) : (
            <div className="mt-9 space-y-7">
              {data.categoryScores.map((category, index) => (
                <div key={category.name}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-[#526664]">
                      {category.name}
                    </span>
                    <span className="font-display text-[22px] text-[#163b5c]">
                      {category.score.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden bg-[#edf1ed]">
                    <div
                      className={index % 2 ? "h-full bg-[#4f82a8]" : "h-full bg-[#d2ad45]"}
                      style={{ width: `${(category.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="mt-4 border border-[#d9e1e8] bg-white p-6 shadow-[0_1px_2px_rgba(15,54,91,0.04)]">
          <SectionEyebrow color="teal">Available periods</SectionEyebrow>
          <h2 className="font-display text-[25px] text-[#163b5c]">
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
        <div className="flex flex-col gap-3 border border-[#d9e1e8] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9ba6a4]"
              size={16}
            />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search criteria..."
              className="h-11 w-full bg-[#f1f4f7] pl-10 pr-4 text-[12px] font-semibold text-[#163b5c] outline-none focus:ring-2 focus:ring-[#d2ece9]"
            />
          </div>
          <Button
            onClick={() => setShowModal(true)}
            className="h-11 bg-[#163b5c] px-4 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
          >
            <Plus size={15} /> Add criterion
          </Button>
        </div>
        {criteria.map(group => (
          <div
            key={group.id}
            className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="flex h-10 w-10 items-center justify-center bg-[#dce8f2] text-[#275b83]">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 className="font-display text-[21px] text-[#163b5c]">
                    {group.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-[#94a19e]">
                    {group.description}
                  </p>
                </div>
              </div>
              <span className="bg-[#eef5f8] px-3 py-1.5 text-[10px] font-extrabold text-[#275b83]">
                {group.weight}% weight
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 border border-[#d9e1e8] bg-white p-3 shadow-[0_1px_2px_rgba(15,54,91,0.04)]">
        <div className="flex flex-col gap-2 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9ba6a4]"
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
              className="h-11 w-full bg-[#f1f4f7] pl-10 pr-4 text-[12px] font-semibold text-[#163b5c] outline-none focus:ring-2 focus:ring-[#d2ece9]"
            />
          </div>
          <select
            value={department}
            onChange={event => setDepartment(event.target.value)}
            className="h-11 border border-[#d9e1e8] bg-white px-3 text-[11px] font-bold text-[#526664] outline-none"
          >
            <option>All departments</option>
            <option>BS Computer Science</option>
            <option>BS Business Administration</option>
            <option>College of Arts and Sciences</option>
          </select>
          <select
            value={status}
            onChange={event => setStatus(event.target.value)}
            className="h-11 border border-[#d9e1e8] bg-white px-3 text-[11px] font-bold text-[#526664] outline-none"
          >
            <option>All statuses</option>
            <option>Active</option>
            <option>On leave</option>
            <option>Open</option>
          </select>
          <Button
            onClick={() => setShowModal(true)}
            className="h-11 bg-[#d2ad45] px-4 text-[11px] font-extrabold text-white hover:bg-[#b18d2e]"
          >
            <Plus size={15} /> Add {isFaculty ? "faculty" : "student"}
          </Button>
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7edf2] pt-3">
            <span className="text-[11px] font-extrabold text-[#163b5c]">
              {selected.length} selected
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => bulk("Export")}
                className="border border-[#d9e1e8] px-3 py-2 text-[10px] font-extrabold text-[#526664]"
              >
                Export
              </button>
              <button
                onClick={() => bulk(isFaculty ? "Archive" : "Message")}
                className="bg-[#163b5c] px-3 py-2 text-[10px] font-extrabold text-white"
              >
                {isFaculty ? "Archive" : "Message"}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="table-surface overflow-hidden border border-[#d9e1e8] bg-white shadow-[0_1px_2px_rgba(15,54,91,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-[#e7edf2] bg-[#f8fafc] text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#a2aeab]">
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
                    className={`border-b border-[#e7edf2] last:border-0 ${checked ? "bg-[#f7fbfc]" : ""}`}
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
                          <p className="text-[11px] font-extrabold text-[#163b5c]">
                            {row.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#9aa6a3]">
                            {isFaculty ? row.position : row.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-[#70817f]">
                      {isFaculty ? row.department : row.course}
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-[#70817f]">
                      {isFaculty ? row.evaluations : row.year}
                    </td>
                    <td className="py-4">
                      <span
                        className={`px-2.5 py-1 text-[9px] font-extrabold ${displayStatus === "On leave" ? "bg-[#f2e6bd] text-[#80651e]" : "bg-[#e3edf4] text-[#275b83]"}`}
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
                        className="dark-table-action p-2 text-[#9ba6a4] hover:bg-[#f1f4f7]"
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
                    className="py-12 text-center text-[12px] font-semibold text-[#9aa6a3]"
                  >
                    No records match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[#e7edf2] px-5 py-4 text-[10px] font-bold text-[#9ba6a4]">
          <span>
            Showing {filtered.length} of {rows.length} records
          </span>
          <button
            onClick={() => {
              setSearch("");
              setDepartment("All departments");
              setStatus("All statuses");
            }}
            className="text-[#2c9992]"
          >
            Clear filters
          </button>
        </div>
      </div>
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#163b5c]/30 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md border border-[#d9e1e8] bg-white p-6"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[22px] text-[#163b5c]">
                Add {isFaculty ? "faculty member" : "student"}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-[#70817f]">
              This frontend form is ready for backend wiring. Your selected
              filters and table state remain intact.
            </p>
            <Button
              onClick={() => setShowModal(false)}
              className="mt-6 w-full bg-[#163b5c] text-white"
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
      <div className="mb-5 flex flex-col gap-3 rounded-[18px] border border-[#d9e1e8] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            value={department}
            onChange={event => setDepartment(event.target.value)}
            className="h-10 rounded-[8px] border border-[#e2e7e2] bg-white px-3 text-[11px] font-bold text-[#607370] outline-none"
          >
            <option>All departments</option>
            <option>BS Computer Science</option>
            <option>BS Business Administration</option>
            <option>College of Arts and Sciences</option>
          </select>
          <button
            onClick={() => toast("Period selector is ready for API wiring.")}
            className="flex h-10 items-center gap-2 rounded-[8px] border border-[#e2e7e2] px-3 text-[11px] font-bold text-[#607370]"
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
          className="h-10 rounded-[8px] bg-[#163b5c] px-4 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
        >
          <Download size={15} /> Export report
        </Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <SectionEyebrow color="coral">Ranked overview</SectionEyebrow>
              <h2 className="font-display text-[23px] text-[#163b5c]">
                Faculty performance
              </h2>
              <p className="mt-1 text-[11px] text-[#94a19e]">
                {department} · 1,096 submitted forms
              </p>
            </div>
            <button
              onClick={() =>
                toast("Chart range controls are a frontend preview.")
              }
              className="rounded-lg p-2 text-[#9ba6a4] hover:bg-[#f1f4f7]"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
          <div className="mt-8 space-y-5">
            {faculty.map((person, index) => (
              <div key={person.id} className="flex items-center gap-3">
                <span className="w-4 text-center font-display text-[18px] text-[#adb8b5]">
                  0{index + 1}
                </span>
                <Avatar name={person.name} tone={person.tone} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <p className="truncate text-[11px] font-extrabold text-[#163b5c]">
                      {person.name}
                    </p>
                    <span className="font-display text-[18px] text-[#163b5c]">
                      {person.score}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#edf1ed]">
                    <div
                      className={`h-full rounded-full ${index === 0 ? "bg-[#d2ad45]" : index === 1 ? "bg-[#4f82a8]" : index === 2 ? "bg-[#e7cf83]" : "bg-[#a99bc7]"}`}
                      style={{ width: `${(person.score / 4) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-[12px] border border-[#d9e1e8] bg-[#edf2f6] p-5 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-6">
          <SectionEyebrow color="teal">Score breakdown</SectionEyebrow>
          <h2 className="font-display text-[23px] text-[#163b5c]">
            Where the pulse is strongest
          </h2>
          <div className="mt-8 space-y-7">
            {chartData.map(item => (
              <div key={item.label}>
                <div className="mb-2 flex items-end justify-between">
                  <span className="text-[11px] font-extrabold text-[#5d716e]">
                    {item.label}
                  </span>
                  <span className="font-display text-[25px] text-[#163b5c]">
                    {item.value}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white">
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: item.width }}
                  />
                </div>
                <p className="mt-2 text-[10px] text-[#8c9d98]">
                  {item.label === "Academic"
                    ? "Clear, prepared, and knowledgeable"
                    : item.label === "Learning"
                      ? "Engaging and feedback-rich"
                      : "Respectful and available"}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-9 rounded-[10px] bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-[10px] font-extrabold text-[#2c9992]">
              <ShieldCheck size={15} /> All scores use the 4-point Likert scale
            </div>
            <p className="mt-1 pl-5 text-[10px] leading-relaxed text-[#8c9d98]">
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
        <div className="relative overflow-hidden rounded-[12px] border-l-4 border-[#d2ad45] bg-[#f3e8bd] p-6 shadow-[0_12px_30px_rgba(234,178,95,0.18)] sm:p-8">
          <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border-[24px] border-white/15" />
          <div className="absolute -bottom-16 right-16 h-36 w-36 rounded-full border-[18px] border-[#203d40]/10" />
          <div className="relative max-w-md">
            <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-[8px] bg-white/40 text-[#785519]">
              <Sparkles size={19} />
            </div>
            <h2 className="font-display text-[32px] leading-tight text-[#163b5c]">
              Your feedback matters to the people teaching you.
            </h2>
            <p className="mt-3 max-w-sm text-[12px] font-semibold leading-relaxed text-[#695124]">
              Take a few minutes to share thoughtful feedback with the faculty
              members guiding your semester.
            </p>
            <Button
              onClick={() => onNavigate("/student/evaluate/1")}
              className="mt-7 rounded-[8px] bg-[#163b5c] px-4 py-3 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
            >
              Start an evaluation <ArrowDownRight size={15} />
            </Button>
          </div>
        </div>
        <div className="rounded-[12px] border border-[#d9e1e8] bg-[#163b5c] p-6 text-white shadow-[0_4px_16px_rgba(15,54,91,0.12)] sm:p-8">
          <SectionEyebrow color="saffron">Semester progress</SectionEyebrow>
          <div className="mt-3 flex items-end justify-between">
            <h2 className="font-display text-[44px] leading-none">
              1{" "}
              <span className="font-sans text-[18px] font-semibold text-white/45">
                of 3
              </span>
            </h2>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#eab25f]">
              submitted
            </span>
          </div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-1/3 rounded-full bg-[#e7cf83]" />
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-white/55">
            You have 2 faculty evaluations left to complete before{" "}
            <span className="font-bold text-white/80">September 27</span>.
          </p>
        </div>
      </div>
      <div className="mt-7 flex items-center justify-between">
        <div>
          <SectionEyebrow color="saffron">To do next</SectionEyebrow>
          <h2 className="font-display text-[25px] text-[#163b5c]">
            Faculty waiting for your feedback
          </h2>
        </div>
        <button
          onClick={() => onNavigate("/student/history")}
          className="hidden items-center gap-1 text-[11px] font-extrabold text-[#9b7a25] sm:flex"
        >
          View history <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {pendingFaculty.map((person, index) => (
          <div
            key={person.id}
            className="group border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] transition hover:border-[#b9c9d8] hover:shadow-[0_18px_34px_rgba(32,61,64,0.08)]"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Avatar name={person.name} tone={person.tone} />
                <div>
                  <p className="text-[12px] font-extrabold text-[#163b5c]">
                    {person.name}
                  </p>
                  <p className="mt-1 text-[10px] text-[#9aa6a3]">
                    {person.position}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#fff3df] px-2 py-1 text-[9px] font-extrabold text-[#9a6d20]">
                Pending
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[#e7edf2] pt-4">
              <div>
                <p className="text-[10px] font-extrabold text-[#607370]">
                  {person.course}
                </p>
                <p className="mt-1 text-[10px] text-[#a0aaa8]">{person.due}</p>
              </div>
              <button
                onClick={() => onNavigate(`/student/evaluate/${person.id}`)}
                className="flex items-center gap-1 rounded-[8px] bg-[#163b5c] px-3 py-2.5 text-[10px] font-extrabold text-white transition hover:bg-[#234e73]"
              >
                Evaluate <ChevronRight size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-7 rounded-[10px] border border-[#d9e1e8] bg-[#edf2f6] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white text-[#2c9992]">
            <LifeBuoy size={17} />
          </div>
          <div>
            <p className="text-[11px] font-extrabold text-[#385c59]">
              A little reminder
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#7c918b]">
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
    <div className="rounded-[12px] border border-[#d9e1e8] bg-white shadow-[0_2px_10px_rgba(15,54,91,0.05)]">
      <div className="border-b border-[#e7edf2] p-5 sm:p-6">
        <SectionEyebrow color="saffron">Your submissions</SectionEyebrow>
        <h2 className="font-display text-[25px] text-[#163b5c]">
          Evaluation history
        </h2>
        <p className="mt-1 text-[11px] text-[#94a19e]">
          Submitted evaluations are final and cannot be edited.
        </p>
      </div>
      <div className="divide-y divide-[#edf0eb]">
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
                <p className="text-[12px] font-extrabold text-[#163b5c]">
                  {item.person.name}
                </p>
                <p className="mt-1 text-[10px] text-[#9aa6a3]">{item.course}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 sm:pr-3">
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#abb5b2]">
                  Submitted
                </p>
                <p className="mt-1 text-[11px] font-semibold text-[#607370]">
                  {item.date}
                </p>
              </div>
              <span className="rounded-full bg-[#e3edf4] px-2.5 py-1 text-[9px] font-extrabold text-[#275b83]">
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
      <div className="mx-auto max-w-2xl rounded-[14px] border border-[#d9e1e8] bg-white p-8 text-center shadow-[0_12px_30px_rgba(32,61,64,0.06)] sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#dce8f2] text-[#275b83]">
          <Check size={28} />
        </div>
        <SectionEyebrow color="teal">Submission complete</SectionEyebrow>
        <h2 className="font-display text-[34px] text-[#163b5c]">
          Thank you for your feedback.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[12px] leading-relaxed text-[#80918c]">
          Your response about {selectedFaculty.name} has been securely recorded
          for the first semester of 2026–2027.
        </p>
        <Button
          onClick={() => onNavigate("/student/dashboard")}
          className="mt-8 rounded-[8px] bg-[#163b5c] px-5 py-3 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
        >
          Return to overview
        </Button>
      </div>
    );
  return (
    <div className="mx-auto max-w-4xl">
      <button
        onClick={() => onNavigate("/student/dashboard")}
        className="mb-6 flex items-center gap-2 text-[11px] font-extrabold text-[#8d9b98] hover:text-[#163b5c]"
      >
        <ArrowLeft size={15} /> Back to overview
      </button>
      <div className="mb-5 rounded-[12px] bg-[#163b5c] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div className="flex items-center gap-4">
            <Avatar name={selectedFaculty.name} tone="coral" size="lg" />
            <div>
              <SectionEyebrow color="saffron">
                Faculty evaluation
              </SectionEyebrow>
              <h1 className="font-display text-[29px] text-white">
                {selectedFaculty.name}
              </h1>
              <p className="mt-1 text-[11px] text-white/55">
                {selectedFaculty.position} · {selectedFaculty.department}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-white/45">
              Progress
            </p>
            <p className="mt-1 font-display text-[24px] text-[#eab25f]">
              {answered}{" "}
              <span className="font-sans text-[13px] text-white/45">
                / {totalQuestions}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-7 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-[#e7cf83] transition-all duration-300"
            style={{
              width: `${Math.max(4, (answered / totalQuestions) * 100)}%`,
            }}
          />
        </div>
      </div>
      {step === "review" ? (
        <div className="rounded-[12px] border border-[#d9e1e8] bg-white p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-8">
          <SectionEyebrow color="teal">Review before submitting</SectionEyebrow>
          <h2 className="font-display text-[27px] text-[#163b5c]">
            Your feedback is ready.
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {criteria.map(item => (
              <div key={item.id} className="rounded-[10px] bg-[#edf2f6] p-4">
                <p className="text-[10px] font-extrabold text-[#6b7f7b]">
                  {item.title}
                </p>
                <p className="mt-2 font-display text-[26px] text-[#163b5c]">
                  {(
                    Object.entries(ratings)
                      .slice(0, item.count)
                      .reduce((sum, [, value]) => sum + value, 0) /
                    Math.max(1, Math.min(item.count, answered))
                  ).toFixed(2)}
                </p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#9ba9a5]">
                  weighted preview
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-[10px] border border-[#e7edf2] p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9aa6a3]">
              Overall comment
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-[#607370]">
              {comment || "No comment added."}
            </p>
          </div>
          <div className="mt-7 flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
            <button
              onClick={() => setStep("form")}
              className="rounded-[8px] px-4 py-3 text-[11px] font-extrabold text-[#80918c] hover:bg-[#f1f4f7]"
            >
              Edit responses
            </button>
            <Button
              onClick={() => setStep("done")}
              className="rounded-[8px] bg-[#d2ad45] px-5 py-3 text-[11px] font-extrabold text-white hover:bg-[#b18d2e]"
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
              className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-7"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <SectionEyebrow
                    color={
                      group.color === "teal"
                        ? "teal"
                        : group.color === "saffron"
                          ? "saffron"
                          : "coral"
                    }
                  >
                    {group.weight}% of overall score
                  </SectionEyebrow>
                  <h2 className="font-display text-[23px] text-[#163b5c]">
                    {group.title}
                  </h2>
                  <p className="mt-1 text-[11px] text-[#94a19e]">
                    {group.description}
                  </p>
                </div>
                <span className="text-[10px] font-bold text-[#a0aaa8]">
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
                      className="border-t border-[#e7edf2] pt-5 first:border-t-0 first:pt-0"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="max-w-lg text-[12px] font-semibold leading-relaxed text-[#526664]">
                          <span className="mr-2 text-[10px] font-extrabold text-[#c6cfcc]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          {prompt}
                        </p>
                        <div className="grid grid-cols-4 gap-1.5 sm:w-[300px]">
                          {[1, 2, 3, 4].map(value => (
                            <button
                              key={value}
                              onClick={() => handleRating(id, value)}
                              className={`rounded-[8px] px-1 py-2.5 text-center transition ${ratings[id] === value ? "bg-[#163b5c] text-white shadow-[0_6px_12px_rgba(32,61,64,0.14)]" : "bg-[#f4f6f2] text-[#82918e] hover:bg-[#e6f1ed] hover:text-[#2c9992]"}`}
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
          <div className="border border-[#d9e1e8] bg-white p-5 shadow-[0_1px_2px_rgba(15,54,91,0.04)] sm:p-7">
            <SectionEyebrow color="coral">One last thought</SectionEyebrow>
            <h2 className="font-display text-[23px] text-[#163b5c]">
              Anything else to share?
            </h2>
            <textarea
              value={comment}
              onChange={event => setComment(event.target.value)}
              placeholder="Share a specific observation or suggestion (optional)"
              className="mt-5 min-h-[115px] w-full resize-none rounded-[10px] border border-[#e1e7e1] bg-[#f8fafc] p-4 text-[12px] font-semibold leading-relaxed text-[#163b5c] outline-none placeholder:text-[#a6b0ae] focus:border-[#2c9992] focus:ring-2 focus:ring-[#d2ece9]"
            />
            <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-[10px] font-semibold text-[#9aa6a3]">
                Your average so far:{" "}
                <span className="font-display text-[18px] text-[#163b5c]">
                  {computedAverage}
                </span>{" "}
                / 4.00
              </p>
              <Button
                disabled={answered < totalQuestions}
                onClick={() => setStep("review")}
                className="rounded-[8px] bg-[#163b5c] px-5 py-3 text-[11px] font-extrabold text-white hover:bg-[#234e73] disabled:cursor-not-allowed disabled:bg-[#d3dbd7]"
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
          tone="bg-[#f2e6bd]"
          trend="0.18"
        />
        <StatCard
          label="Responses received"
          value="48"
          note="Across 3 active subjects"
          icon={ClipboardCheck}
          tone="bg-[#dce8f2]"
          trend="9"
        />
        <StatCard
          label="Academic performance"
          value="3.78"
          note="40% of overall score"
          icon={BookOpen}
          tone="bg-[#ead9d0]"
        />
        <StatCard
          label="Learning experience"
          value="3.69"
          note="35% of overall score"
          icon={Sparkles}
          tone="bg-[#e3e0ef]"
        />
      </div>
      <div className="mt-6 flex gap-1 rounded-[8px] bg-[#f1f4ef] p-1 w-fit">
        <button
          onClick={() => setTab("summary")}
          className={`rounded-lg px-4 py-2 text-[11px] font-extrabold ${tab === "summary" ? "bg-white text-[#163b5c] shadow-sm" : "text-[#879794]"}`}
        >
          Score summary
        </button>
        <button
          onClick={() => setTab("history")}
          className={`rounded-lg px-4 py-2 text-[11px] font-extrabold ${tab === "history" ? "bg-white text-[#163b5c] shadow-sm" : "text-[#879794]"}`}
        >
          History
        </button>
      </div>
      {tab === "summary" ? (
        <div className="mt-4 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[12px] border border-[#d9e1e8] bg-white p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)] sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <SectionEyebrow color="teal">
                  Your feedback profile
                </SectionEyebrow>
                <h2 className="font-display text-[27px] text-[#163b5c]">
                  What students are noticing.
                </h2>
                <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-[#94a19e]">
                  Your results are aggregated across student evaluations and
                  presented as a read-only summary.
                </p>
              </div>
              <div className="rounded-[10px] bg-[#e3edf4] px-4 py-3 text-center">
                <p className="font-display text-[30px] leading-none text-[#275b83]">
                  3.72
                </p>
                <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-[#61938a]">
                  Strongly Agree
                </p>
              </div>
            </div>
            <div className="mt-9 space-y-7">
              {chartData.map(item => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-extrabold text-[#526664]">
                      {item.label}
                    </span>
                    <span className="font-display text-[22px] text-[#163b5c]">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#edf1ed]">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: item.width }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-[9px] font-bold text-[#a0aaa8]">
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
          <div className="rounded-[12px] bg-[#163b5c] p-6 text-white shadow-[0_4px_16px_rgba(15,54,91,0.12)] sm:p-8">
            <SectionEyebrow color="saffron">How to read this</SectionEyebrow>
            <h2 className="font-display text-[27px] text-white">
              Read your results with context.
            </h2>
            <div className="mt-8 space-y-5">
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-[#eab25f]">
                  01
                </div>
                <div>
                  <p className="text-[11px] font-extrabold text-white/90">
                    4.00 is the highest score
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/50">
                    The evaluation uses a four-point Likert scale with no
                    neutral response.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-[#eab25f]">
                  02
                </div>
                <div>
                  <p className="text-[11px] font-extrabold text-white/90">
                    Scores are aggregated
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/50">
                    Individual student responses remain confidential in this
                    view.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="font-display text-[25px] text-[#eab25f]">
                  03
                </div>
                <div>
                  <p className="text-[11px] font-extrabold text-white/90">
                    Use the breakdown to grow
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/50">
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
              className="mt-9 flex items-center gap-2 rounded-[8px] bg-white/10 px-4 py-3 text-[11px] font-extrabold text-white hover:bg-white/15"
            >
              <Download size={15} /> Download my report
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-[12px] border border-[#d9e1e8] bg-white p-6 shadow-[0_2px_10px_rgba(15,54,91,0.05)]">
          <SectionEyebrow color="teal">Past periods</SectionEyebrow>
          <h2 className="font-display text-[25px] text-[#163b5c]">
            Evaluation history
          </h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-[#e7edf2] text-[10px] font-extrabold uppercase tracking-wider text-[#a2aeab]">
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
                    className="border-b border-[#e7edf2] last:border-0"
                  >
                    <td className="py-4 text-[11px] font-extrabold text-[#163b5c]">
                      {row[0]}
                    </td>
                    <td className="py-4 text-[11px] font-semibold text-[#70817f]">
                      {row[1]}
                    </td>
                    <td className="py-4 font-display text-[20px] text-[#163b5c]">
                      {row[2]}
                    </td>
                    <td className="py-4 text-right">
                      <button
                        onClick={() =>
                          toast("Report download is a frontend placeholder.")
                        }
                        className="dark-table-action text-[10px] font-extrabold text-[#2c9992]"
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
  const loginRoot = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        return;

      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      timeline
        .from(".login-nav", { y: -18, opacity: 0, duration: 0.65 })
        .from(
          ".login-title-word",
          { yPercent: 110, opacity: 0, stagger: 0.1, duration: 0.8 },
          "-=0.25"
        )
        .from(".login-copy, .login-actions", { y: 18, opacity: 0, duration: 0.6 }, "-=0.4")
        .from(".login-form", { x: 30, opacity: 0, duration: 0.75 }, "-=0.5");

      gsap.fromTo(
        ".login-media",
        { scale: 0.86, opacity: 0.3 },
        {
          scale: 1,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: ".login-media",
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    },
    { scope: loginRoot, dependencies: [forgotMode] }
  );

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
    <main
      ref={loginRoot}
      className="login-page min-h-screen w-full max-w-full overflow-x-hidden bg-[#0a1d31] text-white"
    >
      <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_18%_14%,rgba(56,109,146,0.42),transparent_32%),radial-gradient(circle_at_78%_86%,rgba(205,169,69,0.18),transparent_26%)]">
        <div className="login-nav absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-6 sm:px-10 lg:px-14">
          <Logo />
          <span className="hidden items-center gap-2 text-[11px] font-semibold text-white/70 sm:flex">
            <ShieldCheck size={15} className="text-[#f1cf67]" /> Protected access
          </span>
        </div>

        <div className="mx-auto grid min-h-screen max-w-[1600px] grid-flow-dense lg:grid-cols-12">
          <section className="relative flex min-h-[660px] flex-col justify-end overflow-hidden px-6 pb-12 pt-32 sm:px-10 sm:pb-16 lg:col-span-7 lg:min-h-screen lg:px-14 lg:pb-20">
            <div
              className="login-media absolute inset-0 bg-cover bg-center opacity-60 grayscale contrast-125"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, rgba(7, 24, 41, 0.97) 0%, rgba(7, 24, 41, 0.82) 49%, rgba(7, 24, 41, 0.32) 100%), url('https://picsum.photos/seed/olac-learning-community/1920/1280')",
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-2xl">
              <h1 className="login-display max-w-2xl text-[clamp(2.75rem,5vw,5rem)] font-bold leading-[0.92] tracking-[-0.065em] text-white">
                <span className="login-title-word inline-block">Clear feedback</span>{" "}
                <span className="login-title-word inline-block">builds a</span>{" "}
                <span className="login-title-word inline-flex items-center gap-3">
                  stronger
                  <span
                    className="inline-block h-9 w-20 rounded-full bg-cover bg-center sm:h-12 sm:w-28"
                    style={{
                      backgroundImage:
                        "url('https://picsum.photos/seed/olac-classroom/480/240')",
                    }}
                    aria-hidden="true"
                  />
                </span>{" "}
                <span className="login-title-word inline-block">college.</span>
              </h1>
              <p className="login-copy mt-7 max-w-xl text-[15px] leading-7 text-white/75 sm:text-[17px]">
                A private workspace for thoughtful student feedback, faculty growth,
                and a more responsive learning community at Our Lady of Assumption College.
              </p>
              <div className="login-actions mt-9 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={showSignIn}
                  className="bg-[#f6f1e6] px-5 py-3 text-[12px] font-extrabold text-[#0a1d31] transition hover:bg-white"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={showForgotPassword}
                  className="border border-white/35 bg-white/5 px-5 py-3 text-[12px] font-extrabold text-white transition hover:bg-white/15"
                >
                  Reset password
                </button>
              </div>
            </div>
            <div className="relative z-10 mt-12 grid grid-flow-dense divide-y divide-white/15 border-y border-white/15 text-white/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                ["Students", "Share experience with confidence."],
                ["Faculty", "Understand patterns, not identities."],
                ["Administrators", "Keep the evaluation cycle accountable."],
              ].map(([title, detail]) => (
                <div
                  key={title}
                  className="group min-h-24 px-0 py-4 first:pt-4 sm:px-5 sm:py-2 sm:first:pl-0"
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#f1cf67]">
                    {title}
                  </p>
                  <p className="mt-2 max-w-[15rem] text-[11px] leading-5 text-white/60 transition duration-700 group-hover:text-white">
                    {detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="relative flex items-center bg-[#f6f1e6] px-6 py-16 text-[#0a1d31] sm:px-10 lg:col-span-5 lg:px-14">
            <form onSubmit={submit} className="login-form mx-auto w-full max-w-md">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#526664]">
                {forgotMode ? "Account recovery" : "Welcome back"}
              </p>
              <h2 className="login-display mt-4 text-[clamp(2.35rem,4.2vw,4rem)] font-bold leading-[0.95] tracking-[-0.055em] text-[#0a1d31]">
                {forgotMode ? "Choose a new path in." : "Enter your workspace."}
              </h2>
              <p className="mt-5 max-w-sm text-[13px] leading-6 text-[#526664]">
                {forgotMode
                  ? "Enter the email registered to your account and we will send a secure reset link."
                  : "Use the email and password assigned to your student, faculty, or administrator account."}
              </p>

              <div className="mt-10 space-y-6">
                <div>
                  <label className="block text-[11px] font-extrabold text-[#163b5c]" htmlFor="email">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    className="mt-2 h-13 w-full border-b-2 border-[#b9c7cf] bg-transparent px-0 text-[15px] text-[#0a1d31] outline-none placeholder:text-[#8a989f] focus:border-[#0a1d31]"
                    placeholder="name@olac.edu.ph"
                  />
                </div>
                {!forgotMode && (
                  <div>
                    <label className="block text-[11px] font-extrabold text-[#163b5c]" htmlFor="password">
                      Password
                    </label>
                    <input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      className="mt-2 h-13 w-full border-b-2 border-[#b9c7cf] bg-transparent px-0 text-[15px] text-[#0a1d31] outline-none focus:border-[#0a1d31]"
                    />
                  </div>
                )}
              </div>

              {forgotMode && resetSent && (
                <p className="mt-6 border-l-2 border-[#2c9992] bg-[#e2f0ed] px-4 py-3 text-[12px] leading-5 text-[#175b59]">
                  If this email belongs to a configured account, a password reset link is on its way.
                </p>
              )}
              {(formError || error) && (
                <p role="alert" className="mt-6 border-l-2 border-[#b05248] bg-[#f7e4df] px-4 py-3 text-[12px] leading-5 text-[#7c382e]">
                  {formError || error}
                </p>
              )}

              <Button
                type="submit"
                disabled={loading || resetSent}
                className="mt-9 h-13 w-full bg-[#0a1d31] text-[12px] font-extrabold text-white hover:bg-[#163b5c] disabled:opacity-60"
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
                className="mt-5 w-full text-center text-[12px] font-bold text-[#1d6980] underline decoration-[#1d6980]/35 underline-offset-4 hover:text-[#0a1d31]"
              >
                {forgotMode ? "Return to sign in" : "Forgot your password?"}
              </button>
              <p className="mt-9 border-t border-[#cfd8d7] pt-5 text-[10px] leading-5 text-[#70817f]">
                Access is role-based. Individual evaluation responses remain confidential and are only presented in aggregate.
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
    <div className="min-h-screen bg-[#163b5c] p-4 text-white sm:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-32px)] max-w-xl flex-col justify-center bg-[#f8fafc] p-6 text-[#163b5c] shadow-[0_24px_80px_rgba(0,0,0,0.2)] sm:min-h-[calc(100vh-64px)] sm:p-10">
        <Logo />
        <div className="mt-10 border-t-4 border-[#d2ad45] bg-white p-6 shadow-[0_18px_40px_rgba(32,61,64,0.08)] sm:p-8">
          <h1 className="font-display text-[29px]">Choose a new password</h1>
          {updated ? (
            <>
              <p className="mt-3 text-[13px] leading-6 text-[#607370]">
                Your password has been updated. You can continue to your
                workspace.
              </p>
              <a
                href="/login"
                className="mt-6 inline-flex h-11 w-full items-center justify-center bg-[#163b5c] text-[12px] font-extrabold text-white hover:bg-[#234e73]"
              >
                Return to sign in
              </a>
            </>
          ) : (
            <form onSubmit={submit}>
              <p className="mt-3 text-[13px] leading-6 text-[#607370]">
                Set a new password for your faculty evaluation account.
              </p>
              <label
                className="mt-7 block text-[11px] font-bold text-[#526664]"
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
                className="mt-2 h-11 w-full border border-[#d9e1e8] bg-[#f8fafc] px-3 text-[13px] outline-none focus:border-[#4f82a8] focus:ring-2 focus:ring-[#dce8f2]"
              />
              <label
                className="mt-5 block text-[11px] font-bold text-[#526664]"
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
                className="mt-2 h-11 w-full border border-[#d9e1e8] bg-[#f8fafc] px-3 text-[13px] outline-none focus:border-[#4f82a8] focus:ring-2 focus:ring-[#dce8f2]"
              />
              {(formError || error) && (
                <p
                  role="alert"
                  className="mt-4 border-l-2 border-[#b05248] bg-[#fff0ed] px-3 py-2 text-[11px] font-semibold text-[#875143]"
                >
                  {formError || error}
                </p>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="mt-6 h-11 w-full bg-[#163b5c] text-[12px] font-extrabold text-white hover:bg-[#234e73] disabled:opacity-60"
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

export default function Home() {
  const location = usePathname() ?? "/";
  const router = useRouter();
  const { session, profile, loading, recoveryMode } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const firstName = profile?.full_name.trim().split(/\s+/)[0] ?? "there";
  const activeRole = profile?.role ?? "student";
  const setRole = () =>
    toast("Your workspace is determined by your account role.");
  const navigate = (href: string) => router.push(href);

  useEffect(() => {
    if (
      !recoveryMode &&
      profile &&
      (location === "/" ||
        location === "/login" ||
        !location.startsWith(`/${profile.role}`))
    ) {
      router.replace(roleRoutes[profile.role]);
    }
  }, [location, profile, recoveryMode, router]);

  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] text-[12px] font-bold text-[#526664]">
        Opening your workspace…
      </div>
    );
  if (recoveryMode) return <ResetPasswordPage />;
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
      <AdminDashboard onNavigate={navigate} />
    ) : currentKey === "reports" ? (
      <ReportsConnected />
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
        setRole={setRole}
        currentKey={currentKey}
        title={pageByRole.title}
        eyebrow={pageByRole.eyebrow}
        action={action}
        onNavigate={navigate}
        onSettings={() => setSettingsOpen(true)}
        hidePageHeader={activeRole === "admin" && currentKey === "dashboard"}
      >
        {content}
      </Shell>
      <AccountSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}
