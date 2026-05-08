import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./controlled-components/**/*.{ts,tsx}",
    "./controlled-modals/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./types/**/*.{ts,tsx}",
  ],
  theme: {
    container: { center: true, padding: "1.5rem" },
    extend: {
      colors: {
        // ── Surfaces (warm charcoal/ivory) ────────────────────────
        background: {
          DEFAULT: "hsl(var(--background) / <alpha-value>)",
          secondary: "hsl(var(--background-secondary) / <alpha-value>)",
          tertiary: "hsl(var(--background-tertiary) / <alpha-value>)",
        },
        foreground: "hsl(var(--foreground) / <alpha-value>)",

        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          elevated: "hsl(var(--card-elevated) / <alpha-value>)",
          hover: "hsl(var(--card-hover) / <alpha-value>)",
          subtle: "hsl(var(--card-subtle) / <alpha-value>)",
        },

        // ── Text hierarchy ────────────────────────────────────────
        text: {
          primary: "hsl(var(--text-primary) / <alpha-value>)",
          secondary: "hsl(var(--text-secondary) / <alpha-value>)",
          muted: "hsl(var(--text-muted) / <alpha-value>)",
          subtle: "hsl(var(--text-subtle) / <alpha-value>)",
        },

        // ── Borders ───────────────────────────────────────────────
        border: {
          DEFAULT: "hsl(var(--border) / <alpha-value>)",
          secondary: "hsl(var(--border-secondary) / <alpha-value>)",
          strong: "hsl(var(--border-strong) / <alpha-value>)",
          active: "hsl(var(--border-active) / <alpha-value>)",
        },

        // ── Inputs / focus ────────────────────────────────────────
        input: {
          DEFAULT: "hsl(var(--input) / <alpha-value>)",
          hover: "hsl(var(--input-hover) / <alpha-value>)",
        },
        ring: "hsl(var(--ring) / <alpha-value>)",

        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },

        // ── Status (semantic intent) ──────────────────────────────
        success: {
          DEFAULT: "hsl(var(--success) / <alpha-value>)",
          muted: "hsl(var(--success-muted) / <alpha-value>)",
          foreground: "hsl(var(--success-foreground) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "hsl(var(--warning) / <alpha-value>)",
          muted: "hsl(var(--warning-muted) / <alpha-value>)",
          foreground: "hsl(var(--warning-foreground) / <alpha-value>)",
        },
        info: {
          DEFAULT: "hsl(var(--info) / <alpha-value>)",
          muted: "hsl(var(--info-muted) / <alpha-value>)",
          foreground: "hsl(var(--info-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          muted: "hsl(var(--destructive-muted) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },

        // ── Brand (use sparingly) ─────────────────────────────────
        brand: {
          yellow: "hsl(var(--brand-yellow) / <alpha-value>)",
          "yellow-light": "hsl(var(--brand-yellow-light) / <alpha-value>)",
          focus: "hsl(var(--brand-focus) / <alpha-value>)",
          alert: "hsl(var(--brand-alert) / <alpha-value>)",
        },
      },

      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        full: "var(--radius-full)",
      },

      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },

      fontSize: {
        micro: ["10px", { lineHeight: "1.2", letterSpacing: "0" }],
        label: ["11px", { lineHeight: "1.3", letterSpacing: "0.06em" }],
        body: ["13px", { lineHeight: "1.5", letterSpacing: "-0.005em" }],
        subhead: ["14px", { lineHeight: "1.4", letterSpacing: "-0.005em" }],
        title: ["16px", { lineHeight: "1.3", letterSpacing: "-0.01em" }],
        readout: [
          "32px",
          { lineHeight: "1", letterSpacing: "-0.02em", fontWeight: "300" },
        ],
        hero: [
          "56px",
          { lineHeight: "1", letterSpacing: "-0.02em", fontWeight: "300" },
        ],
      },

      boxShadow: {
        card: "inset 0 1px 0 hsl(var(--highlight-inner) / 0.04), 0 8px 24px -16px hsl(0 0% 0% / 0.5)",
        elevated:
          "inset 0 1px 0 hsl(var(--highlight-inner) / 0.06), 0 12px 32px -16px hsl(0 0% 0% / 0.6)",
        glow: "0 0 0 1px hsl(var(--brand-yellow) / 0.18), 0 0 32px -8px hsl(var(--brand-yellow) / 0.3)",
        "focus-ring":
          "0 0 0 1px hsl(var(--ring) / 0.4), 0 0 0 3px hsl(var(--ring) / 0.15)",
      },

      backdropBlur: {
        glass: "20px",
        "glass-strong": "40px",
      },

      transitionTimingFunction: {
        smooth: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      transitionDuration: {
        instant: "120ms",
        quick: "200ms",
        smooth: "320ms",
      },

      keyframes: {
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.85" },
          "50%": { transform: "scale(1.25)", opacity: "1" },
        },
        pulse: {
          "0%, 100%": { opacity: "0.5" },
          "50%": { opacity: "1" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        breathe: "breathe 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        pulse: "pulse 2.4s ease-in-out infinite",
        "fade-up": "fade-up 320ms cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [animate],
};

export default config;
