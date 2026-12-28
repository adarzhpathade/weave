import { expect, test } from "@playwright/test";
import { assertSafeE2eTarget, getDemoStudentEmail } from "./helpers";

test("student end-to-end journey: sign-in, menu, offline note sync, delete, sign-out", async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(90_000); // One long journey: sign-in to sign-out.
  assertSafeE2eTarget(baseURL ?? "http://localhost:3000");

  const consoleErrors: string[] = [];
  let allowOfflineConsoleErrors = false;

  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      if (allowOfflineConsoleErrors) return;
      consoleErrors.push(msg.text());
    }
  });

  // 1. Sign in as demo student
  await page.goto("/login");
  await page.getByLabel("College email").fill(getDemoStudentEmail());
  await page.getByRole("button", { name: /Continue/i }).click();

  await page.waitForURL(/\/(home|onboarding)/, { timeout: 15_000 });

  // 2. Complete onboarding if shown
  if (new URL(page.url()).pathname === "/onboarding") {
    await expect(page.getByRole("heading", { name: /Check your details\./i })).toBeVisible();
    await page.getByRole("button", { name: /Next/i }).click();

    const electivesHeading = page.getByRole("heading", { name: /Pick your electives\./i });
    if (await electivesHeading.isVisible().catch(() => false)) {
      const radioGroups = page.getByRole("radiogroup");
      const groupCount = await radioGroups.count();
      for (let i = 0; i < groupCount; i += 1) {
        const group = radioGroups.nth(i);
        const checkedCount = await group.locator('[role="radio"][aria-checked="true"]').count();
        if (checkedCount === 0) {
          await group.getByRole("radio").first().click();
        }
      }
      await page.getByRole("button", { name: /Next/i }).click();
    }

    await expect(page.getByRole("heading", { name: /Stay in the loop\./i })).toBeVisible();
    await page.getByRole("button", { name: /Finish/i }).click();
    await page.waitForURL(/\/home/, { timeout: 15_000 });
  }

  // 3. Visit every menu page cleanly
  await expect(page).toHaveURL(/\/home/);

  await page.getByRole("button", { name: /Open menu/i }).click();
  await page.getByRole("button", { name: /Study/i }).click();
  await page.getByRole("link", { name: /Subjects & progress/i }).click();
  await expect(page).toHaveURL(/\/subjects/);
  await expect(page.getByRole("heading", { name: "Subjects" })).toBeVisible();

  await page.getByRole("button", { name: /Open menu/i }).click();
  await page.getByRole("link", { name: /Assignments/i }).click();
  await expect(page).toHaveURL(/\/assignments/);
  await expect(page.getByRole("heading", { name: "Due soon" })).toBeVisible();

  await page.getByRole("button", { name: /Open menu/i }).click();
  await page.getByRole("link", { name: /Notes/i }).click();
  await expect(page).toHaveURL(/\/notes/);
  await expect(page.getByRole("heading", { name: "Your notes" })).toBeVisible();

  await page.getByRole("button", { name: /Open menu/i }).click();
  await page.getByRole("button", { name: /Profile/i }).click();
  await page.getByRole("link", { name: /My profile/i }).click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();

  // 4. Write a note online, edit it offline, reconnect, reload, then delete it
  await page.goto("/notes");
  await page.getByRole("link", { name: /New note/i }).first().click();
  await expect(page).toHaveURL(/\/notes\/new/);

  const uniqueTitle = `E2E Note ${Date.now()}`;
  const onlineBody = "Initial online line.";
  const offlineAddition = "\nEdited while offline.";

  await page.getByLabel("Note title").fill(uniqueTitle);
  await page.getByLabel("Note body (Markdown)").fill(onlineBody);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]+$/i);

  allowOfflineConsoleErrors = true;
  await context.setOffline(true);

  await page.getByLabel("Note body (Markdown)").fill(`${onlineBody}${offlineAddition}`);
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  await context.setOffline(false);
  allowOfflineConsoleErrors = false;

  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });

  await page.reload();
  await expect(page.getByLabel("Note title")).toHaveValue(uniqueTitle);
  await expect(page.getByText("Edited while offline.")).toBeVisible();

  // Delete the note
  await page.getByRole("button", { name: "Delete note" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^Delete/i }).click();
  await page.waitForURL(/\/notes$/, { timeout: 15_000 });

  // 5. Sign out clears the student page cache (keep /offline & static caches)
  await page.evaluate(async () => {
    const cache = await caches.open("weave-v5-shell");
    await cache.put("/home", new Response("cached-home"));
    await cache.put("/offline", new Response("cached-offline"));
  });

  await page.goto("/profile");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/login/, { timeout: 15_000 });

  // Give a page that was still loading at sign-out the time to arrive.
  await page.waitForTimeout(4_000);
  const cacheState = await page.evaluate(async () => {
    const cache = await caches.open("weave-v5-shell");
    const keys = await cache.keys();
    return keys.map((req) => new URL(req.url).pathname);
  });

  expect(cacheState.filter((path) => path !== "/offline")).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
