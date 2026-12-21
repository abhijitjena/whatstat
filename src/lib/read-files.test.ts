import { describe, expect, it } from "vitest";
import { MAX_CHAT_TEXT_BYTES, MAX_ZIP_BYTES } from "@/core/ingest";
import type { Chat } from "@/core/types";
import { ANDROID_MIXED } from "@/test/fixtures";
import { MAX_FILES, defaultYear, filesToIngestInputs, ingestFiles } from "./read-files";

function chatWithYears(years: number[]): Chat {
  return {
    key: "k",
    title: "Riya",
    titlePlaceholder: false,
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

/** A File stand-in whose size is claimed without allocating the bytes. */
function sizedFile(name: string, size: number, onRead: () => void = () => {}): File {
  return {
    name,
    size,
    arrayBuffer: async () => {
      onRead();
      return new ArrayBuffer(0);
    },
  } as unknown as File;
}

describe("filesToIngestInputs", () => {
  it("reads a dropped chat file into ingest input", async () => {
    const file = new File([ANDROID_MIXED], "WhatsApp Chat with Riya.txt", { type: "text/plain" });
    const { inputs, warnings } = await filesToIngestInputs([file]);
    expect(warnings).toEqual([]);
    expect(inputs).toHaveLength(1);
    expect(inputs[0].name).toBe("WhatsApp Chat with Riya.txt");
    expect(new TextDecoder().decode(inputs[0].bytes)).toBe(ANDROID_MIXED);
  });

  it("skips files above the size cap without reading their bytes", async () => {
    let reads = 0;
    const count = () => {
      reads += 1;
    };
    const { inputs, warnings } = await filesToIngestInputs([
      sizedFile("huge.zip", MAX_ZIP_BYTES + 1, count),
      sizedFile("huge.txt", MAX_CHAT_TEXT_BYTES + 1, count),
    ]);
    expect(reads).toBe(0);
    expect(inputs).toEqual([]);
    expect(warnings.map((w) => w.code)).toEqual(["too-large", "too-large"]);
    expect(warnings[0].message).toContain("200 MB");
    expect(warnings[1].message).toContain("32 MB");
  });

  it("reads at most MAX_FILES from one drop and warns about the rest", async () => {
    let reads = 0;
    const count = () => {
      reads += 1;
    };
    const files = Array.from({ length: MAX_FILES + 3 }, (_, i) =>
      sizedFile(`chat-${i}.txt`, 1, count),
    );
    const { inputs, warnings } = await filesToIngestInputs(files);
    expect(reads).toBe(MAX_FILES);
    expect(inputs).toHaveLength(MAX_FILES);
    expect(warnings).toEqual([
      {
        code: "too-many-files",
        message: expect.stringContaining(String(MAX_FILES)),
        file: `chat-${MAX_FILES}.txt`,
        count: 3,
      },
    ]);
  });

  it("reads files one at a time", async () => {
    let inFlight = 0;
    let peak = 0;
    const slow = (name: string): File =>
      ({
        name,
        size: 1,
        arrayBuffer: async () => {
          inFlight += 1;
          peak = Math.max(peak, inFlight);
          await Promise.resolve();
          inFlight -= 1;
          return new ArrayBuffer(0);
        },
      }) as unknown as File;
    await filesToIngestInputs([slow("a.txt"), slow("b.txt"), slow("c.txt")]);
    expect(peak).toBe(1);
  });
});

describe("ingestFiles", () => {
  it("reports an unreadable file and still parses the others", async () => {
    const broken: File = {
      name: "broken.txt",
      size: 1,
      arrayBuffer: async () => {
        throw new Error("file moved");
      },
    } as unknown as File;
    const good = new File([ANDROID_MIXED], "WhatsApp Chat with Riya.txt");

    const result = await ingestFiles([broken, good]);
    expect(result.chats).toHaveLength(1);
    expect(result.chats[0].title).toBe("Riya");
    expect(result.warnings).toContainEqual({
      code: "unreadable-file",
      message: "Could not read this file.",
      file: "broken.txt",
    });
  });
});
