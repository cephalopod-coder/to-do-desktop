import { FormEvent, useCallback, useEffect, useState } from "react";
import { groupApi } from "./api";
import type { Category, Course } from "./types";
import { PreferencesPanel } from "../settings/PreferencesPanel";

export function GroupSettingsPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextCourses, nextCategories] = await Promise.all([
        groupApi.listCourses(),
        groupApi.listCategories(),
      ]);
      setCourses(nextCourses);
      setCategories(nextCategories);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load courses and categories",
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
      color: String(form.get("color") ?? "#FFCC00"),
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

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      name: String(form.get("name") ?? "").trim(),
      color: String(form.get("color") ?? "#FFCC00"),
    };
    try {
      if (editingCategory)
        await groupApi.updateCategory(editingCategory.id, input);
      else await groupApi.createCategory(input);
      setEditingCategory(null);
      event.currentTarget.reset();
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save category",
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
  async function removeCategory(category: Category) {
    if (
      !window.confirm(
        `Permanently delete “${category.name}”? Existing tasks will lose this category.`,
      )
    )
      return;
    try {
      await groupApi.deleteCategory(category.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete category",
      );
    }
  }

  return (
    <section className="settings-page" aria-labelledby="page-title">
      <p className="eyebrow">Organization</p>
      <h1 id="page-title">Settings</h1>
      <PreferencesPanel />
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <div className="settings-grid">
        <section className="settings-card">
          <h2>Courses</h2>
          <p>Archive finished courses to keep historical tasks intact.</p>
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
              defaultValue={editingCourse?.color ?? "#FFCC00"}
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
              <li
                key={course.id}
                className={course.isArchived ? "archived" : ""}
              >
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
        <section className="settings-card">
          <h2>Categories</h2>
          <p>Use one optional general category per task.</p>
          <form
            className="group-form category-form"
            onSubmit={(event) => void saveCategory(event)}
            key={editingCategory?.id ?? "new-category"}
          >
            <input
              name="name"
              aria-label="Category name"
              placeholder="Category name"
              defaultValue={editingCategory?.name ?? ""}
              required
              maxLength={100}
            />
            <input
              name="color"
              aria-label="Category colour"
              type="color"
              defaultValue={editingCategory?.color ?? "#FFCC00"}
            />
            <button className="primary" type="submit">
              {editingCategory ? "Update" : "Add"}
            </button>
            {editingCategory && (
              <button type="button" onClick={() => setEditingCategory(null)}>
                Cancel
              </button>
            )}
          </form>
          <ul className="group-list">
            {categories.map((category) => (
              <li
                key={category.id}
                className={category.isArchived ? "archived" : ""}
              >
                <span
                  className="color-dot"
                  style={{ background: category.color }}
                />
                <strong>{category.name}</strong>
                <button onClick={() => setEditingCategory(category)}>
                  Edit
                </button>
                <button
                  onClick={() =>
                    void groupApi
                      .archiveCategory(category.id, !category.isArchived)
                      .then(load)
                  }
                >
                  {category.isArchived ? "Restore" : "Archive"}
                </button>
                <button
                  className="danger-text"
                  onClick={() => void removeCategory(category)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
