"use client";

import { useAuth } from "@/hooks/useAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";
import { routeVariants } from "@/components/motion/MotionPrimitives";
import {
  defaultWorkspacePath,
  type WorkspaceRouteKey,
} from "@/features/app-shell/navigation";
import type { Role } from "@shared/schemas";

type RouteKey = WorkspaceRouteKey;

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href: string;
  key: RouteKey;
};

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

function initials(name: string) {
  return name
    .split(" ")
    .map(word => word[0])
    .slice(0, 2)
    .join("");
}

export function Logo({
  compact = false,
  inverse = false,
  href,
}: {
  compact?: boolean;
  inverse?: boolean;
  href?: string;
}) {
  const logo = (
    <div
      className={`flex items-center ${compact ? "justify-center" : "gap-3"}`}
    >
      <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-xl">
        <img
          src="/app-logo/app-logo-light.png"
          alt=""
          width={1254}
          height={1254}
          className="h-full w-full object-cover"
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

  if (!href) return logo;
  return (
    <Link
      href={href}
      aria-label="Go to the default workspace"
      className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {logo}
    </Link>
  );
}

export function StatCard({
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
    <motion.div
      className="group relative overflow-hidden rounded-xl border border-border bg-card px-5 py-4 transition hover:border-info/50"
      whileHover={{
        scale: 1.01,
        boxShadow: "0 10px 24px rgb(9 35 54 / 0.08)",
      }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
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
    </motion.div>
  );
}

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
  onNavigate?: () => void;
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
      label: "Accounts",
      icon: ShieldCheck,
      href: "/admin/accounts",
      key: "accounts",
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
    <motion.aside
      className={`${mobile ? "flex h-full w-full" : `hidden lg:flex sticky top-0 h-dvh ${collapsed ? "w-[76px]" : "w-[232px]"}`} shrink-0 overflow-y-auto flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 text-sidebar-foreground`}
      initial={false}
      animate={mobile ? undefined : { width: collapsed ? 76 : 232 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <div
        className={`flex items-center ${collapsed ? "justify-center" : "justify-between px-2"}`}
      >
        <Logo compact={collapsed} href={defaultWorkspacePath[role]} />
        {!collapsed && !mobile && (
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
            className="absolute right-2 top-16 flex size-9 items-center justify-center rounded-lg bg-card text-subtle shadow-sm"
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
        <nav aria-label="Workspace" className="space-y-1">
          {items.map(item => {
            const active = item.key === currentKey;
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onNavigate={onNavigate}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[12px] font-bold transition ${active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_8px_20px_rgba(9,35,54,0.18)]" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"} ${collapsed ? "justify-center px-0" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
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
    </motion.aside>
  );
}

function Topbar({
  role,
  onMobileMenu,
  menuButtonRef,
  onSettings,
}: {
  role: Role;
  onMobileMenu: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  onSettings: () => void;
}) {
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
      : periods.error
        ? "Evaluation period unavailable"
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
          ref={menuButtonRef}
          onClick={onMobileMenu}
          aria-label="Open navigation"
          className="rounded-[8px] p-2 text-muted-foreground hover:bg-muted lg:hidden"
        >
          <Menu size={20} />
        </button>
        <div className="lg:hidden">
          <Logo compact href={defaultWorkspacePath[role]} />
        </div>
        <div className="hidden items-center gap-2 text-[10px] font-semibold text-subtle sm:flex">
          <span>OLAC</span>
          <ChevronRight size={13} />
          <span className="text-foreground">{activePeriodLabel}</span>
        </div>
      </div>
      <div className="flex-1" />
      <div className="relative flex items-center gap-2">
        <ThemeToggle />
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
              id="account-menu-trigger"
              aria-label="Open account menu"
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-extrabold text-primary-foreground ${info.color}`}
              >
                {info.initials}
              </div>
              <span className="hidden min-w-0 max-w-48 sm:block">
                <span className="block truncate text-[11px] font-extrabold text-foreground">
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

export function Shell({
  role,
  currentKey,
  children,
  title,
  eyebrow,
  onSettings,
}: {
  role: Role;
  currentKey: RouteKey;
  children: React.ReactNode;
  title: string;
  eyebrow: string;
  onSettings: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-card focus:p-3 focus:text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <div className="flex min-h-screen">
        <Sidebar
          role={role}
          currentKey={currentKey}
          collapsed={collapsed}
          onCollapse={() => setCollapsed(!collapsed)}
        />
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="w-[min(20rem,85vw)] gap-0 p-0"
            aria-describedby={undefined}
            onCloseAutoFocus={event => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
          >
            <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
            <Sidebar
              mobile
              role={role}
              currentKey={currentKey}
              collapsed={false}
              onCollapse={() => setMobileOpen(false)}
              onNavigate={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>
        <div className="min-w-0 flex-1">
          <Topbar
            role={role}
            onMobileMenu={() => setMobileOpen(true)}
            menuButtonRef={menuButtonRef}
            onSettings={onSettings}
          />
          <main
            id="workspace-main"
            tabIndex={-1}
            className="mx-auto max-w-[1480px] px-5 pb-12 pt-7 sm:px-8 lg:px-12"
          >
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={`${role}-${currentKey}`}
                variants={routeVariants}
                initial="initial"
                animate="enter"
                exit="exit"
              >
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
                </div>
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}
