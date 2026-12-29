import en from "./en"
import ja from "./ja"

/**
 * `translation` replaces Medusa's own wording, which is for shops that ship
 * parcels. Here a fulfillment is an order prepared for the counter: to prepare,
 * then to collect, then collected. Shipping terms that a pickup shop never gets
 * to see are left alone. `shop` is the wording of our own screens.
 *
 * Medusa has British English apart. Its other languages show our screens in English,
 * and their own shipping terms.
 */
export default { ja, en, enGB: en }
