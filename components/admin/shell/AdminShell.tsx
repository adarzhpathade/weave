"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MenuPanel } from "@/components/nav/MenuPanel";
import { NavPill } from "@/components/nav/NavPill";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import { ADMIN_MENU, adminPillLabel, adminSectionFromPath } from "./sections";

export type AdminShellContextValue = {
  name: string;
  email: string;
};

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

/** Authenticated admin metadata (`name`, `email`) for client screens inside `AdminShell`. */
export function useAdminShell(): AdminShellContextValue {
  const value = useContext(AdminShellContext);
  if (!value) throw new Error("useAdminShell() must be used inside <AdminShell>.");
  return value;
}

export type AdminShellProps = {
  admin: AdminShellContextValue;
  signOutAction: () => Promise<void>;
  children: ReactNode;
};

const MENU_ID = "admin-menu";
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Root client frame for all `/admin` screens: floating bottom pill + expandable menu panel at every width. */
export function AdminShell({ admin, signOutAction, children }: AdminShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const layerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setMenuOpen(false);
    menuButtonRef.current?.focus({ preventScroll: true });
  }, []);

  function onMenuButton() {
    if (menuOpen) close();
    else setMenuOpen(true);
  }

  // Navigating via a menu link or browser back closes the menu immediately.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const target = menuRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? menuButtonRef.current;
    target?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [menuOpen]);

  useFocusTrap(layerRef, menuOpen, close);

  const context = useMemo<AdminShellContextValue>(
    () => ({ name: admin.name, email: admin.email }),
    [admin.name, admin.email],
  );

  const menuMeta = useMemo<Readonly<Record<string, string>>>(
    () => ({
      profile: "CSIT",
    }),
    [],
  );

  const where = menuOpen ? "Menu" : adminPillLabel(pathname);
  const dockWidth = menuOpen ? "max-w-pill md:max-w-sheet" : "max-w-pill";

  return (
    <AdminShellContext.Provider value={context}>
      <div inert={menuOpen} className="flex min-h-screen-safe flex-1 flex-col">
        {children}
      </div>

      <div ref={layerRef}>
        <div
          aria-hidden="true"
          onClick={menuOpen ? close : undefined}
          className={`fixed inset-0 z-40 bg-scrim transition-opacity duration-base ease-out ${
            menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        <nav
          aria-label="Admin"
          className={`fixed inset-x-3 bottom-dock z-50 mx-auto rounded-lg border border-line bg-surface text-ink shadow-float transition-all duration-base ease-out ${dockWidth}`}
        >
          <MenuPanel
            id={MENU_ID}
            open={menuOpen}
            here={adminSectionFromPath(pathname)}
            items={ADMIN_MENU}
            meta={menuMeta}
            panelRef={menuRef}
            onNavigate={() => setMenuOpen(false)}
            signOutAction={signOutAction}
          />
          <NavPill
            where={where}
            mode={menuOpen ? "menu" : "closed"}
            menuButtonRef={menuButtonRef}
            onMenuButton={onMenuButton}
            controls={MENU_ID}
          />
        </nav>
      </div>
    </AdminShellContext.Provider>
  );
}
