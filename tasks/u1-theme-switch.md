---
branch: feat/u1-theme-switch
base: origin/main
model: gemini-4-hydrogen-high
files_allowed: components/nav/NavPill.tsx, components/nav/ThemeToggle.tsx, components/nav/useTheme.ts, components/ui/icons.tsx, app/layout.tsx, app/globals.css
subagents: not-allowed
shell: no
---

# u1-theme-switch — Light / dark switch in the nav pill (replaces Search)

## Goal
In the floating nav pill, the round Search button (it does nothing today) becomes a **light / dark theme switch**.
Tapping it switches the whole app's theme with the **same circle reveal as the menu**: the new theme grows as a
circle from the centre of the button until it covers the screen. The choice is remembered on this device.

## References
- `components/nav/NavPill.tsx` — the button to replace (keep its size, colours, `active:scale-94` press).
- `app/globals.css` — `@utility reveal-panel` / `reveal-panel-open` (circle `clip-path`, `--d-menu`, `--e-in-out`):
  the switch uses the **same duration and easing**. Dark tokens are in `@media (prefers-color-scheme: dark)`.
- `components/nav/AppShell.tsx` `measureOrigin()` — how the menu measures the button centre (read only, do not edit).
- `components/ui/icons.tsx` — icon style (24 viewBox, `stroke="currentColor"`, strokeWidth 2.2, round caps).
- Next.js docs in `node_modules/next/dist/docs/` before touching `app/layout.tsx` (this Next.js differs from your training data).

## Steps
1. **Tokens (`app/globals.css`).** Theme is set by `data-theme="light" | "dark"` on `<html>`.
   - Dark values apply when `:root[data-theme="dark"]`, **or** when the OS prefers dark and there is no `data-theme="light"`
     (`@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ... } }`). Do not duplicate values by hand
     in two places if avoidable; if CSS forces a duplicate, keep both blocks identical and say so in a comment.
   - Set `color-scheme: light` / `dark` to match.
   - Add the theme-switch motion: `::view-transition-old(root)` and `::view-transition-new(root)` with
     `animation: none; mix-blend-mode: normal;` and a keyframe `theme-reveal` from `clip-path: circle(0px at var(--tx) var(--ty))`
     to `circle(150% at var(--tx) var(--ty))` (use the largest needed radius, `150%` like the menu is fine),
     duration `var(--d-menu)`, easing `var(--e-in-out)`, applied to `::view-transition-new(root)` only.
     `--tx` / `--ty` are set on `<html>` from JS. Under `prefers-reduced-motion: reduce` there is no animation.
2. **No flash on load (`app/layout.tsx`).** A tiny inline script in `<head>` reads `localStorage["weave-theme"]`
   (`"light"` / `"dark"`; anything else = follow the OS) and sets `data-theme` before paint. Add `suppressHydrationWarning`
   to `<html>`. Keep everything else in the layout unchanged. Wrap `localStorage` access in try/catch only to cope with
   blocked storage (then follow the OS) — that is the one allowed fallback.
3. **`components/nav/useTheme.ts`** (client hook): returns `{ theme: "light" | "dark", toggle(origin: { x: number; y: number }) }`.
   - Current theme = `data-theme` if set, else the OS preference (`matchMedia`). Keep it in sync if the OS changes and no choice is saved.
   - `toggle`: sets `--tx` / `--ty` (px) on `document.documentElement`, then if `document.startViewTransition` exists and
     reduced motion is **not** requested, calls it with a callback that flips `data-theme`, saves to localStorage and
     updates the `<meta name="theme-color">` tags' `content` to the new theme's app colour (`BRAND.app` light / `BRAND.night` dark
     from `components/pwa/brand.ts`). Otherwise flips instantly.
   - Type `startViewTransition` without `any` (it is in the TS DOM lib; if not, narrow with `"startViewTransition" in document`).
4. **`components/nav/ThemeToggle.tsx`** (client): the round button (same classes as today's Search button). Measures its
   own centre with `getBoundingClientRect()` on click and calls `toggle`.
   - Icon: **moon** when the theme is light (tap → dark), **sun** when dark. Add `MoonIcon` and `SunIcon` to
     `components/ui/icons.tsx` in the same style. The icon swaps with a short rotate + fade (`transform`/`opacity`,
     `duration-base ease-spring`), none under reduced motion.
   - `aria-label="Switch to dark theme"` / `"Switch to light theme"`, `aria-pressed` = dark. Focus ring visible.
   - Avoid a hydration mismatch: render the icon only after mount (keep the button's size stable before that).
5. **`components/nav/NavPill.tsx`**: replace the Search button with `<ThemeToggle />`; remove the `SearchIcon` import
   (keep `SearchIcon` in icons.tsx — other screens use it). Update the comment.
6. Write `REPORT.md` (files changed, decisions, anything unsure), print `TASK COMPLETE`.

## Rules
- No hex / arbitrary `[...]` values in components; new motion values only via tokens in `globals.css`.
- No `any`. No new dependencies. Only the files in `files_allowed`.
- The login screen is forced dark (`--c-night`) on purpose — it must look the same in both themes.

## Done when
- [ ] Tap in light → dark grows as a circle from the button in `--d-menu` with `--e-in-out`; tap again → light the same way.
- [ ] Reload keeps the choice; no flash of the wrong theme. With nothing saved, the app follows the OS.
- [ ] Reduced motion: instant switch. Browsers without View Transitions: instant switch, no error.
- [ ] Every screen (Home, Subjects, Notes, Assignments, Profile, Graph, menu, bell panel) reads correctly in both themes.
- [ ] 390 px and 1280 px; keyboard: Tab to the button, Enter/Space toggles, focus visible.
