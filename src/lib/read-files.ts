import { ingest, MAX_CHAT_TEXT_BYTES, MAX_ZIP_BYTES } from "@/core/ingest";
import type { Chat, IngestFile, IngestResult, IngestWarning } from "@/core/types";

export const ACCEPTED_EXTENSIONS = [".txt", ".zip"];

/** Most files read from one drop. Any extras are skipped with a warning. */
export const MAX_FILES = 20;

function byteLimitFor(fileName: string): number {
  return /\.zip$/i.test(fileName) ? MAX_ZIP_BYTES : MAX_CHAT_TEXT_BYTES;
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * Reads the accepted files one at a time so one drop never buffers every file
 * at once. Files above the size cap are skipped before their bytes are read,
 * and a file that cannot be read is reported rather than aborting the batch.
 */
export async function filesToIngestInputs(
  files: File[],
): Promise<{ inputs: IngestFile[]; warnings: IngestWarning[] }> {
  const inputs: IngestFile[] = [];
  const warnings: IngestWarning[] = [];

  const extra = files.slice(MAX_FILES);
  if (extra.length > 0) {
    warnings.push({
      code: "too-many-files",
      message: `Only the first ${MAX_FILES} files are read at once.`,
      file: extra[0].name,
      count: extra.length,
    });
  }

  for (const file of files.slice(0, MAX_FILES)) {
    const limit = byteLimitFor(file.name);
    if (file.size > limit) {
      warnings.push({
        code: "too-large",
        message: `This file is larger than ${megabytes(limit)}, so it was skipped.`,
        file: file.name,
      });
      continue;
    }
    try {
      inputs.push({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
    } catch {
      warnings.push({
        code: "unreadable-file",
        message: "Could not read this file.",
        file: file.name,
      });
    }
  }

  return { inputs, warnings };
}

/** Reads the given files in memory and parses them into Chats. Nothing leaves the tab. */
export async function ingestFiles(files: File[]): Promise<IngestResult> {
  const { inputs, warnings } = await filesToIngestInputs(files);
  const result = ingest(inputs);
  return { chats: result.chats, warnings: [...warnings, ...result.warnings] };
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
