"use client";

import { useEffect, useRef, useState, type JSX } from "react";
import { initInstallCapture } from "./useInstall";

/**
 * Registers the hand-written service worker (production only), captures
 * `beforeinstallprompt`, and shows a small refresh toast when an update is ready.
 * Never shows on the initial install.
 */
export function ServiceWorkerRegister(): JSX.Element | null {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const reloadedRef = useRef(false);
  const userRequestedUpdateRef = useRef(false);

  useEffect(() => {
    const cleanupInstall = initInstallCapture();

    if (process.env.NODE_ENV !== "production") {
      return cleanupInstall;
    }
    if (!("serviceWorker" in navigator)) {
      return cleanupInstall;
    }

    let cancelled = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!userRequestedUpdateRef.current) {
        setWaitingWorker(null);
        return;
      }
      if (reloadedRef.current) return;
      reloadedRef.current = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (cancelled) return;

        if (registration.waiting && hadController) {
          setWaitingWorker(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller &&
              !cancelled
            ) {
              setWaitingWorker(registration.waiting ?? installing);
            }
          });
        });
      })
      .catch((error: unknown) => {
        console.error("Service worker registration failed", error);
      });

    return () => {
      cancelled = true;
      cleanupInstall();
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  function applyUpdate() {
    if (!waitingWorker) return;
    userRequestedUpdateRef.current = true;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }

  if (!waitingWorker) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-savebar z-50 mx-auto flex max-w-pill items-center justify-between gap-3 rounded-pill border border-night-line bg-night py-1.5 pr-1.5 pl-4 text-on-night shadow-float"
    >
      <span className="text-hint font-semibold">New version ready</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex min-h-11 flex-none items-center rounded-pill bg-lime px-4 text-hint font-extrabold text-on-lime transition-transform duration-fast ease-out active:scale-95"
      >
        Refresh
      </button>
    </div>
  );
}
