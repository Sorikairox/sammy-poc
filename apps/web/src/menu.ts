// Sample menu used until the Medusa store API is wired in.
// fetchMenu() stands in for a call to the Medusa products endpoint.

export interface Drink {
  id: string;
  name: string;
  description: string;
  /** Price in Japanese yen (no minor unit). */
  priceYen: number;
  /** Prep time in minutes, shown to set pickup expectations. */
  prepMinutes: number;
  tone: "espresso" | "milk" | "filter" | "cold";
}

const DRINKS: Drink[] = [
  { id: "espresso", name: "Espresso", description: "Double shot, house blend", priceYen: 450, prepMinutes: 2, tone: "espresso" },
  { id: "flat-white", name: "Flat white", description: "Double shot, silky whole milk", priceYen: 650, prepMinutes: 4, tone: "milk" },
  { id: "cappuccino", name: "Cappuccino", description: "Espresso, steamed milk, thick foam", priceYen: 600, prepMinutes: 4, tone: "milk" },
  { id: "oat-latte", name: "Oat latte", description: "Espresso with steamed oat milk", priceYen: 680, prepMinutes: 4, tone: "milk" },
  { id: "batch-brew", name: "Filter of the day", description: "Rotating single origin, black", priceYen: 500, prepMinutes: 1, tone: "filter" },
  { id: "cold-brew", name: "Cold brew", description: "Steeped 18 hours, over ice", priceYen: 650, prepMinutes: 1, tone: "cold" },
];

const SPECIALS = [
  { name: "Honey cinnamon latte", note: "Local honey, a pinch of Ceylon cinnamon" },
  { name: "Ethiopia Guji pour-over", note: "Peach, jasmine, black tea finish" },
  { name: "Espresso tonic", note: "Double shot over tonic and orange peel" },
  { name: "Maple oat cortado", note: "Short, sweet, made with oat milk" },
];

export interface Menu {
  drinks: Drink[];
  special: { name: string; note: string };
  updatedAt: Date;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let specialIndex = 0;

export async function fetchMenu(latencyMs: number): Promise<Menu> {
  await wait(latencyMs);
  const special = SPECIALS[specialIndex % SPECIALS.length];
  specialIndex += 1;
  return { drinks: DRINKS, special, updatedAt: new Date() };
}

export async function addToCart(_drinkId: string): Promise<void> {
  await wait(900);
}

export function formatPrice(yen: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "JPY" }).format(yen);
}
