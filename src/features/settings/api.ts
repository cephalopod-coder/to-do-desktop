import { open, save } from "@tauri-apps/plugin-dialog";
import { command } from "../../lib/tauri/command";

export interface Preferences {
  theme: "light" | "dark" | "system";
  defaultTaskMinutes: number;
  weekStartDay: "monday" | "sunday";
  notificationsEnabled: boolean;
}

export const settingsApi = {
  get: () => command<Preferences>("get_preferences"),
  set: (preferences: Preferences) =>
    command<Preferences>("set_preferences", { preferences }),
  async backup() {
    const path = await save({
      defaultPath: "study-plan-backup.sqlite",
      filters: [{ name: "Study Plan backup", extensions: ["sqlite"] }],
    });
    if (path) await command<void>("export_backup", { path });
    return path;
  },
  async restore() {
    const path = await open({
      multiple: false,
      filters: [{ name: "Study Plan backup", extensions: ["sqlite", "db"] }],
    });
    if (!path || Array.isArray(path)) return null;
    return command<string>("import_backup", { path });
  },
  async exportCsv() {
    const path = await save({
      defaultPath: "study-plan-items.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (path) await command<void>("export_csv", { path });
    return path;
  },
};

export function applyTheme(theme: Preferences["theme"]) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
