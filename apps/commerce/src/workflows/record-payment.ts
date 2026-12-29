import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  authorizePaymentSessionStep,
  capturePaymentWorkflow,
  createOrderPaymentCollectionWorkflow,
  createPaymentSessionsWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { SHOP_PAYMENT_PROVIDER } from "../modules/shop-payment"
import { findUnpaidOrderStep } from "./steps/find-unpaid-order"

/** Tells Medusa that the platform took an order's money. Doing it again changes nothing. */
export const recordPaymentWorkflow = createWorkflow(
  "record-payment",
  function (input: { id: string }) {
    const lock = transform({ input }, ({ input }) => ({
      key: `record-payment:${input.id}`,
      timeout: 10,
      ttl: 30,
    }))
    acquireLockStep(lock)

    const unpaid = findUnpaidOrderStep(input)

    when({ unpaid }, ({ unpaid }) => !!unpaid).then(() => {
      const collections = createOrderPaymentCollectionWorkflow.runAsStep({
        input: { order_id: unpaid.order_id, amount: unpaid.amount },
      })
      const session = createPaymentSessionsWorkflow.runAsStep({
        input: {
          payment_collection_id: collections[0].id,
          provider_id: SHOP_PAYMENT_PROVIDER,
          data: { payment_id: unpaid.payment_id },
          context: {},
        },
      })
      const payment = authorizePaymentSessionStep({ id: session.id })
      const capture = transform({ payment, unpaid }, (data) => ({
        payment_id: data.payment!.id,
        amount: data.unpaid.amount,
      }))
      capturePaymentWorkflow.runAsStep({ input: capture })
    })

    releaseLockStep({ key: lock.key })
    return new WorkflowResponse(input.id)
  }
)
