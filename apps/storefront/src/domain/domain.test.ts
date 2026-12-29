import { slotsByHour } from "./pickup";
import { changeQuantity, countOf, emptyBasket, quantityOf, totalOf } from "./basket";
import { formatDay, formatMoney, formatTime } from "./format";

const item = (id: string, price: number) => ({ id, price, name: id, description: "", category: "", soldOut: false });
const latte = item("latte", 620);
const cake = item("cake", 480);

describe("basket", () => {
  it("adds up items and totals", () => {
    let basket = changeQuantity(emptyBasket, latte, 1);
    basket = changeQuantity(basket, latte, 1);
    basket = changeQuantity(basket, cake, 1);
    expect(countOf(basket)).toBe(3);
    expect(totalOf(basket)).toBe(1720);
  });

  it("drops a line when its last item is taken away", () => {
    const basket = changeQuantity(emptyBasket, latte, 1);
    expect(changeQuantity(basket, latte, -1)).toEqual([]);
    expect(changeQuantity(emptyBasket, latte, -1)).toEqual([]);
  });

  it("stops at the largest quantity the API accepts", () => {
    expect(quantityOf(changeQuantity(emptyBasket, latte, 60), "latte")).toBe(50);
  });
});

describe("format", () => {
  it("knows that yen has no minor unit", () => {
    expect(formatMoney(1650, "JPY")).toBe("¥1,650");
    expect(formatMoney(650, "EUR")).toBe("€6.50");
  });

  it("shows times on the shop's clock", () => {
    expect(formatTime("2026-06-10T01:15:00Z", "Asia/Tokyo")).toBe("10:15");
    expect(formatDay("2026-06-09T15:30:00Z", "Asia/Tokyo")).toBe("6月10日(水)");
  });
});

it("groups pickup times by the hour on the shop's clock", () => {
  const slots = ["2026-06-09T22:30:00Z", "2026-06-09T22:45:00Z", "2026-06-09T23:00:00Z"];
  expect([...slotsByHour(slots, "Asia/Tokyo")]).toEqual([
    ["7", slots.slice(0, 2)],
    ["8", slots.slice(2)],
  ]);
});
