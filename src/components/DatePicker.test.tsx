import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DatePicker } from "./DatePicker";

describe("DatePicker", () => {
  it("closes immediately when clicking outside the calendar", () => {
    render(
      <>
        <DatePicker name="date" label="Choose date" />
        <button>Outside</button>
      </>,
    );

    const trigger = screen.getByRole("button", { name: "Choose date" });
    expect(trigger).toHaveTextContent("View calendar");
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Choose date" })).toBeVisible();

    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    expect(
      screen.queryByRole("dialog", { name: "Choose date" }),
    ).not.toBeInTheDocument();
  });

  it("preserves an existing date when editing", () => {
    render(
      <form data-testid="form">
        <DatePicker name="date" label="Choose date" initialValue="2026-09-16" />
      </form>,
    );

    const form = screen.getByTestId("form") as HTMLFormElement;
    expect(
      within(form).getByRole("button", { name: "Choose date" }),
    ).toHaveTextContent("09/16/2026");
    expect(new FormData(form).get("date")).toBe("2026-09-16");
  });
});
