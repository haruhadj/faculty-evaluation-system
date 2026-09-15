import Link from "next/link";

const policyLinks = [
  { href: "/documentation", label: "Documentation" },
  { href: "/disclaimer", label: "Academic Project Disclaimer" },
  { href: "/privacy", label: "Privacy Notice" },
];

export function LegalFooter() {
  return (
    <footer className="border-t border-border bg-card px-4 py-6 text-sm text-muted-foreground sm:px-6">
      <div className="mx-auto flex max-w-[1480px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>© Our Lady of Assumption College. All rights reserved.</p>
        <nav
          aria-label="Legal links"
          className="flex flex-wrap gap-x-5 gap-y-2"
        >
          {policyLinks.map(link => (
            <Link
              key={link.href}
              className="font-semibold text-foreground underline-offset-4 hover:underline"
              href={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
