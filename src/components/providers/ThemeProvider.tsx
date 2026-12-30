"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { ThemePreference } from "@prisma/client";

interface ThemeContextValue {
  themePreference: ThemePreference;
  resolvedTheme: "light" | "dark";
  mounted: boolean;
  setThemePreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "expense-tracker-theme";

function subscribeSystemDark(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSystemDarkSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function emptySubscribe() {
  return () => {};
}

export function ThemeProvider({
  children,
  initialTheme = "SYSTEM",
}: {
  children: ReactNode;
  initialTheme?: ThemePreference;
}) {
  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>(() => {
      if (typeof window === "undefined") return initialTheme;
      const stored = window.localStorage.getItem(
        STORAGE_KEY
      ) as ThemePreference | null;
      if (
        initialTheme === "SYSTEM" &&
        stored &&
        ["LIGHT", "DARK", "SYSTEM"].includes(stored)
      ) {
        return stored;
      }
      return initialTheme;
    });

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    () => false
  );

  const resolvedTheme: "light" | "dark" =
    themePreference === "DARK" ||
    (themePreference === "SYSTEM" && systemPrefersDark)
      ? "dark"
      : "light";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, pref);
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{ themePreference, resolvedTheme, mounted, setThemePreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
