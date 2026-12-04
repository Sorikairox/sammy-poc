import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sammy's Coffee — order ahead",
  description: "Order your coffee ahead and pick it up when it's ready.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3b2416",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Inter:wght@400;500;600&display=swap"
        />
        <link rel="preload" href="/rive/rive.wasm" as="fetch" type="application/wasm" crossOrigin="" />
        <link rel="preload" href="/rive/coffee-loaders.riv" as="fetch" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
