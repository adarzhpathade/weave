import "server-only";
import { env } from "@/lib/env";
import { signS3Url, type PresignMethod } from "./signer";

export type { PresignMethod };

export type PresignUrlInput = {
  method: PresignMethod;
  key: string;
  expiresInSeconds: number;
  query?: Record<string, string>;
};

/**
 * Generates a SigV4 presigned URL for an object in the configured Neon Object
 * Storage bucket (`STORAGE_BUCKET_MATERIALS`). Never logs URLs or credentials.
 */
export function presignUrl(input: PresignUrlInput): string {
  return signS3Url({
    method: input.method,
    endpoint: env.AWS_ENDPOINT_URL_S3,
    region: env.AWS_REGION,
    bucket: env.STORAGE_BUCKET_MATERIALS,
    key: input.key,
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    expiresInSeconds: input.expiresInSeconds,
    query: input.query,
  });
}
