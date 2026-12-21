import { ingest } from "@/core/ingest";
import type { Chat, IngestFile, IngestResult } from "@/core/types";

export const ACCEPTED_EXTENSIONS = [".txt", ".zip"];

export async function filesToIngestInputs(files: File[]): Promise<IngestFile[]> {
  return Promise.all(
    files.map(async (file) => ({
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  );
}

/** Reads the given files in memory and parses them into Chats. Nothing leaves the tab. */
export async function ingestFiles(files: File[]): Promise<IngestResult> {
  const inputs = await filesToIngestInputs(files);
  return ingest(inputs);
}

/**
 * Year preselected in the review step: the current calendar year when the chat
 * has messages in it (even while the year is still in progress), otherwise the
 * most recent year before it from the chat, otherwise the latest year present.
 */
export function defaultYear(chat: Chat): number | "all" {
  if (chat.years.length === 0) return "all";
  const current = new Date().getFullYear();
  if (chat.years.includes(current)) return current;
  const past = chat.years.filter((y) => y < current);
  if (past.length > 0) return Math.max(...past);
  return Math.max(...chat.years);
}
