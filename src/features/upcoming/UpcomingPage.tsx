import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { assignmentApi } from "../assignments/api";
import { groupApi } from "../groups/api";
import type { Category, Course } from "../groups/types";
import { taskApi } from "../tasks/api";
import type { Task } from "../tasks/types";
import { localDate } from "../today/planning";
import {
  deadlineLabel,
  filterItems,
  mergeUpcomingItems,
  splitByDeadline,
  type CompletionFilter,
  type ItemTypeFilter,
} from "./filtering";

export function UpcomingPage() {
  const [items, setItems] = useState<Task[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [kind, setKind] = useState<ItemTypeFilter>("all");
  const [completion, setCompletion] = useState<CompletionFilter>("incomplete");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const today = localDate();

  const load = useCallback(async () => {
    try {
      const [workItems, assignments, nextCourses, nextCategories] =
        await Promise.all([
          taskApi.list(),
          assignmentApi.list(),
          groupApi.listCourses(),
          groupApi.listCategories(),
        ]);
      setItems(mergeUpcomingItems(workItems, assignments));
      setCourses(nextCourses);
      setCategories(nextCategories);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load upcoming work",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // Loading local persistence is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const filtered = useMemo(
    () => filterItems(items, { query, courseId, categoryId, kind, completion }),
    [items, query, courseId, categoryId, kind, completion],
  );
  const groups = splitByDeadline(filtered, today);
  async function toggle(item: Task) {
    try {
      await taskApi.complete(item.id, item.completedAt === null);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update item",
      );
    }
  }
  function focusFirstResult(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      document.querySelector<HTMLElement>("[data-upcoming-item]")?.focus();
    }
  }
  function moveResultFocus(event: React.KeyboardEvent<HTMLElement>) {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const results = [
      ...document.querySelectorAll<HTMLElement>("[data-upcoming-item]"),
    ];
    const current = results.indexOf(event.currentTarget);
    const change = event.key === "ArrowDown" ? 1 : -1;
    results[(current + change + results.length) % results.length]?.focus();
  }

  const courseName = (id: number | null) =>
    courses.find((course) => course.id === id)?.name;
  const categoryName = (id: number | null) =>
    categories.find((category) => category.id === id)?.name;
  const renderItems = (sectionItems: Task[]) => (
    <ul className="upcoming-list">
      {sectionItems.map((item) => (
        <li
          key={item.id}
          tabIndex={0}
          data-upcoming-item
          onKeyDown={moveResultFocus}
        >
          <input
            type="checkbox"
            checked={item.completedAt !== null}
            onChange={() => void toggle(item)}
            aria-label={`Complete ${item.title}`}
          />
          <div>
            <strong>{item.title}</strong>
            <span>
              {item.dueDate ?? "No deadline"} ·{" "}
              {deadlineLabel(item.dueDate, today)}
            </span>
          </div>
          <span className="item-kind">{item.kind}</span>
          <span className={`priority ${item.priority}`}>{item.priority}</span>
          <small>
            {[courseName(item.courseId), categoryName(item.categoryId)]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="upcoming-page" aria-labelledby="page-title">
      <p className="eyebrow">Review your workload</p>
      <h1 id="page-title">Upcoming</h1>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <div className="filter-panel">
        <label className="search-field">
          Search
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={focusFirstResult}
            placeholder="Search titles, descriptions, and notes"
          />
          <kbd>Ctrl+K</kbd>
        </label>
        <label>
          Course
          <select
            value={courseId ?? ""}
            onChange={(event) =>
              setCourseId(
                event.target.value ? Number(event.target.value) : null,
              )
            }
          >
            <option value="">All</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select
            value={categoryId ?? ""}
            onChange={(event) =>
              setCategoryId(
                event.target.value ? Number(event.target.value) : null,
              )
            }
          >
            <option value="">All</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as ItemTypeFilter)}
          >
            <option value="all">All</option>
            <option value="task">Tasks</option>
            <option value="assignment">Assignments</option>
            <option value="subtask">Subtasks</option>
          </select>
        </label>
        <label>
          Status
          <select
            value={completion}
            onChange={(event) =>
              setCompletion(event.target.value as CompletionFilter)
            }
          >
            <option value="incomplete">Incomplete</option>
            <option value="complete">Complete</option>
            <option value="all">All</option>
          </select>
        </label>
      </div>
      {busy ? (
        <p>Loading upcoming work…</p>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h2>No matching work</h2>
          <p>Try clearing a filter or enjoy the open schedule.</p>
        </div>
      ) : (
        <div className="upcoming-sections">
          {groups.overdue.length > 0 && (
            <section>
              <h2>
                Overdue <span>{groups.overdue.length}</span>
              </h2>
              {renderItems(groups.overdue)}
            </section>
          )}
          {groups.upcoming.length > 0 && (
            <section>
              <h2>
                Upcoming <span>{groups.upcoming.length}</span>
              </h2>
              {renderItems(groups.upcoming)}
            </section>
          )}
          {groups.noDeadline.length > 0 && (
            <section>
              <h2>
                No deadline <span>{groups.noDeadline.length}</span>
              </h2>
              {renderItems(groups.noDeadline)}
            </section>
          )}
        </div>
      )}
    </section>
  );
}
