import { FormEvent, useCallback, useEffect, useState } from "react";
import { assignmentApi } from "./api";
import type { Assignment, Task, TaskInput } from "../tasks/types";
import { formatMinutes } from "../today/planning";
import { groupApi } from "../groups/api";
import type { Course } from "../groups/types";
import { DatePicker } from "../../components/DatePicker";

const baseInput = (title: string): TaskInput => ({
  title,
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
});
const fromTask = (task: Task, title = task.title): TaskInput => ({
  title,
  description: task.description,
  notes: task.notes,
  courseId: task.courseId,
  categoryId: task.categoryId,
  priority: task.priority,
  dueDate: task.dueDate,
  dueTime: task.dueTime,
  plannedDate: task.plannedDate,
  estimatedMinutes: task.estimatedMinutes,
  actualMinutes: task.actualMinutes,
});

export function AssignmentPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    try {
      const [nextAssignments, nextCourses] = await Promise.all([
        assignmentApi.list(),
        groupApi.listCourses(),
      ]);
      setAssignments(nextAssignments);
      setCourses(nextCourses);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load assignments",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    // Loading from local persistence is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function addAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    if (!title) return;
    const input = baseInput(title);
    input.dueDate = String(data.get("dueDate") ?? "") || null;
    input.courseId = data.get("courseId") ? Number(data.get("courseId")) : null;
    try {
      await assignmentApi.create(input);
      form.reset();
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not add assignment",
      );
    }
  }

  async function addSubtask(
    event: FormEvent<HTMLFormElement>,
    assignmentId: number,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    if (!title) return;
    const input = baseInput(title);
    input.plannedDate = String(data.get("plannedDate") ?? "") || null;
    input.estimatedMinutes = data.get("estimate")
      ? Number(data.get("estimate"))
      : null;
    try {
      await assignmentApi.createSubtask(assignmentId, input);
      form.reset();
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not add subtask",
      );
    }
  }

  async function rename(item: Task) {
    const title = window.prompt("Title", item.title)?.trim();
    if (!title || title === item.title) return;
    try {
      await assignmentApi.update(item.id, fromTask(item, title));
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update item",
      );
    }
  }
  async function remove(item: Task) {
    const detail = item.kind === "assignment" ? " and all of its subtasks" : "";
    if (!window.confirm(`Delete “${item.title}”${detail}?`)) return;
    try {
      await assignmentApi.delete(item.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete item",
      );
    }
  }
  async function toggle(item: Task) {
    try {
      await assignmentApi.complete(item.id, item.completedAt === null);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update item",
      );
    }
  }

  return (
    <section className="assignment-page" aria-labelledby="page-title">
      <p className="eyebrow">Break down the work</p>
      <h1 id="page-title">Assignments</h1>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <form
        className="assignment-create"
        onSubmit={(event) => void addAssignment(event)}
      >
        <input
          name="title"
          aria-label="Assignment title"
          placeholder="New assignment"
          required
          maxLength={200}
        />
        <DatePicker name="dueDate" label="Assignment due date" />
        <select name="courseId" aria-label="Assignment course" defaultValue="">
          <option value="">No course</option>
          {courses
            .filter((course) => !course.isArchived)
            .map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
        </select>
        <button className="primary">Add assignment</button>
      </form>
      {busy ? (
        <p>Loading assignments…</p>
      ) : assignments.length === 0 ? (
        <div className="empty-state">
          <h2>No assignments yet</h2>
          <p>Add an assignment, then divide it into work you can schedule.</p>
        </div>
      ) : (
        <div className="assignment-list">
          {assignments.map((assignment) => {
            const progress =
              assignment.totalSubtasks === 0
                ? 0
                : Math.round(
                    (assignment.completedSubtasks / assignment.totalSubtasks) *
                      100,
                  );
            return (
              <article
                className={
                  assignment.completedAt
                    ? "assignment-card completed"
                    : "assignment-card"
                }
                key={assignment.id}
              >
                <header>
                  <div>
                    <button
                      className="assignment-title"
                      onClick={() => void rename(assignment)}
                    >
                      <h2>{assignment.title}</h2>
                    </button>
                    <p>
                      {assignment.dueDate
                        ? `Due ${assignment.dueDate}`
                        : "No deadline"}{" "}
                      ·{" "}
                      {assignment.remainingMinutes === null
                        ? "Time remaining unknown"
                        : `${formatMinutes(assignment.remainingMinutes)} remaining`}
                    </p>
                  </div>
                  <button
                    className="danger-text"
                    onClick={() => void remove(assignment)}
                  >
                    Delete
                  </button>
                </header>
                <div className="progress-row">
                  <progress
                    value={assignment.completedSubtasks}
                    max={Math.max(1, assignment.totalSubtasks)}
                  />
                  <span>
                    {assignment.completedSubtasks}/{assignment.totalSubtasks} ·{" "}
                    {progress}%
                  </span>
                </div>
                <ul className="subtask-list">
                  {assignment.subtasks.map((subtask, index) => (
                    <li key={subtask.id}>
                      <input
                        type="checkbox"
                        checked={subtask.completedAt !== null}
                        onChange={() => void toggle(subtask)}
                        aria-label={`Complete ${subtask.title}`}
                      />
                      <button
                        onClick={() => void rename(subtask)}
                        className="subtask-title"
                      >
                        {subtask.title}
                      </button>
                      <span>
                        {subtask.plannedDate ?? "Unscheduled"}
                        {subtask.estimatedMinutes !== null &&
                          ` · ${subtask.estimatedMinutes}m`}
                      </span>
                      <span className="order-buttons">
                        <button
                          disabled={index === 0}
                          aria-label={`Move ${subtask.title} up`}
                          onClick={() =>
                            void assignmentApi
                              .moveSubtask(subtask.id, "up")
                              .then(load)
                          }
                        >
                          ↑
                        </button>
                        <button
                          disabled={index === assignment.subtasks.length - 1}
                          aria-label={`Move ${subtask.title} down`}
                          onClick={() =>
                            void assignmentApi
                              .moveSubtask(subtask.id, "down")
                              .then(load)
                          }
                        >
                          ↓
                        </button>
                      </span>
                      <button
                        className="danger-text"
                        onClick={() => void remove(subtask)}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
                <form
                  className="subtask-create"
                  onSubmit={(event) => void addSubtask(event, assignment.id)}
                >
                  <input
                    name="title"
                    aria-label={`New subtask for ${assignment.title}`}
                    placeholder="Add a subtask"
                    required
                  />
                  <DatePicker
                    name="plannedDate"
                    label={`Planned date for ${assignment.title}`}
                  />
                  <input
                    name="estimate"
                    aria-label="Estimated minutes"
                    type="number"
                    min="0"
                    placeholder="Minutes"
                  />
                  <button>Add</button>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
