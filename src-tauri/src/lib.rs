mod commands;
mod db;
mod domain;
mod error;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let database = db::Database::open(&data_dir.join("study-plan.sqlite"))
                .map_err(|error| Box::<dyn std::error::Error>::from(error.to_string()))?;
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_assessments,
            commands::create_assessment,
            commands::delete_assessment,
            commands::list_meetings,
            commands::create_meeting,
            commands::delete_meeting,
            commands::list_tasks,
            commands::list_assignments,
            commands::create_assignment,
            commands::create_subtask,
            commands::move_subtask,
            commands::create_task,
            commands::update_task,
            commands::set_task_completed,
            commands::delete_task,
            commands::list_courses,
            commands::list_categories,
            commands::get_planning_settings,
            commands::set_daily_capacity,
            commands::list_capacity_overrides,
            commands::set_capacity_override,
            commands::get_preferences,
            commands::set_preferences,
            commands::export_backup,
            commands::import_backup,
            commands::export_csv,
            commands::create_course,
            commands::update_course,
            commands::set_course_archived,
            commands::delete_course,
            commands::create_category,
            commands::update_category,
            commands::set_category_archived,
            commands::delete_category,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Study Plan application");
}
