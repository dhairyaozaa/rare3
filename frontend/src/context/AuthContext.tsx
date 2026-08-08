import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { authApi, usersApi } from "@/api";
import { errorMessage, getToken, setToken } from "@/api/client";
import type { User } from "@/api/types";
import { useToast } from "./ToastContext";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  loading: true,
  isAdmin: false,
  login: async () => {},
  register: async () => {},
  logout: async () => {},
  setUser: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    usersApi
      .me()
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authApi.login(email, password);
      setToken(data.access_token);
      setUser(data.user);
      toast(`Welcome back, ${data.user.full_name.split(" ")[0]}!`, "success");
    },
    [toast],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string, phone?: string) => {
      const data = await authApi.register(fullName, email, password, phone);
      setToken(data.access_token);
      setUser(data.user);
      toast("Account created — welcome to Rare3!", "success");
    },
    [toast],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (e) {
      console.warn(errorMessage(e));
    }
    setToken(null);
    setUser(null);
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, isAdmin: user?.role === "admin", login, register, logout, setUser }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
