import { describe, expect, it } from "vitest";
import {
  calculateCommission,
  calculateEarnings,
  fromMinorUnits,
  isValidCommissionRate,
  type Sale,
  stripeCardFee,
  toMinorUnits,
} from "./index.js";

const sale = (changes: Partial<Sale> = {}): Sale => ({
  quantity: 1,
  unitPrice: 1100,
  unitCost: 400,
  taxRateBps: 1000,
  commissionRateBps: 500,
  ...changes,
});

describe("calculateCommission", () => {
  it("takes the rate on the margin after tax", () => {
    // 1100 holds 100 of tax. 1000 - 400 = 600 margin.
    expect(calculateCommission([sale()])).toEqual({ revenue: 1100, tax: 100, cost: 400, profit: 600, amount: 30 });
  });

  it("uses each product's own rate", () => {
    expect(calculateCommission([sale({ commissionRateBps: 300 }), sale({ commissionRateBps: 1000 })]).amount).toBe(78);
  });

  it("takes nothing on a loss, and doesn't let it lower the rest", () => {
    const loss = sale({ unitCost: 1600, commissionRateBps: 10_000 });
    expect(calculateCommission([loss]).amount).toBe(0);
    expect(calculateCommission([sale(), loss])).toMatchObject({ profit: 0, amount: 30 });
  });

  it("rounds the order once, to a whole minor unit", () => {
    const small = sale({ unitPrice: 9, unitCost: 0, taxRateBps: 0 }); // 0.45 each
    expect(calculateCommission([small]).amount).toBe(0);
    expect(calculateCommission([small, small]).amount).toBe(1);
  });
});

describe("isValidCommissionRate", () => {
  it.each([
    [299, false],
    [300, true],
    [10_000, true],
    [10_001, false],
    [350.5, false],
    [Number.NaN, false],
  ])("%d is %s", (rate, valid) => expect(isValidCommissionRate(rate)).toBe(valid));
});

describe("calculateEarnings", () => {
  it("leaves the margin minus the commission and the card fee on the full price", () => {
    // 2.9% of 1100 is 31.9, plus 30.
    expect(calculateEarnings([sale()], stripeCardFee("us"))).toMatchObject({ amount: 30, cardFee: 62, left: 508 });
  });

  it("can be negative", () => {
    expect(calculateEarnings([sale({ unitPrice: 100, unitCost: 80 })], stripeCardFee("US")).left).toBeLessThan(0);
  });

  it("says when the card fee is unknown", () => {
    expect(calculateEarnings([sale()], stripeCardFee("XX"))).toMatchObject({ cardFee: null, left: 570 });
  });
});

it("converts between Medusa's decimals and minor units", () => {
  expect(toMinorUnits(4.75, "usd")).toBe(475);
  expect(toMinorUnits(19.99, "USD")).toBe(1999);
  expect(toMinorUnits(620, "jpy")).toBe(620);
  expect(fromMinorUnits(475, "USD")).toBe(4.75);
  expect(fromMinorUnits(620, "JPY")).toBe(620);
});
