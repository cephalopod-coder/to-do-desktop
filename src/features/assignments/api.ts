import { command } from "../../lib/tauri/command";
import type { Assignment, Task, TaskInput } from "../tasks/types";

export const assignmentApi = {
  list: () => command<Assignment[]>("list_assignments"),
  create: (input: TaskInput) => command<Task>("create_assignment", { input }),
  createSubtask: (parentId: number, input: TaskInput) =>
    command<Task>("create_subtask", { parentId, input }),
  moveSubtask: (id: number, direction: "up" | "down") =>
    command<void>("move_subtask", { id, direction }),
  update: (id: number, input: TaskInput) =>
    command<Task>("update_task", { id, input }),
  complete: (id: number, completed: boolean) =>
    command<Task>("set_task_completed", { id, completed }),
  delete: (id: number) => command<void>("delete_task", { id }),
};
