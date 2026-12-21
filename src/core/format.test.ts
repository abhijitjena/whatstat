import { describe, expect, it } from "vitest";
import { formatHour, formatHourShort } from "./format";

describe("formatHour", () => {
  it("always uses a 12-hour clock with upper-case AM/PM", () => {
    expect(formatHour(0)).toMatch(/^12\s?AM$/);
    expect(formatHour(10)).toMatch(/^10\s?AM$/);
    expect(formatHour(12)).toMatch(/^12\s?PM$/);
    expect(formatHour(22)).toMatch(/^10\s?PM$/);
    expect(formatHour(23)).toMatch(/^11\s?PM$/);
  });

  it("keeps compact 24-hour labels for chart axes", () => {
    expect(formatHourShort(22)).toBe("22");
    expect(formatHourShort(9)).toBe("09");
  });
});
