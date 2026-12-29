import type { Clock } from "../../shared/clock.port.js";
import { DomainError } from "../../shared/domain-error.js";
import type { RegisteredShop, TenantRegistry } from "../../tenancy/application/tenant-registry.port.js";
import { createTenant, type Tenant } from "../../tenancy/domain/tenant.js";
import { choosePort, type Instance, type InstanceState, restartDelay, type ShopSetup, STABLE_AFTER } from "../domain/instance.js";
import type { InstanceRuntime } from "./instance-runtime.port.js";

export interface InstanceStatus {
  slug: string;
  name: string;
  /** `null` until a new shop has one. */
  url: string | null;
  state: InstanceState;
  /** Why it failed or restarts. */
  problem: string | null;
}

interface Activity {
  name: string;
  state: InstanceState;
  problem: string | null;
  /** One thing at a time per shop. */
  busy: boolean;
  crashes: number;
  startedAt: number;
  restart?: NodeJS.Timeout;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Creates, starts and stops the shops' Medusas. All of it takes a while, so these
 * return at once: `list` tells how far they are.
 *
 * The registry says which shops should be running. A shop is only marked so once
 * its Medusa answers, since that is what opens it to buyers.
 */
export class ManageInstances {
  private readonly activities = new Map<string, Activity>();
  private lastProvisioning: Promise<void> = Promise.resolve();
  private closing = false;

  constructor(
    private readonly shops: TenantRegistry,
    private readonly runtime: InstanceRuntime,
    private readonly clock: Clock,
    /** Where the API reaches the instances. */
    private readonly host: string,
  ) {}

  async list(): Promise<InstanceStatus[]> {
    const shops = await this.shops.list();
    const known = new Set(shops.map((shop) => shop.slug));
    const statuses = shops.map(({ slug, name, commerceUrl }): InstanceStatus => {
      const { state = "stopped", problem = null } = this.activities.get(slug) ?? {};
      return { slug, name, url: commerceUrl, state, problem };
    });
    // Shops that are being created, or couldn't be.
    for (const [slug, { name, state, problem }] of this.activities) {
      if (!known.has(slug)) statuses.push({ slug, name, url: null, state, problem });
    }
    return statuses;
  }

  /** Creates the shop and opens it. For one that exists, does the same as `update` and opens it. */
  async create(tenant: Omit<Tenant, "running">, setup: ShopSetup, port?: number): Promise<void> {
    await this.provision(tenant, setup, true, port);
  }

  /** Applies a changed profile and new migrations. A stopped shop stays stopped. */
  async update(tenant: Omit<Tenant, "running">, setup: ShopSetup): Promise<void> {
    const shop = await this.find(tenant.slug);
    await this.provision(tenant, setup, shop.running);
  }

  async start(slug: string): Promise<void> {
    const shop = await this.find(slug);
    if (this.activities.get(slug)?.state === "running") return;
    this.begin(slug, shop.name, "starting", () => this.open(instanceOf(shop)));
  }

  /** Closes the shop to buyers first, then stops its Medusa. */
  async stop(slug: string): Promise<void> {
    const shop = await this.find(slug);
    this.begin(slug, shop.name, "stopping", async () => {
      await this.close(shop.id);
      this.set(slug, "stopped");
    });
  }

  async addAdmin(slug: string, email: string, password: string): Promise<void> {
    await this.runtime.addAdmin(instanceOf(await this.find(slug)), email, password);
  }

  async addSampleMenu(slug: string, items: readonly object[]): Promise<void> {
    await this.runtime.addSampleMenu(instanceOf(await this.find(slug)), items);
  }

  /** Starts what was running before the manager stopped. */
  async resume(): Promise<void> {
    for (const shop of await this.shops.list()) {
      if (!shop.running) continue;
      const instance = instanceOf(shop);
      this.begin(shop.slug, shop.name, "starting", () => this.relaunch(instance));
    }
  }

  /** Stops every Medusa, and leaves them marked as running for `resume`. */
  async shutdown(): Promise<void> {
    this.closing = true;
    for (const { restart } of this.activities.values()) clearTimeout(restart);
    await Promise.all((await this.shops.list()).map((shop) => this.runtime.stop(shop.id)));
  }

