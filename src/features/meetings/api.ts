import { command } from "../../lib/tauri/command";
import type { Meeting, MeetingInput } from "./types";

export const meetingApi = {
  list: () => command<Meeting[]>("list_meetings"),
  create: (input: MeetingInput) =>
    command<Meeting>("create_meeting", { input }),
  delete: (id: number) => command<void>("delete_meeting", { id }),
};
