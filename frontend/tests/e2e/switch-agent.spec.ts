import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { components } from "../../src/api/schema.gen";

type Bootstrap = components["schemas"]["Bootstrap"];

for (const width of [1440, 390]) {
  test(`switch agents with confirmation on a ${width}px viewport`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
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
    const providerResponse = await page.request.post("/api/providers/verify", {
      data: { type: "chatGPT", domain: "api.openai.com", apiKey: "demo-key" },
    });
    expect(providerResponse.ok()).toBe(true);
    const provider: components["schemas"]["Provider"] =
      await providerResponse.json();
    for (const slot of ["agent1", "agent2", "agent3"]) {
      const response = await page.request.patch("/api/settings", {
        data: {
          selection: {
            slot,
            providerId: provider.id,
            modelId: provider.models[0]!.id,
          },
        },
      });
      expect(response.ok()).toBe(true);
    }
    await page.request.patch("/api/settings", {
      data: { activeAgent: "agent1", appearance: "light" },
    });
    await page.goto("/home");
    const trigger = page.getByRole("button", { name: /^Switch agent/ });
    await expect(trigger).toContainText("Agent 1");
    await expect(
      page.getByRole("button", { name: "Change role", exact: true }),
    ).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole("dialog", {
      name: "Switch agent",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio")).toHaveCount(3);
    await expect(dialog.getByRole("radio", { name: /^Agent 1/ })).toBeChecked();
    await dialog.getByText("Agent 2", { exact: true }).click();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toContainText("Agent 1");
    const settings = await (await page.request.get("/api/settings")).json();
    expect(settings.activeAgent).toBe("agent1");

    await trigger.click();
    await expect(dialog.getByRole("radio", { name: /^Agent 1/ })).toBeChecked();
    await dialog.getByText("Agent 2", { exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await trigger.click();
    await expect(dialog.getByRole("radio", { name: /^Agent 1/ })).toBeChecked();
    await dialog.getByText("Agent 2", { exact: true }).click();
    await page.screenshot({
      path: `test-results/switch-agent-${width}.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    // A failed save keeps the dialog and draft selection available for retry.
    await page.route("**/api/settings", async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();
      await route.fulfill({
        status: 400,
        json: {
          code: "PROVIDER_NOT_CONFIGURED",
          message: "Provider is no longer connected.",
        },
      });
    });
    await dialog.getByRole("button", { name: "OK", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Provider is no longer connected.",
    );
    await expect(dialog.getByRole("radio", { name: /^Agent 2/ })).toBeChecked();
    await page.unroute("**/api/settings");
    await dialog.getByRole("button", { name: "OK", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toContainText("Agent 2");
    await page.reload();
    await expect(trigger).toContainText("Agent 2");
    await expect(page.locator(".connection")).toHaveAttribute(
      "href",
      "/settings/models/agent2",
    );
    await expect(page.locator(".connection")).toContainText(
      "Agent 2 connected",
    );
    await trigger.click();
    await expect(dialog.getByRole("radio", { name: /^Agent 2/ })).toBeChecked();
    await dialog.getByRole("button", { name: "Close agent selection" }).click();
    await expect(dialog).toBeHidden();
    await page.goto("/settings");
    await expect(
      page.getByText(
        "Agent 2 powers all ideas, questions, and reference answers.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^Agent 2 / })).toContainText(
      "Used for all generation",
    );
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.goto("/home");
    await trigger.click();
    await expect(dialog.getByRole("radio", { name: /^Agent 2/ })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(dialog.getByRole("radio", { name: /^Agent 3/ })).toBeChecked();
    await page.screenshot({
      path: `test-results/switch-agent-dark-${width}.png`,
      animations: "disabled",
    });
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(trigger).toContainText("Agent 2");
    expect(errors).toEqual([]);
  });
}

test("show unconfigured agents and keep them unavailable", async ({ page }) => {
  const boot: Bootstrap = await (
    await page.request.get("/api/bootstrap")
  ).json();
  boot.settings.agents = boot.settings.agents.map((agent) => ({
    ...agent,
    providerId: "",
    modelId: "",
  }));
  boot.settings.activeAgent = "agent1";
  await page.route("**/api/bootstrap", (route) =>
    route.fulfill({ json: boot }),
  );
  await page.goto("/home");
  await page.getByRole("button", { name: /^Switch agent/ }).click();
  const dialog = page.getByRole("dialog", {
    name: "Switch agent",
    exact: true,
  });
  await expect(dialog.getByRole("radio")).toHaveCount(3);
  await expect(dialog.getByRole("radio", { name: /^Agent 1/ })).toBeChecked();
  for (const radio of await dialog.getByRole("radio").all())
    await expect(radio).toBeDisabled();
  await expect(
    dialog.getByRole("button", { name: "OK", exact: true }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole("link", { name: "Configure agents in Settings" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
});
