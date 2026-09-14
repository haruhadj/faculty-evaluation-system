import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/PolicyPage";

export const metadata: Metadata = {
  title: "Academic Project Disclaimer | Faculty Evaluation System",
  description:
    "Academic-project information for the Faculty Evaluation System capstone prototype.",
};

export default function DisclaimerPage() {
  return (
    <PolicyPage
      title="Academic Project Disclaimer"
      description="This Faculty Evaluation System is a non-commercial thesis capstone prototype created for academic demonstration."
      sections={[
        {
          heading: "Prototype purpose",
          children: (
            <p>
              The system demonstrates how a role-based faculty-evaluation
              workflow could be designed for an academic setting. It is not a
              commercial product or a paid service.
            </p>
          ),
        },
        {
          heading: "Not an official decision system",
          children: (
            <p>
              Information shown by this prototype should not be the sole basis
              for employment, promotion, disciplinary, grading, or other
              official institutional decisions. Any real College use requires
              separate approval and governance.
            </p>
          ),
        },
        {
          heading: "Demonstration access",
          children: (
            <p>
              Access is intended for authorized demonstration and testing
              accounts. Do not upload production records or sensitive personal
              information unless the supervising faculty member has approved the
              activity.
            </p>
          ),
        },
        {
          heading: "Project contact",
          children: (
            <p>
              Questions about this capstone may be directed to the project team
              through its faculty adviser or the department providing
              demonstration access.
            </p>
          ),
        },
      ]}
    />
  );
}
