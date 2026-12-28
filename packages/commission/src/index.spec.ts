import { describe, expect, it } from "vitest";
import {
  calculateCommission,
  fromMinorUnits,
  isValidCommissionRate,
  leftForShop,
  type Sale,
  toMinorUnits,
} from "./index.js";

const sale = (changes: Partial<Sale> = {}): Sale => ({
  quantity: 1,
  unitPrice: 1100,
  unitCost: 400,
  taxRateBps: 1000,
  cardFeeRateBps: 360,
  commissionRateBps: 500,
  ...changes,
});

describe("calculateCommission", () => {
  it("takes the rate on the margin after tax and card fee", () => {
    // 1100 holds 100 of tax. 1000 - 400 = 600 margin, minus 39.6 of card fee: 5% of 560.4.
    const commission = calculateCommission([sale()]);
    expect(commission).toEqual({ revenue: 1100, tax: 100, cost: 400, profit: 600, cardFee: 40, amount: 28 });
    expect(leftForShop(commission)).toBe(532);
  });

  it("uses each product's own rate", () => {
    expect(calculateCommission([sale({ commissionRateBps: 300 }), sale({ commissionRateBps: 1000 })]).amount).toBe(73);
  });

  it("takes nothing on a loss, and doesn't let it lower the rest", () => {
    const loss = sale({ unitCost: 1600, commissionRateBps: 10_000 });
    expect(calculateCommission([loss]).amount).toBe(0);
    expect(calculateCommission([sale(), loss])).toMatchObject({ profit: 0, amount: 28 });
  });

  it("takes nothing when the card fee eats the margin, which leaves the shop a loss", () => {
    const commission = calculateCommission([sale({ unitCost: 980 })]);
    expect(commission).toMatchObject({ profit: 20, cardFee: 40, amount: 0 });
    expect(leftForShop(commission)).toBe(-20);
  });

  it("rounds the order once, to a whole minor unit", () => {
    const small = sale({ unitPrice: 9, unitCost: 0, taxRateBps: 0, cardFeeRateBps: 0 }); // 0.45 each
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

it("converts between Medusa's decimals and minor units", () => {
  expect(toMinorUnits(4.75, "eur")).toBe(475);
  expect(toMinorUnits(19.99, "EUR")).toBe(1999);
  expect(toMinorUnits(620, "jpy")).toBe(620);
  expect(fromMinorUnits(475, "EUR")).toBe(4.75);
  expect(fromMinorUnits(620, "JPY")).toBe(620);
});
