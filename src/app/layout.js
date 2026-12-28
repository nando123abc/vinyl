import { Geist, Geist_Mono, Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Existing fonts: kept so current pages render exactly as before.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

// New Liner Notes fonts: only used where `font-liner` / `font-catalog` / `.theme-liner` apply.
const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  // Variable font (covers 400–800): no explicit `weight`. Listing weights trips a Turbopack
  // next/font bug ("queries have exactly one entry") on clean builds.
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  // Variable font: no explicit `weight` (listing weights breaks the Turbopack font loader here).
  display: "swap",
});

export const metadata = {
  // Used by /admin and /dashboard; the public catalogue sets its own title in (catalog)/layout.js.
  title: "Vinyl Vault",
  description: "A personal vinyl collection database",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
  },
  // Private site: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // Dark chrome for /admin and /dashboard; (catalog)/layout.js overrides it with paper.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a0a0a" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  viewportFit: "cover",
};

// The page container lives in the route-group layouts so each group controls its own edges:
//   (app)/layout.js     -> /admin, /dashboard (dark, max-w-6xl)
//   (catalog)/layout.js -> / (public catalogue)
export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full">
      <body
        className={[
          geistSans.variable,
          geistMono.variable,
          interTight.variable,
          jetbrainsMono.variable,
          "min-h-[100dvh] bg-background text-foreground antialiased",
          "overflow-x-clip",
          "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
        ].join(" ")}
      >
        {children}
      </body>
    </html>
  );
}
