import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { components } from "../../src/api/schema.gen";

type Schema = components["schemas"];

for (const width of [1440, 390]) {
  test(`counts, idea editing, and replacement modals on a ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const providerResponse = await page.request.post("/api/providers/verify", {
      data: { type: "chatGPT", domain: "api.openai.com", apiKey: "demo-key" },
    });
    expect(providerResponse.ok()).toBe(true);
    const provider: Schema["Provider"] = await providerResponse.json();
    expect(
      (
        await page.request.patch("/api/settings", {
          data: {
            selection: {
              slot: "agent1",
              providerId: provider.id,
              modelId: provider.models[0]!.id,
            },
            activeAgent: "agent1",
            appearance: width === 390 ? "dark" : "light",
          },
        })
      ).ok(),
    ).toBe(true);
    const roleResponse = await page.request.post("/api/roles", {
      data: {
        name: `Modal validation ${width}`,
        targetLevel: "Senior",
        focusDescription: "Practical interview preparation.",
        ideaCount: 2,
        questionCountPerIdea: 2,
      },
    });
    expect(roleResponse.ok()).toBe(true);
    const role: Schema["Role"] = await roleResponse.json();
    expect(
      (await page.request.post(`/api/roles/${role.id}/activate`)).ok(),
    ).toBe(true);
    const generated = await page.request.post(
      `/api/roles/${role.id}/ideas/generate`,
      { data: { operationId: randomUUID() } },
    );
    expect(generated.ok()).toBe(true);
    const ideas: Schema["Idea"][] = await generated.json();
    const idea = ideas[0]!;
    const questionResponse = await page.request.post(
      `/api/ideas/${idea.id}/questions/generate`,
      { data: { operationId: randomUUID(), mode: "initial" } },
    );
    expect(questionResponse.ok()).toBe(true);
    const detail: Schema["IdeaDetail"] = await questionResponse.json();
    const answerResponse = await page.request.post(
      `/api/ideas/${idea.id}/questions/${detail.questions[0]!.id}/answer`,
      { data: { operationId: randomUUID() } },
    );
    expect(answerResponse.ok()).toBe(true);
    const savedAnswer: Schema["QuestionPair"] = await answerResponse.json();

    await page.goto("/home");
    const counts = page.getByRole("dialog", {
      name: "Preparation counts",
      exact: true,
    });
    await page.getByRole("button", { name: "Counts", exact: true }).click();
    await expect(counts).toHaveAttribute("data-scope", "dialog");
    await expect(counts.getByLabel("Idea count", { exact: true })).toHaveValue(
      "2",
    );
    await counts.getByLabel("Idea count", { exact: true }).fill("3");
    await counts.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(counts).toBeHidden();
    await page.getByRole("button", { name: "Counts", exact: true }).click();
    await expect(counts.getByLabel("Idea count", { exact: true })).toHaveValue(
      "2",
    );
    await counts.getByLabel("Idea count", { exact: true }).fill("3");
    await counts.getByLabel("Questions per idea", { exact: true }).fill("3");
    await page.screenshot({
      path: `test-results/counts-${width}.png`,
      animations: "disabled",
    });
    const countsPath = `**/api/roles/${role.id}/counts`;
    await page.route(countsPath, (route) =>
      route.fulfill({
        status: 500,
        json: {
          code: "INTERNAL_ERROR",
          message: "Could not save counts. Retry.",
        },
      }),
    );
    await counts
      .getByRole("button", { name: "Save counts", exact: true })
      .click();
    await expect(counts.getByRole("alert")).toContainText(
      "Could not save counts.",
    );
    await expect(counts.getByLabel("Idea count", { exact: true })).toHaveValue(
      "3",
    );
    await page.unroute(countsPath);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(countsPath, async (route) => {
      await pending;
      await route.continue();
    });
    await counts
      .getByRole("button", { name: "Save counts", exact: true })
      .click();
    await expect(
      counts.getByRole("button", { name: "Saving…", exact: true }),
    ).toBeDisabled();
    await expect(
      counts.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeDisabled();
    await expect(
      counts.getByRole("button", { name: "Close dialog", exact: true }),
    ).toBeDisabled();
    await expect(
      counts.getByLabel("Idea count", { exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(counts).toBeVisible();
    release();
    await expect(counts).toBeHidden();
    await page.unroute(countsPath);
    await page.getByRole("button", { name: "Counts", exact: true }).click();
    await expect(
      counts.getByLabel("Questions per idea", { exact: true }),
    ).toHaveValue("3");
    await page.keyboard.press("Escape");
    await expect(counts).toBeHidden();
    await expect(page.locator(".idea-card")).toHaveCount(2);

    await page.getByRole("button", { name: "Edit ideas", exact: true }).click();
    const editTrigger = page.getByRole("button", {
      name: `Edit ${idea.title}`,
      exact: true,
    });
    const editor = page.getByRole("dialog", {
      name: "Edit preparation idea",
      exact: true,
    });
    await editTrigger.click();
    await expect(editor).toHaveAttribute("data-scope", "dialog");
    await expect(editor.getByLabel("Title", { exact: true })).toBeFocused();
    await editor.getByLabel("Title", { exact: true }).fill("Unsaved title");
    await editor.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(editor).toBeHidden();
    await expect(editTrigger).toBeFocused();
    await editTrigger.click();
    await expect(editor.getByLabel("Title", { exact: true })).toHaveValue(
      idea.title,
    );
    await editor.getByLabel("Title", { exact: true }).fill("   ");
    await expect(
      editor.getByRole("button", { name: "Save changes", exact: true }),
    ).toBeDisabled();
    const revisedTitle = `Updated idea ${width}`;
    await editor.getByLabel("Title", { exact: true }).fill(revisedTitle);
    await editor
      .getByRole("textbox", { name: "Summary", exact: true })
      .fill("A clearer preparation focus.");
    await page.screenshot({
      path: `test-results/edit-idea-${width}.png`,
      animations: "disabled",
    });
    const editPath = `**/api/ideas/${idea.id}`;
    await page.route(editPath, (route) =>
      route.fulfill({
        status: 500,
        json: {
          code: "INTERNAL_ERROR",
          message: "Could not save the idea. Retry.",
        },
      }),
    );
    await editor
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(editor.getByRole("alert")).toContainText(
      "Could not save the idea.",
    );
    await expect(editor.getByLabel("Title", { exact: true })).toHaveValue(
      revisedTitle,
    );
    await page.unroute(editPath);
    await editor.getByLabel("Title", { exact: true }).press("Enter");
    await expect(editor).toBeHidden();
    await expect(
      page.getByRole("heading", { name: revisedTitle, exact: true }),
    ).toBeVisible();
    const edited: Schema["IdeaDetail"] = await (
      await page.request.get(`/api/ideas/${idea.id}`)
    ).json();
    expect(edited.questions.map((question) => question.id)).toEqual(
      detail.questions.map((question) => question.id),
    );
    expect(
      edited.questions.find((question) => question.id === savedAnswer.id)
        ?.answer,
    ).toBe(savedAnswer.answer);

    await page
      .getByRole("button", { name: "Regenerate ideas", exact: true })
      .click();
    const replaceIdeas = page.getByRole("alertdialog", {
      name: "Replace preparation ideas?",
      exact: true,
    });
    await expect(replaceIdeas).toHaveAttribute("data-scope", "dialog");
    await expect(
      replaceIdeas.getByRole("button", {
        name: "Keep current ideas",
        exact: true,
      }),
    ).toBeFocused();
    await page.screenshot({
      path: `test-results/confirm-ideas-${width}.png`,
      animations: "disabled",
    });
    await page.mouse.click(1, 1);
    await expect(replaceIdeas).toBeVisible();
    await replaceIdeas
      .getByRole("button", { name: "Keep current ideas", exact: true })
      .click();
    await expect(replaceIdeas).toBeHidden();
    await expect(page.locator(".idea-card")).toHaveCount(2);

    await page.goto(`/ideas/${idea.id}`);
    await page
      .getByRole("button", { name: "Regenerate questions", exact: true })
      .click();
    const replaceQuestions = page.getByRole("alertdialog", {
      name: "Replace these questions?",
      exact: true,
    });
    await expect(replaceQuestions).toHaveAttribute("data-scope", "dialog");
    await expect(
      replaceQuestions.getByRole("button", {
        name: "Keep questions",
        exact: true,
      }),
    ).toBeFocused();
    await page.screenshot({
      path: `test-results/confirm-questions-${width}.png`,
      animations: "disabled",
    });
    await page.keyboard.press("Escape");
    await expect(replaceQuestions).toBeHidden();
    await expect(page.locator(".question-row")).toHaveCount(2);
    const kept: Schema["IdeaDetail"] = await (
      await page.request.get(`/api/ideas/${idea.id}`)
    ).json();
    expect(
      kept.questions.find((question) => question.id === savedAnswer.id)?.answer,
    ).toBe(savedAnswer.answer);
    await page
      .getByRole("button", { name: "Regenerate questions", exact: true })
      .click();
    await replaceQuestions
      .getByRole("button", { name: "Replace questions", exact: true })
      .click();
    await expect(replaceQuestions).toBeHidden();
    await expect(page.locator(".question-row")).toHaveCount(3);
    const replaced: Schema["IdeaDetail"] = await (
      await page.request.get(`/api/ideas/${idea.id}`)
    ).json();
    expect(
      replaced.questions.every(
        (question) => !detail.questions.some((old) => old.id === question.id),
      ),
    ).toBe(true);

    await page.goto("/home");
    await page
      .getByRole("button", { name: "Regenerate ideas", exact: true })
      .click();
    await replaceIdeas
      .getByRole("button", { name: "Close dialog", exact: true })
      .click();
    await expect(replaceIdeas).toBeHidden();
    await page
      .getByRole("button", { name: "Regenerate ideas", exact: true })
      .click();
    await replaceIdeas
      .getByRole("button", { name: "Replace with 3 ideas", exact: true })
      .click();
    await expect(replaceIdeas).toBeHidden();
    await expect(page.locator(".idea-card")).toHaveCount(3);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(await page.locator("dialog").count()).toBe(0);
    expect(errors).toEqual([]);
  });
}
