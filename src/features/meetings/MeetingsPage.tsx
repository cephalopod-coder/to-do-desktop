import { FormEvent, useCallback, useEffect, useState } from "react";
import { groupApi } from "../groups/api";
import type { Course } from "../groups/types";
import { meetingApi } from "./api";
import type { Meeting, MeetingInput } from "./types";
import { DatePicker } from "../../components/DatePicker";

export function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    try {
      const [nextMeetings, nextCourses] = await Promise.all([
        meetingApi.list(),
        groupApi.listCourses(),
      ]);
      setMeetings(nextMeetings);
      setCourses(nextCourses);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load meetings",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // Loading local persistence is the external synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function addMeeting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const input: MeetingInput = {
      name: String(data.get("name") ?? "").trim(),
      courseId: data.get("courseId") ? Number(data.get("courseId")) : null,
      meetingDate: String(data.get("meetingDate") ?? ""),
      meetingTime: String(data.get("meetingTime") ?? ""),
    };
    try {
      await meetingApi.create(input);
      form.reset();
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not add meeting",
      );
    }
  }

  async function remove(meeting: Meeting) {
    if (!window.confirm(`Delete “${meeting.name}”?`)) return;
    try {
      await meetingApi.delete(meeting.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete meeting",
      );
    }
  }

  const courseName = (courseId: number | null) =>
    courses.find((course) => course.id === courseId)?.name ?? "No course";

  return (
    <section className="meetings-page" aria-labelledby="page-title">
      <p className="eyebrow">Keep appointments together</p>
      <h1 id="page-title">Meetings</h1>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <form
        className="meeting-create"
        onSubmit={(event) => void addMeeting(event)}
      >
        <input
          name="name"
          aria-label="Meeting name"
          placeholder="Meeting name"
          required
          maxLength={200}
        />
        <select name="courseId" aria-label="Meeting course" defaultValue="">
          <option value="">No course</option>
          {courses
            .filter((course) => !course.isArchived)
            .map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
        </select>
        <DatePicker name="meetingDate" label="Meeting date" />
        <input
          name="meetingTime"
          aria-label="Meeting time"
          type="time"
          required
        />
        <button className="primary">Add meeting</button>
      </form>
      {busy ? (
        <p>Loading meetings…</p>
      ) : meetings.length === 0 ? (
        <div className="empty-state">
          <h2>No meetings yet</h2>
          <p>Add a meeting to keep its date and time close at hand.</p>
        </div>
      ) : (
        <div className="meeting-list">
          {meetings.map((meeting) => (
            <article className="meeting-card" key={meeting.id}>
              <div>
                <h2>{meeting.name}</h2>
                <p>{courseName(meeting.courseId)}</p>
              </div>
              <div className="meeting-meta">
                <strong>{meeting.meetingDate}</strong>
                <span>{meeting.meetingTime}</span>
              </div>
              <button
                className="danger-text"
                onClick={() => void remove(meeting)}
              >
                Delete
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
