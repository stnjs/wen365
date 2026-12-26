import { describe, it, expect } from "vitest";
import { formatCurrency } from "~~/app/utils/numberFormatters";

describe("formatCurrency", () => {
  it.each([
    [5858.1, "$5,858.10"],
    [-42.1, "-$42.10"],
    [16156.08, "$16,156.08"],
  ])("shows %d with two decimals as %s", (value, expected) => {
    expect(formatCurrency(value)).toBe(expected);
  });

  it.each([
    [1, "$1"],
    [50004, "$50,004"],
    [0, "$0"],
    [0.999, "$1"],
  ])("shows %d, whose cents round to zero, without decimals as %s", (value, expected) => {
    expect(formatCurrency(value)).toBe(expected);
  });
});
