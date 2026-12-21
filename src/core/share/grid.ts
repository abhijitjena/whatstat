/**
 * Pure layout for the 2-column stat grids on share cards (Rhythm, Connection,
 * Archetype). The DOM card renders these as a CSS grid of cells with
 * `border-current/25` rules, `py-4` vertical padding, and the value bottom-aligned
 * via `justify-between`. This module mirrors that box model so the Canvas export
 * and the live card agree: rules sit on cell boundaries, never on a baseline.
 */

/** Gutter between cell text and the cell edge (and the vertical rule). */
export const GRID_PAD_X = 32;
/** Padding above a label and below the value (or hint) inside a cell. */
export const GRID_PAD_Y = 30;
/** Row cap: rows stay compact and the leftover band stays clear above the caption. */
export const GRID_MAX_ROW_HEIGHT = 260;
/** Largest display size a grid value may use. */
export const GRID_VALUE_MAX_SIZE = 78;
/** Smallest display size a grid value is allowed to shrink to. */
export const GRID_VALUE_MIN_SIZE = 28;
/** Minimum clear space between a label and the value below it. */
export const GRID_LABEL_VALUE_GAP = 22;
/** Clear space between a value's descenders and the hint below it. */
export const GRID_HINT_GAP = 8;
/** Syne 800 cap/digit height as a fraction of font size (height fitting only). */
export const DISPLAY_CAP_RATIO = 0.72;
/** Syne 800 descender depth as a fraction of font size (height fitting only). */
export const DISPLAY_DESCENDER_RATIO = 0.22;
/** Geist 700 cap height as a fraction of font size (height fitting only). */
export const BODY_CAP_RATIO = 0.72;

export interface GridLayoutInput {
  contentLeft: number;
  contentRight: number;
  /** Top edge of the grid. */
  top: number;
  /** Lowest edge the grid may reach (above the caption band). */
  bottom: number;
  rows: number;
  padX?: number;
  padY?: number;
  maxRowHeight?: number;
}

export interface GridCellText {
  labelSize?: number;
  hintSize?: number;
  hasHint?: boolean;
  maxValueSize?: number;
}

export interface GridLayout {
  contentLeft: number;
  contentRight: number;
  top: number;
  /** Actual bottom of the grid: top + rows * rowH (never past the band). */
  bottom: number;
  rows: number;
  rowH: number;
  colW: number;
  padX: number;
  padY: number;
  /** Horizontal rule y positions: top border, internal dividers, bottom border. */
  rules: number[];
  verticalX: number;
  verticalTop: number;
  verticalBottom: number;
  /** Width available to a single line of text in either column. */
  textWidth: number;
  /** Left x of the text in a column (0 = left, 1 = right of the vertical rule). */
  columnX(col: number): number;
  rowTop(row: number): number;
  rowBottom(row: number): number;
  /** Baseline for a row's label, top-aligned in the cell. */
  labelBaseline(row: number, labelSize: number): number;
  /** Baseline for a row's hint, bottom-aligned in the cell. */
  hintBaseline(row: number): number;
  /** Largest display size whose glyphs stay clear of the label above and the padding below. */
  valueMaxSize(row: number, text?: GridCellText): number;
  /** Baseline for a row's display value at `size`, bottom-aligned (above the hint if present). */
  valueBaseline(row: number, size: number, text?: GridCellText): number;
}

/**
 * Lays out a two-column grid between `top` and `bottom`. Rows never stretch past
 * `maxRowHeight` (the leftover space stays as whitespace before the caption);
 * when the band is shorter than `rows * maxRowHeight`, the rows shrink to fit.
 */
export function layoutGrid(input: GridLayoutInput): GridLayout {
  const rows = Math.max(1, Math.floor(input.rows));
  const padX = input.padX ?? GRID_PAD_X;
  const padY = input.padY ?? GRID_PAD_Y;
  const maxRowHeight = input.maxRowHeight ?? GRID_MAX_ROW_HEIGHT;
  const width = Math.max(0, input.contentRight - input.contentLeft);
  const colW = width / 2;
  const available = Math.max(0, input.bottom - input.top);
  const rowH = Math.floor(Math.min(maxRowHeight, available / rows));
  const bottom = input.top + rowH * rows;
  const verticalX = input.contentLeft + colW;

  const rules = Array.from({ length: rows + 1 }, (_, i) => input.top + i * rowH);

  const rowTop = (row: number) => input.top + row * rowH;
  const rowBottom = (row: number) => input.top + (row + 1) * rowH;
  const hintBaseline = (row: number) => rowBottom(row) - padY;

  const hintSizeOf = (text: GridCellText | undefined) => text?.hintSize ?? 25;
  const labelSizeOf = (text: GridCellText | undefined) => text?.labelSize ?? 27;

  return {
    contentLeft: input.contentLeft,
    contentRight: input.contentRight,
    top: input.top,
    bottom,
    rows,
    rowH,
    colW,
    padX,
    padY,
    rules,
    verticalX,
    verticalTop: input.top,
    verticalBottom: bottom,
    textWidth: Math.max(0, colW - padX),
    columnX: (col: number) => input.contentLeft + col * colW + (col === 0 ? 0 : padX),
    rowTop,
    rowBottom,
    labelBaseline: (row: number, labelSize: number) =>
      rowTop(row) + padY + Math.round(labelSize * BODY_CAP_RATIO),
    hintBaseline,
    valueMaxSize: (row: number, text?: GridCellText) => {
      const labelSize = labelSizeOf(text);
      const sizeCap = text?.maxValueSize ?? GRID_VALUE_MAX_SIZE;
      // Full em box of the label is reserved, so the value never crowds its descenders.
      const capTopLimit = rowTop(row) + padY + labelSize + GRID_LABEL_VALUE_GAP;
      if (!text?.hasHint) {
        const baseline = rowBottom(row) - padY;
        const byHeight = Math.floor((baseline - capTopLimit) / DISPLAY_CAP_RATIO);
        return Math.max(0, Math.min(sizeCap, byHeight));
      }
      const hintSize = hintSizeOf(text);
      const hintGlyphTop = hintBaseline(row) - hintSize * BODY_CAP_RATIO;
      const space = hintGlyphTop - GRID_HINT_GAP - capTopLimit;
      const byHeight = Math.floor(space / (DISPLAY_CAP_RATIO + DISPLAY_DESCENDER_RATIO));
      return Math.max(0, Math.min(sizeCap, byHeight));
    },
    valueBaseline: (row: number, size: number, text?: GridCellText) => {
      if (!text?.hasHint) return rowBottom(row) - padY;
      const hintSize = hintSizeOf(text);
      const hintGlyphTop = hintBaseline(row) - hintSize * BODY_CAP_RATIO;
      return hintGlyphTop - GRID_HINT_GAP - size * DISPLAY_DESCENDER_RATIO;
    },
  };
}
