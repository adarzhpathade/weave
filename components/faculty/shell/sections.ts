import type { MenuPanelItem } from "@/components/nav/sections";

export type FacultySectionId = "today" | "classes" | "assignments" | "announcements" | "profile";

/** Teacher navigation menu rows rendered by `MenuPanel` inside `FacultyShell`. */
export const FACULTY_MENU: readonly MenuPanelItem<FacultySectionId>[] = [
  { id: "today", word: "Today", href: "/faculty" },
  { id: "classes", word: "Classes", href: "/faculty/classes" },
  {
    id: "assignments",
    word: "Assignments",
    subs: [
      { kind: "link", label: "All assignments", href: "/faculty/assignments" },
      { kind: "link", label: "New assignment", href: "/faculty/assignments/new" },
    ],
  },
  {
    id: "announcements",
    word: "Announce",
    subs: [
      { kind: "link", label: "All announcements", href: "/faculty/announcements" },
      { kind: "link", label: "New announcement", href: "/faculty/announcements?new=1" },
    ],
  },
  {
    id: "profile",
    word: "Profile",
    meta: "CSIT",
    subs: [
      { kind: "link", label: "My profile", href: "/faculty/profile" },
      { kind: "signout", label: "Sign out" },
    ],
  },
];

export type FacultySidebarNavItem = {
  id: Exclude<FacultySectionId, "profile">;
  label: string;
  href: string;
};

/** Desktop right-sidebar navigation rows (single source of truth alongside `FACULTY_MENU`). */
export const FACULTY_SIDEBAR_NAV: readonly FacultySidebarNavItem[] = [
  { id: "today", label: "Today", href: "/faculty" },
  { id: "classes", label: "Classes", href: "/faculty/classes" },
  { id: "assignments", label: "Assignments", href: "/faculty/assignments" },
  { id: "announcements", label: "Announcements", href: "/faculty/announcements" },
];

export const FACULTY_PROFILE_HREF = "/faculty/profile";

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

/** Active top-level teacher menu section for the current pathname. */
export function facultySectionFromPath(pathname: string): FacultySectionId | null {
  const path = normalizePath(pathname);
  if (path === "/faculty") return "today";
  if (path === "/faculty/classes" || path.startsWith("/faculty/classes/")) return "classes";
  if (path === "/faculty/assignments" || path.startsWith("/faculty/assignments/")) return "assignments";
  if (path === "/faculty/announcements" || path.startsWith("/faculty/announcements/")) return "announcements";
  if (path === "/faculty/profile" || path.startsWith("/faculty/profile/")) return "profile";
  return null;
}

/** Pill label shown in the bottom bar: "Today", "Classes", "Assignments", "Marking", "Announce", "Profile". */
export function facultyPillLabel(pathname: string): string {
  const path = normalizePath(pathname);
  if (path === "/faculty") return "Today";
  if (path === "/faculty/classes" || path.startsWith("/faculty/classes/")) return "Classes";
  if (path === "/faculty/assignments" || path.startsWith("/faculty/assignments/")) {
    const rest = path.slice("/faculty/assignments".length).split("/").filter(Boolean);
    if (rest.length === 1 && rest[0] !== "new") return "Marking";
    return "Assignments";
  }
  if (path === "/faculty/announcements" || path.startsWith("/faculty/announcements/")) return "Announce";
  if (path === "/faculty/profile" || path.startsWith("/faculty/profile/")) return "Profile";
  return "Today";
}

/** Right-hand meta label for the Classes menu row ("1 class", "4 classes", "0 classes"). */
export function facultyClassesMeta(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  return safe === 1 ? "1 class" : `${safe} classes`;
}
