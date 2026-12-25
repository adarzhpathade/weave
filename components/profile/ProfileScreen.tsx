"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type JSX, type ReactNode } from "react";
import type { ElectiveGroup } from "@/components/onboarding/types";
import { InstallRow } from "@/components/pwa/InstallRow";
import { PushToggle } from "@/components/pwa/PushToggle";
import { useSignOutFlow } from "@/components/pwa/useSignOutFlow";
import { Button } from "@/components/ui/button";
import { ElectiveChangeSheet } from "./ElectiveChangeSheet";
import type { NotifyPrefs, ProfileActions, ProfileData } from "./types";

type NotifyKey = keyof NotifyPrefs;

const NOTIFY_ROWS: { key: NotifyKey; label: string }[] = [
  { key: "deadline", label: "Deadline reminders" },
  { key: "newAssignment", label: "New assignments" },
  { key: "status", label: "Status marked" },
  { key: "announcement", label: "Announcements" },
];

/**
 * Profile — mono label, screen title (first name in ink, rest in grey),
 * Account hairline rows, Electives section, Notifications + Install rows, and Sign out.
 */
export function ProfileScreen({ data, actions }: { data: ProfileData; actions: ProfileActions }): JSX.Element {
  const [first, ...rest] = data.fullName.trim().split(/\s+/);
  const restName = rest.join(" ");

  return (
    <main className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen">
      <span className="font-mono text-label tracking-label text-muted uppercase">
        {`${data.enrollmentNo} · ${data.divisionCode} · Sem ${data.semester}`}
      </span>
      <h1 className="font-display text-scr-title font-black tracking-display break-words">
        {first}
        {restName ? (
          <>
            {" "}
            <span className="text-muted">{restName}</span>
          </>
        ) : null}
      </h1>

      <section aria-labelledby="profile-account" className="mt-3 grid gap-2.5">
        <h2 id="profile-account" className="text-row font-bold">
          Account
        </h2>
        <dl className="grid border-t border-line">
          <Row label="Email">
            <span className="break-all">{data.email}</span>
          </Row>
          <Row label="Enrollment no.">
            <span className="font-mono tabular-nums">{data.enrollmentNo}</span>
          </Row>
          <Row label="Program">{data.programCode}</Row>
          <Row label="Division">{data.divisionCode}</Row>
          <Row label="Semester">
            <span className="tabular-nums">{data.semester}</span>
          </Row>
          {data.phone !== null ? (
            <Row label="Phone">
              <span className="tabular-nums">{data.phone}</span>
            </Row>
          ) : null}
        </dl>
      </section>

      <ElectivesSection
        initial={data.electives}
        saveElectives={actions.saveElectives}
      />

      <NotifySection initial={data.notify} updateNotify={actions.updateNotify} />

      <ProfileSignOut studentId={data.studentId} signOut={actions.signOut} />
    </main>
  );
}

