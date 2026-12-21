import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { MAX_CHAT_TEXT_BYTES, MAX_ZIP_BYTES, ingest, ingestOne, renameChat } from "./index";
import {
  ANDROID_12H_NNBSP,
  ANDROID_MIXED,
  GROUP_CHAT,
  IOS_FIXTURE,
  OUT_OF_ORDER,
  US_MONTH_FIRST,
  fileOf,
  zipWithChat,
  zipWithCompression,
  zipWithDeclaredSize,
} from "@/test/fixtures";

describe("ingest — Android format", () => {
  const result = ingestOne(fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED));
  const chat = result.chats[0];

  it("parses the title from the filename", () => {
    expect(chat.title).toBe("Riya");
  });

  it("normalizes senders and system messages", () => {
    expect(chat.participants).toEqual(["Riya", "Me"]);
    expect(chat.isGroup).toBe(false);
    const system = chat.messages.find((m) => m.kind === "system");
    expect(system?.sender).toBeNull();
    expect(system?.text).toContain("end-to-end encrypted");
  });

  it("classifies media, deletions, links and multiline messages", () => {
    const kinds = chat.messages.filter((m) => m.sender !== null).map((m) => m.kind);
    expect(kinds.filter((k) => k === "deleted")).toHaveLength(2);
    const media = chat.messages.filter((m) => m.kind === "media");
    expect(media.map((m) => m.mediaKind).sort()).toEqual(["audio", "image", "image", "sticker"]);
    const linkMsg = chat.messages.find((m) => m.links.length > 0);
    expect(linkMsg?.links).toEqual(["https://example.com/test"]);
    const multiline = chat.messages.find((m) => m.text.includes("line one"));
    expect(multiline?.text).toContain("line two continues here");
  });

  it("infers day-first dates and sorts chronologically across years", () => {
    expect(chat.years).toEqual([2024, 2025]);
    expect(new Date(chat.firstTimestamp).getFullYear()).toBe(2024);
    expect(new Date(chat.lastTimestamp).getFullYear()).toBe(2025);
    for (let i = 1; i < chat.messages.length; i++) {
      expect(chat.messages[i].timestamp).toBeGreaterThanOrEqual(chat.messages[i - 1].timestamp);
    }
  });

  it("produces the same chat key regardless of which year the messages are from", () => {
    const only2025 = ANDROID_MIXED.split("\n")
      .filter((l) => !l.includes("01/03/24"))
      .join("\n");
    const other = ingestOne(fileOf("WhatsApp Chat with Riya.txt", only2025)).chats[0];
    expect(other.key).toBe(chat.key);
  });
});

describe("ingest — meta notices and attachment variants", () => {
  const CHAT = [
    "10/02/25, 9:00 AM - Me: This message was edited",
    "10/02/25, 9:01 AM - Riya: IMG-20250210-WA0001.jpg (file attached)",
    "10/02/25, 9:02 AM - Me: PTT-20250210-WA0002.opus (file attached)",
    "10/02/25, 9:03 AM - Riya: image\u00a0omitted",
    "10/02/25, 9:04 AM - Me: <image omitted>",
    "10/02/25, 9:05 AM - Riya: real message",
    "10/02/25, 9:06 AM - Riya: Missed voice call",
    "10/02/25, 9:07 AM - Me: Message was deleted",
    "10/02/25, 9:08 AM - Riya: location: https://maps.google.com/?q=12.34,56.78",
  ].join("\n");
  const chat = ingestOne(fileOf("WhatsApp Chat with Riya.txt", CHAT)).chats[0];

  it("marks edit notices as meta, not conversation", () => {
    expect(chat.messages[0].kind).toBe("meta");
  });

  it("classifies (file attached) media and no-break-space placeholders", () => {
    expect(chat.messages[1]).toMatchObject({ kind: "media", mediaKind: "image" });
    expect(chat.messages[2]).toMatchObject({ kind: "media", mediaKind: "audio" });
    expect(chat.messages[3]).toMatchObject({ kind: "media", mediaKind: "image" });
    expect(chat.messages[4]).toMatchObject({ kind: "media", mediaKind: "image" });
    expect(chat.messages[5].kind).toBe("text");
  });

  it("treats call notices, 'Message was deleted' and location links as non-conversation", () => {
    expect(chat.messages[6].kind).toBe("meta");
    expect(chat.messages[7].kind).toBe("deleted");
    expect(chat.messages[8]).toMatchObject({ kind: "media", mediaKind: "location" });
  });

  it("classifies media placeholders that trail or sit inside a caption", () => {
    const CHAT2 = [
      "10/02/25, 9:00 AM - Me: sunset at the beach\nimage omitted",
      "10/02/25, 9:01 AM - Riya: selfie image omitted",
      "10/02/25, 9:02 AM - Me: voice note caption\nvoice message omitted",
    ].join("\n");
    const chat2 = ingestOne(fileOf("WhatsApp Chat with Riya.txt", CHAT2)).chats[0];
    expect(chat2.messages[0]).toMatchObject({ kind: "media", mediaKind: "image" });
    expect(chat2.messages[1]).toMatchObject({ kind: "media", mediaKind: "image" });
    expect(chat2.messages[2]).toMatchObject({ kind: "media", mediaKind: "audio" });
  });
});

