import type { PasswordHasher } from "@nestjs/authentication";
import { PasswordHashing } from "../../application/password-hashing.port.js";

export class ScryptPasswordHashing extends PasswordHashing {
  constructor(private readonly hasher: PasswordHasher) {
    super();
  }

  hash(password: string): Promise<string> {
    return this.hasher.hash(password);
  }

  verify(password: string, hash: string | undefined): Promise<boolean> {
    return this.hasher.verify(password, hash);
  }
}
