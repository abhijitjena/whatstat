"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ElementType } from "react";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Display title that scales down just enough for its widest word to fit the
 * available content width, so long archetype names wrap at spaces and keep
 * their padding instead of breaking mid-word or clipping.
 */
export function FitTitle({
  text,
  as = "h2",
  className,
  maxMobile = 36,
  maxDesktop = 48,
  min = 18,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  maxMobile?: number;
  maxDesktop?: number;
  min?: number;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [size, setSize] = useState<number | null>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;

    const measure = () => {
      const width = el.clientWidth;
      if (!width) return;
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return;
      const styles = getComputedStyle(el);
      const weight = styles.fontWeight || "800";
      const family = styles.fontFamily || "sans-serif";
      ctx.font = `${weight} 100px ${family}`;
      const words = text.split(/\s+/).filter(Boolean);
      const widest = Math.max(...words.map((word) => ctx.measureText(word).width));
      if (!widest) return;
      const widestEm = widest / 100;
      const cap = window.matchMedia("(min-width: 640px)").matches ? maxDesktop : maxMobile;
      // Keep ~3% right-hand slack inside the content box for breathing room.
      const fitted = Math.max(min, Math.min(cap, Math.floor((width * 0.97) / widestEm)));
      if (!cancelled) setSize(fitted);
    };

    measure();
    document.fonts?.ready.then(measure).catch(() => {});
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [text, maxMobile, maxDesktop, min]);

  const Tag = as;
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Tag
      ref={ref as never}
      className={className}
      style={size ? { fontSize: `${size}px` } : undefined}
    >
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          {i > 0 ? " " : null}
          <span className="whitespace-nowrap">{word}</span>
        </Fragment>
      ))}
    </Tag>
  );
}
