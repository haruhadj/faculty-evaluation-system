import type { Metadata } from "next";
import "../client/src/index.css";

export const metadata: Metadata = {
  title: "Faculty Evaluation System · OLAC",
  description: "Our Lady of Assumption College faculty evaluation system.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