  private async provision(
    profile: Omit<Tenant, "running">,
    setup: ShopSetup,
    open: boolean,
    wantedPort?: number,
  ): Promise<void> {
    // Refuses a bad theme before anything is created.
    const tenant = createTenant({ ...profile, running: false });
    this.begin(tenant.slug, tenant.name, "provisioning", () => {
      // One after the other: two new shops would otherwise get the same port, and
      // schemas share their database's extensions.
      const provisioning = this.lastProvisioning.then(async () => {
        const shops = await this.shops.list();
        const existing = shops.find((shop) => shop.id === tenant.id);
        const others = shops.filter((shop) => shop !== existing).map((shop) => instanceOf(shop).port);
        const port = choosePort(others, wantedPort ?? (existing && instanceOf(existing).port));
        const instance = { tenantId: tenant.id, slug: tenant.slug, port };

        if (existing) await this.close(tenant.id);
        await this.runtime.prepare(instance, setup);
        await this.shops.register(tenant, `http://${this.host}:${port}`);
        return instance;
      });
      this.lastProvisioning = provisioning.then(
        () => {},
        () => {},
      );
      return provisioning.then((instance) => {
        if (open) return this.open(instance);
        this.set(instance.slug, "stopped");
      });
    });
  }

  private async open(instance: Instance): Promise<void> {
    await this.launch(instance);
    await this.shops.setRunning(instance.tenantId, true);
    // It may have crashed right away: then it is about to restart.
    if (this.activityOf(instance.slug).state === "starting") this.set(instance.slug, "running");
  }

  private async close(tenantId: string): Promise<void> {
    await this.shops.setRunning(tenantId, false);
    await this.runtime.stop(tenantId);
  }

  private async launch(instance: Instance): Promise<void> {
    if (this.closing) throw new Error("The manager is stopping");
    this.set(instance.slug, "starting");
    await this.runtime.start(instance, (reason) => this.crashed(instance, reason));
    this.activityOf(instance.slug).startedAt = this.clock.now().getTime();
  }

  /** For a shop that should be running already: keeps trying. */
  private async relaunch(instance: Instance): Promise<void> {
    try {
      await this.launch(instance);
      this.set(instance.slug, "running");
    } catch (error) {
      this.crashed(instance, messageOf(error));
    }
  }

  private crashed(instance: Instance, reason: string): void {
    if (this.closing) return;
    const activity = this.activityOf(instance.slug);
    const stable = activity.startedAt > 0 && this.clock.now().getTime() - activity.startedAt >= STABLE_AFTER;
    activity.crashes = stable ? 1 : activity.crashes + 1;
    activity.startedAt = 0;
    this.set(instance.slug, "restarting", reason);
    clearTimeout(activity.restart);
    activity.restart = setTimeout(
      () => {
        // Unless it was stopped, or is being worked on, in the meantime.
        if (activity.busy || activity.state !== "restarting" || this.closing) return;
        this.begin(instance.slug, activity.name, "starting", () => this.relaunch(instance));
      },
      restartDelay(activity.crashes),
    );
  }

  /** Runs `work` in the background, unless something else is under way for this shop. */
  private begin(slug: string, name: string, state: InstanceState, work: () => Promise<void>): void {
    if (this.closing) throw new DomainError("conflict", "The manager is stopping");
    const activity = this.activities.get(slug) ?? { name, state, problem: null, busy: false, crashes: 0, startedAt: 0 };
    if (activity.busy) throw new DomainError("conflict", `${slug} is ${activity.state}: wait until that is done`);
    this.activities.set(slug, activity);
    clearTimeout(activity.restart);
    Object.assign(activity, { name, busy: true });
    this.set(slug, state);
    work()
      .catch((error: unknown) => this.set(slug, "failed", messageOf(error)))
      .finally(() => {
        activity.busy = false;
      });
  }

  private set(slug: string, state: InstanceState, problem: string | null = null): void {
    Object.assign(this.activityOf(slug), { state, problem });
  }

  private activityOf(slug: string): Activity {
    const activity = this.activities.get(slug);
    if (!activity) throw new Error(`Nothing is going on for ${slug}`);
    return activity;
  }

  private async find(slug: string): Promise<RegisteredShop> {
    const shop = (await this.shops.list()).find((candidate) => candidate.slug === slug);
    if (!shop) throw new DomainError("not-found", `There is no shop "${slug}"`);
    return shop;
  }
}

const instanceOf = ({ id, slug, commerceUrl }: RegisteredShop): Instance => ({
  tenantId: id,
  slug,
  port: Number(new URL(commerceUrl).port),
});
