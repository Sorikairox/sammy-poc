import { choosePort, restartDelay } from "./instance.js";

it("gives a new shop the first free port", () => {
  expect(choosePort([])).toBe(9001);
  expect(choosePort([9001, 9003])).toBe(9002);
  expect(choosePort([9001], 9100)).toBe(9100);
  expect(() => choosePort([9001], 9001)).toThrow("Another shop has port 9001");
});

it("waits longer after each crash, up to a minute", () => {
  expect([1, 2, 3, 20].map(restartDelay)).toEqual([1000, 2000, 4000, 60_000]);
});
