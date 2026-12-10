"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LifeBuoy,
  Menu,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/features/app-shell/WorkspaceShell";
import { cn } from "@/lib/utils";

type DocumentationSectionId =
  | "overview"
  | "quick-start"
  | "admin-guide"
  | "faculty-guide"
  | "student-guide"
  | "evaluation-workflow"
  | "reports-and-data"
  | "account-and-privacy"
  | "troubleshooting"
  | "faq"
  | "support"
  | "glossary";

type DocumentationSection = {
  id: DocumentationSectionId;
  label: string;
  group: string;
  description: string;
  keywords: string;
  icon: typeof BookOpen;
};

const sections: DocumentationSection[] = [
  {
    id: "overview",
    label: "Overview",
    group: "Start here",
    description: "What the Faculty Evaluation System does and who it serves.",
    keywords:
      "faculty evaluation system OLAC students faculty administrators purpose workflow",
    icon: BookOpen,
  },
  {
    id: "quick-start",
    label: "Quick start",
    group: "Start here",
    description: "The shortest path from sign-in to a completed task.",
    keywords:
      "sign in login password reset backup code student recovery theme account settings navigation quick start",
    icon: ArrowRight,
  },
  {
    id: "admin-guide",
    label: "Administrator guide",
    group: "Role guides",
    description:
      "Set up people, questionnaires, periods, assignments, and reports.",
    keywords:
      "admin administrator faculty students questionnaire criteria evaluation forms monitor reports accounts invitations archive",
    icon: ShieldCheck,
  },
  {
    id: "faculty-guide",
    label: "Faculty guide",
    group: "Role guides",
    description: "Read current-period results and compare evaluation history.",
    keywords:
      "faculty teaching pulse score summary category averages history responses",
    icon: GraduationCap,
  },
  {
    id: "student-guide",
    label: "Student guide",
    group: "Role guides",
    description: "Complete assigned evaluations carefully and confidentially.",
    keywords:
      "student evaluation pending faculty rating strongly disagree agree comment review submit history final",
    icon: ClipboardCheck,
  },
  {
    id: "evaluation-workflow",
    label: "Evaluation workflow",
    group: "Reference",
    description:
      "Understand the evaluation lifecycle from setup to submission.",
    keywords:
      "period active assignment pending submitted overdue late criteria categories weighted score",
    icon: FileText,
  },
  {
    id: "reports-and-data",
    label: "Reports & data",
    group: "Reference",
    description: "Understand filters, scores, interpretations, and exports.",
    keywords:
      "performance reports CSV PDF department period score responses interpretation aggregate data",
    icon: FileText,
  },
  {
    id: "account-and-privacy",
    label: "Account & privacy",
    group: "Reference",
    description:
      "Account access, confidentiality, prototype data, and accessibility.",
    keywords:
      "account password reset backup code student recovery settings sign out privacy confidential aggregate prototype security accessibility",
    icon: ShieldCheck,
  },
  {
    id: "troubleshooting",
    label: "Troubleshooting",
    group: "Help",
    description: "Practical steps for common access and workflow issues.",
    keywords:
      "error loading stuck login reset link pending no evaluation report browser cache network",
    icon: LifeBuoy,
  },
  {
    id: "faq",
    label: "FAQ",
    group: "Help",
    description: "Answers to the questions clients ask most often.",
    keywords:
      "frequently asked questions anonymous edit response active period score visibility",
    icon: BookOpen,
  },
  {
    id: "support",
    label: "Contact & support",
    group: "Help",
    description: "How to report a problem or request help during testing.",
    keywords:
      "contact support faculty adviser project team thesis testing help",
    icon: LifeBuoy,
  },
  {
    id: "glossary",
    label: "Glossary",
    group: "Help",
    description: "Plain-language definitions for the system’s key terms.",
    keywords:
      "glossary active period assignment criterion criteria category response interpretation archive",
    icon: BookOpen,
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="border-b border-border pb-5">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-info">
        {eyebrow}
      </p>
      <h2 className="mt-2 font-display text-[27px] leading-tight text-foreground sm:text-[31px]">
        {title}
      </h2>
      <p className="mt-3 max-w-2xl text-[13px] leading-6 text-muted-foreground">
        {description}
      </p>
    </header>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="relative flex gap-4">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-primary-foreground">
        {number}
      </span>
      <div className="min-w-0 pt-0.5">
        <h3 className="text-[13px] font-extrabold text-foreground">{title}</h3>
        <div className="mt-1 text-[12px] leading-6 text-muted-foreground">
          {children}
        </div>
      </div>
    </li>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <aside className="border border-border border-t-2 border-t-accent bg-warning-muted px-4 py-3 text-[12px] leading-6 text-warning-foreground">
      <span className="font-extrabold">Good to know. </span>
      {children}
    </aside>
  );
}

