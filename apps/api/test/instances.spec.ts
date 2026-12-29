import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StandardSchemaValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { InstancesController } from "../src/instances/adapters/http/instances.controller.js";
import { InMemoryInstanceRuntime } from "../src/instances/adapters/in-memory/in-memory-instance-runtime.js";
import { managerToken, medusaEnvironment } from "../src/instances/adapters/medusa/medusa-environment.js";
import { MedusaInstanceRuntime } from "../src/instances/adapters/medusa/medusa-instance-runtime.js";
import { ManageInstances } from "../src/instances/application/manage-instances.js";
import { platformToken } from "../src/shared/medusa/medusa-client.js";
import { demoTenants } from "../src/tenancy/adapters/in-memory/demo-tenants.js";
import { InMemoryTenantRegistry } from "../src/tenancy/adapters/in-memory/in-memory-tenant-registry.js";

const [kumo, lumbre] = demoTenants;
const setup = { name: "Shop", currency: "JPY", country: "JP", taxRate: 8 };

describe("ManageInstances", () => {
  let shops: InMemoryTenantRegistry;
  let runtime: InMemoryInstanceRuntime;
  let now: number;
  let manager: ManageInstances;
  const create = () => new ManageInstances(shops, runtime, { now: () => new Date(now) }, "localhost");

  beforeEach(() => {
    vi.useFakeTimers();
    now = 1_000_000;
    shops = new InMemoryTenantRegistry();
    runtime = new InMemoryInstanceRuntime();
    manager = create();
  });
  afterEach(() => vi.useRealTimers());

  const settle = () => vi.advanceTimersByTimeAsync(0);
  const stateOf = async (slug: string) => (await manager.list()).find((shop) => shop.slug === slug)?.state;
  const isOpen = async (slug: string) => (await shops.list()).find((shop) => shop.slug === slug)?.running;

  it("creates shops at the same time, on ports of their own", async () => {
    await Promise.all([manager.create(kumo, setup), manager.create(lumbre, setup)]);
    expect(await stateOf("kumo")).toBe("provisioning");
    await settle();
    expect((await manager.list()).map(({ slug, url, state }) => [slug, url, state])).toEqual([
      ["kumo", "http://localhost:9001", "running"],
      ["lumbre", "http://localhost:9002", "running"],
    ]);
    expect(await isOpen("kumo")).toBe(true);
  });

  it("closes a shop and opens it again on the same port", async () => {
    await manager.create(kumo, setup, 9050);
    await settle();
    await manager.stop("kumo");
    await settle();
    expect([await stateOf("kumo"), await isOpen("kumo"), runtime.running.size]).toEqual(["stopped", false, 0]);
    await manager.start("kumo");
    await settle();
    expect([await stateOf("kumo"), await isOpen("kumo")]).toEqual(["running", true]);
    expect(runtime.log.at(-1)).toBe("start kumo 9050");
  });

  it("keeps a stopped shop stopped when it is updated", async () => {
    await manager.create(kumo, setup);
    await settle();
    await manager.update(kumo, setup);
    await settle();
    expect(await stateOf("kumo")).toBe("running");
    await manager.stop("kumo");
    await settle();
    await manager.update({ ...kumo, name: "New name" }, setup);
    await settle();
    expect(await manager.list()).toMatchObject([{ name: "New name", state: "stopped" }]);
    expect(await isOpen("kumo")).toBe(false);
  });

  it("does one thing at a time per shop", async () => {
    await manager.create(kumo, setup);
    await expect(manager.create(kumo, setup)).rejects.toThrow("kumo is provisioning");
    await settle();
    await expect(manager.stop("nobody")).rejects.toThrow('There is no shop "nobody"');
  });

  it("tells why a shop couldn't be created, keeps it closed, and lets the next one through", async () => {
    runtime.failures.prepare = "migration broke";
    await manager.create(kumo, setup);
    await manager.create(lumbre, setup);
    await settle();
    expect(await manager.list()).toMatchObject([
      { slug: "lumbre", state: "running" },
      { slug: "kumo", url: null, state: "failed", problem: "migration broke" },
    ]);
    runtime.failures.start = "no answer";
    await manager.create(kumo, setup);
    await settle();
    expect([await stateOf("kumo"), await isOpen("kumo")]).toEqual(["failed", false]);
  });

  it("restarts a shop that crashes, later each time, until it is stopped", async () => {
    await manager.create(kumo, setup);
    await settle();
    runtime.crash(kumo.id, "out of memory");
    expect(await manager.list()).toMatchObject([{ state: "restarting", problem: "out of memory" }]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await stateOf("kumo")).toBe("running");

    runtime.crash(kumo.id, "again");
    await vi.advanceTimersByTimeAsync(1000);
    expect(await stateOf("kumo")).toBe("restarting");
    await manager.stop("kumo");
    await vi.advanceTimersByTimeAsync(60_000);
    expect([await stateOf("kumo"), runtime.running.size]).toEqual(["stopped", 0]);
  });

  it("brings back what was running after the manager restarts", async () => {
    await manager.create(kumo, setup);
    await manager.create(lumbre, setup);
    await settle();
    await manager.stop("lumbre");
    await settle();
    await manager.shutdown();
    expect([runtime.running.size, await isOpen("kumo")]).toEqual([0, true]);

    manager = create();
    runtime.failures.start = "port in use";
    await manager.resume();
    await settle();
    expect([await stateOf("kumo"), await stateOf("lumbre")]).toEqual(["restarting", "stopped"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await stateOf("kumo")).toBe("running");
  });
});

const settings = {
  databaseUrl: "postgres://localhost/x",
  masterSecret: "the master secret",
  platformSecret: "the platform secret",
  platformDomain: "sammy.app",
  apiUrl: "http://localhost:3000",
};
const instance = { tenantId: "tenant_kumo", slug: "kumo", port: 9001 };

describe("medusaEnvironment", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("gives a shop its own secrets and nobody else's", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_secret");
    vi.stubEnv("COMMERCE_MASTER_SECRET", settings.masterSecret);
    const own = medusaEnvironment(settings, instance);
    const other = medusaEnvironment(settings, { tenantId: "tenant_lumbre", slug: "lumbre", port: 9002 });
    for (const name of ["JWT_SECRET", "COOKIE_SECRET", "PLATFORM_TOKEN"]) expect(own[name]).not.toBe(other[name]);
    expect(own.PLATFORM_TOKEN).toBe(platformToken(settings.platformSecret, "tenant_kumo"));
    for (const secret of ["sk_test_secret", settings.masterSecret, settings.platformSecret]) {
      expect(Object.values(own)).not.toContain(secret);
    }
  });

  it("puts the slug in the admin's address", () => {
    const { ADMIN_URL } = medusaEnvironment({ ...settings, adminUrl: "https://{slug}-admin.sammy.app" }, instance);
    expect(ADMIN_URL).toBe("https://kumo-admin.sammy.app");
  });
});

