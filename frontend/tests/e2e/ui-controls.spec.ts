import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { components } from "../../src/api/schema.gen";

type Bootstrap = components["schemas"]["Bootstrap"];

for (const width of [1440, 390]) {
  test(`Chakra controls support keyboard input and appearance on a ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    let roleCreations = 0;
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/roles"
      )
        roleCreations++;
    });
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
    await page.route("**/api/bootstrap", (route) =>
      route.fulfill({ json: { ...boot, roles: [], activeRoleId: "" } }),
    );
    await page.goto("/onboarding");
    await page
      .getByRole("button", { name: "Find my starting point", exact: true })
      .click();
    const presets = page.getByRole("radiogroup", {
      name: "Target role",
      exact: true,
    });
    await expect(presets.getByRole("radio").first()).toBeChecked();
    await presets.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(presets.getByRole("radio").nth(1)).toBeChecked();
    await expect(presets.getByRole("radio", { checked: true })).toHaveCount(1);
    await page.screenshot({
      path: `test-results/chakra-onboarding-${width}.png`,
      animations: "disabled",
    });
    await page.unroute("**/api/bootstrap");

    const appearances = [];
    for (const appearance of ["light", "dark"] as const) {
      await page.request.patch("/api/settings", { data: { appearance } });
      await page.goto("/roles/new");
      const dialog = page.getByRole("dialog", {
        name: "Create a target role",
        exact: true,
      });
      const roleName = dialog.getByRole("textbox", {
        name: "Role name",
        exact: true,
      });
      await expect(roleName).toBeFocused();
      await roleName.fill("Keyboard controls preview");
      await dialog
        .getByRole("textbox", { name: "Target level", exact: true })
        .fill("Senior");
      const count = dialog.getByRole("spinbutton", {
        name: "Idea count",
        exact: true,
      });
      await count.fill("4.5");
      await count.blur();
      await expect(count).toHaveValue("5");
      expect(roleCreations).toBe(0);
      await roleName.click();
      await count.fill("4");
      await expect(count).toHaveValue("4");
      await count.press("ArrowUp");
      await expect(count).toHaveValue("5");
      await count.press("ArrowDown");
      await expect(count).toHaveValue("4");
      await count.fill("20");
      await count.press("ArrowUp");
      await expect(count).toHaveValue("20");
      await expect(
        dialog.getByRole("button", {
          name: "Increase Idea count",
          exact: true,
        }),
      ).toBeDisabled();
      await count.fill("1");
      await count.press("ArrowDown");
      await expect(count).toHaveValue("1");
      await expect(
        dialog.getByRole("button", {
          name: "Decrease Idea count",
          exact: true,
        }),
      ).toBeDisabled();
      await dialog
        .getByRole("button", { name: "Increase Idea count", exact: true })
        .click();
      await expect(count).toHaveValue("2");
      const save = dialog.getByRole("button", {
        name: "Create role",
        exact: true,
      });
      await expect(save).toBeEnabled();
      const createLink = page.locator(".heading-actions a.button").first();
      const linkColors = await createLink.evaluate((element) => ({
        bg: getComputedStyle(element).backgroundColor,
        color: getComputedStyle(element).color,
      }));
      await expect(save).toHaveCSS("background-color", linkColors.bg);
      await expect(save).toHaveCSS("color", linkColors.color);
      appearances.push({
        input: await roleName.evaluate((element) => ({
          bg: getComputedStyle(element).backgroundColor,
          color: getComputedStyle(element).color,
        })),
        button: await save.evaluate((element) => ({
          bg: getComputedStyle(element).backgroundColor,
          color: getComputedStyle(element).color,
        })),
      });
      await page.screenshot({
        path: `test-results/chakra-controls-${appearance}-${width}.png`,
        animations: "disabled",
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(dialog).toBeHidden();
    }
    expect(appearances[0]!.input).not.toEqual(appearances[1]!.input);
    expect(appearances[0]!.button).not.toEqual(appearances[1]!.button);
    expect(errors).toEqual([]);
    expect(roleCreations).toBe(0);
  });
}
