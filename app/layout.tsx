import type { Metadata } from "next";
import { Suspense } from "react";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { NavigationProgress } from "@/lib/NavigationProgress";
import { AppProviders } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Faculty Evaluation System · OLAC",
  description: "Our Lady of Assumption College faculty evaluation system.",
  icons: {
    icon: [
      {
        url: "/app-logo/app-logo-light.png",
        type: "image/png",
      },
      {
        url: "/app-logo/app-logo-dark.png",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: "/app-logo/app-logo-light.png",
  },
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
          <LegalFooter />
        </AppProviders>
      </body>
    </html>
  );
}
