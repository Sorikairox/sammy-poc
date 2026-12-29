import type { OpeningWeek } from "../../tenancy/domain/tenant.js";
import { pickupSlots } from "./pickup-slots.js";

const nineToFive = { opens: "09:00", closes: "17:00" };
const daily: OpeningWeek = [nineToFive, nineToFive, nineToFive, nineToFive, nineToFive, nineToFive, nineToFive];
const closedOnMonday: OpeningWeek = [nineToFive, null, nineToFive, nineToFive, nineToFive, nineToFive, nineToFive];

const slots = (openingWeek: OpeningWeek, timeZone: string, now: string, nextDayPickup = true) =>
  pickupSlots({ openingWeek, timeZone, preparationMinutes: 10, nextDayPickup }, new Date(now)).map((slot) => slot.toISOString());

describe("pickupSlots", () => {
  it("starts at the first quarter hour after preparation and ends before closing", () => {
    const result = slots(daily, "UTC", "2026-06-10T15:58:00Z");
    expect(result).toEqual(["2026-06-10T16:15:00.000Z", "2026-06-10T16:30:00.000Z", "2026-06-10T16:45:00.000Z"]);
  });

  it("follows the shop's clock, not the server's", () => {
    // 07:00 in Tokyo, on the next calendar day.
    expect(slots(daily, "Asia/Tokyo", "2026-06-09T22:00:00Z")[0]).toBe("2026-06-10T00:00:00.000Z");
  });

  it("moves on to the next open day, skipping days off", () => {
    // Sunday evening; Monday is a day off.
    const result = slots(closedOnMonday, "UTC", "2026-06-07T18:00:00Z");
    expect(result[0]).toBe("2026-06-09T09:00:00.000Z");
    expect(result).toHaveLength(32);
  });

  it("keeps local opening times across a daylight saving change", () => {
    // Clocks in Paris go forward in the night to 29 March 2026: 09:00 is then 07:00 UTC, not 08:00.
    expect(slots(daily, "Europe/Paris", "2026-03-28T20:00:00Z")[0]).toBe("2026-03-29T07:00:00.000Z");
  });

  it("keeps to today when the shop takes no orders for the next day", () => {
    const sameDay = (openingWeek: OpeningWeek, now: string) => slots(openingWeek, "Asia/Tokyo", now, false);
    // 16:00 in Tokyo, then 16:50: too late to prepare anything before closing.
    expect(sameDay(daily, "2026-06-10T07:00:00Z")).toHaveLength(3);
    expect(sameDay(daily, "2026-06-10T07:50:00Z")).toEqual([]);
    expect(sameDay(daily, "2026-06-10T14:59:00Z")).toEqual([]);
    // Midnight in Tokyo: the whole new day.
    expect(sameDay(daily, "2026-06-10T15:00:00Z")).toHaveLength(32);
    expect(sameDay(closedOnMonday, "2026-06-08T03:00:00Z")).toEqual([]);
  });

  it("offers nothing when the shop never opens", () => {
    expect(slots([null, null, null, null, null, null, null], "UTC", "2026-06-10T12:00:00Z")).toEqual([]);
  });
});
