import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import type { components } from "../../src/api/schema.gen";

for (const width of [1440, 390]) {
  for (const preset of ["roleprep", "forest"] as const) {
    test(`${preset} theme follows appearance on a ${width}px viewport`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: "light" });
      const boot: components["schemas"]["Bootstrap"] = {
        roles: [
          {
            id: "theme-role",
            name: "Theme preview",
            targetLevel: "Senior",
            focusDescription: "",
            ideaCount: 8,
            questionCountPerIdea: 4,
            isActive: true,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
          },
        ],
        activeRoleId: "theme-role",
        providers: [],
        settings: {
          activeAgent: "agent1",
          appearance: "light",
          agents: [],
          voice: { providerId: "", modelId: "" },
        },
        demo: true,
        version: "test",
      };
      await page.route("**/api/bootstrap", (route) =>
        route.fulfill({ json: boot }),
      );
      await page.route("**/api/settings", async (route) => {
        boot.settings.appearance = route.request().postDataJSON().appearance;
        await route.fulfill({ json: boot.settings });
      });
      await page.goto("/settings");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

      if (preset === "forest") {
        const css = await readFile(
          new URL("../../src/theme/presets/forest.css", import.meta.url),
          "utf8",
        );
        // RolePrep is already loaded; apply the alternate preset's overrides.
        await page.addStyleTag({ content: css.replace(/^@import .*;$/m, "") });
        // Reapply appearance to synchronize the browser toolbar after the override.
        await page.getByRole("button", { name: "Light", exact: true }).click();
      }

      // Include shared visual states that are not displayed on Settings itself.
      await page.evaluate(() => {
        const samples = document.createElement("div");
        samples.hidden = true;
        samples.innerHTML = `
          <div class="error"></div><div class="status green"></div>
          <div class="status red"></div><div class="onboard-story"></div>
          <div class="notebook-art"></div>`;
        document.body.append(samples);
      });
      const palette = () =>
        page.evaluate(() =>
          [
            "html",
            ".settings-card",
            ".brand-icon",
            ".demo-banner",
            ".error",
            ".status.green",
            ".status.red",
            ".onboard-story",
            ".notebook-art",
            ".theme-options button:not(.selected)",
          ].map((selector) => {
            const style = getComputedStyle(document.querySelector(selector)!);
            return { background: style.backgroundColor, color: style.color };
          }),
        );
      const light = await palette();
      expect(light[2].background).toBe(
        preset === "forest" ? "rgb(45, 112, 84)" : "rgb(49, 94, 179)",
      );

      await page.getByRole("button", { name: "Dark", exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      const dark = await palette();
      expect(dark[2].background).toBe(
        preset === "forest" ? "rgb(147, 214, 177)" : "rgb(143, 179, 247)",
      );
      for (let i = 0; i < light.length; i++)
        expect(dark[i]).not.toEqual(light[i]);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        dark[2].background,
      );

      await page.emulateMedia({ colorScheme: "dark" });
      await page.getByRole("button", { name: "System", exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        "system",
      );
      expect(await palette()).toEqual(dark);
      await page.emulateMedia({ colorScheme: "light" });
      expect(await palette()).toEqual(light);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        light[2].background,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  }
}
