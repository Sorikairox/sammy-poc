import type { MenuItem } from "../../domain/menu-item.js";

export const demoMenus: Record<string, MenuItem[]> = {
  tenant_kumo: [
    { id: "hand-drip", name: "Hand drip", description: "Single origin, poured to order", category: "Coffee", price: 650, cost: 140 },
    { id: "flat-white", name: "Flat white", description: "Double shot, silky whole milk", category: "Coffee", price: 620, cost: 160 },
    { id: "cold-brew", name: "Cold brew", description: "Steeped for 18 hours, over ice", category: "Coffee", price: 580, cost: 110 },
    { id: "hojicha-latte", name: "Hojicha latte", description: "Roasted green tea and oat milk", category: "Tea", price: 680, cost: 190 },
    { id: "egg-sando", name: "Egg sando", description: "Soft milk bread, jammy egg", category: "Kitchen", price: 780, cost: 290 },
    { id: "yuzu-cake", name: "Yuzu pound cake", description: "Thick slice, sharp glaze", category: "Kitchen", price: 480, cost: 150 },
  ],
  tenant_lumbre: [
    { id: "al-pastor", name: "Al pastor", description: "Charred pineapple, salsa roja", category: "Tacos", price: 475, cost: 165 },
    { id: "carne-asada", name: "Carne asada", description: "Mesquite skirt steak, onion, cilantro", category: "Tacos", price: 550, cost: 230 },
    { id: "rajas", name: "Rajas con crema", description: "Blistered poblano, sweet corn", category: "Tacos", price: 425, cost: 120 },
    { id: "elote", name: "Elote", description: "Grilled corn, cotija, lime", category: "Sides", price: 600, cost: 175 },
    { id: "horchata", name: "Horchata", description: "Rice, cinnamon, a little vanilla", category: "Drinks", price: 450, cost: 70 },
  ],
};
