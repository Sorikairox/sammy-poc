import type { MenuItem } from "../../domain/menu-item.js";

/** Food and soft drinks to take away. */
const reducedTax = { taxRateBps: 800, commissionRateBps: 500, stock: null };
/** Everything else, alcohol included. */
const standardTax = { taxRateBps: 1000, commissionRateBps: 500, stock: null };

export const demoMenus: Record<string, MenuItem[]> = {
  tenant_kumo: [
    { id: "hand-drip", name: "ハンドドリップ", description: "シングルオリジンを一杯ずつ抽出", category: "コーヒー", price: 650, cost: 140, ...reducedTax },
    { id: "flat-white", name: "フラットホワイト", description: "ダブルショットとなめらかなミルク", category: "コーヒー", price: 620, cost: 160, ...reducedTax },
    { id: "cold-brew", name: "水出しコーヒー", description: "18時間かけてじっくり抽出", category: "コーヒー", price: 580, cost: 110, ...reducedTax },
    { id: "hojicha-latte", name: "ほうじ茶ラテ", description: "香ばしいほうじ茶とオーツミルク", category: "お茶", price: 680, cost: 190, ...reducedTax },
    { id: "egg-sando", name: "たまごサンド", description: "ふんわり食パンと半熟たまご", category: "フード", price: 780, cost: 290, ...reducedTax },
    { id: "yuzu-cake", name: "柚子パウンドケーキ", description: "厚切り、柚子のアイシング", category: "フード", price: 480, cost: 150, ...reducedTax },
    { id: "mug", name: "くも珈琲マグカップ", description: "波佐見焼、300ml", category: "グッズ", price: 2200, cost: 900, ...standardTax },
  ],
  tenant_lumbre: [
    { id: "al-pastor", name: "アルパストール", description: "炭火焼きの豚肉、パイナップル、赤いサルサ", category: "タコス", price: 480, cost: 165, ...reducedTax },
    { id: "carne-asada", name: "カルネアサダ", description: "牛ハラミの炭火焼き、玉ねぎ、パクチー", category: "タコス", price: 560, cost: 230, ...reducedTax },
    { id: "rajas", name: "ラハス・コン・クレマ", description: "焼いた青唐辛子とコーンのクリーム和え", category: "タコス", price: 430, cost: 120, ...reducedTax },
    { id: "elote", name: "エローテ", description: "焼きとうもろこし、チーズ、ライム", category: "サイド", price: 600, cost: 175, ...reducedTax },
    { id: "horchata", name: "オルチャータ", description: "お米とシナモンの甘いドリンク", category: "ドリンク", price: 450, cost: 70, ...reducedTax },
  ],
};
