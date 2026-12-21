/**
 * Picks which x-axis labels a bar chart can show without collisions.
 *
 * Labels sit centred under their bar, so clearance is measured on the glyph
 * boxes (`center ± width / 2`), not on the slot edges. The caller measures the
 * text in the chart's font and passes the widths here; this module stays pure
 * so the placement rules are unit-tested without a canvas.
 */

export interface BarLabelSelection {
  step: number;
  /** Bar indices that keep their label (0, step, 2·step, …). */
  indices: number[];
}

/** Indices of the bars that keep a label at the given step. */
export function labelledIndices(count: number, step: number): number[] {
  const indices: number[] = [];
  const by = Math.max(1, Math.floor(step));
  for (let i = 0; i < count; i += by) indices.push(i);
  return indices;
}

/**
 * True when the labels at `indices` clear each other by at least `minGap` and
 * stay inside the chart's [0, count · slot] band without touching the edges.
 */
export function labelsFit(
  widths: readonly number[],
  slot: number,
  indices: readonly number[],
  minGap = 8,
): boolean {
  if (widths.length === 0 || slot <= 0) return true;
  const chartWidth = slot * widths.length;
  let previousRight = -Infinity;
  for (const i of indices) {
    const width = widths[i] ?? 0;
    const center = (i + 0.5) * slot;
    const left = center - width / 2;
    const right = center + width / 2;
    if (left < 0 || right > chartWidth) return false;
    if (left < previousRight + minGap) return false;
    previousRight = right;
  }
  return true;
}

/**
 * Smallest step `>= minStep` whose labels fit; `null` when even one label per
 * bar position (step = count, first label only) overflows the chart.
 */
export function smallestFittingStep(
  widths: readonly number[],
  slot: number,
  minStep = 1,
  minGap = 8,
): BarLabelSelection | null {
  const count = widths.length;
  if (count === 0) return { step: Math.max(1, minStep), indices: [] };
  for (let step = Math.max(1, Math.floor(minStep)); step <= count; step++) {
    const indices = labelledIndices(count, step);
    if (labelsFit(widths, slot, indices, minGap)) return { step, indices };
  }
  return null;
}
