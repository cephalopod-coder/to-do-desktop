import { command } from "../../lib/tauri/command";

export interface PlanningSettings {
  dailyCapacityMinutes: number;
}
export interface CapacityOverride {
  date: string;
  capacityMinutes: number;
}

export const calendarApi = {
  getSettings: () => command<PlanningSettings>("get_planning_settings"),
  setDailyCapacity: (minutes: number) =>
    command<PlanningSettings>("set_daily_capacity", { minutes }),
  listOverrides: () => command<CapacityOverride[]>("list_capacity_overrides"),
  setOverride: (date: string, minutes: number | null) =>
    command<void>("set_capacity_override", { date, minutes }),
};
