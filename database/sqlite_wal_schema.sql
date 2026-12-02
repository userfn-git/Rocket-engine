-- =============================================================================
-- Rocket-engine External Isolated SQLite WAL Telemetry Schema
-- Runtime Location: %APPDATA%\Rocket-engine\rocket_engine_telemetry.db
-- Kept strictly outside src/ and src-tauri/ source trees for zero interference.
-- Synchronized with src-tauri/src/commands/mod.rs::init_telemetry_db
-- =============================================================================

PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS engine_sessions (
    session_id TEXT PRIMARY KEY,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    machine_guid TEXT NOT NULL,
    epic_account_id TEXT,
    engine_mode TEXT NOT NULL,
    tick_rate_hz INTEGER NOT NULL DEFAULT 1000
);

CREATE TABLE IF NOT EXISTS physics_calibrations (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    internal_deadzone REAL NOT NULL,
    dodge_deadzone REAL NOT NULL,
    curve_exponent REAL NOT NULL,
    ground_sense REAL NOT NULL,
    aerial_sense REAL NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES engine_sessions(session_id)
);

CREATE TABLE IF NOT EXISTS input_telemetry_ticks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    tick_index INTEGER NOT NULL,
    scancode_hex TEXT NOT NULL,
    key_name TEXT NOT NULL,
    velocity_uu REAL NOT NULL,
    is_supersonic INTEGER NOT NULL,
    latency_us INTEGER NOT NULL,
    timestamp_epoch INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS replay_analytics_vault (
    id TEXT PRIMARY KEY,
    match_name TEXT NOT NULL,
    correlation_rate REAL NOT NULL,
    ballchasing_id TEXT,
    telemetry_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);
