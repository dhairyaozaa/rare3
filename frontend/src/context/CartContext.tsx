import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { cartApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Cart } from "@/api/types";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

interface CartCtx {
  cart: Cart | null;
  count: number;
  loading: boolean;
  refresh: () => Promise<void>;
  add: (productId: number, quantity?: number, savedForLater?: boolean) => Promise<void>;
  update: (productId: number, payload: { quantity?: number; saved_for_later?: boolean }) => Promise<void>;
  remove: (productId: number) => Promise<void>;
  clear: () => Promise<void>;
}

const Ctx = createContext<CartCtx>({
  cart: null,
  count: 0,
  loading: true,
  refresh: async () => {},
  add: async () => {},
  update: async () => {},
  remove: async () => {},
  clear: async () => {},
});

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const merged = useRef(false);

  const refresh = useCallback(async () => {
    try {
      setCart(await cartApi.get());
    } catch (e) {
      console.warn(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // initial load
  useEffect(() => {
    void refresh();
  }, [refresh]);

  // merge guest cart on login
  useEffect(() => {
    if (user && !merged.current) {
      merged.current = true;
      cartApi
        .merge()
        .then(setCart)
        .catch(() => undefined)
        .then(() => refresh());
    }
    if (!user) merged.current = false;
  }, [user, refresh]);

  const add = useCallback(
    async (productId: number, quantity = 1, savedForLater = false) => {
      const next = await cartApi.add(productId, quantity, savedForLater);
      setCart(next);
      toast(savedForLater ? "Saved for later" : "Added to cart", "success");
    },
    [toast],
  );

  const update = useCallback(async (productId: number, payload: { quantity?: number; saved_for_later?: boolean }) => {
    setCart(await cartApi.update(productId, payload));
  }, []);

  const remove = useCallback(async (productId: number) => {
    setCart(await cartApi.remove(productId));
  }, []);

  const clear = useCallback(async () => {
    await cartApi.clear();
    setCart(null);
  }, []);

  const count = cart?.item_count ?? 0;
  return <Ctx.Provider value={{ cart, count, loading, refresh, add, update, remove, clear }}>{children}</Ctx.Provider>;
}

export const useCart = () => useContext(Ctx);
