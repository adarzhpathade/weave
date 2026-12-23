---
branch: feat/t28-fullwidth-form-profile
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/assignments/AssignmentForm*.tsx, components/faculty/assignments/AssignmentPreview.tsx, components/faculty/profile/**
subagents: not-allowed
shell: no
---

# t28 — New / Edit assignment and Profile: full width

**New / Edit assignment** (`AssignmentFormScreen`)
- No side column. From `xl` the form uses the full width in two columns: left = Class, Title, Instructions; right = Unit, Due, Marks. One column below. Same fields, validation, defaults, unsaved-changes guard and shortcuts as now; do not touch the submit logic.
- PageHead actions: Cancel (quiet), "Preview" (outline, `data-panel-trigger`), and the lime submit button ("Post assignment" / "Save changes", `form={formId}`) from `xl`, so the main action is always in view at 1440x900. Below `xl` keep the submit row at the end of the form.
- "Preview" opens the existing student preview (`AssignmentPreview`) in `SidePanel`, title "Students will see". It stays open while the teacher types (fields are outside the panel): so clicks on the form must NOT close it. Wrap the form in an element with `data-panel-trigger` for that. It updates live. Footer: the same lime submit button. The preview's own heading goes if it repeats the panel title.
- Edit: "Delete assignment" with its reason text sits at the end of the form in its own hairline section at every width, once, with the existing confirm dialog and disabled rule.

**Profile**
- No side column. Under PageHead: account facts (Email, Department, Classes count) as a hairline strip across the width, then the class list (rows stay links to the class page, no panel here), then "Sign out" as a quiet outline button at the end, not full width from `md`.

Skeletons match both pages.

## Shared rules (same in every row-panel task)
**User decision, approved after seeing the Assignments list:** no fixed right column anywhere. Pages use the full width. Clicking a row slides out `SidePanel` from the right with that row's info and actions. The floating pill menu stays as it is.
- Copy the pattern of `components/faculty/assignments/{AssignmentsListScreen,AssignmentPanel}.tsx` and `components/faculty/ui/SidePanel.tsx`: read all three completely first. The opening element is a real `<button data-panel-trigger aria-expanded aria-controls>`; the open row stays `bg-surface`; clicking the open row again closes it; another row swaps the content (`contentKey`); keep the last item in state so the panel keeps its content while it slides out; pass `returnFocusId`. Render the panel outside `<FacultyPage>`.
- Panel look = `AssignmentPanel`: groups separated by `border-t border-line pt-4`, one big number at most, `Fact`-style label/value lines, main action in the pinned `footer`.
- Remove `side`, `sideLabel`, `sideFooter`, `sideBelow` from your pages and their skeletons. Nothing that was in the old column may disappear without a place: this task says where each part goes.
- Desktop first: judge at 1440x900, then 1280, 1024; at 390 one column, nothing wider than the screen. Do not leave a big empty right half: spread content over the width as described.
- Read `AGENTS.md` §5, §8, §10. Tokens and existing utilities only: no hex, no arbitrary `[...]` values, no new CSS (`app/globals.css` is not yours; ask under Requests). No `any`, no new dependency. Reuse existing components. ESLint fails on setState directly in an effect body, on reading/writing refs during render, and on reassigning an outer variable inside `.map`. Import casing exact (`TextArea`, not `Textarea`). Light and dark both.
- Touch only `files_allowed`. Delete a file you make unused by emptying it to `export {};` and listing it under Requests. Needs outside your files go under Requests in REPORT.md, never worked around silently.
- Finish with REPORT.md (done, files, assumptions, requests), then print TASK COMPLETE.
