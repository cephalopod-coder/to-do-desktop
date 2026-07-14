import { FormEvent, useEffect, useState } from "react";
import { applyTheme, settingsApi, type Preferences } from "./api";

const defaults: Preferences = {
  theme: "system",
  defaultTaskMinutes: 30,
  weekStartDay: "monday",
  notificationsEnabled: false,
};

export function PreferencesPanel() {
  const [preferences, setPreferences] = useState(defaults);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void settingsApi
      .get()
      .then((value) => {
        setPreferences(value);
        applyTheme(value.theme);
      })
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load preferences",
        ),
      );
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const saved = await settingsApi.set(preferences);
      setPreferences(saved);
      applyTheme(saved.theme);
      setMessage("Preferences saved.");
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save preferences",
      );
    }
  }
  async function backup() {
    try {
      if (await settingsApi.backup()) setMessage("Backup exported.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not export backup",
      );
    }
  }
  async function restore() {
    if (
      !window.confirm(
        "Restore this backup? Current data will be preserved in an automatic safety backup, then replaced.",
      )
    )
      return;
    try {
      const safety = await settingsApi.restore();
      if (safety)
        setMessage(
          `Backup restored. Safety copy: ${safety}. Restart the app if a view does not refresh immediately.`,
        );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not restore backup",
      );
    }
  }
  async function exportCsv() {
    try {
      if (await settingsApi.exportCsv()) setMessage("CSV exported.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not export CSV",
      );
    }
  }

  return (
    <>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      {message && (
        <div className="success" role="status">
          {message}
          <button aria-label="Dismiss message" onClick={() => setMessage(null)}>
            ×
          </button>
        </div>
      )}
      <div className="preferences-grid">
        <section className="settings-card">
          <h2>Preferences</h2>
          <form
            className="preferences-form"
            onSubmit={(event) => void save(event)}
          >
            <label>
              Theme
              <select
                value={preferences.theme}
                onChange={(event) => {
                  const theme = event.target.value as Preferences["theme"];
                  setPreferences({ ...preferences, theme });
                  applyTheme(theme);
                }}
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>
              Default task duration
              <input
                type="number"
                min="0"
                max="1440"
                value={preferences.defaultTaskMinutes}
                onChange={(event) =>
                  setPreferences({
                    ...preferences,
                    defaultTaskMinutes: Number(event.target.value),
                  })
                }
              />{" "}
              minutes
            </label>
            <label>
              Week starts
              <select
                value={preferences.weekStartDay}
                onChange={(event) =>
                  setPreferences({
                    ...preferences,
                    weekStartDay: event.target
                      .value as Preferences["weekStartDay"],
                  })
                }
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </select>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={preferences.notificationsEnabled}
                onChange={(event) =>
                  setPreferences({
                    ...preferences,
                    notificationsEnabled: event.target.checked,
                  })
                }
              />{" "}
              Enable notifications when notification support is installed
            </label>
            <button className="primary">Save preferences</button>
          </form>
        </section>
        <section className="settings-card">
          <h2>Data</h2>
          <p>
            Backups contain all local application data. Restore validates the
            file and creates a safety copy first.
          </p>
          <div className="data-actions">
            <button onClick={() => void backup()}>Export backup</button>
            <button onClick={() => void restore()}>Restore backup</button>
            <button onClick={() => void exportCsv()}>Export CSV</button>
          </div>
        </section>
      </div>
    </>
  );
}
