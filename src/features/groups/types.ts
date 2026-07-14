export interface Course {
  id: number;
  name: string;
  color: string;
  semester: string | null;
  isArchived: boolean;
}
export interface Category {
  id: number;
  name: string;
  color: string;
  isArchived: boolean;
}
export interface CourseInput {
  name: string;
  color: string;
  semester: string | null;
}
export interface CategoryInput {
  name: string;
  color: string;
}
