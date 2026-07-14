import { command } from "../../lib/tauri/command";
import type { Category, CategoryInput, Course, CourseInput } from "./types";

export const groupApi = {
  listCourses: () => command<Course[]>("list_courses"),
  createCourse: (input: CourseInput) =>
    command<Course>("create_course", { input }),
  updateCourse: (id: number, input: CourseInput) =>
    command<Course>("update_course", { id, input }),
  archiveCourse: (id: number, archived: boolean) =>
    command<Course>("set_course_archived", { id, archived }),
  deleteCourse: (id: number) => command<void>("delete_course", { id }),
  listCategories: () => command<Category[]>("list_categories"),
  createCategory: (input: CategoryInput) =>
    command<Category>("create_category", { input }),
  updateCategory: (id: number, input: CategoryInput) =>
    command<Category>("update_category", { id, input }),
  archiveCategory: (id: number, archived: boolean) =>
    command<Category>("set_category_archived", { id, archived }),
  deleteCategory: (id: number) => command<void>("delete_category", { id }),
};
