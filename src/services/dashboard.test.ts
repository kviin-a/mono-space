import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Prisma } from "@prisma/client";
import {
  getDashboardTimeWindows,
  summarizeIngredientStock,
} from "./dashboard.service";

describe("getDashboardTimeWindows", () => {
  it("uses Jakarta calendar days across the UTC date boundary", () => {
    const windows = getDashboardTimeWindows(
      new Date("2026-12-25T18:30:00.000Z"),
    );

    assert.equal(windows.todayDate, "2026-12-26");
    assert.equal(windows.todayStart.toISOString(), "2026-12-25T17:00:00.000Z");
    assert.equal(
      windows.tomorrowStart.toISOString(),
      "2026-12-26T17:00:00.000Z",
    );
    assert.equal(windows.weekStart.toISOString(), "2026-12-19T17:00:00.000Z");
    assert.equal(windows.usageStart.toISOString(), "2026-12-12T17:00:00.000Z");
  });
});

describe("summarizeIngredientStock", () => {
  it("classifies stock from precise coverage and leaves coverage unknown without sales", () => {
    const critical = summarizeIngredientStock(
      new Prisma.Decimal("2"),
      new Prisma.Decimal("5"),
      new Prisma.Decimal("14"),
    );
    const nearCritical = summarizeIngredientStock(
      new Prisma.Decimal("2.04"),
      new Prisma.Decimal("5"),
      new Prisma.Decimal("14"),
    );
    const noUsage = summarizeIngredientStock(
      new Prisma.Decimal("1"),
      new Prisma.Decimal("2"),
      new Prisma.Decimal("0"),
    );
    const outOfStock = summarizeIngredientStock(
      new Prisma.Decimal("0"),
      new Prisma.Decimal("2"),
      new Prisma.Decimal("0"),
    );

    assert.equal(critical.status, "CRITICAL");
    assert.equal(critical.daysOfCover?.toString(), "2");
    assert.equal(nearCritical.status, "LOW_STOCK");
    assert.equal(nearCritical.daysOfCover?.toString(), "2.04");
    assert.equal(noUsage.status, "LOW_STOCK");
    assert.equal(noUsage.dailyUsageAverage.toString(), "0");
    assert.equal(noUsage.daysOfCover, null);
    assert.equal(outOfStock.status, "OUT_OF_STOCK");
  });
});
