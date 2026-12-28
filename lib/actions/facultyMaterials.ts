"use server";

import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, isNull, lte, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { processResource, STALE_PROCESSING_MS } from "@/lib/ai/rag/ingest";
import { canTeach, getSessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import { resourceDivisions, resources, units } from "@/lib/db/schema";
import { deleteStoredObject, verifyStoredPdf } from "@/lib/storage/objects";
import { presignUrl } from "@/lib/storage/presign";
import {
  buildMaterialFileKey,
  isValidMaterialFileKey,
  MAX_PDF_BYTES,
  sanitizePdfFileName,
  UPLOAD_URL_TTL_SECONDS,
} from "@/lib/storage/validation";
import type { ActionResult } from "./types";

const BAD_FILE_ERROR = {
  code: "BAD_FILE",
  message: "That file isn't a PDF we can use. Choose another one.",
} as const;

const FILE_CHECK_FAILED_ERROR = {
  code: "FILE_CHECK_FAILED",
  message: "Couldn't check the file right now. Please try again.",
} as const;

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

const NOT_YOUR_CLASS_ERROR = {
  code: "NOT_YOUR_CLASS",
  message: "You don't teach this class.",
} as const;

const uuidSchema = z.string().uuid("Invalid identifier.");

const titleSchema = z
  .string()
  .trim()
  .min(1, "Enter a title.")
  .max(120, "Title must be 120 characters or fewer.");

const divisionIdsSchema = z
  .array(uuidSchema)
  .min(1, "Choose at least one division.")
  .refine((ids) => new Set(ids).size === ids.length, "Duplicate divisions are not allowed.");

const createUploadUrlSchema = z.object({
  fileName: z.string(),
  size: z.number(),
});

const createMaterialSchema = z.object({
  title: titleSchema,
  subjectId: uuidSchema,
  unitId: uuidSchema.nullable(),
  divisionIds: divisionIdsSchema,
  fileKey: z.string().min(1, "Choose a PDF to upload."),
  fileName: z
    .string()
    .transform((value) => value.replace(/\0/g, "").trim())
    .refine((value) => value.length >= 1, "Choose a PDF to upload.")
    .refine((value) => value.length <= 255, "File name is too long."),
});

const updateMaterialSchema = z.object({
  id: uuidSchema,
  title: titleSchema,
  unitId: uuidSchema.nullable(),
  divisionIds: divisionIdsSchema,
});

const resourceIdInputSchema = z.object({
  id: uuidSchema,
});

function revalidateMaterialPaths(): void {
  revalidatePath("/faculty/materials");
  revalidatePath("/materials");
}

function scheduleProcessing(resourceId: string): void {
  try {
    after(async () => {
      try {
        await processResource(resourceId);
      } catch (error) {
        console.error("facultyMaterials processResource failed:", error);
      }
    });
  } catch (error) {
    console.error("facultyMaterials failed to schedule processing:", error);
  }
}

async function unitBelongsToSubject(unitId: string, subjectId: string): Promise<boolean> {
  const [unitRow] = await db
    .select({ id: units.id })
    .from(units)
    .where(and(eq(units.id, unitId), eq(units.subjectId, subjectId)))
    .limit(1);

  return Boolean(unitRow);
}

/**
 * Issues a 5-minute presigned PUT URL so the signed-in teacher can upload one
 * PDF directly to Neon Object Storage under `materials/<userId>/`.
 */
export async function createMaterialUploadUrl(input: {
  fileName: string;
  size: number;
}): Promise<ActionResult<{ url: string; fileKey: string }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = createUploadUrlSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Choose a PDF to upload." },
    };
  }

  const { fileName, size } = parsed.data;
  const safeFileName = sanitizePdfFileName(fileName);
  if (!safeFileName) {
    return {
      ok: false,
      error: { code: "NOT_A_PDF", message: "Only PDF files can be uploaded." },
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

  const fileKey = buildMaterialFileKey(faculty.userId, randomUUID(), safeFileName);

  try {
    const url = presignUrl({
      method: "PUT",
      key: fileKey,
      expiresInSeconds: UPLOAD_URL_TTL_SECONDS,
    });

    return { ok: true, data: { url, fileKey } };
  } catch {
    console.error("createMaterialUploadUrl failed to sign upload URL.");
    return {
      ok: false,
      error: {
        code: "UPLOAD_URL_FAILED",
        message: "Couldn't start the upload right now. Please try again.",
      },
    };
  }
}

export async function createMaterial(input: {
  title: string;
  subjectId: string;
  unitId: string | null;
  divisionIds: string[];
  fileKey: string;
  fileName: string;
}): Promise<ActionResult<{ id: string }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = createMaterialSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the material details.",
      },
    };
  }

  const { title, subjectId, unitId, divisionIds, fileKey, fileName } = parsed.data;

  for (const divisionId of divisionIds) {
    if (!canTeach(faculty, subjectId, divisionId)) {
      return { ok: false, error: NOT_YOUR_CLASS_ERROR };
    }
  }

  if (!isValidMaterialFileKey(fileKey, faculty.userId)) {
    return { ok: false, error: { ...BAD_FILE_ERROR } };
  }

  try {
    if (unitId !== null && !(await unitBelongsToSubject(unitId, subjectId))) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Selected unit does not belong to this subject.",
        },
      };
    }

    const verification = await verifyStoredPdf(fileKey, MAX_PDF_BYTES);
    if (!verification.ok) {
      if (verification.shouldDelete) {
        const deleted = await deleteStoredObject(fileKey);
        if (!deleted) {
          console.error("Failed to remove rejected material upload.");
        }
      }
      if (verification.reason === "error") {
        return { ok: false, error: { ...FILE_CHECK_FAILED_ERROR } };
      }
      return { ok: false, error: { ...BAD_FILE_ERROR } };
    }

    const id = randomUUID();
    const now = new Date();

    await db.batch([
      db.insert(resources).values({
        id,
        subjectId,
        unitId,
        uploadedBy: faculty.userId,
        title,
        fileKey,
        fileName,
        sizeBytes: verification.size,
        pageCount: null,
        status: "processing",
        errorCode: null,
        processingStartedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(resourceDivisions).values(
        divisionIds.map((divisionId) => ({
          resourceId: id,
          divisionId,
          createdAt: now,
          updatedAt: now,
        })),
      ),
    ]);

    revalidateMaterialPaths();
    scheduleProcessing(id);

    return { ok: true, data: { id } };
  } catch (error) {
    console.error("facultyMaterials.createMaterial failed:", error);
    return {
      ok: false,
      error: {
        code: "CREATE_FAILED",
        message: "Couldn't save this material right now. Please try again.",
      },
    };
  }
}

