export type Priority = "low" | "medium" | "high";

export interface Task {
  id: number;
  parentId: number | null;
  kind: "task" | "assignment" | "subtask";
  title: string;
  description: string | null;
  notes: string | null;
  courseId: number | null;
  categoryId: number | null;
  priority: Priority;
  dueDate: string | null;
  dueTime: string | null;
  plannedDate: string | null;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Assignment extends Task {
  completedSubtasks: number;
  totalSubtasks: number;
  remainingMinutes: number | null;
  subtasks: Task[];
}

export interface TaskInput {
  title: string;
  description: string | null;
  notes: string | null;
  courseId: number | null;
  categoryId: number | null;
  priority: Priority;
  dueDate: string | null;
  dueTime: string | null;
  plannedDate: string | null;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
}
