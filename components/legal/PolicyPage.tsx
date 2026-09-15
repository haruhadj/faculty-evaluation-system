import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

type PolicySection = {
  heading: string;
  children: ReactNode;
};

type PolicyPageProps = {
  title: string;
  description: string;
  sections: PolicySection[];
};

export function PolicyPage({ title, description, sections }: PolicyPageProps) {
  return (
    <main className="bg-background px-4 py-12 text-foreground sm:px-6 lg:py-16">
      <article className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-10">
        <header className="border-b border-border pb-7">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-subtle">
              Our Lady of Assumption College
            </p>
            <ThemeToggle className="shrink-0" />
          </div>
          <h1 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">
            {description}
          </p>
          <p className="mt-4 text-sm font-semibold text-muted-foreground">
            Last updated: September 14, 2026
          </p>
        </header>

        <div className="mt-9 space-y-9">
          {sections.map(section => (
            <section key={section.heading}>
              <h2 className="font-display text-xl leading-snug">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-4 leading-7 text-muted-foreground">
                {section.children}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
