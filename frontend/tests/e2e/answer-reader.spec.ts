import { test, expect, type Page } from "@playwright/test";
import type { components } from "../../src/api/schema.gen";

type Schema = components["schemas"];
const question =
  "當你設計一個需要支援離線操作嘅應用程式，你會點樣處理本地資料同伺服器之間嘅同步、衝突解決同錯誤重試？";
const answer = `## 先理解使用者嘅需要

一個好嘅離線體驗，始於一個簡單嘅承諾：即使網絡暫時中斷，使用者都可以安心繼續手上嘅工作。我會先釐清邊啲操作需要離線支援，再決定資料同步嘅策略。

### 以本地資料作為閱讀來源

畫面會先讀取本地資料庫，令內容即時可用。當網絡恢復，背景同步會逐步更新資料，而唔會打斷使用者。

> 同步嘅目標，係令資料保持可靠，同時保留使用者嘅工作。

- **先儲存，再同步。** 每次修改都會先寫入本地。
- **清楚處理衝突。** 根據資料性質，選擇合併或者請使用者確認。

### 實作時要留意嘅細節

\`\`\`swift
let pendingChanges = await repository.loadPendingChangesForBackgroundSynchronization()
\`\`\`

| 情況 | 處理方式 |
| --- | --- |
| 網絡中斷 | 保留本地修改，稍後重試 |
| 版本衝突 | 保留雙方變更，再按規則合併 |

最後，我會用實際情境驗證整個流程，包括飛行模式、重複提交同同步中途關閉應用程式。`;

async function mockReader(
  page: Page,
  appearance: "light" | "dark",
  saved = true,
) {
  const timestamp = "2026-12-11T00:00:00Z";
  const role: Schema["Role"] = {
    id: "reader-role",
    name: "Senior iOS Engineer",
    targetLevel: "Senior",
    focusDescription: "",
    ideaCount: 8,
    questionCountPerIdea: 4,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const detail: Schema["QuestionDetail"] = {
    role,
    idea: {
      id: "reader-idea",
      roleId: role.id,
      title: "Offline-first architecture",
      summary: "Reliable data, wherever you are.",
      importance: 4,
      difficulty: 4,
      status: "new",
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    question: {
      id: "reader-question",
      ideaId: "reader-idea",
      question,
      answer: saved ? answer : "",
      difficulty: 4,
      status: "new",
      position: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  };
  const boot: Schema["Bootstrap"] = {
    roles: [role],
    activeRoleId: role.id,
    providers: [],
    settings: {
      appearance,
      activeAgent: "agent1",
      agents: [],
      voice: { providerId: "", modelId: "" },
    },
    demo: false,
    version: "test",
  };
  await page.route("**/api/bootstrap", (route) =>
    route.fulfill({ json: boot }),
  );
  await page.route(
    "**/api/ideas/reader-idea/questions/reader-question",
    (route) => route.fulfill({ json: detail }),
  );
  return detail;
}

for (const width of [1440, 390]) {
  for (const appearance of ["light", "dark"] as const) {
    test(`comfortable reading, text sizing, and question dialog at ${width}px in ${appearance}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await mockReader(page, appearance);
      await page.goto("/ideas/reader-idea/questions/reader-question");
      await expect(page.locator(".reader-prose")).toContainText(
        "使用者都可以安心繼續",
      );
      await expect(page.locator("[data-question-text]")).toHaveCSS(
        "animation-name",
        "none",
      );
      const increase = page.getByRole("button", { name: "Increase text size" });
      const decrease = page.getByRole("button", { name: "Decrease text size" });
      await increase.click();
      await expect(page.locator(".reader-prose")).toHaveCSS(
        "font-size",
        "20px",
      );
      await page.reload();
      await expect(page.locator(".reader-prose")).toHaveCSS(
        "font-size",
        "20px",
      );
      await increase.click();
      await increase.click();
      await expect(increase).toBeDisabled();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      for (let i = 0; i < 4; i++) await decrease.click();
      await expect(decrease).toBeDisabled();
      await increase.click();
      await page
        .getByRole("button", {
          name: `View full question: ${question}`,
          exact: true,
        })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Full question", exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Close", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.screenshot({
        path: `test-results/answer-reader-${width}-${appearance}.png`,
        fullPage: true,
      });
      await expect(
        page.getByRole("link", { name: "Back to questions", exact: true }),
      ).toHaveAttribute("href", "/ideas/reader-idea");
      expect(errors).toEqual([]);
    });
  }
}

test("answer generation keeps the reader layout through loading, failure, and retry", async ({
  page,
}) => {
  const detail = await mockReader(page, "light", false);
  let attempts = 0;
  let finish: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    "**/api/ideas/reader-idea/questions/reader-question/answer",
    async (route) => {
      attempts++;
      if (attempts === 1) {
        await pending;
        await route.fulfill({
          status: 503,
          json: { code: "unavailable", message: "Please try again." },
        });
      } else {
        detail.question.answer = answer;
        await route.fulfill({ json: detail.question });
      }
    },
  );
  await page.goto("/ideas/reader-idea/questions/reader-question");
  await page
    .getByRole("button", { name: "Generate answer", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Generating a thoughtful reference answer" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(question);
  finish();
  await expect(page.getByRole("alert")).toContainText("Please try again.");
  await page
    .getByRole("button", { name: "Generate answer", exact: true })
    .click();
  await expect(page.locator(".reader-prose")).toContainText(
    "使用者都可以安心繼續",
  );
  await expect(
    page.getByRole("button", { name: "Generate answer", exact: true }),
  ).toHaveCount(0);
});
