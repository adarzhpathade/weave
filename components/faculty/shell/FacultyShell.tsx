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
import type { FacultyClassRef } from "@/components/faculty/types";
import { MenuPanel } from "@/components/nav/MenuPanel";
import { NavPill } from "@/components/nav/NavPill";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import { FACULTY_MENU, facultyClassesMeta, facultyPillLabel, facultySectionFromPath } from "./sections";

export type FacultyShellContextValue = {
  name: string;
  email: string;
  teaching: FacultyClassRef[];
};

const FacultyShellContext = createContext<FacultyShellContextValue | null>(null);

/** Authenticated teacher metadata (`name`, `email`, `teaching`) for client screens inside `FacultyShell`. */
export function useFacultyShell(): FacultyShellContextValue {
  const value = useContext(FacultyShellContext);
  if (!value) throw new Error("useFacultyShell() must be used inside <FacultyShell>.");
  return value;
}

export type FacultyShellProps = {
  faculty: FacultyShellContextValue;
  signOutAction: () => Promise<void>;
  children: ReactNode;
};

const MENU_ID = "faculty-menu";
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Root client frame for all `/faculty` screens: floating bottom pill + expandable menu panel at every width. */
export function FacultyShell({ faculty, signOutAction, children }: FacultyShellProps) {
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

  // Move focus into the menu panel when it opens and lock background scroll.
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

  // If a page-level leave guard prevents a menu form submission (e.g. Sign out with unsaved
  // marks), close the menu immediately so `inert` clears before the confirmation dialog opens.
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !menuOpen) return;
    function onSubmit(event: SubmitEvent) {
      if (event.defaultPrevented) {
        setMenuOpen(false);
      }
    }
    layer.addEventListener("submit", onSubmit);
    return () => layer.removeEventListener("submit", onSubmit);
  }, [menuOpen]);

  const context = useMemo<FacultyShellContextValue>(
    () => ({ name: faculty.name, email: faculty.email, teaching: faculty.teaching }),
    [faculty.name, faculty.email, faculty.teaching],
  );

  const menuMeta = useMemo<Readonly<Record<string, string>>>(
    () => ({
      classes: facultyClassesMeta(faculty.teaching.length),
      profile: "CSIT",
    }),
    [faculty.teaching.length],
  );

  const where = menuOpen ? "Menu" : facultyPillLabel(pathname);
  const dockWidth = menuOpen ? "max-w-pill md:max-w-sheet" : "max-w-pill";

  return (
    <FacultyShellContext.Provider value={context}>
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
          aria-label="Faculty"
          className={`fixed inset-x-3 bottom-dock z-50 mx-auto rounded-lg border border-line bg-surface text-ink shadow-float transition-all duration-base ease-out ${dockWidth}`}
        >
          <MenuPanel
            id={MENU_ID}
            open={menuOpen}
            here={facultySectionFromPath(pathname)}
            items={FACULTY_MENU}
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
    </FacultyShellContext.Provider>
  );
}
