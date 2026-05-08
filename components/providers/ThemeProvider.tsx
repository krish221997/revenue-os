"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Wraps `next-themes` with the project's defaults.
 *
 * IMPORTANT: `enableColorScheme={false}`. By default, next-themes injects
 * `style="color-scheme: dark"` on the <html> element when dark mode is
 * active. That CSS property propagates to ANY cross-origin iframe in the
 * page — including @withone/auth's widget — making the iframe inherit
 * `prefers-color-scheme: dark` and render its dark variant. Our dashboard
 * already gets a dark visual via the `.dark` class swapping CSS vars; we
 * don't need the browser-level color-scheme hint, and forcing it here
 * was forcing the auth widget into dark mode regardless of what the
 * user's OS preference is. Disabling this leaves the widget free to
 * pick its own theme from the actual system preference, matching how
 * folio-web and the other reference apps behave.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      enableColorScheme={false}
      disableTransitionOnChange={false}
      themes={["dark", "light"]}
    >
      {children}
    </NextThemesProvider>
  );
}
