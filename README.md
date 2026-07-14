# To-Do

A local-first desktop productivity application for university work. To-Do combines tasks, assignment breakdowns, planned work dates, deadlines, calendar views, and transparent workload recommendations without accounts or cloud services.

The project has completed Milestone 6. See [PLAN.md](PLAN.md) for the approved roadmap and [AGENTS.md](AGENTS.md) for permanent engineering standards.

## Stack

- Tauri 2 and Rust
- React and strict TypeScript
- SQLite (introduced in Milestone 1)
- Vite and npm

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Current stable Rust toolchain
- Tauri's platform dependencies for your operating system

On Ubuntu, follow the current [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). WSL development also requires WSLg to display the desktop window.

## Setup

```bash
npm install
```

## Commands

```bash
npm run tauri dev       # run the desktop application
npm run dev             # run only the web UI
npm run build           # type-check and build the web UI
npm run typecheck
npm run lint
npm run format:check
npm test
```

Rust checks:

```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

## Current Features

- Persistent local task creation, editing, completion, reopening, and deletion
- Separate planned work date and deadline fields
- Priority, duration, description, and notes fields
- Independent optional course and general-category assignment
- Course and category creation, editing, archiving, restoration, and deletion
- Today dashboard with planned, overdue, upcoming, and unscheduled summaries
- Remaining estimated workload with unestimated work shown separately
- Deterministic next-task recommendation with human-readable reasons
- Title-first quick add that schedules work for today
- Ctrl+N, Ctrl+1/2/3, Ctrl+Enter, and Escape keyboard shortcuts
- Assignment parents with schedulable subtasks
- Derived assignment progress and remaining-time calculations
- Persistent subtask ordering with keyboard-accessible controls
- Scheduled subtasks included in Today workload and recommendations
- Upcoming workspace combining tasks, assignments, and subtasks
- Overdue, upcoming, and no-deadline sections with days remaining
- Combined text, course, category, item-type, and completion filters
- Ctrl+K search focus and arrow-key result navigation
- Monday-first month, week, and day calendar views
- Visually distinct planned work and deadline events
- Explicit, keyboard-accessible rescheduling and unscheduled-work planning
- Persistent default daily capacity and per-date overrides
- Scheduled workload totals and overload warnings
- Light, dark, and system theme preferences
- Default task duration and Monday/Sunday week-start preferences
- Local notification preference for future notification support
- Native-dialog SQLite backup export and validated restore
- Automatic safety backup before restored data replaces the live database
- CSV export for tasks, assignments, and subtasks

The SQLite database is stored in Tauri's platform-specific application data directory as `study-plan.sqlite`. It is personal application data and must not be copied into the repository.

### Backup and restore

Use **Settings → Data → Export backup** to create a consistent SQLite backup. Restore accepts Study Plan SQLite backup files, checks database integrity and schema compatibility, and creates a timestamped `study-plan-before-restore-*.sqlite` safety copy in the application data directory before replacing live data.

CSV export is intended for spreadsheet use and includes item type, completion, dates, durations, course, category, description, and notes. CSV files do not contain enough application structure to be restored as backups.

## Data and Privacy

Normal application use will be offline. Local databases, backups, exports, personal task data, secrets, and build artifacts must not be committed to Git.

## Typography

Figtree and Urbanist are bundled locally so the interface does not require internet access. Both fonts are distributed under the SIL Open Font License; license texts are included in `src/assets/fonts/`.

## Release build

Build the Debian package with:

```bash
npm run tauri build -- --bundles deb
```

The ignored build output is written under `src-tauri/target/release/bundle/deb/`. Before calling a build ready for personal use, complete [the manual release smoke test](docs/SMOKE_TEST.md).
