import { createHash, timingSafeEqual } from "node:crypto"
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

const digest = (value: string) => createHash("sha256").update(value).digest()

/**
 * Only the platform's API may call /platform: it returns the shop's costs, and
 * trusts the caller about who the buyer is. The token differs per tenant.
 */
export function authenticatePlatform(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const expected = process.env.PLATFORM_TOKEN
  const given = req.headers.authorization ?? ""
  if (!expected || !timingSafeEqual(digest(given), digest(`Bearer ${expected}`))) {
    res.status(401).json({ type: "unauthorized", message: "Unauthorized" })
    return
  }
  next()
}
