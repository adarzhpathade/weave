import { expect, test } from "@playwright/test";
import { assertSafeE2eTarget } from "./helpers";

test("root redirects to login and renders Weave", async ({ page, baseURL }) => {
  assertSafeE2eTarget(baseURL ?? "http://localhost:3000");

  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("weave.", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Your semester,\s*in one place\./i }),
  ).toBeVisible();
  await expect(page.getByLabel("College email")).toBeVisible();
});
