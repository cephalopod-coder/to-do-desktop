import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { TaskPage } from "./features/tasks/TaskPage";
import { GroupSettingsPage } from "./features/groups/GroupSettingsPage";
import { CoursePage } from "./features/groups/CoursePage";
import { TestsPage } from "./features/assessments/TestsPage";
import { MeetingsPage } from "./features/meetings/MeetingsPage";
import { AssignmentPage } from "./features/assignments/AssignmentPage";
import { UpcomingPage } from "./features/upcoming/UpcomingPage";
import { CalendarPage } from "./features/calendar/CalendarPage";
import { applyTheme, settingsApi } from "./features/settings/api";
import "./App.css";

const sections: ReadonlyArray<{
  path: string;
  label: string;
}> = [
  { path: "/today", label: "Today" },
  { path: "/assignments", label: "Assignments" },
  { path: "/tests", label: "Tests" },
  { path: "/meetings", label: "Meetings" },
  { path: "/courses", label: "Courses" },
  { path: "/calendar", label: "Calendar" },
  { path: "/upcoming", label: "Upcoming" },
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
            {sections.map(({ path, label }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
              >
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<TaskPage />} />
            <Route path="/assignments" element={<AssignmentPage />} />
            <Route path="/tests" element={<TestsPage />} />
            <Route path="/meetings" element={<MeetingsPage />} />
            <Route path="/courses" element={<CoursePage />} />
            <Route path="/upcoming" element={<UpcomingPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings" element={<GroupSettingsPage />} />
            {sections
              .filter(
                ({ path }) =>
                  path !== "/today" &&
                  path !== "/settings" &&
                  path !== "/assignments" &&
                  path !== "/tests" &&
                  path !== "/meetings" &&
                  path !== "/courses" &&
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
