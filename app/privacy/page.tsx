import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy Notice | Faculty Evaluation System",
  description:
    "Privacy information for the Our Lady of Assumption College Faculty Evaluation System.",
};

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Notice"
      description="This notice explains how the Faculty Evaluation System capstone prototype handles information used during demonstrations and testing."
      sections={[
        {
          heading: "Information used by the prototype",
          children: (
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Account and profile information, including name, email address,
                and College role.
              </li>
              <li>
                Faculty assignments, evaluation responses, optional comments,
                submission history, and aggregated evaluation results used to
                demonstrate the workflow.
              </li>
              <li>
                Security and operational information needed to authenticate
                users and protect the system.
              </li>
            </ul>
          ),
        },
        {
          heading: "How information is used",
          children: (
            <p>
              The prototype uses this information to authenticate demonstration
              users, assign and administer evaluations, and present
              role-appropriate screens and results.
            </p>
          ),
        },
        {
          heading: "Functional storage and cookies",
          children: (
            <p>
              The system uses essential authentication and interface-preference
              storage, including session-related cookies, a sidebar preference
              cookie, and a local theme preference. It does not currently use
              advertising or analytics trackers.
            </p>
          ),
        },
        {
          heading: "Storage and access",
          children: (
            <p>
              The prototype uses Supabase services for authentication and data
              storage. Information is available only through the access level
              assigned to each demonstration account. The project does not sell
              personal information or use advertising or analytics trackers.
            </p>
          ),
        },
        {
          heading: "Prototype data",
          children: (
            <div className="space-y-3">
              <p>
                Thesis testing uses scripted, non-official evaluation responses.
                Results must not inform employment or disciplinary decisions.
                Participation consent and the software-evaluation survey are
                handled outside this system.
              </p>
              <p>
                Identifiable pilot data is removed from the live system within
                30 days after the thesis defense. Residual copies in managed
                backups expire according to the Supabase project&apos;s
                configured backup-retention window.
              </p>
              <p>
                Comments are confidential with identity fields removed from
                reports, but their wording may still identify a respondent.
                Participants should use prepared, non-identifying sample
                comments.
              </p>
            </div>
          ),
        },
        {
          heading: "Questions about demonstration data",
          children: (
            <p>
              For questions about information used in this capstone, contact the
              project team through its faculty adviser or the department that
              provided the demonstration account.
            </p>
          ),
        },
      ]}
    />
  );
}
