import type { MenuItemResponse, ShopResponse } from "@sammy/contracts";

export const demoShops: Record<string, { shop: ShopResponse; menu: MenuItemResponse[] }> = {
  kumo: {
    shop: {
      slug: "kumo",
      name: "くも珈琲",
      tagline: "忙しい朝に、ゆっくり淹れた一杯を。",
      currency: "JPY",
      timeZone: "Asia/Tokyo",
      pickupAddress: "東京都江東区清澄2-14-6",
      theme: {
        palette: {
          background: "#eef1f4",
          surface: "#ffffff",
          text: "#1d2a38",
          mutedText: "#566474",
          primary: "#2f4d6b",
          onPrimary: "#ffffff",
          accent: "#c98f5a",
        },
        motion: { entrance: "rise", loading: "cup", addToCart: "splash", ambient: "steam", tempo: 1.4 },
      },
    },
    menu: [
      { id: "hand-drip", name: "ハンドドリップ", description: "シングルオリジンを一杯ずつ抽出", category: "コーヒー", price: 650, soldOut: false },
      { id: "flat-white", name: "フラットホワイト", description: "ダブルショットとなめらかなミルク", category: "コーヒー", price: 620, soldOut: false },
      { id: "cold-brew", name: "水出しコーヒー", description: "18時間かけてじっくり抽出", category: "コーヒー", price: 580, soldOut: false },
      { id: "hojicha-latte", name: "ほうじ茶ラテ", description: "香ばしいほうじ茶とオーツミルク", category: "お茶", price: 680, soldOut: false },
      { id: "egg-sando", name: "たまごサンド", description: "ふんわり食パンと半熟たまご", category: "フード", price: 780, soldOut: false },
      { id: "yuzu-cake", name: "柚子パウンドケーキ", description: "厚切り、柚子のアイシング", category: "フード", price: 480, soldOut: false },
      { id: "mug", name: "くも珈琲マグカップ", description: "波佐見焼、300ml", category: "グッズ", price: 2200, soldOut: true },
    ],
  },
  lumbre: {
    shop: {
      slug: "lumbre",
      name: "タケリア ルンブレ",
      tagline: "炭火から、そのまま手元へ。",
      currency: "JPY",
      timeZone: "Asia/Tokyo",
      pickupAddress: "東京都世田谷区北沢2-21-4",
      theme: {
        palette: {
          background: "#1c1114",
          surface: "#2b1a1e",
          text: "#fbeee4",
          mutedText: "#c9aba0",
          primary: "#ff7a3d",
          onPrimary: "#1c1114",
          accent: "#ffc94d",
        },
        motion: { entrance: "pop", loading: "flame", addToCart: "sparks", ambient: "embers", tempo: 0.7 },
      },
    },
    menu: [
      { id: "al-pastor", name: "アルパストール", description: "炭火焼きの豚肉、パイナップル、赤いサルサ", category: "タコス", price: 480, soldOut: false },
      { id: "carne-asada", name: "カルネアサダ", description: "牛ハラミの炭火焼き、玉ねぎ、パクチー", category: "タコス", price: 560, soldOut: false },
      { id: "rajas", name: "ラハス・コン・クレマ", description: "焼いた青唐辛子とコーンのクリーム和え", category: "タコス", price: 430, soldOut: false },
      { id: "elote", name: "エローテ", description: "焼きとうもろこし、チーズ、ライム", category: "サイド", price: 600, soldOut: false },
      { id: "horchata", name: "オルチャータ", description: "お米とシナモンの甘いドリンク", category: "ドリンク", price: 450, soldOut: false },
    ],
  },
};
