import { describe, expect, it } from "vitest";
import { analyzeChat, guessMe } from "./index";
import { ingestOne } from "../ingest";
import { ANDROID_MIXED, GROUP_CHAT, fileOf } from "@/test/fixtures";

function chatFrom(content: string, name = "WhatsApp Chat with Riya.txt") {
  return ingestOne(fileOf(name, content)).chats[0];
}

describe("analyzeChat — Android 2025 fixture", () => {
  const chat = chatFrom(ANDROID_MIXED);
  const report = analyzeChat(chat, { year: 2025, me: "Me" });

  it("guesses Me from the chat title in a 1:1 chat", () => {
    expect(guessMe(chat, chat.title)).toBe("Me");
  });

  it("counts messages, sent/received, words, emojis, links and media", () => {
    expect(report.totals.messages).toBe(11);
    expect(report.totals.sent).toBe(6);
    expect(report.totals.received).toBe(5);
    expect(report.totals.emojis).toBe(3);
    expect(report.totals.links).toBe(1);
    expect(report.totals.words).toBe(8);
    expect(report.totals.activeDays).toBe(3);
    expect(report.totals.avgMessagesPerActiveDay).toBe(4);
    expect(report.media.image).toBe(2);
    expect(report.media.audio).toBe(1);
    expect(report.media.sticker).toBe(1);
    expect(report.media.video).toBe(0);
  });

  it("extracts top words and emojis deterministically", () => {
    expect(report.expression.topWords.slice(0, 3).map((w) => w.word)).toEqual([
      "good",
      "line",
      "morning",
    ]);
    expect(report.expression.topWords[0].count).toBe(2);
    expect(report.expression.topEmojis[0]).toEqual({ emoji: "😂", count: 2 });
    expect(report.expression.topEmojis[1].emoji).toBe("☀️");
  });

  it("computes rhythm: hour, busiest day, streak, shares", () => {
    expect(report.rhythms.byHour[9]).toBe(3);
    expect(report.rhythms.byHour[10]).toBe(5);
    expect(report.rhythms.byHour[23]).toBe(2);
    expect(report.rhythms.busiestHour).toEqual({ hour: 10, count: 5 });
    expect(report.rhythms.busiestDay).toEqual({ date: "2025-01-12", count: 8 });
    expect(report.rhythms.busiestMonth).toEqual({ month: 0, count: 11 });
    expect(report.rhythms.longestStreak).toEqual({
      days: 3,
      start: "2025-01-12",
      end: "2025-01-14",
    });
    expect(report.rhythms.longestSilence).toEqual({
      days: 1,
      start: "2025-01-12",
      end: "2025-01-13",
    });
    expect(report.rhythms.nightShare).toBeCloseTo(2 / 11, 5);
    expect(report.rhythms.morningShare).toBeCloseTo(1 / 11, 5);
    expect(report.rhythms.weekendShare).toBeCloseTo(8 / 11, 5);
  });

  it("computes reply times, sessions and double texts", () => {
    expect(report.connection.medianReplyMs).toBe(60_000);
    expect(report.connection.myMedianReplyMs).toBe(60_000);
    expect(report.connection.sessions).toBe(3);
    expect(report.connection.initiators[0]).toEqual({ name: "Me", count: 2 });
    expect(report.connection.initiators[1]).toEqual({ name: "Riya", count: 1 });
    expect(report.connection.bursts).toBe(1);
  });

  it("derives per-participant stats", () => {
    const me = report.participants.find((p) => p.name === "Me");
    const riya = report.participants.find((p) => p.name === "Riya");
    expect(me?.messages).toBe(6);
    expect(riya?.messages).toBe(5);
    expect(me?.share).toBeCloseTo(6 / 11, 5);
    expect(riya?.media).toBe(2);
    expect(me?.media).toBe(2);
    expect(me?.topEmoji).toEqual({ emoji: "😂", count: 2 });
    expect(riya?.topEmoji).toEqual({ emoji: "☀️", count: 1 });
  });

  it("picks an archetype from the signals", () => {
    expect(report.archetype.id).toBe("photo-dumper");
    expect(report.archetype.title.length).toBeGreaterThan(0);
  });

  it("is fully deterministic", () => {
    const again = analyzeChat(chat, { year: 2025, me: "Me" });
    expect(JSON.stringify(again)).toBe(JSON.stringify(report));
  });

  it("filters to the selected year, and 'all' includes every year", () => {
    const all = analyzeChat(chat, { year: "all", me: "Me" });
    expect(all.totals.messages).toBe(12);
    expect(all.totals.received).toBe(6);
    expect(all.rhythms.byMonth[2]).toBe(1); // March 2024 message
  });

  it("handles a group chat with a leaderboard", () => {
    const group = chatFrom(GROUP_CHAT, "WhatsApp Chat with The Crew.txt");
    const rep = analyzeChat(group, { year: 2025, me: "Me" });
    expect(rep.isGroup).toBe(true);
    expect(rep.participants.map((p) => p.name)).toEqual(["Me", "Sam", "Riya"]);
    expect(rep.totals.sent).toBe(2);
    expect(rep.totals.received).toBe(3);
  });

  it("handles me being null without crashing", () => {
    const rep = analyzeChat(chat, { year: 2025, me: null });
    expect(rep.totals.sent).toBe(0);
    expect(rep.totals.received).toBe(11);
    expect(rep.connection.myMedianReplyMs).toBeNull();
  });
});

