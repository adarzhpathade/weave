import type { MenuPanelItem } from "@/components/nav/sections";

export type AdminSectionId =
  | "overview"
  | "students"
  | "teachers"
  | "syllabus"
  | "classes"
  | "profile";

/** Admin navigation menu rows rendered by `MenuPanel` inside `AdminShell`. */
export const ADMIN_MENU: readonly MenuPanelItem<AdminSectionId>[] = [
  { id: "overview", word: "Overview", href: "/admin" },
  {
    id: "students",
    word: "Students",
    subs: [
      { kind: "link", label: "All students", href: "/admin/students" },
      { kind: "link", label: "Add student", href: "/admin/students?new=1" },
      { kind: "link", label: "Import CSV", href: "/admin/students?import=1" },
    ],
  },
  {
    id: "teachers",
    word: "Teachers",
    subs: [
      { kind: "link", label: "All teachers", href: "/admin/teachers" },
      { kind: "link", label: "Add teacher", href: "/admin/teachers?new=1" },
      { kind: "link", label: "Import CSV", href: "/admin/teachers?import=1" },
    ],
  },
  {
    id: "syllabus",
    word: "Syllabus",
    subs: [
      { kind: "link", label: "Subjects", href: "/admin/syllabus" },
      { kind: "link", label: "Import CSV", href: "/admin/syllabus?import=1" },
    ],
  },
  { id: "classes", word: "Classes", href: "/admin/classes" },
  {
    id: "profile",
    word: "Profile",
    meta: "CSIT",
    subs: [
      { kind: "link", label: "My profile", href: "/admin/profile" },
      { kind: "signout", label: "Sign out" },
    ],
  },
];

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

/** Active top-level admin menu section for the current pathname. */
export function adminSectionFromPath(pathname: string): AdminSectionId | null {
  const path = normalizePath(pathname);
  if (path === "/admin") return "overview";
  if (path === "/admin/students" || path.startsWith("/admin/students/")) return "students";
  if (path === "/admin/teachers" || path.startsWith("/admin/teachers/")) return "teachers";
  if (path === "/admin/syllabus" || path.startsWith("/admin/syllabus/")) return "syllabus";
  if (path === "/admin/classes" || path.startsWith("/admin/classes/")) return "classes";
  if (path === "/admin/profile" || path.startsWith("/admin/profile/")) return "profile";
  return null;
}

const PILL_LABELS: Record<AdminSectionId, string> = {
  overview: "Overview",
  students: "Students",
  teachers: "Teachers",
  syllabus: "Syllabus",
  classes: "Classes",
  profile: "Profile",
};

/** Pill label shown in the bottom bar for admin routes. */
export function adminPillLabel(pathname: string): string {
  const id = adminSectionFromPath(pathname);
  return id ? PILL_LABELS[id] : "Overview";
}
