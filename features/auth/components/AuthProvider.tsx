"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  isCustomerLoggedIn,
  signOutCurrentUser,
} from "@/features/auth/services/auth";

type AuthStatus = "checking" | "authenticated" | "unauthenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  error: string | null;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to verify your sign-in.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [error, setError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const authenticated = await isCustomerLoggedIn();
      setStatus(authenticated ? "authenticated" : "unauthenticated");
      setError(null);
    } catch (cause) {
      setStatus("error");
      setError(getErrorMessage(cause));
      throw cause;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await signOutCurrentUser();
      setStatus("unauthenticated");
      setError(null);
    } catch (cause) {
      setError(getErrorMessage(cause));
      throw cause;
    }
  }, []);

  useEffect(() => {
    let active = true;

    void isCustomerLoggedIn()
      .then((authenticated) => {
        if (!active) return;
        setStatus(authenticated ? "authenticated" : "unauthenticated");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setStatus("error");
        setError(getErrorMessage(cause));
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ status, error, refreshAuth, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
