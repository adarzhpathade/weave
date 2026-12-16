"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { useTheme } from "./useTheme";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

// Round icon button in the floating pill; measures its own centre so the new theme reveals from it.
export function ThemeToggle({ onNight = false }: { onNight?: boolean }) {
  const { theme, toggle } = useTheme();
  const tone = onNight ? "bg-night-line text-on-night" : "bg-app text-ink";
  const mounted = useSyncExternalStore(subscribeNoop, getClientMounted, getServerMounted);
  const isDark = theme === "dark";

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={mounted ? (isDark ? "Switch to light theme" : "Switch to dark theme") : "Toggle theme"}
      aria-pressed={mounted ? isDark : false}
      className={`inline-flex size-12 flex-none items-center justify-center rounded-pill transition duration-fast ease-out active:scale-94 ${tone}`}
    >
      <span aria-hidden="true" className="relative size-4.5">
        {mounted ? (
          <>
            <MoonIcon
              className={`absolute inset-0 size-4.5 transition duration-base ease-spring motion-reduce:transition-none ${
                isDark ? "scale-75 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
              }`}
            />
            <SunIcon
              className={`absolute inset-0 size-4.5 transition duration-base ease-spring motion-reduce:transition-none ${
                isDark ? "scale-100 rotate-0 opacity-100" : "scale-75 rotate-90 opacity-0"
              }`}
            />
          </>
        ) : null}
      </span>
    </button>
  );
}