describe("MedusaInstanceRuntime", () => {
  /** Like `medusa develop`: the server is a child of the command. */
  const directory = mkdtempSync(join(tmpdir(), "instances-"));
  const script = join(directory, "medusa.mjs");
  writeFileSync(
    script,
    `import { spawn } from "node:child_process";
     import { createServer } from "node:http";
     const [command, role] = process.argv.slice(2);
     if (command === "user") { console.error("no such table"); process.exit(1); }
     if (command === "develop" && !role) {
       const server = spawn(process.execPath, [process.argv[1], "develop", "server"], { stdio: "inherit" });
       server.on("exit", (code) => code === 4 ? setInterval(() => {}, 1000) : process.exit(code ?? 1));
     } else {
       if (process.env.TENANT_SLUG === "broken") { console.error("bad config"); process.exit(1); }
       createServer((request, response) => {
         response.end("OK");
         if (request.url === "/crash") process.exit(3);
         if (request.url === "/crash-quietly") process.exit(4);
       }).listen(process.env.PORT);
     }`,
  );
  const runtime = new MedusaInstanceRuntime({
    settings,
    directory,
    production: false,
    command: [process.execPath, script],
    log: () => {},
    checkInterval: 20,
    silenceLimit: 100,
  });
  const freePort = () =>
    new Promise<number>((resolve) => {
      const server = createServer().listen(0, () => {
        const { port } = server.address() as { port: number };
        server.close(() => resolve(port));
      });
    });
  const answers = (port: number) =>
    fetch(`http://localhost:${port}/health`).then(
      () => true,
      () => false,
    );

  it("starts a shop, and stops all of its processes without calling it a crash", async () => {
    const port = await freePort();
    const onCrash = vi.fn();
    await runtime.start({ ...instance, port }, onCrash);
    expect(await answers(port)).toBe(true);
    await runtime.stop(instance.tenantId);
    await vi.waitFor(async () => expect(await answers(port)).toBe(false));
    expect(onCrash).not.toHaveBeenCalled();
  });

  it("tells when a shop crashes, and can start it again", async () => {
    const port = await freePort();
    const onCrash = vi.fn();
    await runtime.start({ ...instance, port }, onCrash);
    await fetch(`http://localhost:${port}/crash`).catch(() => {});
    await vi.waitFor(() => expect(onCrash).toHaveBeenCalledWith(expect.stringContaining("code 3")));
    await runtime.start({ ...instance, port }, onCrash);
    await runtime.stop(instance.tenantId);
  });

  it("notices a server that is gone while its command is still there", async () => {
    const port = await freePort();
    const onCrash = vi.fn();
    await runtime.start({ ...instance, port }, onCrash);
    await fetch(`http://localhost:${port}/crash-quietly`).catch(() => {});
    await vi.waitFor(() => expect(onCrash).toHaveBeenCalledWith(expect.stringContaining("hasn't answered")));
    expect(onCrash).toHaveBeenCalledTimes(1);
  });

  it("passes on what Medusa said when it fails", async () => {
    const broken = { tenantId: "tenant_broken", slug: "broken", port: await freePort() };
    await expect(runtime.start(broken, () => {})).rejects.toThrow("bad config");
    await expect(runtime.addAdmin(broken, "a@example.com", "x")).rejects.toThrow("no such table");
  });

  it("refuses a port that something else answers on", async () => {
    const other = createServer().listen(0);
    const { port } = other.address() as { port: number };
    await expect(runtime.start({ ...instance, port }, () => {})).rejects.toThrow("in use by another program");
    other.close();
  });
});

