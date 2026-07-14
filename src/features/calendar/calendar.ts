import type { Task } from "../tasks/types";

const pad = (value: number) => String(value).padStart(2, "0");
export const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const fromDateKey = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};
export const addDays = (value: string, days: number) => {
  const date = fromDateKey(value);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};
export const addMonths = (value: string, months: number) => {
  const date = fromDateKey(value);
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return toDateKey(date);
};

export function startOfWeek(
  value: string,
  weekStart: "monday" | "sunday" = "monday",
): string {
  const date = fromDateKey(value);
  const weekday = date.getDay();
  const distance =
    weekStart === "sunday" ? -weekday : weekday === 0 ? -6 : 1 - weekday;
  date.setDate(date.getDate() + distance);
  return toDateKey(date);
}

export function weekDays(
  value: string,
  weekStart: "monday" | "sunday" = "monday",
): string[] {
  const start = startOfWeek(value, weekStart);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function monthGrid(
  value: string,
  weekStart: "monday" | "sunday" = "monday",
): string[] {
  const date = fromDateKey(value);
  const first = toDateKey(new Date(date.getFullYear(), date.getMonth(), 1, 12));
  const start = startOfWeek(first, weekStart);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export interface DayLoad {
  planned: Task[];
  deadlines: Task[];
  scheduledMinutes: number;
  unestimated: number;
  capacityMinutes: number;
  overloaded: boolean;
}

export function dayLoad(
  tasks: Task[],
  date: string,
  defaultCapacity: number,
  overrides: Record<string, number>,
): DayLoad {
  const incomplete = tasks.filter((task) => task.completedAt === null);
  const planned = incomplete.filter((task) => task.plannedDate === date);
  const deadlines = incomplete.filter((task) => task.dueDate === date);
  const scheduledMinutes = planned.reduce(
    (total, task) => total + (task.estimatedMinutes ?? 0),
    0,
  );
  const unestimated = planned.filter(
    (task) => task.estimatedMinutes === null,
  ).length;
  const capacityMinutes = overrides[date] ?? defaultCapacity;
  return {
    planned,
    deadlines,
    scheduledMinutes,
    unestimated,
    capacityMinutes,
    overloaded: scheduledMinutes > capacityMinutes,
  };
}
