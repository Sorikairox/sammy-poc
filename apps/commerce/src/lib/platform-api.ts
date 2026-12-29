import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Calls the platform's API as this shop's instance. Not with fetch, which can't
 * set the Host header: the shop's subdomain is how the API knows the shop.
 */
export async function callPlatform<T>(
  method: "GET" | "POST",
  path: string,
  body?: object
): Promise<T> {
  const url = new URL(`/api/shop-instance${path}`, process.env.PLATFORM_API_URL)
  const request = url.protocol === "https:" ? httpsRequest : httpRequest

  const { status, text } = await new Promise<{ status: number; text: string }>(
    (resolve, reject) => {
      const call = request(
        url,
        {
          method,
          timeout: 15_000,
          headers: {
            host: process.env.SHOP_HOST,
            authorization: `Bearer ${process.env.PLATFORM_TOKEN}`,
            "content-type": "application/json",
          },
        },
        (response) => {
          let text = ""
          response.setEncoding("utf8")
          response.on("data", (chunk) => (text += chunk))
          response.on("end", () => resolve({ status: response.statusCode ?? 0, text }))
          response.on("error", reject)
        }
      )
      call.on("timeout", () => call.destroy(new Error("The platform's API didn't answer")))
      call.on("error", reject)
      call.end(body && JSON.stringify(body))
    }
  )
  if (status >= 300) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `The platform's API answered ${status}`
    )
  }
  return JSON.parse(text) as T
}

/** Gives the buyer the whole amount back, once however often it is asked. */
export const refundPickupPayment = (paymentId: string) =>
  callPlatform("POST", `/payments/${encodeURIComponent(paymentId)}/refund`)
