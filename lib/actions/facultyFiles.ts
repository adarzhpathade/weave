"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { presignUrl } from "@/lib/storage/presign";
import {
  buildAnnouncementFileKey,
  MAX_PDF_BYTES,
  sanitizePdfFileName,
  UPLOAD_URL_TTL_SECONDS,
} from "@/lib/storage/validation";
import type { ActionResult } from "./types";

const createUploadUrlSchema = z.object({
  fileName: z.string(),
  size: z.number(),
});

/**
 * Issues a 5-minute presigned PUT URL so the signed-in teacher can upload one
 * PDF directly to Neon Object Storage under their own `announcements/<userId>/` prefix.
 */
export async function createUploadUrl(input: {
  fileName: string;
  size: number;
}): Promise<ActionResult<{ url: string; fileKey: string }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    };
  }

  const parsed = createUploadUrlSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Choose a PDF to attach." },
    };
  }

  const { fileName, size } = parsed.data;
  const safeFileName = sanitizePdfFileName(fileName);
  if (!safeFileName) {
    return {
      ok: false,
      error: { code: "NOT_A_PDF", message: "Only PDF files can be attached." },
    };
  }

  if (!Number.isInteger(size) || size < 1) {
    return {
      ok: false,
      error: { code: "INVALID_SIZE", message: "That file is empty. Choose another PDF." },
    };
  }

  if (size > MAX_PDF_BYTES) {
    return {
      ok: false,
      error: { code: "FILE_TOO_LARGE", message: "PDF must be 20 MB or smaller." },
    };
  }

  const fileKey = buildAnnouncementFileKey(faculty.userId, randomUUID(), safeFileName);

  try {
    const url = presignUrl({
      method: "PUT",
      key: fileKey,
      expiresInSeconds: UPLOAD_URL_TTL_SECONDS,
    });

    return { ok: true, data: { url, fileKey } };
  } catch {
    console.error("createUploadUrl failed to sign upload URL.");
    return {
      ok: false,
      error: {
        code: "UPLOAD_URL_FAILED",
        message: "Couldn't start the upload right now. Please try again.",
      },
    };
  }
}
