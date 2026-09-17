use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: i64,
    pub parent_id: Option<i64>,
    pub kind: String,
    pub title: String,
    pub description: Option<String>,
    pub notes: Option<String>,
    pub course_id: Option<i64>,
    pub category_id: Option<i64>,
    pub priority: String,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub planned_date: Option<String>,
    pub estimated_minutes: Option<i64>,
    pub actual_minutes: Option<i64>,
    pub completed_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Assignment {
    #[serde(flatten)]
    pub item: Task,
    pub completed_subtasks: i64,
    pub total_subtasks: i64,
    pub remaining_minutes: Option<i64>,
    pub subtasks: Vec<Task>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskInput {
    pub title: String,
    pub description: Option<String>,
    pub notes: Option<String>,
    pub course_id: Option<i64>,
    pub category_id: Option<i64>,
    pub priority: String,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub planned_date: Option<String>,
    pub estimated_minutes: Option<i64>,
    pub actual_minutes: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Course {
    pub id: i64,
    pub name: String,
    pub color: String,
    pub semester: Option<String>,
    pub is_archived: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseInput {
    pub name: String,
    pub color: String,
    pub semester: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub color: String,
    pub is_archived: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryInput {
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanningSettings {
    pub daily_capacity_minutes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preferences {
    pub theme: String,
    pub default_task_minutes: i64,
    pub week_start_day: String,
    pub notifications_enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Assessment {
    pub id: i64,
    pub course_id: Option<i64>,
    pub assessment_type: String,
    pub assessment_date: String,
    pub assessment_time: String,
    pub location: String,
    pub delivery_mode: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssessmentInput {
    pub course_id: Option<i64>,
    pub assessment_type: String,
    pub assessment_date: String,
    pub assessment_time: String,
    pub location: String,
    pub delivery_mode: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Meeting {
    pub id: i64,
    pub name: String,
    pub course_id: Option<i64>,
    pub meeting_date: String,
    pub meeting_time: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MeetingInput {
    pub name: String,
    pub course_id: Option<i64>,
    pub meeting_date: String,
    pub meeting_time: String,
}
