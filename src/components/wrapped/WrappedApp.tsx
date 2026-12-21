"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Chat, StoryPicks } from "@/core/types";
import { ingestFiles, defaultYear } from "@/lib/read-files";
import { analyzeChat, guessMe } from "@/core/analysis";
import { renameChat } from "@/core/ingest";
import {
  clearAllReports,
  deleteReport,
  listReports,
  reportId,
  requestPersistentStorage,
  saveReport,
  updatePicks,
  type SavedReport,
} from "@/core/storage";
import { formatNumber, formatRange } from "@/core/format";
import { themeFor } from "@/core/story";
import { PrivacyLedger } from "@/components/PrivacyLedger";
import { AfterglowField } from "@/components/AfterglowField";
import { UploadZone } from "./UploadZone";
import { StoryDeck } from "./StoryDeck";
import { Dashboard } from "./Dashboard";
import { LibraryView } from "./LibraryView";
import { CompareView } from "./CompareView";

type Mode = "home" | "review" | "report" | "library" | "compare";

interface PendingChat {
  chat: Chat;
  me: string | null;
  /** True when the user picked Spectator: no messages sent in the chat. */
  spectator: boolean;
  /** Editable chat name; only surfaced when the export carried no name (e.g. _chat.txt). */
  title: string;
  year: number | "all";
}

/** Select value for the spectator option in the "You are" picker. */
const SPECTATOR_OPTION = "__spectator__";

type Processing = "idle" | "reading" | "analyzing";

