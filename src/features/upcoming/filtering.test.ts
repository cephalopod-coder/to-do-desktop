import { describe, expect, it } from "vitest";
import type { Task } from "../tasks/types";
import { deadlineLabel, filterItems, mergeUpcomingItems } from "./filtering";

const task = (id: number, title: string, values: Partial<Task> = {}): Task => ({
  id,
  title,
  parentId: null,
  kind: "task",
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

describe("upcoming filters", () => {
  it("combines assignment parents without duplicating actionable assignments", () => {
    expect(
      mergeUpcomingItems(
        [task(1, "Task"), task(2, "Assignment", { kind: "assignment" })],
        [task(2, "Assignment", { kind: "assignment" })],
      ),
    ).toHaveLength(2);
  });

  it("combines text, course, type, and completion filters", () => {
    const items = [
      task(1, "Write report", { courseId: 3, kind: "subtask" }),
      task(2, "Buy groceries", { categoryId: 4 }),
      task(3, "Old report", { courseId: 3, completedAt: "2026-07-10" }),
    ];
    const result = filterItems(items, {
      query: "report",
      courseId: 3,
      categoryId: null,
      kind: "subtask",
      completion: "incomplete",
    });
    expect(result.map(({ id }) => id)).toEqual([1]);
  });

  it("describes deadline boundaries", () => {
    expect(deadlineLabel("2026-07-11", "2026-07-11")).toBe("Due today");
    expect(deadlineLabel("2026-07-10", "2026-07-11")).toBe("1 day overdue");
  });
});
