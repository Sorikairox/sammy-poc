/**
 * Replaces Medusa's own wording, which is for shops that ship parcels. Here a
 * fulfillment is an order prepared for the counter: 準備待ち, then 受け取り待ち, then
 * 受け取り済み. Shipping terms that a pickup shop never gets to see are left alone.
 */
const fulfillment = {
  unfulfilledItems: "これから準備する商品",
  awaitingFulfillmentBadge: "準備待ち",
  requiresShipping: "店頭受け取り",
  fulfillItems: "準備完了にする",
  create: "準備完了にする",
  itemsToFulfill: "準備ができた商品",
  itemsToFulfillDesc: "準備ができた商品と数量を選択してください",
  number: "受け取り #{{number}}",
  statusLabel: "受け取り状況",
  statusTitle: "受け取り状況",
  shippingFromLabel: "受け取り場所",
  locationDescription: "お客様が商品を受け取る場所を選択してください。",
  methodDescription: "受け取り方法を選択してください",
  differentOptionSelected: "選択された受け取り方法は、お客様が選択したものと異なります。",
  disabledItemTooltip: "選択した受け取り方法では、この商品を準備完了にできません",
  // Medusa offers this switch, but nothing sends notifications yet.
  sendNotificationHint: "現在、お客様への通知は送信されません。",
  cancelWarning: "準備完了を取り消して、準備待ちに戻します。",
  markAsDelivered: "受け取り済みにする",
  markAsDeliveredWarning: "お客様が商品を受け取ったことを記録します。この操作は元に戻せません。",
  error: {
    wrongQuantity: "準備完了にできる商品は1つのみです",
    wrongQuantity_one: "準備完了にできる商品は1つのみです",
    noItems: "準備する商品がありません。",
    noShippingOption: "受け取り方法は必須です",
  },
  status: {
    notFulfilled: "準備待ち",
    partiallyFulfilled: "一部準備完了",
    fulfilled: "受け取り待ち",
    delivered: "受け取り済み",
    partiallyDelivered: "一部受け取り済み",
    awaitingShipping: "受け取り待ち",
    awaitingDelivery: "受け取り待ち",
  },
  toast: {
    created: "準備完了にしました",
    canceled: "準備待ちに戻しました",
    fulfillmentDelivered: "受け取り済みにしました",
    fulfillmentPickedUp: "受け取り済みにしました",
  },
}

export default {
  ja: {
    translation: {
      orders: {
        fulfillment,
        // Medusa says 確定済み, which doesn't tell staff that the buyer has paid.
        payment: { status: { captured: "支払い済み" } },
        summary: {
          shippingTotal: "店頭受け取り",
          shippingSubtotal: "店頭受け取り",
        },
        customer: { editShippingAddress: "受け取る方を編集" },
        edit: {
          shippingAddress: {
            title: "受け取る方を編集",
            requestSuccess: "受け取る方を更新しました。",
          },
        },
        activity: {
          events: {
            payment: { captured: "支払いが完了しました" },
            fulfillment: {
              created: "商品の準備ができました",
              canceled: "準備待ちに戻しました",
              delivered: "お客様が商品を受け取りました",
            },
            update_order: { shipping_address: "受け取る方が更新されました" },
          },
        },
      },
      addresses: {
        shippingAddress: {
          header: "受け取る方",
          editHeader: "受け取る方の編集",
          editLabel: "受け取る方",
          label: "受け取る方",
        },
        billingAddress: { sameAsShipping: "受け取る方と同じ" },
      },
      fields: {
        fulfillment: "受け取り状況",
        shippingMethod: "受け取り方法",
      },
    },
  },
}
