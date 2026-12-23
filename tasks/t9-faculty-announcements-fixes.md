# t9 fixes (1 defect)

1. `components/faculty/announcements/AnnouncementComposer.tsx` imports `@/components/faculty/ui/Textarea`, but the file is `components/faculty/ui/TextArea.tsx`
   (capital A). Windows hides this; the Linux build on Vercel fails. Change the import path to `@/components/faculty/ui/TextArea`.
   Then check every other import in `components/faculty/announcements/**` and `app/(faculty)/faculty/announcements/**` for exact file-name casing.

Change nothing else. Update REPORT.md, then print TASK COMPLETE.
