import { Injectable } from "@nestjs/common";
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from "@nestjs/authentication";
import { BuyerRepository } from "../../application/buyer-repository.port.js";
import type { Buyer } from "../../domain/buyer.js";

declare module "@nestjs/authentication" {
  interface AuthenticationTypes {
    user: Buyer;
  }
}

@Injectable()
export class BuyerSession extends SessionCookieProvider<Buyer> {
  constructor(
    private readonly buyers: BuyerRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  validate(session: SessionRecord): Promise<Buyer | null> {
    return this.buyers.findById(session.userId);
  }
}
