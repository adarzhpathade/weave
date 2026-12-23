import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeRfc3986, signS3Url } from "./signer";
import {
  buildAnnouncementFileKey,
  extractDownloadFileName,
  hasPdfExtension,
  isPdfMagicBytes,
  isValidAnnouncementFileKey,
  MAX_SAFE_FILE_NAME_LENGTH,
  sanitizePdfFileName,
} from "./validation";

const FAKE_CREDS = {
  endpoint: "https://storage.example.test",
  region: "ap-southeast-1",
  bucket: "materials",
  accessKeyId: "AKIAEXAMPLEKEYID",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
} as const;

const FIXED_DATE = new Date("2026-12-23T12:34:56Z");
const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "99999999-9999-4999-8999-999999999999";
const FILE_UUID = "22222222-2222-4222-8222-222222222222";

function expectedSigV4Signature(params: {
  secretAccessKey: string;
  dateStamp: string;
  amzDate: string;
  region: string;
  canonicalRequest: string;
}): string {
  const hmac = (key: Buffer | string, data: string) =>
    createHmac("sha256", key).update(data, "utf8").digest();
  const hash = createHash("sha256").update(params.canonicalRequest, "utf8").digest("hex");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    params.amzDate,
    `${params.dateStamp}/${params.region}/s3/aws4_request`,
    hash,
  ].join("\n");
  const kDate = hmac(`AWS4${params.secretAccessKey}`, params.dateStamp);
  const kRegion = hmac(kDate, params.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  return hmac(kSigning, stringToSign).toString("hex");
}

