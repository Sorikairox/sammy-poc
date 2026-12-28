/** One account for every shop on the platform, hence no tenant here. */
export interface Buyer {
  id: string;
  name: string;
  email: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
