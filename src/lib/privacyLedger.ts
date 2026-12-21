/**
 * Privacy Ledger — a live counter of the outbound connection attempts the page
 * makes after load, across fetch, XHR, sendBeacon, WebSocket and EventSource.
 * The production CSP (`connect-src 'none'`) makes those same APIs fail; the
 * counter observes them and the CSP enforces them. It is not a network sniffer:
 * page-load assets, navigations, images, injected elements and form posts are
 * outside its scope.
 *
 * Must be installed as early as possible on the client.
 */

type Listener = () => void;

interface LedgerState {
  installed: boolean;
  requests: number;
  lastUrl: string | null;
}

// Replace the snapshot object on every change: useSyncExternalStore compares
// snapshots with Object.is, so mutating in place would never re-render the UI.
let state: LedgerState = { installed: false, requests: 0, lastUrl: null };
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function record(url: string) {
  state = { ...state, requests: state.requests + 1, lastUrl: url };
  emit();
}

/**
 * Next.js dev server keeps its own HMR socket at `/_next/hmr` and reconnects
 * it when the dev server restarts, the tab wakes, or the browser comes back
 * online. That socket is dev tooling, not app traffic, and does not exist in
 * the production static export (where the CSP also blocks every connection).
 * Ignore it in development so the ledger only counts what the app attempts.
 */
const DEV_HMR_URL = /\/_next\/hmr(?:\?|$)/;

function isDevHmrSocket(url: string): boolean {
  return process.env.NODE_ENV !== "production" && DEV_HMR_URL.test(url);
}

export function installPrivacyLedger(): void {
  if (typeof window === "undefined" || state.installed) return;
  state = { ...state, installed: true };

  try {
    const originalFetch = window.fetch.bind(window);
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      record(url);
      return originalFetch(input as RequestInfo, init);
    }) as typeof window.fetch;
  } catch {
    /* ignore */
  }

  try {
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;
    const urls = new WeakMap<XMLHttpRequest, string>();
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      urls.set(this, String(url));
      // @ts-expect-error variadic passthrough
      return originalOpen.call(this, method, url, ...rest);
    } as typeof XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.send = function (
      this: XMLHttpRequest,
      ...args: unknown[]
    ) {
      record(urls.get(this) ?? "XMLHttpRequest");
      // @ts-expect-error variadic passthrough
      return originalSend.apply(this, args);
    } as typeof XMLHttpRequest.prototype.send;
  } catch {
    /* ignore */
  }

  try {
    if (navigator.sendBeacon) {
      const original = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
        record(String(url));
        return original(url, data);
      };
    }
  } catch {
    /* ignore */
  }

  try {
    if (typeof WebSocket !== "undefined") {
      const OriginalWS = window.WebSocket;
      // Wrap without changing constructor identity semantics.
      window.WebSocket = class extends OriginalWS {
        constructor(url: string | URL, protocols?: string | string[]) {
          const href = String(url);
          if (!isDevHmrSocket(href)) record(href);
          super(url, protocols);
        }
      } as typeof WebSocket;
    }
  } catch {
    /* ignore */
  }

  try {
    if (typeof EventSource !== "undefined") {
      const OriginalES = window.EventSource;
      window.EventSource = class extends OriginalES {
        constructor(url: string | URL, init?: EventSourceInit) {
          record(String(url));
          super(url, init);
        }
      } as typeof EventSource;
    }
  } catch {
    /* ignore */
  }
}

export function subscribeLedger(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLedgerSnapshot(): LedgerState {
  // Stable between changes (same object reference) and a fresh object after
  // each change, as useSyncExternalStore requires.
  return state;
}
