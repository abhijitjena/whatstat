"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { SavedReport } from "@/core/storage";
import { buildStoryCards } from "@/core/story";
import { renderShareCard, SHARE_SIZES, type ShareFormat } from "@/core/share/render";
import { shareCardFileName } from "@/core/share/filename";
import { shareOrDownload } from "@/lib/share-client";
import { AfterglowField } from "@/components/AfterglowField";
import { StoryCardView } from "./StoryCardView";

/** Fraction of the card width on each side that acts as a back / forward tap zone. */
const TAP_EDGE_ZONE = 0.3;
const TAP_SLOP_PX = 12;

export function StoryDeck({
  record,
  onClose,
  onBackToLibrary,
}: {
  record: SavedReport;
  onClose: () => void;
  onBackToLibrary?: () => void;
}) {
  const report = record.report;
  const cards = useMemo(() => buildStoryCards(report), [report]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [shareOpen, setShareOpen] = useState(false);
  const [busy, setBusy] = useState<ShareFormat | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const total = cards.length;
  const card = cards[Math.min(index, total - 1)];

  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= total) return;
      setDirection(next > index ? 1 : -1);
      setIndex(next);
      setShareOpen(false);
      setShareError(null);
      setToast(null);
    },
    [index, total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (index >= total - 1) onClose();
        else go(index + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (shareOpen) setShareOpen(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, total, onClose, shareOpen]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const handleShare = async (format: ShareFormat) => {
    if (!card || busy) return;
    setBusy(format);
    setShareError(null);
    setToast(null);
    try {
      const blob = await renderShareCard({ card, format });
      const filename = shareCardFileName({
        title: report.title,
        year: report.year,
        card: card.id,
        format: SHARE_SIZES[format].file,
      });
      const result = await shareOrDownload(blob, filename, `My WhatsApp Wrapped: ${report.title}`);
      setToast(result === "cancelled" ? null : result === "shared" ? "Shared." : "Image downloaded.");
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : "Could not create the image on this device.",
      );
    } finally {
      setBusy(null);
    }
  };

  if (!card) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`WhatsApp Wrapped story for ${report.title}`}
      className="stage grain fixed inset-0 z-[var(--z-modal)] flex flex-col overflow-hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <AfterglowField className="opacity-70" />
      <div className="relative z-10 flex items-center gap-3 px-4 pb-1 pt-4 sm:px-6">
        <div className="flex flex-1 gap-1.5" role="group" aria-label="Story progress">
          {cards.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Card ${i + 1} of ${total}: ${c.title}`}
              aria-current={i === index ? "step" : undefined}
              className="group flex h-6 flex-1 items-center"
            >
              <span
                className={`h-2 w-full rounded-full transition-colors ${
                  i < index
                    ? "bg-acid/60"
                    : i === index
                      ? "progress-fill bg-acid shadow-[var(--shadow-progress-glow)]"
                      : "bg-stage-rule group-hover:bg-ink/40"
                }`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="whitespace-nowrap rounded-full border border-rule-strong px-3.5 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-ink hover:text-deep"
        >
          Skip to report
        </button>
      </div>

      <div
        className="relative z-10 flex min-h-0 flex-1 items-stretch justify-center px-4 py-4 sm:px-6"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          const startX = touchStartX.current;
          const startY = touchStartY.current;
          const touch = e.changedTouches[0];
          touchStartX.current = null;
          touchStartY.current = null;
          if (startX === null || startY === null || !touch) return;
          const dx = touch.clientX - startX;
          const dy = touch.clientY - startY;

          // A tap without a drag: left edge goes back, right edge goes on (forward from the last
          // card closes the deck, like the swipe and ArrowRight), the middle does nothing.
          if (Math.abs(dx) < TAP_SLOP_PX && Math.abs(dy) < TAP_SLOP_PX) {
            const target = e.target as Element | null;
            if (target?.closest?.("a, button, input, select, textarea, [role='button']")) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (touch.clientX - rect.left) / rect.width;
            if (relX <= TAP_EDGE_ZONE) {
              go(index - 1);
            } else if (relX >= 1 - TAP_EDGE_ZONE) {
              if (index >= total - 1) onClose();
              else go(index + 1);
            }
            return;
          }

          // A drag across the card: swipe left for the next card, right for the previous one.
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0) {
              if (index >= total - 1) onClose();
              else go(index + 1);
            } else {
              go(index - 1);
            }
          }
        }}
      >
        <div className="relative h-full w-full max-w-[26rem] overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={card.id}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * -40 }}
              transition={{ duration: reduceMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="no-scrollbar h-full w-full overflow-y-auto"
            >
              <StoryCardView card={card} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Card {index + 1} of {total}: {card.title}
      </p>

      <div className="relative z-10 px-4 pb-4 pt-1 sm:px-6">
        <AnimatePresence initial={false}>
          {shareOpen ? (
            <motion.div
              key="share-tray"
              className="overflow-hidden"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <div role="group" aria-label="Share this card" className="well grain relative mb-4 p-4 text-ink">
                <p className="text-sm font-bold">Share “{card.title}”</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {(Object.keys(SHARE_SIZES) as ShareFormat[]).map((format) => (
                    <button
                      key={format}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleShare(format)}
                      className="btn btn-ghost !h-auto flex-col items-start gap-0.5 !whitespace-normal py-2.5 text-left"
                    >
                      <span className="font-bold">
                        {busy === format ? "Rendering…" : SHARE_SIZES[format].label}
                      </span>
                      <span className="tabular text-xs font-semibold text-muted">
                        {SHARE_SIZES[format].w}×{SHARE_SIZES[format].h} PNG
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed font-semibold text-muted">
                  Rendered on your device. On phones the share button opens your native share sheet. On
                  desktop it downloads the PNG.
                </p>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Previous card"
            disabled={index === 0}
            onClick={() => go(index - 1)}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-rule-strong text-ink transition-colors hover:bg-ink hover:text-deep disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            aria-expanded={shareOpen}
            className="btn btn-primary flex-1"
          >
            Share this card
          </button>
          {index >= total - 1 ? (
            <button type="button" onClick={onClose} className="btn btn-ghost shrink-0">
              View report
            </button>
          ) : (
            <button
              type="button"
              aria-label="Next card"
              onClick={() => go(index + 1)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-rule-strong text-ink transition-colors hover:bg-ink hover:text-deep"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-4 text-xs font-semibold">
          <span className="tabular min-w-0 truncate">
            {index + 1} / {total}. {report.title}
          </span>
          <span aria-live="polite">
            {toast ? <span className="text-acid">{toast}</span> : null}
            {shareError ? <span className="text-error">{shareError}</span> : null}
          </span>
          {onBackToLibrary ? (
            <button
              type="button"
              onClick={onBackToLibrary}
              className="hidden shrink-0 underline underline-offset-4 hover:text-acid sm:inline"
            >
              Library
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
