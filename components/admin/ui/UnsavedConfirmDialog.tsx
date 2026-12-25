"use client";

import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";

export type UnsavedConfirmDialogProps = {
  open: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
};

/** Confirmation dialog shown when closing a side panel with unsaved edits. */
export function UnsavedConfirmDialog({
  open,
  onDiscard,
  onKeepEditing,
}: UnsavedConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title="Discard unsaved changes?"
      body="Your changes in this panel haven't been saved yet."
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      tone="danger"
      onConfirm={onDiscard}
      onCancel={onKeepEditing}
    />
  );
}
