import { describe, expect, it } from "vitest";
import { matches, relativeDay, statusLabel } from "./format";
describe("local calendar activity grouping", () => {
  const now = new Date(2026, 11, 11, 12);
  it("groups local days rather than elapsed hours", () => {
    expect(relativeDay(new Date(2026, 11, 11, 0).toISOString(), now)).toBe(
      "Today",
    );
    expect(relativeDay(new Date(2026, 11, 10, 23, 59).toISOString(), now)).toBe(
      "Yesterday",
    );
    expect(relativeDay(new Date(2026, 11, 5).toISOString(), now)).toBe(
      "6 days before",
    );
    expect(relativeDay(new Date(2026, 11, 4).toISOString(), now)).toBe(
      "1 week before",
    );
    expect(relativeDay(new Date(2026, 10, 27).toISOString(), now)).toBe(
      "2 weeks before",
    );
  });
});
it("starts case-insensitive model ID filtering at two trimmed characters", () => {
  expect(matches(" z ", "gpt-4o")).toBe(true);
  expect(matches(" GPT ", "openai/gpt-4o")).toBe(true);
  expect(matches("zz", "gpt-4o")).toBe(false);
});
it("makes stored status text readable", () =>
  expect(statusLabel("notStarted")).toBe("Not Started"));
