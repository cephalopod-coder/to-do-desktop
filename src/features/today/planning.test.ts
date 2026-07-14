import { describe, expect, it } from "vitest";
import type { Task } from "../tasks/types";
import { dashboardGroups, estimatedMinutes, recommend } from "./planning";

const task = (values: Partial<Task> & Pick<Task, "id" | "title">): Task => ({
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
  id: values.id,
  title: values.title,
  parentId: values.parentId ?? null,
  kind: values.kind ?? "task",
});

describe("today planning", () => {
  it("separates planned, overdue, and completed tasks", () => {
    const tasks = [
      task({ id: 1, title: "Today", plannedDate: "2026-07-11" }),
      task({ id: 2, title: "Late", dueDate: "2026-07-10" }),
      task({
        id: 3,
        title: "Done",
        plannedDate: "2026-07-11",
        completedAt: "2026-07-11",
      }),
    ];
    const groups = dashboardGroups(tasks, "2026-07-11");
    expect(groups.today.map(({ id }) => id)).toEqual([1]);
    expect(groups.overdue.map(({ id }) => id)).toEqual([2]);
  });

  it("keeps unestimated work visible", () => {
    expect(
      estimatedMinutes([
        task({ id: 1, title: "Known", estimatedMinutes: 45 }),
        task({ id: 2, title: "Unknown" }),
      ]),
    ).toEqual({ known: 45, unestimated: 1 });
  });

  it("recommends overdue high priority work with explanations", () => {
    const result = recommend(
      [
        task({ id: 1, title: "Later", dueDate: "2026-07-15" }),
        task({
          id: 2,
          title: "Urgent",
          dueDate: "2026-07-10",
          priority: "high",
          estimatedMinutes: 30,
        }),
      ],
      "2026-07-11",
    );
    expect(result?.task.id).toBe(2);
    expect(result?.reasons).toContain("high priority");
    expect(result?.reasons[0]).toContain("overdue");
  });

  it("uses assignment progress when ranking subtasks", () => {
    const result = recommend(
      [
        task({
          id: 1,
          title: "Done",
          kind: "subtask",
          parentId: 9,
          completedAt: "2026-07-10",
        }),
        task({ id: 2, title: "Next", kind: "subtask", parentId: 9 }),
        task({ id: 3, title: "Other" }),
      ],
      "2026-07-11",
    );
    expect(result?.task.id).toBe(2);
    expect(result?.reasons.join(" ")).toContain("50% complete");
  });
});
