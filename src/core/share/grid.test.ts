import { describe, expect, it } from "vitest";
import {
  BODY_CAP_RATIO,
  DISPLAY_CAP_RATIO,
  DISPLAY_DESCENDER_RATIO,
  GRID_HINT_GAP,
  GRID_LABEL_VALUE_GAP,
  GRID_MAX_ROW_HEIGHT,
  GRID_PAD_X,
  GRID_VALUE_MAX_SIZE,
  GRID_VALUE_MIN_SIZE,
  layoutGrid,
} from "./grid";
import { SHARE_SIZES, geometryFor, type ShareFormat } from "./render";

const FORMATS = Object.keys(SHARE_SIZES) as ShareFormat[];
const ROWS = 2;
const LABEL = 27;
const HINT = 25;
const CAPTION_RESERVE = 150;

describe("share card grid layout", () => {
  it("puts horizontal rules on the cell boundaries and closes the grid", () => {
    const layout = layoutGrid({ contentLeft: 108, contentRight: 972, top: 506, bottom: 1666, rows: ROWS });

    expect(layout.rules).toHaveLength(ROWS + 1);
    expect(layout.rules[0]).toBe(layout.top);
    expect(layout.rules[layout.rules.length - 1]).toBe(layout.bottom);
    for (let r = 1; r < layout.rules.length; r++) {
      expect(layout.rules[r] - layout.rules[r - 1]).toBe(layout.rowH);
    }

    // The vertical rule spans exactly the grid — no dangling overhang above the labels.
    expect(layout.verticalX).toBe(108 + 432);
    expect(layout.verticalTop).toBe(layout.top);
    expect(layout.verticalBottom).toBe(layout.bottom);
  });

  it("caps row height so the band above the caption stays clear", () => {
    const layout = layoutGrid({ contentLeft: 108, contentRight: 972, top: 506, bottom: 1666, rows: ROWS });

    expect(layout.rowH).toBe(GRID_MAX_ROW_HEIGHT);
    expect(layout.bottom).toBe(506 + GRID_MAX_ROW_HEIGHT * ROWS);
    expect(layout.bottom).toBeLessThan(1666);
  });

  it("shrinks rows when the band is shorter than the capped grid", () => {
    const layout = layoutGrid({ contentLeft: 92, contentRight: 988, top: 490, bottom: 850, rows: ROWS });

    expect(layout.rowH).toBe(Math.floor((850 - 490) / ROWS));
    expect(layout.bottom).toBeLessThanOrEqual(850);
    expect(layout.verticalBottom).toBe(layout.bottom);
  });

  describe.each(FORMATS)("%s card", (format) => {
    const G = geometryFor(format);
    const top = G.contentTop + 290;
    const bottom = G.footerY - CAPTION_RESERVE;
    const layout = layoutGrid({
      contentLeft: G.contentLeft,
      contentRight: G.contentRight,
      top,
      bottom,
      rows: ROWS,
    });

    it("stays inside the band between the title and the caption", () => {
      expect(layout.top).toBe(top);
      expect(layout.bottom).toBeLessThanOrEqual(bottom);
      expect(layout.rowH).toBeGreaterThan(0);
    });

    it("keeps a gutter on both sides of the vertical rule", () => {
      expect(layout.columnX(0)).toBe(G.contentLeft);
      expect(layout.columnX(1)).toBe(layout.verticalX + GRID_PAD_X);
      // Left column text ends GRID_PAD_X before the vertical rule; right column ends at the content edge.
      expect(layout.columnX(0) + layout.textWidth).toBe(layout.verticalX - GRID_PAD_X);
      expect(layout.columnX(1) + layout.textWidth).toBe(G.contentRight);
    });

    it("clears the label, value and hint from every rule", () => {
      for (let row = 0; row < ROWS; row++) {
        const rowTop = layout.rowTop(row);
        const rowBottom = layout.rowBottom(row);

        // Label glyph tops sit padY below the top rule.
        const labelBaseline = layout.labelBaseline(row, LABEL);
        expect(labelBaseline - LABEL * BODY_CAP_RATIO).toBeGreaterThanOrEqual(rowTop + layout.padY - 0.5);

        for (const hasHint of [false, true]) {
          const text = { labelSize: LABEL, hintSize: HINT, hasHint };
          const heightMax = layout.valueMaxSize(row, text);
          expect(heightMax).toBeGreaterThan(0);
          expect(heightMax).toBeLessThanOrEqual(GRID_VALUE_MAX_SIZE);

          const size = Math.max(GRID_VALUE_MIN_SIZE, Math.min(GRID_VALUE_MAX_SIZE, heightMax));
          const baseline = layout.valueBaseline(row, size, text);
          const capTop = baseline - size * DISPLAY_CAP_RATIO;
          const descenderBottom = baseline + size * DISPLAY_DESCENDER_RATIO;

          // The value never rises into the label block.
          expect(capTop).toBeGreaterThanOrEqual(
            rowTop + layout.padY + LABEL + GRID_LABEL_VALUE_GAP - 0.5,
          );
          // Glyphs stay inside the cell and never reach the bottom rule.
          expect(descenderBottom).toBeLessThanOrEqual(rowBottom - 4);

          if (hasHint) {
            const hintBaseline = layout.hintBaseline(row);
            expect(hintBaseline).toBe(rowBottom - layout.padY);
            // The value's descenders clear the hint glyphs.
            expect(descenderBottom).toBeLessThanOrEqual(
              hintBaseline - HINT * BODY_CAP_RATIO - GRID_HINT_GAP + 0.5,
            );
          }
        }
      }
    });
  });
});
