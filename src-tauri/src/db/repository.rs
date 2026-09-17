use rusqlite::{Connection, OptionalExtension, Row, params};

use crate::{
    domain::{
        Assessment, AssessmentInput, Assignment, Category, CategoryInput, Course, CourseInput,
        Meeting, MeetingInput, PlanningSettings, Preferences, Task, TaskInput,
    },
    error::{AppError, AppResult},
};

const TASK_COLUMNS: &str = "id, parent_id, kind, title, description, notes, course_id, category_id, priority, due_date, due_time, planned_date, estimated_minutes, actual_minutes, completed_at, created_at, updated_at";

pub fn list_assessments(connection: &Connection) -> AppResult<Vec<Assessment>> {
    let mut statement = connection.prepare(
        "SELECT id, course_id, assessment_type, assessment_date, assessment_time, location, delivery_mode, created_at, updated_at FROM assessments ORDER BY assessment_date, assessment_time, created_at",
    )?;
    Ok(statement
        .query_map([], map_assessment)?
        .collect::<Result<Vec<_>, _>>()?)
}

pub fn create_assessment(
    connection: &Connection,
    input: &AssessmentInput,
) -> AppResult<Assessment> {
    validate_assessment(input)?;
    if let Some(course_id) = input.course_id {
        let is_active = connection.query_row(
            "SELECT EXISTS(SELECT 1 FROM courses WHERE id = ? AND is_archived = 0)",
            [course_id],
            |row| row.get::<_, bool>(0),
        )?;
        if !is_active {
            return Err(AppError::Validation(
                "Select an active course or no course".into(),
            ));
        }
    }
    connection.execute(
        "INSERT INTO assessments(course_id, assessment_type, assessment_date, assessment_time, location, delivery_mode) VALUES (?, ?, ?, ?, ?, ?)",
        params![input.course_id, input.assessment_type, input.assessment_date, input.assessment_time, input.location.trim(), input.delivery_mode],
    )?;
    get_assessment(connection, connection.last_insert_rowid())
}

