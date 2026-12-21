import { unzipSync } from "fflate";
import type {
  Chat,
  IngestFile,
  IngestResult,
  IngestWarning,
  MediaKind,
  Message,
  Platform,
} from "../types";

/**
 * Largest chat text accepted: raw .txt bytes, or the declared uncompressed size
 * of the text entry inside a ZIP. Bigger inputs are refused with a warning
 * instead of being buffered or inflated.
 */
export const MAX_CHAT_TEXT_BYTES = 32 * 1024 * 1024;

/**
 * Largest ZIP archive accepted, in compressed bytes. WhatsApp's "include media"
 * exports run to hundreds of megabytes, so this is a ceiling on what one drop
 * may hand to the browser at once.
 */
export const MAX_ZIP_BYTES = 200 * 1024 * 1024;

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * Ingest module — the only place that knows WhatsApp's raw export formats.
 *
 * Accepts .txt files or .zip archives. Only the chat text is ever decompressed:
 * every other entry (media, stickers, voice notes) stays compressed and
 * untouched, and an archive whose text entry is above MAX_CHAT_TEXT_BYTES is
 * skipped before it is inflated. Returns normalized Chats sorted
 * chronologically, plus warnings for anything surprising.
 */
export function ingest(files: IngestFile[]): IngestResult {
  const chats: Chat[] = [];
  const warnings: IngestWarning[] = [];

  for (const file of files) {
    const result = ingestOne(file);
    warnings.push(...result.warnings);
    chats.push(...result.chats);
  }

  return { chats, warnings };
}

export function ingestOne(file: IngestFile): IngestResult {
  const warnings: IngestWarning[] = [];
  let text: string | null = null;
  let titleFromZip: string | null = null;

  const isZip =
    file.bytes.length > 4 && file.bytes[0] === 0x50 && file.bytes[1] === 0x4b;

  if (isZip) {
    if (file.bytes.length > MAX_ZIP_BYTES) {
      warnings.push({
        code: "too-large",
        message: `This ZIP is larger than ${megabytes(MAX_ZIP_BYTES)}, so it was skipped.`,
        file: file.name,
      });
      return { chats: [], warnings };
    }
    try {
      const entry = extractZipChatText(file.bytes);
      if (!entry.bytes) {
        warnings.push(
          entry.oversized
            ? {
                code: "too-large",
                message: `The chat text inside this ZIP is larger than ${megabytes(
                  MAX_CHAT_TEXT_BYTES,
                )}, so it was skipped.`,
                file: file.name,
              }
            : {
                code: "no-chat-text",
                message: "This ZIP has no chat text file inside it.",
                file: file.name,
              },
        );
        return { chats: [], warnings };
      }
      text = new TextDecoder("utf-8").decode(entry.bytes);
      titleFromZip = file.name;
    } catch {
      warnings.push({
        code: "unreadable-file",
        message: "Could not read this ZIP file.",
        file: file.name,
      });
      return { chats: [], warnings };
    }
  } else {
    if (file.bytes.length > MAX_CHAT_TEXT_BYTES) {
      warnings.push({
        code: "too-large",
        message: `This chat file is larger than ${megabytes(MAX_CHAT_TEXT_BYTES)}, so it was skipped.`,
        file: file.name,
      });
      return { chats: [], warnings };
    }
    text = new TextDecoder("utf-8").decode(file.bytes);
  }

  const parsed = parseChatText(text, file.name, titleFromZip);
  warnings.push(...parsed.warnings);
  return { chats: parsed.chats, warnings };
}

interface ZipTextEntry {
  bytes: Uint8Array | null;
  /** True when a chat text entry exists but is above MAX_CHAT_TEXT_BYTES. */
  oversized: boolean;
}

/**
 * Pulls the one entry ingest needs out of a ZIP. WhatsApp names it `_chat.txt`,
 * so that name wins when present; otherwise the first `.txt` entry is used.
 */
function extractZipChatText(bytes: Uint8Array): ZipTextEntry {
  const preferred = unzipTextEntry(bytes, /(^|\/)_chat\.txt$/i);
  if (preferred.bytes || preferred.oversized) return preferred;
  return unzipTextEntry(bytes, /\.txt$/i);
}

