"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getLedgerSnapshot,
  installPrivacyLedger,
  subscribeLedger,
} from "@/lib/privacyLedger";

/** Installs the ledger patch as early as possible and renders nothing. */
export function LedgerProvider() {
  useEffect(() => {
    installPrivacyLedger();
  }, []);
  return null;
}

const EMPTY_SNAPSHOT = { installed: false, requests: 0, lastUrl: null as string | null };
const getServerSnapshot = () => EMPTY_SNAPSHOT;

export function useLedger() {
  return useSyncExternalStore(subscribeLedger, getLedgerSnapshot, getServerSnapshot);
}

/** What the counter does and does not observe; shown as the badge's tooltip. */
const LEDGER_SCOPE =
  "Counts fetch, XHR, WebSocket, EventSource and sendBeacon calls made by scripts on this page after it loaded. The page’s own asset requests are not counted.";

export function PrivacyLedger({ compact = false }: { compact?: boolean }) {
  const ledger = useLedger();
  const clean = ledger.requests === 0;

  return (
    <span
      role="status"
      aria-live="polite"
      title={LEDGER_SCOPE}
      className={`tag font-body whitespace-normal ${clean ? "" : "tag-pink"}`}
    >
      {clean
        ? compact
          ? "0 network requests since load"
          : "0 network requests attempted since this page loaded"
        : `Privacy ledger: ${ledger.requests} network request${ledger.requests === 1 ? "" : "s"} attempted since load`}
    </span>
  );
}
