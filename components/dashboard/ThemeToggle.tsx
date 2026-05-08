"use client";

import { Moon, Sun } from "@phosphor-icons/react/dist/ssr";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Single-button theme toggle. The wrapper renders the SAME structure on
 * SSR and client first-render to keep React hydration happy; the icon
 * swaps client-side once `mounted` flips, with a CSS opacity transition
 * to soften the entrance.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = (mounted ? theme : "dark") === "dark";

  return (
    <button
      type="button"
      aria-label="Toggle theme"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      suppressHydrationWarning
      className={cn(
        "grid h-7 w-7 place-items-center rounded-full",
        "border border-border bg-card text-text-secondary",
        "transition-colors duration-quick",
        "hover:text-foreground hover:border-border-active",
      )}
    >
      <span
        suppressHydrationWarning
        className={cn(
          "transition-opacity duration-quick",
          mounted ? "opacity-100" : "opacity-0",
        )}
      >
        {isDark ? (
          <Moon size={13} weight="duotone" />
        ) : (
          <Sun size={13} weight="duotone" />
        )}
      </span>
    </button>
  );
}