describe("lib/storage/signer", () => {
  it("percent-encodes strictly per RFC 3986 including ! ' ( ) *", () => {
    expect(encodeRfc3986("Unit 3 (Final) !'*~-_.pdf")).toBe(
      "Unit%203%20%28Final%29%20%21%27%2A~-_.pdf",
    );
  });

  it("produces an exact deterministic SigV4 path-style presigned URL for a fixed date", () => {
    const key = `announcements/${USER_ID}/${FILE_UUID}/Unit 3 (Final).pdf`;
    const url = signS3Url({
      ...FAKE_CREDS,
      method: "PUT",
      key,
      expiresInSeconds: 300,
      now: FIXED_DATE,
    });

    const canonicalUri = `/materials/announcements/${USER_ID}/${FILE_UUID}/Unit%203%20%28Final%29.pdf`;
    const canonicalQuery =
      "X-Amz-Algorithm=AWS4-HMAC-SHA256" +
      `&X-Amz-Credential=${encodeRfc3986(`${FAKE_CREDS.accessKeyId}/20261223/${FAKE_CREDS.region}/s3/aws4_request`)}` +
      "&X-Amz-Date=20261223T123456Z" +
      "&X-Amz-Expires=300" +
      "&X-Amz-SignedHeaders=host";

    const canonicalRequest = [
      "PUT",
      canonicalUri,
      canonicalQuery,
      "host:storage.example.test\n",
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");

    const sig = expectedSigV4Signature({
      secretAccessKey: FAKE_CREDS.secretAccessKey,
      dateStamp: "20261223",
      amzDate: "20261223T123456Z",
      region: FAKE_CREDS.region,
      canonicalRequest,
    });

    expect(url).toBe(
      `https://storage.example.test${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${sig}`,
    );

    // Deterministic across repeated calls
    expect(
      signS3Url({
        ...FAKE_CREDS,
        method: "PUT",
        key,
        expiresInSeconds: 300,
        now: FIXED_DATE,
      }),
    ).toBe(url);
  });

  it("includes sorted response-content-* query params in the signature for GET downloads", () => {
    const key = `announcements/${USER_ID}/${FILE_UUID}/notes.pdf`;
    const url = signS3Url({
      ...FAKE_CREDS,
      method: "GET",
      key,
      expiresInSeconds: 60,
      query: {
        "response-content-type": "application/pdf",
        "response-content-disposition": 'inline; filename="notes.pdf"',
      },
      now: FIXED_DATE,
    });

    const canonicalUri = `/materials/announcements/${USER_ID}/${FILE_UUID}/notes.pdf`;
    const canonicalQuery =
      "X-Amz-Algorithm=AWS4-HMAC-SHA256" +
      `&X-Amz-Credential=${encodeRfc3986(`${FAKE_CREDS.accessKeyId}/20261223/${FAKE_CREDS.region}/s3/aws4_request`)}` +
      "&X-Amz-Date=20261223T123456Z" +
      "&X-Amz-Expires=60" +
      "&X-Amz-SignedHeaders=host" +
      `&response-content-disposition=${encodeRfc3986('inline; filename="notes.pdf"')}` +
      `&response-content-type=${encodeRfc3986("application/pdf")}`;

    const canonicalRequest = [
      "GET",
      canonicalUri,
      canonicalQuery,
      "host:storage.example.test\n",
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");

    const sig = expectedSigV4Signature({
      secretAccessKey: FAKE_CREDS.secretAccessKey,
      dateStamp: "20261223",
      amzDate: "20261223T123456Z",
      region: FAKE_CREDS.region,
      canonicalRequest,
    });

    expect(url).toBe(
      `https://storage.example.test${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${sig}`,
    );
  });

  it("produces distinct signatures for PUT, GET, HEAD, and DELETE", () => {
    const key = `announcements/${USER_ID}/${FILE_UUID}/slides.pdf`;
    const methods = ["PUT", "GET", "HEAD", "DELETE"] as const;
    const signatures = new Set(
      methods.map((method) => {
        const signed = signS3Url({
          ...FAKE_CREDS,
          method,
          key,
          expiresInSeconds: 60,
          now: FIXED_DATE,
        });
        return new URL(signed).searchParams.get("X-Amz-Signature");
      }),
    );

    expect(signatures.size).toBe(4);
  });

  it("rejects out-of-range expiry and empty keys", () => {
    expect(() =>
      signS3Url({
        ...FAKE_CREDS,
        method: "GET",
        key: "a.pdf",
        expiresInSeconds: 0,
        now: FIXED_DATE,
      }),
    ).toThrow(RangeError);

    expect(() =>
      signS3Url({
        ...FAKE_CREDS,
        method: "GET",
        key: "a.pdf",
        expiresInSeconds: 7 * 24 * 60 * 60 + 1,
        now: FIXED_DATE,
      }),
    ).toThrow(RangeError);

    expect(() =>
      signS3Url({
        ...FAKE_CREDS,
        method: "GET",
        key: "///",
        expiresInSeconds: 60,
        now: FIXED_DATE,
      }),
    ).toThrow(RangeError);
  });
});

describe("lib/storage/validation", () => {
  it("sanitizes PDF filenames safely and caps length at 80", () => {
    expect(sanitizePdfFileName("Unit 3 Slides (Final) v2.1.PDF")).toBe(
      "Unit-3-Slides-Final-v2.1.pdf",
    );
    expect(sanitizePdfFileName("../../etc/secret..notes.pdf")).toBe("secret.notes.pdf");
    expect(sanitizePdfFileName("   .pdf")).toBe("document.pdf");

    const veryLong = `${"a".repeat(120)}.pdf`;
    const sanitized = sanitizePdfFileName(veryLong);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.length).toBeLessThanOrEqual(MAX_SAFE_FILE_NAME_LENGTH);
    expect(sanitized!.endsWith(".pdf")).toBe(true);
  });

  it("rejects non-PDF filenames", () => {
    expect(hasPdfExtension("notes.txt")).toBe(false);
    expect(sanitizePdfFileName("notes.txt")).toBeNull();
    expect(sanitizePdfFileName("slides.pdf.exe")).toBeNull();
    expect(sanitizePdfFileName("image.png")).toBeNull();
  });

  it("validates announcement file keys strictly per teacher", () => {
    const validKey = buildAnnouncementFileKey(USER_ID, FILE_UUID, "Unit-3.pdf");
    expect(isValidAnnouncementFileKey(validKey, USER_ID)).toBe(true);

    // Other teacher's prefix
    expect(isValidAnnouncementFileKey(validKey, OTHER_USER_ID)).toBe(false);
    expect(
      isValidAnnouncementFileKey(
        buildAnnouncementFileKey(OTHER_USER_ID, FILE_UUID, "Unit-3.pdf"),
        USER_ID,
      ),
    ).toBe(false);

    // Path traversal / `..`
    expect(
      isValidAnnouncementFileKey(`announcements/${USER_ID}/../${OTHER_USER_ID}/Unit-3.pdf`, USER_ID),
    ).toBe(false);
    expect(
      isValidAnnouncementFileKey(`announcements/${USER_ID}/${FILE_UUID}/Unit..3.pdf`, USER_ID),
    ).toBe(false);

    // Not .pdf
    expect(
      isValidAnnouncementFileKey(`announcements/${USER_ID}/${FILE_UUID}/Unit-3.txt`, USER_ID),
    ).toBe(false);
    expect(
      isValidAnnouncementFileKey(`announcements/${USER_ID}/${FILE_UUID}/Unit-3.PDF`, USER_ID),
    ).toBe(false);

    // Demo seed key or extra segments
    expect(
      isValidAnnouncementFileKey("materials/csit-502/unit-4-virtual-memory-sheet.pdf", USER_ID),
    ).toBe(false);
    expect(
      isValidAnnouncementFileKey(`announcements/${USER_ID}/${FILE_UUID}/a/Unit-3.pdf`, USER_ID),
    ).toBe(false);
  });

  it("checks %PDF- magic bytes", () => {
    expect(isPdfMagicBytes(new TextEncoder().encode("%PDF-1.7\n"))).toBe(true);
    expect(isPdfMagicBytes(new TextEncoder().encode("%PDF"))).toBe(false);
    expect(isPdfMagicBytes(new TextEncoder().encode("<html>not a pdf</html>"))).toBe(false);
    expect(isPdfMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe(false);
  });

  it("extracts safe download filenames from stored keys", () => {
    expect(
      extractDownloadFileName(`announcements/${USER_ID}/${FILE_UUID}/Unit-3-Notes.pdf`),
    ).toBe("Unit-3-Notes.pdf");
    expect(
      extractDownloadFileName("materials/csit-502/unit-4-virtual-memory-sheet.pdf"),
    ).toBe("unit-4-virtual-memory-sheet.pdf");
    expect(extractDownloadFileName("weird/key/not-a-pdf.bin")).toBe("document.pdf");
  });
});
