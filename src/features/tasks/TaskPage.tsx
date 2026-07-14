import { FormEvent, useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { taskApi } from "./api";
import type { Priority, Task, TaskInput } from "./types";
import { groupApi } from "../groups/api";
import type { Category, Course } from "../groups/types";
import { calendarApi } from "../calendar/api";
import { settingsApi } from "../settings/api";
import {
  dashboardGroups,
  estimatedMinutes,
  formatMinutes,
  localDate,
  recommend,
} from "../today/planning";

const schema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    estimatedMinutes: z.number().int().nonnegative().nullable(),
    actualMinutes: z.number().int().nonnegative().nullable(),
  })
  .refine((value) => value.title.length > 0, {
    message: "Title is required",
    path: ["title"],
  });

const empty: TaskInput = {
  title: "",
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
};

const optional = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim() || null;
const minutes = (form: FormData, name: string) => {
  const value = optional(form, name);
  return value === null ? null : Number(value);
};

export function TaskPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [dailyCapacity, setDailyCapacity] = useState(240);
  const [defaultTaskMinutes, setDefaultTaskMinutes] = useState(30);
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextTasks, nextCourses, nextCategories, settings, preferences] =
        await Promise.all([
          taskApi.list(),
          groupApi.listCourses(),
          groupApi.listCategories(),
          calendarApi.getSettings(),
          settingsApi.get(),
        ]);
      setTasks(nextTasks);
      setCourses(nextCourses);
      setCategories(nextCategories);
      setDailyCapacity(settings.dailyCapacityMinutes);
      setDefaultTaskMinutes(preferences.defaultTaskMinutes);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load tasks",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // Loading from the local Tauri boundary is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        setEditing(null);
        setOpen(true);
        setError(null);
      }
      if (event.ctrlKey && event.key === "Enter" && open) {
        event.preventDefault();
        document
          .querySelector<HTMLFormElement>(".dialog form")
          ?.requestSubmit();
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  async function quickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("quickTitle") ?? "").trim();
    if (!title) return;
    try {
      await taskApi.create({
        ...empty,
        title,
        plannedDate: localDate(),
        estimatedMinutes: defaultTaskMinutes,
      });
      form.reset();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add task");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: TaskInput = {
      title: String(form.get("title") ?? ""),
      description: optional(form, "description"),
      notes: optional(form, "notes"),
      courseId:
        optional(form, "courseId") === null
          ? null
          : Number(optional(form, "courseId")),
      categoryId:
        optional(form, "categoryId") === null
          ? null
          : Number(optional(form, "categoryId")),
      priority: String(form.get("priority")) as Priority,
      dueDate: optional(form, "dueDate"),
      dueTime: optional(form, "dueTime"),
      plannedDate: optional(form, "plannedDate"),
      estimatedMinutes: minutes(form, "estimatedMinutes"),
      actualMinutes: minutes(form, "actualMinutes"),
    };
    const result = schema.safeParse(input);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check the form");
      return;
    }
    try {
      if (editing) await taskApi.update(editing.id, input);
      else await taskApi.create(input);
      setOpen(false);
      setEditing(null);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save task",
      );
    }
  }

  function beginEdit(task: Task) {
    setEditing(task);
    setOpen(true);
    setError(null);
  }
  function beginCreate() {
    setEditing(null);
    setOpen(true);
    setError(null);
  }

  async function toggle(task: Task) {
    try {
      await taskApi.complete(task.id, !task.completedAt);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update task",
      );
    }
  }
  async function remove(task: Task) {
    const detail = task.kind === "assignment" ? " and all of its subtasks" : "";
    if (!window.confirm(`Delete “${task.title}”${detail}?`)) return;
    try {
      await taskApi.delete(task.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete task",
      );
    }
  }

  const value = editing
    ? { ...empty, ...editing }
    : { ...empty, estimatedMinutes: defaultTaskMinutes };
  const today = localDate();
  const groups = dashboardGroups(tasks, today);
  const workload = estimatedMinutes(groups.today);
  const recommendation = recommend(
    tasks,
    today,
    Math.max(0, dailyCapacity - workload.known),
  );
  return (
    <section className="task-page" aria-labelledby="page-title">
      <header className="page-header">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 id="page-title">Today</h1>
        </div>
        <button className="primary" onClick={beginCreate}>
          Add task
        </button>
      </header>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <form className="quick-add" onSubmit={(event) => void quickAdd(event)}>
        <input
          name="quickTitle"
          aria-label="Quick task title"
          placeholder="Add something to today…"
          maxLength={200}
        />
        <button className="primary" type="submit">
          Quick add
        </button>
      </form>
      {!busy && (
        <>
          <div className="summary-grid">
            <article>
              <span>Planned today</span>
              <strong>{groups.today.length}</strong>
            </article>
            <article>
              <span>Overdue</span>
              <strong>{groups.overdue.length}</strong>
            </article>
            <article>
              <span>Estimated today</span>
              <strong>{formatMinutes(workload.known)}</strong>
              {workload.unestimated > 0 && (
                <small>+ {workload.unestimated} unestimated</small>
              )}
            </article>
            <article>
              <span>Unscheduled</span>
              <strong>{groups.unscheduled.length}</strong>
            </article>
          </div>
          <section className="recommendation">
            <p className="eyebrow">Recommended next</p>
            {recommendation ? (
              <>
                <button onClick={() => beginEdit(recommendation.task)}>
                  <strong>{recommendation.task.title}</strong>
                </button>
                <p>Because {recommendation.reasons.join(", ")}.</p>
              </>
            ) : (
              <p>Nothing pending. Enjoy the breathing room.</p>
            )}
          </section>
          {groups.overdue.length > 0 && (
            <section className="deadline-strip">
              <strong>Overdue</strong>
              <span>
                {groups.overdue
                  .slice(0, 3)
                  .map((task) => task.title)
                  .join(" · ")}
              </span>
            </section>
          )}
          {groups.upcoming.length > 0 && (
            <section className="deadline-strip upcoming">
              <strong>Upcoming deadlines</strong>
              <span>
                {groups.upcoming
                  .map((task) => `${task.title} (${task.dueDate})`)
                  .join(" · ")}
              </span>
            </section>
          )}
          <h2 className="section-title">All tasks</h2>
        </>
      )}
      {busy ? (
        <p>Loading tasks…</p>
      ) : tasks.length === 0 ? (
        <div className="empty-state">
          <h2>No tasks yet</h2>
          <p>Add your first task to start planning your work.</p>
          <button onClick={beginCreate}>Add task</button>
        </div>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={task.completedAt ? "task-card completed" : "task-card"}
            >
              <input
                type="checkbox"
                checked={task.completedAt !== null}
                onChange={() => void toggle(task)}
                aria-label={`Complete ${task.title}`}
              />
              <button className="task-content" onClick={() => beginEdit(task)}>
                <strong>{task.title}</strong>
                <span>
                  {[
                    task.plannedDate && `Plan ${task.plannedDate}`,
                    task.dueDate && `Due ${task.dueDate}`,
                    task.estimatedMinutes !== null &&
                      `${task.estimatedMinutes} min`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No date or estimate"}
                </span>
              </button>
              <span className={`priority ${task.priority}`}>
                {task.priority}
              </span>
              <button className="danger-text" onClick={() => void remove(task)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
          >
            <header>
              <h2 id="task-form-title">{editing ? "Edit task" : "Add task"}</h2>
              <button aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <form onSubmit={(event) => void save(event)}>
              <label className="full">
                Title
                <input
                  name="title"
                  defaultValue={value.title}
                  maxLength={200}
                  autoFocus
                  required
                />
              </label>
              <label className="full">
                Description
                <textarea
                  name="description"
                  defaultValue={value.description ?? ""}
                  rows={3}
                />
              </label>
              <label>
                Priority
                <select name="priority" defaultValue={value.priority}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label>
                Course
                <select name="courseId" defaultValue={value.courseId ?? ""}>
                  <option value="">None</option>
                  {courses
                    .filter(
                      (course) =>
                        !course.isArchived || course.id === value.courseId,
                    )
                    .map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name}
                        {course.isArchived ? " (archived)" : ""}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Category
                <select name="categoryId" defaultValue={value.categoryId ?? ""}>
                  <option value="">None</option>
                  {categories
                    .filter(
                      (category) =>
                        !category.isArchived ||
                        category.id === value.categoryId,
                    )
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                        {category.isArchived ? " (archived)" : ""}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Estimate (minutes)
                <input
                  name="estimatedMinutes"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={value.estimatedMinutes ?? ""}
                />
              </label>
              <label>
                Planned date
                <input
                  name="plannedDate"
                  type="date"
                  defaultValue={value.plannedDate ?? ""}
                />
              </label>
              <label>
                Due date
                <input
                  name="dueDate"
                  type="date"
                  defaultValue={value.dueDate ?? ""}
                />
              </label>
              <label>
                Due time
                <input
                  name="dueTime"
                  type="time"
                  defaultValue={value.dueTime ?? ""}
                />
              </label>
              <label>
                Actual minutes
                <input
                  name="actualMinutes"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={value.actualMinutes ?? ""}
                />
              </label>
              <label className="full">
                Notes
                <textarea
                  name="notes"
                  defaultValue={value.notes ?? ""}
                  rows={3}
                />
              </label>
              <footer>
                <button type="button" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button className="primary" type="submit">
                  Save task
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