describe("The manager over HTTP", () => {
  let app: NestExpressApplication;
  beforeAll(async () => {
    const manager = new ManageInstances(
      new InMemoryTenantRegistry(),
      new InMemoryInstanceRuntime(),
      { now: () => new Date() },
      "localhost",
    );
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ COMMERCE_MASTER_SECRET: settings.masterSecret })],
        }),
      ],
      controllers: [InstancesController],
      providers: [{ provide: ManageInstances, useValue: manager }],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });
  afterAll(() => app.close());

  const { id: _, running: __, ...profile } = { ...kumo, country: "JP", taxRate: 8 };
  const token = `Bearer ${managerToken(settings.masterSecret)}`;

  it("lets nobody in without the token", async () => {
    const server = app.getHttpServer();
    await request(server).get("/instances").expect(401);
    await request(server).post("/instances").send({ profile }).expect(401);
    await request(server).post("/instances/kumo/stop").set("authorization", "Bearer x").expect(401);
  });

  it("creates a shop from its profile, and refuses a wrong one", async () => {
    const post = (body: object) =>
      request(app.getHttpServer()).post("/instances").set("authorization", token).send(body);
    await post({ profile: { ...profile, slug: "Kumo; drop" } }).expect(400);
    await post({ profile: { ...profile, taxRate: undefined } }).expect(400);
    await post({ profile }).expect(202);
    const { body } = await request(app.getHttpServer()).get("/instances").set("authorization", token).expect(200);
    expect(body).toMatchObject([{ slug: "kumo", name: kumo.name }]);
  });
});
