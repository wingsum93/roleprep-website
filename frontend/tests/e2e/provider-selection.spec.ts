import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("select OpenCode models with OpenRouter also connected", async ({
  page,
}) => {
  const onboard = await page.request.post("/api/onboarding", {
    data: { presetId: "senior-ios-engineer", operationId: randomUUID() },
  });
  expect(onboard.ok()).toBe(true);
  await page.goto("/settings");
  await page.getByRole("link", { name: "Manage provider connections" }).click();

  for (const provider of ["OpenRouter", "OpenCode"]) {
    await page.getByRole("button", { name: new RegExp(provider) }).click();
    const clearKey = page.getByRole("button", { name: "Clear API Key" });
    if (await clearKey.isVisible()) {
      await clearKey.click();
      await expect(page.getByRole("status")).toContainText("API key cleared");
    }
    await page.getByLabel("API key", { exact: true }).fill("demo-key");
    await page.getByRole("button", { name: "Verify & Save Provider" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Provider verified and saved",
    );
  }

  await page.getByRole("link", { name: "Back to Settings" }).click();
  for (const slot of [1, 2, 3]) {
    await page
      .getByRole("link", { name: new RegExp(`^Agent ${slot} `) })
      .click();
    const routerModels = page.getByRole("group", {
      name: "OpenRouter models",
      exact: true,
    });
    const codeModels = page.getByRole("group", {
      name: "OpenCode models",
      exact: true,
    });
    await expect(routerModels).toBeVisible();
    await expect(codeModels).toBeVisible();
    await routerModels.locator("label").first().click();
    const codeModel = codeModels.getByRole("radio").first();
    await codeModels.locator("label").first().click();
    await expect(codeModel).toBeChecked();
    await expect(routerModels.getByRole("radio").first()).not.toBeChecked();
    if (slot === 1) {
      await codeModel.focus();
      await page.keyboard.press("ArrowDown");
      await expect(codeModels.getByRole("radio").nth(1)).toBeChecked();
      await expect(
        routerModels.getByRole("radio", { checked: true }),
      ).toHaveCount(0);
      await page.keyboard.press("ArrowUp");
      await expect(codeModel).toBeChecked();
      const search = page.getByLabel("Search model IDs", { exact: true });
      await search.fill("no-such-model-in-the-catalog");
      await expect(
        page.getByRole("heading", { name: "No matching models" }),
      ).toBeVisible();
      await search.fill("");
      await expect(codeModel).toBeChecked();
    }
    await page.getByRole("button", { name: "Save selection" }).click();
    await expect(
      page.getByRole("link", { name: new RegExp(`^Agent ${slot} `) }),
    ).toContainText("OpenCode");
    await page.reload();
    await page
      .getByRole("link", { name: new RegExp(`^Agent ${slot} `) })
      .click();
    await expect(codeModels.getByRole("radio").first()).toBeChecked();
    if (slot === 1) {
      await page.screenshot({
        path: "test-results/opencode-with-openrouter.png",
        fullPage: true,
      });
    }
    await page.getByRole("link", { name: "Back to Settings" }).click();
  }
});
