import { changeQuantity, countOf, emptyBasket, quantityOf, totalOf } from "./basket";
import { formatMoney, formatTime } from "./format";

const item = (id: string, price: number) => ({ id, price, name: id, description: "", category: "" });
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
    expect(formatMoney(650, "JPY", "en-US")).toBe("¥650");
    expect(formatMoney(650, "USD", "en-US")).toBe("$6.50");
  });

  it("shows times on the shop's clock", () => {
    expect(formatTime("2026-06-10T01:15:00Z", "Asia/Tokyo", "en-GB")).toBe("10:15");
  });
});
