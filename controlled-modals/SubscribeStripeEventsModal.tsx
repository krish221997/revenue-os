"use client";

import { useEffect, useMemo, useState } from "react";
import { Lightning, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useEventTypes } from "@/hooks/webhooks/useEventTypes";
import { useSubscribeRelay } from "@/hooks/webhooks/useSubscribeRelay";

interface SubscribeStripeEventsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectionKey: string;
}

/**
 * Recommended default subscriptions for Revenue OS.
 *
 * Three deliberately-chosen events. Each one represents a unique
 * business outcome and they don't fire together on the same flow,
 * so the orchestrator never produces duplicate missions:
 *
 *   • invoice.paid                  — money arrived (new sub OR renewal)
 *   • customer.subscription.deleted — churn
 *   • invoice.payment_failed        — billing failure (alert flow)
 *
 * Earlier defaults included payment_intent.succeeded, customer.
 * subscription.created, and customer.subscription.updated — all of
 * which fire alongside invoice.paid on a single Stripe Checkout
 * completion, producing 3-4 mission cards for one logical event.
 * invoice.paid alone covers both new subscriptions and renewals.
 */
const DEFAULT_EVENT_FILTERS = [
  "invoice.paid",
  "customer.subscription.deleted",
  "invoice.payment_failed",
];

const CATEGORY_ORDER = [
  "Payments",
  "Invoices",
  "Subscriptions",
  "Customers",
  "Charges",
  "Other",
];

/**
 * Subscribe modal — visual language mirrors `core-ui`'s
 * `CreateWebhookSubscriptionModal`:
 *   • DialogContent uses `bg-background` (the page color) not a
 *     separate card surface, so it grounds with the dashboard
 *   • Internal dividers are `border-card-subtle` — a calm hairline,
 *     never the loud `border` color
 *   • The event list lives inside its OWN bordered container so the
 *     outer modal walls don't double-up with row borders
 *   • Inputs are standard rounded-md, not pills
 *   • No brand-yellow decorative tints — that energy is reserved for
 *     the primary CTA only
 */