describe("ingest — format variants", () => {
  it("handles 12-hour clocks with narrow no-break spaces", () => {
    const chat = ingestOne(fileOf("Chat with Riya.txt", ANDROID_12H_NNBSP)).chats[0];
    const dates = chat.messages.map((m) => new Date(m.timestamp));
    expect(dates[0].getHours()).toBe(21);
    expect(dates[0].getMinutes()).toBe(41);
    expect(chat.messages[1].sender).toBe("Riya");
  });

  it("parses iOS bracket timestamps with seconds and strips direction marks", () => {
    const chat = ingestOne(fileOf("WhatsApp Chat - Riya.txt", IOS_FIXTURE)).chats[0];
    expect(chat.platform).toBe("ios");
    expect(chat.messages).toHaveLength(3);
    expect(chat.messages[0].sender).toBe("Me");
    expect(chat.messages[0].text).toBe("hello there");
    expect(chat.messages[1].kind).toBe("media");
    expect(chat.messages[1].mediaKind).toBe("image");
    expect(new Date(chat.messages[0].timestamp).getSeconds()).toBe(12);
  });

  it("infers month-first dates from unambiguous values", () => {
    const chat = ingestOne(fileOf("Chat with Riya.txt", US_MONTH_FIRST)).chats[0];
    const first = new Date(chat.messages[0].timestamp);
    expect(first.getMonth()).toBe(0); // January 25, not 1 May
    expect(first.getDate()).toBe(25);
    expect(new Date(chat.messages[1].timestamp).getMonth()).toBe(1);
  });

  it("re-sorts out-of-order exports and warns", () => {
    const { chats, warnings } = ingestOne(fileOf("Chat with Riya.txt", OUT_OF_ORDER));
    expect(chats[0].messages.map((m) => m.sender)).toEqual(["Me", "Riya"]);
    expect(warnings.some((w) => w.code === "out-of-order")).toBe(true);
  });

  it("detects group chats", () => {
    const chat = ingestOne(fileOf("WhatsApp Chat with The Crew.txt", GROUP_CHAT)).chats[0];
    expect(chat.isGroup).toBe(true);
    expect(chat.participants).toEqual(["Me", "Riya", "Sam"]);
  });

  it("reads the chat text inside a ZIP and ignores media entries", () => {
    const zip = zipWithChat({
      "_chat.txt": ANDROID_MIXED,
      "IMG-20250112-WA0001.jpg": "not actually an image",
    });
    const chat = ingestOne({
      name: "WhatsApp Chat with Riya.zip",
      bytes: zip,
    }).chats[0];
    expect(chat.title).toBe("Riya");
    expect(chat.messages.length).toBeGreaterThan(5);
  });

  it("handles multiple files and reports empty/garbage files gracefully", () => {
    const result = ingest([
      fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED),
      fileOf("notes.txt", "just some random notes without any messages"),
      fileOf("empty.txt", ""),
    ]);
    expect(result.chats).toHaveLength(1);
    expect(result.warnings.some((w) => w.code === "empty")).toBe(true);
  });

  it("strips a leading ~ prefix from Android contact names", () => {
    const chat = ingestOne(
      fileOf("Chat with R.txt", "05/06/25, 9:00 AM - ~Riya: hi\n05/06/25, 9:01 AM - Me: hello"),
    ).chats[0];
    expect(chat.participants).toEqual(["Riya", "Me"]);
  });
});

