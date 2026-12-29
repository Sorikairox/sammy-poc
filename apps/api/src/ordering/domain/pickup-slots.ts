import type { OpeningWeek } from "../../tenancy/domain/tenant.js";

const SLOT_MINUTES = 15;
const MINUTE = 60_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface PickupRules {
  openingWeek: OpeningWeek;
  timeZone: string;
  preparationMinutes: number;
  nextDayPickup: boolean;
}

/**
 * Quarter-hour pickup times for the next day the shop is open, today included.
 * Without `nextDayPickup`, for today only: after the last one, buyers can order
 * again from midnight.
 *
 * Walks real instants and asks what the shop's clock shows at each, rather than
 * converting local times to instants, so daylight saving changes need no care.
 */
export function pickupSlots(
  { openingWeek, timeZone, preparationMinutes, nextDayPickup }: PickupRules,
  now: Date,
): Date[] {
  const shopClock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const read = (at: Date) =>
    Object.fromEntries(shopClock.formatToParts(at).map(({ type, value }) => [type, value]));
  const step = SLOT_MINUTES * MINUTE;
  const first = Math.ceil((now.getTime() + preparationMinutes * MINUTE) / step) * step;
  const end = first + 8 * 24 * 60 * MINUTE;

  const slots: Date[] = [];
  let slotDay = nextDayPickup ? undefined : read(now).day;

  for (let time = first; time < end; time += step) {
    const at = new Date(time);
    const parts = read(at);
    if (slotDay !== undefined && parts.day !== slotDay) break;

    const hours = openingWeek[WEEKDAYS.indexOf(parts.weekday)];
    const localTime = `${parts.hour}:${parts.minute}`;
    if (hours && localTime >= hours.opens && localTime < hours.closes) {
      slotDay = parts.day;
      slots.push(at);
    }
  }
  return slots;
}
