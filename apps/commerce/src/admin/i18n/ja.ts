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
  /** Medusa's own screens. */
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
  /** Ours. */
  shop: {
    common: {
      loading: "読み込み中",
      buyer: "{{name}} 様",
      item: "{{name}} × {{quantity}}",
      listSeparator: "、",
      connectionError: "通信できませんでした。もう一度お試しください。",
    },
    dashboard: { title: "ダッシュボード" },
    nextDay: {
      title: "閉店後の翌営業日分の注文",
      on: "受け付ける：当日の受け取り時間が終わると、次の営業日の受け取り時間を選べます。",
      off: "受け付けない：当日の受け取り時間が終わると注文を締め切り、午前0時に再開します。",
      turnedOn: "閉店後も、翌営業日分の注文を受け付けます",
      turnedOff: "注文の受け付けを、当日の受け取り分のみにしました",
      loadError: "設定を確認できませんでした。ページを再読み込みしてください。",
    },
    stock: {
      title: "在庫",
      summary: "売り切れ {{soldOut}}点",
      sellOut: "売り切れにする",
      soldOut: "売り切れ",
      markedSoldOut: "{{name}}を売り切れにしました",
      undo: "元に戻す",
      less: "{{name}}を1つ減らす",
      more: "{{name}}を1つ増やす",
      left: "{{name}}の残り",
      empty: "商品はまだありません。",
      loadError:
        "最新の在庫を取得できません。通信状況を確認してください。自動で再接続します。",
    },
    counter: {
      title: "受け取りカウンター",
      summary: "準備待ち {{toPrepare}}件・受け取り待ち {{toCollect}}件",
      chime: "新しい注文の通知音",
      chimeBlocked: "まだ通知音を鳴らせません。画面を一度タップしてください。",
      loadError:
        "最新の注文を取得できません。通信状況を確認してください。自動で再接続します。",
      empty: "お渡しする注文はありません。",
      hint: "受け取り時間の早い順です。新しい注文は自動で表示されます。受け取り時間から7日を過ぎた注文は、注文一覧で確認してください。",
      late: "時間超過",
      unpaid: "支払い確認中",
      toPrepare: "準備待ち",
      toCollect: "受け取り待ち",
      ready: "準備完了",
      collected: "受け取り済み",
      markedReady: "{{name}} 様：準備完了にしました",
      markedCollected: "{{name}} 様：受け取り済みにしました",
      confirmTitle: "{{name}} 様にお渡ししましたか？",
      confirm: "受け取り済みにする",
      back: "戻る",
    },
    order: {
      title: "店頭受け取り",
      notPickup: "店頭受け取りの注文ではありません。",
      ready: "準備完了",
      markedReady: "準備完了にしました",
      readyHint: "商品がそろったら押してください。お客様の注文画面に表示されます。",
      unpaidHint: "お支払いの確認中です。完了すると準備完了にできます。",
      cancelHint:
        "注文をキャンセルすると、お客様に全額が自動で返金されます。カード決済手数料とプラットフォーム手数料はお店に戻りません。",
      refund: {
        done: "お客様に全額を返金しました。",
        pending:
          "Stripeの残高が足りないため、返金を保留しています。残高が補充されると自動で返金されます。45日以内に補充してください。",
        none: "返金が完了していません。Stripeの管理画面からお客様に返金してください。",
        unknown: "返金の状況を確認できませんでした。ページを再読み込みしてください。",
      },
    },
    earnings: {
      price: "販売価格（税込）",
      tax: "消費税",
      cost: "原価",
      profit: "粗利（税抜）",
      cardFee: "カード決済手数料（目安）",
      commission: "プラットフォーム手数料",
      commissionAt: "プラットフォーム手数料（{{rate}}）",
      left: "お店に残る金額",
      refunded: "お客様への返金額",
      refundCost: "お店の負担額（原価を除く）",
    },
    product: {
      title: "原価と手数料",
      rate: "プラットフォーム手数料（粗利からカード決済手数料を引いた額に対する%）",
      rateHint: "おすすめは{{suggested}}です。{{minimum}}以上で自由に変更できます。",
      rateTooLow: "手数料は{{minimum}}以上にしてください。",
      yen: "円",
      cost: "原価（{{currency}}）",
      costOf: "{{variant}}の原価（{{currency}}）",
      onMenu: "メニューに表示中",
      hidden: "メニューに非表示：{{reason}}",
      notOnMenu: {
        price: "価格を設定してください",
        tax: "設定の税地域で税率を設定してください",
        cost: "原価を入力してください",
        commission: "手数料を保存してください",
        unpublished: "商品を公開してください",
        "sold-out": "売り切れ",
      },
      incomplete: "価格、税率、原価、手数料を入力すると、お店に残る金額が表示されます。",
      estimate:
        "1点だけ販売した場合の金額です。カード決済手数料は、Stripeの国内カードの標準料率（{{rate}}）による目安です。",
      save: "保存",
      saved: "原価と手数料を保存しました",
      noVariants: "先にバリエーションを追加してください。",
    },
    payments: {
      title: "お支払いの受け取り",
      loadError: "状況を確認できませんでした。ページを再読み込みしてください。",
      connectionError: "Stripeに接続できませんでした。もう一度お試しください。",
      fees: "代金はお店のStripeアカウントに直接入ります。Stripeのカード決済手数料（国内カードは{{rate}}）と、商品ごとに設定したプラットフォーム手数料は、お支払いのたびに自動で差し引かれます。",
      refunds:
        "注文をキャンセルすると、お客様に全額が自動で返金されます。返金はお店のStripe残高から支払われ、カード決済手数料とプラットフォーム手数料はお店に戻りません。",
      status: {
        none: {
          label: "未登録",
          text: "オンラインで注文を受け付けるには、お店のStripeアカウントが必要です。登録が完了するまで、お客様は注文できません。",
          action: "Stripeに登録する",
        },
        incomplete: {
          label: "手続き中",
          text: "Stripeでの入力が残っているか、審査中です。完了するまで、お客様は注文できません。",
          action: "Stripeで手続きを続ける",
        },
        ready: {
          label: "利用できます",
          text: "カードでのお支払いを受け付けています。入金や返金はStripeの管理画面で確認できます。",
          action: "Stripeの管理画面を開く",
        },
      },
    },
  },
}
