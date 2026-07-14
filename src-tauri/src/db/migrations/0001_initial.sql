PRAGMA foreign_keys = ON;

CREATE TABLE courses (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE,
    color TEXT NOT NULL,
    semester TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX courses_active_name_unique
ON courses(name) WHERE is_archived = 0;

CREATE TABLE categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE,
    color TEXT NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX categories_active_name_unique
ON categories(name) WHERE is_archived = 0;

CREATE TABLE items (
    id INTEGER PRIMARY KEY,
    parent_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('task', 'assignment', 'subtask')),
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT,
    notes TEXT,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    due_date TEXT,
    due_time TEXT,
    planned_date TEXT,
    estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
    actual_minutes INTEGER CHECK (actual_minutes IS NULL OR actual_minutes >= 0),
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sort_order INTEGER NOT NULL DEFAULT 0,
    CHECK (due_time IS NULL OR due_date IS NOT NULL),
    CHECK ((kind = 'subtask' AND parent_id IS NOT NULL) OR (kind != 'subtask' AND parent_id IS NULL))
);

CREATE INDEX items_planned_date_completion ON items(planned_date, completed_at);
CREATE INDEX items_due_date_completion ON items(due_date, completed_at);
CREATE INDEX items_parent_order ON items(parent_id, sort_order);
CREATE INDEX items_course_completion ON items(course_id, completed_at);
CREATE INDEX items_category_completion ON items(category_id, completed_at);
CREATE INDEX items_kind_completion ON items(kind, completed_at);

CREATE TRIGGER validate_subtask_parent_insert
BEFORE INSERT ON items WHEN NEW.kind = 'subtask'
BEGIN
    SELECT CASE WHEN NOT EXISTS (
        SELECT 1 FROM items WHERE id = NEW.parent_id AND kind = 'assignment'
    ) THEN RAISE(ABORT, 'subtask parent must be an assignment') END;
END;

CREATE TRIGGER validate_subtask_parent_update
BEFORE UPDATE OF parent_id, kind ON items WHEN NEW.kind = 'subtask'
BEGIN
    SELECT CASE WHEN NOT EXISTS (
        SELECT 1 FROM items WHERE id = NEW.parent_id AND kind = 'assignment'
    ) THEN RAISE(ABORT, 'subtask parent must be an assignment') END;
END;

CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE daily_capacity_overrides (
    date TEXT PRIMARY KEY,
    capacity_minutes INTEGER NOT NULL CHECK (capacity_minutes >= 0)
);
