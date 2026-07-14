# Project Instructions

## Product Boundaries

This is a single-user, local-first university productivity desktop app. Do not add accounts, a cloud backend, an external server, telemetry, paid services, AI/LLM features, or a network requirement for normal use. Do not add deferred `PLAN.md` features without explicit approval.

## Required Stack and Architecture

Use Tauri 2, React, strict TypeScript, Rust, SQLite, and npm. Prefer lightweight, maintained dependencies with documented concrete value.

Keep this boundary: React UI → feature/application modules → typed Tauri wrappers → Rust commands/services → Rust repositories → SQLite. SQL belongs only in repositories. Never expose generic SQL, filesystem, or shell access to the frontend. Pure business rules must not depend on React, Tauri, or SQLite.

## Code Standards

- Prefer explicit, readable implementations over clever abstractions.
- Keep modules focused; avoid premature optimization and speculative layers.
- Do not use TypeScript `any` without an unavoidable documented reason.
- Validate at process and persistence boundaries and return useful typed errors.
- Durations/capacities are integer minutes; local dates are separate from UTC timestamps.
- Do not store reliably derived values without evidence that it is necessary.
- Explain non-obvious decisions, not straightforward syntax.
- Preserve strict compiler and linter rules rather than bypassing them.

## Data Rules

- A task has zero or one course and zero or one independent general category.
- Tags are not part of Version 1.
- Each item has at most one planned work date; use subtasks for multi-day work.
- Derive assignment progress and remaining time.
- Keep deadlines separate from work dates.

## Database Standards

- Every schema change has a numbered migration; never edit a shipped migration.
- Enable foreign keys and use transactions for multi-step writes.
- Add indexes for actual query paths.
- Test empty and previous-schema migrations with temporary databases.
- Keep databases, journals, backups, and exports out of Git.
- Validate restores and create a safety backup before replacement.
- Prefer archiving referenced courses/categories over deletion.

## Rust, Tauri, React, and UI

- Keep commands thin, business operations in services, and SQL in repositories.
- Return typed command errors and grant only necessary Tauri capabilities.
- Keep domain behavior out of React presentation components.
- Centralize typed Tauri invocation wrappers.
- Prefer local state and focused context before a global state library.
- Make primary workflows keyboard accessible; preserve documented shortcuts.
- Never rely on colour alone; provide clear empty, loading, validation, and error states.
- Confirm destructive operations when recovery is not obvious.
- Make date-sensitive logic accept a testable clock/date input.

## Testing and Verification

Tests are required for recommendations/explanations, dates and overdue state, assignment calculations, capacity/overload, validation, repository transactions/cascades, migrations, and backup/restore safety. Add regression tests for fixes when practical.

Use the smallest effective level: pure units, repository integration tests, component interaction tests, and a few critical end-to-end smoke tests. Every milestone ends runnable with passing checks.

Before completion, run the relevant formatter, ESLint, TypeScript check, frontend tests, Rust formatter, Clippy, Rust tests, and build/Tauri smoke check. Keep CI aligned with local commands and never claim an unrun check passed.

## Security, Documentation, and Scope

Do not log personal task content unnecessarily or commit secrets, databases, backups, exports, artifacts, or editor state. Avoid network-enabled features unless explicitly approved and compatible with offline use.

Update `README.md` for setup, commands, architecture, storage, backup, and workflows. Record architectural changes in `PLAN.md` or a short decision record.

Implement one milestone at a time in small, explainable changes. Do not incidentally add natural-language parsing, drag-and-drop, tags, recurrence, automatic scheduling, or detailed time tracking. Surface conflicts with `PLAN.md` instead of silently changing architecture.
