import { strToU8, zipSync } from "fflate";
import type { IngestFile } from "@/core/types";

export function fileOf(name: string, content: string): IngestFile {
  return { name, bytes: strToU8(content) };
}

/** Android-style export spanning 2024–2025 with the common quirks. */
export const ANDROID_MIXED = [
  "01/01/25, 8:00 AM - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.",
  "12/01/25, 9:00 AM - Me: Good morning! 😂😂",
  "12/01/25, 9:01 AM - Riya: Good morning ☀️",
  "12/01/25, 9:02 AM - Me: How are you",
  "12/01/25, 10:15 AM - Riya: <Media omitted>",
  "12/01/25, 10:16 AM - Me: image omitted",
  "12/01/25, 10:17 AM - Riya: audio omitted",
  "12/01/25, 10:18 AM - Me: sticker omitted",
  "12/01/25, 10:19 AM - Riya: This message was deleted",
  "13/01/25, 11:30 PM - Me: This message was deleted",
  "13/01/25, 11:31 PM - Me: line one",
  "line two continues here",
  "14/01/25, 8:00 AM - Riya: check https://example.com/test.",
  "01/03/24, 8:00 AM - Riya: Last year message",
].join("\n");

/** Android 12h clock with the narrow no-break space (U+202F) some devices emit. */
export const ANDROID_12H_NNBSP = [
  "05/06/25, 9:41\u202fPM - Me: hello there",
  "05/06/25, 9:42\u202fPM - Riya: hi!",
].join("\n");

/** iOS bracket format with seconds and direction marks. */
export const IOS_FIXTURE = [
  "\u200e[05/06/25, 9:41:12 PM] Me: hello there\u200e",
  "[05/06/25, 9:45:00 PM] Riya: image omitted",
  "[05/06/25, 9:46:30 PM] Me: see you",
].join("\n");

/** Month-first dates (US locale), unambiguous because of 25 in the month slot. */
export const US_MONTH_FIRST = [
  "1/25/25, 10:00 AM - Me: first",
  "2/26/25, 11:00 AM - Riya: second",
].join("\n");

/** Out-of-order export. */
export const OUT_OF_ORDER = [
  "05/06/25, 9:45 AM - Riya: later",
  "05/06/25, 9:40 AM - Me: earlier",
].join("\n");

export const GROUP_CHAT = [
  "05/06/25, 9:00 AM - Me: morning all",
  "05/06/25, 9:01 AM - Riya: morning",
  "05/06/25, 9:02 AM - Sam: gm",
  "05/06/25, 9:03 AM - Sam: how is everyone",
  "05/06/25, 9:04 AM - Me: good good",
].join("\n");

export function zipWithChat(files: Record<string, string>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(files)) entries[name] = strToU8(content);
  return zipSync(entries);
}
