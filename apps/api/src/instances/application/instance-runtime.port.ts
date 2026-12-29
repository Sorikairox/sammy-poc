import type { Instance, ShopSetup } from "../domain/instance.js";

/** Runs the shops' Medusas. */
export abstract class InstanceRuntime {
  /** Prepares the shop's schema and brings it up to date. Safe to repeat. */
  abstract prepare(instance: Instance, setup: ShopSetup): Promise<void>;
  /**
   * Resolves once the instance answers. `onCrash` is called when it stops by
   * itself after that, and never because of `stop`.
   */
  abstract start(instance: Instance, onCrash: (reason: string) => void): Promise<void>;
  /** Resolves once it is gone. Does nothing when it isn't running. */
  abstract stop(tenantId: string): Promise<void>;
  abstract addAdmin(instance: Instance, email: string, password: string): Promise<void>;
  /** Does nothing once the shop has products. */
  abstract addSampleMenu(instance: Instance, items: readonly object[]): Promise<void>;
}