describe("ingest — resource limits", () => {
  /** A stored (uncompressed) archive, so the entry's declared size is honoured. */
  const storedZip = (files: Record<string, string>) => {
    const entries: Record<string, Uint8Array> = {};
    for (const [name, content] of Object.entries(files)) entries[name] = strToU8(content);
    return zipSync(entries, { level: 0 });
  };

  it("refuses a ZIP whose chat text declares more than the cap, without inflating it", () => {
    const zip = zipWithDeclaredSize(
      storedZip({ "_chat.txt": ANDROID_MIXED }),
      "_chat.txt",
      MAX_CHAT_TEXT_BYTES + 1,
    );
    const result = ingestOne({ name: "WhatsApp Chat with Riya.zip", bytes: zip });
    expect(result.chats).toEqual([]);
    expect(result.warnings).toEqual([
      {
        code: "too-large",
        message: expect.stringContaining("32 MB"),
        file: "WhatsApp Chat with Riya.zip",
      },
    ]);
  });

  it("reports an oversized _chat.txt rather than falling back to another .txt in the archive", () => {
    const zip = zipWithDeclaredSize(
      storedZip({ "_chat.txt": ANDROID_MIXED, "notes.txt": "just some notes" }),
      "_chat.txt",
      MAX_CHAT_TEXT_BYTES + 1,
    );
    const result = ingestOne({ name: "export.zip", bytes: zip });
    expect(result.chats).toEqual([]);
    expect(result.warnings.map((w) => w.code)).toEqual(["too-large"]);
  });

  it("still prefers _chat.txt when the archive holds other text files too", () => {
    const zip = zipWithChat({ "notes.txt": "not a chat at all", "_chat.txt": ANDROID_MIXED });
    const chat = ingestOne({ name: "WhatsApp Chat with Riya.zip", bytes: zip }).chats[0];
    expect(chat.title).toBe("Riya");
    expect(chat.messages.length).toBeGreaterThan(5);
  });

  it("refuses a plain .txt above the cap", () => {
    const result = ingestOne({
      name: "WhatsApp Chat with Riya.txt",
      bytes: new Uint8Array(MAX_CHAT_TEXT_BYTES + 1),
    });
    expect(result.chats).toEqual([]);
    expect(result.warnings).toEqual([
      {
        code: "too-large",
        message: expect.stringContaining("32 MB"),
        file: "WhatsApp Chat with Riya.txt",
      },
    ]);
  });

  it("refuses a ZIP archive above the archive cap", () => {
    const bytes = new Uint8Array(MAX_ZIP_BYTES + 1);
    bytes[0] = 0x50; // "PK" — enough for ingest to treat it as a ZIP
    bytes[1] = 0x4b;
    const result = ingestOne({ name: "WhatsApp Chat with Riya.zip", bytes });
    expect(result.chats).toEqual([]);
    expect(result.warnings).toEqual([
      {
        code: "too-large",
        message: expect.stringContaining("200 MB"),
        file: "WhatsApp Chat with Riya.zip",
      },
    ]);
  });

  it("never decodes media entries, even ones fflate has no decoder for", () => {
    // In-order chat with no quirks, so a clean read produces no warnings at all.
    const chat = [
      "05/06/25, 9:00 AM - Me: morning",
      "05/06/25, 9:01 AM - Riya: morning!",
    ].join("\n");
    // LZMA (14) is a method fflate cannot inflate: if ingest tried to decode this
    // media entry, the whole archive would fail with an "unreadable-file" warning.
    const zip = zipWithCompression(
      storedZip({ "_chat.txt": chat, "IMG-20250112-WA0001.jpg": "not actually an image" }),
      "IMG-20250112-WA0001.jpg",
      14,
    );

    const result = ingestOne({ name: "WhatsApp Chat with Riya.zip", bytes: zip });
    expect(result.warnings).toEqual([]);
    expect(result.chats[0].title).toBe("Riya");
    expect(result.chats[0].messages.map((m) => m.text)).toEqual(["morning", "morning!"]);
  });

  it("still reports an empty ZIP with no text entry as no-chat-text", () => {
    const zip = zipWithChat({ "IMG-20250112-WA0001.jpg": "not actually an image" });
    const result = ingestOne({ name: "media-only.zip", bytes: zip });
    expect(result.warnings.map((w) => w.code)).toEqual(["no-chat-text"]);
  });
});

describe("ingest — chat titles", () => {
  it("treats _chat.txt and chat.txt as unnamed and flags the placeholder title", () => {
    for (const name of ["_chat.txt", "chat.txt", "WhatsApp Chat.txt"]) {
      const chat = ingestOne(fileOf(name, ANDROID_MIXED)).chats[0];
      expect(chat.titlePlaceholder).toBe(true);
    }
    expect(ingestOne(fileOf("_chat.txt", ANDROID_MIXED)).chats[0].title).toBe("chat");
    expect(ingestOne(fileOf("WhatsApp Chat.txt", ANDROID_MIXED)).chats[0].title).toBe(
      "WhatsApp Chat",
    );
  });

  it("does not flag a title that came from a real chat name", () => {
    const named = ingestOne(fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED)).chats[0];
    expect(named.title).toBe("Riya");
    expect(named.titlePlaceholder).toBe(false);

    const fromZip = ingestOne({
      name: "WhatsApp Chat with Riya.zip",
      bytes: zipWithChat({ "_chat.txt": ANDROID_MIXED }),
    }).chats[0];
    expect(fromZip.title).toBe("Riya");
    expect(fromZip.titlePlaceholder).toBe(false);
  });

  it("renames an unnamed chat and recomputes its key so it groups with named exports", () => {
    const unnamed = ingestOne(fileOf("_chat.txt", ANDROID_MIXED)).chats[0];
    const named = ingestOne(fileOf("WhatsApp Chat with Riya.txt", ANDROID_MIXED)).chats[0];

    const renamed = renameChat(unnamed, "  Riya  ");
    expect(renamed.title).toBe("Riya");
    expect(renamed.titlePlaceholder).toBe(false);
    expect(renamed.key).toBe(named.key);
    expect(renamed.key).not.toBe(unnamed.key);
  });

  it("leaves a chat unchanged when the new name is blank", () => {
    const unnamed = ingestOne(fileOf("_chat.txt", ANDROID_MIXED)).chats[0];
    expect(renameChat(unnamed, "   ")).toBe(unnamed);
  });
});
