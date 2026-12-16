"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { BRAND } from "@/components/pwa/brand";

export type Theme = "light" | "dark";
export type ThemeOrigin = { x: number; y: number };

const STORAGE_KEY = "weave-theme";
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) listener();
}

function readTheme(): Theme {
  if (typeof document === "undefined") return "light";
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

function updateThemeColorMeta(theme: Theme) {
  const color = theme === "dark" ? BRAND.night : BRAND.app;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", color);
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    if (event.newValue === "light" || event.newValue === "dark") {
      document.documentElement.setAttribute("data-theme", event.newValue);
      updateThemeColorMeta(event.newValue);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    listener();
  };
  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Current resolved theme ("light" | "dark") and a toggle that reveals the new theme
 * as a circle from `origin` via the View Transitions API.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme, getServerSnapshot);

  // Sync <meta name="theme-color"> after hydration when a saved theme overrides OS preference.
  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") {
      updateThemeColorMeta(attr);
    }
  }, []);

  const toggle = useCallback((origin: ThemeOrigin) => {
    const root = document.documentElement;
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    root.style.setProperty("--tx", `${origin.x}px`);
    root.style.setProperty("--ty", `${origin.y}px`);

    const apply = () => {
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Storage can be blocked in private browsing; still apply for this session.
      }
      updateThemeColorMeta(next);
      emitChange();
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion && "startViewTransition" in document && typeof document.startViewTransition === "function") {
      document.startViewTransition(apply);
      return;
    }
    apply();
  }, []);

  return { theme, toggle };
}