export async function updateMaterial(input: {
  id: string;
  title: string;
  unitId: string | null;
  divisionIds: string[];
}): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = updateMaterialSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the material details.",
      },
    };
  }

  const { id, title, unitId, divisionIds } = parsed.data;

  try {
    const [existing] = await db
      .select({
        id: resources.id,
        subjectId: resources.subjectId,
      })
      .from(resources)
      .where(and(eq(resources.id, id), eq(resources.uploadedBy, faculty.userId)))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Material not found." },
      };
    }

    for (const divisionId of divisionIds) {
      if (!canTeach(faculty, existing.subjectId, divisionId)) {
        return { ok: false, error: NOT_YOUR_CLASS_ERROR };
      }
    }

    if (unitId !== null && !(await unitBelongsToSubject(unitId, existing.subjectId))) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Selected unit does not belong to this subject.",
        },
      };
    }

    const now = new Date();

    await db.batch([
      db
        .update(resources)
        .set({
          title,
          unitId,
          updatedAt: now,
        })
        .where(and(eq(resources.id, id), eq(resources.uploadedBy, faculty.userId))),
      db.delete(resourceDivisions).where(eq(resourceDivisions.resourceId, id)),
      db.insert(resourceDivisions).values(
        divisionIds.map((divisionId) => ({
          resourceId: id,
          divisionId,
          createdAt: now,
          updatedAt: now,
        })),
      ),
    ]);

    revalidateMaterialPaths();
    return { ok: true, data: null };
  } catch (error) {
    console.error("facultyMaterials.updateMaterial failed:", error);
    return {
      ok: false,
      error: {
        code: "UPDATE_FAILED",
        message: "Couldn't update this material right now. Please try again.",
      },
    };
  }
}

export async function retryMaterial(input: { id: string }): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = resourceIdInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid material.",
      },
    };
  }

  const { id } = parsed.data;
  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_PROCESSING_MS);

  try {
    const [updated] = await db
      .update(resources)
      .set({
        status: "processing",
        errorCode: null,
        processingStartedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(resources.id, id),
          eq(resources.uploadedBy, faculty.userId),
          or(
            eq(resources.status, "failed"),
            and(
              eq(resources.status, "processing"),
              or(
                and(
                  isNotNull(resources.processingStartedAt),
                  lte(resources.processingStartedAt, staleBefore),
                ),
                and(isNull(resources.processingStartedAt), lte(resources.updatedAt, staleBefore)),
              ),
            ),
          ),
        ),
      )
      .returning({ id: resources.id });

    if (!updated) {
      const [existing] = await db
        .select({ status: resources.status })
        .from(resources)
        .where(and(eq(resources.id, id), eq(resources.uploadedBy, faculty.userId)))
        .limit(1);

      if (!existing) {
        return {
          ok: false,
          error: { code: "NOT_FOUND", message: "Material not found." },
        };
      }

      return {
        ok: false,
        error: {
          code: "CANNOT_RETRY",
          message:
            existing.status === "ready"
              ? "This material is already ready."
              : "This material is still being processed.",
        },
      };
    }

    revalidateMaterialPaths();
    scheduleProcessing(id);

    return { ok: true, data: null };
  } catch (error) {
    console.error("facultyMaterials.retryMaterial failed:", error);
    return {
      ok: false,
      error: {
        code: "RETRY_FAILED",
        message: "Couldn't retry this material right now. Please try again.",
      },
    };
  }
}

export async function deleteMaterial(input: { id: string }): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = resourceIdInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid material.",
      },
    };
  }

  const { id } = parsed.data;

  try {
    const [deleted] = await db
      .delete(resources)
      .where(and(eq(resources.id, id), eq(resources.uploadedBy, faculty.userId)))
      .returning({ id: resources.id, fileKey: resources.fileKey });

    if (!deleted) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Material not found." },
      };
    }

    revalidateMaterialPaths();

    if (deleted.fileKey && isValidMaterialFileKey(deleted.fileKey, faculty.userId)) {
      try {
        const removed = await deleteStoredObject(deleted.fileKey);
        if (!removed) {
          console.error("Failed to delete material file from storage.");
        }
      } catch (cleanupError) {
        console.error("Failed to clean up deleted material file:", cleanupError);
      }
    }

    return { ok: true, data: null };
  } catch (error) {
    console.error("facultyMaterials.deleteMaterial failed:", error);
    return {
      ok: false,
      error: {
        code: "DELETE_FAILED",
        message: "Couldn't delete this material right now. Please try again.",
      },
    };
  }
}
