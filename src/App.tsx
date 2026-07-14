import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { TaskPage } from "./features/tasks/TaskPage";
import { GroupSettingsPage } from "./features/groups/GroupSettingsPage";
import { AssignmentPage } from "./features/assignments/AssignmentPage";
import { UpcomingPage } from "./features/upcoming/UpcomingPage";
import { CalendarPage } from "./features/calendar/CalendarPage";
import { applyTheme, settingsApi } from "./features/settings/api";
import "./App.css";

const sections: ReadonlyArray<{
  path: string;
  label: string;
  shortcut?: string;
}> = [
  { path: "/today", label: "Today", shortcut: "Ctrl+1" },
  { path: "/assignments", label: "Assignments" },
  { path: "/calendar", label: "Calendar", shortcut: "Ctrl+2" },
  { path: "/upcoming", label: "Upcoming", shortcut: "Ctrl+3" },
  { path: "/settings", label: "Settings" },
];

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="placeholder" aria-labelledby="page-title">
      <p className="eyebrow">Milestone 0</p>
      <h1 id="page-title">{title}</h1>
      <p>
        This workspace is ready. Feature implementation begins in the next
        milestone.
      </p>
    </section>
  );
}

function TitleBar() {
  const window = getCurrentWindow();
  return (
    <header className="title-bar" data-tauri-drag-region>
      <div className="window-controls">
        <button
          aria-label="Minimize window"
          onClick={() => void window.minimize()}
        >
          −
        </button>
        <button
          className="close-window"
          aria-label="Close window"
          onClick={() => void window.close()}
        >
          ×
        </button>
      </div>
    </header>
  );
}

export default function App() {
  const navigate = useNavigate();
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!event.ctrlKey) return;
      const paths: Record<string, string> = {
        "1": "/today",
        "2": "/calendar",
        "3": "/upcoming",
      };
      const path = paths[event.key];
      if (path) {
        event.preventDefault();
        navigate(path);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [navigate]);
  useEffect(() => {
    void settingsApi
      .get()
      .then((preferences) => applyTheme(preferences.theme))
      .catch(() => applyTheme("system"));
  }, []);
  return (
    <div className="window-shell">
      <TitleBar />
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">TO-DO</div>
          <nav aria-label="Primary navigation">
            {sections.map(({ path, label, shortcut }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
              >
                <span>{label}</span>
                {shortcut && <kbd>{shortcut}</kbd>}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<TaskPage />} />
            <Route path="/assignments" element={<AssignmentPage />} />
            <Route path="/upcoming" element={<UpcomingPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings" element={<GroupSettingsPage />} />
            {sections
              .filter(
                ({ path }) =>
                  path !== "/today" &&
                  path !== "/settings" &&
                  path !== "/assignments" &&
                  path !== "/upcoming" &&
                  path !== "/calendar",
              )
              .map(({ path, label }) => (
                <Route
                  key={path}
                  path={path}
                  element={<PlaceholderPage title={label} />}
                />
              ))}
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
