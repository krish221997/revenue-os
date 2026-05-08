"use client";

import { CaretUp } from "@phosphor-icons/react/dist/ssr";
import { formatUsdAmount } from "@/lib/format";
import { Sparkline } from "./Sparkline";
import type { VitalSigns as VitalSignsData } from "@/types/vitals";

interface VitalSignsProps {
  data: VitalSignsData | undefined;
  loading: boolean;
}

/**
 * Left-rail readouts: MRR + sparkline + today's payments + pipeline.
 * Pure presentational component — receives data from a controlled wrapper.
 */
export function VitalSigns({ data, loading }: VitalSignsProps) {
  if (loading || !data) return <VitalsSkeleton />;

  const wowPct = (data.mrrWowDelta * 100).toFixed(1);

  return (
    <aside className="col-left flex flex-col gap-8 overflow-y-auto px-6 py-8">
      <Section>
        <Header>
          <Label>MRR</Label>
          <SubLabel>30D</SubLabel>
        </Header>
        <Readout>
          <span className="text-text-muted">$</span>
          {formatUsdAmount(data.mrrCents)}
        </Readout>
        <div className="inline-flex items-center gap-1.5 text-label uppercase text-success">
          <CaretUp size={9} weight="fill" />
          {wowPct}% wow
        </div>
        <Sparkline values={data.mrrSparkline} />
      </Section>

      <Divider />

      <Section>
        <Header>
          <Label>Today</Label>
          <SubLabel>
            {new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </SubLabel>
        </Header>
        <div className="mt-2 flex items-end justify-between">
          <Cell>
            <Readout size="md">{data.todayPaymentsCount}</Readout>
            <Caption>payments</Caption>
          </Cell>
          <Cell align="right">
            <Readout size="md">
              <span className="text-text-muted">$</span>
              {formatUsdAmount(data.todayCollectedCents)}
            </Readout>
            <Caption>collected</Caption>
          </Cell>
        </div>
      </Section>

      <Divider />

      <Section>
        <Label className="mb-2.5">Pipeline</Label>
        <Pipeline
          leads={data.pipeline.leads}
          trial={data.pipeline.trial}
          customers={data.pipeline.customers}
          paidToday={data.pipeline.paidToday}
        />
      </Section>
    </aside>
  );
}

// ── tiny semantic primitives kept local to this component ───────────────────

function Section({ children }: { children: React.ReactNode }) {
  return <section className="flex flex-col gap-2.5">{children}</section>;
}

function Header({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">{children}</div>
  );
}

function Label({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`text-label uppercase text-text-muted ${className ?? ""}`}
    >
      {children}
    </span>
  );
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-micro text-text-muted">{children}</span>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return <span className="text-label uppercase text-text-muted">{children}</span>;
}

function Cell({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 ${align === "right" ? "items-end" : ""}`}
    >
      {children}
    </div>
  );
}

function Readout({
  children,
  size = "lg",
}: {
  children: React.ReactNode;
  size?: "lg" | "md";
}) {
  return (
    <div
      className={
        size === "lg"
          ? "font-mono text-hero leading-none"
          : "font-mono text-readout"
      }
    >
      {children}
    </div>
  );
}

function Divider() {
  return <div className="h-px bg-border" aria-hidden />;
}

/**
 * Pipeline tile — each stage shows label + tiny inline progress bar
 * showing relative volume + count. Bars are normalized to the largest
 * non-zero stage so even small pipelines read clearly.
 */
function Pipeline({
  leads,
  trial,
  customers,
  paidToday,
}: {
  leads: number;
  trial: number;
  customers: number;
  paidToday: number;
}) {
  const max = Math.max(leads, trial, customers, paidToday, 1);
  // Every row is real:
  //   Lead, Trial, Customers   ← live from HubSpot lifecyclestage
  //   Paid                      ← live from local missions table (today only)
  // No hardcoded numbers — see lib/vitals-pull.ts.
  const rows: Array<{
    label: string;
    value: number;
    suffix?: string;
    tone: "neutral" | "info" | "success";
  }> = [
    { label: "Lead", value: leads, tone: "neutral" },
    { label: "Trial", value: trial, tone: "info" },
    { label: "Customers", value: customers, tone: "success" },
    {
      label: "Paid",
      value: paidToday,
      suffix: "today",
      tone: "success",
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => {
        const pct = (r.value / max) * 100;
        const barColor =
          r.tone === "success"
            ? "bg-success"
            : r.tone === "info"
              ? "bg-brand-focus"
              : "bg-text-secondary/60";
        const valueColor =
          r.tone === "success" ? "text-success" : "text-text-muted";

        return (
          <div key={r.label} className="flex items-center gap-3">
            <span className="w-[72px] flex-shrink-0 text-body text-text-secondary">
              {r.label}
            </span>
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-card-elevated">
              <div
                className={`h-full rounded-full ${barColor} transition-[width] duration-700 ease-out`}
                style={{ width: `${Math.max(2, pct)}%` }}
              />
            </div>
            <span className={`font-mono text-body tabular-nums ${valueColor}`}>
              {r.tone === "success" && r.value > 0 ? "+" : ""}
              {r.value}
              {r.suffix && (
                <span className="ml-1 text-[10px] text-text-subtle">
                  {r.suffix}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function VitalsSkeleton() {
  return (
    <aside className="col-left flex flex-col gap-8 px-6 py-8">
      <div className="h-16 w-32 animate-pulse rounded-md bg-card" />
      <div className="h-9 animate-pulse rounded-md bg-card" />
      <div className="h-24 animate-pulse rounded-md bg-card" />
    </aside>
  );
}
