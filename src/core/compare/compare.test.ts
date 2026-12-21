import { describe, expect, it } from "vitest";
import { analyzeChat } from "../analysis";
import { ingestOne } from "../ingest";
import { ANDROID_MIXED, GROUP_CHAT, fileOf } from "@/test/fixtures";
import { compareTwo, compareYears, groupByChat, libraryOverview, mediaTotal } from "./index";

const chat = ingestOne(fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED)).chats[0];
const groupChat = ingestOne(fileOf("WhatsApp Chat with The Crew.txt", GROUP_CHAT)).chats[0];
const reportA = analyzeChat(chat, { year: 2025, me: "Me" });
const reportB = analyzeChat(groupChat, { year: 2025, me: "Me" });
const reportAll = analyzeChat(chat, { year: "all", me: "Me" });

describe("compare module", () => {
  it("sums media across kinds", () => {
    expect(mediaTotal(reportA)).toBe(4);
    expect(mediaTotal(reportB)).toBe(0);
  });

  it("compares two chats row by row", () => {
    const cmp = compareTwo(reportA, reportB);
    expect(cmp.rows.find((r) => r.id === "messages")).toMatchObject({ a: 11, b: 5 });
    expect(cmp.winner).toBe("a");
    const emojiRow = cmp.rows.find((r) => r.id === "emojis");
    expect(emojiRow?.a).toBe(3);
    expect(cmp.rows.find((r) => r.id === "reply")?.prefer).toBe("lower");
  });

  it("produces year-over-year deltas for the same chat", () => {
    const yoy = compareYears(reportAll, reportA);
    expect(yoy.from).toBe("all");
    expect(yoy.to).toBe(2025);
    const messages = yoy.rows.find((r) => r.id === "messages");
    expect(messages?.from).toBe(12);
    expect(messages?.to).toBe(11);
    expect(messages?.deltaAbs).toBe(-1);
    expect(messages?.deltaPct).toBeCloseTo(-1 / 12, 5);
  });

  it("groups reports by chat key and sorts years", () => {
    const groups = groupByChat([reportA, reportAll, reportB]);
    expect(groups.size).toBe(2);
    expect(groups.get(chat.key)?.map((r) => r.year)).toEqual([2025, "all"]);
  });

  it("builds a library overview with aggregated totals", () => {
    const ov = libraryOverview([reportA, reportAll, reportB]);
    expect(ov).not.toBeNull();
    if (!ov) return;
    expect(ov.reportCount).toBe(3);
    expect(ov.chatCount).toBe(2);
    expect(ov.totalMessages).toBe(11 + 12 + 5);
    expect(ov.totalEmojis).toBe(3 + 3 + 0);
    expect(ov.byHour).toHaveLength(24);
    expect(ov.mostActive[0].messages).toBe(12);
    expect(ov.topEmojis[0]).toEqual({ emoji: "😂", count: 4 });
    expect(libraryOverview([])).toBeNull();
  });
});
