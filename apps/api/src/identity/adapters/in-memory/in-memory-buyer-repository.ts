import { BuyerRepository } from "../../application/buyer-repository.port.js";
import type { Buyer } from "../../domain/buyer.js";

export class InMemoryBuyerRepository extends BuyerRepository {
  private readonly byEmail = new Map<string, { buyer: Buyer; passwordHash: string }>();

  async create(buyer: Buyer, passwordHash: string): Promise<boolean> {
    if (this.byEmail.has(buyer.email)) return false;
    this.byEmail.set(buyer.email, { buyer, passwordHash });
    return true;
  }

  async findById(id: string): Promise<Buyer | null> {
    return [...this.byEmail.values()].find(({ buyer }) => buyer.id === id)?.buyer ?? null;
  }

  async findCredentials(email: string): Promise<{ buyer: Buyer; passwordHash: string } | null> {
    return this.byEmail.get(email) ?? null;
  }
}
