import { command } from "../../lib/tauri/command";
import type { Assessment, AssessmentInput } from "./types";

export const assessmentApi = {
  list: () => command<Assessment[]>("list_assessments"),
  create: (input: AssessmentInput) =>
    command<Assessment>("create_assessment", { input }),
  delete: (id: number) => command<void>("delete_assessment", { id }),
};
