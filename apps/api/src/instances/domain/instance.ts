import { DomainError } from "../../shared/domain-error.js";

/** One shop's Medusa, as the manager runs it. */
export interface Instance {
  tenantId: string;
  slug: string;
  port: number;
}

export type InstanceState =
  | "provisioning"
  | "starting"
  | "running"
  /** It crashed, and is about to be started again. */
  | "restarting"
  | "stopping"
  | "stopped"
  | "failed";

/** What a shop's Medusa is set up with. Only read the first time. */
export interface ShopSetup {
  name: string;
  currency: string;
  country: string;
  /** In percent. */
  taxRate: number;
  standardTaxRate?: number;
}

export const FIRST_PORT = 9001;

/** A shop keeps its port for good: its admin's address depends on it. */
export function choosePort(taken: readonly number[], wanted?: number): number {
  if (wanted !== undefined) {
    if (taken.includes(wanted)) throw new DomainError("conflict", `Another shop has port ${wanted}`);
    return wanted;
  }
  let port = FIRST_PORT;
  while (taken.includes(port)) port++;
  return port;
}

const LONGEST_DELAY = 60_000;

/** Waits longer after each crash in a row, so that a broken shop doesn't keep the machine busy. */
export const restartDelay = (crashes: number): number => Math.min(1000 * 2 ** (crashes - 1), LONGEST_DELAY);

/** After this long without a crash, the next one counts as the first. */
export const STABLE_AFTER = 60_000;
