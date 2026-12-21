import { describe, expect, it } from "vitest";
import { analyzeChat } from "./analysis";
import { ingestOne } from "./ingest";
import { buildStoryCards, themeFor } from "./story";
import { ANDROID_MIXED, fileOf } from "@/test/fixtures";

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