describe("analyzeChat — expression lists", () => {
  const META_CHAT = [
    "10/02/25, 9:00 AM - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.",
    "10/02/25, 9:01 AM - Me: This message was deleted",
    "10/02/25, 9:02 AM - Riya: This message was deleted.",
    "10/02/25, 9:03 AM - Me: You deleted this message",
    "10/02/25, 9:04 AM - Riya: <Media omitted>",
    "10/02/25, 9:05 AM - Me: image omitted",
    "10/02/25, 9:06 AM - Riya: <attached: 00000012-PHOTO-2025-02-10.jpg>",
    "10/02/25, 9:07 AM - Me: real words here",
    "10/02/25, 9:08 AM - Riya: another real sentence",
  ].join("\n");

  it("never leaks deleted / omitted / encrypted meta words into top words", () => {
    const report = analyzeChat(chatFrom(META_CHAT), { year: 2025, me: "Me" });
    const words = report.expression.topWords.map((w) => w.word).sort();
    expect(words).toEqual(["another", "real", "sentence", "words"]);
    const phrases = report.expression.topPhrases.map((p) => p.phrase).join(" ");
    for (const banned of ["deleted", "omitted", "media", "attached", "encrypted"]) {
      expect(phrases).not.toContain(banned);
    }
  });

  it("scopes words, emojis and phrases to the selected Year Window", () => {
    const MULTI = [
      "10/02/24, 9:00 AM - Me: legacyword legacyword 🐢",
      "10/02/24, 9:01 AM - Riya: legacyword again 🐢",
      "10/02/25, 9:00 AM - Me: freshword freshword 🎉",
      "10/02/25, 9:01 AM - Riya: freshword today 🎉",
    ].join("\n");
    const report = analyzeChat(chatFrom(MULTI), { year: 2025, me: "Me" });
    const words = report.expression.topWords.map((w) => w.word);
    expect(words).toContain("freshword");
    expect(words).not.toContain("legacyword");
    expect(report.expression.topEmojis.map((e) => e.emoji)).toEqual(["🎉"]);
    expect(report.expression.topPhrases.map((p) => p.phrase)).not.toContain("legacyword again");
  });

  it("mines frequent phrases from the chat itself, beyond the curated list", () => {
    const PHRASE_CHAT = [
      "10/02/25, 9:00 AM - Me: achha theek hai yaar",
      "10/02/25, 9:05 AM - Riya: achha theek hai yaar",
      "10/02/25, 9:10 AM - Me: achha theek hai yaar",
      "10/02/25, 9:15 AM - Riya: Good morning!",
      "10/02/25, 9:16 AM - Me: good morning",
    ].join("\n");
    const report = analyzeChat(chatFrom(PHRASE_CHAT), { year: 2025, me: "Me" });
    const phrases = report.expression.topPhrases;
    // The longest repeated form wins over its shorter fragment.
    expect(phrases.find((p) => p.phrase === "achha theek hai yaar")?.count).toBe(3);
    expect(phrases.find((p) => p.phrase === "achha theek hai")).toBeUndefined();
    // Curated "good morning" is counted once, not duplicated by mining.
    expect(phrases.filter((p) => p.phrase.includes("good morning"))).toHaveLength(1);
  });

  it("mines phrases up to five words long", () => {
    const FIVE = [
      "10/02/25, 9:00 AM - Me: weekend trip planning starts tomorrow",
      "10/02/25, 9:05 AM - Riya: weekend trip planning starts tomorrow",
      "10/02/25, 9:10 AM - Me: weekend trip planning starts tomorrow",
    ].join("\n");
    const report = analyzeChat(chatFrom(FIVE), { year: 2025, me: "Me" });
    const phrases = report.expression.topPhrases;
    expect(phrases.find((p) => p.phrase === "weekend trip planning starts tomorrow")?.count).toBe(3);
  });

  it("keeps participant names (typed or mentioned) out of the word list", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Abhijit Jena: Riya are you coming tomorrow",
      "10/02/25, 9:01 AM - Riya Sharma: yes abhijit booking train tickets",
      "10/02/25, 9:02 AM - Abhijit Jena: @Riya bring snacks please",
      "10/02/25, 9:03 AM - Riya Sharma: snacks packed",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Abhijit Jena" });
    const words = report.expression.topWords.map((w) => w.word);
    for (const name of ["abhijit", "jena", "riya", "sharma"]) {
      expect(words).not.toContain(name);
    }
    expect(report.expression.topWords[0]).toEqual({ word: "snacks", count: 2 });
  });

  it("handles captions that wrap the media placeholder in either order", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Me: image omitted",
      "10/02/25, 9:01 AM - Riya: image omitted\nsunset at the beach",
      "10/02/25, 9:02 AM - Me: sunset at the beach\nimage omitted",
      "10/02/25, 9:03 AM - Riya: sunset selfie image omitted",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    expect(report.media.image).toBe(4);
    const words = report.expression.topWords.map((w) => w.word);
    expect(words).not.toContain("image");
    expect(words).not.toContain("omitted");
    expect(report.expression.topWords[0]).toEqual({ word: "sunset", count: 3 });
  });

  it("keeps system, call, location and deleted notices out of the word list", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.",
      "10/02/25, 9:01 AM - Missed voice call",
      "10/02/25, 9:02 AM - Riya: Missed voice call",
      "10/02/25, 9:03 AM - Riya: Message was deleted",
      "10/02/25, 9:04 AM - Riya: location: https://maps.google.com/?q=12.34,56.78",
      "10/02/25, 9:05 AM - Me: image omitted",
      "10/02/25, 9:06 AM - Me: real words",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    expect(report.expression.topWords.map((w) => w.word)).toEqual(["real", "words"]);
    expect(report.media.image).toBe(1);
    expect(report.media.location).toBe(1);
    expect(report.totals.messages).toBe(4);
  });

  it("drops two-letter words from the word lists (3-letter minimum)", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Me: go ta re plan",
      "10/02/25, 9:01 AM - Riya: plan go ta",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    expect(report.expression.topWords.map((w) => w.word)).toEqual(["plan"]);
    expect(report.totals.words).toBe(2);
  });

  it("treats curly-apostrophe contractions as stopwords", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Me: it’s fine it’s fine",
      "10/02/25, 9:01 AM - Riya: it's fine",
      "10/02/25, 9:02 AM - Me: who’s there",
      "10/02/25, 9:03 AM - Riya: fine",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    const words = report.expression.topWords.map((w) => w.word);
    expect(words).not.toContain("it’s");
    expect(words).not.toContain("it's");
  });

  it("keeps edit notices, (file attached) media and nbsp placeholders out of the lists", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Me: This message was edited",
      "10/02/25, 9:01 AM - Riya: IMG-20250210-WA0001.jpg (file attached)",
      "10/02/25, 9:02 AM - Me: image\u00a0omitted",
      "10/02/25, 9:03 AM - Riya: zebra crossing approved",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    expect(report.totals.messages).toBe(3);
    expect(report.expression.topWords.map((w) => w.word)).toEqual([
      "approved",
      "crossing",
      "zebra",
    ]);
    expect(report.media.image).toBe(2);
  });

  it("strips a trailing edit marker from a message body", () => {
    const CHAT = [
      "10/02/25, 9:00 AM - Me: zebra crossing approved This message was edited",
      "10/02/25, 9:01 AM - Riya: This message was edited",
    ].join("\n");
    const report = analyzeChat(chatFrom(CHAT), { year: 2025, me: "Me" });
    expect(report.totals.messages).toBe(1);
    expect(report.expression.topWords.map((w) => w.word)).toEqual([
      "approved",
      "crossing",
      "zebra",
    ]);
  });
});

