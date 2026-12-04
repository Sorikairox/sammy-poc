import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sammy's Coffee",
    short_name: "Sammy's",
    description: "Order your coffee ahead and pick it up when it's ready.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5ebdd",
    theme_color: "#3b2416",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
