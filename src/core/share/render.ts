import type { StoryCard } from "../story";
import { SHARE_PALETTE, skinOf, type Skin } from "../story";
import {
  BODY_CAP_RATIO,
  DISPLAY_DESCENDER_RATIO,
  GRID_VALUE_MAX_SIZE,
  GRID_VALUE_MIN_SIZE,
  layoutGrid,
  type GridLayout,
} from "./grid";
import { labelledIndices, labelsFit } from "./barlabels";
import { shareCardFileName } from "./filename";

export type ShareFormat = "story" | "square" | "poster";

export const SHARE_SIZES: Record<ShareFormat, { w: number; h: number; label: string; file: string }> = {
  story: { w: 1080, h: 1920, label: "Story 9:16", file: "story" },
  square: { w: 1080, h: 1080, label: "Square 1:1", file: "square" },
  poster: { w: 1080, h: 1350, label: "Poster 4:5", file: "poster" },
};

/* Afterglow share cards: deep aubergine ground under a soft Solar Flare / Acid Arc
   light field with seeded grain; one rounded gradient or smoked-well plate carries
   the card. Mirrors the CSS tokens and skins in src/core/story.ts. */

function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function displayFont(): string {
  return `${cssVar("--font-syne", '"Arial Black"')}, "Arial Black", sans-serif`;
}

function bodyFont(): string {
  return `${cssVar("--font-geist", "system-ui")}, system-ui, sans-serif`;
}

function emojiFont(): string {
  return `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif`;
}

function setDisplay(ctx: CanvasRenderingContext2D, size: number) {
  ctx.font = `800 ${size}px ${displayFont()}`;
}

function setBody(ctx: CanvasRenderingContext2D, weight: number, size: number) {
  ctx.font = `${weight} ${size}px ${bodyFont()}`;
}

function rgba(hex: string, alpha: number): string {
  const v = hex.replace("#", "");
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Deterministic PRNG so exported PNGs are byte-stable for the same card. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, Math.max(h, 0.1), r);
}

/** Wraps at spaces only. A word wider than maxWidth stays intact on its own
 *  line so fitLines can shrink the font until it fits, instead of breaking or
 *  clipping the word. */
function wrapAtWords(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function splitWord(ctx: CanvasRenderingContext2D, word: string, maxWidth: number): string[] {
  const chunks: string[] = [];
  let chunk = "";
  for (const ch of word) {
    if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
      chunks.push(chunk);
      chunk = ch;
    } else {
      chunk += ch;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

/** Last-resort wrap at the minimum size: hard-breaks any word that still
 *  cannot fit on a line, so no line ever crosses the content padding. */
function wrapHard(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (ctx.measureText(word).width > maxWidth) {
      if (current) {
        lines.push(current);
        current = "";
      }
      const chunks = splitWord(ctx, word, maxWidth);
      for (let i = 0; i < chunks.length - 1; i++) lines.push(chunks[i]);
      current = chunks[chunks.length - 1] ?? "";
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface Fit {
  lines: string[];
  size: number;
}

function fitLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  minSize: number,
  weight: number,
  kind: "display" | "body",
): Fit {
  const set = (size: number) =>
    kind === "display" ? setDisplay(ctx, size) : setBody(ctx, weight, size);
  const fits = (lines: string[]) =>
    lines.length <= maxLines && lines.every((line) => ctx.measureText(line).width <= maxWidth);

  // Prefer keeping whole words: shrink until every line fits the content width.
  let size = startSize;
  while (size >= minSize) {
    set(size);
    const lines = wrapAtWords(ctx, text, maxWidth);
    if (fits(lines)) return { lines, size };
    size -= 2;
  }
  // At the minimum size, allow hard breaks rather than letting text overflow.
  set(minSize);
  const lines = wrapHard(ctx, text, maxWidth);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s+\S*$/, "")}…`;
  }
  return { lines, size: minSize };
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  align: CanvasTextAlign = "left",
): number {
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  let cursor = y;
  for (const line of lines) {
    ctx.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

function fitSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: number,
  kind: "display" | "body",
): number {
  const set = (size: number) =>
    kind === "display" ? setDisplay(ctx, size) : setBody(ctx, weight, size);
  let size = startSize;
  while (size > minSize) {
    set(size);
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  set(minSize);
  return minSize;
}

/**
 * Largest display size whose word-wrapped lines respect `maxWidth`, `maxLines`
 * and the vertical `budget` (first line's size + lines × line height). Returns
 * null when even `minSize` cannot fit, so callers can shrink other text instead.
 */
function fitDisplayWithBudget(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  minSize: number,
  budget: number,
): Fit | null {
  for (let size = startSize; size >= minSize; size -= 2) {
    setDisplay(ctx, size);
    const lines = wrapAtWords(ctx, text, maxWidth);
    if (lines.length > maxLines) continue;
    if (lines.some((line) => ctx.measureText(line).width > maxWidth)) continue;
    if (size + lines.length * Math.round(size * 1.02) <= budget) return { lines, size };
  }
  return null;
}

export interface Geometry {
  w: number;
  h: number;
  x: number;
  y: number;
  cw: number;
  ch: number;
  pad: number;
  labelY: number;
  contentTop: number;
  footerY: number;
  contentRight: number;
  contentLeft: number;
}

export function geometryFor(format: ShareFormat): Geometry {
  const { w, h } = SHARE_SIZES[format];
  const pad = format === "story" ? 52 : 44;
  const inner = format === "story" ? 56 : 48;
  const x = pad;
  const y = pad;
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  return {
    w,
    h,
    x,
    y,
    cw,
    ch,
    pad: inner,
    labelY: y + inner + 30,
    contentTop: y + inner + 112,
    footerY: y + ch - inner + 4,
    contentRight: x + cw - inner,
    contentLeft: x + inner,
  };
}

type Ink = Skin;

function drawField(ctx: CanvasRenderingContext2D, G: Geometry) {
  ctx.fillStyle = SHARE_PALETTE.ground;
  ctx.fillRect(0, 0, G.w, G.h);

  // Solar Flare upper-left, Acid Arc lower-right, both soft and low-alpha.
  const solar = ctx.createRadialGradient(G.w * 0.1, G.h * 0.06, 0, G.w * 0.1, G.h * 0.06, G.w * 1.05);
  solar.addColorStop(0, rgba(SHARE_PALETTE.ember, 0.5));
  solar.addColorStop(0.45, rgba(SHARE_PALETTE.magenta, 0.22));
  solar.addColorStop(1, rgba(SHARE_PALETTE.magenta, 0));
  ctx.fillStyle = solar;
  ctx.fillRect(0, 0, G.w, G.h);

  const acid = ctx.createRadialGradient(G.w * 0.95, G.h * 0.9, 0, G.w * 0.95, G.h * 0.9, G.w * 0.85);
  acid.addColorStop(0, rgba(SHARE_PALETTE.acid, 0.24));
  acid.addColorStop(0.5, rgba(SHARE_PALETTE.amber, 0.1));
  acid.addColorStop(1, rgba(SHARE_PALETTE.amber, 0));
  ctx.fillStyle = acid;
  ctx.fillRect(0, 0, G.w, G.h);
}

function drawGrain(ctx: CanvasRenderingContext2D, G: Geometry, darkCard: boolean) {
  const rand = mulberry32(0x2025);
  // Dark cards carry less grain than the light plates, matching --grain-ink-opacity.
  const specks = Math.round((G.h > 1400 ? 42000 : 30000) * (darkCard ? 0.8 : 1));
  const fade = darkCard ? 0.55 : 1;
  for (let i = 0; i < specks; i++) {
    const x = rand() * G.w;
    const y = rand() * G.h;
    const size = rand() > 0.82 ? 2 : 1;
    ctx.fillStyle = rgba(SHARE_PALETTE.bone, (0.02 + rand() * 0.07) * fade);
    ctx.fillRect(x, y, size, size);
  }
}

function drawGlows(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  glows: readonly { x: number; y: number; rx: number; ry: number; color: string; alpha: number }[],
  radius: number,
) {
  ctx.save();
  roundRect(ctx, G.x, G.y, G.cw, G.ch, radius);
  ctx.clip();
  for (const glow of glows) {
    ctx.save();
    ctx.translate(G.x + glow.x * G.cw, G.y + glow.y * G.ch);
    ctx.scale(Math.max(glow.rx * G.cw, 1), Math.max(glow.ry * G.ch, 1));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, rgba(glow.color, glow.alpha));
    g.addColorStop(1, rgba(glow.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D, G: Geometry, skin: Ink) {
  drawField(ctx, G);

  const radius = G.h > 1400 ? 40 : 36;
  ctx.save();
  ctx.shadowColor = rgba(skin.gradient ? SHARE_PALETTE.magenta : skin.bar, 0.42);
  ctx.shadowBlur = 90;
  ctx.shadowOffsetY = 26;
  roundRect(ctx, G.x, G.y, G.cw, G.ch, radius);
  if (skin.gradient) {
    const g = ctx.createLinearGradient(G.x, G.y, G.x + G.cw, G.y + G.ch);
    const last = Math.max(skin.gradient.length - 1, 1);
    skin.gradient.forEach((color, i) => g.addColorStop(i / last, color));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = skin.bg;
  }
  ctx.fill();
  ctx.restore();

  if (skin.glows && skin.glows.length > 0) drawGlows(ctx, G, skin.glows, radius);

  // 1px inner-top edge like the CSS smoked wells.
  ctx.save();
  roundRect(ctx, G.x + 1.5, G.y + 1.5, G.cw - 3, G.ch - 3, radius - 1.5);
  ctx.strokeStyle = rgba(SHARE_PALETTE.bone, 0.2);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawCardHead(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  card: StoryCard,
  ink: string,
  titleStart = 76,
): number {
  setBody(ctx, 700, 27);
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (card.label) ctx.fillText(card.label, G.contentLeft, G.labelY);

  const fit = fitLines(
    ctx,
    card.title,
    G.contentRight - G.contentLeft,
    3,
    titleStart,
    34,
    400,
    "display",
  );
  setDisplay(ctx, fit.size);
  ctx.fillStyle = ink;
  return drawLines(
    ctx,
    fit.lines,
    G.contentLeft,
    G.contentTop + fit.size,
    Math.round(fit.size * 1.04),
  );
}

function drawCardFoot(ctx: CanvasRenderingContext2D, G: Geometry, ink: string) {
  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  setDisplay(ctx, 24);
  ctx.fillText("Whatstat", G.contentRight, G.footerY);
}

interface CaptionMetrics {
  fit: Fit;
  lineH: number;
  /** Y of the caption's first baseline (the last line sits at G.footerY - 56). */
  firstBaseline: number;
  /** Approximate top of the caption's glyphs. */
  top: number;
}

function captionMetrics(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  caption: string | undefined,
): CaptionMetrics | null {
  if (!caption) return null;
  const width = G.contentRight - G.contentLeft;
  const fit = fitLines(ctx, caption, width, 3, 31, 23, 600, "body");
  const lineH = Math.round(fit.size * 1.32);
  const total = fit.lines.length * lineH;
  const firstBaseline = G.footerY - 56 - total + lineH;
  const top = firstBaseline - Math.round(fit.size * 0.95);
  return { fit, lineH, firstBaseline, top };
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  caption: string | undefined,
  ink: string,
) {
  const metrics = captionMetrics(ctx, G, caption);
  if (!metrics) return;
  setBody(ctx, 600, metrics.fit.size);
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  drawLines(ctx, metrics.fit.lines, G.contentLeft, metrics.firstBaseline, metrics.lineH);
}

function drawCoverOrStat(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  card: StoryCard,
  skin: Ink,
) {
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 78);
  const width = G.contentRight - G.contentLeft;

  const bigText = card.big ?? "";
  const maxBig = G.h > 1400 ? 300 : G.h > 1200 ? 250 : 210;
  const bigSize = fitSingleLine(ctx, bigText, width, maxBig, 96, 400, "display");
  setDisplay(ctx, bigSize);
  ctx.fillStyle = skin.ink;
  ctx.textAlign = "left";
  const bigY = Math.min(
    Math.max(headEnd + bigSize, G.y + G.ch * 0.56),
    G.footerY - 380,
  );
  ctx.fillText(bigText, G.contentLeft, bigY);

  // Leave room for the headline's descenders (e.g. the comma in "1,955") plus a
  // gap that scales with the figure, so the unit never tucks under the number.
  const unitSize = 44;
  const unitGap = Math.max(28, Math.round(bigSize * 0.12));
  let cursor = bigY + Math.round(bigSize * DISPLAY_DESCENDER_RATIO) + unitGap;
  if (card.unit) {
    const unitBaseline = cursor + Math.round(unitSize * BODY_CAP_RATIO);
    setBody(ctx, 700, unitSize);
    ctx.fillStyle = skin.ink;
    ctx.fillText(card.unit, G.contentLeft, unitBaseline);
    cursor = unitBaseline + 74;
  }
  if (card.subtitle) {
    const fit = fitLines(ctx, card.subtitle, width, 2, 32, 24, 600, "body");
    setBody(ctx, 600, fit.size);
    ctx.fillStyle = skin.ink;
    drawLines(ctx, fit.lines, G.contentLeft, cursor + 10, Math.round(fit.size * 1.3));
  }
  drawCaption(ctx, G, card.caption, skin.ink);
}

function drawSplit(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 68);
  const a = card.a;
  const b = card.b;
  if (!a || !b) return;
  const width = G.contentRight - G.contentLeft;
  const gap = 44;
  const colW = (width - gap) / 2;
  const baseY = Math.min(Math.max(headEnd + 260, G.y + G.ch * 0.5), G.footerY - 430);

  const drawCol = (col: { label: string; value: string; share?: number }, x: number) => {
    setBody(ctx, 700, 34);
    ctx.fillStyle = skin.ink;
    ctx.textAlign = "left";
    ctx.fillText(col.label, x, baseY - 150);
    const size = fitSingleLine(ctx, col.value, colW, 150, 60, 400, "display");
    setDisplay(ctx, size);
    ctx.fillStyle = skin.ink;
    ctx.fillText(col.value, x, baseY);
    if (col.share !== undefined) {
      setBody(ctx, 700, 34);
      ctx.fillStyle = skin.tagBg;
      ctx.fillText(`${Math.round(col.share * 100)}%`, x, baseY + 62);
    }
  };
  drawCol(a, G.contentLeft);
  drawCol(b, G.contentLeft + colW + gap);

  const barY = baseY + 128;
  const barH = 36;
  const shareA = Math.max(0, Math.min(1, a.share ?? 0.5));
  ctx.lineWidth = 4;
  ctx.strokeStyle = skin.ink;
  roundRect(ctx, G.contentLeft, barY, width, barH, 4);
  ctx.stroke();
  if (shareA > 0) {
    roundRect(ctx, G.contentLeft, barY, Math.max(barH, width * shareA), barH, 4);
    ctx.fillStyle = skin.tagBg;
    ctx.fill();
  }
  drawCaption(ctx, G, card.caption, skin.ink);
}

/** Rules mirror the DOM grid's `border-current/25` and sit on cell boundaries. */
const GRID_RULE_ALPHA = 0.25;
const GRID_RULE_WIDTH = 2;
const GRID_LABEL_SIZE = 27;
const GRID_HINT_SIZE = 25;
const GRID_CAPTION_GAP = 36;

function drawGridRules(ctx: CanvasRenderingContext2D, layout: GridLayout, ink: string) {
  ctx.save();
  ctx.strokeStyle = rgba(ink, GRID_RULE_ALPHA);
  ctx.lineWidth = GRID_RULE_WIDTH;
  for (const y of layout.rules) {
    ctx.beginPath();
    ctx.moveTo(layout.contentLeft, y);
    ctx.lineTo(layout.contentRight, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(layout.verticalX, layout.verticalTop);
  ctx.lineTo(layout.verticalX, layout.verticalBottom);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws one grid cell's text: label at the top of the cell, value and optional
 * hint bottom-aligned. The value is sized against both the column width and the
 * free cell height so it never touches the label or a rule.
 */
function drawGridCell(
  ctx: CanvasRenderingContext2D,
  layout: GridLayout,
  row: number,
  col: number,
  item: { label: string; value: string; hint?: string },
  ink: string,
  labelSize: number,
  hintSize: number,
  maxValueSize: number,
) {
  const x = layout.columnX(col);
  const text = { labelSize, hintSize, hasHint: Boolean(item.hint), maxValueSize };

  setBody(ctx, 700, labelSize);
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(item.label, x, layout.labelBaseline(row, labelSize));

  const heightMax = layout.valueMaxSize(row, text);
  const startSize = Math.max(GRID_VALUE_MIN_SIZE, Math.min(maxValueSize, heightMax));
  const size = fitSingleLine(ctx, item.value, layout.textWidth, startSize, GRID_VALUE_MIN_SIZE, 400, "display");
  setDisplay(ctx, size);
  ctx.fillStyle = ink;
  ctx.fillText(item.value, x, layout.valueBaseline(row, size, text));

  if (item.hint) {
    setBody(ctx, 700, hintSize);
    ctx.fillStyle = ink;
    ctx.fillText(item.hint, x, layout.hintBaseline(row));
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const grid = card.grid;
  if (!grid || grid.length === 0) return;
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 70);
  const rows = Math.ceil(grid.length / 2);
  const caption = captionMetrics(ctx, G, card.caption);
  const bottom = caption ? caption.top - GRID_CAPTION_GAP : G.footerY - 70;
  const layout = layoutGrid({
    contentLeft: G.contentLeft,
    contentRight: G.contentRight,
    top: headEnd + 70,
    bottom,
    rows,
  });

  drawGridRules(ctx, layout, skin.ink);

  // Every cell shares one value size, like the DOM grid; the tightest row (a
  // cell with a hint in a short band) sets the ceiling for the whole card.
  const sharedMaxSize = grid.reduce((min, item, i) => {
    const maxSize = layout.valueMaxSize(Math.floor(i / 2), {
      labelSize: GRID_LABEL_SIZE,
      hintSize: GRID_HINT_SIZE,
      hasHint: Boolean(item.hint),
      maxValueSize: GRID_VALUE_MAX_SIZE,
    });
    return Math.min(min, maxSize);
  }, GRID_VALUE_MAX_SIZE);

  grid.forEach((item, i) => {
    drawGridCell(
      ctx,
      layout,
      Math.floor(i / 2),
      i % 2,
      item,
      skin.ink,
      GRID_LABEL_SIZE,
      GRID_HINT_SIZE,
      sharedMaxSize,
    );
  });

  drawCaption(ctx, G, card.caption, skin.ink);
}

const BAR_LABEL_MAX_SIZE = 24;
const BAR_LABEL_MIN_SIZE = 16;
const BAR_LABEL_MIN_GAP = 8;
/** Non-highlight bars mirror the DOM's `currentColor` at `opacity-70`. */
const BAR_FILL_ALPHA = 0.7;

interface BarLabelLayout {
  size: number;
  /** Lines to draw per bar; empty for bars that keep no label. */
  lines: string[][];
  labelled: Set<number>;
}

/**
 * Splits a long label into two lines at the space nearest its middle, so
 * multi-word categories ("Voice notes", "Contact cards") stay legible in a
 * narrow slot. Short labels and single words stay on one line.
 */
function wrapBarLabel(ctx: CanvasRenderingContext2D, text: string, slot: number): string[] {
  const gap = Math.max(2, Math.round(slot * 0.04));
  if (ctx.measureText(text).width <= slot - gap) return [text];
  const spaces: number[] = [];
  for (let i = 0; i < text.length; i++) if (text[i] === " ") spaces.push(i);
  if (spaces.length === 0) return [text];
  const middle = text.length / 2;
  const cut = spaces.reduce((best, i) => (Math.abs(i - middle) < Math.abs(best - middle) ? i : best), spaces[0]);
  const first = text.slice(0, cut).trim();
  const second = text.slice(cut + 1).trim();
  if (!first || !second) return [text];
  const maxLine = Math.max(ctx.measureText(first).width, ctx.measureText(second).width);
  return maxLine < ctx.measureText(text).width ? [first, second] : [text];
}

/**
 * Picks a label size and subset for the vertical bar chart. Prefers showing as
 * many labels as possible (smallest step) at the largest font that still clears
 * every neighbour; dense hour charts keep their every-third-bar cadence.
 */
function layoutBarLabels(
  ctx: CanvasRenderingContext2D,
  texts: string[],
  slot: number,
  minStep: number,
): BarLabelLayout {
  const count = texts.length;
  for (let step = Math.max(1, Math.floor(minStep)); step <= count; step++) {
    const indices = labelledIndices(count, step);
    for (let size = BAR_LABEL_MAX_SIZE; size >= BAR_LABEL_MIN_SIZE; size -= 2) {
      setBody(ctx, 600, size);
      const lines = texts.map((text) => wrapBarLabel(ctx, text, slot));
      const widths = lines.map((ls) => Math.max(...ls.map((line) => ctx.measureText(line).width)));
      if (!labelsFit(widths, slot, indices, BAR_LABEL_MIN_GAP)) continue;
      const labelled = new Set(indices);
      return {
        size,
        lines: lines.map((ls, i) => (labelled.has(i) ? ls : [])),
        labelled,
      };
    }
  }
  // Nothing fits even at one label: draw none rather than overlap.
  return { size: BAR_LABEL_MIN_SIZE, lines: texts.map(() => []), labelled: new Set() };
}

function drawBars(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const items = card.items;
  if (!items || items.length === 0) return;
  let topCursor = drawCardHead(ctx, G, card, skin.ink, 68);
  const width = G.contentRight - G.contentLeft;
  if (card.subtitle) {
    const fit = fitLines(ctx, card.subtitle, width, 2, 32, 24, 600, "body");
    setBody(ctx, 600, fit.size);
    ctx.fillStyle = skin.ink;
    topCursor = drawLines(ctx, fit.lines, G.contentLeft, topCursor + 24, Math.round(fit.size * 1.3)) + 6;
  }
  const chartBottom = G.footerY - (card.caption ? 170 : 90);
  const chartTop = topCursor + 50;
  const max = Math.max(1, ...items.map((i) => i.value));

  if (items.length <= 6) {
    const rowH = Math.min(170, (chartBottom - chartTop) / items.length);
    const barH = 24;
    items.forEach((item, i) => {
      const y = chartTop + i * rowH;
      setBody(ctx, 700, 35);
      ctx.fillStyle = skin.ink;
      ctx.textAlign = "left";
      ctx.fillText(item.label, G.contentLeft, y + 34);
      setBody(ctx, 600, 30);
      ctx.textAlign = "right";
      ctx.fillText(item.display ?? String(item.value), G.contentRight, y + 34);
      const barY = y + 58;
      ctx.lineWidth = 3;
      ctx.strokeStyle = skin.ink;
      roundRect(ctx, G.contentLeft, barY, width, barH, 2);
      ctx.stroke();
      const bw = Math.max(barH, (item.value / max) * width);
      roundRect(ctx, G.contentLeft, barY, bw, barH, 2);
      ctx.fillStyle = item.highlight ? skin.tagBg : skin.ink;
      ctx.fill();
    });
  } else {
    const n = items.length;
    const slot = width / n;
    const barW = Math.max(8, slot * 0.6);
    const areaH = Math.max(160, chartBottom - chartTop - 60);
    const baseY = chartTop + areaH;

    // Ground line in the same quiet ink as the grid rules.
    ctx.save();
    ctx.strokeStyle = rgba(skin.ink, GRID_RULE_ALPHA);
    ctx.lineWidth = GRID_RULE_WIDTH;
    ctx.beginPath();
    ctx.moveTo(G.contentLeft, baseY + 2);
    ctx.lineTo(G.contentRight, baseY + 2);
    ctx.stroke();
    ctx.restore();

    // Filled bars like the DOM card: the highlight uses the skin's bar colour,
    // the rest currentColor at 70% opacity.
    const labels = layoutBarLabels(ctx, items.map((item) => item.label), slot, n > 12 ? 3 : 1);
    items.forEach((item, i) => {
      const h = Math.max(6, (item.value / max) * areaH);
      const x = G.contentLeft + i * slot + (slot - barW) / 2;
      roundRect(ctx, x, baseY - h, barW, h, 2);
      ctx.fillStyle = item.highlight ? skin.bar : rgba(skin.ink, BAR_FILL_ALPHA);
      ctx.fill();
    });

    setBody(ctx, 600, labels.size);
    ctx.fillStyle = skin.ink;
    ctx.textAlign = "center";
    const labelLineH = Math.round(labels.size * 1.25);
    const labelTop = baseY + 28 + Math.round(labels.size * BODY_CAP_RATIO);
    items.forEach((item, i) => {
      if (!labels.labelled.has(i)) return;
      const cx = G.contentLeft + i * slot + slot / 2;
      labels.lines[i].forEach((line, li) => {
        ctx.fillText(line, cx, labelTop + li * labelLineH);
      });
    });
  }

  drawCaption(ctx, G, card.caption, skin.ink);
}

function drawWords(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const words = card.words;
  if (!words || words.length === 0) return;
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 68);
  const width = G.contentRight - G.contentLeft;
  const startY = headEnd + 50;
  const endY = G.footerY - (card.caption ? 180 : 90);
  const rowH = Math.min(170, (endY - startY) / words.length);

  words.forEach((w, i) => {
    const y = startY + i * rowH;
    const size = fitSingleLine(ctx, w.word, width - 180, Math.min(92, rowH * 0.62), 30, 400, "display");
    setDisplay(ctx, size);
    ctx.fillStyle = skin.ink;
    ctx.textAlign = "left";
    ctx.fillText(w.word, G.contentLeft, y + rowH * 0.66);
    setBody(ctx, 700, 30);
    ctx.textAlign = "right";
    ctx.fillText(`×${w.count}`, G.contentRight, y + rowH * 0.66);
    ctx.strokeStyle = skin.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(G.contentLeft, y + rowH - 4);
    ctx.lineTo(G.contentRight, y + rowH - 4);
    ctx.stroke();
  });

  drawCaption(ctx, G, card.caption, skin.ink);
}

function drawEmojis(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const emojis = card.emojis;
  if (!emojis || emojis.length === 0) return;
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 68);
  const width = G.contentRight - G.contentLeft;
  const cols = 4;
  const rows = Math.ceil(emojis.length / cols);
  const startY = headEnd + 60;
  const endY = G.footerY - (card.caption ? 170 : 80);
  const cellW = width / cols;
  const cellH = Math.min(300, (endY - startY) / rows);
  const emojiSize = Math.min(126, Math.floor(cellH * 0.5));

  emojis.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = G.contentLeft + col * cellW + cellW / 2;
    const cy = startY + row * cellH + cellH * 0.42;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${emojiSize}px ${emojiFont()}`;
    ctx.fillStyle = skin.ink;
    ctx.fillText(item.emoji, cx, cy);
    setBody(ctx, 700, 30);
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`×${item.count}`, cx, cy + emojiSize * 0.62 + 36);
  });

  drawCaption(ctx, G, card.caption, skin.ink);
}

const ARCHETYPE_TITLE_START = 104;
const ARCHETYPE_TITLE_MIN = 40;
const ARCHETYPE_TITLE_MAX_LINES = 4;
const ARCHETYPE_PILL_START = 32;
const ARCHETYPE_PILL_TOP_GAP = 16;
const ARCHETYPE_PILL_BOTTOM_GAP = 36;
const ARCHETYPE_CAPTION_START = 34;
const ARCHETYPE_CAPTION_MIN = 20;
const ARCHETYPE_CAPTION_MAX_LINES = 4;
const ARCHETYPE_CAPTION_TOP_GAP = 24;
/** Space between the text above and the grid's top rule. */
const ARCHETYPE_GRID_GAP = 40;
/** Rows never get shorter than this: the header shrinks first, never the grid. */
const ARCHETYPE_GRID_MIN_ROW_H = 140;

function drawArchetype(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const width = G.contentRight - G.contentLeft;
  setBody(ctx, 700, 27);
  ctx.fillStyle = skin.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (card.label) ctx.fillText(card.label, G.contentLeft, G.labelY);

  const grid = card.grid ?? [];
  const rows = Math.ceil(grid.length / 2);
  const gridBottom = G.footerY - 60;
  // The grid is always drawn below the header text, so the header has to fit in
  // the band that is left once the grid's minimum height is reserved. Without
  // this, a long title + tagline + blurb pushed the grid up over the caption.
  const headerBudget =
    rows > 0
      ? gridBottom - rows * ARCHETYPE_GRID_MIN_ROW_H - ARCHETYPE_GRID_GAP - G.contentTop
      : gridBottom - G.contentTop;

  const subSize = card.subtitle
    ? fitSingleLine(ctx, card.subtitle, width - 48, ARCHETYPE_PILL_START, 20, 700, "body")
    : 0;
  const pillH = card.subtitle ? Math.max(56, Math.round(subSize * 1.75)) : 0;
  const pillBlock = card.subtitle
    ? ARCHETYPE_PILL_TOP_GAP + pillH + ARCHETYPE_PILL_BOTTOM_GAP
    : 0;

  // Keep the design sizes when they fit (story, poster). When the band is tight
  // (square with a three-line title), shrink the title first and then the blurb.
  let titleFit: Fit | null = null;
  let captionFit: Fit | null = null;
  if (card.caption) {
    let capStart = ARCHETYPE_CAPTION_START;
    while (capStart >= ARCHETYPE_CAPTION_MIN) {
      const cap = fitLines(
        ctx,
        card.caption,
        width,
        ARCHETYPE_CAPTION_MAX_LINES,
        capStart,
        ARCHETYPE_CAPTION_MIN,
        600,
        "body",
      );
      const capBlock = ARCHETYPE_CAPTION_TOP_GAP + cap.lines.length * Math.round(cap.size * 1.34);
      const titleBudget = headerBudget - pillBlock - capBlock;
      if (titleBudget > 0) {
        const fit = fitDisplayWithBudget(
          ctx,
          card.title,
          width - 12,
          ARCHETYPE_TITLE_MAX_LINES,
          ARCHETYPE_TITLE_START,
          ARCHETYPE_TITLE_MIN,
          titleBudget,
        );
        if (fit) {
          titleFit = fit;
          captionFit = cap;
          break;
        }
      }
      if (cap.size <= ARCHETYPE_CAPTION_MIN) break;
      capStart = cap.size - 2;
    }
  } else {
    const titleBudget = headerBudget - pillBlock;
    titleFit =
      titleBudget > 0
        ? fitDisplayWithBudget(
            ctx,
            card.title,
            width - 12,
            ARCHETYPE_TITLE_MAX_LINES,
            ARCHETYPE_TITLE_START,
            ARCHETYPE_TITLE_MIN,
            titleBudget,
          )
        : null;
  }

  // Content longer than the card: draw it at the minimum sizes anyway and let the
  // grid sit below it (rows compress) rather than letting anything overlap.
  if (!titleFit) {
    titleFit = fitLines(
      ctx,
      card.title,
      width - 12,
      ARCHETYPE_TITLE_MAX_LINES,
      ARCHETYPE_TITLE_MIN,
      ARCHETYPE_TITLE_MIN,
      400,
      "display",
    );
    captionFit = card.caption
      ? fitLines(
          ctx,
          card.caption,
          width,
          ARCHETYPE_CAPTION_MAX_LINES,
          ARCHETYPE_CAPTION_MIN,
          ARCHETYPE_CAPTION_MIN,
          600,
          "body",
        )
      : null;
  }

  setDisplay(ctx, titleFit.size);
  ctx.fillStyle = skin.ink;
  let cursor = drawLines(
    ctx,
    titleFit.lines,
    G.contentLeft,
    G.contentTop + titleFit.size,
    Math.round(titleFit.size * 1.02),
  );

  if (card.subtitle) {
    setBody(ctx, 700, subSize);
    const pillW = Math.min(width, ctx.measureText(card.subtitle).width + 40);
    roundRect(ctx, G.contentLeft, cursor + ARCHETYPE_PILL_TOP_GAP, pillW, pillH, pillH / 2);
    ctx.fillStyle = skin.tagBg;
    ctx.fill();
    ctx.fillStyle = skin.tagInk;
    ctx.fillText(
      card.subtitle,
      G.contentLeft + 20,
      cursor + ARCHETYPE_PILL_TOP_GAP + pillH * 0.64,
    );
    cursor += pillBlock;
  }
  if (captionFit) {
    setBody(ctx, 600, captionFit.size);
    ctx.fillStyle = skin.ink;
    cursor = drawLines(
      ctx,
      captionFit.lines,
      G.contentLeft,
      cursor + ARCHETYPE_CAPTION_TOP_GAP,
      Math.round(captionFit.size * 1.34),
    );
  }

  if (grid.length > 0) {
    const layout = layoutGrid({
      contentLeft: G.contentLeft,
      contentRight: G.contentRight,
      top: cursor + ARCHETYPE_GRID_GAP,
      bottom: gridBottom,
      rows,
      padY: 28,
      maxRowHeight: 210,
    });
    drawGridRules(ctx, layout, skin.ink);
    grid.forEach((item, i) => {
      drawGridCell(
        ctx,
        layout,
        Math.floor(i / 2),
        i % 2,
        item,
        skin.ink,
        24,
        24,
        62,
      );
    });
  }
}

