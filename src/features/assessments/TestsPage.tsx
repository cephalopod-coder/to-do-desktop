import { FormEvent, useCallback, useEffect, useState } from "react";
import { groupApi } from "../groups/api";
import type { Course } from "../groups/types";
import { assessmentApi } from "./api";
import type { Assessment, AssessmentInput } from "./types";
import { DatePicker } from "../../components/DatePicker";

const typeLabel: Record<Assessment["assessmentType"], string> = {
  quiz: "Quiz",
  midterm: "Midterm",
  final: "Final",
};

const modeLabel: Record<Assessment["deliveryMode"], string> = {
  online: "Online",
  in_person: "In person",
};

export function TestsPage() {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    try {
      const [nextAssessments, nextCourses] = await Promise.all([
        assessmentApi.list(),
        groupApi.listCourses(),
      ]);
      setAssessments(nextAssessments);
      setCourses(nextCourses);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load tests",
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

  async function addAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const input: AssessmentInput = {
      courseId: data.get("courseId") ? Number(data.get("courseId")) : null,
      assessmentType: String(
        data.get("assessmentType"),
      ) as AssessmentInput["assessmentType"],
      assessmentDate: String(data.get("assessmentDate") ?? ""),
      assessmentTime: String(data.get("assessmentTime") ?? ""),
      location: String(data.get("location") ?? "").trim(),
      deliveryMode: String(
        data.get("deliveryMode"),
      ) as AssessmentInput["deliveryMode"],
    };
    try {
      await assessmentApi.create(input);
      form.reset();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add test");
    }
  }

  async function remove(assessment: Assessment) {
    if (
      !window.confirm(
        `Delete this ${typeLabel[assessment.assessmentType].toLowerCase()}?`,
      )
    )
      return;
    try {
      await assessmentApi.delete(assessment.id);
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not delete test",
      );
    }
  }

  const courseName = (courseId: number | null) =>
    courses.find((course) => course.id === courseId)?.name ?? "No course";

  return (
    <section className="tests-page" aria-labelledby="page-title">
      <p className="eyebrow">Prepare for what is next</p>
      <h1 id="page-title">Tests</h1>
      {error && (
        <div className="error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <form
        className="test-create"
        onSubmit={(event) => void addAssessment(event)}
      >
        <select name="courseId" aria-label="Test course" defaultValue="">
          <option value="">No course</option>
          {courses
            .filter((course) => !course.isArchived)
            .map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
        </select>
        <select
          name="assessmentType"
          aria-label="Test type"
          defaultValue="quiz"
        >
          <option value="quiz">Quiz</option>
          <option value="midterm">Midterm</option>
          <option value="final">Final</option>
        </select>
        <DatePicker name="assessmentDate" label="Test date" />
        <input
          name="assessmentTime"
          aria-label="Test time"
          type="time"
          required
        />
        <input
          name="location"
          aria-label="Test location"
          placeholder="Location"
          required
          maxLength={200}
        />
        <select
          name="deliveryMode"
          aria-label="Test delivery mode"
          defaultValue="in_person"
        >
          <option value="in_person">In person</option>
          <option value="online">Online</option>
        </select>
        <button className="primary">Add test</button>
      </form>
      {busy ? (
        <p>Loading tests…</p>
      ) : assessments.length === 0 ? (
        <div className="empty-state">
          <h2>No tests yet</h2>
          <p>Add a quiz, midterm, or final to keep its details in one place.</p>
        </div>
      ) : (
        <div className="test-list">
          {assessments.map((assessment) => (
            <article className="test-card" key={assessment.id}>
              <div>
                <span className="item-kind">
                  {typeLabel[assessment.assessmentType]}
                </span>
                <h2>{courseName(assessment.courseId)}</h2>
                <p>{assessment.location}</p>
              </div>
              <div className="test-meta">
                <strong>{assessment.assessmentDate}</strong>
                <span>{assessment.assessmentTime}</span>
                <span>{modeLabel[assessment.deliveryMode]}</span>
              </div>
              <button
                className="danger-text"
                onClick={() => void remove(assessment)}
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
