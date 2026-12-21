"use client";

import { useRef, useState } from "react";

export function UploadZone({
  onFiles,
  busy,
}: {
  onFiles: (files: File[]) => void;
  busy: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const handle = (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list).filter(
      (f) =>
        /\.(txt|zip)$/i.test(f.name) || f.type === "text/plain" || f.type === "application/zip",
    );
    if (files.length > 0) onFiles(files);
  };

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        dragCounter.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragCounter.current -= 1;
        if (dragCounter.current <= 0) {
          dragCounter.current = 0;
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragCounter.current = 0;
        setDragging(false);
        if (busy) return;
        handle(e.dataTransfer.files);
      }}
      className={`well grain relative border border-dashed p-7 text-center transition-colors sm:p-10 ${
        dragging ? "!border-acid shadow-[var(--shadow-acid-ring)]" : ""
      }`}
    >
      <div className="relative z-10">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-label="Choose chat files"
          className="mx-auto flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl bg-acid text-deep transition duration-150 ease-out hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-55"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-8 w-8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
            />
          </svg>
        </button>
        <h2 className="mx-auto mt-5 !text-[1.75rem]">Drop your exported chat here</h2>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-ink-2">
          One or more text files or ZIP files from WhatsApp’s Export chat. Drop several at once to
          compare.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="btn btn-primary"
          >
            {busy ? "Reading…" : "Choose chat files"}
          </button>
          <a href="/how-to-export" className="btn btn-ghost">
            How do I export?
          </a>
        </div>
        <input
          ref={inputRef}
          type="file"
          name="chat-files"
          accept=".txt,.zip,text/plain,application/zip"
          multiple
          tabIndex={-1}
          className="sr-only"
          aria-label="Choose exported WhatsApp chat files"
          onChange={(e) => {
            handle(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="mt-5 text-xs font-semibold text-muted">
          Parsed in your browser. No upload, no account.
        </p>
      </div>
    </div>
  );
}
