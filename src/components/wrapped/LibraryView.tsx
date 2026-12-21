"use client";

import type { SavedReport } from "@/core/storage";
import { groupByChat } from "@/core/compare";
import { formatNumber, formatTimestamp } from "@/core/format";
import { ConfirmButton } from "./ConfirmButton";
import { Reveal } from "@/components/motion/Reveal";
import { STORED_FIELDS } from "@/lib/privacyCopy";

export function LibraryView({
  records,
  onViewStory,
  onOpenReport,
  onDelete,
  onResetAll,
  onAddChats,
  onCompare,
}: {
  records: SavedReport[];
  onViewStory: (id: string) => void;
  onOpenReport: (id: string) => void;
  onDelete: (id: string) => void;
  onResetAll: () => void;
  onAddChats: () => void;
  onCompare: () => void;
}) {
  const groups = groupByChat(records.map((r) => r.report));

  return (
    <div className="wrap py-10 sm:py-14">
      <Reveal className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1>Saved on this device</h1>
          <p className="mt-3 max-w-xl text-base font-semibold text-ink-2">
            Summaries only: {STORED_FIELDS}. Raw messages were discarded and never uploaded. Delete
            one entry or reset everything any time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={onAddChats} className="btn btn-primary btn-sm">
            Add chats
          </button>
          {records.length >= 2 ? (
            <button type="button" onClick={onCompare} className="btn btn-ghost btn-sm">
              Compare
            </button>
          ) : null}
          {records.length > 0 ? (
            <ConfirmButton
              label="Reset all data"
              confirmLabel="Yes, clear everything"
              onConfirm={onResetAll}
              className="btn btn-ghost btn-sm"
            />
          ) : null}
        </div>
      </Reveal>

      {records.length === 0 ? (
        <Reveal className="sheet-dashed grain mt-10 p-8 text-center sm:p-12">
          <h2 className="!text-[1.75rem]">Nothing saved yet</h2>
          <p className="mx-auto mt-3 max-w-md text-sm font-semibold text-muted">
            Drop an exported chat to make your first Wrapped. Summaries will appear here
            automatically, on this device only.
          </p>
          <button type="button" onClick={onAddChats} className="btn btn-primary mt-6">
            Make my first Wrapped
          </button>
        </Reveal>
      ) : (
        <div className="mt-10 space-y-12">
          {[...groups.entries()].map(([chatKey, reports]) => {
            const savedForChat = reports
              .map((r) =>
                records.find((rec) => rec.report.chatKey === chatKey && rec.report.year === r.year),
              )
              .filter((r): r is SavedReport => Boolean(r));
            if (savedForChat.length === 0) return null;
            const first = savedForChat[0].report;
            return (
              <Reveal key={chatKey}>
              <section>
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule-strong pb-3">
                  <h2 className="!text-[1.9rem] break-words">{first.title}</h2>
                  <p className="text-sm font-semibold text-muted">
                    {first.participants.length}{" "}
                    {first.participants.length === 1 ? "participant" : "participants"}.{" "}
                    {first.platform === "ios" ? "iPhone export." : "Android or Web export."}
                  </p>
                </div>
                <ul>
                  {savedForChat.map((rec) => (
                    <li
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-4 border-b border-rule py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-bold">
                          {rec.report.year === "all" ? "All time" : rec.report.year}
                          <span className="ml-3 text-xs font-semibold text-muted">
                            saved {formatTimestamp(rec.savedAt, { dateStyle: "medium" })}
                          </span>
                        </p>
                        <p className="tabular mt-1 text-sm font-semibold text-ink-2">
                          {formatNumber(rec.report.totals.messages)} messages.{" "}
                          {formatNumber(rec.report.totals.activeDays)} active days.{" "}
                          {rec.report.participants.length}{" "}
                          {rec.report.participants.length === 1 ? "person" : "people"}.
                          {rec.report.spectator
                            ? " You were a spectator."
                            : rec.report.me
                              ? ` You are ${rec.report.me}.`
                              : ""}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-muted">
                          {rec.report.archetype.title}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewStory(rec.id)}
                          className="btn btn-primary btn-sm"
                        >
                          Story
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReport(rec.id)}
                          className="btn btn-ghost btn-sm"
                        >
                          Report
                        </button>
                        <ConfirmButton
                          label="Delete"
                          confirmLabel="Confirm delete"
                          onConfirm={() => onDelete(rec.id)}
                          className="btn btn-ghost btn-sm"
                          confirmClassName="btn btn-primary btn-sm"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
