export interface Meeting {
  id: number;
  name: string;
  courseId: number | null;
  meetingDate: string;
  meetingTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingInput {
  name: string;
  courseId: number | null;
  meetingDate: string;
  meetingTime: string;
}
