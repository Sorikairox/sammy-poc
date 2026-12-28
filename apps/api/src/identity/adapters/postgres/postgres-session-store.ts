import type { SessionRecord, SessionStore } from "@nestjs/authentication";
import { and, eq, lt } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { sessions } from "../../../shared/postgres/schema.js";

const toRecord = ({ mfa, metadata, ...session }: typeof sessions.$inferSelect): SessionRecord => ({
  ...session,
  ...(mfa ? { mfa: mfa as SessionRecord["mfa"] } : {}),
  ...(metadata ? { metadata } : {}),
});

/** `SessionStore` documents what each method must guarantee; its contract tests check it. */
export class PostgresSessionStore implements SessionStore {
  constructor(private readonly database: Database) {}

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.database.select().from(sessions).where(eq(sessions.id, id));
    return row && toRecord(row);
  }

  async createSession({ extra: _, ...record }: SessionRecord): Promise<void> {
    await this.database.delete(sessions).where(lt(sessions.expiresAt, record.createdAt));
    await this.database.insert(sessions).values(record);
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.database
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    return (await this.database.delete(sessions).where(eq(sessions.id, id)).returning({ id: sessions.id })).length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    return (await this.database.select().from(sessions).where(eq(sessions.userId, userId))).map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.database.delete(sessions).where(eq(sessions.userId, userId));
  }
}
