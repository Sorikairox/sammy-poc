import { formatTime } from "./format";

/** Pickup times by the hour on the shop's clock: a whole day fits on a phone, in two choices. */
export function slotsByHour(slots: readonly string[], timeZone: string): Map<string, string[]> {
  return Map.groupBy(slots, (slot) => formatTime(slot, timeZone).split(":")[0]);
}
