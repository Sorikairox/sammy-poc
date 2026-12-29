import type ja from "./ja"

const fulfillment = {
  unfulfilledItems: "Items to prepare",
  awaitingFulfillmentBadge: "To prepare",
  requiresShipping: "Pickup",
  fulfillItems: "Mark as ready",
  create: "Mark as ready",
  itemsToFulfill: "Items that are ready",
  itemsToFulfillDesc: "Choose the items and quantities that are ready",
  number: "Pickup #{{number}}",
  statusLabel: "Pickup status",
  statusTitle: "Pickup Status",
  shippingFromLabel: "Pickup at",
  locationDescription: "Choose where the customer picks up the items.",
  methodDescription: "Choose a pickup method",
  differentOptionSelected:
    "The selected pickup method is different from the one the customer chose.",
  disabledItemTooltip: "This item can't be marked as ready with the selected pickup method",
  // Medusa offers this switch, but nothing sends notifications yet.
  sendNotificationHint: "Customers don't get notifications yet.",
  cancelWarning: "This order will no longer be ready, and goes back to being prepared.",
  markAsDelivered: "Mark as collected",
  markAsDeliveredWarning:
    "This records that the customer has collected the items. This action cannot be undone.",
  error: {
    wrongQuantity: "Only one item can be marked as ready",
    wrongQuantity_one: "Only one item can be marked as ready",
    noItems: "No items to prepare.",
    noShippingOption: "Pickup method is required",
  },
  status: {
    notFulfilled: "To prepare",
    partiallyFulfilled: "Partially ready",
    fulfilled: "Ready for pickup",
    delivered: "Collected",
    partiallyDelivered: "Partially collected",
    awaitingShipping: "Ready for pickup",
    awaitingDelivery: "Ready for pickup",
  },
  toast: {
    created: "Marked as ready",
    canceled: "No longer marked as ready",
    fulfillmentDelivered: "Marked as collected",
    fulfillmentPickedUp: "Marked as collected",
  },
}

