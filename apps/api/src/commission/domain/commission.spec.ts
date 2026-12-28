import { calculateCommission } from "./commission.js";

describe("calculateCommission", () => {
  it("takes 5% of the profit, not of the sales price", () => {
    const commission = calculateCommission([{ quantity: 2, unitPrice: 1000, unitCost: 400 }]);
    expect(commission).toEqual({ revenue: 2000, cost: 800, profit: 1200, rateBps: 500, amount: 60 });
  });

  it("lets a loss on one item offset the profit on another", () => {
    const { profit, amount } = calculateCommission([
      { quantity: 1, unitPrice: 1000, unitCost: 0 },
      { quantity: 1, unitPrice: 100, unitCost: 500 },
    ]);
    expect(profit).toBe(600);
    expect(amount).toBe(30);
  });

  it("never pays the shop for selling at a loss", () => {
    const { profit, amount } = calculateCommission([{ quantity: 1, unitPrice: 100, unitCost: 300 }]);
    expect(profit).toBe(-200);
    expect(amount).toBe(0);
  });

  it("rounds to a whole minor unit", () => {
    expect(calculateCommission([{ quantity: 1, unitPrice: 510, unitCost: 0 }]).amount).toBe(26); // 25.5
    expect(calculateCommission([{ quantity: 1, unitPrice: 509, unitCost: 0 }]).amount).toBe(25); // 25.45
  });
});
