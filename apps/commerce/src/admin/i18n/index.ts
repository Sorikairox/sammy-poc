/** Replaces Medusa's own wording where staff could misread it: 確定済み doesn't say "paid". */
export default {
  ja: {
    translation: {
      orders: {
        payment: { status: { captured: "支払い済み" } },
        activity: { events: { payment: { captured: "支払いが完了しました" } } },
      },
    },
  },
}
