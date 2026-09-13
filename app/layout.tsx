import type { Metadata } from "next";
import { Suspense } from "react";
import { AppProviders } from "../client/src/AppProviders";
import { NavigationProgress } from "../client/src/lib/NavigationProgress";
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
      <body>
        <AppProviders>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
