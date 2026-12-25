"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { cx } from "@/components/assignments/classes";
import { UnsavedConfirmDialog } from "@/components/admin/ui/UnsavedConfirmDialog";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { createStudent, setStudentStatus, updateStudent } from "@/lib/actions/adminStudents";
import { createStudentSchema } from "@/lib/admin/studentsSchema";
import type { AdminDivisionOption, AdminStudentRow } from "@/lib/db/queries/admin/students";

export type StudentPanelMode =
  | { kind: "closed" }
  | { kind: "new"; defaultDivisionId: string | null }
  | { kind: "edit"; student: AdminStudentRow };

export type StudentPanelProps = {
  id: string;
  mode: StudentPanelMode;
  divisions: readonly AdminDivisionOption[];
  returnFocusId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type FormErrors = {
  fullName?: string | null;
  enrollmentNo?: string | null;
  email?: string | null;
  divisionId?: string | null;
  phone?: string | null;
  submit?: string | null;
};

const SELECT_CLASS =
  "h-field w-full rounded-sm stroke-field border-line bg-app px-4 text-body text-ink transition-colors duration-fast outline-none focus:border-ink aria-invalid:border-missing disabled:opacity-60";

export function StudentPanel({
  id,
  mode,
  divisions,
  returnFocusId,
  onClose,
  onSaved,
}: StudentPanelProps) {
  const open = mode.kind !== "closed";
  const isEdit = mode.kind === "edit";
  const editingStudent = isEdit ? mode.student : null;

  const initialFullName = editingStudent?.fullName ?? "";
  const initialEnrollment = editingStudent?.enrollmentNo ?? "";
  const initialEmail = editingStudent?.email ?? "";
  const initialDivisionId =
    editingStudent?.divisionId ??
    (mode.kind === "new" ? mode.defaultDivisionId : null) ??
    divisions[0]?.id ??
    "";
  const initialPhone = editingStudent?.phone ?? "";

  const contentKey =
    mode.kind === "closed"
      ? "closed"
      : mode.kind === "new"
        ? `new:${mode.defaultDivisionId ?? ""}`
        : `edit:${mode.student.id}:${mode.student.status}:${mode.student.email}:${mode.student.fullName}:${mode.student.divisionId}:${mode.student.enrollmentNo}:${mode.student.phone ?? ""}`;

  const [fullName, setFullName] = useState(initialFullName);
  const [enrollmentNo, setEnrollmentNo] = useState(initialEnrollment);
  const [email, setEmail] = useState(initialEmail);
  const [divisionId, setDivisionId] = useState(initialDivisionId);
  const [phone, setPhone] = useState(initialPhone);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [prevContentKey, setPrevContentKey] = useState(contentKey);
  if (contentKey !== prevContentKey) {
    setPrevContentKey(contentKey);
    setFullName(initialFullName);
    setEnrollmentNo(initialEnrollment);
    setEmail(initialEmail);
    setDivisionId(initialDivisionId);
    setPhone(initialPhone);
    setErrors({});
    setConfirmDiscard(false);
    setConfirmStatusOpen(false);
    setStatusError(null);
  }

  const formId = useId();
  const baseId = useId();
  const nameIds = fieldIds(`${baseId}-name`);
  const enrollIds = fieldIds(`${baseId}-enroll`);
  const emailIds = fieldIds(`${baseId}-email`);
  const divisionIds = fieldIds(`${baseId}-division`);
  const phoneIds = fieldIds(`${baseId}-phone`);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    nameInputRef.current?.focus({ preventScroll: true });
  }, [open, contentKey]);

  const isDirty =
    open &&
    (fullName.trim() !== initialFullName ||
      enrollmentNo.trim().toUpperCase() !== initialEnrollment ||
      email.trim().toLowerCase() !== initialEmail ||
      divisionId !== initialDivisionId ||
      phone.trim() !== initialPhone);

  function requestClose() {
    if (saving || statusBusy) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || statusBusy) return;

    const candidate = {
      fullName,
      email: editingStudent?.signedIn ? editingStudent.email : email,
      enrollmentNo,
      divisionId,
      phone,
      status: editingStudent?.status ?? "active",
    };

    const parsed = createStudentSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "fullName" && !nextErrors.fullName) nextErrors.fullName = issue.message;
        else if (key === "enrollmentNo" && !nextErrors.enrollmentNo)
          nextErrors.enrollmentNo = issue.message;
        else if (key === "email" && !nextErrors.email) nextErrors.email = issue.message;
        else if (key === "divisionId" && !nextErrors.divisionId)
          nextErrors.divisionId = issue.message;
        else if (key === "phone" && !nextErrors.phone) nextErrors.phone = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const result = editingStudent
        ? await updateStudent({
            id: editingStudent.id,
            ...parsed.data,
          })
        : await createStudent(parsed.data);

      if (!result.ok) {
        const { code, message } = result.error;
        if (code === "EMAIL_TAKEN" || code === "EMAIL_LOCKED" || code === "ROLE_CONFLICT") {
          setErrors({ email: message });
        } else if (code === "ENROLLMENT_TAKEN") {
          setErrors({ enrollmentNo: message });
        } else if (code === "INVALID_DIVISION") {
          setErrors({ divisionId: message });
        } else {
          setErrors({ submit: message });
        }
        return;
      }

      onSaved(editingStudent ? "Student updated." : "Student added.");
    } catch {
      setErrors({ submit: "Couldn't save right now. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(nextStatus: "active" | "inactive") {
    if (!editingStudent || statusBusy || saving) return;

    setStatusBusy(true);
    setStatusError(null);
    try {
      const result = await setStudentStatus({ id: editingStudent.id, status: nextStatus });
      if (!result.ok) {
        if (nextStatus === "inactive") {
          setStatusError(result.error.message);
        } else {
          setErrors({ submit: result.error.message });
        }
        return;
      }
      setConfirmStatusOpen(false);
      onSaved(nextStatus === "inactive" ? "Student set inactive." : "Student set active.");
    } catch {
      const msg = "Couldn't update status right now. Check your connection and try again.";
      if (nextStatus === "inactive") setStatusError(msg);
      else setErrors({ submit: msg });
    } finally {
      setStatusBusy(false);
    }
  }

  const emailLocked = Boolean(editingStudent?.signedIn);

  return (
    <>
      <SidePanel
        id={id}
        open={open}
        onClose={requestClose}
        label={editingStudent ? "Edit student" : "Add student"}
        title={editingStudent ? editingStudent.fullName : "Add student"}
        eyebrow={
          editingStudent ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-mono tracking-status text-muted uppercase">
                {editingStudent.enrollmentNo}
              </span>
              <span
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-pill border border-line bg-app px-2.5 py-0.5 font-mono text-mono-xs font-medium tracking-status text-ink uppercase",
                  editingStudent.status === "active"
                    ? "before:size-1.5 before:rounded-full before:bg-lime"
                    : "before:size-1.5 before:rounded-full before:bg-missing",
                )}
              >
                {editingStudent.status === "active" ? "Active" : "Inactive"}
              </span>
            </div>
          ) : (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              New student
            </span>
          )
        }
        contentKey={contentKey}
        returnFocusId={returnFocusId}
        footer={
          open ? (
            <div className="grid w-full gap-2">
              {errors.submit ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
                >
                  {errors.submit}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {editingStudent ? (
                  editingStudent.status === "active" ? (
                    <button
                      type="button"
                      disabled={saving || statusBusy}
                      onClick={() => {
                        setStatusError(null);
                        setConfirmStatusOpen(true);
                      }}
                      className="inline-flex h-button items-center justify-center rounded-pill px-4 text-small font-bold text-missing transition-colors duration-fast hover:bg-app active:scale-95 disabled:opacity-50"
                    >
                      Set inactive
                    </button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={saving || statusBusy}
                      onClick={() => handleStatusChange("active")}
                    >
                      Set active
                    </Button>
                  )
                ) : (
                  <span />
                )}

                <Button type="submit" form={formId} variant="lime" disabled={saving || statusBusy}>
                  {saving ? (
                    <>
                      <SpinnerIcon className="size-4 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : editingStudent ? (
                    "Save changes"
                  ) : (
                    "Add student"
                  )}
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {open ? (
          <form id={formId} noValidate onSubmit={handleSubmit} className="grid gap-4">
            {editingStudent ? (
              <dl className="grid grid-cols-2 gap-3 rounded-sm border border-line bg-app px-3.5 py-2.5">
                <div>
                  <dt className="font-mono text-mono-xs tracking-label text-muted uppercase">
                    Signed in
                  </dt>
                  <dd className="mt-0.5 text-small font-bold text-ink">
                    {editingStudent.signedIn ? "Yes" : "No"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-mono-xs tracking-label text-muted uppercase">
                    Status
                  </dt>
                  <dd className="mt-0.5 text-small font-bold text-ink">
                    {editingStudent.status === "active" ? "Active" : "Inactive"}
                  </dd>
                </div>
              </dl>
            ) : null}

            <Field
              label="Full name"
              htmlFor={nameIds.inputId}
              error={errors.fullName}
              errorId={nameIds.errorId}
              required
            >
              <Input
                ref={nameInputRef}
                id={nameIds.inputId}
                name="fullName"
                type="text"
                value={fullName}
                readOnly={saving}
                placeholder="Aarav Sharma"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={nameIds.describedBy(false, Boolean(errors.fullName))}
                onChange={(event) => {
                  setFullName(event.target.value);
                  setErrors((prev) => ({ ...prev, fullName: null, submit: null }));
                }}
              />
            </Field>

            <Field
              label="Enrolment no."
              htmlFor={enrollIds.inputId}
              error={errors.enrollmentNo}
              errorId={enrollIds.errorId}
              required
            >
              <Input
                id={enrollIds.inputId}
                name="enrollmentNo"
                type="text"
                value={enrollmentNo}
                readOnly={saving}
                autoCapitalize="characters"
                placeholder="0827CI241031"
                aria-invalid={Boolean(errors.enrollmentNo)}
                aria-describedby={enrollIds.describedBy(false, Boolean(errors.enrollmentNo))}
                onChange={(event) => {
                  setEnrollmentNo(event.target.value);
                  setErrors((prev) => ({ ...prev, enrollmentNo: null, submit: null }));
                }}
              />
            </Field>

            <Field
              label="Email"
              htmlFor={emailIds.inputId}
              hint={emailLocked ? "Locked" : undefined}
              hintId={emailIds.hintId}
              error={errors.email}
              errorId={emailIds.errorId}
              required
            >
              <Input
                id={emailIds.inputId}
                name="email"
                type="email"
                value={email}
                readOnly={saving || emailLocked}
                disabled={emailLocked}
                autoCapitalize="none"
                placeholder="aarav.sharma@college.ac.in"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={emailIds.describedBy(emailLocked, Boolean(errors.email))}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrors((prev) => ({ ...prev, email: null, submit: null }));
                }}
              />
              {emailLocked ? (
                <p className="text-hint text-muted">
                  Email can&apos;t be changed after the student has signed in because their account
                  and notes are linked to it.
                </p>
              ) : null}
            </Field>

            <Field
              label="Class"
              htmlFor={divisionIds.inputId}
              error={errors.divisionId}
              errorId={divisionIds.errorId}
              required
            >
              <select
                id={divisionIds.inputId}
                name="divisionId"
                value={divisionId}
                disabled={saving}
                aria-invalid={Boolean(errors.divisionId)}
                aria-describedby={divisionIds.describedBy(false, Boolean(errors.divisionId))}
                onChange={(event) => {
                  setDivisionId(event.target.value);
                  setErrors((prev) => ({ ...prev, divisionId: null, submit: null }));
                }}
                className={SELECT_CLASS}
              >
                {divisions.length === 0 ? (
                  <option value="">No classes yet</option>
                ) : (
                  divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {`${div.name} (${div.admissionYear}) · Sem ${div.currentSemester}`}
                    </option>
                  ))
                )}
              </select>
            </Field>

            <Field
              label="Phone"
              htmlFor={phoneIds.inputId}
              hint="Optional"
              hintId={phoneIds.hintId}
              error={errors.phone}
              errorId={phoneIds.errorId}
            >
              <Input
                id={phoneIds.inputId}
                name="phone"
                type="tel"
                value={phone}
                readOnly={saving}
                placeholder="9876543210"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={phoneIds.describedBy(true, Boolean(errors.phone))}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setErrors((prev) => ({ ...prev, phone: null, submit: null }));
                }}
              />
            </Field>
          </form>
        ) : null}
      </SidePanel>

      <UnsavedConfirmDialog
        open={confirmDiscard}
        onDiscard={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onKeepEditing={() => setConfirmDiscard(false)}
      />

      <ConfirmDialog
        open={confirmStatusOpen}
        title="Set student inactive?"
        body="They won't be able to sign in. Their notes, electives, and marks stay."
        confirmLabel="Set inactive"
        tone="danger"
        busy={statusBusy}
        error={statusError}
        onConfirm={() => handleStatusChange("inactive")}
        onCancel={() => {
          if (statusBusy) return;
          setConfirmStatusOpen(false);
          setStatusError(null);
        }}
      />
    </>
  );
}
