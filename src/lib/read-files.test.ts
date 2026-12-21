import { describe, expect, it } from "vitest";
import type { Chat } from "@/core/types";
import { defaultYear } from "./read-files";

function chatWithYears(years: number[]): Chat {
  return {
    key: "k",
    title: "Riya",
    sourceName: "WhatsApp Chat with Riya.txt",
    platform: "android",
    messages: [],
    participants: ["Me", "Riya"],
    isGroup: false,
    firstTimestamp: 0,
    lastTimestamp: 0,
    years,
    warnings: [],
  };
}

describe("defaultYear", () => {
  const current = new Date().getFullYear();

  it("falls back to all time when the chat has no years", () => {
    expect(defaultYear(chatWithYears([]))).toBe("all");
  });

  it("picks the most recent past year when the chat has no current-year messages", () => {
    expect(defaultYear(chatWithYears([current - 3, current - 2, current - 1]))).toBe(current - 1);
  });

  it("keeps the current year when the chat has messages in it, even alongside older years", () => {
    expect(defaultYear(chatWithYears([current - 1, current]))).toBe(current);
    expect(defaultYear(chatWithYears([current - 2, current - 1, current]))).toBe(current);
  });

  it("keeps a lone current year", () => {
    expect(defaultYear(chatWithYears([current]))).toBe(current);
  });

  it("uses the latest year present when every year is in the future", () => {
    expect(defaultYear(chatWithYears([current + 1, current + 2]))).toBe(current + 2);
  });
});
