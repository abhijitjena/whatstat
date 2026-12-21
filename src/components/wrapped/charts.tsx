"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

const EASE = [0.2, 0.8, 0.2, 1] as const;

export function BarChart({
  data,
  labels,
  highlight,
  height = 170,
  ariaLabel,
}: {
  data: number[];
  labels: string[];
  highlight?: number | null;
  height?: number;
  ariaLabel: string;
}) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...data);
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-1 border-b border-rule-strong" style={{ height }}>
        {data.map((value, i) => {
          const pct = (value / max) * 100;
          const isHighlight = highlight === i;
          return (
            <div key={i} className="flex h-full flex-1 items-end" title={`${labels[i] ?? i}: ${value}`}>
              <motion.div
                className="w-full origin-bottom rounded-t-[3px]"
                style={{
                  height: `${Math.max(value > 0 ? 4 : 0, pct)}%`,
                  ...(isHighlight
                    ? {
                        background: "var(--grad-acid)",
                        boxShadow: "0 0 18px oklch(88% 0.2 115 / 0.35)",
                      }
                    : { background: "var(--grad-bar-v)" }),
                }}
                initial={reduce ? false : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, delay: Math.min(i * 0.02, 0.24), ease: EASE }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1 text-[0.6875rem] font-semibold text-muted">
        {labels.map((label, i) => (
          <span key={i} className="flex-1 text-center">
            {data.length > 12 && i % 3 !== 0 ? "" : label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBars({
  items,
  ramp = "solar",
}: {
  items: { label: string; value: number; display?: string; highlight?: boolean }[];
  /** Fill ramp for non-highlighted bars: warm Solar Flare (default) or Acid Arc lime → amber. */
  ramp?: "solar" | "acid";
}) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-4">
      {items.map((item, i) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-bold">{item.label}</span>
            <span className="tabular shrink-0 font-semibold">
              {item.display ?? item.value.toLocaleString()}
            </span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full rounded-full"
              style={
                item.highlight
                  ? { background: "var(--grad-acid)" }
                  : { background: ramp === "acid" ? "var(--grad-bar-h-acid)" : "var(--grad-bar-h)" }
              }
              initial={reduce ? false : { width: 0 }}
              whileInView={{ width: `${Math.max(3, (item.value / max) * 100)}%` }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.65, delay: Math.min(i * 0.045, 0.3), ease: EASE }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatTile({
  label,
  value,
  hint,
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="sheet grain grain-plate p-4"
      initial={reduce ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.5, delay: Math.min(delay, 0.3), ease: EASE }}
    >
      <p className="label">{label}</p>
      <p className="font-display tabular mt-1.5 text-3xl leading-none">{value}</p>
      {hint ? <p className="mt-1.5 text-xs font-semibold text-muted">{hint}</p> : null}
    </motion.div>
  );
}

export function ShareBar({
  aShare,
  aLabel,
  bLabel,
}: {
  aShare: number;
  aLabel: string;
  bLabel: string;
}) {
  const reduce = useReducedMotion();
  const share = Math.max(0, Math.min(1, aShare));
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-ink/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: "var(--grad-acid)" }}
          initial={reduce ? false : { width: 0 }}
          whileInView={{ width: `${share * 100}%` }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: EASE }}
        />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs font-semibold text-ink-2">
        <span>{aLabel}</span>
        <span>{bLabel}</span>
      </div>
    </div>
  );
}
