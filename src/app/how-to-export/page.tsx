"use client";

import { useState } from "react";
import { AfterglowField } from "@/components/AfterglowField";
import { Reveal } from "@/components/motion/Reveal";

interface PlatformGuide {
  id: string;
  name: string;
  tagline: string;
  steps: { title: string; detail: string }[];
  notes: string[];
}

const GUIDES: PlatformGuide[] = [
  {
    id: "android",
    name: "Android",
    tagline: "Phones and tablets",
    steps: [
      {
        title: "Open the chat",
        detail: "Open the individual or group conversation you want to turn into a Wrapped.",
      },
      {
        title: "Tap the three-dot menu, then More, then Export chat",
        detail: "On some versions Export chat sits directly in the chat menu.",
      },
      {
        title: "Choose Without media",
        detail:
          "You only need the text. Without media creates a tiny file, and Whatstat never opens media anyway.",
      },
      {
        title: "Save the file, then drop it into Whatstat",
        detail:
          "Pick Save to Files, Drive or email to yourself. Drop the text file or the ZIP into the upload box on the app page.",
      },
    ],
    notes: [
      "Long chats: WhatsApp can cap an export, commonly around 40,000 messages on Android. Export a shorter range if you hit the limit.",
      "The export lands wherever your share sheet sends it. Check Downloads or Files.",
    ],
  },
  {
    id: "iphone",
    name: "iPhone",
    tagline: "iOS 15 and newer",
    steps: [
      {
        title: "Open the chat",
        detail: "Open the individual or group conversation you want to analyze.",
      },
      {
        title: "Tap the contact or group name at the top",
        detail: "This opens chat info. Scroll down to find Export Chat.",
      },
      {
        title: "Tap Export Chat, then Without Media",
        detail:
          "Attach Media is unnecessary and can make large exports slow. Without Media gives a small text file.",
      },
      {
        title: "Save to Files or AirDrop to your computer, then upload",
        detail: "Drop the exported text file into Whatstat.",
      },
    ],
    notes: [
      "iPhone exports use square-bracket timestamps. Whatstat detects both iPhone and Android formats automatically.",
      "On iPhone your own messages can appear under your own contact name. You confirm who You are after parsing.",
    ],
  },
  {
    id: "web",
    name: "WhatsApp Web and Desktop",
    tagline: "Best for picking one calendar year",
    steps: [
      {
        title: "Open the chat on web.whatsapp.com or the desktop app",
        detail: "Sign in by scanning the QR code with your phone as usual.",
      },
      {
        title: "Open the chat menu, then Export chat",
        detail:
          "The menu sits next to the chat name. You choose all messages or a custom date range.",
      },
      {
        title: "Pick Custom date range for one calendar year",
        detail:
          "Set the range to January 1 through December 31 of the year you want. Or export all messages and pick the year inside Whatstat.",
      },
      {
        title: "Upload the ZIP or the text file inside it",
        detail:
          "Web exports arrive as a ZIP with the text file inside. Whatstat reads both. No need to unzip.",
      },
    ],
    notes: [
      "Per WhatsApp’s help center, Web exports are ZIP files without media. View-once and disappearing messages are excluded.",
      "Exported chat files cannot be re-imported into WhatsApp. They are plain text for reading and analysis.",
    ],
  },
];

export default function HowToExportPage() {
  const [activeId, setActiveId] = useState("android");
  const guide = GUIDES.find((g) => g.id === activeId) ?? GUIDES[0];

  return (
    <>
      <section className="grain relative overflow-hidden border-b border-rule">
        <AfterglowField className="opacity-55" />
        <div className="wrap relative z-10 py-12 sm:py-16">
          <Reveal>
            <h1>Get the chat out in 30 seconds.</h1>
          </Reveal>
          <Reveal delay={0.06}>
            <p className="mt-4 max-w-xl text-base leading-snug font-semibold text-ink-2">
              WhatsApp has no chat-history API. Export your own file; it stays local.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="wrap py-12 sm:py-16">
        <div
          role="tablist"
          aria-label="Choose your WhatsApp platform"
          className="flex flex-wrap gap-2 sm:inline-flex"
        >
          {GUIDES.map((g) => {
            const selected = g.id === activeId;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                id={`tab-${g.id}`}
                aria-selected={selected}
                aria-controls={`panel-${g.id}`}
                onClick={() => setActiveId(g.id)}
                className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-bold transition-colors ${
                  selected
                    ? "border-acid bg-acid text-deep"
                    : "border-rule-strong bg-bg-2 text-ink hover:border-acid hover:text-acid"
                }`}
              >
                {g.name}
              </button>
            );
          })}
        </div>

        <div
          key={guide.id}
          role="tabpanel"
          id={`panel-${guide.id}`}
          aria-labelledby={`tab-${guide.id}`}
          className="tab-panel mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]"
        >
          <div>
            <h2 className="!text-[1.75rem]">{guide.name}</h2>
            <p className="mt-1 text-sm font-semibold text-muted">{guide.tagline}</p>
            <ol className="mt-6 border-t border-rule-strong">
              {guide.steps.map((step, i) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[auto_1fr] gap-4 border-b border-rule py-5"
                >
                  <span className="font-display flex h-11 w-11 items-center justify-center rounded-full bg-acid text-lg leading-none text-deep">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <h3>{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed font-semibold text-ink-2">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <ul className="mt-6 space-y-2.5 text-sm font-semibold text-muted">
              {guide.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>

          <aside className="sheet-dashed grain self-start p-5">
            <h3>Before you upload</h3>
            <ul className="mt-3 space-y-3 text-sm leading-relaxed font-semibold text-ink-2">
              <li>Skip the media. A text-only export is tiny and fast.</li>
              <li>
                For one year on Web or Desktop, pick a custom range of January 1 to December 31.
              </li>
              <li>Each file becomes one chat card. Upload several to compare.</li>
              <li>Group exports include everyone’s name. You pick which person is you.</li>
            </ul>
            <a href="/app" className="btn btn-primary mt-5 w-full">
              Open the app
            </a>
          </aside>
        </div>
      </section>

      <section className="plate plate-acid grain grain-plate rounded-none">
        <div className="wrap relative z-10 flex flex-col items-start gap-5 py-12 sm:py-16">
          <h2>Already have the file?</h2>
          <p className="max-w-lg text-base leading-snug font-semibold">
            Drop the text file or ZIP on the app page. The Wrapped computes on this device.
          </p>
          <a href="/app" className="btn btn-primary self-center sm:self-start">
            Make my Wrapped
          </a>
        </div>
      </section>
    </>
  );
}
