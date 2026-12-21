import { PrivacyLedger } from "@/components/PrivacyLedger";
import { AfterglowField } from "@/components/AfterglowField";
import { Reveal } from "@/components/motion/Reveal";
import { STORED_FIELDS } from "@/lib/privacyCopy";

export default function HomePage() {
  return (
    <>
      {/* Hero: Afterglow stage, copy left, sample plates right on a drifting light field */}
      <section className="grain relative overflow-hidden border-b border-rule">
        <AfterglowField />
        <div className="wrap relative z-10 grid w-full gap-12 py-12 lg:min-h-[calc(100dvh-72px)] lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:py-16">
          <div className="hero-copy">
            <Reveal>
              <p className="text-sm font-semibold text-acid">
                WhatsApp Wrapped 2026, on your device
              </p>
            </Reveal>
            <Reveal delay={0.06}>
              <h1 className="hero-title mt-4">
                Your year, <span className="grad-text">Wrapped.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-5 max-w-[38ch] text-lg leading-snug font-semibold text-ink-2">
                Drop an exported chat. It becomes shareable year-in-review cards, all on your
                device.
              </p>
            </Reveal>
            <Reveal delay={0.18}>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                <a href="/app" className="btn btn-primary btn-xl">
                  Make my Wrapped
                </a>
              </div>
            </Reveal>
          </div>

          {/* Sample output: real share-card captures on smoked plates */}
          <Reveal className="relative mx-auto w-full max-w-lg" delay={0.12}>
            <div className="grid grid-cols-[1.15fr_0.85fr] items-start gap-4">
              <figure className="well grain lift overflow-hidden p-2 sm:-rotate-2">
                <img
                  src="/samples/archetype.webp"
                  alt="Sample square share card showing the archetype The Photo Dumper in the Afterglow design"
                  width={1080}
                  height={1080}
                  fetchPriority="high"
                  className="h-auto w-full rounded-[14px]"
                />
              </figure>
              <div className="flex flex-col gap-4 pt-6">
                <div className="plate plate-acid grain grain-plate lift p-4 sm:rotate-[3deg]">
                  <p className="font-display text-4xl leading-none tracking-[-0.03em]">18,402</p>
                  <p className="mt-2 text-sm leading-snug font-bold">
                    messages in the demo chat. 64 day streak. 11 PM peak.
                  </p>
                </div>
                <figure className="well grain lift overflow-hidden p-2 sm:rotate-2">
                  <img
                    src="/samples/words.webp"
                    alt="Sample square share card listing top words with counts"
                    width={1080}
                    height={1080}
                    loading="lazy"
                    className="h-auto w-full rounded-[14px]"
                  />
                </figure>
              </div>
            </div>
            <p className="mt-5 text-xs font-semibold text-muted">
              Sample cards from the demo chat. Yours are rendered in your browser.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Steps as smoked wells and one acid plate on a dashed rule */}
      <section aria-labelledby="steps-heading" className="border-b border-rule bg-bg-2">
        <div className="wrap py-16 sm:py-20">
          <Reveal>
            <h2 id="steps-heading">Export, drop, Wrapped.</h2>
          </Reveal>
          <div className="relative mt-10">
            <hr className="rule-dashed absolute inset-x-0 top-1/2 hidden md:block" />
            <ol className="relative grid gap-8 md:grid-cols-3 md:gap-6">
              <li>
                <Reveal className="h-full">
                  <div className="well grain lift h-full p-6 md:-rotate-1">
                    <span className="font-display flex h-11 w-11 items-center justify-center rounded-full bg-acid text-lg leading-none text-deep">
                      1
                    </span>
                    <h3 className="mt-4">Export from WhatsApp</h3>
                    <p className="mt-2 text-sm leading-snug font-semibold text-ink-2">
                      Chat menu, Export chat, Without media. The guide shows every tap.
                    </p>
                    <a href="/how-to-export" className="link mt-4 inline-block text-sm">
                      Read the export guide
                    </a>
                  </div>
                </Reveal>
              </li>
              <li>
                <Reveal className="h-full" delay={0.08}>
                  <div className="plate plate-acid grain grain-plate lift h-full p-6 md:translate-y-6 md:rotate-1">
                    <span className="font-display flex h-11 w-11 items-center justify-center rounded-full bg-deep text-lg leading-none text-ink">
                      2
                    </span>
                    <h3 className="mt-4">Drop the file here</h3>
                    <p className="mt-2 text-sm leading-snug font-semibold">
                      Pick who you are and the year. Parsing runs in your browser.
                    </p>
                  </div>
                </Reveal>
              </li>
              <li>
                <Reveal className="h-full" delay={0.16}>
                  <div className="skin-card grain grain-plate skin-ink lift h-full p-6 md:translate-y-2 md:-rotate-1">
                    <span className="font-display flex h-11 w-11 items-center justify-center rounded-full bg-acid text-lg leading-none text-deep">
                      3
                    </span>
                    <h3 className="mt-4">Share the cards</h3>
                    <p className="mt-2 text-sm leading-snug font-semibold text-ink-2">
                      Save story, square and poster PNGs. Add more chats to compare.
                    </p>
                  </div>
                </Reveal>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Specimen wall of real share-card output */}
      <section aria-labelledby="specimen-heading" className="border-b border-rule">
        <div className="wrap py-16 sm:py-20">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="specimen-heading">A whole year, in cards.</h2>
              <p className="mt-3 max-w-lg text-base font-semibold text-ink-2">
                Every chat becomes a run of cards. Story, square and poster PNGs, rendered in your
                browser.
              </p>
            </div>
            <a href="/app" className="btn btn-ghost btn-sm">
              Make yours from a chat
            </a>
          </Reveal>

          <div className="mt-10 grid grid-cols-12 items-start gap-5 sm:gap-6">
            <Reveal className="col-span-12 sm:col-span-6">
              <figure>
                <div className="well grain lift overflow-hidden p-2 sm:-rotate-2">
                  <img
                    src="/samples/cover.webp"
                    alt="Sample cover share card for a chat called The Crew with 18,402 messages"
                    width={1080}
                    height={1080}
                    loading="lazy"
                    className="h-auto w-full rounded-[14px]"
                  />
                </div>
                <figcaption className="mt-3 text-xs font-semibold text-muted">
                  Cover, square format.
                </figcaption>
              </figure>
            </Reveal>
            <Reveal className="col-span-12 sm:col-span-4 sm:pt-12" delay={0.08}>
              <figure>
                <div className="well grain lift overflow-hidden p-2 sm:rotate-2">
                  <img
                    src="/samples/words.webp"
                    alt="Sample square share card listing top words with counts"
                    width={1080}
                    height={1080}
                    loading="lazy"
                    className="h-auto w-full rounded-[14px]"
                  />
                </div>
                <figcaption className="mt-3 text-xs font-semibold text-muted">
                  Top words, square format.
                </figcaption>
              </figure>
            </Reveal>
            <Reveal
              className="col-span-12 flex flex-col items-start gap-3 sm:col-span-2 sm:pt-28"
              delay={0.16}
            >
              <div className="plate plate-acid grain grain-plate lift p-4 sm:rotate-3">
                <p className="font-display text-3xl leading-none">1080</p>
                <p className="mt-1 text-xs font-bold">pixels wide, every format</p>
              </div>
              <p className="text-xs font-semibold text-muted">Samples from the demo chat.</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Privacy band: deep field panel */}
      <section aria-labelledby="privacy-heading" className="grain relative overflow-hidden bg-deep">
        <AfterglowField className="opacity-60" />
        <div className="wrap relative z-10 grid gap-8 py-16 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <h2 id="privacy-heading">Your chat never leaves this tab.</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed font-semibold text-ink-2">
              The site is static, and a Content-Security-Policy with connect-src set to none makes
              your browser refuse fetch, XHR, WebSocket and beacon requests. Your chat is parsed
              here and your summaries stay in this browser.
            </p>
            <a href="/privacy" className="link mt-5 inline-block text-sm text-acid">
              Read how it is enforced
            </a>
          </div>
          <div className="flex flex-col items-start gap-4 lg:items-end">
            <div className="sm:-rotate-2">
              <PrivacyLedger />
            </div>
            <p className="max-w-xs text-xs font-semibold text-ink-2 lg:text-right">
              The Content-Security-Policy sets connect-src to none. No analytics, no accounts, no
              third-party scripts.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="border-b border-rule">
        <div className="wrap max-w-4xl py-16 sm:py-20">
          <h2 id="faq-heading">Questions, answered.</h2>
          <div className="mt-8 border-t border-rule-strong">
            {[
              [
                "Is there an API to read my personal WhatsApp chats?",
                "No. Meta’s WhatsApp Business Platform is for business messaging and does not expose personal chat history. Exporting your own chat is the legitimate route.",
              ],
              [
                "Do I need to export media?",
                "No. Export Without Media for a small text file. A ZIP works too. Only the text inside is read and media entries are ignored.",
              ],
              [
                "What is saved on my device?",
                `One summary per chat and year in IndexedDB: ${STORED_FIELDS}. Raw messages are not stored. Delete entries or reset everything in the library.`,
              ],
              [
                "How do comparisons work?",
                "Upload more chat files. Pick two summaries to compare, and if the same chat has two years you get year-over-year rows.",
              ],
            ].map(([q, a]) => (
              <details key={q} className="group border-b border-rule">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold marker:hidden [&::-webkit-details-marker]:hidden">
                  {q}
                  <span
                    aria-hidden="true"
                    className="font-display text-xl leading-none text-acid transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-[68ch] pb-5 text-sm leading-relaxed font-semibold text-ink-2">
                  {a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Acid close */}
      <section
        aria-labelledby="close-heading"
        className="plate plate-acid grain grain-plate rounded-none"
      >
        <div className="wrap relative z-10 flex flex-col items-start gap-6 py-16 sm:py-20">
          <h2 id="close-heading">Make your Wrapped.</h2>
          <p className="max-w-lg text-lg leading-snug font-semibold">
            Export a chat, drop it in, share the cards.
          </p>
          <a href="/app" className="btn btn-primary btn-xl self-center sm:self-start">
            Make my Wrapped
          </a>
        </div>
      </section>
    </>
  );
}
