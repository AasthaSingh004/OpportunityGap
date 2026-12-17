'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'app.db');

let dbInstance = null;

function getDb(dbPath = DB_PATH) {
  if (dbInstance && dbPath === DB_PATH) return dbInstance;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  if (dbPath === DB_PATH) dbInstance = db;
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'coordinator')),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      usn TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL DEFAULT '',
      branch TEXT NOT NULL DEFAULT 'CSE',
      academic_year INTEGER NOT NULL DEFAULT 3 CHECK (academic_year BETWEEN 1 AND 4),
      semester INTEGER NOT NULL DEFAULT 5 CHECK (semester BETWEEN 1 AND 8),
      cgpa REAL,
      active_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (active_backlogs >= 0 AND active_backlogs <= 20),
      aptitude_score REAL,
      coding_score REAL,
      communication_rating REAL,
      python INTEGER NOT NULL DEFAULT 0 CHECK (python IN (0, 1)),
      c_cpp INTEGER NOT NULL DEFAULT 0 CHECK (c_cpp IN (0, 1)),
      dsa INTEGER NOT NULL DEFAULT 0 CHECK (dsa IN (0, 1)),
      sql INTEGER NOT NULL DEFAULT 0 CHECK (sql IN (0, 1)),
      technical_skills_json TEXT NOT NULL DEFAULT '[]',
      target_role TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS semester_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
      sgpa REAL CHECK (sgpa IS NULL OR (sgpa >= 0 AND sgpa <= 10)),
      cgpa_cumulative REAL CHECK (cgpa_cumulative IS NULL OR (cgpa_cumulative >= 0 AND cgpa_cumulative <= 10)),
      aptitude_practice REAL CHECK (aptitude_practice IS NULL OR (aptitude_practice >= 0 AND aptitude_practice <= 100)),
      coding_practice REAL CHECK (coding_practice IS NULL OR (coding_practice >= 0 AND coding_practice <= 100)),
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, semester)
    );

    CREATE TABLE IF NOT EXISTS student_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      tech_stack TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Completed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_internships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      duration_weeks INTEGER NOT NULL DEFAULT 4,
      mode TEXT NOT NULL DEFAULT 'Onsite',
      year_label TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_certifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      issuer TEXT NOT NULL DEFAULT '',
      year_label TEXT NOT NULL DEFAULT '',
      credential_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roadmap_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, goal_id)
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organizer TEXT NOT NULL,
      category TEXT NOT NULL,
      scope TEXT NOT NULL CHECK (scope IN ('NIE Campus', 'External')),
      mode TEXT NOT NULL CHECK (mode IN ('Offline', 'Online', 'Hybrid')),
      location TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      deadline TEXT NOT NULL,
      deadline_status TEXT NOT NULL CHECK (deadline_status IN ('Open', 'Upcoming', 'Rolling', 'Closed')),
      description TEXT NOT NULL,
      source_url TEXT NOT NULL,
      verification_type TEXT NOT NULL CHECK (verification_type IN ('Verified Official Source', 'Sample / Admin-Managed Entry')),
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_opportunities (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      saved_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, opportunity_id)
    );
  `);
}

module.exports = { getDb, initSchema, DB_PATH };
