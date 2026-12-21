"use client";

import { useMemo, useState } from "react";
import type { SavedReport } from "@/core/storage";
import {
  compareTwo,
  compareYears,
  groupByChat,
  libraryOverview,
  type CompareRow,
  type RowFormat,
} from "@/core/compare";
import { formatDuration, formatHourShort, formatNumber, formatPercent } from "@/core/format";
import { BarChart, HorizontalBars } from "./charts";

function formatValue(value: number | null, format: RowFormat): string {
  if (value === null) return "Not enough data";
  if (format === "ms") return formatDuration(value);
  if (format === "days") return `${formatNumber(value)} days`;
  if (format === "words") return formatNumber(Math.round(value * 10) / 10);
  return formatNumber(value);
}

function betterSide(row: CompareRow): "a" | "b" | "tie" {
  if (row.a === null || row.b === null) return "tie";
  if (row.a === row.b || row.prefer === "neutral") return "tie";
  const aWins = row.prefer === "higher" ? row.a > row.b : row.a < row.b;
  return aWins ? "a" : "b";
}

export function CompareView({
  records,
  onOpenReport,
}: {
  records: SavedReport[];
  onOpenReport: (id: string) => void;
}) {
  const [aId, setAId] = useState(records[0]?.id ?? "");
  const [bId, setBId] = useState(records[1]?.id ?? records[0]?.id ?? "");
  const overview = useMemo(() => libraryOverview(records.map((r) => r.report)), [records]);
  const byChat = useMemo(() => groupByChat(records.map((r) => r.report)), [records]);

  if (records.length < 2 || !overview) {
    return (
      <div className="wrap py-16 text-center sm:py-20">
        <h1 className="mx-auto">Compare needs two summaries</h1>
        <p className="mx-auto mt-4 max-w-xl text-base font-semibold text-ink-2">
          Upload another chat export, or wrap the same chat for a second year, and your comparisons
          appear here. Everything stays on this device.
        </p>
      </div>
    );
  }

  const a = records.find((r) => r.id === aId) ?? records[0];
  const b = records.find((r) => r.id === bId) ?? records[1];
  const two = compareTwo(a.report, b.report);

  const yoyPairs: { prev: SavedReport; next: SavedReport }[] = [];
  for (const reports of byChat.values()) {
    const numeric = reports.filter((r) => typeof r.year === "number");
    for (let i = 1; i < numeric.length; i++) {
      const prevReport = numeric[i - 1];
      const nextReport = numeric[i];
      const prevSaved = records.find(
        (r) => r.report.chatKey === prevReport.chatKey && r.report.year === prevReport.year,
      );
      const nextSaved = records.find(
        (r) => r.report.chatKey === nextReport.chatKey && r.report.year === nextReport.year,
      );
      if (prevSaved && nextSaved) yoyPairs.push({ prev: prevSaved, next: nextSaved });
    }
  }

  return (
    <div className="wrap py-10 sm:py-14">
      <header>
        <h1>Your library, side by side</h1>
        <p className="mt-3 max-w-2xl text-base font-semibold text-ink-2">
          {overview.reportCount} saved summaries across {overview.chatCount}{" "}
          {overview.chatCount === 1 ? "chat" : "chats"}. All computed from summaries stored on this
          device.
        </p>
      </header>

      <section aria-labelledby="overview-heading" className="mt-10">
        <h2 id="overview-heading">Across your library</h2>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
          {[
            ["Messages", formatNumber(overview.totalMessages)],
            ["Saved summaries", formatNumber(overview.reportCount)],
            ["Emojis", formatNumber(overview.totalEmojis)],
            ["Media and stickers", formatNumber(overview.totalMedia)],
          ].map(([label, value]) => (
            <div key={label} className="border-t border-rule-strong pt-3">
              <dt className="label">{label}</dt>
              <dd className="font-display tabular mt-1 text-3xl leading-none">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h3>Most active chats</h3>
            <div className="mt-4">
              <HorizontalBars
                ramp="acid"
                items={overview.mostActive.map((m) => ({
                  label: m.label,
                  value: m.messages,
                  display: `${formatNumber(m.messages)} messages, ${formatPercent(m.share, 1)}`,
                }))}
              />
            </div>
          </div>
          <div>
            <h3>Combined texting clock</h3>
            <div className="mt-4">
              <BarChart
                data={overview.byHour}
                labels={overview.byHour.map((_, h) => formatHourShort(h))}
                ariaLabel="Combined message distribution by hour"
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="two-heading" className="mt-16">
        <h2 id="two-heading">Chat vs chat</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="compare-a" className="label">
              First summary
            </label>
            <select
              id="compare-a"
              name="compare-a"
              value={a.id}
              onChange={(e) => setAId(e.target.value)}
              className="field-ui mt-1.5"
            >
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.report.title}, {r.report.year === "all" ? "All time" : r.report.year}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="compare-b" className="label">
              Second summary
            </label>
            <select
              id="compare-b"
              name="compare-b"
              value={b.id}
              onChange={(e) => setBId(e.target.value)}
              className="field-ui mt-1.5"
            >
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.report.title}, {r.report.year === "all" ? "All time" : r.report.year}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong">
                <th scope="col" className="py-3 pr-4 font-bold">
                  Metric
                </th>
                <th scope="col" className="py-3 pr-4 font-bold">
                  {a.report.title}, {a.report.year === "all" ? "All time" : a.report.year}
                </th>
                <th scope="col" className="py-3 font-bold">
                  {b.report.title}, {b.report.year === "all" ? "All time" : b.report.year}
                </th>
              </tr>
            </thead>
            <tbody>
              {two.rows.map((row) => {
                const win = betterSide(row);
                return (
                  <tr key={row.id} className="border-b border-rule">
                    <th scope="row" className="py-3 pr-4 font-semibold text-ink-2">
                      {row.label}
                    </th>
                    <td className="tabular py-3 pr-4 font-bold">
                      {win === "a" ? (
                        <span className="pill-acid">
                          {formatValue(row.a, row.format)}
                          <span className="sr-only"> (better)</span>
                        </span>
                      ) : (
                        formatValue(row.a, row.format)
                      )}
                    </td>
                    <td className="tabular py-3 font-bold">
                      {win === "b" ? (
                        <span className="pill-acid">
                          {formatValue(row.b, row.format)}
                          <span className="sr-only"> (better)</span>
                        </span>
                      ) : (
                        formatValue(row.b, row.format)
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink-2">
            {two.winner === "tie"
              ? "Dead heat on total messages."
              : `${two.winner === "a" ? a.report.title : b.report.title} sent more messages.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onOpenReport(a.id)} className="btn btn-ghost btn-sm">
              Open first report
            </button>
            <button type="button" onClick={() => onOpenReport(b.id)} className="btn btn-ghost btn-sm">
              Open second report
            </button>
          </div>
        </div>
      </section>

      {yoyPairs.length > 0 ? (
        <section aria-labelledby="yoy-heading" className="mt-16">
          <h2 id="yoy-heading">Year over year</h2>
          <div className="mt-6 space-y-10">
            {yoyPairs.map(({ prev, next }) => {
              const yoy = compareYears(prev.report, next.report);
              return (
                <div key={`${prev.id}->${next.id}`}>
                  <h3>
                    {yoy.title}: {yoy.from} to {yoy.to}
                  </h3>
                  <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
                    {yoy.rows.map((row) => {
                      const isUp = row.deltaAbs !== null && row.deltaAbs > 0;
                      const isDown = row.deltaAbs !== null && row.deltaAbs < 0;
                      const good =
                        row.prefer === "lower" ? isDown : row.prefer === "higher" ? isUp : false;
                      return (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3 text-sm"
                        >
                          <dt className="font-semibold text-muted">{row.label}</dt>
                          <dd className="tabular flex items-center gap-2 font-bold">
                            {formatValue(row.from, row.format)} to {formatValue(row.to, row.format)}
                            {row.deltaPct !== null ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                  row.prefer === "neutral"
                                    ? "bg-ink/10 text-ink"
                                    : good
                                      ? "bg-acid text-deep"
                                      : "bg-magenta text-deep"
                                }`}
                              >
                                {row.deltaPct > 0 ? "+" : ""}
                                {formatPercent(row.deltaPct, 0)}
                              </span>
                            ) : null}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
