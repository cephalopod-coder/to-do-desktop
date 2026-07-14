import type { Priority, Task } from "../tasks/types";

const DAY_MS = 86_400_000;
const priorityPoints: Record<Priority, number> = {
  low: 0,
  medium: 10,
  high: 20,
};

function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function localDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function daysFrom(date: string, today: string): number {
  return dayNumber(date) - dayNumber(today);
}

export function dashboardGroups(tasks: Task[], today: string) {
  const incomplete = tasks.filter((task) => task.completedAt === null);
  return {
    today: incomplete.filter((task) => task.plannedDate === today),
    overdue: incomplete.filter(
      (task) => task.dueDate !== null && task.dueDate < today,
    ),
    upcoming: incomplete
      .filter((task) => task.dueDate !== null && task.dueDate >= today)
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
      .slice(0, 5),
    unscheduled: incomplete.filter((task) => task.plannedDate === null),
  };
}

export function estimatedMinutes(tasks: Task[]): {
  known: number;
  unestimated: number;
} {
  return tasks.reduce(
    (total, task) =>
      task.estimatedMinutes === null
        ? { ...total, unestimated: total.unestimated + 1 }
        : {
            ...total,
            known:
              total.known +
              Math.max(0, task.estimatedMinutes - (task.actualMinutes ?? 0)),
          },
    { known: 0, unestimated: 0 },
  );
}

export interface Recommendation {
  task: Task;
  score: number;
  reasons: string[];
}

export function recommend(
  tasks: Task[],
  today: string,
  remainingCapacityMinutes = 240,
): Recommendation | null {
  const candidates = tasks.filter((task) => task.completedAt === null);
  const ranked = candidates.map((task) => {
    let score = priorityPoints[task.priority];
    const reasons: string[] = [];
    if (task.dueDate) {
      const days = daysFrom(task.dueDate, today);
      if (days < 0) {
        score += 50 + Math.min(20, Math.abs(days) * 2);
        reasons.push(
          `overdue by ${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"}`,
        );
      } else {
        const urgency = Math.max(0, 35 - days * 5);
        score += urgency;
        if (days === 0) reasons.push("due today");
        else if (days <= 7)
          reasons.push(`due in ${days} ${days === 1 ? "day" : "days"}`);
      }
    }
    if (task.priority === "high") reasons.push("high priority");
    if (task.plannedDate === today) {
      score += 18;
      reasons.push("planned for today");
    } else if (task.plannedDate && task.plannedDate < today) {
      score += 12;
      reasons.push("its planned date has passed");
    }
    if (task.parentId !== null) {
      const siblings = tasks.filter(
        (candidate) => candidate.parentId === task.parentId,
      );
      const completed = siblings.filter(
        (candidate) => candidate.completedAt !== null,
      ).length;
      if (completed > 0 && siblings.length > 0) {
        const progress = completed / siblings.length;
        score += Math.round(progress * 8);
        reasons.push(
          `it advances an assignment already ${Math.round(progress * 100)}% complete`,
        );
      }
    }
    if (
      task.estimatedMinutes !== null &&
      task.estimatedMinutes <= remainingCapacityMinutes
    ) {
      score += 6;
      reasons.push(`its ${task.estimatedMinutes}-minute estimate fits today`);
    }
    return {
      task,
      score,
      reasons: reasons.length ? reasons : ["it is available to work on"],
    };
  });
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      (a.task.dueDate ?? "9999").localeCompare(b.task.dueDate ?? "9999") ||
      a.task.id - b.task.id,
  );
  return ranked[0] ?? null;
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder}m`;
  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}
