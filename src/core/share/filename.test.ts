import { describe, expect, it } from "vitest";
import { MAX_CHAT_NAME_LENGTH, safeFileName, shareCardFileName } from "./filename";

const WINDOWS_FORBIDDEN = /[\\/:*?"<>|]/;

describe("share card export file names", () => {
  it("prefixes the chat name and includes the year, card and format", () => {
    expect(
      shareCardFileName({ title: "Riya", year: 2025, card: "rhythm", format: "story" }),
    ).toBe("whatstat-riya-2025-rhythm-story.png");
  });

  it("labels an all-time wrapped as all-time", () => {
    expect(
      shareCardFileName({ title: "The Crew", year: "all", card: "cover", format: "poster" }),
    ).toBe("whatstat-the-crew-all-time-cover-poster.png");
  });

  it("keeps different chats and years apart", () => {
    const names = [
      shareCardFileName({ title: "Riya", year: 2024, card: "cover", format: "story" }),
      shareCardFileName({ title: "Riya", year: 2025, card: "cover", format: "story" }),
      shareCardFileName({ title: "Riya", year: "all", card: "cover", format: "story" }),
      shareCardFileName({ title: "Arjun", year: 2025, card: "cover", format: "story" }),
    ];
    expect(new Set(names).size).toBe(names.length);
  });

  it("sanitises punctuation and emoji out of the chat name", () => {
    expect(
      shareCardFileName({ title: "The Crew ❤️", year: 2025, card: "cover", format: "square" }),
    ).toBe("whatstat-the-crew-2025-cover-square.png");
    expect(
      shareCardFileName({ title: "  A / B: C?  ", year: 2025, card: "rhythm", format: "story" }),
    ).toBe("whatstat-a-b-c-2025-rhythm-story.png");
  });

  it("keeps non-Latin chat names readable", () => {
    expect(
      shareCardFileName({ title: "परिवार", year: 2025, card: "cover", format: "story" }),
    ).toBe("whatstat-परिवार-2025-cover-story.png");
    expect(
      shareCardFileName({ title: "Café Crème", year: 2025, card: "cover", format: "story" }),
    ).toBe("whatstat-café-crème-2025-cover-story.png");
    expect(
      shareCardFileName({ title: "家族", year: 2025, card: "cover", format: "story" }),
    ).toBe("whatstat-家族-2025-cover-story.png");
  });

  it("falls back to 'chat' when the title has no letters or digits", () => {
    expect(shareCardFileName({ title: "❤️🔥", year: 2025, card: "rhythm", format: "story" })).toBe(
      "whatstat-chat-2025-rhythm-story.png",
    );
    expect(shareCardFileName({ title: "", year: 2025, card: "rhythm", format: "story" })).toBe(
      "whatstat-chat-2025-rhythm-story.png",
    );
  });

  it("never emits filesystem-forbidden characters", () => {
    const nasty = [
      "../../etc/passwd",
      'a\\b:c*d?e"f<g>h|i',
      "chat\u0000name",
      "line\nbreak",
    ];
    for (const title of nasty) {
      const name = shareCardFileName({ title, year: 2025, card: "rhythm", format: "story" });
      expect(WINDOWS_FORBIDDEN.test(name)).toBe(false);
      expect(name).toMatch(/^whatstat-[a-z0-9\p{L}\p{N}\p{M}-]+\.png$/u);
      expect(name.endsWith("-2025-rhythm-story.png")).toBe(true);
    }
  });

  it("truncates very long chat names without leaving a trailing dash", () => {
    const long = "a".repeat(120);
    const name = shareCardFileName({ title: long, year: 2025, card: "cover", format: "story" });
    const core = name.replace(/^whatstat-/, "").replace(/-2025-cover-story\.png$/, "");
    expect(Array.from(core).length).toBe(MAX_CHAT_NAME_LENGTH);
    expect(name).toBe(`whatstat-${"a".repeat(MAX_CHAT_NAME_LENGTH)}-2025-cover-story.png`);

    const wordy = "word ".repeat(40);
    const second = shareCardFileName({ title: wordy, year: 2025, card: "cover", format: "story" });
    expect(second).not.toContain("--");
    expect(second.endsWith("-2025-cover-story.png")).toBe(true);
  });

  it("joins generic parts safely", () => {
    expect(safeFileName(["Foo", "Bar Baz"])).toBe("foo-bar-baz");
    expect(safeFileName(["", "!!!", "  "])).toBe("whatstat");
  });
});
