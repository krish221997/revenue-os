"use client";

import { useEffect, useState } from "react";
import { CreditCard } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

interface TopBarProps {
  /** True while orchestrator has any in-flight step — drives workbar. */
  working: boolean;
  /** Open Stripe Checkout in the same tab. */
  onSubscribe?: () => void;
}

/**
 * Top bar — minimal command-surface chrome.
 *
 * Layered build:
 *   1. Background: real glass (saturate + blur) so the page atmosphere
 *      bleeds through.
 *   2. Inset top-edge highlight gives the bar a refractive lit-from-within
 *      feel without resorting to drop shadows.
 *   3. Single 1px hairline at the bottom is the ONLY chrome divider —
 *      column dividers below align flush against it.
 *   4. Workbar runs along that same hairline when the agent is busy.
 *
 * Only three things render: brand mark + product name on the left, clock
 * + theme toggle on the right. No user identity, no agent chip, no live
 * pill. The dashboard is unauthenticated by design — surfacing fake user
 * chrome would be a lie.
 */
export function TopBar({ working, onSubscribe }: TopBarProps) {
  const [clock, setClock] = useState<string>("");

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const t = d.toLocaleTimeString("en-US", { hour12: false }).slice(0, 5);
      const date = d
        .toLocaleDateString("en-US", { month: "short", day: "numeric" })
        .toLowerCase();
      setClock(`${t} · ${date}`);
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header
      className="
        relative z-10 flex h-14 items-center gap-4 px-5
        backdrop-blur-glass-strong
        bg-background-secondary/85
        border-b border-border
        shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.04),0_1px_0_hsl(0_0%_0%/0.03)]
      "
    >
      <Workbar active={working} />

      <div className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-dark.svg"
          alt="One"
          className="hidden h-5 w-auto dark:block"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-light.svg"
          alt="One"
          className="block h-5 w-auto dark:hidden"
        />
        <span className="text-body font-medium tracking-[-0.01em] text-foreground">
          Revenue OS
        </span>
      </div>

      <div className="flex-1" />

      {onSubscribe && (
        <>
          <button
            type="button"
            onClick={onSubscribe}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5",
              "border border-brand-yellow/40 bg-brand-yellow/[0.08] text-brand-yellow",
              "text-[12px] font-medium tracking-tight",
              "transition-all duration-quick",
              "hover:border-brand-yellow/70 hover:bg-brand-yellow/[0.16]",
              "hover:shadow-[0_0_18px_-4px_hsl(var(--brand-yellow)/0.5)]",
              "[&_svg]:hidden",
            )}
          >
            <CreditCard size={12} weight="fill" />
            Subscribe to Pro
          </button>
          <Separator />
        </>
      )}

      <span className="font-mono text-micro text-text-muted">{clock}</span>

      <Separator />

      <ThemeToggle />
    </header>
  );
}

function Separator() {
  return <span className="h-3.5 w-px bg-border" aria-hidden />;
}

function Workbar({ active }: { active: boolean }) {
  return (
    <div
      data-active={active ? "true" : "false"}
      className="absolute inset-x-0 -bottom-px z-[80] h-px overflow-hidden opacity-0 transition-opacity data-[active=true]:opacity-100"
      aria-hidden
    >
      <div
        className="h-full origin-left bg-[linear-gradient(90deg,transparent,hsl(var(--brand-yellow))_30%,hsl(var(--brand-focus))_70%,transparent)]"
        style={{
          animation: active
            ? "work 1.6s cubic-bezier(0.4,0,0.2,1) infinite"
            : "none",
        }}
      />
      <style jsx>{`
        @keyframes work {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
}