pub fn delete_assessment(connection: &Connection, id: i64) -> AppResult<()> {
    if connection.execute("DELETE FROM assessments WHERE id = ?", [id])? == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn list_meetings(connection: &Connection) -> AppResult<Vec<Meeting>> {
    let mut statement = connection.prepare(
        "SELECT id, name, course_id, meeting_date, meeting_time, created_at, updated_at FROM meetings ORDER BY meeting_date, meeting_time, created_at",
    )?;
    Ok(statement
        .query_map([], map_meeting)?
        .collect::<Result<Vec<_>, _>>()?)
}

pub fn create_meeting(connection: &Connection, input: &MeetingInput) -> AppResult<Meeting> {
    validate_meeting(input)?;
    validate_active_course(connection, input.course_id)?;
    connection.execute(
        "INSERT INTO meetings(name, course_id, meeting_date, meeting_time) VALUES (?, ?, ?, ?)",
        params![
            input.name.trim(),
            input.course_id,
            input.meeting_date,
            input.meeting_time
        ],
    )?;
    get_meeting(connection, connection.last_insert_rowid())
}

pub fn delete_meeting(connection: &Connection, id: i64) -> AppResult<()> {
    if connection.execute("DELETE FROM meetings WHERE id = ?", [id])? == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn list_tasks(connection: &Connection) -> AppResult<Vec<Task>> {
    let mut statement = connection.prepare(&format!(
        "SELECT {TASK_COLUMNS} FROM items WHERE kind IN ('task', 'subtask') OR (kind = 'assignment' AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = items.id)) ORDER BY completed_at IS NOT NULL, COALESCE(planned_date, due_date, '9999-12-31'), created_at DESC"
    ))?;
    let tasks = statement
        .query_map([], map_task)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(tasks)
}

pub fn list_assignments(connection: &Connection) -> AppResult<Vec<Assignment>> {
    let mut statement = connection.prepare(&format!(
        "SELECT {TASK_COLUMNS} FROM items WHERE kind = 'assignment' ORDER BY completed_at IS NOT NULL, COALESCE(due_date, '9999-12-31'), created_at DESC"
    ))?;
    let items = statement
        .query_map([], map_task)?
        .collect::<Result<Vec<_>, _>>()?;
    items.into_iter().map(|item| {
        let mut subtask_statement = connection.prepare(&format!("SELECT {TASK_COLUMNS} FROM items WHERE parent_id = ? AND kind = 'subtask' ORDER BY sort_order, created_at"))?;
        let subtasks = subtask_statement.query_map([item.id], map_task)?.collect::<Result<Vec<_>, _>>()?;
        let total_subtasks = subtasks.len() as i64;
        let completed_subtasks = subtasks.iter().filter(|task| task.completed_at.is_some()).count() as i64;
        let incomplete: Vec<_> = subtasks.iter().filter(|task| task.completed_at.is_none()).collect();
        let remaining_minutes = if subtasks.is_empty() {
            item.estimated_minutes.map(|estimate| (estimate - item.actual_minutes.unwrap_or(0)).max(0))
        } else if incomplete.iter().any(|task| task.estimated_minutes.is_none()) {
            None
        } else {
            Some(incomplete.iter().map(|task| task.estimated_minutes.unwrap_or(0)).sum())
        };
        Ok(Assignment { item, completed_subtasks, total_subtasks, remaining_minutes, subtasks })
    }).collect()
}

pub fn create_task(connection: &Connection, input: &TaskInput) -> AppResult<Task> {
    create_item(connection, "task", None, input)
}

pub fn create_assignment(connection: &Connection, input: &TaskInput) -> AppResult<Task> {
    create_item(connection, "assignment", None, input)
}

pub fn create_subtask(
    connection: &Connection,
    parent_id: i64,
    input: &TaskInput,
) -> AppResult<Task> {
    let task = create_item(connection, "subtask", Some(parent_id), input)?;
    connection.execute(
        "UPDATE items SET sort_order = COALESCE((SELECT MAX(sort_order) + 1 FROM items WHERE parent_id = ? AND id != ?), 0) WHERE id = ?",
        params![parent_id, task.id, task.id],
    )?;
    get_item(connection, task.id)
}

pub fn move_subtask(connection: &Connection, id: i64, direction: &str) -> AppResult<()> {
    if !matches!(direction, "up" | "down") {
        return Err(AppError::Validation("Direction must be up or down".into()));
    }
    let (parent_id, sort_order): (i64, i64) = connection
        .query_row(
            "SELECT parent_id, sort_order FROM items WHERE id = ? AND kind = 'subtask'",
            [id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()?
        .ok_or(AppError::NotFound)?;
    let comparison = if direction == "up" { "<" } else { ">" };
    let ordering = if direction == "up" { "DESC" } else { "ASC" };
    let neighbor: Option<(i64, i64)> = connection.query_row(
        &format!("SELECT id, sort_order FROM items WHERE parent_id = ? AND sort_order {comparison} ? ORDER BY sort_order {ordering} LIMIT 1"),
        params![parent_id, sort_order], |row| Ok((row.get(0)?, row.get(1)?)),
    ).optional()?;
    if let Some((neighbor_id, neighbor_order)) = neighbor {
        connection.execute(
            "UPDATE items SET sort_order = CASE id WHEN ? THEN ? WHEN ? THEN ? END, updated_at = CURRENT_TIMESTAMP WHERE id IN (?, ?)",
            params![id, neighbor_order, neighbor_id, sort_order, id, neighbor_id],
        )?;
    }
    Ok(())
}

fn create_item(
    connection: &Connection,
    kind: &str,
    parent_id: Option<i64>,
    input: &TaskInput,
) -> AppResult<Task> {
    validate_task(input)?;
    connection.execute(
        "INSERT INTO items(kind, parent_id, title, description, notes, course_id, category_id, priority, due_date, due_time, planned_date, estimated_minutes, actual_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![kind, parent_id, input.title.trim(), normalize(&input.description), normalize(&input.notes), input.course_id, input.category_id, input.priority, normalize(&input.due_date), normalize(&input.due_time), normalize(&input.planned_date), input.estimated_minutes, input.actual_minutes],
    )?;
    get_item(connection, connection.last_insert_rowid())
}

pub fn update_task(connection: &Connection, id: i64, input: &TaskInput) -> AppResult<Task> {
    validate_task(input)?;
    let changed = connection.execute(
        "UPDATE items SET title = ?, description = ?, notes = ?, course_id = ?, category_id = ?, priority = ?, due_date = ?, due_time = ?, planned_date = ?, estimated_minutes = ?, actual_minutes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        params![input.title.trim(), normalize(&input.description), normalize(&input.notes), input.course_id, input.category_id, input.priority, normalize(&input.due_date), normalize(&input.due_time), normalize(&input.planned_date), input.estimated_minutes, input.actual_minutes, id],
    )?;
    if changed == 0 {
        return Err(AppError::NotFound);
    }
    get_item(connection, id)
}

pub fn set_task_completed(connection: &Connection, id: i64, completed: bool) -> AppResult<Task> {
    let completed_at = completed.then_some("CURRENT_TIMESTAMP");
    let sql = if completed_at.is_some() {
        "UPDATE items SET completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    } else {
        "UPDATE items SET completed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    };
    if connection.execute(sql, [id])? == 0 {
        return Err(AppError::NotFound);
    }
    get_item(connection, id)
}

pub fn delete_task(connection: &Connection, id: i64) -> AppResult<()> {
    if connection.execute("DELETE FROM items WHERE id = ?", [id])? == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn list_courses(connection: &Connection) -> AppResult<Vec<Course>> {
    let mut statement = connection.prepare("SELECT id, name, color, semester, is_archived FROM courses ORDER BY is_archived, name COLLATE NOCASE")?;
    Ok(statement
        .query_map([], |row| {
            Ok(Course {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                semester: row.get(3)?,
                is_archived: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?)
}

pub fn list_categories(connection: &Connection) -> AppResult<Vec<Category>> {
    let mut statement = connection.prepare("SELECT id, name, color, is_archived FROM categories ORDER BY is_archived, name COLLATE NOCASE")?;
    Ok(statement
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                is_archived: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?)
}

pub fn create_course(connection: &Connection, input: &CourseInput) -> AppResult<Course> {
    validate_group(&input.name, &input.color)?;
    connection.execute(
        "INSERT INTO courses(name, color, semester) VALUES (?, ?, ?)",
        params![input.name.trim(), input.color, normalize(&input.semester)],
    )?;
    get_course(connection, connection.last_insert_rowid())
}

pub fn update_course(connection: &Connection, id: i64, input: &CourseInput) -> AppResult<Course> {
    validate_group(&input.name, &input.color)?;
    if connection.execute(
        "UPDATE courses SET name = ?, color = ?, semester = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        params![input.name.trim(), input.color, normalize(&input.semester), id],
    )? == 0 { return Err(AppError::NotFound); }
    get_course(connection, id)
}

pub fn set_course_archived(connection: &Connection, id: i64, archived: bool) -> AppResult<Course> {
    if connection.execute(
        "UPDATE courses SET is_archived = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        params![archived, id],
    )? == 0
    {
        return Err(AppError::NotFound);
    }
    get_course(connection, id)
}

pub fn delete_course(connection: &Connection, id: i64) -> AppResult<()> {
    if connection.execute("DELETE FROM courses WHERE id = ?", [id])? == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn create_category(connection: &Connection, input: &CategoryInput) -> AppResult<Category> {
    validate_group(&input.name, &input.color)?;
    connection.execute(
        "INSERT INTO categories(name, color) VALUES (?, ?)",
        params![input.name.trim(), input.color],
    )?;
    get_category(connection, connection.last_insert_rowid())
}

pub fn update_category(
    connection: &Connection,
    id: i64,
    input: &CategoryInput,
) -> AppResult<Category> {
    validate_group(&input.name, &input.color)?;
    if connection.execute(
        "UPDATE categories SET name = ?, color = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        params![input.name.trim(), input.color, id],
    )? == 0
    {
        return Err(AppError::NotFound);
    }
    get_category(connection, id)
}

pub fn set_category_archived(
    connection: &Connection,
    id: i64,
    archived: bool,
) -> AppResult<Category> {
    if connection.execute(
        "UPDATE categories SET is_archived = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        params![archived, id],
    )? == 0
    {
        return Err(AppError::NotFound);
    }
    get_category(connection, id)
}

pub fn delete_category(connection: &Connection, id: i64) -> AppResult<()> {
    if connection.execute("DELETE FROM categories WHERE id = ?", [id])? == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn get_planning_settings(connection: &Connection) -> AppResult<PlanningSettings> {
    let value = connection
        .query_row(
            "SELECT value_json FROM settings WHERE key = 'daily_capacity_minutes'",
            [],
            |row| row.get::<_, String>(0),
        )
        .optional()?;
    let daily_capacity_minutes = value
        .and_then(|value| serde_json::from_str::<i64>(&value).ok())
        .unwrap_or(240);
    Ok(PlanningSettings {
        daily_capacity_minutes,
    })
}

pub fn set_daily_capacity(connection: &Connection, minutes: i64) -> AppResult<PlanningSettings> {
    if !(0..=1_440).contains(&minutes) {
        return Err(AppError::Validation(
            "Daily capacity must be between 0 and 1440 minutes".into(),
        ));
    }
    let value =
        serde_json::to_string(&minutes).map_err(|error| AppError::Validation(error.to_string()))?;
    connection.execute("INSERT INTO settings(key, value_json) VALUES ('daily_capacity_minutes', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = CURRENT_TIMESTAMP", [value])?;
    Ok(PlanningSettings {
        daily_capacity_minutes: minutes,
    })
}

pub fn list_capacity_overrides(connection: &Connection) -> AppResult<Vec<(String, i64)>> {
    let mut statement = connection
        .prepare("SELECT date, capacity_minutes FROM daily_capacity_overrides ORDER BY date")?;
    Ok(statement
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect::<Result<Vec<_>, _>>()?)
}

pub fn set_capacity_override(
    connection: &Connection,
    date: &str,
    minutes: Option<i64>,
) -> AppResult<()> {
    if date.len() != 10 {
        return Err(AppError::Validation(
            "A valid local date is required".into(),
        ));
    }
    if let Some(minutes) = minutes {
        if !(0..=1_440).contains(&minutes) {
            return Err(AppError::Validation(
                "Capacity must be between 0 and 1440 minutes".into(),
            ));
        }
        connection.execute("INSERT INTO daily_capacity_overrides(date, capacity_minutes) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET capacity_minutes = excluded.capacity_minutes", params![date, minutes])?;
    } else {
        connection.execute(
            "DELETE FROM daily_capacity_overrides WHERE date = ?",
            [date],
        )?;
    }
    Ok(())
}

pub fn get_preferences(connection: &Connection) -> AppResult<Preferences> {
    let read = |key: &str| -> AppResult<Option<String>> {
        Ok(connection
            .query_row(
                "SELECT value_json FROM settings WHERE key = ?",
                [key],
                |row| row.get(0),
            )
            .optional()?)
    };
    Ok(Preferences {
        theme: read("theme")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_else(|| "system".into()),
        default_task_minutes: read("default_task_minutes")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or(30),
        week_start_day: read("week_start_day")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_else(|| "monday".into()),
        notifications_enabled: read("notifications_enabled")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or(false),
    })
}

pub fn set_preferences(
    connection: &Connection,
    preferences: &Preferences,
) -> AppResult<Preferences> {
    if !matches!(preferences.theme.as_str(), "light" | "dark" | "system") {
        return Err(AppError::Validation(
            "Theme must be light, dark, or system".into(),
        ));
    }
    if !(0..=1_440).contains(&preferences.default_task_minutes) {
        return Err(AppError::Validation(
            "Default task duration must be between 0 and 1440 minutes".into(),
        ));
    }
    if !matches!(preferences.week_start_day.as_str(), "monday" | "sunday") {
        return Err(AppError::Validation(
            "Week start day must be Monday or Sunday".into(),
        ));
    }
    let transaction = connection.unchecked_transaction()?;
    let values = [
        ("theme", serde_json::to_string(&preferences.theme)),
        (
            "default_task_minutes",
            serde_json::to_string(&preferences.default_task_minutes),
        ),
        (
            "week_start_day",
            serde_json::to_string(&preferences.week_start_day),
        ),
        (
            "notifications_enabled",
            serde_json::to_string(&preferences.notifications_enabled),
        ),
    ];
    for (key, value) in values {
        transaction.execute("INSERT INTO settings(key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = CURRENT_TIMESTAMP", params![key, value.map_err(|error| AppError::Validation(error.to_string()))?])?;
    }
    transaction.commit()?;
    Ok(preferences.clone())
}

pub fn export_items_csv(connection: &Connection) -> AppResult<String> {
    let mut output = String::from(
        "type,title,completed,priority,due_date,due_time,planned_date,estimated_minutes,actual_minutes,course,category,description,notes\n",
    );
    let mut statement = connection.prepare("SELECT i.kind, i.title, CAST(i.completed_at IS NOT NULL AS TEXT), i.priority, COALESCE(i.due_date, ''), COALESCE(i.due_time, ''), COALESCE(i.planned_date, ''), COALESCE(CAST(i.estimated_minutes AS TEXT), ''), COALESCE(CAST(i.actual_minutes AS TEXT), ''), COALESCE(c.name, ''), COALESCE(g.name, ''), COALESCE(i.description, ''), COALESCE(i.notes, '') FROM items i LEFT JOIN courses c ON c.id = i.course_id LEFT JOIN categories g ON g.id = i.category_id ORDER BY i.created_at")?;
    let rows = statement.query_map([], |row| {
        Ok((0..13)
            .map(|index| row.get::<_, String>(index).map(|value| csv_cell(&value)))
            .collect::<Result<Vec<_>, _>>()?
            .join(","))
    })?;
    for row in rows {
        output.push_str(&row?);
        output.push('\n');
    }
    Ok(output)
}

fn csv_cell(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}

fn get_course(connection: &Connection, id: i64) -> AppResult<Course> {
    connection
        .query_row(
            "SELECT id, name, color, semester, is_archived FROM courses WHERE id = ?",
            [id],
            |row| {
                Ok(Course {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    color: row.get(2)?,
                    semester: row.get(3)?,
                    is_archived: row.get(4)?,
                })
            },
        )
        .optional()?
        .ok_or(AppError::NotFound)
}

fn get_category(connection: &Connection, id: i64) -> AppResult<Category> {
    connection
        .query_row(
            "SELECT id, name, color, is_archived FROM categories WHERE id = ?",
            [id],
            |row| {
                Ok(Category {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    color: row.get(2)?,
                    is_archived: row.get(3)?,
                })
            },
        )
        .optional()?
        .ok_or(AppError::NotFound)
}

fn get_item(connection: &Connection, id: i64) -> AppResult<Task> {
    connection
        .query_row(
            &format!("SELECT {TASK_COLUMNS} FROM items WHERE id = ?"),
            [id],
            map_task,
        )
        .optional()?
        .ok_or(AppError::NotFound)
}

fn get_assessment(connection: &Connection, id: i64) -> AppResult<Assessment> {
    connection
        .query_row(
            "SELECT id, course_id, assessment_type, assessment_date, assessment_time, location, delivery_mode, created_at, updated_at FROM assessments WHERE id = ?",
            [id],
            map_assessment,
        )
        .optional()?
        .ok_or(AppError::NotFound)
}

fn map_assessment(row: &Row<'_>) -> rusqlite::Result<Assessment> {
    Ok(Assessment {
        id: row.get(0)?,
        course_id: row.get(1)?,
        assessment_type: row.get(2)?,
        assessment_date: row.get(3)?,
        assessment_time: row.get(4)?,
        location: row.get(5)?,
        delivery_mode: row.get(6)?,
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
    })
}

fn get_meeting(connection: &Connection, id: i64) -> AppResult<Meeting> {
    connection
        .query_row(
            "SELECT id, name, course_id, meeting_date, meeting_time, created_at, updated_at FROM meetings WHERE id = ?",
            [id],
            map_meeting,
        )
        .optional()?
        .ok_or(AppError::NotFound)
}

fn map_meeting(row: &Row<'_>) -> rusqlite::Result<Meeting> {
    Ok(Meeting {
        id: row.get(0)?,
        name: row.get(1)?,
        course_id: row.get(2)?,
        meeting_date: row.get(3)?,
        meeting_time: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

fn map_task(row: &Row<'_>) -> rusqlite::Result<Task> {
    Ok(Task {
        id: row.get(0)?,
        parent_id: row.get(1)?,
        kind: row.get(2)?,
        title: row.get(3)?,
        description: row.get(4)?,
        notes: row.get(5)?,
        course_id: row.get(6)?,
        category_id: row.get(7)?,
        priority: row.get(8)?,
        due_date: row.get(9)?,
        due_time: row.get(10)?,
        planned_date: row.get(11)?,
        estimated_minutes: row.get(12)?,
        actual_minutes: row.get(13)?,
        completed_at: row.get(14)?,
        created_at: row.get(15)?,
        updated_at: row.get(16)?,
    })
}

fn normalize(value: &Option<String>) -> Option<&str> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
}

fn validate_task(input: &TaskInput) -> AppResult<()> {
    if input.title.trim().is_empty() {
        return Err(AppError::Validation("Title is required".into()));
    }
    if input.title.trim().chars().count() > 200 {
        return Err(AppError::Validation(
            "Title must be 200 characters or fewer".into(),
        ));
    }
    if !matches!(input.priority.as_str(), "low" | "medium" | "high") {
        return Err(AppError::Validation(
            "Priority must be low, medium, or high".into(),
        ));
    }
    if input
        .due_time
        .as_deref()
        .is_some_and(|value| !value.trim().is_empty())
        && input
            .due_date
            .as_deref()
            .is_none_or(|value| value.trim().is_empty())
    {
        return Err(AppError::Validation(
            "A due time requires a due date".into(),
        ));
    }
    if input.estimated_minutes.is_some_and(|value| value < 0)
        || input.actual_minutes.is_some_and(|value| value < 0)
    {
        return Err(AppError::Validation("Durations cannot be negative".into()));
    }
    Ok(())
}

fn validate_assessment(input: &AssessmentInput) -> AppResult<()> {
    if input.location.trim().is_empty() {
        return Err(AppError::Validation("Location is required".into()));
    }
    if input.location.trim().chars().count() > 200 {
        return Err(AppError::Validation(
            "Location must be 200 characters or fewer".into(),
        ));
    }
    if !matches!(input.assessment_type.as_str(), "quiz" | "midterm" | "final") {
        return Err(AppError::Validation(
            "Assessment type must be quiz, midterm, or final".into(),
        ));
    }
    if !is_local_date(&input.assessment_date) {
        return Err(AppError::Validation("A valid test date is required".into()));
    }
    if !is_local_time(&input.assessment_time) {
        return Err(AppError::Validation("A valid test time is required".into()));
    }
    if !matches!(input.delivery_mode.as_str(), "online" | "in_person") {
        return Err(AppError::Validation(
            "Delivery mode must be online or in person".into(),
        ));
    }
    Ok(())
}

fn validate_meeting(input: &MeetingInput) -> AppResult<()> {
    if input.name.trim().is_empty() {
        return Err(AppError::Validation("Meeting name is required".into()));
    }
    if input.name.trim().chars().count() > 200 {
        return Err(AppError::Validation(
            "Meeting name must be 200 characters or fewer".into(),
        ));
    }
    if !is_local_date(&input.meeting_date) {
        return Err(AppError::Validation(
            "A valid meeting date is required".into(),
        ));
    }
    if !is_local_time(&input.meeting_time) {
        return Err(AppError::Validation(
            "A valid meeting time is required".into(),
        ));
    }
    Ok(())
}

fn validate_active_course(connection: &Connection, course_id: Option<i64>) -> AppResult<()> {
    if let Some(course_id) = course_id {
        let is_active = connection.query_row(
            "SELECT EXISTS(SELECT 1 FROM courses WHERE id = ? AND is_archived = 0)",
            [course_id],
            |row| row.get::<_, bool>(0),
        )?;
        if !is_active {
            return Err(AppError::Validation(
                "Select an active course or no course".into(),
            ));
        }
    }
    Ok(())
}

fn is_local_date(value: &str) -> bool {
    let parts = value
        .split('-')
        .map(str::parse::<u32>)
        .collect::<Result<Vec<_>, _>>();
    let Ok([year, month, day]) = parts.as_deref() else {
        return false;
    };
    if *year < 1 || !(1..=12).contains(month) {
        return false;
    }
    let leap_year = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days_in_month = match month {
        2 if leap_year => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    };
    (1..=days_in_month).contains(day)
}

fn is_local_time(value: &str) -> bool {
    let parts = value
        .split(':')
        .map(str::parse::<u32>)
        .collect::<Result<Vec<_>, _>>();
    matches!(parts.as_deref(), Ok([hour, minute]) if *hour <= 23 && *minute <= 59)
}

fn validate_group(name: &str, color: &str) -> AppResult<()> {
    if name.trim().is_empty() {
        return Err(AppError::Validation("Name is required".into()));
    }
    if name.trim().chars().count() > 100 {
        return Err(AppError::Validation(
            "Name must be 100 characters or fewer".into(),
        ));
    }
    if color.len() != 7
        || !color.starts_with('#')
        || !color[1..]
            .chars()
            .all(|character| character.is_ascii_hexdigit())
    {
        return Err(AppError::Validation(
            "Color must be a hexadecimal value such as #3b82f6".into(),
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Database;

    fn input(title: &str) -> TaskInput {
        TaskInput {
            title: title.into(),
            description: None,
            notes: None,
            course_id: None,
            category_id: None,
            priority: "medium".into(),
            due_date: None,
            due_time: None,
            planned_date: None,
            estimated_minutes: Some(30),
            actual_minutes: None,
        }
    }

    #[test]
    fn task_round_trip_and_completion() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let task = create_task(connection, &input("Read chapter")).unwrap();
                assert_eq!(list_tasks(connection)?.len(), 1);
                assert!(
                    set_task_completed(connection, task.id, true)?
                        .completed_at
                        .is_some()
                );
                delete_task(connection, task.id)?;
                assert!(list_tasks(connection)?.is_empty());
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn rejects_due_time_without_date() {
        let mut task = input("Office hours");
        task.due_time = Some("14:00".into());
        assert!(matches!(validate_task(&task), Err(AppError::Validation(_))));
    }

    #[test]
    fn derives_assignment_progress_and_remaining_time() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let assignment = create_assignment(connection, &input("Term paper"))?;
                let first = create_subtask(connection, assignment.id, &input("Research"))?;
                let mut draft = input("Draft");
                draft.estimated_minutes = Some(90);
                let draft = create_subtask(connection, assignment.id, &draft)?;
                move_subtask(connection, draft.id, "up")?;
                set_task_completed(connection, first.id, true)?;
                let assignments = list_assignments(connection)?;
                assert_eq!(assignments[0].completed_subtasks, 1);
                assert_eq!(assignments[0].total_subtasks, 2);
                assert_eq!(assignments[0].remaining_minutes, Some(90));
                assert_eq!(assignments[0].subtasks[0].id, draft.id);
                delete_task(connection, assignment.id)?;
                assert!(list_tasks(connection)?.is_empty());
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn course_and_category_lifecycle() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let course = create_course(
                    connection,
                    &CourseInput {
                        name: "SENG 321".into(),
                        color: "#3b82f6".into(),
                        semester: Some("Fall 2026".into()),
                    },
                )?;
                let category = create_category(
                    connection,
                    &CategoryInput {
                        name: "Personal".into(),
                        color: "#22c55e".into(),
                    },
                )?;
                assert_eq!(list_courses(connection)?.len(), 1);
                assert_eq!(list_categories(connection)?.len(), 1);
                assert!(set_course_archived(connection, course.id, true)?.is_archived);
                delete_category(connection, category.id)?;
                assert!(list_categories(connection)?.is_empty());
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn assessment_round_trip_and_validation() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let course = create_course(
                    connection,
                    &CourseInput {
                        name: "CPSC 210".into(),
                        color: "#ffffff".into(),
                        semester: None,
                    },
                )?;
                let assessment = create_assessment(
                    connection,
                    &AssessmentInput {
                        course_id: Some(course.id),
                        assessment_type: "midterm".into(),
                        assessment_date: "2026-10-15".into(),
                        assessment_time: "13:30".into(),
                        location: "Room 101".into(),
                        delivery_mode: "in_person".into(),
                    },
                )?;
                assert_eq!(list_assessments(connection)?.len(), 1);
                assert_eq!(assessment.course_id, Some(course.id));
                assert_eq!(assessment.assessment_time, "13:30");
                delete_assessment(connection, assessment.id)?;
                assert!(list_assessments(connection)?.is_empty());

                let invalid = AssessmentInput {
                    course_id: None,
                    assessment_type: "exam".into(),
                    assessment_date: "2026-10-15".into(),
                    assessment_time: "13:30".into(),
                    location: "Online portal".into(),
                    delivery_mode: "online".into(),
                };
                assert!(matches!(
                    create_assessment(connection, &invalid),
                    Err(AppError::Validation(_))
                ));
                let invalid_date = AssessmentInput {
                    assessment_type: "quiz".into(),
                    assessment_date: "2026-02-31".into(),
                    ..invalid
                };
                assert!(matches!(
                    create_assessment(connection, &invalid_date),
                    Err(AppError::Validation(_))
                ));
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn meeting_round_trip() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let meeting = create_meeting(
                    connection,
                    &MeetingInput {
                        name: "Study group".into(),
                        course_id: None,
                        meeting_date: "2026-11-03".into(),
                        meeting_time: "16:00".into(),
                    },
                )?;
                assert_eq!(list_meetings(connection)?[0].name, "Study group");
                delete_meeting(connection, meeting.id)?;
                assert!(list_meetings(connection)?.is_empty());
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn planning_capacity_round_trip() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                assert_eq!(
                    get_planning_settings(connection)?.daily_capacity_minutes,
                    240
                );
                assert_eq!(
                    set_daily_capacity(connection, 300)?.daily_capacity_minutes,
                    300
                );
                set_capacity_override(connection, "2026-07-11", Some(120))?;
                assert_eq!(
                    list_capacity_overrides(connection)?,
                    vec![("2026-07-11".into(), 120)]
                );
                set_capacity_override(connection, "2026-07-11", None)?;
                assert!(list_capacity_overrides(connection)?.is_empty());
                Ok(())
            })
            .unwrap();
    }

    #[test]
    fn preferences_and_csv_round_trip() {
        let database = Database::in_memory().unwrap();
        database
            .with_connection(|connection| {
                let preferences = Preferences {
                    theme: "dark".into(),
                    default_task_minutes: 45,
                    week_start_day: "sunday".into(),
                    notifications_enabled: true,
                };
                assert_eq!(set_preferences(connection, &preferences)?.theme, "dark");
                assert_eq!(get_preferences(connection)?.default_task_minutes, 45);
                create_task(
                    connection,
                    &TaskInput {
                        title: "Essay, \"draft\"".into(),
                        ..input("placeholder")
                    },
                )?;
                let csv = export_items_csv(connection)?;
                assert!(csv.contains("\"Essay, \"\"draft\"\"\""));
                Ok(())
            })
            .unwrap();
    }
}
