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

export function PrivacyLedger({ compact = false }: { compact?: boolean }) {
  const ledger = useLedger();
  const clean = ledger.requests === 0;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`tag font-body whitespace-normal ${clean ? "" : "tag-pink"}`}
    >
      {clean
        ? compact
          ? "0 network requests"
          : "0 network requests since you arrived"
        : `Privacy ledger: ${ledger.requests} request${ledger.requests === 1 ? "" : "s"} attempted`}
    </span>
  );
}
