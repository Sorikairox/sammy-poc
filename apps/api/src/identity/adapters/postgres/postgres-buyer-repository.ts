import { eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { buyers } from "../../../shared/postgres/schema.js";
import { BuyerRepository } from "../../application/buyer-repository.port.js";
import type { Buyer } from "../../domain/buyer.js";

const buyerColumns = { id: buyers.id, name: buyers.name, email: buyers.email };

export class PostgresBuyerRepository extends BuyerRepository {
  constructor(private readonly database: Database) {
    super();
  }

  async create({ id, name, email }: Buyer, passwordHash: string): Promise<boolean> {
    const created = await this.database
      .insert(buyers)
      .values({ id, name, email, passwordHash })
      .onConflictDoNothing({ target: buyers.email })
      .returning({ id: buyers.id });
    return created.length === 1;
  }

  async findById(id: string): Promise<Buyer | null> {
    const [buyer] = await this.database.select(buyerColumns).from(buyers).where(eq(buyers.id, id));
    return buyer ?? null;
  }

  async findCredentials(email: string): Promise<{ buyer: Buyer; passwordHash: string } | null> {
    const [row] = await this.database.select().from(buyers).where(eq(buyers.email, email));
    if (!row) return null;
    const { passwordHash, ...buyer } = row;
    return { buyer, passwordHash };
  }
}
