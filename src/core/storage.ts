import type { StoryPicks, WrappedReport } from "./types";

/**
 * On-device library store. Only Wrapped Reports are written here — never whole
 * messages or chat files. A Report still carries chat-derived text: the chat
 * title, participant names, and the top words, phrases and emojis. IndexedDB is
 * used because it is local, origin-scoped, and never synced by this app.
 */

const DB_NAME = "whatstat";
const DB_VERSION = 1;
const STORE = "reports";

export interface SavedReport {
  id: string;
  savedAt: number;
  report: WrappedReport;
}

export function reportId(report: WrappedReport): string {
  return `${report.chatKey}::${report.year}`;
}

function canUseIdb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function listReports(): Promise<SavedReport[]> {
  if (!canUseIdb()) return [];
  try {
    const rows = await withStore<SavedReport[]>("readonly", (s) => s.getAll());
    return rows.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export async function saveReport(report: WrappedReport): Promise<SavedReport | null> {
  if (!canUseIdb()) return null;
  const entry: SavedReport = { id: reportId(report), savedAt: Date.now(), report };
  try {
    await withStore("readwrite", (s) => s.put(entry));
    return entry;
  } catch {
    return null;
  }
}

/** Saves the user's Expression picks onto an existing summary, keeping its savedAt order. */
export async function updatePicks(id: string, picks: StoryPicks): Promise<SavedReport | null> {
  if (!canUseIdb()) return null;
  const db = await openDb();
  try {
    return await new Promise<SavedReport | null>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      let updated: SavedReport | null = null;
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as SavedReport | undefined;
        if (!existing) {
          resolve(null);
          return;
        }
        updated = { ...existing, report: { ...existing.report, picks } };
        store.put(updated);
      };
      tx.oncomplete = () => resolve(updated);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function deleteReport(id: string): Promise<void> {
  if (!canUseIdb()) return;
  try {
    await withStore("readwrite", (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}

export async function clearAllReports(): Promise<void> {
  if (!canUseIdb()) return;
  try {
    await withStore("readwrite", (s) => s.clear());
  } catch {
    /* ignore */
  }
}

/** Ask the browser to keep this origin's data (best-effort, optional). */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
