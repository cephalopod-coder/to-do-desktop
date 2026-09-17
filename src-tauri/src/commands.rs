use std::{fs, path::Path};
use tauri::State;

use crate::{
    db::{Database, repository},
    domain::{
        Assessment, AssessmentInput, Assignment, Category, CategoryInput, Course, CourseInput,
        Meeting, MeetingInput, PlanningSettings, Preferences, Task, TaskInput,
    },
    error::CommandError,
};

type CommandResult<T> = Result<T, CommandError>;

#[tauri::command]
pub fn list_assessments(database: State<'_, Database>) -> CommandResult<Vec<Assessment>> {
    database
        .with_connection(repository::list_assessments)
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_assessment(
    database: State<'_, Database>,
    input: AssessmentInput,
) -> CommandResult<Assessment> {
    database
        .with_connection(|connection| repository::create_assessment(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_assessment(database: State<'_, Database>, id: i64) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::delete_assessment(connection, id))
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_meetings(database: State<'_, Database>) -> CommandResult<Vec<Meeting>> {
    database
        .with_connection(repository::list_meetings)
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_meeting(
    database: State<'_, Database>,
    input: MeetingInput,
) -> CommandResult<Meeting> {
    database
        .with_connection(|connection| repository::create_meeting(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_meeting(database: State<'_, Database>, id: i64) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::delete_meeting(connection, id))
        .map_err(Into::into)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapacityOverride {
    date: String,
    capacity_minutes: i64,
}

#[tauri::command]
pub fn list_tasks(database: State<'_, Database>) -> CommandResult<Vec<Task>> {
    database
        .with_connection(repository::list_tasks)
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_assignments(database: State<'_, Database>) -> CommandResult<Vec<Assignment>> {
    database
        .with_connection(repository::list_assignments)
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_assignment(database: State<'_, Database>, input: TaskInput) -> CommandResult<Task> {
    database
        .with_connection(|connection| repository::create_assignment(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_subtask(
    database: State<'_, Database>,
    parent_id: i64,
    input: TaskInput,
) -> CommandResult<Task> {
    database
        .with_connection(|connection| repository::create_subtask(connection, parent_id, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn move_subtask(
    database: State<'_, Database>,
    id: i64,
    direction: String,
) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::move_subtask(connection, id, &direction))
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_task(database: State<'_, Database>, input: TaskInput) -> CommandResult<Task> {
    database
        .with_connection(|connection| repository::create_task(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn update_task(
    database: State<'_, Database>,
    id: i64,
    input: TaskInput,
) -> CommandResult<Task> {
    database
        .with_connection(|connection| repository::update_task(connection, id, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_task_completed(
    database: State<'_, Database>,
    id: i64,
    completed: bool,
) -> CommandResult<Task> {
    database
        .with_connection(|connection| repository::set_task_completed(connection, id, completed))
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_task(database: State<'_, Database>, id: i64) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::delete_task(connection, id))
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_courses(database: State<'_, Database>) -> CommandResult<Vec<Course>> {
    database
        .with_connection(repository::list_courses)
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_categories(database: State<'_, Database>) -> CommandResult<Vec<Category>> {
    database
        .with_connection(repository::list_categories)
        .map_err(Into::into)
}

#[tauri::command]
pub fn get_planning_settings(database: State<'_, Database>) -> CommandResult<PlanningSettings> {
    database
        .with_connection(repository::get_planning_settings)
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_daily_capacity(
    database: State<'_, Database>,
    minutes: i64,
) -> CommandResult<PlanningSettings> {
    database
        .with_connection(|connection| repository::set_daily_capacity(connection, minutes))
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_capacity_overrides(
    database: State<'_, Database>,
) -> CommandResult<Vec<CapacityOverride>> {
    database
        .with_connection(repository::list_capacity_overrides)
        .map(|values| {
            values
                .into_iter()
                .map(|(date, capacity_minutes)| CapacityOverride {
                    date,
                    capacity_minutes,
                })
                .collect()
        })
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_capacity_override(
    database: State<'_, Database>,
    date: String,
    minutes: Option<i64>,
) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::set_capacity_override(connection, &date, minutes))
        .map_err(Into::into)
}

#[tauri::command]
pub fn get_preferences(database: State<'_, Database>) -> CommandResult<Preferences> {
    database
        .with_connection(repository::get_preferences)
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_preferences(
    database: State<'_, Database>,
    preferences: Preferences,
) -> CommandResult<Preferences> {
    database
        .with_connection(|connection| repository::set_preferences(connection, &preferences))
        .map_err(Into::into)
}

#[tauri::command]
pub fn export_backup(database: State<'_, Database>, path: String) -> CommandResult<()> {
    database.backup(Path::new(&path)).map_err(Into::into)
}

#[tauri::command]
pub fn import_backup(database: State<'_, Database>, path: String) -> CommandResult<String> {
    database
        .restore(Path::new(&path))
        .map(|path| path.display().to_string())
        .map_err(Into::into)
}

#[tauri::command]
pub fn export_csv(database: State<'_, Database>, path: String) -> CommandResult<()> {
    let csv = database
        .with_connection(repository::export_items_csv)
        .map_err(CommandError::from)?;
    fs::write(path, csv)
        .map_err(crate::error::AppError::from)
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_course(database: State<'_, Database>, input: CourseInput) -> CommandResult<Course> {
    database
        .with_connection(|connection| repository::create_course(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn update_course(
    database: State<'_, Database>,
    id: i64,
    input: CourseInput,
) -> CommandResult<Course> {
    database
        .with_connection(|connection| repository::update_course(connection, id, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_course_archived(
    database: State<'_, Database>,
    id: i64,
    archived: bool,
) -> CommandResult<Course> {
    database
        .with_connection(|connection| repository::set_course_archived(connection, id, archived))
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_course(database: State<'_, Database>, id: i64) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::delete_course(connection, id))
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_category(
    database: State<'_, Database>,
    input: CategoryInput,
) -> CommandResult<Category> {
    database
        .with_connection(|connection| repository::create_category(connection, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn update_category(
    database: State<'_, Database>,
    id: i64,
    input: CategoryInput,
) -> CommandResult<Category> {
    database
        .with_connection(|connection| repository::update_category(connection, id, &input))
        .map_err(Into::into)
}

#[tauri::command]
pub fn set_category_archived(
    database: State<'_, Database>,
    id: i64,
    archived: bool,
) -> CommandResult<Category> {
    database
        .with_connection(|connection| repository::set_category_archived(connection, id, archived))
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_category(database: State<'_, Database>, id: i64) -> CommandResult<()> {
    database
        .with_connection(|connection| repository::delete_category(connection, id))
        .map_err(Into::into)
}
