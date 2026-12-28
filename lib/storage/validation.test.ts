import { describe, expect, it } from "vitest";
import {
  buildAnnouncementFileKey,
  buildMaterialFileKey,
  isValidAnnouncementFileKey,
  isValidMaterialFileKey,
  MAX_SAFE_FILE_NAME_LENGTH,
} from "./validation";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "99999999-9999-4999-8999-999999999999";
const FILE_UUID = "55555555-5555-4555-8555-555555555555";

describe("lib/storage/validation key helpers", () => {
  it("builds and validates canonical announcement and material keys independently", () => {
    const annKey = buildAnnouncementFileKey(USER_ID, FILE_UUID, "Unit-3-Slides.pdf");
    const matKey = buildMaterialFileKey(USER_ID, FILE_UUID, "Unit-3-Slides.pdf");

    expect(annKey).toBe(`announcements/${USER_ID}/${FILE_UUID}/Unit-3-Slides.pdf`);
    expect(matKey).toBe(`materials/${USER_ID}/${FILE_UUID}/Unit-3-Slides.pdf`);

    expect(isValidAnnouncementFileKey(annKey, USER_ID)).toBe(true);
    expect(isValidMaterialFileKey(matKey, USER_ID)).toBe(true);

    // Cross-prefix keys must be rejected.
    expect(isValidAnnouncementFileKey(matKey, USER_ID)).toBe(false);
    expect(isValidMaterialFileKey(annKey, USER_ID)).toBe(false);
  });

  it("rejects foreign userIds, invalid UUIDs, traversal, extra segments, and unsafe filenames", () => {
    const overMaxName = `${"a".repeat(MAX_SAFE_FILE_NAME_LENGTH - 3)}.pdf`;

    const invalidMaterialKeys = [
      "",
      `materials/${OTHER_USER_ID}/${FILE_UUID}/slides.pdf`,
      `materials/${USER_ID}/not-a-uuid/slides.pdf`,
      `materials/${USER_ID}/../${FILE_UUID}/slides.pdf`,
      `materials/${USER_ID}/${FILE_UUID}/sub/slides.pdf`,
      `materials/${USER_ID}/${FILE_UUID}/slides.txt`,
      `materials/${USER_ID}/${FILE_UUID}/slides..pdf`,
      `materials/${USER_ID}/${FILE_UUID}/.pdf`,
      `materials/${USER_ID}/${FILE_UUID}/-slides.pdf`,
      `materials/${USER_ID}/${FILE_UUID}/${overMaxName}`,
    ];

    for (const key of invalidMaterialKeys) {
      expect(isValidMaterialFileKey(key, USER_ID)).toBe(false);
    }

    expect(isValidMaterialFileKey(`materials/${USER_ID}/${FILE_UUID}/slides.pdf`, "bad-user")).toBe(
      false,
    );
  });
});
