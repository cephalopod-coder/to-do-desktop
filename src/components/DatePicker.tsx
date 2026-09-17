import { useEffect, useRef, useState } from "react";
import {
  addMonths,
  fromDateKey,
  monthGrid,
  toDateKey,
} from "../features/calendar/calendar";
import { localDate } from "../features/today/planning";

interface DatePickerProps {
  name: string;
  label: string;
  initialValue?: string | null;
  onChange?: (value: string | null) => void;
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function displayDate(value: string): string {
  return fromDateKey(value).toLocaleDateString(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

export function DatePicker({
  name,
  label,
  initialValue = null,
  onChange,
}: DatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initialValue ?? "");
  const [visibleMonth, setVisibleMonth] = useState(initialValue ?? localDate());

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const reset = () => {
      setValue(initialValue ?? "");
      setVisibleMonth(initialValue ?? localDate());
      setOpen(false);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [initialValue]);

  const month = fromDateKey(visibleMonth);
  const currentMonth = month.getMonth();
  const dates = monthGrid(visibleMonth);

  return (
    <div className="date-picker" ref={rootRef}>
      <input type="hidden" name={name} value={value} readOnly />
      <button
        className="date-picker-trigger"
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {value ? displayDate(value) : "View calendar"}
      </button>
      {open && (
        <div className="date-picker-popover" role="dialog" aria-label={label}>
          <header>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, -1))}
            >
              ←
            </button>
            <strong>
              {month.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </strong>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, 1))}
            >
              →
            </button>
          </header>
          <div className="date-picker-grid">
            {weekdays.map((weekday) => (
              <span className="date-picker-weekday" key={weekday}>
                {weekday}
              </span>
            ))}
            {dates.map((date) => {
              const calendarDate = fromDateKey(date);
              const outside = calendarDate.getMonth() !== currentMonth;
              return (
                <button
                  type="button"
                  className={`date-picker-day ${outside ? "outside" : ""} ${value === date ? "selected" : ""}`}
                  aria-label={calendarDate.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  key={date}
                  onClick={() => {
                    setValue(toDateKey(calendarDate));
                    setVisibleMonth(date);
                    setOpen(false);
                    onChange?.(date);
                  }}
                >
                  {calendarDate.getDate()}
                </button>
              );
            })}
          </div>
          {value && (
            <button
              className="date-picker-clear"
              type="button"
              onClick={() => {
                setValue("");
                setOpen(false);
                onChange?.(null);
              }}
            >
              Clear date
            </button>
          )}
        </div>
      )}
    </div>
  );
}
