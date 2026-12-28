import { randomUUID } from "node:crypto";
import { DomainError } from "../../shared/domain-error.js";
import { type Buyer, normalizeEmail } from "../domain/buyer.js";
import type { BuyerRepository } from "./buyer-repository.port.js";
import type { PasswordHashing } from "./password-hashing.port.js";

export class BuyerAccounts {
  constructor(
    private readonly buyers: BuyerRepository,
    private readonly passwords: PasswordHashing,
  ) {}

  async signUp(name: string, email: string, password: string): Promise<Buyer> {
    const buyer = { id: randomUUID(), name, email: normalizeEmail(email) };
    if (!(await this.buyers.create(buyer, await this.passwords.hash(password)))) {
      throw new DomainError("conflict", "An account with this email already exists");
    }
    return buyer;
  }

  async verify(email: string, password: string): Promise<Buyer> {
    const found = await this.buyers.findCredentials(normalizeEmail(email));
    // Check the password before looking at `found`: see PasswordHashing.verify().
    const valid = await this.passwords.verify(password, found?.passwordHash);
    if (!valid || !found) throw new DomainError("unauthorized", "Wrong email or password");
    return found.buyer;
  }
}
