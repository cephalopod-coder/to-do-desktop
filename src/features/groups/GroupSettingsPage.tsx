import { FormEvent, useCallback, useEffect, useState } from "react";
import { groupApi } from "./api";
import type { Category } from "./types";
import { PreferencesPanel } from "../settings/PreferencesPanel";

export function GroupSettingsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCategories(await groupApi.listCategories());
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load categories",
      );
    }
  }, []);

  useEffect(() => {
    // Loading local persistence is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      name: String(form.get("name") ?? "").trim(),
      color: String(form.get("color") ?? "#F4EFE4"),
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
              defaultValue={editingCategory?.color ?? "#F4EFE4"}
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