export function SubscribeStripeEventsModal({
  open,
  onOpenChange,
  connectionKey,
}: SubscribeStripeEventsModalProps) {
  const eventTypes = useEventTypes({
    platform: "stripe",
    connectionKey,
    enabled: open,
  });
  const subscribe = useSubscribeRelay();

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(DEFAULT_EVENT_FILTERS),
  );
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) {
      setSelected(new Set(DEFAULT_EVENT_FILTERS));
      setSearch("");
    }
  }, [open]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { eventType: string; description?: string }[]
    >();
    const q = search.trim().toLowerCase();
    for (const e of eventTypes.data ?? []) {
      if (q && !e.eventType.toLowerCase().includes(q)) continue;
      const cat = e.category ?? deriveCategoryFromName(e.eventType);
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push({
        eventType: e.eventType,
        description: e.description,
      });
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      const ai = CATEGORY_ORDER.indexOf(a);
      const bi = CATEGORY_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
  }, [eventTypes.data, search]);

  const totalShown = grouped.reduce((acc, [, list]) => acc + list.length, 0);

  const toggle = (eventType: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(eventType)) next.delete(eventType);
      else next.add(eventType);
      return next;
    });
  };

  const handleSubscribe = () => {
    const filters = Array.from(selected);
    if (filters.length === 0) {
      toast("Pick at least one event to subscribe to");
      return;
    }
    subscribe.mutate(
      { platform: "stripe", connectionKey, eventFilters: filters },
      {
        onSuccess: () => {
          toast.success(`Subscribed to ${filters.length} Stripe events`);
          onOpenChange(false);
        },
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Subscribe failed"),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={{
          width: 600,
          height: 640,
          maxWidth: "calc(100vw - 32px)",
          maxHeight: "calc(100vh - 64px)",
        }}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          // bg-background — same as page, mirrors core-ui's modal surface.
          // Borders alone define the modal frame, no separate card lift.
          "border-border bg-background p-0 gap-0",
          "flex flex-col overflow-hidden rounded-xl",
          "max-w-none sm:max-w-none",
        )}
      >
        {/* HEADER — shadcn renders a single absolute close button at top-4
            right-4 automatically. We use just enough top-right padding to
            keep the title from colliding with it. */}
        <div className="flex items-start gap-3 border-b border-card-subtle px-6 py-4 pr-12">
          <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg border border-border bg-card">
            <Lightning size={16} weight="fill" className="text-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Subscribe to Stripe events
            </DialogTitle>
            <p className="mt-1 text-[13px] leading-relaxed text-text-muted">
              Pick which Stripe events fire missions in Revenue OS. Each
              delivery is signature-verified before it reaches your
              webhook handler.
            </p>
          </div>
        </div>

        {/* BODY */}
        <div className="flex flex-col gap-4 overflow-hidden px-6 py-4">
          {/* Filter row */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={13}
                weight="bold"
                className="pointer-events-none absolute left-2.5 top-1/2 z-10 -translate-y-1/2 text-text-muted"
              />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter events…"
                style={{ paddingLeft: 30, paddingRight: 12 }}
                className={cn(
                  "h-9 border-border bg-card text-[13px]",
                  "placeholder:text-text-muted",
                  "focus-visible:border-border-strong focus-visible:ring-0 focus-visible:ring-offset-0",
                )}
              />
            </div>
            <span className="text-[11px] text-text-muted">
              <span className="font-medium text-foreground">
                {selected.size}
              </span>{" "}
              selected
            </span>
          </div>

          {/* Event list — wrapped in its own bordered container.
              This is the core-ui pattern: don't let rows touch the
              modal's outer walls; give them a calmer inner frame. */}
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col overflow-hidden",
              "rounded-lg border border-border bg-card",
            )}
          >
            <div className="flex-1 overflow-y-auto">
              <div className="flex flex-col gap-3 p-3">
                {eventTypes.isLoading && (
                  <p className="px-2 py-1 text-[13px] text-text-muted">
                    Loading event catalog…
                  </p>
                )}
                {eventTypes.isError && (
                  <p className="px-2 py-1 text-[13px] text-destructive">
                    Couldn&apos;t fetch event types from One.
                  </p>
                )}
                {!eventTypes.isLoading &&
                  !eventTypes.isError &&
                  totalShown === 0 && (
                    <p className="px-2 py-1 text-[13px] text-text-muted">
                      No events match{search ? ` "${search}"` : ""}.
                    </p>
                  )}

                {grouped.map(([category, events]) => (
                  <div key={category} className="flex flex-col">
                    <div className="flex items-center justify-between px-2 pb-1.5">
                      <h3 className="text-[10px] font-medium uppercase tracking-[0.10em] text-text-muted">
                        {category}
                      </h3>
                      <span className="font-mono text-[10px] text-text-muted">
                        {events.length}
                      </span>
                    </div>
                    <ul className="flex flex-col">
                      {events.map((e) => {
                        const isSelected = selected.has(e.eventType);
                        return (
                          <li key={e.eventType}>
                            <label
                              className={cn(
                                "flex cursor-pointer items-center gap-2.5",
                                "rounded-md px-2 py-1.5",
                                "transition-colors duration-instant",
                                "hover:bg-card-hover",
                              )}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggle(e.eventType)}
                                className={cn(
                                  "h-4 w-4 rounded-[4px]",
                                  // Unchecked: dark hole punched into the
                                  // card-colored list. The bg sits darker
                                  // than the parent so the cell reads even
                                  // without a check inside.
                                  "border border-border-strong bg-background",
                                  // Checked fill matches the primary CTA
                                  // (Subscribe button) — consistent
                                  // "actioned" treatment.
                                  "data-[state=checked]:bg-foreground",
                                  "data-[state=checked]:border-foreground",
                                  "data-[state=checked]:text-background",
                                )}
                              />
                              <code
                                className={cn(
                                  "flex-1 truncate font-mono text-[12px]",
                                  isSelected
                                    ? "text-foreground"
                                    : "text-text-secondary",
                                )}
                              >
                                {e.eventType}
                              </code>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-between border-t border-card-subtle bg-background px-6 py-3">
          <span className="text-[11px] text-text-muted">
            {selected.size} of {eventTypes.data?.length ?? "—"} events selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={subscribe.isPending}
              className="h-8 px-3 text-[12px] [&_svg]:hidden"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubscribe}
              disabled={subscribe.isPending || selected.size === 0}
              className={cn(
                "h-8 px-4 text-[12px] font-medium",
                "bg-foreground text-background hover:bg-foreground/90",
                "[&_svg]:hidden",
              )}
            >
              {subscribe.isPending
                ? "Subscribing…"
                : `Subscribe (${selected.size})`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function deriveCategoryFromName(name: string): string {
  const root = name.split(".")[0]?.toLowerCase() ?? "";
  if (root.startsWith("payment")) return "Payments";
  if (root.startsWith("invoice")) return "Invoices";
  if (
    root.startsWith("subscription") ||
    root.startsWith("customer.subscription")
  )
    return "Subscriptions";
  if (root.startsWith("customer")) return "Customers";
  if (root.startsWith("charge") || root.startsWith("refund")) return "Charges";
  return "Other";
}
