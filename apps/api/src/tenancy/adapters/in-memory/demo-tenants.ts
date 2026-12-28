import { createTenant, type OpeningHours } from "../../domain/tenant.js";

const every = (hours: OpeningHours) => [hours, hours, hours, hours, hours, hours, hours] as const;

export const demoTenants = [
  createTenant({
    id: "tenant_kumo",
    slug: "kumo",
    name: "Kumo Coffee",
    tagline: "Slow coffee for quick mornings",
    currency: "JPY",
    timeZone: "Asia/Tokyo",
    pickupAddress: "2-14-6 Kiyosumi, Koto City, Tokyo",
    openingWeek: every({ opens: "07:30", closes: "18:00" }),
    preparationMinutes: 10,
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
  }),
  createTenant({
    id: "tenant_lumbre",
    slug: "lumbre",
    name: "Taqueria Lumbre",
    tagline: "Straight off the coals",
    currency: "USD",
    timeZone: "America/Los_Angeles",
    pickupAddress: "418 Alameda Street, Los Angeles",
    openingWeek: [
      { opens: "11:00", closes: "21:00" },
      null,
      { opens: "11:00", closes: "22:00" },
      { opens: "11:00", closes: "22:00" },
      { opens: "11:00", closes: "22:00" },
      { opens: "11:00", closes: "23:30" },
      { opens: "11:00", closes: "23:30" },
    ],
    preparationMinutes: 20,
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
  }),
];
