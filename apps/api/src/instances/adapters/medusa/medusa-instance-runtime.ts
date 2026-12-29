import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { createConnection } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { InstanceRuntime } from "../../application/instance-runtime.port.js";
import type { Instance, ShopSetup } from "../../domain/instance.js";
import { medusaEnvironment, type PlatformSettings } from "./medusa-environment.js";
import { prepareTenantSchema } from "./tenant-schema.js";

export interface RuntimeOptions {
  settings: PlatformSettings;
  /** Where `apps/commerce` is. */
  directory: string;
  /** Runs the build instead of the sources. */
  production: boolean;
  /** Medusa's command line. Tests use another. */
  command?: string[];
  log?: (line: string) => void;
  startTimeout?: number;
  stopTimeout?: number;
  checkInterval?: number;
  /** Long enough for `medusa develop` to restart itself after a change in the code. */
  silenceLimit?: number;
}

const LINES_IN_ERRORS = 15;

/** Runs each Medusa as a process on this machine. */
export class MedusaInstanceRuntime extends InstanceRuntime {
  private readonly servers = new Map<string, ChildProcess>();
  private readonly children = new Set<ChildProcess>();

  constructor(private readonly options: RuntimeOptions) {
    super();
    // They run in process groups of their own, so they would outlive us.
    process.once("exit", () => {
      for (const child of this.children) kill(child, "SIGKILL");
    });
  }

  async prepare(instance: Instance, setup: ShopSetup): Promise<void> {
    const client = new pg.Client({ connectionString: this.options.settings.databaseUrl });
    await client.connect();
    try {
      await prepareTenantSchema(client, instance.tenantId);
    } finally {
      await client.end();
    }
    await this.run(instance, ["db:migrate"], {
      TENANT_NAME: setup.name,
      TENANT_CURRENCY: setup.currency,
      TENANT_COUNTRY: setup.country,
      TENANT_TAX_RATE: String(setup.taxRate),
      TENANT_STANDARD_TAX_RATE: String(setup.standardTaxRate ?? ""),
    });
  }

  async start(instance: Instance, onCrash: (reason: string) => void): Promise<void> {
    const { tenantId, port } = instance;
    if (this.servers.has(tenantId)) return;
    // Something else there would answer in place of this shop.
    if (await isTaken(port)) throw new Error(`Port ${port} is in use by another program`);

    const { production, startTimeout = 180_000 } = this.options;
    const { child, lastLines } = production
      ? this.spawn(instance, ["start"], { NODE_ENV: "production" }, join(this.options.directory, ".medusa/server"))
      : this.spawn(instance, ["develop"]);
    this.servers.set(tenantId, child);

    let ready = false;
    let ended: string | null = null;
    const end = (reason: string) => {
      if (ended) return;
      ended = `${reason}\n${lastLines()}`.trim();
      const stopped = this.servers.get(tenantId) !== child;
      if (!stopped) this.servers.delete(tenantId);
      // What it started may still be there, and hold the port.
      kill(child, "SIGKILL");
      if (ready && !stopped) onCrash(ended);
    };
    child.once("error", (error) => end(error.message));
    child.once("exit", (code, signal) => end(`Medusa stopped by itself (${signal ?? `code ${code}`})`));

    const deadline = Date.now() + startTimeout;
    while (!(await answers(port))) {
      if (ended) throw new Error(ended);
      if (Date.now() > deadline) {
        await this.stop(tenantId);
        throw new Error(`Medusa didn't answer within ${startTimeout / 1000} seconds\n${lastLines()}`);
      }
      await sleep(250);
    }
    if (ended) throw new Error(ended);
    ready = true;
    void this.watch(tenantId, child, port, end);
  }

  /** `medusa develop` outlives its server, and a server can hang: only an answer proves that it works. */
  private async watch(
    tenantId: string,
    child: ChildProcess,
    port: number,
    end: (reason: string) => void,
  ): Promise<void> {
    const { checkInterval = 5000, silenceLimit = 30_000 } = this.options;
    let lastAnswer = Date.now();
    for (;;) {
      await sleep(checkInterval, undefined, { ref: false });
      const answered = await answers(port);
      if (this.servers.get(tenantId) !== child) return;
      if (answered) lastAnswer = Date.now();
      else if (Date.now() - lastAnswer >= silenceLimit) {
        end(`Medusa hasn't answered for ${silenceLimit / 1000} seconds`);
        return;
      }
    }
  }

  async stop(tenantId: string): Promise<void> {
    const child = this.servers.get(tenantId);
    if (!child) return;
    this.servers.delete(tenantId);
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, "exit");
    kill(child, "SIGTERM");
    const timer = setTimeout(() => kill(child, "SIGKILL"), this.options.stopTimeout ?? 15_000);
    await exited;
    clearTimeout(timer);
  }

  async addAdmin(instance: Instance, email: string, password: string): Promise<void> {
    await this.run(instance, ["user", "--email", email, "--password", password]);
  }

  async addSampleMenu(instance: Instance, items: readonly object[]): Promise<void> {
    await this.run(instance, ["exec", "./src/scripts/add-sample-menu.ts"], { SAMPLE_MENU: JSON.stringify(items) });
  }

  /** Runs one of Medusa's commands to its end. */
  private async run(instance: Instance, args: string[], env: Record<string, string> = {}): Promise<void> {
    const { child, lastLines } = this.spawn(instance, args, env);
    const [code, signal] = await once(child, "exit");
    if (code !== 0) throw new Error(`medusa ${args[0]} failed (${signal ?? `code ${code}`})\n${lastLines()}`);
  }

  private spawn(instance: Instance, args: string[], env: Record<string, string> = {}, cwd = this.options.directory) {
    const { settings, directory, log = console.log } = this.options;
    const [file, ...prefix] = this.options.command ?? [join(directory, "node_modules/.bin/medusa")];
    const child = spawn(file, [...prefix, ...args], {
      cwd,
      env: { ...medusaEnvironment(settings, instance), ...env },
      stdio: ["ignore", "pipe", "pipe"],
      // `medusa develop` starts more processes. A group stops together.
      detached: true,
    });
    this.children.add(child);
    child.once("exit", () => this.children.delete(child));
    child.once("error", () => this.children.delete(child));

    const lines: string[] = [];
    for (const stream of [child.stdout, child.stderr]) {
      createInterface({ input: stream }).on("line", (line) => {
        log(`[${instance.slug}] ${line}`);
        lines.push(line);
        if (lines.length > LINES_IN_ERRORS) lines.shift();
      });
    }
    return { child, lastLines: () => lines.join("\n") };
  }
}

function kill(child: ChildProcess, signal: NodeJS.Signals): void {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    // Already gone.
  }
}

/** On both addresses of localhost: Medusa listens on all, others may not. */
async function isTaken(port: number): Promise<boolean> {
  const taken = await Promise.all(
    ["127.0.0.1", "::1"].map(
      (host) =>
        new Promise<boolean>((resolve) => {
          const socket = createConnection({ host, port });
          socket.once("connect", () => {
            socket.destroy();
            resolve(true);
          });
          socket.once("error", () => resolve(false));
        }),
    ),
  );
  return taken.includes(true);
}

async function answers(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://localhost:${port}/health`, { signal: AbortSignal.timeout(5000) });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}
