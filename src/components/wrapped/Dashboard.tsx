"use client";

import { useState } from "react";
import type { SavedReport } from "@/core/storage";
import type { StoryPicks } from "@/core/types";
import { MIN_REPLIER_REPLIES, MIN_REPLIER_SHARE } from "@/core/analysis";
import { STORY_WORD_LIMIT, themeFor } from "@/core/story";
import { mediaTotal } from "@/core/compare";
import { STORED_FIELDS } from "@/lib/privacyCopy";
import {
  formatDateKey,
  formatDuration,
  formatHour,
  formatHourShort,
  formatMonth,
  formatNumber,
  formatPercent,
  formatRange,
  formatShare,
  formatTimestamp,
  formatWeekday,
} from "@/core/format";
import { BarChart, HorizontalBars, ShareBar, StatTile } from "./charts";
import { ConfirmButton } from "./ConfirmButton";
import { CountUp } from "@/components/motion/CountUp";
import { FitTitle } from "./FitTitle";
import { AfterglowField } from "@/components/AfterglowField";

export function Dashboard({
  record,
  onRewatch,
  onAddChats,
  onBackToLibrary,
  onDelete,
  onSavePicks,
}: {
  record: SavedReport;
  onRewatch: () => void;
  onAddChats: () => void;
  onBackToLibrary: () => void;
  onDelete: (id: string) => void;
  onSavePicks: (picks: StoryPicks) => void;
}) {
  const r = record.report;
  const skin = themeFor(r.archetype.id);
  const yearLabel = r.year === "all" ? "All time" : String(r.year);
  const otherParticipants = r.participants.filter((p) => p.name !== r.me);
  const myMedia = mediaTotal(r);

  const allWords = r.expression.topWords;
  const allPhrases = r.expression.topPhrases;
  const [pickedWords, setPickedWords] = useState<string[]>(
    () => r.picks?.words ?? allWords.slice(0, STORY_WORD_LIMIT).map((w) => w.word),
  );
  const [pickedPhrases, setPickedPhrases] = useState<string[]>(
    () => r.picks?.phrases ?? (allPhrases.length > 0 ? [allPhrases[0].phrase] : []),
  );
  const captionPhrase = allPhrases.find((p) => pickedPhrases.includes(p.phrase)) ?? null;

  const toggleWord = (word: string) => {
    if (pickedWords.includes(word)) {
      const next = pickedWords.filter((w) => w !== word);
      setPickedWords(next);
      onSavePicks({ words: next, phrases: pickedPhrases });
    } else if (pickedWords.length < STORY_WORD_LIMIT) {
      const next = [...pickedWords, word];
      setPickedWords(next);
      onSavePicks({ words: next, phrases: pickedPhrases });
    }
  };

  const togglePhrase = (phrase: string) => {
    const next = pickedPhrases.includes(phrase)
      ? pickedPhrases.filter((p) => p !== phrase)
      : [...pickedPhrases, phrase];
    setPickedPhrases(next);
    onSavePicks({ words: pickedWords, phrases: next });
  };

  const mediaRows = (
    [
      ["image", "Images"],
      ["video", "Videos"],
      ["audio", "Voice notes"],
      ["sticker", "Stickers"],
      ["gif", "GIFs"],
      ["document", "Documents"],
      ["contact", "Contacts"],
      ["location", "Locations"],
      ["poll", "Polls"],
    ] as const
  )
    .filter(([key]) => r.media[key] > 0)
    .map(([key, label]) => ({ label, value: r.media[key], display: formatNumber(r.media[key]) }));

  return (
    <div className="wrap py-10 sm:py-14">
      <header className={`skin-card grain grain-plate skin-${skin} p-6 sm:p-10`}>
        <p className="text-sm font-bold">WhatsApp Wrapped {yearLabel}</p>
        <h1 className="mt-3">{r.title}</h1>
        <p className="mt-4 text-sm font-semibold">
          {r.spectator
            ? "You are reading as a spectator — no messages sent in this window."
            : `You are ${r.me ?? "not set"}.`}{" "}
          {r.participants.length}{" "}
          {r.participants.length === 1 ? "participant" : "participants"}.{" "}
          {formatRange(r.period.startTs, r.period.endTs)}.
        </p>

        <div className="mt-8 border-t border-current/25 pt-5">
          <p className="text-sm font-bold">Your archetype</p>
          <FitTitle
            as="p"
            text={r.archetype.title}
            className="font-display mt-1 text-3xl leading-[1.04] sm:text-4xl"
            maxMobile={30}
            maxDesktop={36}
          />
          <p className="mt-2 inline-flex rounded-full px-3 py-1 text-sm font-bold" style={{ backgroundColor: "var(--skin-tag-bg)", color: "var(--skin-tag-ink)" }}>
            {r.archetype.tagline}
          </p>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed font-semibold">{r.archetype.blurb}</p>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" onClick={onRewatch} className="btn btn-primary">
            Rewatch story
          </button>
          <button type="button" onClick={onAddChats} className="btn btn-ghost">
            Add another chat
          </button>
          <button type="button" onClick={onBackToLibrary} className="btn btn-ghost">
            Library and comparisons
          </button>
        </div>
      </header>

      {/* Report body: sections sit on a drifting Afterglow field, panels carry soft glows. */}
      <div className="relative mt-14 overflow-hidden">
        <AfterglowField className="opacity-25" />
        <div className="relative z-10">
      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading">The headline numbers</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatTile label="Messages" delay={0} value={<CountUp value={r.totals.messages} />} />
          <StatTile
            label="Active days"
            delay={0.05}
            value={<CountUp value={r.totals.activeDays} />}
            hint={`about ${formatNumber(r.totals.avgMessagesPerActiveDay)} messages a day`}
          />
          <StatTile
            delay={0.1}
            label="Average length"
            value={`${r.totals.avgWordsPerMessage} words`}
            hint={`${formatNumber(r.totals.avgMessageLength)} characters`}
          />
          <StatTile label="Words written" delay={0.15} value={<CountUp value={r.totals.words} />} />
          <StatTile label="Emojis" delay={0.2} value={<CountUp value={r.totals.emojis} />} />
          <StatTile label="Media and stickers" delay={0.25} value={<CountUp value={myMedia} />} />
          <StatTile label="Links shared" delay={0.3} value={<CountUp value={r.totals.links} />} />
          <StatTile
            delay={0.35}
            label="Median reply"
            value={formatDuration(r.connection.medianReplyMs)}
            hint={
              r.connection.fastestReplier
                ? `fastest: ${r.connection.fastestReplier.name}`
                : undefined
            }
          />
        </div>

        {r.me || r.spectator ? (
          <div className="mt-8 border-t border-rule-strong pt-5">
            <h3>Who had the most to say?</h3>
            <div className="mt-3 max-w-2xl">
              <ShareBar
                aShare={r.totals.messages > 0 ? r.totals.sent / r.totals.messages : 0.5}
                aLabel={`You sent ${formatNumber(r.totals.sent)} (${formatShare(
                  r.totals.messages > 0 ? r.totals.sent / r.totals.messages : 0,
                )})`}
                bLabel={`${
                  otherParticipants.length === 1
                    ? otherParticipants[0].name
                    : otherParticipants.length > 1
                      ? "Everyone else"
                      : "Them"
                } sent ${formatNumber(r.totals.received)}`}
              />
            </div>
          </div>
        ) : null}
        {r.totals.longestMessage ? (
          <p className="mt-5 text-sm font-semibold text-muted">
            Longest single message: {formatNumber(r.totals.longestMessage.chars)} characters (
            {r.totals.longestMessage.words} words) by {r.totals.longestMessage.sender ?? "someone"}.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="rhythm-heading" className="mt-16">
        <h2 id="rhythm-heading">The year in rhythm</h2>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="sheet grain grain-plate p-5">
            <h3>{r.spectator ? "When the chat texts, hour by hour" : "When you text, hour by hour"}</h3>
            <p className="mt-1 text-xs font-semibold text-muted">
              {r.rhythms.busiestHour
                ? `Peak hour: ${formatHour(r.rhythms.busiestHour.hour)}, with ${formatNumber(
                    r.rhythms.busiestHour.count,
                  )} messages`
                : "No messages in this window"}
            </p>
            <div className="mt-4">
              <BarChart
                data={r.rhythms.byHour}
                labels={r.rhythms.byHour.map((_, h) => formatHourShort(h))}
                highlight={r.rhythms.busiestHour?.hour ?? null}
                ariaLabel="Message distribution by hour of day"
              />
            </div>
          </div>

          <div className="sheet grain grain-plate p-5">
            <h3>Month by month</h3>
            <p className="mt-1 text-xs font-semibold text-muted">
              {r.rhythms.busiestMonth
                ? `Loudest month: ${formatMonth(r.rhythms.busiestMonth.month, "long")}`
                : "No messages in this window"}
            </p>
            <div className="mt-4">
              <BarChart
                data={r.rhythms.byMonth}
                labels={r.rhythms.byMonth.map((_, m) => formatMonth(m))}
                highlight={r.rhythms.busiestMonth?.month ?? null}
                ariaLabel="Message distribution by month"
              />
            </div>
          </div>

          <div className="sheet grain grain-plate p-5">
            <h3>By weekday</h3>
            <div className="mt-4">
              <BarChart
                data={r.rhythms.byWeekday}
                labels={r.rhythms.byWeekday.map((_, i) => formatWeekday(i))}
                height={130}
                ariaLabel="Message distribution by weekday"
              />
            </div>
            <p className="mt-3 text-xs font-semibold text-muted">
              {formatPercent(r.rhythms.weekendShare)} of messages land on weekends.
            </p>
          </div>

          <div className="sheet grain grain-plate p-5">
            <h3>Streaks, days, silences</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                [
                  "Busiest day",
                  r.rhythms.busiestDay
                    ? `${formatDateKey(r.rhythms.busiestDay.date, true)}, ${formatNumber(
                        r.rhythms.busiestDay.count,
                      )} messages`
                    : "Not enough data",
                ],
                [
                  "Longest streak",
                  r.rhythms.longestStreak
                    ? `${formatNumber(r.rhythms.longestStreak.days)} days (${formatDateKey(
                        r.rhythms.longestStreak.start,
                      )} to ${formatDateKey(r.rhythms.longestStreak.end)})`
                    : "Not enough data",
                ],
                [
                  "Longest silence",
                  r.rhythms.longestSilence
                    ? `${formatNumber(r.rhythms.longestSilence.days)} days (${formatDateKey(
                        r.rhythms.longestSilence.start,
                      )} to ${formatDateKey(r.rhythms.longestSilence.end)})`
                    : "No full quiet day",
                ],
                ["After dark, 10 PM to 5 AM", formatPercent(r.rhythms.nightShare)],
                ["Early morning, 5 AM to 9 AM", formatPercent(r.rhythms.morningShare)],
                [
                  "First message",
                  r.rhythms.firstMessage
                    ? `${formatTimestamp(r.rhythms.firstMessage.timestamp)}, ${r.rhythms.firstMessage.sender ?? "system"}`
                    : "Not enough data",
                ],
                [
                  "Last message",
                  r.rhythms.lastMessage
                    ? `${formatTimestamp(r.rhythms.lastMessage.timestamp)}, ${r.rhythms.lastMessage.sender ?? "system"}`
                    : "Not enough data",
                ],
              ].map(([term, val]) => (
                <div
                  key={term}
                  className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b border-rule pb-2 last:border-b-0"
                >
                  <dt className="font-semibold text-muted">{term}</dt>
                  <dd className="tabular font-semibold">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section aria-labelledby="expression-heading" className="mt-16">
        <h2 id="expression-heading">Words, phrases, emojis</h2>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div className="border-t border-rule-strong pt-4">
            <h3>{r.spectator ? "Words the chat wore out" : "Words you wore out"}</h3>
            {allWords.length === 0 ? (
              <p className="mt-3 text-sm font-semibold text-muted">
                Not enough text messages to rank words.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs font-semibold text-muted">
                  Pick up to {STORY_WORD_LIMIT} for your story card.{" "}
                  <span aria-live="polite">
                    {pickedWords.length} of {STORY_WORD_LIMIT} picked.
                  </span>
                </p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {allWords.map((w) => {
                    const on = pickedWords.includes(w.word);
                    const full = !on && pickedWords.length >= STORY_WORD_LIMIT;
                    return (
                      <li key={w.word}>
                        <button
                          type="button"
                          aria-pressed={on}
                          disabled={full}
                          onClick={() => toggleWord(w.word)}
                          className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
                            on
                              ? "bg-acid text-deep"
                              : "bg-ink/10 text-ink hover:bg-ink/20 disabled:opacity-40"
                          }`}
                        >
                          {w.word} <span className="tabular font-bold">×{formatNumber(w.count)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <div className="border-t border-rule-strong pt-4">
            <h3>Emoji hall of fame</h3>
            {r.expression.topEmojis.length === 0 ? (
              <p className="mt-3 text-sm font-semibold text-muted">
                No emojis found. A rare minimalist.
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-4 gap-3">
                {r.expression.topEmojis.slice(0, 8).map((e, i) => (
                  <li key={`${e.emoji}-${i}`} className="flex flex-col items-center">
                    <span className="text-3xl leading-none" aria-hidden="true">
                      {e.emoji}
                    </span>
                    <span className="tabular mt-1 text-xs font-bold">×{formatNumber(e.count)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-rule-strong pt-4">
            <h3>{r.spectator ? "Phrases the chat said a lot" : "Phrases you said a lot"}</h3>
            {allPhrases.length === 0 ? (
              <p className="mt-3 text-sm font-semibold text-muted">
                No repeated phrases crossed the threshold.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs font-semibold text-muted">
                  Pick the ones worth keeping. The highest-ranked kept phrase becomes your story
                  caption.
                </p>
                <ul className="mt-3 max-h-96 space-y-1.5 overflow-y-auto pr-1">
                  {allPhrases.map((p) => {
                    const on = pickedPhrases.includes(p.phrase);
                    return (
                      <li key={p.phrase}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => togglePhrase(p.phrase)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                            on ? "bg-acid text-deep" : "text-ink hover:bg-ink/10"
                          }`}
                        >
                          <span className="font-semibold capitalize">{p.phrase}</span>
                          <span className="tabular font-bold">×{formatNumber(p.count)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-xs font-semibold text-muted">
                  {captionPhrase
                    ? `Story caption: “${captionPhrase.phrase}” ×${formatNumber(captionPhrase.count)}`
                    : "No phrase kept, so the story card skips the caption."}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="people-heading" className="mt-16">
        <h2 id="people-heading">
          {r.participants.length > 2
            ? "The group, person by person"
            : r.participants.length === 2
              ? "The two of you"
              : "Who said what"}
        </h2>
        <div className="mt-6 border-t border-rule-strong">
          {r.participants.map((p) => {
            const isMe = p.name === r.me;
            return (
              <article key={p.name} className="border-b border-rule-strong py-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex min-w-0 items-center gap-2 break-words">
                    <span>{p.name}</span>
                    {isMe ? <span className="tag">You</span> : null}
                  </h3>
                  <span className="tabular text-sm font-semibold">
                    {formatNumber(p.messages)} messages, {formatPercent(p.share, 1)} share
                  </span>
                </div>
                <div className="mt-3 h-3 max-w-xl overflow-hidden rounded-full bg-ink/10">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${p.share * 100}%`, background: "var(--grad-acid)" }}
                  />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 text-sm sm:grid-cols-5">
                  {[
                    ["Avg words", String(p.avgWords)],
                    ["Emoji rate", `${p.emojiRate} per message`],
                    ["Top emoji", p.topEmoji ? `${p.topEmoji.emoji} ×${p.topEmoji.count}` : "None"],
                    ["Median reply", formatDuration(p.medianReplyMs)],
                    ["Convos started", formatNumber(p.sessionsStarted)],
                    ["Double texts", formatNumber(p.bursts)],
                    ["Media sent", formatNumber(p.media)],
                    ["Links", formatNumber(p.links)],
                    ["Words", formatNumber(p.words)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-semibold text-muted">{label}</dt>
                      <dd className="tabular font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            );
          })}
        </div>
        {r.spectator ? (
          <p className="mt-4 text-sm font-semibold text-muted">
            You’re reading as a spectator: no messages sent in this window, so the people above are
            everyone who did.
          </p>
        ) : null}
        {r.connection.fastestReplier || r.connection.slowestReplier ? (
          <p className="mt-4 text-sm font-semibold text-muted">
            {r.connection.fastestReplier
              ? `Fastest replier: ${r.connection.fastestReplier.name} (${formatDuration(
                  r.connection.fastestReplier.medianMs,
                )}). `
              : ""}
            {r.connection.slowestReplier
              ? `Slowest: ${r.connection.slowestReplier.name} (${formatDuration(
                  r.connection.slowestReplier.medianMs,
                )}). `
              : ""}
            {r.connection.sessions > 0
              ? `${formatNumber(r.connection.sessions)} conversations, ${formatNumber(
                  r.connection.bursts,
                )} double-text bursts. `
              : ""}
            Only people with at least {Math.round(MIN_REPLIER_SHARE * 100)}% of the messages and{" "}
            {MIN_REPLIER_REPLIES}+ replies are ranked.
          </p>
        ) : (
          <p className="mt-4 text-sm font-semibold text-muted">
            Not enough replies to rank a fastest replier.
          </p>
        )}
      </section>

      <section aria-labelledby="media-heading" className="mt-16 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 id="media-heading" className="!text-[1.75rem]">
            {r.spectator ? "What was shared" : "What you shared"}
          </h2>
          {mediaRows.length === 0 ? (
            <p className="mt-3 text-sm font-semibold text-muted">
              No media placeholders in this window.
            </p>
          ) : (
            <div className="mt-4">
              <HorizontalBars items={mediaRows} />
            </div>
          )}
        </div>

        <div className="border-t border-rule-strong pt-4">
          <h3>Saved on this device</h3>
          <p className="mt-2 max-w-prose text-sm leading-relaxed font-semibold text-ink-2">
            This summary sits in your local library so it survives refreshes and powers
            comparisons. It holds the {STORED_FIELDS} — never whole messages. Saved{" "}
            {formatTimestamp(record.savedAt, { dateStyle: "medium", timeStyle: "short" })}.
          </p>
          <div className="mt-4">
            <ConfirmButton
              label="Delete this summary"
              confirmLabel="Yes, delete it"
              onConfirm={() => onDelete(record.id)}
            />
          </div>
        </div>
      </section>
        </div>
      </div>
    </div>
  );
}
