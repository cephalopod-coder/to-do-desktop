import { FormEvent, useCallback, useEffect, useState } from "react";
import { groupApi } from "./api";
import type { Course } from "./types";

export function CoursePage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCourses(await groupApi.listCourses());
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load courses",
      );
    }
  }, []);

  useEffect(() => {
    // Loading local persistence is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      name: String(form.get("name") ?? "").trim(),
      color: String(form.get("color") ?? "#F4EFE4"),
      semester: String(form.get("semester") ?? "").trim() || null,
    };
    try {
      if (editingCourse) await groupApi.updateCourse(editingCourse.id, input);
      else await groupApi.createCourse(input);
      setEditingCourse(null);
      event.currentTarget.reset();
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save course",
      );
    }
  }

  async function removeCourse(course: Course) {
    if (
      !window.confirm(
        `Permanently delete “${course.name}”? Existing tasks will keep working but lose this course.`,
      )
    )
      return;
    try {
      await groupApi.deleteCourse(course.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete course",
      );
    }
  }

  return (
    <section className="courses-page" aria-labelledby="page-title">
      <p className="eyebrow">Organize your studies</p>
      <h1 id="page-title">Courses</h1>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <section className="settings-card courses-card">
        <h2>Course list</h2>
        <p>Archive finished courses to keep historical work intact.</p>
        <form
          className="group-form"
          onSubmit={(event) => void saveCourse(event)}
          key={editingCourse?.id ?? "new-course"}
        >
          <input
            name="name"
            aria-label="Course name"
            placeholder="Course name"
            defaultValue={editingCourse?.name ?? ""}
            required
            maxLength={100}
          />
          <input
            name="semester"
            aria-label="Semester"
            placeholder="Semester (optional)"
            defaultValue={editingCourse?.semester ?? ""}
          />
          <input
            name="color"
            aria-label="Course colour"
            type="color"
            defaultValue={editingCourse?.color ?? "#F4EFE4"}
          />
          <button className="primary" type="submit">
            {editingCourse ? "Update" : "Add"}
          </button>
          {editingCourse && (
            <button type="button" onClick={() => setEditingCourse(null)}>
              Cancel
            </button>
          )}
        </form>
        <ul className="group-list">
          {courses.map((course) => (
            <li key={course.id} className={course.isArchived ? "archived" : ""}>
              <span
                className="color-dot"
                style={{ background: course.color }}
              />
              <span>
                <strong>{course.name}</strong>
                {course.semester && <small>{course.semester}</small>}
              </span>
              <button onClick={() => setEditingCourse(course)}>Edit</button>
              <button
                onClick={() =>
                  void groupApi
                    .archiveCourse(course.id, !course.isArchived)
                    .then(load)
                }
              >
                {course.isArchived ? "Restore" : "Archive"}
              </button>
              <button
                className="danger-text"
                onClick={() => void removeCourse(course)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
