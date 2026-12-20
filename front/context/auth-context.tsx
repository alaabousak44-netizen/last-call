"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi, type RegisterPayload } from "@/lib/api";
import { shouldClearSessionOnError } from "@/lib/auth-session";
import type { AuthUser } from "@/lib/types";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const { user: fetched } = await authApi.me();
      setUser(fetched);
      setAuthError(null);
      return fetched;
    } catch (error) {
      if (shouldClearSessionOnError(error)) {
        setUser(null);
        setAuthError(null);
        return null;
      }
      // Preserve previously authenticated user on transient network or 5xx errors
      setAuthError("Temporary connection issue while verifying your session.");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    authApi
      .me({ signal: controller.signal })
      .then(({ user: fetched }) => {
        if (!active) return;
        setUser(fetched);
        setAuthError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (shouldClearSessionOnError(error)) {
          setUser(null);
          setAuthError(null);
        } else {
          setAuthError("Unable to reach the server to verify your session.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const { user: signedIn } = await authApi.login(email, password);
    setUser(signedIn);
    setAuthError(null);
    return signedIn;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const { user: created } = await authApi.register(payload);
    setUser(created);
    setAuthError(null);
    return created;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setAuthError(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      authError,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, authError, login, register, logout, refreshUser],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
