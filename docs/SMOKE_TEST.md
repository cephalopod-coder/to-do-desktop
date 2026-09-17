# Manual Release Smoke Test

Run this checklist against the packaged application before accepting a release. Use temporary sample data rather than important coursework for destructive restore testing.

## Installation and startup

- [ ] Install the generated `.deb` on a supported Debian/Ubuntu system.
- [ ] Launch Study Plan from the desktop application menu.
- [ ] Confirm Today opens without a terminal or network connection.
- [ ] Close and reopen the app; confirm data remains present.

## Tasks and accessibility

- [ ] Create a task with every optional field, then edit it.
- [ ] Complete, reopen, and delete a sample task.
- [ ] Use quick add and confirm the task is planned for today.
- [ ] Complete primary workflows using only the keyboard.
- [ ] Confirm focus indicators are visible and status is not communicated by colour alone.

## Assignments and planning

- [ ] Create an assignment and at least three subtasks.
- [ ] Reorder, schedule, complete, reopen, rename, and delete sample subtasks.
- [ ] Confirm progress and remaining time update correctly.
- [ ] Confirm scheduled subtasks appear on Today and Calendar.
- [ ] Confirm assignment cascade deletion asks for confirmation.

## Tests

- [ ] Add a quiz, midterm, and final with dates, times, locations, and courses.
- [ ] Confirm online and in-person delivery modes are saved and displayed.
- [ ] Delete a sample test and confirm the remaining tests keep their order.

## Meetings

- [ ] Add meetings with and without a course, then restart the app.
- [ ] Confirm meeting dates and times are retained and sorted.
- [ ] Delete a sample meeting.

## Upcoming and calendar

- [ ] Combine text, course, category, type, and completion filters.
- [ ] Verify overdue and days-remaining labels around today's date.
- [ ] Check month, week, and day calendar views.
- [ ] Reschedule work and plan an unscheduled item.

## Settings and data safety

- [ ] Switch light, dark, and system themes.
- [ ] Change default duration and week start; confirm affected screens update.
- [ ] Export a backup and CSV file.
- [ ] Open the CSV in a spreadsheet and inspect punctuation and multiline text.
- [ ] Add disposable data, restore the backup, and confirm the disposable data is replaced.
- [ ] Confirm a timestamped pre-restore safety database exists in the app data directory.
- [ ] Try restoring a non-database file and confirm live data remains unchanged.

## Final checks

- [ ] Review empty, loading, validation, confirmation, and error states.
- [ ] Confirm no personal database, backup, or CSV file appears in Git status.
- [ ] Record the tested package version, operating system, and date below.

Tested package:

Operating system:

Date:

Result and notes:
