import type { StoryCard } from "../story";
import { SHARE_PALETTE, skinOf, type Skin } from "../story";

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

interface Geometry {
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

function geometryFor(format: ShareFormat): Geometry {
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
  setBody(ctx, 600, 21);
  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText("Made on your device. Nothing left your device.", G.contentLeft, G.footerY);
  ctx.textAlign = "right";
  setDisplay(ctx, 24);
  ctx.fillText("Whatstat", G.contentRight, G.footerY);
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  G: Geometry,
  caption: string | undefined,
  ink: string,
) {
  if (!caption) return;
  const width = G.contentRight - G.contentLeft;
  const fit = fitLines(ctx, caption, width, 3, 31, 23, 600, "body");
  setBody(ctx, 600, fit.size);
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  const lineH = Math.round(fit.size * 1.32);
  const total = fit.lines.length * lineH;
  drawLines(ctx, fit.lines, G.contentLeft, G.footerY - 56 - total + lineH, lineH);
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

  let cursor = bigY + 62;
  if (card.unit) {
    setBody(ctx, 700, 44);
    ctx.fillStyle = skin.ink;
    ctx.fillText(card.unit, G.contentLeft, cursor);
    cursor += 74;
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

function drawGrid(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const grid = card.grid;
  if (!grid || grid.length === 0) return;
  const headEnd = drawCardHead(ctx, G, card, skin.ink, 70);
  const width = G.contentRight - G.contentLeft;
  const rows = Math.ceil(grid.length / 2);
  const top = headEnd + 70;
  const bottom = G.footerY - (card.caption ? 150 : 70);
  const rowH = Math.min(G.h > 1400 ? 300 : 230, (bottom - top) / rows);
  const colW = width / 2;
  const cellPad = 26;

  ctx.strokeStyle = skin.ink;
  ctx.lineWidth = 3;
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(G.contentLeft, top + r * rowH - 24);
    ctx.lineTo(G.contentRight, top + r * rowH - 24);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(G.contentLeft + colW, top - 22);
  ctx.lineTo(G.contentLeft + colW, top + rowH * rows - 20);
  ctx.stroke();

  grid.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = G.contentLeft + col * colW + (col === 0 ? 0 : cellPad);
    const y = top + row * rowH;
    setBody(ctx, 700, 27);
    ctx.fillStyle = skin.ink;
    ctx.textAlign = "left";
    ctx.fillText(item.label, x, y + 40);
    const availH = rowH - 96;
    const size = fitSingleLine(
      ctx,
      item.value,
      colW - cellPad * 2,
      Math.max(34, Math.min(78, availH * 0.55)),
      28,
      400,
      "display",
    );
    setDisplay(ctx, size);
    ctx.fillStyle = skin.ink;
    ctx.fillText(item.value, x, y + rowH - 26);
    if (item.hint) {
      setBody(ctx, 700, 25);
      ctx.fillText(item.hint, x, y + rowH - 2);
    }
  });

  drawCaption(ctx, G, card.caption, skin.ink);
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
    ctx.strokeStyle = skin.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(G.contentLeft, baseY + 2);
    ctx.lineTo(G.contentRight, baseY + 2);
    ctx.stroke();

    items.forEach((item, i) => {
      const h = Math.max(6, (item.value / max) * areaH);
      const x = G.contentLeft + i * slot + (slot - barW) / 2;
      roundRect(ctx, x, baseY - h, barW, h, 2);
      if (item.highlight) {
        ctx.fillStyle = skin.tagBg;
        ctx.fill();
      } else {
        ctx.lineWidth = 4;
        ctx.strokeStyle = skin.ink;
        ctx.stroke();
      }
      const every = n > 12 ? 3 : 1;
      if (i % every === 0) {
        setBody(ctx, 600, 24);
        ctx.fillStyle = skin.ink;
        ctx.textAlign = "center";
        ctx.fillText(item.label, x + barW / 2, baseY + 42);
      }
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

function drawArchetype(ctx: CanvasRenderingContext2D, G: Geometry, card: StoryCard, skin: Ink) {
  const width = G.contentRight - G.contentLeft;
  setBody(ctx, 700, 27);
  ctx.fillStyle = skin.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (card.label) ctx.fillText(card.label, G.contentLeft, G.labelY);

  // Reserve right-hand slack and allow up to four lines so long names like
  // "The Photo Dumper" or "The Conversation Starter" stay whole and padded.
  const titleFit = fitLines(ctx, card.title, width - 12, 4, 104, 30, 400, "display");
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
    const subSize = fitSingleLine(ctx, card.subtitle, width - 48, 32, 20, 700, "body");
    setBody(ctx, 700, subSize);
    const pillW = Math.min(width, ctx.measureText(card.subtitle).width + 40);
    const pillH = Math.max(56, Math.round(subSize * 1.75));
    roundRect(ctx, G.contentLeft, cursor + 16, pillW, pillH, pillH / 2);
    ctx.fillStyle = skin.tagBg;
    ctx.fill();
    ctx.fillStyle = skin.tagInk;
    ctx.fillText(card.subtitle, G.contentLeft + 20, cursor + 16 + pillH * 0.64);
    cursor += pillH + 36;
  }
  if (card.caption) {
    const fit = fitLines(ctx, card.caption, width, 4, 34, 24, 600, "body");
    setBody(ctx, 600, fit.size);
    ctx.fillStyle = skin.ink;
    cursor = drawLines(ctx, fit.lines, G.contentLeft, cursor + 24, Math.round(fit.size * 1.34));
  }

  const grid = card.grid ?? [];
  if (grid.length > 0) {
    const bottom = G.footerY - 60;
    const top = Math.min(Math.max(cursor + 44, G.contentTop + 380), bottom - 220);
    const rows = Math.ceil(grid.length / 2);
    const rowH = Math.min(210, (bottom - top) / rows);
    const colW = width / 2;
    const cellPad = 22;
    ctx.strokeStyle = skin.ink;
    ctx.lineWidth = 3;
    for (let r = 1; r < rows; r++) {
      ctx.beginPath();
      ctx.moveTo(G.contentLeft, top + r * rowH - 18);
      ctx.lineTo(G.contentRight, top + r * rowH - 18);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(G.contentLeft + colW, top - 16);
    ctx.lineTo(G.contentLeft + colW, top + rowH * rows - 16);
    ctx.stroke();
    grid.forEach((item, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = G.contentLeft + col * colW + (col === 0 ? 0 : cellPad);
      const y = top + row * rowH;
      setBody(ctx, 700, 24);
      ctx.fillStyle = skin.ink;
      ctx.textAlign = "left";
      ctx.fillText(item.label, x, y + 34);
      const size = fitSingleLine(
        ctx,
        item.value,
        colW - cellPad * 2,
        Math.max(30, Math.min(62, rowH * 0.42)),
        24,
        400,
        "display",
      );
      setDisplay(ctx, size);
      ctx.fillStyle = skin.ink;
      ctx.fillText(item.value, x, y + rowH - 22);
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

/** Convenience for the UI: render every story card in one format. */
export async function renderAllCards(
  cards: StoryCard[],
  format: ShareFormat,
): Promise<{ card: StoryCard; blob: Blob; filename: string }[]> {
  const out: { card: StoryCard; blob: Blob; filename: string }[] = [];
  for (const card of cards) {
    const blob = await renderShareCard({ card, format });
    out.push({ card, blob, filename: `whatstat-${card.id}-${SHARE_SIZES[format].file}.png` });
  }
  return out;
}
