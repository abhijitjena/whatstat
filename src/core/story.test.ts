import { describe, expect, it } from "vitest";
import { SPECTATOR_LABEL, analyzeChat } from "./analysis";
import { ingestOne } from "./ingest";
import { buildStoryCards, themeFor } from "./story";
import { ANDROID_MIXED, GROUP_CHAT, fileOf } from "@/test/fixtures";

describe("story builder", () => {
  const chat = ingestOne(fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED)).chats[0];
  const report = analyzeChat(chat, { year: 2025, me: "Me" });
  const cards = buildStoryCards(report);

  it("starts with a cover and ends with an outro", () => {
    expect(cards[0].kind).toBe("cover");
    expect(cards[0].big).toBe("11");
    expect(cards[0].label).toContain("2025");
    expect(cards[cards.length - 1].kind).toBe("outro");
  });

  it("has unique card ids and a known kind for each", () => {
    const ids = cards.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set([
      "cover",
      "stat",
      "split",
      "grid",
      "bars",
      "words",
      "emojis",
      "archetype",
      "outro",
    ]);
    for (const c of cards) expect(kinds.has(c.kind)).toBe(true);
  });

  it("builds a balance split whose shares add up", () => {
    const balance = cards.find((c) => c.id === "balance");
    expect(balance?.a?.label).toBe("You");
    expect(balance?.a?.value).toBe("6");
    expect(balance?.b?.value).toBe("5");
    expect((balance?.a?.share ?? 0) + (balance?.b?.share ?? 0)).toBeCloseTo(1, 6);
  });

  it("includes hour, month, word, emoji and archetype cards for this fixture", () => {
    const ids = cards.map((c) => c.id);
    expect(ids).toContain("hours");
    expect(ids).toContain("months");
    expect(ids).toContain("words");
    expect(ids).toContain("emojis");
    expect(ids).toContain("media");
    expect(ids).toContain("archetype");
    expect(cards.find((c) => c.id === "hours")?.items).toHaveLength(24);
    expect(cards.find((c) => c.id === "months")?.items).toHaveLength(12);
    expect(cards.find((c) => c.id === "archetype")?.title).toBe("The Photo Dumper");
  });

  it("uses the report picks for words and the caption phrase", () => {
    const picked = { ...report, picks: { words: ["line", "good"], phrases: ["good morning"] } };
    const words = buildStoryCards(picked).find((c) => c.id === "words");
    // Kept in the report's rank order, not the pick order.
    expect(words?.words?.map((w) => w.word)).toEqual(["good", "line"]);
    expect(words?.caption).toContain("good morning");
  });

  it("drops the words card when every word is deselected", () => {
    const none = { ...report, picks: { words: [], phrases: [] } };
    expect(buildStoryCards(none).find((c) => c.id === "words")).toBeUndefined();
  });

  it("falls back to a theme for unknown archetype ids", () => {
    expect(themeFor("nope")).toBe("solar");
  });
});

describe("story builder — spectator", () => {
  const SPECTATOR_CHAT = [
    "05/06/25, 9:00 AM - Riya: good morning",
    "05/06/25, 9:01 AM - Riya: good morning",
    "05/06/25, 9:02 AM - Riya: anyone there?",
    "05/06/25, 9:03 AM - Riya: image omitted",
  ].join("\n");
  const chat = ingestOne(fileOf("WhatsApp Chat with Riya.txt", SPECTATOR_CHAT)).chats[0];
  const report = analyzeChat(chat, { year: 2025, me: null, spectator: true });
  const cards = buildStoryCards(report);

  it("shows a spectator balance instead of a personal split", () => {
    const balance = cards.find((c) => c.id === "balance");
    expect(balance?.title).toBe("You watched from the sidelines");
    expect(balance?.a).toEqual({ label: SPECTATOR_LABEL, value: "0", share: 0 });
    expect(balance?.b?.label).toBe("Riya");
    expect(balance?.b?.value).toBe("4");
    expect(balance?.b?.share).toBe(1);
    expect(balance?.caption).toContain("didn’t send a message");
  });

  it("never reports the chat-wide median as the spectator’s own reply time", () => {
    const connection = cards.find((c) => c.id === "connection");
    expect(connection?.title).toBe("How you watched");
    const reply = connection?.grid?.find((g) => g.label === "Your reply time");
    expect(reply).toEqual({ label: "Your reply time", value: "None", hint: "no messages sent" });
    expect(connection?.caption ?? "").not.toMatch(/^Your longest quiet stretch/);
  });

  it("relabels chat-wide cards into the chat’s voice", () => {
    expect(cards.find((c) => c.id === "rhythm")?.title).toBe("The chat’s texting clock");
    expect(cards.find((c) => c.id === "words")?.title).toBe("Words the chat wore out");
    expect(cards.find((c) => c.id === "media")?.title).toBe("What they shared");
    expect(cards.find((c) => c.id === "months")?.caption).toContain("was the loudest month");
    expect(cards.find((c) => c.id === "words")?.caption ?? "").toContain("the chat said");
  });

  it("uses The Spectator archetype and keeps it out of personal stats", () => {
    const archetype = cards.find((c) => c.id === "archetype");
    expect(archetype?.title).toBe("The Spectator");
    expect(archetype?.subtitle).toBe("Here for the plot");
    expect(archetype?.grid?.[0]?.label).toBe("Messages in chat");
    expect(archetype?.skin).toBe("ink");
  });

  it("names everyone else in a group where the spectator never posted", () => {
    const group = ingestOne(fileOf("WhatsApp Chat with The Crew.txt", GROUP_CHAT)).chats[0];
    const groupCards = buildStoryCards(
      analyzeChat(group, { year: 2025, me: null, spectator: true }),
    );
    expect(groupCards.find((c) => c.id === "balance")?.b?.label).toBe("Everyone else");
    const leaderboard = groupCards.find((c) => c.id === "leaderboard");
    expect(leaderboard?.items?.some((i) => i.highlight)).toBe(false);
  });
});
