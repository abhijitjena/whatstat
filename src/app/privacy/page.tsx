import { PrivacyLedger } from "@/components/PrivacyLedger";
import { AfterglowField } from "@/components/AfterglowField";
import { Reveal } from "@/components/motion/Reveal";
import { STORED_FIELDS } from "@/lib/privacyCopy";

export const metadata = {
  title: "Privacy | Whatstat",
  description:
    "Whatstat computes everything on your device. No server, no uploads, no analytics, enforced by architecture.",
};

export default function PrivacyPage() {
  return (
    <>
      <section className="grain relative overflow-hidden border-b border-rule">
        <AfterglowField className="opacity-55" />
        <div className="wrap relative z-10 py-12 sm:py-16">
          <Reveal>
            <h1>Nothing leaves this device.</h1>
          </Reveal>
          <Reveal delay={0.06}>
          <p className="mt-4 max-w-[65ch] text-base leading-relaxed font-semibold text-ink-2">
            Whatstat has no server that could receive your messages, no database to store them in,
            and no third-party scripts that could read them. Everything is designed so that “we do
            not collect your data” is a fact about the architecture, not a promise you have to
            trust.
          </p>
          </Reveal>
          <div className="mt-5">
            <PrivacyLedger />
          </div>
        </div>
      </section>

      <div className="wrap py-12 sm:py-16">
        <section aria-labelledby="flow-heading">
          <h2 id="flow-heading">What happens when you drop a file</h2>
          <ol className="mt-6 border-t border-rule-strong">
            {[
              [
                "Your browser reads the file",
                "The text file or ZIP entry is decoded in memory in this tab. More than one file can be read at once; each becomes one chat.",
              ],
              [
                "Parsing and analysis run locally",
                "Format detection, timestamp repair, message normalization, statistics, and your archetype are computed by JavaScript running in this page.",
              ],
              [
                "You confirm who You are and which year the Wrapped covers",
                "This happens after parsing. Nothing is sent anywhere to do it.",
              ],
              [
                "The summary is saved on this device",
                `By default the derived Wrapped Report is stored in your browser’s IndexedDB so your library survives a refresh. It holds the ${STORED_FIELDS}, plus the story words and phrases you chose. Whole messages are never stored.`,
              ],
              [
                "Share images are rendered on device",
                "Story, square and poster PNGs are drawn on a canvas in this tab. When you share, your operating system’s share sheet takes the file directly. Whatstat never uploads it.",
              ],
            ].map(([title, body], i) => (
              <li
                key={title}
                className="grid grid-cols-[auto_1fr] gap-4 border-b border-rule py-5"
              >
                <span className="font-display flex h-10 w-10 items-center justify-center rounded-full bg-acid text-base leading-none text-deep">
                  {i + 1}
                </span>
                <div>
                  <h3>{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed font-semibold text-ink-2">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="leaves-heading" className="mt-16">
          <h2 id="leaves-heading">What leaves your device: none of your chat</h2>
          <dl className="mt-6 border-t border-rule-strong">
            {[
              [
                "CSP blocks outbound connections",
                "In production every page ships a Content-Security-Policy with connect-src set to none, so your browser refuses fetch, XHR, WebSocket, EventSource and beacon requests from this page. The only requests this site makes are for its own HTML, CSS, JavaScript and fonts; nothing is loaded from another origin. connect-src does not govern page navigations, and this site never navigates you elsewhere.",
              ],
              [
                "Privacy ledger",
                "A small counter wraps fetch, XHR, WebSocket, EventSource and sendBeacon as soon as the page loads and reports how many connection attempts the page has made since. It does not see the page-load requests themselves, nor navigations, images or injected elements — the CSP is what restricts those. It stays at zero. Check it yourself in DevTools → Network.",
              ],
              [
                "No analytics, no cookies",
                "No Google Analytics, no Vercel Analytics, no Sentry, no pixels, no cookies, no fingerprinting, no ads. There is nothing to consent to.",
              ],
              [
                "No third-party runtime assets",
                "Fonts are self-hosted at build time. Scripts and styles come from this site only. No CDNs, no external images.",
              ],
              [
                "No accounts",
                "You never log in, and we never ask for a phone number or email.",
              ],
              [
                "Works offline",
                "After the page loads, turn off your connection and everything still works: parsing, analysis, the library, and PNG rendering.",
              ],
            ].map(([term, desc]) => (
              <div
                key={term}
                className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[minmax(0,18rem)_1fr] sm:gap-8"
              >
                <dt className="font-bold">{term}</dt>
                <dd className="text-sm leading-relaxed font-semibold text-ink-2">{desc}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 max-w-[68ch] text-sm leading-relaxed font-semibold text-muted">
            Static hosting providers see the requests for the page and its files, as any website
            does. Those requests contain no chat data. Open DevTools → Network, then drop a file in:
            no new request appears.
          </p>
        </section>

        <section aria-labelledby="stored-heading" className="mt-16">
          <h2 id="stored-heading">What is stored, and how to erase it</h2>
          <p className="mt-4 max-w-[68ch] text-sm leading-relaxed font-semibold text-ink-2">
            Wrapped Reports are stored by default in IndexedDB under this site’s origin so your
            library, year-over-year comparisons and chat comparisons survive a refresh. A Report
            holds the {STORED_FIELDS}, plus the name you picked as you (or that you’re spectating)
            and the story picks you saved. Raw message text is discarded from memory when the tab
            closes and is never written to storage.
          </p>
          <dl className="mt-6 border-t border-rule-strong">
            {[
              [
                "Delete one chat-year",
                "Open your library and use Delete next to any saved report.",
              ],
              [
                "Reset everything",
                "The library’s Reset all data button clears the whole on-device store in one tap after a confirmation.",
              ],
              [
                "Clear the whole origin",
                "Your browser’s site data settings for this domain also remove IndexedDB, exactly as for any site.",
              ],
            ].map(([term, desc]) => (
              <div
                key={term}
                className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[minmax(0,18rem)_1fr] sm:gap-8"
              >
                <dt className="font-bold">{term}</dt>
                <dd className="text-sm leading-relaxed font-semibold text-ink-2">{desc}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 max-w-[68ch] text-sm leading-relaxed font-semibold text-muted">
            Nothing is stored in cookies or localStorage. There is no cross-site tracking state.
            Exported PNGs go wherever you save or share them, under your control.
          </p>
        </section>

        <section aria-labelledby="not-heading" className="mt-16">
          <h2 id="not-heading">Honest limits and disclosures</h2>
          <ul className="mt-5 max-w-[68ch] space-y-3 text-sm leading-relaxed font-semibold text-ink-2">
            <li>
              Whatstat is an independent project, not affiliated with or endorsed by WhatsApp or
              Meta. “WhatsApp” is a trademark of Meta Platforms, Inc.
            </li>
            <li>
              You export your chat yourself with WhatsApp’s Export chat feature. There is no
              official API for personal chat history, and we do not use unofficial ones.
            </li>
            <li>
              Top words, top phrases and top emojis in your local library are fragments of your chat
              content — phrases are short runs of words lifted from messages verbatim — and the chat
              title and participant names identify people on their own. They are derived aggregates,
              but still personal. Delete the report or reset data whenever you like.
            </li>
            <li>
              If you open this site from a static host’s preview URL or host it yourself, standard
              host access logs such as IP address and page path apply to the page request only, not
              to anything you load into the page.
            </li>
            <li>
              Delivering the page still means your browser talks to the site’s host (Cloudflare):
              they see standard request metadata for the page and its files, and on network errors
              the browser may send Cloudflare a Network Error Logging report. None of it includes
              chat content.
            </li>
          </ul>
          <p className="mt-5 max-w-[68ch] text-sm leading-relaxed font-semibold text-muted">
            There are no server functions to inspect. The repository is a static export: HTML,
            CSS, JavaScript and self-hosted fonts. Search the source for fetch calls and you will
            find only the privacy ledger’s patch.
          </p>
        </section>
      </div>

      <section aria-labelledby="try-heading" className="grain relative overflow-hidden bg-deep text-ink">
        <AfterglowField className="opacity-60" />
        <div className="wrap relative z-10 grid gap-8 py-14 sm:py-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <h2 id="try-heading">Try it yourself.</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed font-semibold text-ink-2">
              Open DevTools → Network, upload a chat on the app page, and watch no new requests
              appear while your Wrapped does. The page’s own files load before you drop anything
              in; nothing else is requested.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/app" className="btn btn-primary">
                Open the app
              </a>
              <a href="/how-to-export" className="btn btn-ghost">
                How to export
              </a>
            </div>
          </div>
          <div className="flex flex-col items-start gap-4 lg:items-end">
            <div className="sm:-rotate-2">
              <PrivacyLedger />
            </div>
            <p className="max-w-xs text-xs font-semibold text-ink-2 lg:text-right">
              Zero requests after load. Refused by the browser’s CSP, not just promised by policy.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
