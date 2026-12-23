import { createHash, createHmac } from "node:crypto";

export type PresignMethod = "PUT" | "GET" | "DELETE" | "HEAD";

export type SignS3UrlInput = {
  method: PresignMethod;
  endpoint: string;
  region: string;
  bucket: string;
  key: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresInSeconds: number;
  query?: Record<string, string>;
  now?: Date;
};

const MAX_EXPIRES_SECONDS = 7 * 24 * 60 * 60; // AWS SigV4 limit: 7 days

/** Percent-encodes a string strictly according to RFC 3986. */
export function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad4(value: number): string {
  return String(value).padStart(4, "0");
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const year = pad4(date.getUTCFullYear());
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  const dateStamp = `${year}${month}${day}`;
  return {
    dateStamp,
    amzDate: `${dateStamp}T${hours}${minutes}${seconds}Z`,
  };
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return createHash("sha256").update(data, "utf8").digest("hex");
}

function compareEncodedPairs(a: readonly [string, string], b: readonly [string, string]): number {
  if (a[0] < b[0]) return -1;
  if (a[0] > b[0]) return 1;
  if (a[1] < b[1]) return -1;
  if (a[1] > b[1]) return 1;
  return 0;
}

/**
 * Pure AWS Signature Version 4 query-string presigner for path-style S3 URLs
 * (`${endpoint}/${bucket}/${key}`) using `X-Amz-SignedHeaders=host` and
 * `UNSIGNED-PAYLOAD`. Never logs URLs or credentials.
 */
export function signS3Url(input: SignS3UrlInput): string {
  const {
    method,
    endpoint,
    region,
    bucket,
    key,
    accessKeyId,
    secretAccessKey,
    expiresInSeconds,
    query,
  } = input;

  if (
    !Number.isInteger(expiresInSeconds) ||
    expiresInSeconds < 1 ||
    expiresInSeconds > MAX_EXPIRES_SECONDS
  ) {
    throw new RangeError(`expiresInSeconds must be an integer between 1 and ${MAX_EXPIRES_SECONDS}.`);
  }

  const trimmedBucket = bucket.trim();
  if (!trimmedBucket) {
    throw new RangeError("S3 bucket must not be empty.");
  }

  const trimmedKey = key.replace(/^\/+/, "");
  if (!trimmedKey) {
    throw new RangeError("S3 object key must not be empty.");
  }

  if (!region.trim() || !accessKeyId || !secretAccessKey) {
    throw new RangeError("S3 region and credentials are required.");
  }

  const endpointUrl = new URL(endpoint);
  const host = endpointUrl.host.toLowerCase();

  const baseSegments = endpointUrl.pathname
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeRfc3986(decodeURIComponent(segment)));

  const keySegments = trimmedKey.split("/").map(encodeRfc3986);
  const canonicalUri = `/${[...baseSegments, encodeRfc3986(trimmedBucket), ...keySegments].join("/")}`;

  const now = input.now ?? new Date();
  if (Number.isNaN(now.getTime())) {
    throw new RangeError("Invalid Date provided for signing.");
  }

  const { amzDate, dateStamp } = formatAmzDate(now);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const credential = `${accessKeyId}/${credentialScope}`;

  const queryParams: Record<string, string> = {};
  if (query) {
    for (const [paramKey, paramValue] of Object.entries(query)) {
      if (paramKey.toLowerCase().startsWith("x-amz-")) {
        continue;
      }
      queryParams[paramKey] = paramValue;
    }
  }

  queryParams["X-Amz-Algorithm"] = "AWS4-HMAC-SHA256";
  queryParams["X-Amz-Credential"] = credential;
  queryParams["X-Amz-Date"] = amzDate;
  queryParams["X-Amz-Expires"] = String(expiresInSeconds);
  queryParams["X-Amz-SignedHeaders"] = "host";

  const canonicalQueryString = Object.entries(queryParams)
    .map(([k, v]): [string, string] => [encodeRfc3986(k), encodeRfc3986(v)])
    .sort(compareEncodedPairs)
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  const canonicalHeaders = `host:${host}\n`;
  const signedHeaders = "host";

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");

  return `${endpointUrl.origin}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}
