import type { MenuItemResponse, ShopResponse } from "@sammy/contracts";

export const demoShops: Record<string, { shop: ShopResponse; menu: MenuItemResponse[] }> = {
  kumo: {
    shop: {
      slug: "kumo",
      name: "Kumo Coffee",
      tagline: "Slow coffee for quick mornings",
      currency: "JPY",
      timeZone: "Asia/Tokyo",
      pickupAddress: "2-14-6 Kiyosumi, Koto City, Tokyo",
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
      { id: "hand-drip", name: "Hand drip", description: "Single origin, poured to order", category: "Coffee", price: 650 },
      { id: "flat-white", name: "Flat white", description: "Double shot, silky whole milk", category: "Coffee", price: 620 },
      { id: "cold-brew", name: "Cold brew", description: "Steeped for 18 hours, over ice", category: "Coffee", price: 580 },
      { id: "hojicha-latte", name: "Hojicha latte", description: "Roasted green tea and oat milk", category: "Tea", price: 680 },
      { id: "egg-sando", name: "Egg sando", description: "Soft milk bread, jammy egg", category: "Kitchen", price: 780 },
      { id: "yuzu-cake", name: "Yuzu pound cake", description: "Thick slice, sharp glaze", category: "Kitchen", price: 480 },
    ],
  },
  lumbre: {
    shop: {
      slug: "lumbre",
      name: "Taqueria Lumbre",
      tagline: "Straight off the coals",
      currency: "USD",
      timeZone: "America/Los_Angeles",
      pickupAddress: "418 Alameda Street, Los Angeles",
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
      { id: "al-pastor", name: "Al pastor", description: "Charred pineapple, salsa roja", category: "Tacos", price: 475 },
      { id: "carne-asada", name: "Carne asada", description: "Mesquite skirt steak, onion, cilantro", category: "Tacos", price: 550 },
      { id: "rajas", name: "Rajas con crema", description: "Blistered poblano, sweet corn", category: "Tacos", price: 425 },
      { id: "elote", name: "Elote", description: "Grilled corn, cotija, lime", category: "Sides", price: 600 },
      { id: "horchata", name: "Horchata", description: "Rice, cinnamon, a little vanilla", category: "Drinks", price: 450 },
    ],
  },
};
