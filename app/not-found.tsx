import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
      <div className="fixed right-5 top-5">
        <ThemeToggle />
      </div>
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-muted-foreground">404</p>
        <h1 className="mt-2 font-display text-4xl">Page not found</h1>
        <p className="mt-4 text-muted-foreground">
          The page you requested is not available in the faculty evaluation
          system.
        </p>
        <Link
          className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground"
          href="/"
        >
          Return to the application
        </Link>
      </div>
    </main>
  );
}