describe("analyzeChat — fastest and slowest repliers", () => {
  /** Builds Android-format lines from [secondsFrom9am, sender] pairs. */
  function lines(entries: [number, string][]): string {
    const base = new Date(2025, 1, 10, 9, 0, 0).getTime();
    return entries
      .map(([sec, who], i) => {
        const d = new Date(base + sec * 1000);
        const hh = d.getHours();
        const ampm = hh < 12 ? "AM" : "PM";
        const h12 = hh % 12 === 0 ? 12 : hh % 12;
        const mm = String(d.getMinutes()).padStart(2, "0");
        const ss = String(d.getSeconds()).padStart(2, "0");
        return `10/02/25, ${h12}:${mm}:${ss} ${ampm} - ${who}: msg${i}`;
      })
      .join("\n");
  }

  it("excludes a tiny-volume instant replier from the ranking", () => {
    // Me answers every Riya message in 30s; Riya answers in 90s.
    // Sam fires two 5s replies, but has only ~2% of the messages.
    const entries: [number, string][] = [[0, "Me"]];
    let t = 0;
    entries.push([t + 5, "Sam"]);
    t += 5;
    entries.push([t + 90, "Riya"]);
    t += 90;
    for (let i = 0; i < 39; i++) {
      entries.push([t + 30, "Me"]);
      t += 30;
      entries.push([t + 90, "Riya"]);
      t += 90;
    }
    entries.push([t + 5, "Sam"]);

    const report = analyzeChat(chatFrom(lines(entries)), { year: 2025, me: "Me" });
    const sam = report.participants.find((p) => p.name === "Sam");
    // Sam is genuinely the quickest per participant stats…
    expect(sam?.medianReplyMs).toBe(5000);
    expect(sam?.share).toBeLessThan(0.05);
    // …but too small a presence to be crowned fastest replier.
    expect(report.connection.fastestReplier).toEqual({ name: "Me", medianMs: 30_000 });
    expect(report.connection.slowestReplier).toEqual({ name: "Riya", medianMs: 90_000 });
  });

  it("requires at least three reply samples, even at a healthy share", () => {
    // Dev shows up, replies once in 5s, then double-texts twice: one reply sample only.
    const entries: [number, string][] = [
      [0, "Me"],
      [90, "Riya"],
      [120, "Me"],
      [210, "Riya"],
      [240, "Me"],
      [330, "Riya"],
      [360, "Me"],
      [450, "Riya"],
      [455, "Dev"],
      [465, "Dev"],
      [475, "Dev"],
    ];
    const report = analyzeChat(chatFrom(lines(entries)), { year: 2025, me: "Me" });
    const dev = report.participants.find((p) => p.name === "Dev");
    expect(dev?.medianReplyMs).toBe(5000);
    expect(dev?.share).toBeGreaterThanOrEqual(0.05);
    expect(report.connection.fastestReplier).toEqual({ name: "Me", medianMs: 30_000 });
    expect(report.connection.slowestReplier).toEqual({ name: "Riya", medianMs: 90_000 });
  });

  it("returns null when nobody has enough replies to qualify", () => {
    const report = analyzeChat(
      chatFrom(
        lines([
          [0, "Me"],
          [60, "Riya"],
          [120, "Me"],
          [180, "Riya"],
        ]),
      ),
      { year: 2025, me: "Me" },
    );
    expect(report.participants.map((p) => p.medianReplyMs)).toEqual([60_000, 60_000]);
    expect(report.connection.fastestReplier).toBeNull();
    expect(report.connection.slowestReplier).toBeNull();
  });
});

