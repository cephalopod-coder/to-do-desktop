CREATE TABLE assessments (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('quiz', 'midterm', 'final')),
    assessment_date TEXT NOT NULL,
    assessment_time TEXT NOT NULL,
    delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('online', 'in_person')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX assessments_date_time ON assessments(assessment_date, assessment_time);
CREATE INDEX assessments_course_date ON assessments(course_id, assessment_date);
