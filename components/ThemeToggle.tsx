"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

export function ThemeToggle({
  inverse = false,
  className,
}: {
  inverse?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();

  if (!toggleTheme) return null;

  const nextTheme = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      data-theme-toggle
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
        inverse
          ? "border-brand-foreground/25 text-brand-foreground hover:bg-brand-foreground/10 lg:border-border lg:bg-card lg:text-foreground lg:hover:bg-muted"
          : "border-border bg-card text-foreground hover:bg-muted",
        className
      )}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
