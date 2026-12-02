"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CartLine, DeliveryLocation, ProductCard } from "@/lib/types";


interface CartItem extends CartLine {
  name: string;
  price: number;
  emoji: string;
  unit: string;
}

type CartProduct = Pick<ProductCard, "variantId" | "name" | "price" | "emoji" | "unit">;

function cartItem({ variantId, name, price, emoji, unit }: CartProduct, qty: number): CartItem {
  return { variantId, qty, name, price, emoji, unit };
}

interface CartCtx {
  items: CartItem[];
  count: number;
  approxTotal: number;
  qtyOf: (variantId: number) => number;
  setQty: (card: CartProduct, qty: number) => void;
  addItems: (lines: { card: CartProduct; qty: number; previousQty: number }[]) => boolean;
  replaceLines: (lines: CartLine[], known?: Map<number, Omit<CartItem, "variantId" | "qty">>) => void;
  clear: () => void;
}

const CART_KEY = "tz_cart_v1";
const CartContext = createContext<CartCtx | null>(null);

function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const currentItems = useRef(items);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (raw) {
        currentItems.current = JSON.parse(raw);
        setItems(currentItems.current);
      }
    } catch {}
  }, []);

  const persist = useCallback((next: CartItem[]) => {
    currentItems.current = next;
    setItems(next);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const value = useMemo<CartCtx>(
    () => ({
      items,
      count: items.reduce((a, i) => a + i.qty, 0),
      approxTotal: items.reduce((a, i) => a + i.qty * i.price, 0),
      qtyOf: (id) => items.find((i) => i.variantId === id)?.qty ?? 0,
      setQty: (card, qty) => {
        const current = currentItems.current;
        const existing = current.find((i) => i.variantId === card.variantId);
        if (qty <= 0) return persist(current.filter((i) => i.variantId !== card.variantId));
        const item = cartItem(card, qty);
        // Keep position of existing lines stable.
        persist(existing ? current.map((i) => (i.variantId === card.variantId ? item : i)) : [...current, item]);
      },
      addItems: (lines) => {
        const next = new Map(currentItems.current.map((item) => [item.variantId, item]));
        for (const { card, qty, previousQty } of lines) {
          if ((next.get(card.variantId)?.qty ?? 0) !== previousQty) return false;
          next.set(card.variantId, cartItem(card, previousQty + qty));
        }
        persist([...next.values()]);
        return true;
      },
      replaceLines: (lines, known) => {
        const old = new Map(currentItems.current.map((i) => [i.variantId, i]));
        persist(
          lines
            .filter((l) => l.qty > 0)
            .map((l) => {
              const snap = known?.get(l.variantId) ?? old.get(l.variantId);
              return { variantId: l.variantId, qty: l.qty, name: snap?.name ?? "Item", price: snap?.price ?? 0, emoji: snap?.emoji ?? "🛒", unit: snap?.unit ?? "" };
            }),
        );
      },
      clear: () => persist([]),
    }),
    [items, persist],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside provider");
  return c;
}


interface AppCtx {
  location: DeliveryLocation | null;
  setLocation: (input: { lat: number; lng: number; label: string; addressId?: number | null }) => Promise<{ serviceable: boolean }>;
  aiEnabled: boolean;
  userEmail: string | null;
  panel: "cart" | "chat" | "cook" | "location" | null;
  openPanel: (p: AppCtx["panel"]) => void;
}

const AppContext = createContext<AppCtx | null>(null);

export function Providers({
  children,
  initialLocation,
  aiEnabled,
  userEmail,
}: {
  children: ReactNode;
  initialLocation: DeliveryLocation | null;
  aiEnabled: boolean;
  userEmail: string | null;
}) {
  const router = useRouter();
  const [location, setLoc] = useState(initialLocation);
  const [panel, setPanel] = useState<AppCtx["panel"]>(null);

  useEffect(() => setLoc(initialLocation), [initialLocation]);

  const setLocation = useCallback<AppCtx["setLocation"]>(
    async (input) => {
      const res = await fetch("/api/location", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not set location");
      if (data.serviceable) {
        setLoc(data.location);
        router.refresh(); // server pages re-render for the new store
      }
      return { serviceable: data.serviceable };
    },
    [router],
  );

  return (
    <AppContext.Provider value={{ location, setLocation, aiEnabled, userEmail, panel, openPanel: setPanel }}>
      <CartProvider>{children}</CartProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