function drawOutro(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const width = G.contentRight - G.contentLeft;
  setBody(ctx, 700, 27);
  ctx.fillStyle = skin.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (card.label) ctx.fillText(card.label, G.contentLeft, G.labelY);

  let y = G.contentTop + 140;
  const wordmarkSize = fitSingleLine(ctx, "Whatstat", width, 150, 64, 400, "display");
  setDisplay(ctx, wordmarkSize);
  ctx.fillStyle = skin.ink;
  ctx.fillText("Whatstat", G.contentLeft, y);
  y += 64;

  const titleFit = fitLines(ctx, card.title, width, 3, 62, 36, 400, "display");
  setDisplay(ctx, titleFit.size);
  ctx.fillStyle = skin.ink;
  y = drawLines(ctx, titleFit.lines, G.contentLeft, y, Math.round(titleFit.size * 1.06)) + 12;

  if (card.subtitle) {
    const fit = fitLines(ctx, card.subtitle, width, 4, 36, 24, 600, "body");
    setBody(ctx, 600, fit.size);
    ctx.fillStyle = skin.ink;
    y = drawLines(ctx, fit.lines, G.contentLeft, y + 26, Math.round(fit.size * 1.34)) + 8;
  }
  if (card.caption) {
    const fit = fitLines(ctx, card.caption, width - 48, 3, 32, 24, 700, "body");
    setBody(ctx, 700, fit.size);
    const pillH = fit.lines.length * Math.round(fit.size * 1.34) + 34;
    roundRect(ctx, G.contentLeft, y + 28, width, pillH, 28);
    ctx.fillStyle = skin.tagBg;
    ctx.fill();
    ctx.fillStyle = skin.tagInk;
    drawLines(ctx, fit.lines, G.contentLeft + 24, y + 28 + 34 + fit.size * 0.35, Math.round(fit.size * 1.34));
  }
}