export function WrappedApp() {
  const [records, setRecords] = useState<SavedReport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState<PendingChat[]>([]);
  const [mode, setMode] = useState<Mode>("home");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [processing, setProcessing] = useState<Processing>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const persistAsked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    listReports().then((rows) => {
      if (cancelled) return;
      setRecords(rows);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [mode]);

  const activeRecord = activeId ? (records.find((r) => r.id === activeId) ?? null) : null;
  const storyRecord = storyId ? (records.find((r) => r.id === storyId) ?? null) : null;

  const handleFiles = useCallback(async (files: File[]) => {
    setError(null);
    setNotices([]);
    setInfo(null);
    setProcessing("reading");
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const { chats, warnings } = await ingestFiles(files);
      setNotices(
        warnings.map(
          (w) => `${w.file}: ${w.message}${typeof w.count === "number" ? ` (${w.count})` : ""}`,
        ),
      );
      if (chats.length === 0) {
        setError(
          warnings.length > 0
            ? "No WhatsApp chat could be read from those files. See the notes below."
            : "No WhatsApp chat was found in that file. Export a chat with WhatsApp’s Export chat feature and try again.",
        );
        return;
      }
      const items: PendingChat[] = chats.map((chat) => {
        const me = guessMe(chat, chat.title);
        return {
          chat,
          me,
          spectator: me === null,
          title: chat.titlePlaceholder ? "" : chat.title,
          year: defaultYear(chat),
        };
      });
      setPending(items);
      setMode("review");
    } catch {
      setError("Could not read that file. Make sure it is a WhatsApp chat export.");
    } finally {
      setProcessing("idle");
    }
  }, []);

  const updatePending = (
    index: number,
    patch: Partial<Pick<PendingChat, "me" | "title" | "year" | "spectator">>,
  ) => {
    setPending((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const makeWrapped = async () => {
    if (pending.length === 0 || processing !== "idle") return;
    setError(null);
    setInfo(null);
    setProcessing("analyzing");
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const saved: SavedReport[] = [];
      for (const item of pending) {
        const chat = item.title.trim() ? renameChat(item.chat, item.title) : item.chat;
        const report = analyzeChat(chat, {
          year: item.year,
          me: item.me,
          spectator: item.spectator,
        });
        const entry = (await saveReport(report)) ?? {
          id: reportId(report),
          savedAt: Date.now(),
          report,
        };
        saved.push(entry);
      }
      setRecords((prev) => {
        const byId = new Map(prev.map((r) => [r.id, r]));
        for (const entry of saved) byId.set(entry.id, entry);
        return [...byId.values()].sort((a, b) => b.savedAt - a.savedAt);
      });
      setPending([]);
      setStoryId(saved[0].id);
      setActiveId(saved[0].id);
      setMode("report");
      setInfo(
        saved.length === 1
          ? "Summary saved on this device. Raw messages are discarded."
          : `${saved.length} summaries saved on this device. Raw messages are discarded.`,
      );
      if (!persistAsked.current) {
        persistAsked.current = true;
        void requestPersistentStorage();
      }
    } catch {
      setError("Something went wrong while computing your Wrapped. Please try again.");
    } finally {
      setProcessing("idle");
    }
  };

  const viewStory = (id: string) => setStoryId(id);
  const openReport = (id: string) => {
    setActiveId(id);
    setStoryId(null);
    setMode("report");
  };

  const deleteOne = async (id: string) => {
    await deleteReport(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    if (activeId === id) {
      setActiveId(null);
      if (mode === "report") setMode("library");
    }
    if (storyId === id) setStoryId(null);
  };

  const savePicksFor = async (id: string, picks: StoryPicks) => {
    const stored = await updatePicks(id, picks);
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? (stored ?? { ...r, report: { ...r.report, picks } }) : r,
      ),
    );
  };

  const resetAll = async () => {
    await clearAllReports();
    setRecords([]);
    setActiveId(null);
    setStoryId(null);
    setMode("home");
    setInfo("All local summaries were cleared from this device.");
  };

  const goAddChats = () => {
    setError(null);
    setMode("home");
  };

  if (!loaded) {
    return (
      <div className="wrap py-24 text-center text-sm font-semibold text-muted">
        Loading your on-device library…
      </div>
    );
  }

  return (
    <>
      {storyRecord ? (
        <StoryDeck
          record={storyRecord}
          onClose={() => setStoryId(null)}
          onBackToLibrary={() => {
            setStoryId(null);
            setMode("library");
          }}
        />
      ) : null}

      {mode === "library" ? (
        <LibraryView
          records={records}
          onViewStory={viewStory}
          onOpenReport={openReport}
          onDelete={(id) => void deleteOne(id)}
          onResetAll={() => void resetAll()}
          onAddChats={goAddChats}
          onCompare={() => setMode("compare")}
        />
      ) : null}

      {mode === "compare" ? <CompareView records={records} onOpenReport={openReport} /> : null}

      {mode === "report" && activeRecord ? (
        <Dashboard
          key={activeRecord.id}
          record={activeRecord}
          onRewatch={() => setStoryId(activeRecord.id)}
          onAddChats={goAddChats}
          onBackToLibrary={() => setMode("library")}
          onDelete={(id) => void deleteOne(id)}
          onSavePicks={(picks) => void savePicksFor(activeRecord.id, picks)}
        />
      ) : null}

      {mode === "home" || mode === "review" ? (
        <div className="wrap py-10 sm:py-14">
          {info ? (
            <div role="status" className="plate plate-acid grain grain-plate relative mb-6 px-4 py-3 text-sm font-bold">
              {info}
            </div>
          ) : null}
          {error ? (
            <div role="alert" className="plate grain grain-plate relative mb-6 px-4 py-3 text-sm font-bold">
              {error}
            </div>
          ) : null}
          {notices.length > 0 ? (
            <div role="status" aria-live="polite" className="well grain relative mb-6 px-4 py-3 text-sm">
              <p className="font-bold">Notes from your export</p>
              <ul className="mt-1.5 list-inside list-disc space-y-0.5 font-semibold text-ink-2">
                {notices.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {processing !== "idle" ? (
            <div role="status" aria-live="polite" className="plate plate-acid grain grain-plate relative mb-6 px-4 py-3 text-sm font-bold">
              {processing === "reading"
                ? "Reading your export in memory…"
                : "Computing your Wrapped on this device…"}
            </div>
          ) : null}

          {mode === "review" ? (
            <ReviewPanel
              pending={pending}
              processing={processing}
              onUpdate={updatePending}
              onRemove={(i) => setPending((prev) => prev.filter((_, idx) => idx !== i))}
              onCancel={() => {
                setPending([]);
                setMode("home");
              }}
              onMakeWrapped={() => void makeWrapped()}
            />
          ) : (
            <HomeView
              records={records}
              processing={processing}
              onFiles={(files) => void handleFiles(files)}
              onOpenReport={openReport}
              onViewStory={viewStory}
              onLibrary={() => setMode("library")}
              onCompare={() => setMode("compare")}
            />
          )}
        </div>
      ) : null}
    </>
  );
}

function HomeView({
  records,
  processing,
  onFiles,
  onOpenReport,
  onViewStory,
  onLibrary,
  onCompare,
}: {
  records: SavedReport[];
  processing: Processing;
  onFiles: (files: File[]) => void;
  onOpenReport: (id: string) => void;
  onViewStory: (id: string) => void;
  onLibrary: () => void;
  onCompare: () => void;
}) {
  const recent = records.slice(0, 4);
  return (
    <>
      <header className="well grain relative mb-8 overflow-hidden p-6 sm:p-8">
        <AfterglowField className="opacity-60" />
        <div className="relative z-10">
          <p className="text-sm font-semibold text-acid">WhatsApp Wrapped, on your device</p>
          <h1 className="mt-3">Make your Wrapped.</h1>
          <p className="mt-4 max-w-xl text-base font-semibold text-ink-2">
            Drop an exported chat. It becomes shareable year-in-review cards, all on your device.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PrivacyLedger compact />
            <a href="/privacy" className="link text-sm">
              How this is enforced
            </a>
          </div>
        </div>
      </header>

      <UploadZone onFiles={onFiles} busy={processing === "reading"} />

      {records.length > 0 ? (
        <section aria-labelledby="library-shortcut-heading" className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="library-shortcut-heading"
              className="!text-[1.9rem]"
            >
              Your on-device library
              <span className="ml-3 font-body text-sm font-semibold normal-case text-muted">
                {records.length} saved {records.length === 1 ? "summary" : "summaries"}
              </span>
            </h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onLibrary} className="btn btn-ghost btn-sm">
                Open library
              </button>
              {records.length >= 2 ? (
                <button type="button" onClick={onCompare} className="btn btn-ghost btn-sm">
                  Compare summaries
                </button>
              ) : null}
            </div>
          </div>

          <ul className="mt-5 border-t border-rule-strong">
            {recent.map((rec) => (
              <li
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-rule py-4"
              >
                <div className="min-w-0">
                  <p className="font-display break-words text-lg leading-tight">{rec.report.title}</p>
                  <p className="tabular mt-1 text-sm font-semibold text-ink-2">
                    {rec.report.year === "all" ? "All time" : rec.report.year}.{" "}
                    {formatNumber(rec.report.totals.messages)} messages.{" "}
                    {formatNumber(rec.report.totals.activeDays)} active days.{" "}
                    {rec.report.archetype.title}.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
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
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-6 text-sm font-semibold text-muted">
          Need the chat file first?{" "}
          <a href="/how-to-export" className="link">
            Follow the 30-second export guide
          </a>
          .
        </p>
      )}
    </>
  );
}

function ReviewPanel({
  pending,
  processing,
  onUpdate,
  onRemove,
  onCancel,
  onMakeWrapped,
}: {
  pending: PendingChat[];
  processing: Processing;
  onUpdate: (
    index: number,
    patch: Partial<Pick<PendingChat, "me" | "title" | "year" | "spectator">>,
  ) => void;
  onRemove: (index: number) => void;
  onCancel: () => void;
  onMakeWrapped: () => void;
}) {
  if (pending.length === 0) return null;

  return (
    <section aria-labelledby="review-heading">
      <header className="mb-8">
        <h1 id="review-heading">Check who you are, and the year.</h1>
        <p className="mt-4 max-w-2xl text-base font-semibold text-ink-2">
          Each file becomes one chat card. We guessed your name and the most recent year in the
          chat. Change anything that looks off — and if a file arrived as _chat.txt, give the chat a
          name.
        </p>
      </header>

      <ul className="space-y-8">
        {pending.map((item, i) => {
          const chat = item.chat;
          const meId = `me-select-${i}`;
          const titleId = `title-input-${i}`;
          const yearId = `year-select-${i}`;
          const otherParticipant =
            chat.participants.length === 2 && item.me !== null
              ? (chat.participants.find((p) => p !== item.me) ?? null)
              : chat.participants.length === 1
                ? chat.participants[0]
                : null;
          const titleHint = otherParticipant ? `e.g. ${otherParticipant}` : "e.g. The Crew";
          return (
            <li key={`${chat.key}-${i}`} className="border-t border-rule-strong pt-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="!text-[1.9rem] break-words">{item.title.trim() || chat.title}</h2>
                  <p className="mt-2 text-sm font-semibold text-muted">
                    {chat.platform === "ios" ? "iPhone export" : "Android or Web export"}.{" "}
                    {formatNumber(chat.messages.filter((m) => m.kind !== "system").length)}{" "}
                    messages. {chat.participants.length}{" "}
                    {chat.participants.length === 1 ? "participant" : "participants"}.
                    {chat.firstTimestamp
                      ? ` ${formatRange(chat.firstTimestamp, chat.lastTimestamp)}.`
                      : ""}
                  </p>
                </div>
                {pending.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRemove(i)}
                    className="btn btn-ghost btn-sm"
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              {chat.warnings.length > 0 ? (
                <ul className="plate plate-acid grain grain-plate relative mt-4 space-y-1 rounded-2xl px-4 py-3 text-xs font-semibold">
                  {chat.warnings.map((w, wi) => (
                    <li key={wi}>
                      {w.message}
                      {typeof w.count === "number" ? ` (${w.count})` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {chat.titlePlaceholder ? (
                  <div className="sm:col-span-2">
                    <label htmlFor={titleId} className="label">
                      Chat name
                    </label>
                    <input
                      id={titleId}
                      name={titleId}
                      type="text"
                      value={item.title}
                      maxLength={80}
                      autoComplete="off"
                      placeholder={titleHint}
                      onChange={(e) => onUpdate(i, { title: e.target.value })}
                      className="field-ui mt-1.5"
                    />
                    <p className="mt-2 text-xs font-semibold text-muted">
                      WhatsApp’s _chat.txt doesn’t carry the chat’s name, so this one arrives
                      unnamed. Whatever you type is the title on your cards, in your library and in
                      comparisons; leave it blank to keep “{chat.title}”.
                    </p>
                  </div>
                ) : null}
                <div>
                  <label htmlFor={meId} className="label">
                    You are
                  </label>
                  <select
                    id={meId}
                    name={meId}
                    value={item.spectator ? SPECTATOR_OPTION : (item.me ?? "")}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === SPECTATOR_OPTION) {
                        onUpdate(i, { me: null, spectator: true });
                      } else {
                        onUpdate(i, { me: value || null, spectator: false });
                      }
                    }}
                    className="field-ui mt-1.5"
                  >
                    {chat.participants.length === 0 ? (
                      <option value="">No named participants found</option>
                    ) : null}
                    {chat.participants.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value={SPECTATOR_OPTION}>Spectator — I never sent a message</option>
                  </select>
                  <p className="mt-2 text-xs font-semibold text-muted">
                    Used for sent and received counts, and your reply stats. Pick Spectator if you
                    never sent a message.
                  </p>
                </div>

                <div>
                  <label htmlFor={yearId} className="label">
                    Year for the Wrapped
                  </label>
                  <select
                    id={yearId}
                    name={yearId}
                    value={String(item.year)}
                    onChange={(e) =>
                      onUpdate(i, {
                        year: e.target.value === "all" ? "all" : Number(e.target.value),
                      })
                    }
                    className="field-ui mt-1.5"
                  >
                    {chat.years.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                    <option value="all">All time</option>
                  </select>
                  <p className="mt-2 text-xs font-semibold text-muted">
                    Upload the same chat for another year to compare them later.
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule-strong pt-6">
        <button
          type="button"
          disabled={processing !== "idle"}
          onClick={onMakeWrapped}
          className="btn btn-primary"
        >
          {processing === "analyzing"
            ? "Computing on this device…"
            : pending.length === 1
              ? "Make and save my Wrapped"
              : `Make and save ${pending.length} summaries`}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-ghost">
          Cancel
        </button>
        <span className="text-xs font-semibold text-muted">
          Saved to this device only. Summaries, never raw messages.
        </span>
      </div>
    </section>
  );
}
