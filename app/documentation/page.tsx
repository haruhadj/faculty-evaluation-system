import type { Metadata } from "next";
import { DocumentationPage } from "@/features/documentation/DocumentationPage";

export const metadata: Metadata = {
  title: "Documentation | Faculty Evaluation System",
  description:
    "User guide, role-based workflows, troubleshooting, frequently asked questions, and support information for the OLAC Faculty Evaluation System.",
};

export default function DocumentationRoute() {
  return <DocumentationPage />;
}