/**
 * Decompresses at most one matching entry. The filter runs before fflate
 * allocates or inflates an entry, so media entries — and any text entry larger
 * than MAX_CHAT_TEXT_BYTES — never reach memory. (fflate still rejects an
 * archive outright if any entry declares an impossible compression ratio, which
 * surfaces as the caller's "unreadable ZIP" warning.)
 */
function unzipTextEntry(bytes: Uint8Array, namePattern: RegExp): ZipTextEntry {
  const picked: string[] = [];
  let oversized = false;
  const entries = unzipSync(bytes, {
    filter: (info) => {
      if (!namePattern.test(info.name)) return false;
      if (info.originalSize > MAX_CHAT_TEXT_BYTES) {
        oversized = true;
        return false;
      }
      // Ingest only ever reads one text entry, so never inflate a second one.
      if (picked.length > 0) return false;
      picked.push(info.name);
      return true;
    },
  });
  const name = picked[0];
  return { bytes: name === undefined ? null : entries[name], oversized };
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

const ANDROID_LINE =
  /^(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\s*-\s?(.*)$/;

const IOS_LINE =
  /^\[(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\]\s?(.*)$/;

interface RawHit {
  g1: string;
  g2: string;
  g3: string;
  hour: string;
  minute: string;
  second: string | null;
  ampm: string | null;
  rest: string;
  platform: Platform;
  continuation: string[];
}

const DIRECTIONAL_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\uFEFF]/g;

interface ParsedChats {
  chats: Chat[];
  warnings: IngestWarning[];
}

function parseChatText(
  raw: string,
  sourceName: string,
  titleFromZip: string | null,
): ParsedChats {
  const warnings: IngestWarning[] = [];
  const text = raw.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/);

  const hits: RawHit[] = [];
  let unrecognized = 0;

  for (const rawLine of lines) {
    const line = rawLine.replace(DIRECTIONAL_MARKS, "");
    const android = ANDROID_LINE.exec(line);
    const ios = android ? null : IOS_LINE.exec(line);
    const m = android ?? ios;
    if (m) {
      hits.push({
        g1: m[1],
        g2: m[2],
        g3: m[3],
        hour: m[4],
        minute: m[5],
        second: m[6] ?? null,
        ampm: m[7] ?? null,
        rest: (m[8] ?? "").replace(DIRECTIONAL_MARKS, ""),
        platform: android ? "android" : "ios",
        continuation: [],
      });
    } else if (hits.length > 0) {
      hits[hits.length - 1].continuation.push(line);
    } else if (line.trim() !== "") {
      unrecognized++;
    }
  }

  if (hits.length === 0) {
    warnings.push({
      code: "empty",
      message: "No WhatsApp messages were found in this file.",
      file: sourceName,
    });
    return { chats: [], warnings };
  }

  if (unrecognized > 0) {
    warnings.push({
      code: "unrecognized-lines",
      message: "Some lines before the first message were skipped.",
      file: sourceName,
      count: unrecognized,
    });
  }

  // Infer date order across the whole file: day-first vs month-first vs year-first.
  let yearFirst = false;
  let dayFirst: boolean | null = null;
  for (const h of hits) {
    if (h.g1.length === 4) {
      yearFirst = true;
      break;
    }
  }
  if (!yearFirst) {
    for (const h of hits) {
      const a = Number(h.g1);
      const b = Number(h.g2);
      if (a > 12) {
        dayFirst = true;
        break;
      }
      if (b > 12) {
        dayFirst = false;
        break;
      }
    }
  }
  if (dayFirst === null) dayFirst = true;

  const timestampOf = (h: RawHit): number | null => {
    let year: number;
    let month: number;
    let day: number;
    if (yearFirst) {
      year = Number(h.g1);
      month = Number(h.g2);
      day = Number(h.g3);
    } else {
      year = Number(h.g3);
      if (h.g3.length <= 2) year = year < 70 ? 2000 + year : 1900 + year;
      if (dayFirst) {
        day = Number(h.g1);
        month = Number(h.g2);
      } else {
        month = Number(h.g1);
        day = Number(h.g2);
      }
    }
    let hour = Number(h.hour);
    const minute = Number(h.minute);
    const second = h.second ? Number(h.second) : 0;
    const ampm = h.ampm?.replace(/[.\s]/g, "").toLowerCase();
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
      return null;
    }
    return new Date(year, month - 1, day, hour, minute, second).getTime();
  };

  const messages: Message[] = [];
  let badDates = 0;

  for (const h of hits) {
    const timestamp = timestampOf(h);
    if (timestamp === null || Number.isNaN(timestamp)) {
      badDates++;
      continue;
    }
    let rest = h.rest;
    if (h.continuation.length > 0) {
      rest = [rest, ...h.continuation].join("\n");
    }
    messages.push(normalizeMessage(timestamp, rest));
  }

  if (badDates > 0) {
    warnings.push({
      code: "unrecognized-lines",
      message: "Some messages had an unreadable date and were skipped.",
      file: sourceName,
      count: badDates,
    });
  }

  if (messages.length === 0) {
    warnings.push({
      code: "empty",
      message: "No readable messages were found in this file.",
      file: sourceName,
    });
    return { chats: [], warnings };
  }

  // Repair chronological order (WhatsApp exports are sometimes out of order).
  let outOfOrder = false;
  for (let i = 1; i < messages.length; i++) {
    if (messages[i].timestamp < messages[i - 1].timestamp) {
      outOfOrder = true;
      break;
    }
  }
  if (outOfOrder) {
    messages.sort((a, b) => a.timestamp - b.timestamp);
    warnings.push({
      code: "out-of-order",
      message: "Messages were out of order in the export; re-sorted by time.",
      file: sourceName,
    });
  }

  const participants = [
    ...new Set(
      messages
        .map((m) => m.sender)
        .filter((s): s is string => s !== null && s.length > 0),
    ),
  ];

  const { title, placeholder: titlePlaceholder } = deriveTitle(sourceName, titleFromZip);
  const years = [
    ...new Set(messages.map((m) => new Date(m.timestamp).getFullYear())),
  ].sort((a, b) => a - b);

  const chat: Chat = {
    key: chatKey(title, participants),
    title,
    titlePlaceholder,
    sourceName,
    platform: hits[0].platform,
    messages,
    participants,
    isGroup: participants.length > 2,
    firstTimestamp: messages[0].timestamp,
    lastTimestamp: messages[messages.length - 1].timestamp,
    years,
    warnings,
  };

  return { chats: [chat], warnings };
}

