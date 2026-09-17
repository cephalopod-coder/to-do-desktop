import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn((command: string) =>
    Promise.resolve(
      command === "get_planning_settings"
        ? { dailyCapacityMinutes: 240 }
        : command === "get_preferences"
          ? {
              theme: "system",
              defaultTaskMinutes: 30,
              weekStartDay: "monday",
              notificationsEnabled: false,
            }
          : [],
    ),
  ),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ minimize: vi.fn(), close: vi.fn() }),
}));

describe("application shell", () => {
  it("opens the Today route", () => {
    render(
      <MemoryRouter initialEntries={["/today"]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Primary navigation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tests" })).toHaveAttribute(
      "href",
      "/tests",
    );
  });
});
