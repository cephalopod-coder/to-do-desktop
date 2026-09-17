ALTER TABLE assessments RENAME TO assessments_v2;

CREATE TABLE assessments (
    id INTEGER PRIMARY KEY,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('quiz', 'midterm', 'final')),
    assessment_date TEXT NOT NULL,
    assessment_time TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('online', 'in_person')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO assessments (
    id, course_id, assessment_type, assessment_date, assessment_time,
    delivery_mode, created_at, updated_at
)
SELECT
    id, course_id, assessment_type, assessment_date, assessment_time,
    delivery_mode, created_at, updated_at
FROM assessments_v2;

DROP TABLE assessments_v2;

CREATE INDEX assessments_date_time ON assessments(assessment_date, assessment_time);
CREATE INDEX assessments_course_date ON assessments(course_id, assessment_date);

CREATE TABLE meetings (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    meeting_date TEXT NOT NULL,
    meeting_time TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX meetings_date_time ON meetings(meeting_date, meeting_time);
CREATE INDEX meetings_course_date ON meetings(course_id, meeting_date);
