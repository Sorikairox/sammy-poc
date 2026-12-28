import type { OpeningWeek } from "../../tenancy/domain/tenant.js";

const SLOT_MINUTES = 15;
const MINUTE = 60_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface PickupRules {
  openingWeek: OpeningWeek;
  timeZone: string;
  preparationMinutes: number;
}

/**
 * Quarter-hour pickup times for the next day the shop is open, today included.
 *
 * Walks real instants and asks what the shop's clock shows at each, rather than
 * converting local times to instants, so daylight saving changes need no care.
 */
export function pickupSlots({ openingWeek, timeZone, preparationMinutes }: PickupRules, now: Date): Date[] {
  const shopClock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const step = SLOT_MINUTES * MINUTE;
  const first = Math.ceil((now.getTime() + preparationMinutes * MINUTE) / step) * step;
  const end = first + 8 * 24 * 60 * MINUTE;

  const slots: Date[] = [];
  let slotDay: string | undefined;

  for (let time = first; time < end; time += step) {
    const at = new Date(time);
    const parts = Object.fromEntries(shopClock.formatToParts(at).map(({ type, value }) => [type, value]));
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