const SENDER_PREFIX = /^([^\n:]{1,80}?): ([\s\S]*)$/;

function normalizeMessage(timestamp: number, rest: string): Message {
  const senderMatch = SENDER_PREFIX.exec(rest);
  let sender: string | null = null;
  // Some exports put no-break spaces inside placeholders ("image omitted"); treat them as spaces.
  let text = rest.replace(/[\u00a0\u202f\u2007]/g, " ");

  if (senderMatch) {
    sender = senderMatch[1].trim().replace(/^~/, "");
    text = senderMatch[2].replace(/[\u00a0\u202f\u2007]/g, " ");
  }

  const links = extractLinks(text);

  if (sender === null) {
    return { timestamp, sender: null, text, kind: "system", links };
  }

  if (/^(?:this message was deleted|message was deleted|you deleted this message)[\s.!…]*$/i.test(text.trim())) {
    return { timestamp, sender, text, kind: "deleted", links };
  }

  // App annotations that ride in a sender slot ("Riya: This message was edited"): not conversation.
  if (META_LINE.test(text.trim())) {
    return { timestamp, sender, text, kind: "meta", links };
  }

  const mediaKind = classifyMedia(text);
  if (mediaKind) {
    return { timestamp, sender, text, kind: "media", mediaKind, links };
  }

  return { timestamp, sender, text, kind: "text", links };
}

const META_LINE =
  /^(?:this message was edited|message was edited|you edited this message|edited this message|missed (?:group )?(?:voice|video) call)[\s.!…]*$/i;

// Placeholders are matched anywhere in the body: WhatsApp puts the caption around them
// ("image omitted\ncaption", "caption\nimage omitted", or inline), not only at the start.
const MEDIA_PATTERNS: [MediaKind, RegExp][] = [
  ["image", /(?:<\s*)?(?:media omitted|(?:image|photo) omitted)(?:\s*>)?/i],
  ["video", /(?:<\s*)?video omitted(?:\s*>)?/i],
  ["audio", /(?:<\s*)?(?:audio|voice message) omitted(?:\s*>)?/i],
  ["sticker", /(?:<\s*)?sticker omitted(?:\s*>)?/i],
  ["gif", /(?:<\s*)?gif omitted(?:\s*>)?/i],
  ["document", /(?:<\s*)?document omitted(?:\s*>)?/i],
  ["contact", /(?:<\s*)?contact card omitted(?:\s*>)?/i],
  ["location", /(?:<\s*)?location omitted(?:\s*>)?/i],
  ["poll", /(?:<\s*)?poll omitted(?:\s*>)?/i],
];