export interface RenderOptions {
  card: StoryCard;
  format: ShareFormat;
  archetypeId?: string;
}

export async function renderShareCard({ card, format }: RenderOptions): Promise<Blob> {
  const { w, h } = SHARE_SIZES[format];
  const G = geometryFor(format);
  const skin = skinOf(card.skin);

  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await Promise.all([
        document.fonts.load('800 64px "Syne"'),
        document.fonts.load('700 24px "Geist"'),
        document.fonts.load('600 24px "Geist"'),
        document.fonts.ready,
      ]);
    } catch {
      /* proceed with fallback fonts */
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available on this device.");

  ctx.textBaseline = "alphabetic";
  drawFrame(ctx, G, skin);

  switch (card.kind) {
    case "cover":
    case "stat":
      drawCoverOrStat(ctx, G, card, skin);
      break;
    case "split":
      drawSplit(ctx, G, card, skin);
      break;
    case "grid":
      drawGrid(ctx, G, card, skin);
      break;
    case "bars":
      drawBars(ctx, G, card, skin);
      break;
    case "words":
      drawWords(ctx, G, card, skin);
      break;
    case "emojis":
      drawEmojis(ctx, G, card, skin);
      break;
    case "archetype":
      drawArchetype(ctx, G, card, skin);
      break;
    case "outro":
      drawOutro(ctx, G, card, skin);
      break;
  }

  drawCardFoot(ctx, G, skin.ink);
  drawGrain(ctx, G, card.skin === "ink");

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not render the image on this device."));
    }, "image/png");
  });
}

export interface RenderAllMeta {
  /** Chat name for the exported file names. */
  title: string;
  /** Year window for the exported file names. */
  year: number | "all";
}

/** Convenience for the UI: render every story card in one format. */
export async function renderAllCards(
  cards: StoryCard[],
  format: ShareFormat,
  meta: RenderAllMeta,
): Promise<{ card: StoryCard; blob: Blob; filename: string }[]> {
  const out: { card: StoryCard; blob: Blob; filename: string }[] = [];
  for (const card of cards) {
    const blob = await renderShareCard({ card, format });
    out.push({
      card,
      blob,
      filename: shareCardFileName({
        title: meta.title,
        year: meta.year,
        card: card.id,
        format: SHARE_SIZES[format].file,
      }),
    });
  }
  return out;
}