function ProfileSignOut({
  studentId,
  signOut,
}: {
  studentId: string;
  signOut: ProfileActions["signOut"];
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { unsyncedCount, pending, requestSignOut, confirmSignOut, cancelSignOut } =
    useSignOutFlow(signOut, studentId);

  if (unsyncedCount !== null && unsyncedCount > 0) {
    return (
      <div
        role="alertdialog"
        aria-label="Unsaved notes"
        className="mt-4 grid gap-3 rounded-md border border-missing bg-surface p-4"
      >
        <p className="text-small font-bold text-ink">
          {`${unsyncedCount} ${unsyncedCount === 1 ? "note is" : "notes are"} not saved online yet. Sign out anyway?`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => {
              cancelSignOut();
              requestAnimationFrame(() => triggerRef.current?.focus());
            }}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            variant="ink"
            disabled={pending}
            aria-busy={pending}
            onClick={confirmSignOut}
            className="flex-1 bg-missing text-on-status"
          >
            {pending ? "Signing out…" : "Sign out anyway"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="wide"
        disabled={pending}
        aria-busy={pending}
        onClick={() => void requestSignOut()}
      >
        {pending ? "Signing out…" : "Sign out"}
      </Button>
    </div>
  );
}

function ElectivesSection({
  initial,
  saveElectives,
}: {
  initial: ElectiveGroup[];
  saveElectives: ProfileActions["saveElectives"];
}) {
  const router = useRouter();
  const [groups, setGroups] = useState<ElectiveGroup[]>(initial);
  const [editingGroup, setEditingGroup] = useState<ElectiveGroup | null>(null);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);

  return (
    <section aria-labelledby="profile-electives" className="mt-3 grid gap-2.5">
      <h2 id="profile-electives" className="text-row font-bold">
        Electives
      </h2>
      {groups.length === 0 ? (
        <p className="border-t border-line pt-2.5 text-small text-muted">
          No electives in your current semesters.
        </p>
      ) : (
        <div className="grid border-t border-line">
          {groups.map((group) => {
            const picked = group.options.find((opt) => opt.subjectId === group.selectedSubjectId);
            const kindText = group.kind === "dept_elective" ? "Dept. elective" : "Open elective";

            return (
              <div
                key={group.electiveGroup}
                className="flex items-center justify-between gap-3 border-b border-line py-2.5"
              >
                <div className="grid min-w-0 gap-0.5">
                  <span className="font-mono text-mono tracking-label text-muted uppercase">
                    {`Sem ${group.semester} · ${kindText}`}
                  </span>
                  <span className="text-small font-bold text-ink break-words">
                    {picked ? `${picked.code} · ${picked.name}` : "Not chosen"}
                  </span>
                </div>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    setReturnFocus(event.currentTarget);
                    setEditingGroup(group);
                  }}
                  className="inline-flex min-h-11 flex-none items-center rounded-pill border border-line px-3.5 text-hint font-bold text-ink transition-colors duration-fast hover:border-ink lg:min-h-0 lg:h-8.5"
                >
                  Change
                </button>
              </div>
            );
          })}
        </div>
      )}

      {editingGroup ? (
        <ElectiveChangeSheet
          key={editingGroup.electiveGroup}
          group={editingGroup}
          returnFocus={returnFocus}
          saveElectives={saveElectives}
          onSaved={(subjectId) => {
            setGroups((prev) =>
              prev.map((g) =>
                g.electiveGroup === editingGroup.electiveGroup
                  ? { ...g, selectedSubjectId: subjectId }
                  : g,
              ),
            );
            router.refresh();
          }}
          onClosed={() => setEditingGroup(null)}
        />
      ) : null}
    </section>
  );
}

// Notification switches, saved optimistically. On failure the switch flips back and the server's message shows inline.
function NotifySection({
  initial,
  updateNotify,
}: {
  initial: NotifyPrefs;
  updateNotify: ProfileActions["updateNotify"];
}) {
  const [prefs, setPrefs] = useState<NotifyPrefs>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(key: NotifyKey) {
    if (saving) return;
    const previous = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setError(null);
    setSaving(true);
    try {
      const result = await updateNotify(next);
      if (!result.ok) {
        setPrefs(previous);
        setError(result.error.message);
      }
    } catch {
      setPrefs(previous);
      setError("Couldn't save your notification settings. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="profile-notify" aria-busy={saving} className="mt-3 grid gap-2.5">
      <h2 id="profile-notify" className="text-row font-bold">
        Notifications
      </h2>
      <div className="grid border-t border-line">
        <PushToggle />
        <InstallRow />
        {NOTIFY_ROWS.map(({ key, label }) => (
          <div
            key={key}
            className="flex items-center justify-between gap-4 border-b border-line py-1.5 text-small font-semibold lg:py-2.5"
          >
            <span id={`notify-${key}`}>{label}</span>
            <button
              type="button"
              role="switch"
              aria-checked={prefs[key]}
              aria-labelledby={`notify-${key}`}
              disabled={saving}
              onClick={() => toggle(key)}
              className="group inline-flex min-h-11 min-w-13 flex-none items-center justify-end disabled:cursor-progress lg:min-h-0"
            >
              <span
                aria-hidden="true"
                className="relative block h-8 w-13 rounded-pill bg-line transition-colors duration-base ease-out after:absolute after:top-0.75 after:left-0.75 after:size-6.5 after:rounded-full after:bg-surface after:shadow-knob after:transition-transform after:duration-base after:ease-spring group-aria-checked:bg-lime group-aria-checked:after:translate-x-5"
              />
            </button>
          </div>
        ))}
      </div>
      {error !== null ? (
        <p
          role="alert"
          className="flex items-center gap-2 text-fine font-semibold before:size-2 before:flex-none before:rounded-full before:bg-missing"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}

// Kit .sheet .kv row: muted key left, bold value right, hairline below.
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2.5 border-b border-line py-2.25 text-small">
      <dt className="flex-none text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-bold break-words">{children}</dd>
    </div>
  );
}
