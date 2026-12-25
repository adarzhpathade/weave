"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

type IosNavigator = Navigator & { standalone?: boolean };

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function initInstallCapture(): () => void {
  if (typeof window === "undefined" || initialized) {
    return () => {};
  }
  initialized = true;

  const onBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emit();
  };

  const onAppInstalled = () => {
    deferredPrompt = null;
    emit();
  };

  window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  window.addEventListener("appinstalled", onAppInstalled);

  return () => {
    initialized = false;
    window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.removeEventListener("appinstalled", onAppInstalled);
  };
}

function subscribePrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getPromptSnapshot(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

function getPromptServerSnapshot(): BeforeInstallPromptEvent | null {
  return null;
}

function subscribeStandalone(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", listener);
  window.addEventListener("appinstalled", listener);
  return () => {
    media.removeEventListener("change", listener);
    window.removeEventListener("appinstalled", listener);
  };
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    (navigator as IosNavigator).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function getServerFalse(): boolean {
  return false;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getIsIosSnapshot(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export function useInstall() {
  const promptEvent = useSyncExternalStore(
    subscribePrompt,
    getPromptSnapshot,
    getPromptServerSnapshot,
  );
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    getServerFalse,
  );
  const isIos = useSyncExternalStore(subscribeNoop, getIsIosSnapshot, getServerFalse);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    const current = deferredPrompt;
    await current.prompt();
    const { outcome } = await current.userChoice;
    if (outcome === "accepted") {
      deferredPrompt = null;
      emit();
      return true;
    }
    return false;
  }, []);

  return {
    isStandalone,
    canPrompt: !isStandalone && promptEvent !== null,
    isIos: !isStandalone && isIos,
    promptInstall,
  };
}