/** The type makes sure that nothing is missing. */
const en: typeof ja = {
  translation: {
    orders: {
      fulfillment,
      payment: { status: { captured: "Paid" } },
      summary: { shippingTotal: "Pickup", shippingSubtotal: "Pickup" },
      customer: { editShippingAddress: "Edit pickup contact" },
      edit: {
        shippingAddress: {
          title: "Edit pickup contact",
          requestSuccess: "Pickup contact updated.",
        },
      },
      activity: {
        events: {
          payment: { captured: "Payment received" },
          fulfillment: {
            created: "Items ready for pickup",
            canceled: "Items no longer marked as ready",
            delivered: "Items collected by the customer",
          },
          update_order: { shipping_address: "Pickup contact updated" },
        },
      },
    },
    addresses: {
      shippingAddress: {
        header: "Pickup Contact",
        editHeader: "Edit Pickup Contact",
        editLabel: "Pickup contact",
        label: "Pickup contact",
      },
      billingAddress: { sameAsShipping: "Same as pickup contact" },
    },
    fields: {
      fulfillment: "Pickup status",
      shippingMethod: "Pickup method",
    },
  },
  shop: {
    common: {
      loading: "Loading",
      buyer: "{{name}}",
      item: "{{name}} × {{quantity}}",
      listSeparator: ", ",
      connectionError: "Connection failed. Please try again.",
    },
    dashboard: { title: "Dashboard" },
    nextDay: {
      title: "Next-day orders after closing",
      on: "On: after today's last pickup time, customers can order for your next open day.",
      off: "Off: ordering closes after today's last pickup time, and opens again at midnight.",
      turnedOn: "Customers can order for the next open day after closing",
      turnedOff: "Customers can only order for the same day",
      loadError: "Couldn't check this setting. Please reload the page.",
    },
    stock: {
      title: "Stock",
      summary: "{{soldOut}} sold out",
      sellOut: "Mark sold out",
      soldOut: "Sold out",
      markedSoldOut: "{{name}} is sold out",
      undo: "Undo",
      less: "One fewer {{name}}",
      more: "One more {{name}}",
      left: "{{name}} left",
      empty: "No products yet.",
      loadError:
        "Can't get the latest stock. Check your connection. This page reconnects by itself.",
    },
    counter: {
      title: "Pickup counter",
      summary: "{{toPrepare}} to prepare · {{toCollect}} ready for pickup",
      chime: "Sound for new orders",
      soundOn: "Sound on",
      muted: "Muted",
      mute: "Mute",
      unmute: "Unmute",
      sound: "Which sound",
      sounds: {
        bell: "Bell",
        doorbell: "Doorbell",
        melody: "Melody",
        wood: "Wood block",
        alarm: "Alarm",
      },
      chimeBlocked: "The sound can't play yet. Tap the screen once.",
      loadError:
        "Can't get the latest orders. Check your connection. This page reconnects by itself.",
      empty: "No orders to hand over.",
      hint: "Earliest pickup time first. New orders show up by themselves. Orders more than 7 days past their pickup time are only in the order list.",
      late: "Overdue",
      unpaid: "Confirming payment",
      toPrepare: "To prepare",
      toCollect: "Ready for pickup",
      ready: "Ready",
      collected: "Collected",
      markedReady: "{{name}}: marked as ready",
      markedCollected: "{{name}}: marked as collected",
      confirmTitle: "Did you hand the order to {{name}}?",
      confirm: "Mark as collected",
      back: "Back",
    },
    order: {
      title: "Pickup",
      notPickup: "This is not a pickup order.",
      ready: "Ready",
      markedReady: "Marked as ready",
      readyHint: "Press this when everything is ready. The customer sees it on their order page.",
      unpaidHint: "The payment is being confirmed. You can mark the order as ready after that.",
      cancelHint:
        "Cancelling the order automatically refunds the customer in full. The card fee and the platform commission are not returned to the shop.",
      refund: {
        done: "The customer has been refunded in full.",
        pending:
          "The refund is on hold because your Stripe balance is too low. It goes through by itself once there is enough. Top up your balance within 45 days.",
        none: "The refund didn't go through. Refund the customer from your Stripe dashboard.",
        unknown: "Couldn't check the refund. Please reload the page.",
      },
    },
    earnings: {
      price: "Price (tax included)",
      tax: "Consumption tax",
      cost: "Cost",
      profit: "Gross profit (before tax)",
      cardFee: "Card fee (estimate)",
      commission: "Platform commission",
      commissionAt: "Platform commission ({{rate}})",
      left: "Left for the shop",
      refunded: "Refunded to the customer",
      refundCost: "Cost to the shop (without the items' cost)",
    },
    product: {
      title: "Cost and commission",
      rate: "Platform commission (% of gross profit after the card fee)",
      rateHint: "We suggest {{suggested}}. You can choose any rate from {{minimum}}.",
      rateTooLow: "The commission must be at least {{minimum}}.",
      yen: "¥",
      cost: "Cost ({{currency}})",
      costOf: "Cost of {{variant}} ({{currency}})",
      onMenu: "On the menu",
      hidden: "Not on the menu: {{reason}}",
      notOnMenu: {
        price: "set a price",
        tax: "set a tax rate under Settings, Tax Regions",
        cost: "enter the cost",
        commission: "save the commission",
        unpublished: "publish the product",
        "sold-out": "sold out",
      },
      incomplete:
        "Set the price, tax rate, cost and commission to see what is left for the shop.",
      estimate:
        "For a single item sold on its own. The card fee is an estimate, based on Stripe's standard rate for Japanese cards ({{rate}}).",
      save: "Save",
      saved: "Cost and commission saved",
      noVariants: "Add a variant first.",
    },
    payments: {
      title: "Receiving payments",
      loadError: "Couldn't check the status. Please reload the page.",
      connectionError: "Couldn't connect to Stripe. Please try again.",
      fees: "Payments go straight to your shop's Stripe account. Stripe's card fee ({{rate}} for Japanese cards) and the platform commission you set for each product are taken off each payment automatically.",
      refunds:
        "Cancelling an order automatically refunds the customer in full. The refund comes from your Stripe balance, and the card fee and the platform commission are not returned to the shop.",
      status: {
        none: {
          label: "Not set up",
          text: "Your shop needs a Stripe account to take orders online. Customers can't order until it is set up.",
          action: "Sign up with Stripe",
        },
        incomplete: {
          label: "In progress",
          text: "Stripe still needs some details, or is reviewing them. Customers can't order until this is done.",
          action: "Continue with Stripe",
        },
        ready: {
          label: "Active",
          text: "Your shop accepts card payments. See payouts and refunds in your Stripe dashboard.",
          action: "Open the Stripe dashboard",
        },
      },
    },
  },
}

export default en
