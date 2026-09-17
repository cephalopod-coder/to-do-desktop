# Local-First Student Productivity App — Implementation Plan

## Status

Approved on 2026-07-11. Milestones 0 through 6 are complete. Milestone 7 has passed automated release qualification and awaits the documented manual acceptance test.

## Product Goals and Boundaries

Build a clean, practical desktop application that helps one university student track tasks and assignments, decide what to work on next, and balance scheduled work against daily capacity.

The application is local-first and works offline. It has no accounts, cloud backend, external server, paid services, telemetry, or AI/LLM features.

## Version 1 Scope

- Today dashboard: planned, overdue, upcoming, remaining workload, and a recommended next task
- Task CRUD with separate deadline and work date, priority, estimates, actual duration, course, category, description, and notes
- Assignments containing subtasks, with derived progress and remaining time
- Tests with course, date, time, location, assessment type, and delivery mode
- Meetings with name, date, time, and an optional course
- Course and general-category management
- Day, week, and month calendar views
- Upcoming view, search, and filters
- Transparent deterministic task recommendations
- Unscheduled work and rescheduling
- Simple quick-add and a complete task form
- Settings
- SQLite migrations, backup, restore, and CSV export

## Approved Architecture

```text
React screens and components
        ↓
Feature hooks and application services
        ↓
Typed Tauri command client
        ↓
Rust commands, validation, and services
        ↓
Rust repositories
        ↓
SQLite
```

React owns presentation and interaction. Rust owns persistence, transactions, backup, export, and filesystem operations. Repository modules own SQL; React components must not issue SQL. Pure business rules should be isolated from React, Tauri, and SQLite for direct testing.

## Technology and Dependency Policy

- Tauri 2, React, Vite, and strict TypeScript
- Rust and SQLite through `rusqlite`, using bundled SQLite where practical
- npm package manager
- React Router, Zod, and `date-fns` when their milestones need them
- `serde`, `serde_json`, and `thiserror` in Rust
- Vitest, React Testing Library, and Rust's test framework

Do not add a dependency unless it provides concrete value that is unreasonable to reproduce clearly with the existing stack. Evaluate calendar libraries during the calendar milestone for maintenance, licensing, accessibility, bundle size, and complexity removed. Avoid a global state library initially.

## Project Structure

```text
src/
  app/                 # shell, routes, providers
  components/          # reusable UI
  features/            # tasks, today, assignments, calendar, upcoming, settings
  lib/                 # dates, validation, typed Tauri client
  styles/
  types/
src-tauri/src/
  commands/
  db/migrations/
  db/repositories/
  domain/
  services/
  error.rs
  lib.rs
  main.rs
tests/integration/
```

Add folders when they gain contents; do not create empty architecture ceremony.

## Data and Time Conventions

- Local dates: `TEXT` as `YYYY-MM-DD`
- Optional wall-clock times: `TEXT` as `HH:MM`
- Audit timestamps: UTC ISO-8601 text
- Durations and capacities: non-negative integer minutes
- Booleans: constrained SQLite integers
- Due dates and planned work dates are distinct
- Due time requires a due date
- Completion uses a nullable timestamp, not a duplicate flag

## Initial SQLite Data Model

### `courses`

`id`, `name`, `color`, optional `semester`, `is_archived`, `created_at`, `updated_at`.

### `categories`

`id`, `name`, `color`, `is_archived`, `created_at`, `updated_at`.

A task has zero or one course and independently zero or one general category. Archived records remain attached to history but are hidden from normal creation choices. Active names are unique case-insensitively within each table.

### `items`

```text
id                    INTEGER PRIMARY KEY
parent_id             INTEGER REFERENCES items(id) ON DELETE CASCADE
kind                  TEXT CHECK IN ('task', 'assignment', 'subtask')
title                 TEXT NOT NULL
description           TEXT
notes                 TEXT
course_id             INTEGER REFERENCES courses(id) ON DELETE SET NULL
category_id           INTEGER REFERENCES categories(id) ON DELETE SET NULL
priority              TEXT CHECK IN ('low', 'medium', 'high')
due_date              TEXT
due_time              TEXT
planned_date          TEXT
estimated_minutes     INTEGER
actual_minutes        INTEGER
completed_at          TEXT
created_at            TEXT NOT NULL
updated_at            TEXT NOT NULL
sort_order            INTEGER NOT NULL DEFAULT 0
```

