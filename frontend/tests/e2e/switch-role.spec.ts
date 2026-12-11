import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { components } from "../../src/api/schema.gen";

type Bootstrap = components["schemas"]["Bootstrap"];
type Role = components["schemas"]["Role"];

for (const width of [1440, 390]) {
  test(`confirm or cancel a role switch on a ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let boot: Bootstrap = await (
      await page.request.get("/api/bootstrap")
    ).json();
    if (!boot.roles.length) {
      boot = await (
        await page.request.post("/api/onboarding", {
          data: { presetId: "senior-ios-engineer", operationId: randomUUID() },
        })
      ).json();
    }
    const original = boot.roles.find((role) => role.id === boot.activeRoleId)!;
    const response = await page.request.post("/api/roles", {
      data: {
        name: `Product Designer ${width}`,
        targetLevel: "Senior",
        focusDescription: "Product decisions and practical examples.",
        ideaCount: 5,
        questionCountPerIdea: 3,
      },
    });
    expect(response.ok()).toBe(true);
    const next: Role = await response.json();
    boot = await (await page.request.get("/api/bootstrap")).json();
    await page.request.patch("/api/settings", {
      data: { appearance: width === 390 ? "dark" : "light" },
    });
    await page.goto("/home");
    let activations = 0;
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        /\/api\/roles\/[^/]+\/activate$/.test(request.url())
      )
        activations++;
    });
    const trigger = page.getByRole("button", {
      name: "Change role",
      exact: true,
    });
    const dialog = page.getByRole("dialog", {
      name: "Change role",
      exact: true,
    });
    await trigger.click();
    await expect(dialog.getByRole("radio")).toHaveCount(boot.roles.length);
    await expect(dialog.locator(`input[value="${original.id}"]`)).toBeChecked();
    await dialog.getByText(next.name, { exact: true }).click();
    expect(activations).toBe(0);
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(
      (await (await page.request.get("/api/bootstrap")).json()).activeRoleId,
    ).toBe(original.id);

    await trigger.click();
    await expect(dialog.locator(`input[value="${original.id}"]`)).toBeChecked();
    await dialog.getByRole("button", { name: "OK", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(activations).toBe(0);
    await trigger.click();
    await dialog.getByText(next.name, { exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await trigger.click();
    await expect(dialog.locator(`input[value="${original.id}"]`)).toBeChecked();
    await dialog.getByText(next.name, { exact: true }).click();
    await page.screenshot({
      path: `test-results/switch-role-${width}.png`,
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    const activationPath = "**/api/roles/*/activate";
    await page.route(activationPath, (route) =>
      route.fulfill({
        status: 500,
        json: {
          code: "INTERNAL_ERROR",
          message: "Could not switch roles. Try again.",
        },
      }),
    );
    await dialog.getByRole("button", { name: "OK", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Could not switch roles.",
    );
    await expect(dialog.locator(`input[value="${next.id}"]`)).toBeChecked();
    expect(
      (await (await page.request.get("/api/bootstrap")).json()).activeRoleId,
    ).toBe(original.id);
    await page.unroute(activationPath);

    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(activationPath, async (route) => {
      await pending;
      await route.continue();
    });
    await dialog.getByRole("button", { name: "OK", exact: true }).click();
    await expect(
      dialog.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    release();
    await expect(dialog).toBeHidden();
    await page.unroute(activationPath);
    await expect(page.locator(".role-banner h2")).toHaveText(next.name);
    await expect(
      page.getByRole("heading", { name: "A fresh page for your next role" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/home$/);
    await page.reload();
    await expect(page.locator(".role-banner h2")).toHaveText(next.name);
    await trigger.click();
    await expect(dialog.locator(`input[value="${next.id}"]`)).toBeChecked();
    await dialog.getByRole("button", { name: "Close role selection" }).click();
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });
}
