use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("{0}")]
    Validation(String),
    #[error("The requested record was not found")]
    NotFound,
    #[error("Application data could not be initialized: {0}")]
    Initialization(String),
    #[error("File operation failed: {0}")]
    Io(#[from] std::io::Error),
}

#[derive(Debug, Serialize)]
pub struct CommandError {
    pub message: String,
}

impl From<AppError> for CommandError {
    fn from(error: AppError) -> Self {
        Self {
            message: error.to_string(),
        }
    }
}

pub type AppResult<T> = Result<T, AppError>;