Only subtasks have a parent, and that parent must be an assignment. Estimates are non-negative. Assignment deletion cascades to subtasks only after UI confirmation. Progress is completed subtasks divided by total subtasks. Remaining time is incomplete subtask estimates, falling back to the assignment estimate when it has no subtasks.

Indexes cover planned date, due date, parent/order, course, category, kind, and completion state.

### `settings`

Key, validated JSON value, and update timestamp. Initial settings cover theme, default duration, default daily capacity, week start, and notification preferences.

### `assessments`

Tests are stored separately from schedulable work items with an optional course, local date and time, typed location, quiz/midterm/final type, and online/in-person delivery mode. Meetings have a name, local date and time, and optional course.

### `daily_capacity_overrides`

Local date primary key and a non-negative capacity in minutes.

Start with ordinary case-insensitive search. Add full-text search only if realistic data demonstrates a need.

## Business Rules

Scheduled workload sums estimates for incomplete items on a date. A day is overloaded above its override or default capacity. Unestimated work is shown separately rather than counted as zero. Items without planned dates are unscheduled.

Each V1 item has at most one work date. Multi-day work is represented through assignment subtasks. A future `work_blocks` table may split one item across dates.

Recommendation candidates are incomplete standalone tasks, subtasks, and assignments without incomplete subtasks. Named, tested weights consider overdue status, deadline urgency, priority, planned/missed date, duration fit, and progress. Short tasks must not starve longer important work. Scores are derived, not stored, and every result includes human-readable contributing reasons.

## Milestones

Every milestone ends with a runnable application and passing relevant checks.

### Milestone 0 — Tooling and shell

Scaffold Tauri/React, strict TypeScript, navigation placeholders, formatting, linting, tests, CI, README, and `.gitignore`. Acceptance: the desktop opens, routes are reachable, and local/CI checks pass.

### Milestone 1 — Persistence and basic tasks

Add migrations, Rust repositories, typed commands, task CRUD, the complete form, course/category CRUD and archiving, validation, and useful errors. Acceptance: data survives restarts and repository/migration tests pass.

### Milestone 2 — Today and quick add

Add planned, overdue, upcoming and workload summaries; title-first quick add; and deterministic recommendation with explanation. Acceptance: Today is useful for daily work and boundary calculations are tested.

### Milestone 3 — Assignments and subtasks

Add assignment/subtask CRUD, ordering, progress, remaining time, daily planning, and safe cascade UI. Acceptance: work can be divided across days and derived values update correctly.

### Milestone 4 — Upcoming, search, and filters

Add upcoming/overdue lists, days remaining, text search, and course/category/type/completion filters. Acceptance: filters combine consistently with clear empty states.

### Milestone 5 — Calendar and planning

Add month, then week/day views; distinct work/deadline styling; accessible rescheduling; and unscheduled work. Acceptance: views agree and rescheduling works without drag-and-drop.

### Milestone 6 — Settings and data portability

Add settings, atomic backup, validated restore with safety backup, CSV export, and data-location documentation. Acceptance: backup round-trips, invalid imports preserve live data, and CSV opens in common spreadsheets.

### Milestone 7 — Release hardening

Add command/SQLite integration tests, accessibility and keyboard audit, state audit, migration upgrade tests, Linux packaging, final documentation, screenshots, and realistic-data performance review. Acceptance: an installable V1 candidate passes automated and manual smoke checks.

## Test and Data Safety Strategy

Use pure tests for dates, workload, progress, time, and recommendations; component tests for forms and keyboard behavior; Rust tests for validation/services; and temporary SQLite databases for repositories and migrations. Inject the current time in tests.

Run migrations transactionally. Never alter a shipped migration. Back up active SQLite safely, version backup formats, validate before restore, create a safety backup, and replace data atomically where possible.

## Deferred Features

- Natural-language quick-add parsing beyond simple structured shortcuts
- Drag-and-drop calendar rescheduling
- Notifications if core milestones remain unfinished
- Recurrence, tags, attachments, full-text search, or undo history
- Multiple work blocks and automatic multi-day scheduling
- Built-in timers and detailed sessions
- External calendar integration
- System tray behavior
- Packaging beyond the primary development platform

## Approved Decisions

- Rust commands and repositories form the SQLite boundary.
- A task has zero or one course and zero or one general category.
- Tags are postponed.
- Multi-day work uses subtasks in Version 1.
- npm is the package manager.

Calendar library choice, optional notifications, additional packaging targets, full-text search, and work blocks are deferred until their value can be evaluated.