describe("analyzeChat — what a saved report contains", () => {
  const BODY = "this whole sentence should never be persisted in the library";
  const chat = chatFrom(
    [
      "05/06/25, 9:00 AM - Me: good morning",
      "05/06/25, 9:01 AM - Riya: good morning",
      "05/06/25, 9:02 AM - Me: good morning",
      `05/06/25, 9:03 AM - Riya: ${BODY}`,
    ].join("\n"),
  );
  const report = analyzeChat(chat, { year: 2025, me: "Me" });

  it("keeps the chat title, participant names and the expression lists", () => {
    expect(report.title).toBe("Riya");
    expect(report.participants.map((p) => p.name)).toEqual(["Me", "Riya"]);
    expect(report.expression.topWords.length).toBeGreaterThan(0);
    // Phrases are kept verbatim, which is why the privacy copy names them.
    expect(report.expression.topPhrases).toContainEqual({ phrase: "good morning", count: 3 });
  });

  it("never keeps a whole message body", () => {
    expect(JSON.stringify(report)).not.toContain(BODY);
  });
});

describe("analyzeChat — spectator", () => {
  const chat = chatFrom(
    [
      "05/06/25, 9:00 AM - Riya: morning",
      "05/06/25, 9:01 AM - Riya: anyone there?",
    ].join("\n"),
  );
  const report = analyzeChat(chat, { year: 2025, me: null, spectator: true });

  it("records the spectator flag and no me name", () => {
    expect(report.spectator).toBe(true);
    expect(report.me).toBeNull();
  });

  it("counts every message as received and leaves reply stats empty", () => {
    expect(report.totals.sent).toBe(0);
    expect(report.totals.received).toBe(report.totals.messages);
    expect(report.connection.myMedianReplyMs).toBeNull();
    expect(report.participants.map((p) => p.name)).toEqual(["Riya"]);
  });

  it("gives the spectator archetype", () => {
    expect(report.archetype.id).toBe("spectator");
    expect(report.archetype.title).toBe("The Spectator");
  });

  it("ignores a guessed name when spectator is set", () => {
    const forced = analyzeChat(chat, { year: 2025, me: "Riya", spectator: true });
    expect(forced.me).toBeNull();
    expect(forced.totals.sent).toBe(0);
  });

  it("leaves normal reports without a spectator flag", () => {
    const normal = analyzeChat(chatFrom(ANDROID_MIXED), { year: 2025, me: "Me" });
    expect(normal.spectator).toBeUndefined();
    expect(normal.archetype.id).not.toBe("spectator");
  });
});
