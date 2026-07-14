import { useCallback, useEffect, useMemo, useState } from "react";
import { assignmentApi } from "../assignments/api";
import { taskApi } from "../tasks/api";
import type { Task, TaskInput } from "../tasks/types";
import { formatMinutes, localDate } from "../today/planning";
import { mergeUpcomingItems } from "../upcoming/filtering";
import {
  addDays,
  addMonths,
  dayLoad,
  fromDateKey,
  monthGrid,
  weekDays,
} from "./calendar";
import { calendarApi } from "./api";
import { settingsApi, type Preferences } from "../settings/api";

type View = "month" | "week" | "day";
const fromTask = (task: Task, plannedDate: string | null): TaskInput => ({
  title: task.title,
  description: task.description,
  notes: task.notes,
  courseId: task.courseId,
  categoryId: task.categoryId,
  priority: task.priority,
  dueDate: task.dueDate,
  dueTime: task.dueTime,
  plannedDate,
  estimatedMinutes: task.estimatedMinutes,
  actualMinutes: task.actualMinutes,
});
const displayDate = (value: string, options: Intl.DateTimeFormatOptions) =>
  fromDateKey(value).toLocaleDateString(undefined, options);

export function CalendarPage() {
  const today = localDate();
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [capacity, setCapacity] = useState(240);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [weekStart, setWeekStart] =
    useState<Preferences["weekStartDay"]>("monday");
  const load = useCallback(async () => {
    try {
      const [workItems, assignments, settings, rows, preferences] =
        await Promise.all([
          taskApi.list(),
          assignmentApi.list(),
          calendarApi.getSettings(),
          calendarApi.listOverrides(),
          settingsApi.get(),
        ]);
      setTasks(mergeUpcomingItems(workItems, assignments));
      setCapacity(settings.dailyCapacityMinutes);
      setOverrides(
        Object.fromEntries(rows.map((row) => [row.date, row.capacityMinutes])),
      );
      setWeekStart(preferences.weekStartDay);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load calendar",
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
  const dates = useMemo(
    () =>
      view === "month"
        ? monthGrid(anchor, weekStart)
        : view === "week"
          ? weekDays(anchor, weekStart)
          : [anchor],
    [view, anchor, weekStart],
  );
  const unscheduled = tasks.filter(
    (task) =>
      task.completedAt === null &&
      task.plannedDate === null &&
      task.kind !== "assignment",
  );
  const selectedLoad = dayLoad(tasks, selected, capacity, overrides);
  async function reschedule(task: Task, date: string | null) {
    try {
      await taskApi.update(task.id, fromTask(task, date));
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not reschedule item",
      );
    }
  }
  async function saveDefault(value: number) {
    try {
      setCapacity(
        (await calendarApi.setDailyCapacity(value)).dailyCapacityMinutes,
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save capacity",
      );
    }
  }
  async function saveOverride(value: string) {
    try {
      await calendarApi.setOverride(
        selected,
        value === "" ? null : Number(value),
      );
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save override",
      );
    }
  }
  function move(direction: number) {
    setAnchor((current) =>
      view === "month"
        ? addMonths(current, direction)
        : addDays(current, direction * (view === "week" ? 7 : 1)),
    );
  }

  return (
    <section className="calendar-page" aria-labelledby="page-title">
      <header className="calendar-header">
        <div>
          <p className="eyebrow">Plan the work</p>
          <h1 id="page-title">Calendar</h1>
        </div>
        <div className="view-switch" aria-label="Calendar view">
          {(["day", "week", "month"] as View[]).map((option) => (
            <button
              className={view === option ? "active" : ""}
              key={option}
              onClick={() => setView(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </header>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <div className="calendar-toolbar">
        <button onClick={() => move(-1)} aria-label={`Previous ${view}`}>
          ←
        </button>
        <button
          onClick={() => {
            setAnchor(today);
            setSelected(today);
          }}
        >
          Today
        </button>
        <button onClick={() => move(1)} aria-label={`Next ${view}`}>
          →
        </button>
        <strong>
          {displayDate(anchor, {
            month: "long",
            year: "numeric",
            day: view === "day" ? "numeric" : undefined,
          })}
        </strong>
        <label>
          Daily capacity{" "}
          <input
            type="number"
            min="0"
            max="1440"
            value={capacity}
            onChange={(event) => setCapacity(Number(event.target.value))}
            onBlur={(event) => void saveDefault(Number(event.target.value))}
          />{" "}
          min
        </label>
      </div>
      {busy ? (
        <p>Loading calendar…</p>
      ) : (
        <div className={`calendar-grid ${view}`}>
          {view !== "day" &&
            (weekStart === "monday"
              ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
              : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
            ).map((day) => (
              <strong className="weekday" key={day}>
                {day}
              </strong>
            ))}
          {dates.map((date) => {
            const loadForDay = dayLoad(tasks, date, capacity, overrides);
            const outside =
              fromDateKey(date).getMonth() !== fromDateKey(anchor).getMonth();
            return (
              <button
                key={date}
                className={`calendar-day ${selected === date ? "selected" : ""} ${loadForDay.overloaded ? "overloaded" : ""} ${outside && view === "month" ? "outside" : ""}`}
                onClick={() => setSelected(date)}
              >
                <span className="day-number">
                  {displayDate(date, {
                    weekday: view === "day" ? "long" : undefined,
                    month: view === "day" ? "long" : undefined,
                    day: "numeric",
                  })}
                </span>
                <span className="load-label">
                  {formatMinutes(loadForDay.scheduledMinutes)} /{" "}
                  {formatMinutes(loadForDay.capacityMinutes)}
                  {loadForDay.unestimated > 0 && ` +${loadForDay.unestimated}?`}
                </span>
                <span className="calendar-events">
                  {loadForDay.planned
                    .slice(0, view === "month" ? 2 : 5)
                    .map((task) => (
                      <span className="planned-event" key={`p-${task.id}`}>
                        {task.title}
                      </span>
                    ))}
                  {loadForDay.deadlines.slice(0, 2).map((task) => (
                    <span className="deadline-event" key={`d-${task.id}`}>
                      Due: {task.title}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="calendar-details">
        <section>
          <h2>
            {displayDate(selected, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </h2>
          <p
            className={
              selectedLoad.overloaded ? "overload-warning" : "capacity-ok"
            }
          >
            {formatMinutes(selectedLoad.scheduledMinutes)} scheduled of{" "}
            {formatMinutes(selectedLoad.capacityMinutes)} capacity{" "}
            {selectedLoad.overloaded ? "— overloaded" : ""}
          </p>
          <label className="override-field">
            Capacity override{" "}
            <input
              type="number"
              min="0"
              max="1440"
              defaultValue={overrides[selected] ?? ""}
              key={selected}
              placeholder={`${capacity}`}
              onBlur={(event) => void saveOverride(event.target.value)}
            />{" "}
            minutes
          </label>
          <ul className="day-task-list">
            {selectedLoad.planned.map((task) => (
              <li key={task.id}>
                <span>{task.title}</span>
                <input
                  aria-label={`Reschedule ${task.title}`}
                  type="date"
                  value={task.plannedDate ?? ""}
                  onChange={(event) =>
                    void reschedule(task, event.target.value || null)
                  }
                />
              </li>
            ))}
          </ul>
        </section>
        <aside>
          <h2>
            Unscheduled work <span>{unscheduled.length}</span>
          </h2>
          {unscheduled.length === 0 ? (
            <p>Everything has a work date.</p>
          ) : (
            <ul className="unscheduled-list">
              {unscheduled.map((task) => (
                <li key={task.id}>
                  <span>{task.title}</span>
                  <button onClick={() => void reschedule(task, selected)}>
                    Plan for selected day
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  );
}
