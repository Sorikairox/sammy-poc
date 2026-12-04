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

// Netlify injects an HTML comment surrounded by line breaks into <head>. The
// line breaks become text nodes that React does not expect, so hydration fails
// (React error #418) and the whole page is re-rendered on the client. This runs
// during HTML parsing, before React hydrates, and removes those stray nodes.
const cleanHead = `for (const n of [...document.head.childNodes]) {
  if (n.nodeType === 8 || (n.nodeType === 3 && !n.textContent.trim())) n.remove();
}`;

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
      <body>
        <script dangerouslySetInnerHTML={{ __html: cleanHead }} />
        {children}
      </body>
    </html>
  );
}
