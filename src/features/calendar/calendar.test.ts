import { describe, expect, it } from "vitest";
import type { Task } from "../tasks/types";
import { dayLoad, monthGrid, startOfWeek, weekDays } from "./calendar";

const task = (id: number, values: Partial<Task>): Task => ({
  id,
  parentId: null,
  kind: "task",
  title: `Task ${id}`,
  description: null,
  notes: null,
  courseId: null,
  categoryId: null,
  priority: "medium",
  dueDate: null,
  dueTime: null,
  plannedDate: null,
  estimatedMinutes: null,
  actualMinutes: null,
  completedAt: null,
  createdAt: "2026-07-01",
  updatedAt: "2026-07-01",
  ...values,
});

describe("calendar planning", () => {
  it("builds Monday-first week and six-row month grids", () => {
    expect(startOfWeek("2026-07-11")).toBe("2026-07-06");
    expect(startOfWeek("2026-07-11", "sunday")).toBe("2026-07-05");
    expect(weekDays("2026-07-11")).toHaveLength(7);
    expect(monthGrid("2026-07-11")).toHaveLength(42);
  });

  it("uses capacity overrides and reports unestimated work", () => {
    const load = dayLoad(
      [
        task(1, { plannedDate: "2026-07-11", estimatedMinutes: 90 }),
        task(2, { plannedDate: "2026-07-11" }),
      ],
      "2026-07-11",
      240,
      { "2026-07-11": 60 },
    );
    expect(load).toMatchObject({
      scheduledMinutes: 90,
      unestimated: 1,
      capacityMinutes: 60,
      overloaded: true,
    });
  });
});
