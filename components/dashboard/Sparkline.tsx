"use client";

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface SparklineProps {
  /** Daily revenue values for the last 30 days, oldest → newest. */
  values: number[];
  height?: number;
}

const CHART_CONFIG: ChartConfig = {
  revenue: {
    label: "Revenue",
    color: "hsl(var(--success))",
  },
};

/**
 * MRR / 30-day revenue chart. Stripe charges grouped by day, summed in
 * dollars. Built on shadcn's <ChartContainer> (Recharts under the hood)
 * so we get hover tooltips + a proper viewport without rebuilding the
 * primitives.
 *
 * Visual choices:
 *   • Area fill with a soft success-tinted gradient
 *   • Stroke at full success color, monotone curve so 30 daily points
 *     read as a single trend instead of a sawtooth
 *   • No axes — left rail is too tight; the readout above carries the
 *     numeric story, the chart carries shape
 *   • Tooltip shows the day index + dollars on hover
 */
export function Sparkline({ values, height = 56 }: SparklineProps) {
  if (values.length < 2) return null;

  const data = values.map((v, i) => ({
    day: i,
    label: dayLabel(values.length - 1 - i),
    revenue: v,
  }));

  return (
    <ChartContainer config={CHART_CONFIG} style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="sparkline-fill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="hsl(var(--success))"
                stopOpacity={0.4}
              />
              <stop
                offset="100%"
                stopColor="hsl(var(--success))"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <XAxis dataKey="day" hide />
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <ChartTooltip
            cursor={{
              stroke: "hsl(var(--success))",
              strokeOpacity: 0.4,
              strokeDasharray: "2 4",
            }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelKey="label"
                formatter={(value) => formatUsd(Number(value))}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="hsl(var(--success))"
            strokeWidth={1.5}
            fill="url(#sparkline-fill)"
            isAnimationActive
            animationDuration={900}
            activeDot={{
              r: 3,
              fill: "hsl(var(--success))",
              stroke: "hsl(var(--background))",
              strokeWidth: 1.5,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

/** Tooltip label — humanise day-offset back into "today / 1d ago / …". */
function dayLabel(daysAgo: number): string {
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  return `${daysAgo}d ago`;
}

function formatUsd(n: number): string {
  if (n === 0) return "$0";
  if (n < 1_000) return `$${Math.round(n)}`;
  if (n < 1_000_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${(n / 1_000_000).toFixed(2)}m`;
}
