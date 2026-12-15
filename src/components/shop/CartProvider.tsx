"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = {
  key: string;
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  colorId: string | null;
  colorName: string | null;
  sizeId: string | null;
  sizeName: string | null;
  quantity: number;
  upsellOf: string | null;
};

type Ctx = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  subtotal: number;
  add: (l: Omit<CartLine, "key">) => void;
  setQty: (key: string, q: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  replace: (lines: Omit<CartLine, "key">[]) => void;
};

const CartCtx = createContext<Ctx | null>(null);
const STORE = "cart_v1";

const keyOf = (l: Omit<CartLine, "key">) => [l.productId, l.colorId, l.sizeId, l.upsellOf].join("|");

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORE, JSON.stringify(lines));
  }, [lines, ready]);

  const add = useCallback((l: Omit<CartLine, "key">) => {
    const key = keyOf(l);
    setLines((prev) => {
      const ex = prev.find((x) => x.key === key);
      if (ex) return prev.map((x) => (x.key === key ? { ...x, quantity: Math.min(50, x.quantity + l.quantity) } : x));
      return [...prev, { ...l, key }];
    });
  }, []);

  const setQty = useCallback((key: string, q: number) => {
    setLines((prev) => prev.map((x) => (x.key === key ? { ...x, quantity: Math.max(1, Math.min(50, q)) } : x)));
  }, []);

  const remove = useCallback((key: string) => {
    setLines((prev) => {
      const gone = prev.find((x) => x.key === key);
      // মূল প্রোডাক্ট সরালে তার আপসেলও সরবে
      return prev.filter((x) => x.key !== key && !(gone && !gone.upsellOf && x.upsellOf === gone.productId));
    });
  }, []);

  const clear = useCallback(() => setLines([]), []);
  const replace = useCallback((ls: Omit<CartLine, "key">[]) => setLines(ls.map((l) => ({ ...l, key: keyOf(l) }))), []);

  const value = useMemo(
    () => ({
      lines,
      ready,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + l.price * l.quantity, 0),
      add,
      setQty,
      remove,
      clear,
      replace,
    }),
    [lines, ready, add, setQty, remove, clear, replace],
  );
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart must be inside CartProvider");
  return c;
}