function classifyMedia(text: string): MediaKind | null {
  for (const [kind, re] of MEDIA_PATTERNS) {
    if (re.test(text)) return kind;
  }
  // iOS writes locations as a maps link rather than a "location omitted" placeholder.
  if (/\blocation:\s*https?:\/\//i.test(text)) return "location";
  const attached = /<\s*attached:\s*([^>]+)>/i.exec(text);
  if (attached) {
    const name = attached[1].toUpperCase();
    if (name.includes("STICKER")) return "sticker";
    if (name.includes("PHOTO")) return "image";
    if (name.includes("VIDEO")) return "video";
    if (name.includes("PTT") || name.includes("AUDIO")) return "audio";
    if (name.includes("GIF")) return "gif";
    if (name.includes("VCARD")) return "contact";
    if (name.includes("LOCATION")) return "location";
    return "document";
  }
  // Android exports with media write attachments as "IMG-….jpg (file attached)" and friends.
  const fileAttached = /([A-Za-z0-9._-]+) \(file attached\)/i.exec(text);
  if (fileAttached) {
    const name = fileAttached[1].toUpperCase();
    if (name.startsWith("STK-") || name.includes("STICKER")) return "sticker";
    if (name.startsWith("PTT-") || name.startsWith("AUD-") || name.includes("AUDIO")) return "audio";
    if (/\.GIF$/.test(name)) return "gif";
    if (name.startsWith("IMG-") || /\.(?:JPE?G|PNG|WEBP)$/.test(name)) return "image";
    if (name.startsWith("VID-") || /\.(?:MP4|MOV|3GP)$/.test(name)) return "video";
    if (name.startsWith("DOC-") || /\.(?:PDF|DOCX?|XLSX?|PPTX?|TXT)$/.test(name)) return "document";
    if (/\.VCF$/.test(name)) return "contact";
    return "document";
  }
  return null;
}

function extractLinks(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"']+/g);
  if (!found) return [];
  return found.map((l) => l.replace(/[).,;:!?]+$/, ""));
}

interface DerivedTitle {
  title: string;
  /** True when the file carried no chat name (e.g. `_chat.txt`) and `title` is a fallback. */
  placeholder: boolean;
}

/** Titles that are really "the file had no name": `_chat.txt`, `chat.txt`, `WhatsApp Chat.txt`. */
const PLACEHOLDER_TITLE = /^(?:whatsapp\s+)?chat$/i;

function deriveTitle(sourceName: string, titleFromZip: string | null): DerivedTitle {
  const baseOf = (n: string) =>
    n
      .split(/[\\/]/)
      .pop()!
      .replace(/\.(txt|zip)$/i, "");

  let base = baseOf(sourceName);
  if (/^_?chat$/i.test(base) && titleFromZip) base = baseOf(titleFromZip);

  const cleaned = base
    .replace(/^WhatsApp Chat with\s+/i, "")
    .replace(/^WhatsApp Chat\s*[-–—]\s*/i, "")
    .replace(/^WhatsApp Chat\s+/i, "")
    .replace(/_/g, " ")
    .trim();

  const title = cleaned || base || "WhatsApp chat";
  return { title, placeholder: PLACEHOLDER_TITLE.test(title) };
}

function hashString(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

function chatKey(title: string, participants: string[]): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `${slug || "chat"}-${hashString([title, ...participants.slice().sort()].join("|"))}`;
}

/**
 * Retitles a Chat — used when the export arrived as `_chat.txt` and the user names
 * it in the review step. The key is recomputed from the new title so the report
 * groups with, and compares against, exports that carried the same name.
 */
export function renameChat(chat: Chat, title: string): Chat {
  const next = title.trim();
  if (!next) return chat;
  return {
    ...chat,
    title: next,
    titlePlaceholder: false,
    key: chatKey(next, chat.participants),
  };
}
