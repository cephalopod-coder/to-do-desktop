export type AssessmentType = "quiz" | "midterm" | "final";
export type DeliveryMode = "online" | "in_person";

export interface Assessment {
  id: number;
  courseId: number | null;
  assessmentType: AssessmentType;
  assessmentDate: string;
  assessmentTime: string;
  location: string;
  deliveryMode: DeliveryMode;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentInput {
  courseId: number | null;
  assessmentType: AssessmentType;
  assessmentDate: string;
  assessmentTime: string;
  location: string;
  deliveryMode: DeliveryMode;
}
