import { describe, it, expect } from "vitest";
import { calendarDate, daysBetween, longTermDate, lotCountdown } from "#shared/utils/holdingPeriod";

// Intent: the approved tracker contract, AC-1 — the Long-term date is the same
// calendar date one year later plus one day, in the browser's time zone.

describe("longTermDate", () => {
  it.each([
    ["2024-03-15", "2025-03-16"],
    ["2024-02-29", "2025-03-01"],
    ["2023-12-31", "2025-01-01"],
    ["2025-02-28", "2026-03-01"],
  ])("puts the Long-term date of a purchase on %s on %s", (purchase, expected) => {
    expect(longTermDate(purchase)).toBe(expected);
  });
});

describe("calendarDate", () => {
  it("reads 23:30 UTC on 31 Dec as 1 Jan in Berlin", () => {
    expect(calendarDate("2024-12-31T23:30:00Z", "Europe/Berlin")).toBe("2025-01-01");
  });

  it("reads 23:30 UTC on 31 Dec as 31 Dec in New York", () => {
    expect(calendarDate("2024-12-31T23:30:00Z", "America/New_York")).toBe("2024-12-31");
  });
});

describe("daysBetween", () => {
  it("counts whole calendar days across a month end", () => {
    expect(daysBetween("2025-01-30", "2025-03-01")).toBe(30);
  });
});

describe("lotCountdown", () => {
  it("counts the days left from today's date in the given time zone", () => {
    const now = new Date("2025-03-10T23:30:00Z");

    const countdown = lotCountdown("2024-03-15T10:00:00Z", now, "Europe/Berlin");

    expect(countdown).toEqual({
      purchaseDate: "2024-03-15",
      longTermDate: "2025-03-16",
      daysLeft: 5,
      isLongTerm: false,
    });
  });

  it("treats a Long-term date of today as long-term with 0 days left", () => {
    const now = new Date("2025-03-16T08:00:00Z");

    const countdown = lotCountdown("2024-03-15T10:00:00Z", now, "Europe/Berlin");

    expect(countdown.daysLeft).toBe(0);
    expect(countdown.isLongTerm).toBe(true);
  });

  it("is still 1 day short on the anniversary itself", () => {
    const now = new Date("2025-03-15T08:00:00Z");

    const countdown = lotCountdown("2024-03-15T10:00:00Z", now, "Europe/Berlin");

    expect(countdown.daysLeft).toBe(1);
    expect(countdown.isLongTerm).toBe(false);
  });

  it("keeps 0 days left once the Long-term date has passed", () => {
    const now = new Date("2026-01-01T08:00:00Z");

    expect(lotCountdown("2024-03-15T10:00:00Z", now, "Europe/Berlin").daysLeft).toBe(0);
  });
});
