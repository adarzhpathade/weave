"use client";

import { useEffect, useRef } from "react";

function normalizePath(pathname: string): string {
  return (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname) || "/";
}

/**
 * Intercepts plain left-clicks on internal `<a href>` links anywhere in the document
 * (including navigation links outside the page container) and optional sign-out form
 * submissions in the navigation menu while `active` is true.
 * Calls `event.preventDefault()` without stopping propagation so menus can still close.
 */
export function useLeaveGuard(
  active: boolean,
  onAttempt: (href: string) => void,
  onSignOut?: () => void,
): void {
  const onAttemptRef = useRef(onAttempt);
  const onSignOutRef = useRef(onSignOut);

  useEffect(() => {
    onAttemptRef.current = onAttempt;
  }, [onAttempt]);

  useEffect(() => {
    onSignOutRef.current = onSignOut;
  }, [onSignOut]);

  useEffect(() => {
    if (!active) return;

    function handleClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.hasAttribute("download")) return;

      const linkTarget = anchor.getAttribute("target");
      if (linkTarget && linkTarget.toLowerCase() !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;

      let url: URL;
      try {
        url = new URL(rawHref, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.protocol !== "http:" && url.protocol !== "https:") return;

      if (
        normalizePath(url.pathname) === normalizePath(window.location.pathname) &&
        url.search === window.location.search
      ) {
        return;
      }

      event.preventDefault();
      onAttemptRef.current(`${url.pathname}${url.search}${url.hash}`);
    }

    function handleSubmit(event: SubmitEvent) {
      if (event.defaultPrevented || !onSignOutRef.current) return;
      const form = event.target instanceof HTMLFormElement ? event.target : null;
      if (!form) return;
      if (!form.closest('#faculty-menu, [role="dialog"][aria-label="Menu"]')) return;

      event.preventDefault();
      onSignOutRef.current();
    }

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("submit", handleSubmit, true);
    };
  }, [active]);
}
