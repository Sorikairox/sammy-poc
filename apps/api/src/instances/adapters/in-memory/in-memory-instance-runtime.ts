import { InstanceRuntime } from "../../application/instance-runtime.port.js";
import type { Instance, ShopSetup } from "../../domain/instance.js";

/** Runs nothing. For tests, which can make it fail or crash. */
export class InMemoryInstanceRuntime extends InstanceRuntime {
  readonly running = new Map<string, (reason: string) => void>();
  readonly log: string[] = [];
  /** The next call to one of these fails with this message. */
  readonly failures: { prepare?: string; start?: string } = {};

  async prepare({ slug }: Instance, _setup: ShopSetup): Promise<void> {
    this.log.push(`prepare ${slug}`);
    this.failOnce("prepare");
  }

  async start({ tenantId, slug, port }: Instance, onCrash: (reason: string) => void): Promise<void> {
    this.log.push(`start ${slug} ${port}`);
    this.failOnce("start");
    this.running.set(tenantId, onCrash);
  }

  async stop(tenantId: string): Promise<void> {
    if (this.running.delete(tenantId)) this.log.push(`stop ${tenantId}`);
  }

  async addAdmin({ slug }: Instance, email: string): Promise<void> {
    this.log.push(`admin ${slug} ${email}`);
  }

  async addSampleMenu({ slug }: Instance, items: readonly object[]): Promise<void> {
    this.log.push(`menu ${slug} ${items.length}`);
  }

  crash(tenantId: string, reason: string): void {
    const onCrash = this.running.get(tenantId);
    this.running.delete(tenantId);
    onCrash?.(reason);
  }

  private failOnce(step: "prepare" | "start"): void {
    const message = this.failures[step];
    delete this.failures[step];
    if (message) throw new Error(message);
  }
}