function RoleCard({
  icon: Icon,
  title,
  description,
  items,
}: {
  icon: typeof Users;
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <article className="rounded-xl border border-border bg-background p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-info-muted text-info">
          <Icon size={18} />
        </div>
        <div>
          <h3 className="font-display text-[20px] text-foreground">{title}</h3>
          <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <ul className="mt-4 space-y-2 border-t border-border/70 pt-4">
        {items.map(item => (
          <li
            key={item}
            className="flex gap-2 text-[11px] leading-5 text-muted-foreground"
          >
            <Check size={14} className="mt-0.5 shrink-0 text-success" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function DocumentationContent({
  visibleIds,
}: {
  visibleIds: Set<DocumentationSectionId>;
}) {
  return (
    <div className="space-y-14">
      {visibleIds.has("overview") && (
        <section id="overview" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Start here"
            title="A shared process for better teaching"
            description="The Faculty Evaluation System gives each role a focused workspace for managing, completing, and understanding faculty evaluations at Our Lady of Assumption College."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <RoleCard
              icon={ShieldCheck}
              title="Administrators"
              description="Coordinate the evaluation cycle and keep records current."
              items={[
                "Configure active periods and questionnaires",
                "Manage faculty, student, and account records",
                "Monitor completion and export aggregate reports",
              ]}
            />
            <RoleCard
              icon={GraduationCap}
              title="Faculty"
              description="See patterns in feedback about your teaching."
              items={[
                "Review current-period category averages",
                "Inspect question-level results when available",
                "Compare scored evaluation periods in history",
              ]}
            />
            <RoleCard
              icon={ClipboardCheck}
              title="Students"
              description="Share structured, thoughtful feedback."
              items={[
                "Open assigned evaluations during an active period",
                "Rate every question and add an optional comment",
                "Review before submitting; submitted responses are final",
              ]}
            />
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                The evaluation cycle
              </h3>
              <ol className="mt-5 space-y-5">
                <Step number="1" title="Prepare">
                  An administrator maintains people, courses, questionnaire
                  categories, and the evaluation period.
                </Step>
                <Step number="2" title="Assign">
                  Students receive evaluation assignments for the faculty
                  members connected to their records.
                </Step>
                <Step number="3" title="Respond">
                  Students complete each active question and review their
                  feedback before submission.
                </Step>
                <Step number="4" title="Understand">
                  Faculty see aggregate results, while administrators monitor
                  participation and reporting.
                </Step>
              </ol>
            </div>
            <div className="rounded-xl border border-primary/25 bg-primary p-5 text-primary-foreground">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-accent">
                Important context
              </p>
              <h3 className="mt-3 font-display text-[22px] leading-tight">
                Use the system as an academic prototype.
              </h3>
              <p className="mt-3 text-[12px] leading-6 text-primary-foreground">
                This system is a thesis capstone prototype for demonstration and
                testing. Do not upload production records or sensitive personal
                information unless the supervising faculty member has approved
                it.
              </p>
              <Link
                href="/disclaimer"
                className="mt-5 inline-flex items-center gap-2 text-[11px] font-extrabold text-accent underline decoration-accent/40 underline-offset-4"
              >
                Read the full disclaimer <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {visibleIds.has("quick-start") && (
        <section id="quick-start" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Start here"
            title="Quick start"
            description="Use these steps to get oriented, regardless of the role on your account."
          />
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <ol className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
              <Step number="1" title="Sign in with the account you were given">
                Students use their student ID as the username and initial
                password, choose a new password, and save the backup code shown
                during setup. Faculty can activate with a private setup code.
                Administrators sign in with their email and password.
              </Step>
              <Step number="2" title="Confirm your portal">
                Your role determines the workspace you see. Administrators have
                setup and reporting tools; faculty have results; students have
                assigned evaluations.
              </Step>
              <Step number="3" title="Use the sidebar to move between areas">
                On small screens, open the menu button in the top bar. On larger
                screens, the sidebar can be collapsed to create more room.
              </Step>
              <Step number="4" title="Check the active evaluation period">
                The active period controls which student assignments are
                available and which faculty results are current.
              </Step>
              <Step number="5" title="Open account settings when needed">
                Use the profile menu to update supported account details, change
                the theme, or sign out.
              </Step>
            </ol>
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-background p-5">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                  Navigation cue
                </p>
                <p className="mt-3 text-[12px] leading-6 text-muted-foreground">
                  The breadcrumb in the top bar shows OLAC and the active period
                  when period information is available.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-5">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-subtle">
                  Before testing
                </p>
                <ul className="mt-3 space-y-2 text-[12px] leading-5 text-muted-foreground">
                  <li>• Use a supported, up-to-date browser.</li>
                  <li>
                    • Ask an administrator for help if you cannot sign in.
                  </li>
                  <li>• Test with demonstration data only.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {visibleIds.has("admin-guide") && (
        <section id="admin-guide" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Role guide · Administrator"
            title="Run an evaluation cycle"
            description="Administrators are responsible for preparing the data and questionnaire, opening the cycle, monitoring completion, and interpreting aggregate results."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                Recommended setup order
              </h3>
              <ol className="mt-5 space-y-5">
                <Step number="1" title="Review administrators and accounts">
                  Use account administration to invite administrators, set
                  passwords when necessary, resend invitations, and permanently
                  delete accounts that should no longer exist.
                </Step>
                <Step number="2" title="Maintain faculty records">
                  Add or edit faculty information, then filter by name,
                  department, or account status. Delete records only when the
                  account and its academic history should be permanently
                  removed.
                </Step>
                <Step number="3" title="Maintain student records">
                  Add students individually or use the import flow. Filter by
                  name, course, year level, or status to find records quickly.
                </Step>
                <Step number="4" title="Build the questionnaire">
                  Create categories, set their order, add questions, assign
                  relative weights, and deactivate questions that should not
                  appear in a cycle.
                </Step>
              </ol>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                Open and monitor the cycle
              </h3>
              <ol className="mt-5 space-y-5">
                <Step number="5" title="Configure the evaluation period">
                  Set the school year and semester, and make sure the intended
                  period is active before expecting student assignments to
                  appear.
                </Step>
                <Step number="6" title="Review evaluation forms">
                  Use the monitor to filter assignments by period, status, or
                  search term. Pending, overdue, submitted, and submitted-late
                  states help identify follow-up work. Open a submitted response
                  to review its ratings and comment, or remove it when a
                  correction is required; removal is confirmed and recorded.
                </Step>
                <Step number="7" title="Review performance reports">
                  Filter by period or department, inspect response counts and
                  interpretations, and export CSV or PDF when a report copy is
                  needed.
                </Step>
              </ol>
            </div>
          </div>
          <div className="mt-5">
            <Tip>
              Make the questionnaire and assignment data stable before inviting
              students to test. Students cannot complete an evaluation until
              every active question has a response.
            </Tip>
          </div>
        </section>
      )}

      {visibleIds.has("faculty-guide") && (
        <section id="faculty-guide" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Role guide · Faculty"
            title="Read your teaching results"
            description="The faculty portal is designed for reflection: start with the current period, then use history to see how results change across periods."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <RoleCard
              icon={BookOpen}
              title="Score summary"
              description="Your current-period view."
              items={[
                "Overall performance score and interpretation",
                "Responses received for the current period",
                "Category averages and question breakdown when available",
              ]}
            />
            <RoleCard
              icon={ClipboardCheck}
              title="History"
              description="Your period-by-period view."
              items={[
                "Response counts for scored periods",
                "Overall score for each period",
                "Interpretation attached to each result",
              ]}
            />
            <RoleCard
              icon={ShieldCheck}
              title="Confidential context"
              description="Read results responsibly."
              items={[
                "Results are presented as aggregate feedback",
                "A result may be unavailable before responses are scored",
                "Use patterns as a reflection aid, not a sole official decision",
              ]}
            />
          </div>
          <div className="mt-5 rounded-xl border border-border bg-card p-5 text-[12px] leading-6 text-muted-foreground">
            <span className="font-extrabold text-foreground">
              If the dashboard looks empty:
            </span>{" "}
            confirm that you are viewing the intended account and period, and
            that students have submitted enough evaluations for results to be
            available. If the issue persists, follow the troubleshooting steps
            and contact the project team through the provided support path.
          </div>
        </section>
      )}

      {visibleIds.has("student-guide") && (
        <section id="student-guide" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Role guide · Student"
            title="Complete an evaluation"
            description="Thoughtful, specific feedback is most useful when every response reflects your experience in the course."
          />
          <div className="mt-6 rounded-xl border border-border bg-card p-5 sm:p-6">
            <ol className="grid gap-6 md:grid-cols-2">
              <Step number="1" title="Open a pending assignment">
                From your overview, choose a faculty member in the pending list
                and select{" "}
                <span className="font-semibold text-foreground">
                  Start an evaluation
                </span>
                .
              </Step>
              <Step number="2" title="Read each category and question">
                Categories can be expanded or collapsed. Review the full
                question before choosing a rating.
              </Step>
              <Step number="3" title="Choose one rating per question">
                The scale runs from Strongly Disagree to Strongly Agree. All
                active questions must be answered before review is enabled.
              </Step>
              <Step number="4" title="Add an optional overall comment">
                Use the comment field for a specific observation or constructive
                suggestion. Avoid entering sensitive personal information.
              </Step>
              <Step number="5" title="Review responses">
                The review step shows category averages and your comment so you
                can catch an accidental choice before submission.
              </Step>
              <Step number="6" title="Submit once you are ready">
                Submission is final and cannot be edited. The result is used as
                part of an aggregate report.
              </Step>
            </ol>
          </div>
          <div className="mt-5">
            <Tip>
              Save time by working category by category, but do not submit until
              the review screen matches what you intended to say.
            </Tip>
          </div>
        </section>
      )}

      {visibleIds.has("evaluation-workflow") && (
        <section id="evaluation-workflow" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Reference"
            title="Evaluation workflow"
            description="These terms describe how a student assignment moves through the system and becomes reportable feedback."
          />
          <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[640px] text-left text-[12px]">
              <thead className="bg-muted text-[10px] font-extrabold uppercase tracking-[0.1em] text-subtle">
                <tr>
                  <th className="p-4">Stage</th>
                  <th className="p-4">What it means</th>
                  <th className="p-4">Who acts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="p-4 font-extrabold text-foreground">
                    Configured
                  </td>
                  <td className="p-4 text-muted-foreground">
                    People, questionnaire items, assignments, and a period are
                    prepared.
                  </td>
                  <td className="p-4 text-muted-foreground">Administrator</td>
                </tr>
                <tr>
                  <td className="p-4 font-extrabold text-foreground">
                    Pending
                  </td>
                  <td className="p-4 text-muted-foreground">
                    A student has an assignment that has not been submitted.
                  </td>
                  <td className="p-4 text-muted-foreground">Student</td>
                </tr>
                <tr>
                  <td className="p-4 font-extrabold text-foreground">
                    Overdue
                  </td>
                  <td className="p-4 text-muted-foreground">
                    A pending assignment has passed the configured timing
                    expectation.
                  </td>
                  <td className="p-4 text-muted-foreground">
                    Administrator follows up
                  </td>
                </tr>
                <tr>
                  <td className="p-4 font-extrabold text-foreground">
                    Submitted
                  </td>
                  <td className="p-4 text-muted-foreground">
                    The student completed the response; it is final and
                    available for aggregate reporting.
                  </td>
                  <td className="p-4 text-muted-foreground">Student</td>
                </tr>
                <tr>
                  <td className="p-4 font-extrabold text-foreground">Scored</td>
                  <td className="p-4 text-muted-foreground">
                    Enough submitted responses are available for a faculty
                    result or report row.
                  </td>
                  <td className="p-4 text-muted-foreground">
                    System / Administrator
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[12px] leading-6 text-muted-foreground">
            The exact availability of assignments and results depends on the
            active period, configured data, and the account’s role. A blank
            state can be a valid state when no cycle is open or no responses
            have been recorded yet.
          </p>
        </section>
      )}

      {visibleIds.has("reports-and-data") && (
        <section id="reports-and-data" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Reference"
            title="Reports & data"
            description="Administrators can use the report filters to narrow the results shown for a period or department, then export a copy for academic review."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                What a report row contains
              </h3>
              <dl className="mt-5 divide-y divide-border/70 text-[12px]">
                <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
                  <dt className="font-extrabold text-foreground">Faculty</dt>
                  <dd className="text-muted-foreground">
                    The faculty member represented by the aggregate result.
                  </dd>
                </div>
                <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
                  <dt className="font-extrabold text-foreground">Department</dt>
                  <dd className="text-muted-foreground">
                    The department used for filtering and context.
                  </dd>
                </div>
                <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
                  <dt className="font-extrabold text-foreground">Responses</dt>
                  <dd className="text-muted-foreground">
                    The number of submitted responses included in the result.
                  </dd>
                </div>
                <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
                  <dt className="font-extrabold text-foreground">
                    Score & interpretation
                  </dt>
                  <dd className="text-muted-foreground">
                    The aggregate score and its human-readable interpretation.
                  </dd>
                </div>
              </dl>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                Export checklist
              </h3>
              <ul className="mt-5 space-y-3 text-[12px] leading-6 text-muted-foreground">
                <li className="flex gap-2">
                  <Check size={15} className="mt-1 shrink-0 text-success" />
                  Choose a period or leave it at all periods.
                </li>
                <li className="flex gap-2">
                  <Check size={15} className="mt-1 shrink-0 text-success" />
                  Choose a department or leave it at all departments.
                </li>
                <li className="flex gap-2">
                  <Check size={15} className="mt-1 shrink-0 text-success" />
                  Confirm that the visible rows match your intended scope.
                </li>
                <li className="flex gap-2">
                  <Check size={15} className="mt-1 shrink-0 text-success" />
                  Select CSV for data-oriented review or PDF for a report copy.
                </li>
              </ul>
              <div className="mt-5">
                <Tip>
                  Reports are aggregate outputs. Treat exported files as
                  academic records for the approved testing purpose and store
                  them only where the supervising team permits.
                </Tip>
              </div>
            </div>
          </div>
        </section>
      )}

      {visibleIds.has("account-and-privacy") && (
        <section id="account-and-privacy" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Reference"
            title="Account, privacy & accessibility"
            description="The system uses role-based access and essential account storage to keep the demonstration workflow usable and appropriately separated."
          />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                Account basics
              </h3>
              <ul className="mt-4 space-y-3 text-[12px] leading-6 text-muted-foreground">
                <li>
                  <span className="font-extrabold text-foreground">
                    Invitations:
                  </span>{" "}
                  Administrators may invite other administrators by email.
                  Faculty can receive a private setup code for account access.
                </li>
                <li>
                  <span className="font-extrabold text-foreground">
                    Password reset:
                  </span>{" "}
                  Students and faculty can use their private backup code from
                  the sign-in page to reset a forgotten password. Each use
                  provides a replacement code. If they lose the code, they can
                  sign in with linked Google or ask an administrator for a
                  recovery code. Anyone with an active roster account but no
                  backup code can change their password in Account actions to
                  receive one. Email accounts can request a reset link from the
                  sign-in page.
                </li>
                <li>
                  <span className="font-extrabold text-foreground">
                    Sign out:
                  </span>{" "}
                  Open the profile menu and select Sign out when testing on a
                  shared device.
                </li>
                <li>
                  <span className="font-extrabold text-foreground">Theme:</span>{" "}
                  Use the moon or sun control in the top bar to switch between
                  light and dark presentation.
                </li>
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-[21px] text-foreground">
                Privacy & responsible use
              </h3>
              <ul className="mt-4 space-y-3 text-[12px] leading-6 text-muted-foreground">
                <li>
                  Student responses are released only as thresholded aggregate
                  reports after a period is closed; individual response content
                  is not available to administrators or faculty.
                </li>
                <li>
                  Only use authorized demonstration accounts, scripted
                  non-identifying sample comments, and approved test data.
                </li>
                <li>
                  Testing responses are non-official and cannot inform
                  employment decisions. Live pilot data is removed within 30
                  days of the defense.
                </li>
                <li>
                  The interface supports keyboard focus states, readable labels,
                  responsive layouts, and reduced-motion preferences.
                </li>
              </ul>
              <div className="mt-5 flex flex-wrap gap-4 text-[11px] font-extrabold text-info">
                <Link
                  href="/privacy"
                  className="underline decoration-info/35 underline-offset-4"
                >
                  Privacy notice
                </Link>
                <Link
                  href="/disclaimer"
                  className="underline decoration-info/35 underline-offset-4"
                >
                  Project disclaimer
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {visibleIds.has("troubleshooting") && (
        <section id="troubleshooting" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Help"
            title="Troubleshooting"
            description="Try the smallest relevant fix first. If the issue remains, record the details in the support checklist below."
          />
          <div className="mt-6 space-y-3">
            {[
              [
                "I cannot sign in.",
                "Check your student or faculty ID and password. Use your backup code from Forgot your password?; each reset gives you a replacement. If you have lost it, sign in with linked Google or ask an administrator for a recovery code. Email-based accounts can request a reset link. Never share your password with support.",
              ],
              [
                "The page keeps loading.",
                "Check your connection, reload once, and confirm that the service is available. If only one area is affected, note the page name and whether other navigation items still work.",
              ],
              [
                "I do not see an evaluation.",
                "Students only see assignments available to their account for the active period. Ask an administrator to confirm the active period, assignment, and student account status.",
              ],
              [
                "I cannot submit my evaluation.",
                "Review the progress count. Every active question needs a rating before the Review responses button is enabled. Also check that the page has not lost its connection.",
              ],
              [
                "A faculty result is empty.",
                "Results appear after submitted responses are available for the period. Confirm the faculty account, period, and whether the administrator has received submissions.",
              ],
              [
                "A report has no rows.",
                "Clear the period and department filters, then try again. No rows can be a valid result when no scored evaluations match the selected scope.",
              ],
              [
                "The screen looks wrong on mobile.",
                "Open the navigation with the menu button, rotate or widen the viewport if possible, and use an up-to-date browser. Avoid zoom levels that hide form controls.",
              ],
            ].map(([title, detail]) => (
              <details
                key={title}
                className="group rounded-xl border border-border bg-card px-5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[13px] font-extrabold text-foreground [&::-webkit-details-marker]:hidden">
                  {title}
                  <ChevronDown
                    size={17}
                    className="shrink-0 text-subtle transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="max-w-3xl border-t border-border/70 pb-5 pt-4 text-[12px] leading-6 text-muted-foreground">
                  {detail}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {visibleIds.has("faq") && (
        <section id="faq" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Help"
            title="Frequently asked questions"
            description="Keep this section handy during thesis demonstrations and client testing sessions."
          />
          <div className="mt-6 grid gap-x-8 gap-y-3 md:grid-cols-2">
            {[
              [
                "Is the system public?",
                "The documentation is public, but the workspaces require an authorized account and role.",
              ],
              [
                "Can a student edit a submitted evaluation?",
                "No. Submission is final. Students can review before submitting, so they should take time on the review step.",
              ],
              [
                "Are student responses anonymous?",
                "No. Reports remove identity fields and release only thresholded aggregates, but comment wording can still identify a respondent. Use prepared, non-identifying sample comments during thesis testing.",
              ],
              [
                "Why is an evaluation period important?",
                "A draft period is not available, an open period accepts submissions, a frozen period stops submissions without releasing results, and a closed period may release thresholded reports. This keeps cycles separate and supports safe incident response.",
              ],
              [
                "Can administrators delete records?",
                "Archiving blocks sign-in while preserving account history. Permanent deletion removes the account and its related records. Administrators can reset a submitted response with a fixed reason category; the assignment becomes pending again and the action is recorded without copying response content into the audit trail.",
              ],
              [
                "What is the rating scale?",
                "The student form uses four choices: Strongly Disagree, Disagree, Agree, and Strongly Agree.",
              ],
              [
                "Why do I see a blank state?",
                "A blank state may mean there is no active period, no assignment, no submitted response, or no report row matching the current filters.",
              ],
              [
                "Where do I report a problem?",
                "Contact the project team through the faculty adviser or department that provided your demonstration account, and include the details in the support checklist.",
              ],
            ].map(([question, answer]) => (
              <details
                key={question}
                className="group border-b border-border/70 py-1"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[12px] font-extrabold text-foreground [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-subtle transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="pb-4 text-[12px] leading-6 text-muted-foreground">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {visibleIds.has("support") && (
        <section id="support" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Help"
            title="Contact & support"
            description="There is no fabricated support mailbox in this prototype. Use the project’s approved communication channel so the right person can help with your testing session."
          />
          <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-xl bg-primary p-6 text-primary-foreground">
              <LifeBuoy size={22} className="text-accent" />
              <h3 className="mt-5 font-display text-[25px] leading-tight">
                Need help with a client test?
              </h3>
              <p className="mt-3 text-[12px] leading-6 text-primary-foreground">
                Reach out through the project team, your faculty adviser, or the
                department that issued the demonstration account. They can
                confirm whether the issue is related to account setup, test
                data, or the application.
              </p>
              <Link
                href="/login"
                className="mt-6 inline-flex items-center gap-2 text-[11px] font-extrabold text-accent underline decoration-accent/40 underline-offset-4"
              >
                Return to sign in <ArrowRight size={14} />
              </Link>
            </div>
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="font-display text-[22px] text-foreground">
                Include this in a support request
              </h3>
              <ul className="mt-5 space-y-3 text-[12px] leading-6 text-muted-foreground">
                <li className="flex gap-3">
                  <span className="font-extrabold text-info">01</span>
                  <span>
                    The role and account email domain you were using. Never
                    include a password.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-extrabold text-info">02</span>
                  <span>
                    The page or action that failed, such as sign in,
                    questionnaire editing, evaluation submission, or report
                    export.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-extrabold text-info">03</span>
                  <span>
                    The approximate time, browser/device, and whether a refresh
                    changed the result.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-extrabold text-info">04</span>
                  <span>
                    The exact error text or a screenshot with personal
                    information removed.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {visibleIds.has("glossary") && (
        <section id="glossary" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Help"
            title="Glossary"
            description="A quick translation of the labels you will see in the workspace."
          />
          <div className="mt-6 grid gap-x-8 gap-y-0 rounded-xl border border-border bg-card px-5 sm:grid-cols-2 sm:px-6">
            {[
              [
                "Active period",
                "The school year and semester currently open for the evaluation cycle.",
              ],
              [
                "Assignment",
                "A link between a student, a faculty member, and an evaluation period.",
              ],
              [
                "Category",
                "A group of related questionnaire criteria, such as a teaching or course dimension.",
              ],
              [
                "Criterion / question",
                "A single statement that a student rates in the evaluation form.",
              ],
              [
                "Aggregate result",
                "A combined result intended to describe a pattern across submitted responses.",
              ],
              [
                "Interpretation",
                "The descriptive label shown alongside an aggregate score.",
              ],
              [
                "Deleted account",
                "An account and its associated sign-in identity, assignments, evaluations, and academic history that have been permanently removed.",
              ],
              [
                "Evaluation history",
                "Previously scored periods displayed for a faculty member or submitted student work.",
              ],
            ].map(([term, definition]) => (
              <div
                key={term}
                className="border-b border-border/70 py-4 last:border-b-0 sm:nth-[odd]:border-r sm:nth-[odd]:pr-6 sm:nth-[even]:pl-6"
              >
                <dt className="text-[12px] font-extrabold text-foreground">
                  {term}
                </dt>
                <dd className="mt-1 text-[12px] leading-5 text-muted-foreground">
                  {definition}
                </dd>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function DocumentationSidebar({
  sections: navigationSections,
  activeSection,
  onNavigate,
  mobile = false,
}: {
  sections: DocumentationSection[];
  activeSection: DocumentationSectionId;
  onNavigate: (id: DocumentationSectionId) => void;
  mobile?: boolean;
}) {
  const groupedNavigationSections = navigationSections.reduce<
    Record<string, DocumentationSection[]>
  >((groups, section) => {
    (groups[section.group] ??= []).push(section);
    return groups;
  }, {});

  return (
    <nav
      aria-label="Documentation sections"
      className={cn("space-y-6", mobile ? "p-5" : "")}
    >
      {Object.entries(groupedNavigationSections).map(
        ([group, groupSections]) => (
          <div key={group}>
            <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-subtle">
              {group}
            </p>
            <div className="space-y-0.5">
              {groupSections.map(section => {
                const Icon = section.icon;
                const active = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => onNavigate(section.id)}
                    aria-current={active ? "location" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[11px] font-bold",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon size={15} strokeWidth={active ? 2.2 : 1.8} />
                    <span>{section.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )
      )}
    </nav>
  );
}

function PageOutline({
  sections: outlineSections,
  activeSection,
  onNavigate,
}: {
  sections: DocumentationSection[];
  activeSection: DocumentationSectionId;
  onNavigate: (id: DocumentationSectionId) => void;
}) {
  return (
    <nav aria-label="On this page" className="border-l border-border pl-4">
      {outlineSections.map(section => {
        const active = activeSection === section.id;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onNavigate(section.id)}
            aria-current={active ? "location" : undefined}
            className={cn(
              "-ml-[18px] block w-full border-l-2 px-3 py-1.5 text-left text-[10px] leading-4",
              active
                ? "border-info font-extrabold text-info"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}

export function DocumentationPage() {
  const [activeSection, setActiveSection] =
    useState<DocumentationSectionId>("overview");
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleSections = useMemo(() => {
    if (!normalizedSearch) return sections;
    return sections.filter(section =>
      `${section.label} ${section.description} ${section.keywords}`
        .toLowerCase()
        .includes(normalizedSearch)
    );
  }, [normalizedSearch]);
  const visibleIds = useMemo(
    () => new Set(visibleSections.map(section => section.id)),
    [visibleSections]
  );

  useEffect(() => {
    if (!visibleSections.length || visibleIds.has(activeSection)) return;
    setActiveSection(visibleSections[0].id);
  }, [activeSection, visibleIds, visibleSections]);

  useEffect(() => {
    const observedSections = visibleSections
      .map(section => document.getElementById(section.id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!observedSections.length || typeof IntersectionObserver === "undefined")
      return;

    const visibleEntries = new Map<string, IntersectionObserverEntry>();
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          visibleEntries.set(entry.target.id, entry);
        });

        const currentSection = [...visibleEntries.values()]
          .filter(entry => entry.isIntersecting)
          .sort(
            (first, second) =>
              Math.abs(first.boundingClientRect.top - 92) -
              Math.abs(second.boundingClientRect.top - 92)
          )[0];

        if (currentSection) {
          setActiveSection(currentSection.target.id as DocumentationSectionId);
        }
      },
      {
        rootMargin: "-92px 0px -58% 0px",
        threshold: [0, 0.25, 0.5, 1],
      }
    );

    observedSections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [visibleSections]);

  useEffect(() => {
    const syncHashToSection = () => {
      const hash = window.location.hash.slice(1);
      if (sections.some(section => section.id === hash)) {
        setActiveSection(hash as DocumentationSectionId);
      }
    };

    syncHashToSection();
    window.addEventListener("hashchange", syncHashToSection);
    return () => window.removeEventListener("hashchange", syncHashToSection);
  }, []);

  function navigateToSection(id: DocumentationSectionId) {
    setActiveSection(id);
    setMobileNavOpen(false);
    const target = document.getElementById(id);
    if (!target) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
    window.history.replaceState(null, "", `#${id}`);
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || !visibleSections[0]) return;
    navigateToSection(visibleSections[0].id);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[68px] max-w-[1600px] items-center gap-5 px-4 sm:px-6 lg:px-10">
          <Link
            href="/"
            aria-label="Return to the Faculty Evaluation System home"
            className="shrink-0 rounded-lg"
          >
            <Logo />
          </Link>
          <span
            className="hidden h-6 w-px bg-border sm:block"
            aria-hidden="true"
          />
          <span className="hidden text-[11px] font-extrabold uppercase tracking-[0.15em] text-info sm:block">
            Documentation
          </span>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <label className="relative hidden w-[min(34vw,320px)] md:block">
              <span className="sr-only">Search documentation</span>
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
              />
              <Input
                value={search}
                onChange={event => setSearch(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search documentation"
                className="h-10 bg-muted pl-9 pr-3 text-[11px] font-semibold"
              />
            </label>
            <Link
              href="/login"
              className="hidden h-9 items-center justify-center rounded-lg bg-primary px-4 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90 sm:inline-flex"
            >
              Sign in
            </Link>
            <ThemeToggle />
            <button
              type="button"
              aria-label={
                mobileNavOpen
                  ? "Close documentation menu"
                  : "Open documentation menu"
              }
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(open => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted lg:hidden"
            >
              {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        <div className="border-t border-border px-4 py-3 md:hidden sm:px-6">
          <label className="relative block">
            <span className="sr-only">Search documentation</span>
            <Search
              size={16}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
            />
            <Input
              value={search}
              onChange={event => setSearch(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search documentation"
              className="h-10 bg-muted pl-9 pr-3 text-[11px] font-semibold"
            />
          </label>
        </div>
        {mobileNavOpen && (
          <div className="border-t border-border bg-background lg:hidden">
            <DocumentationSidebar
              sections={visibleSections}
              activeSection={activeSection}
              onNavigate={navigateToSection}
              mobile
            />
            <div className="border-t border-border px-5 py-4 sm:hidden">
              <Link
                href="/login"
                className="inline-flex text-[11px] font-extrabold text-info underline decoration-info/35 underline-offset-4"
              >
                Sign in to your workspace
              </Link>
            </div>
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-[244px] shrink-0 overflow-y-auto border-r border-border bg-sidebar px-3 py-7 lg:block">
          <DocumentationSidebar
            sections={visibleSections}
            activeSection={activeSection}
            onNavigate={navigateToSection}
          />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
          <div className="mx-auto max-w-[940px]">
            <section className="relative overflow-hidden rounded-2xl bg-brand p-6 text-brand-foreground sm:p-9">
              <div
                className="absolute right-0 top-0 h-full w-28 border-l border-brand-foreground/10 bg-primary/20"
                aria-hidden="true"
              />
              <div className="relative max-w-2xl">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent">
                  OLAC Faculty Evaluation System
                </p>
                <h1 className="mt-4 font-display text-[clamp(2rem,5vw,3.6rem)] leading-[1.08] tracking-[-0.03em]">
                  A clear guide to every part of the workspace.
                </h1>
                <p className="mt-5 max-w-2xl text-[13px] leading-7 text-brand-foreground/75">
                  Learn how the evaluation cycle works, what each role can do,
                  how to resolve common issues, and where to ask for help during
                  testing.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => navigateToSection("quick-start")}
                    className="inline-flex items-center gap-2 text-accent underline decoration-accent/40 underline-offset-4"
                  >
                    Start with the quick guide <ArrowRight size={14} />
                  </button>
                  <span className="text-brand-foreground/40">
                    Updated September 2026
                  </span>
                </div>
              </div>
            </section>

            {normalizedSearch && (
              <div
                className="mt-6 flex items-center justify-between gap-4 border border-info/25 bg-info-muted px-4 py-3 text-[11px] text-info"
                role="status"
              >
                <span>
                  {visibleSections.length
                    ? `Showing ${visibleSections.length} matching section${visibleSections.length === 1 ? "" : "s"}.`
                    : "No documentation sections match that search."}
                </span>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="shrink-0 font-extrabold underline underline-offset-4"
                >
                  Clear search
                </button>
              </div>
            )}

            <div className="mt-10">
              {visibleSections.length ? (
                <DocumentationContent visibleIds={visibleIds} />
              ) : (
                <div className="rounded-xl border border-border bg-card p-8 text-center">
                  <Search size={24} className="mx-auto text-subtle" />
                  <h2 className="mt-4 font-display text-[23px] text-foreground">
                    No matching guidance
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-[12px] leading-6 text-muted-foreground">
                    Try a broader term such as “student”, “report”, “password”,
                    or “evaluation”.
                  </p>
                </div>
              )}
            </div>

            <footer className="mt-16 border-t border-border pt-6 text-[11px] leading-5 text-muted-foreground">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <p>For approved academic demonstration and testing use.</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 font-extrabold text-info">
                  <Link
                    href="/login"
                    className="underline decoration-info/35 underline-offset-4"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/privacy"
                    className="underline decoration-info/35 underline-offset-4"
                  >
                    Privacy
                  </Link>
                  <Link
                    href="/disclaimer"
                    className="underline decoration-info/35 underline-offset-4"
                  >
                    Disclaimer
                  </Link>
                </div>
              </div>
            </footer>
          </div>
        </main>
        <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-[196px] shrink-0 px-5 py-12 xl:block">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-subtle">
            On this page
          </p>
          <div className="mt-4 text-[10px] leading-5 text-muted-foreground">
            <PageOutline
              sections={visibleSections}
              activeSection={activeSection}
              onNavigate={navigateToSection}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
