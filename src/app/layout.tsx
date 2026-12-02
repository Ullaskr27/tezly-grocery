import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { ShoppingAssistant } from "@/components/chat";
import { CookAssistant } from "@/components/cook-assistant";
import { Header } from "@/components/header";
import { LocationPicker } from "@/components/location-picker";
import { Providers } from "@/components/providers";
import { aiEnabled } from "@/lib/ai/model";
import { getLocation } from "@/lib/catalog";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import { demoMode } from "@/lib/demo-catalog";
import { currentUser } from "@/lib/supabase/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: `${APP_NAME} — ${APP_TAGLINE}`,
  description: "Groceries and essentials delivered in minutes, with an AI shopping assistant.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f9d76" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [location, user] = await Promise.all([getLocation(), currentUser().catch(() => null)]);
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans antialiased">
        <Providers initialLocation={location} aiEnabled={aiEnabled()} userEmail={user?.email ?? null}>
          <Header />
          {demoMode() && (
            <p className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-950">
              Local demo with sample inventory. Checkout requires Supabase.
            </p>
          )}
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-7xl px-4 pb-24 pt-10 text-xs text-zinc-500">
            {APP_NAME} is a personal learning project. Prices, stores and deliveries are simulated.
          </footer>
          <CartDrawer />
          <CookAssistant />
          <LocationPicker />
          <ShoppingAssistant />
        </Providers>
      </body>
    </html>
  );
}
