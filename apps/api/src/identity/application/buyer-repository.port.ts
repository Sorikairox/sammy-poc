import type { Buyer } from "../domain/buyer.js";

export abstract class BuyerRepository {
  /** `false` when the email is already taken. Must be atomic. */
  abstract create(buyer: Buyer, passwordHash: string): Promise<boolean>;
  abstract findById(id: string): Promise<Buyer | null>;
  abstract findCredentials(email: string): Promise<{ buyer: Buyer; passwordHash: string } | null>;
}
