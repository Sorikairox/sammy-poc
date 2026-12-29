import type {
  InitiatePaymentInput,
  RefundPaymentInput,
} from "@medusajs/framework/types"
import {
  AbstractPaymentProvider,
  MathBN,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import { refundPickupPayment } from "../../lib/platform-api"
import { MESSAGES } from "../../lib/messages"

/**
 * Payments the platform took, so that Medusa knows of them. The money is taken
 * before Medusa hears about it, so there is nothing to do here except refunds.
 */
export default class ShopPaymentProvider extends AbstractPaymentProvider {
  static identifier = "stripe"

  // The parent's is protected, and Medusa needs to call it.
  constructor(container: Record<string, unknown>, options: Record<string, unknown>) {
    super(container, options)
  }

  /** `data` has the `payment_id` on the shop's merchant account. */
  async initiatePayment({ data = {}, amount }: InitiatePaymentInput) {
    const id = String(data.payment_id)
    return { id, data: { payment_id: id, amount: Number(MathBN.convert(amount)) } }
  }

  /** Behind Medusa's refund button too, not only behind cancelling an order. */
  async refundPayment({ data = {}, amount }: RefundPaymentInput) {
    if (!MathBN.eq(amount, data.amount as number)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        MESSAGES.fullRefundOnly.ja
      )
    }
    await refundPickupPayment(String(data.payment_id))
    return { data }
  }

  async authorizePayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data, status: PaymentSessionStatus.AUTHORIZED }
  }
  async getPaymentStatus({ data = {} }: { data?: Record<string, unknown> }) {
    return { data, status: PaymentSessionStatus.CAPTURED }
  }
  async capturePayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data }
  }
  async retrievePayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data }
  }
  async updatePayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data }
  }
  async deletePayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data }
  }
  async cancelPayment({ data = {} }: { data?: Record<string, unknown> }) {
    return { data }
  }
  async getWebhookActionAndData() {
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}
