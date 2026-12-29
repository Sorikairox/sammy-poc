import { createHmac } from "node:crypto";

/**
 * What the API and one shop's Medusa recognize each other by. The
 * manager derives the same one (`medusa-environment.ts`), and gives each instance only its own.
 */
export const platformToken = (platformSecret: string, tenantId: string): string =>
  createHmac("sha256", platformSecret).update(tenantId).digest("base64url");

export class MedusaError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the routes under `apps/commerce/src/api/platform`, in the instance of one tenant. */
export class MedusaClient {
  constructor(
    private readonly urlOf: (tenantId: string) => Promise<string | null>,
    private readonly platformSecret: string,
  ) {}

  async get<T>(tenantId: string, path: string, query: Record<string, string> = {}): Promise<T> {
    return this.send(tenantId, `${path}?${new URLSearchParams(query)}`);
  }

  async post<T>(tenantId: string, path: string, body: object): Promise<T> {
    return this.send(tenantId, path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  private async send<T>(tenantId: string, path: string, init: RequestInit = {}): Promise<T> {
    const url = await this.urlOf(tenantId);
    if (!url) throw new Error(`${tenantId} has no Medusa instance`);
    const token = platformToken(this.platformSecret, tenantId);

    const response = await fetch(new URL(`/platform${path}`, url), {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const { message } = (await response.json().catch(() => ({}))) as { message?: string };
      throw new MedusaError(response.status, `Medusa of ${tenantId} answered ${response.status}: ${message ?? path}`);
    }
    return response.json() as Promise<T>;
  }
}
