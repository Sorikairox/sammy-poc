import { Body, Controller, Get, NotFoundException, Param, Post } from "@nestjs/common";
import { CurrentUser, Public } from "@nestjs/authentication";
import {
  type OrderResponse,
  type PickupSlotsResponse,
  type PlaceOrderRequest,
  type PlaceOrderResponse,
  placeOrderSchema,
} from "@sammy/contracts";
import type { Buyer } from "../../../identity/domain/buyer.js";
import { Clock } from "../../../shared/clock.port.js";
import { CurrentTenant } from "../../../tenancy/adapters/http/current-tenant.decorator.js";
import type { Tenant } from "../../../tenancy/domain/tenant.js";
import { OrderRepository } from "../../application/order-repository.port.js";
import { PlaceOrder } from "../../application/place-order.js";
import type { Order } from "../../domain/order.js";
import { pickupSlots } from "../../domain/pickup-slots.js";

/** Field by field: unit costs must not reach the buyer. */
function toResponse(order: Order): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt.toISOString(),
    pickupAt: order.pickupAt.toISOString(),
    currency: order.currency,
    total: order.total,
    lines: order.lines.map(({ itemId, name, quantity, unitPrice }) => ({ itemId, name, quantity, unitPrice })),
  };
}

@Controller()
export class OrdersController {
  constructor(
    private readonly placeOrder: PlaceOrder,
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
  ) {}

  @Public()
  @Get("pickup-slots")
  slots(@CurrentTenant() tenant: Tenant): PickupSlotsResponse {
    return { slots: pickupSlots(tenant, this.clock.now()).map((slot) => slot.toISOString()) };
  }

  @Post("orders")
  async place(
    @CurrentTenant() tenant: Tenant,
    @CurrentUser() buyer: Buyer,
    @Body({ schema: placeOrderSchema }) body: PlaceOrderRequest,
  ): Promise<PlaceOrderResponse> {
    const result = await this.placeOrder.execute({ ...body, tenant, buyer, pickupAt: new Date(body.pickupAt) });
    return "order" in result ? { order: toResponse(result.order) } : result;
  }

  @Get("orders")
  async list(@CurrentTenant() tenant: Tenant, @CurrentUser("id") buyerId: string): Promise<OrderResponse[]> {
    return (await this.orders.list(tenant.id, buyerId)).map(toResponse);
  }

  @Get("orders/:id")
  async get(
    @CurrentTenant() tenant: Tenant,
    @CurrentUser("id") buyerId: string,
    @Param("id") id: string,
  ): Promise<OrderResponse> {
    const order = await this.orders.findById(tenant.id, buyerId, id);
    if (!order) throw new NotFoundException("注文が見つかりません");
    return toResponse(order);
  }
}
