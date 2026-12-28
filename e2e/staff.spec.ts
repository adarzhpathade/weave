import { expect, test } from "@playwright/test";

const demoFacultyEmail = process.env.DEMO_FACULTY_EMAIL?.trim() ?? "";
const demoAdminEmail = process.env.DEMO_ADMIN_EMAIL?.trim() ?? "";

test.describe("staff flows (teacher + admin)", () => {
  test("teacher demo sign-in -> Today -> open a marking page", async ({ page }) => {
    test.skip(!demoFacultyEmail, "DEMO_FACULTY_EMAIL is not set.");

    await page.goto("/login");
    await page.getByLabel("College email").fill(demoFacultyEmail);
    await page.getByRole("button", { name: /continue/i }).click();
    await page.waitForURL("**/faculty");

    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20_000 });

    const heroMarkingLink = page.locator('section[aria-label="Assignment to mark"] a').first();
    if ((await heroMarkingLink.count()) > 0) {
      await heroMarkingLink.click();
      await page.waitForURL("**/faculty/assignments/*");
    } else {
      await page.goto("/faculty/assignments");
      const firstRowMarkLink = page.locator('a[href^="/faculty/assignments/"]:not([href$="/new"]):not([href$="/edit"])').first();
      if ((await firstRowMarkLink.count()) > 0) {
        await firstRowMarkLink.click();
        await page.waitForURL("**/faculty/assignments/*");
      }
    }

    await expect(page.getByRole("main")).toBeVisible();
  });

  test("admin demo sign-in -> every admin page -> CSV preview with one bad row", async ({
    page,
  }) => {
    test.skip(!demoAdminEmail, "DEMO_ADMIN_EMAIL is not set.");

    await page.goto("/login");
    await page.getByLabel("College email").fill(demoAdminEmail);
    await page.getByRole("button", { name: /continue/i }).click();
    await page.waitForURL("**/admin");

    const adminRoutes = [
      "/admin",
      "/admin/students",
      "/admin/teachers",
      "/admin/syllabus",
      "/admin/classes",
      "/admin/profile",
    ];

    for (const route of adminRoutes) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20_000 });
    }

    await page.goto("/admin/students?import=1");
    await expect(page.getByRole("dialog", { name: "Import students CSV" })).toBeVisible();

    const csvWithBadRow = [
      "enrollment_no,full_name,email,program,division,admission_year,phone",
      "BAD001,Test Student,not-an-email,CSIT,CSIT-2,2024,",
    ].join("\n");

    await page.getByLabel("Or paste CSV text").fill(csvWithBadRow);
    await page.getByRole("button", { name: "Check rows" }).click();

    await expect(page.getByRole("heading", { name: "Preview" })).toBeVisible();
    await expect(page.getByLabel("CSV problems")).toContainText("Row 2");
    await expect(page.getByRole("button", { name: /^Import 0 rows$/ })).toBeDisabled();
  });
});
