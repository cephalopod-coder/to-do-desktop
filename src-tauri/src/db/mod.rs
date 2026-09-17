use std::{
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use rusqlite::Connection;

use crate::error::{AppError, AppResult};

pub mod repository;

const INITIAL_MIGRATION: &str = include_str!("migrations/0001_initial.sql");
const ASSESSMENTS_MIGRATION: &str = include_str!("migrations/0002_assessments.sql");
const MEETINGS_MIGRATION: &str =
    include_str!("migrations/0003_meetings_and_assessment_locations.sql");
const LATEST_SCHEMA_VERSION: i64 = 3;

pub struct Database {
    connection: std::sync::Mutex<Connection>,
    path: PathBuf,
}

impl Database {
    pub fn open(path: &Path) -> AppResult<Self> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| AppError::Initialization(error.to_string()))?;
        }
        let connection = Connection::open(path)?;
        connection.pragma_update(None, "foreign_keys", true)?;
        migrate(&connection)?;
        Ok(Self {
            connection: std::sync::Mutex::new(connection),
            path: path.to_path_buf(),
        })
    }

    #[cfg(test)]
    pub fn in_memory() -> AppResult<Self> {
        let connection = Connection::open_in_memory()?;
        connection.pragma_update(None, "foreign_keys", true)?;
        migrate(&connection)?;
        Ok(Self {
            connection: std::sync::Mutex::new(connection),
            path: PathBuf::from(":memory:"),
        })
    }

    pub fn with_connection<T>(
        &self,
        operation: impl FnOnce(&Connection) -> AppResult<T>,
    ) -> AppResult<T> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| AppError::Initialization("database lock was poisoned".into()))?;
        operation(&connection)
    }

    pub fn backup(&self, destination: &Path) -> AppResult<()> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| AppError::Initialization("database lock was poisoned".into()))?;
        connection.backup(rusqlite::MAIN_DB, destination, None)?;
        Ok(())
    }

    pub fn restore(&self, source: &Path) -> AppResult<PathBuf> {
        let candidate =
            Connection::open_with_flags(source, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let integrity: String =
            candidate.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
        if integrity != "ok" {
            return Err(AppError::Validation(
                "The selected backup failed SQLite integrity validation".into(),
            ));
        }
        let version: i64 =
            candidate.query_row("SELECT MAX(version) FROM schema_migrations", [], |row| {
                row.get(0)
            })?;
        if version != LATEST_SCHEMA_VERSION {
            return Err(AppError::Validation(format!(
                "Unsupported backup schema version: {version}"
            )));
        }
        drop(candidate);
        let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| AppError::Initialization(error.to_string()))?
            .as_secs();
        let safety_path = self
            .path
            .with_file_name(format!("study-plan-before-restore-{timestamp}.sqlite"));
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| AppError::Initialization("database lock was poisoned".into()))?;
        connection.backup(rusqlite::MAIN_DB, &safety_path, None)?;
        connection.restore(
            rusqlite::MAIN_DB,
            source,
            None::<fn(rusqlite::backup::Progress)>,
        )?;
        connection.pragma_update(None, "foreign_keys", true)?;
        Ok(safety_path)
    }
}

fn migrate(connection: &Connection) -> AppResult<()> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);",
    )?;
    for (version, sql) in [
        (1, INITIAL_MIGRATION),
        (2, ASSESSMENTS_MIGRATION),
        (3, MEETINGS_MIGRATION),
    ] {
        let applied = connection.query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = ?)",
            [version],
            |row| row.get::<_, bool>(0),
        )?;
        if !applied {
            let transaction = connection.unchecked_transaction()?;
            transaction.execute_batch(sql)?;
            transaction.execute(
                "INSERT INTO schema_migrations(version) VALUES (?)",
                [version],
            )?;
            transaction.commit()?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migration_is_repeatable() {
        let database = Database::in_memory().expect("database should initialize");
        database
            .with_connection(migrate)
            .expect("second migration run should succeed");
    }

    #[test]
    fn upgrades_a_version_one_database() {
        let connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch(
                "CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);",
            )
            .unwrap();
        connection.execute_batch(INITIAL_MIGRATION).unwrap();
        connection
            .execute("INSERT INTO schema_migrations(version) VALUES (1)", [])
            .unwrap();

        migrate(&connection).unwrap();

        let assessment_table_exists: bool = connection
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'assessments')",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert!(assessment_table_exists);
    }

    #[test]
    fn backup_restore_round_trip_creates_safety_copy() {
        let suffix = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let directory = std::env::temp_dir().join(format!("study-plan-test-{suffix}"));
        fs::create_dir_all(&directory).unwrap();
        let database_path = directory.join("live.sqlite");
        let backup_path = directory.join("backup.sqlite");
        let database = Database::open(&database_path).unwrap();
        database
            .with_connection(|connection| {
                connection.execute(
                    "INSERT INTO items(kind, title, priority) VALUES ('task', 'Keep me', 'medium')",
                    [],
                )?;
                Ok(())
            })
            .unwrap();
        database.backup(&backup_path).unwrap();
        database
            .with_connection(|connection| {
                connection.execute("DELETE FROM items", [])?;
                Ok(())
            })
            .unwrap();
        let safety = database.restore(&backup_path).unwrap();
        let count = database
            .with_connection(|connection| {
                Ok(connection
                    .query_row("SELECT COUNT(*) FROM items", [], |row| row.get::<_, i64>(0))?)
            })
            .unwrap();
        assert_eq!(count, 1);
        assert!(safety.exists());
        drop(database);
        fs::remove_dir_all(directory).unwrap();
    }
}
