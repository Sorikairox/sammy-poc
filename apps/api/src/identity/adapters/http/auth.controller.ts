import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { CurrentUser, Public, SignInService } from "@nestjs/authentication";
import { ThrottlerGuard } from "@nestjs/throttler";
import {
  type BuyerResponse,
  type SignInRequest,
  type SignUpRequest,
  signInSchema,
  signUpSchema,
} from "@sammy/contracts";
import { BuyerAccounts } from "../../application/buyer-accounts.js";
import type { Buyer } from "../../domain/buyer.js";

const toResponse = ({ id, name, email }: Buyer): BuyerResponse => ({ id, name, email });

@Controller("auth")
export class AuthController {
  constructor(
    private readonly accounts: BuyerAccounts,
    private readonly signInService: SignInService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post("sign-up")
  async signUp(@Body({ schema: signUpSchema }) body: SignUpRequest): Promise<BuyerResponse> {
    const buyer = await this.accounts.signUp(body.name, body.email, body.password);
    await this.signInService.signIn(buyer.id, { method: "password" });
    return toResponse(buyer);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post("sign-in")
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignInRequest): Promise<BuyerResponse> {
    const buyer = await this.accounts.verify(body.email, body.password);
    await this.signInService.signIn(buyer.id, { method: "password" });
    return toResponse(buyer);
  }

  @Public()
  @Post("sign-out")
  @HttpCode(204)
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }

  @Get("me")
  me(@CurrentUser() buyer: Buyer): BuyerResponse {
    return toResponse(buyer);
  }
}
