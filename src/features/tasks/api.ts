import { command } from "../../lib/tauri/command";
import type { Task, TaskInput } from "./types";

export const taskApi = {
  list: () => command<Task[]>("list_tasks"),
  create: (input: TaskInput) => command<Task>("create_task", { input }),
  update: (id: number, input: TaskInput) =>
    command<Task>("update_task", { id, input }),
  complete: (id: number, completed: boolean) =>
    command<Task>("set_task_completed", { id, completed }),
  delete: (id: number) => command<void>("delete_task", { id }),
};
