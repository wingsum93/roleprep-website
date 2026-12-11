import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { components } from "../../src/api/schema.gen";

type Bootstrap = components["schemas"]["Bootstrap"];

for (const width of [1440, 390]) {
  test(`create a role in a Chakra modal on a ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let before: Bootstrap = await (
      await page.request.get("/api/bootstrap")
    ).json();
    if (!before.roles.length) {
      before = await (
        await page.request.post("/api/onboarding", {
          data: { presetId: "senior-ios-engineer", operationId: randomUUID() },
        })
      ).json();
    }
    await page.request.patch("/api/settings", {
      data: { appearance: width === 390 ? "dark" : "light" },
    });
    await page.goto("/roles");
    const open = page.getByRole("link", { name: "Create role", exact: true });
    const dialog = page.getByRole("dialog", {
      name: "Create a target role",
      exact: true,
    });
    await open.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("data-scope", "dialog");
    await expect(dialog.getByLabel("Role name", { exact: true })).toBeFocused();
    await expect(
      dialog.getByRole("button", { name: "Create role", exact: true }),
    ).toBeDisabled();
    await dialog.getByLabel("Role name", { exact: true }).fill("Unsaved role");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/roles$/);
    await open.click();
    await expect(dialog.getByLabel("Role name", { exact: true })).toHaveValue(
      "",
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    const afterCancel: Bootstrap = await (
      await page.request.get("/api/bootstrap")
    ).json();
    expect(afterCancel.roles.length).toBe(before.roles.length);
    expect(afterCancel.activeRoleId).toBe(before.activeRoleId);

    await page.goto("/roles/new");
    await expect(dialog).toBeVisible();
    const roleName = `Staff Backend Engineer ${width}`;
    await dialog.getByLabel("Role name", { exact: true }).fill("   ");
    await dialog.getByLabel("Target level", { exact: true }).fill("Staff");
    await expect(
      dialog.getByRole("button", { name: "Create role", exact: true }),
    ).toBeDisabled();
    await dialog.getByLabel("Role name", { exact: true }).fill(roleName);
    await dialog
      .getByLabel(/Focus description/)
      .fill("Distributed systems and practical tradeoffs.");
    await dialog.getByLabel("Idea count", { exact: true }).fill("20");
    await expect(
      dialog.getByRole("button", { name: "Increase Idea count", exact: true }),
    ).toBeDisabled();
    await dialog.getByLabel("Idea count", { exact: true }).fill("6");
    await dialog.getByLabel("Questions per idea", { exact: true }).fill("1");
    await expect(
      dialog.getByRole("button", {
        name: "Decrease Questions per idea",
        exact: true,
      }),
    ).toBeDisabled();
    await dialog
      .getByRole("button", { name: "Increase Questions per idea", exact: true })
      .click();
    await page.screenshot({
      path: `test-results/create-role-${width}.png`,
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await page.route("**/api/roles", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fulfill({
        status: 500,
        json: {
          code: "INTERNAL_ERROR",
          message: "Could not create the role. Please retry.",
        },
      });
    });
    await dialog
      .getByRole("button", { name: "Create role", exact: true })
      .click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Could not create the role.",
    );
    await expect(dialog.getByLabel("Role name", { exact: true })).toHaveValue(
      roleName,
    );
    await page.unroute("**/api/roles");
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/roles", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await pending;
      await route.continue();
    });
    await dialog
      .getByRole("button", { name: "Create role", exact: true })
      .click();
    await expect(
      dialog.getByRole("button", { name: "Creating…", exact: true }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "Close dialog", exact: true }),
    ).toBeDisabled();
    await expect(
      dialog.getByLabel("Role name", { exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    release();
    await expect(dialog).toBeHidden();
    await page.unroute("**/api/roles");
    await expect(page).toHaveURL(/\/roles$/);
    await expect(
      page.getByRole("button", { name: new RegExp(roleName) }),
    ).toBeVisible();
    const after: Bootstrap = await (
      await page.request.get("/api/bootstrap")
    ).json();
    const saved = after.roles.find((role) => role.name === roleName)!;
    expect(after.roles.length).toBe(before.roles.length + 1);
    expect(after.activeRoleId).toBe(before.activeRoleId);
    expect(saved.targetLevel).toBe("Staff");
    expect(saved.focusDescription).toBe(
      "Distributed systems and practical tradeoffs.",
    );
    expect(saved.ideaCount).toBe(6);
    expect(saved.questionCountPerIdea).toBe(2);
    await open.click();
    await dialog
      .getByRole("button", { name: "Close dialog", exact: true })
      .click();
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });
}
