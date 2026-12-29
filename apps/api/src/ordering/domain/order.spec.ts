import type { MenuItem } from "../../catalog/domain/menu-item.js";
import { priceLines } from "./order.js";

const item: MenuItem = {
  id: "latte",
  name: "ラテ",
  description: "",
  category: "コーヒー",
  price: 600,
  cost: 150,
  taxRateBps: 800,
  commissionRateBps: 500,
  stock: 3,
};
const order = (stock: number | null, ...quantities: number[]) =>
  priceLines([{ ...item, stock }], quantities.map((quantity) => ({ itemId: "latte", quantity })));

it("sells what is left, and not more", () => {
  expect(order(3, 3)).toHaveLength(1);
  expect(() => order(3, 4)).toThrow("残り3点");
});

it("sells nothing that is sold out", () => {
  expect(() => order(0, 1)).toThrow("「ラテ」は売り切れました");
});

it("adds up lines of the same item", () => {
  expect(() => order(3, 2, 2)).toThrow("残り3点");
});

it("has no limit when nobody counts", () => {
  expect(order(null, 50)).toHaveLength(1);
});
