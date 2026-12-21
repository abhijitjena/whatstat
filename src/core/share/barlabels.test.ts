import { describe, expect, it } from "vitest";
import { labelsFit, labelledIndices, smallestFittingStep } from "./barlabels";

/** Measured in Geist 600 at 24px with the self-hosted font. */
const HOUR_WIDTHS = [
  13, 13, 13, 13, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27,
];
const MONTH_WIDTHS = [41, 43, 43, 41, 47, 43, 35, 47, 44, 40, 45, 44];
// Images, Videos, Voice notes, Stickers, GIFs, Documents, Contact cards, Locations, Polls, Links
const MEDIA_WIDTHS = [72, 72, 125, 88, 50, 118, 150, 88, 55, 58];

describe("bar chart x-axis labels", () => {
  it("keeps every hour label sparse: every third bar", () => {
    const slot = 864 / 24;
    const selection = smallestFittingStep(HOUR_WIDTHS, slot, 3);
    expect(selection).not.toBeNull();
    expect(selection?.step).toBe(3);
    expect(selection?.indices).toEqual([0, 3, 6, 9, 12, 15, 18, 21]);
    expect(labelsFit(HOUR_WIDTHS, slot, selection!.indices)).toBe(true);
  });

  it("shows all twelve month labels", () => {
    const slot = 864 / 12;
    const selection = smallestFittingStep(MONTH_WIDTHS, slot, 1);
    expect(selection?.step).toBe(1);
    expect(selection?.indices).toHaveLength(12);
    expect(labelsFit(MONTH_WIDTHS, slot, selection!.indices)).toBe(true);
  });

  it("thins long category labels instead of letting them collide", () => {
    const slot = 864 / 10;
    // All ten on one row collide around "Voice notes".
    expect(labelsFit(MEDIA_WIDTHS, slot, labelledIndices(10, 1), 8)).toBe(false);

    const selection = smallestFittingStep(MEDIA_WIDTHS, slot, 1, 8);
    expect(selection).not.toBeNull();
    expect(selection!.step).toBeGreaterThan(1);
    expect(labelsFit(MEDIA_WIDTHS, slot, selection!.indices, 8)).toBe(true);

    // Every drawn pair keeps the minimum gap.
    const drawn = selection!.indices.map((i) => ({
      center: (i + 0.5) * slot,
      width: MEDIA_WIDTHS[i],
    }));
    for (let k = 1; k < drawn.length; k++) {
      const gap = drawn[k].center - drawn[k].width / 2 - (drawn[k - 1].center + drawn[k - 1].width / 2);
      expect(gap).toBeGreaterThanOrEqual(8);
    }
  });

  it("returns null when no label fits even at the widest step", () => {
    const slot = 60;
    // A single word wider than its slot cannot clear the chart edge at any step.
    expect(smallestFittingStep([150, 40], slot, 1, 8)).toBeNull();
  });

  it("handles edge cases without throwing", () => {
    expect(smallestFittingStep([], 60)).toEqual({ step: 1, indices: [] });
    expect(labelsFit([], 60, [0])).toBe(true);
    expect(labelledIndices(5, 2)).toEqual([0, 2, 4]);
    expect(labelledIndices(3, 9)).toEqual([0]);
  });
});
