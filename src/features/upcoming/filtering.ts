import type { Task } from "../tasks/types";
import { daysFrom } from "../today/planning";

export type CompletionFilter = "incomplete" | "complete" | "all";
export type ItemTypeFilter = "all" | Task["kind"];

export interface UpcomingFilters {
  query: string;
  courseId: number | null;
  categoryId: number | null;
  kind: ItemTypeFilter;
  completion: CompletionFilter;
}

export function mergeUpcomingItems(
  workItems: Task[],
  assignments: Task[],
): Task[] {
  const byId = new Map(workItems.map((item) => [item.id, item]));
  for (const assignment of assignments) byId.set(assignment.id, assignment);
  return [...byId.values()];
}

export function filterItems(items: Task[], filters: UpcomingFilters): Task[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (
      query &&
      ![item.title, item.description, item.notes].some((value) =>
        value?.toLocaleLowerCase().includes(query),
      )
    )
      return false;
    if (filters.courseId !== null && item.courseId !== filters.courseId)
      return false;
    if (filters.categoryId !== null && item.categoryId !== filters.categoryId)
      return false;
    if (filters.kind !== "all" && item.kind !== filters.kind) return false;
    if (filters.completion === "complete" && item.completedAt === null)
      return false;
    if (filters.completion === "incomplete" && item.completedAt !== null)
      return false;
    return true;
  });
}

export function splitByDeadline(items: Task[], today: string) {
  const byDeadline = [...items].sort(
    (a, b) =>
      (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
      a.title.localeCompare(b.title),
  );
  return {
    overdue: byDeadline.filter(
      (item) => item.dueDate !== null && daysFrom(item.dueDate, today) < 0,
    ),
    upcoming: byDeadline.filter(
      (item) => item.dueDate !== null && daysFrom(item.dueDate, today) >= 0,
    ),
    noDeadline: byDeadline.filter((item) => item.dueDate === null),
  };
}

export function deadlineLabel(dueDate: string | null, today: string): string {
  if (dueDate === null) return "No deadline";
  const days = daysFrom(dueDate, today);
  if (days === 0) return "Due today";
  if (days === 1) return "1 day remaining";
  if (days > 1) return `${days} days remaining`;
  if (days === -1) return "1 day overdue";
  return `${Math.abs(days)} days overdue`;
}
