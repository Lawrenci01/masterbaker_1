import * as SQLite from 'expo-sqlite';

const DB_NAME = 'masterbaker.db';

let _db = null;

export async function getDb() {
  if (_db) return _db;
  _db = await SQLite.openDatabaseAsync(DB_NAME);
  await initSchema(_db);
  return _db;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

async function initSchema(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS students (
      id          TEXT PRIMARY KEY,
      firstname   TEXT,
      lastname    TEXT,
      email       TEXT,
      role        TEXT,
      points      INTEGER DEFAULT 0,
      rank        INTEGER DEFAULT 0,
      raw_json    TEXT,
      synced_at   INTEGER
    );

    CREATE TABLE IF NOT EXISTS leaderboard_cache (
      id          TEXT PRIMARY KEY,
      firstname   TEXT,
      lastname    TEXT,
      email       TEXT,
      points      INTEGER DEFAULT 0,
      rank        INTEGER DEFAULT 0,
      synced_at   INTEGER
    );

    CREATE TABLE IF NOT EXISTS student_progress_cache (
      student_id    TEXT PRIMARY KEY,
      overview_json TEXT,
      games_json    TEXT,
      synced_at     INTEGER
    );

    CREATE TABLE IF NOT EXISTS game_progress (
      user_id       TEXT,
      game_id       TEXT,
      level_id      TEXT,
      score         INTEGER DEFAULT 0,
      completed     INTEGER DEFAULT 0,
      played_at     INTEGER,
      PRIMARY KEY (user_id, game_id, level_id)
    );

    CREATE TABLE IF NOT EXISTS coins_log (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id   TEXT,
      amount    INTEGER,
      reason    TEXT,
      logged_at INTEGER
    );
  `);
}

// ─── Students ─────────────────────────────────────────────────────────────────

export async function saveStudents(students) {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const s of students) {
      const id = String(
        s.id ?? s.user_id ?? s.userId ?? s.student_id ?? s.studentId ?? s.uid ?? s.email ?? Math.random()
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO students
          (id, firstname, lastname, email, role, points, rank, raw_json, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          s.firstname ?? s.firstName ?? s.first_name ?? null,
          s.lastname  ?? s.lastName  ?? s.last_name  ?? null,
          s.email ?? null,
          s.role ?? s.user_role ?? null,
          s.points ?? 0,
          s.rank ?? 0,
          JSON.stringify(s),
          now,
        ]
      );
    }
  });
}

export async function getStudents() {
  const db = await getDb();
  const rows = await db.getAllAsync(
    `SELECT * FROM students WHERE role IS NULL OR LOWER(role) = 'student' ORDER BY rank ASC`
  );
  return rows.map(r => ({
    ...JSON.parse(r.raw_json || '{}'),
    id: r.id,
    firstname: r.firstname,
    lastname: r.lastname,
    email: r.email,
    role: r.role,
    points: r.points,
    rank: r.rank,
  }));
}

// ─── Leaderboard cache ────────────────────────────────────────────────────────

export async function saveLeaderboard(entries) {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM leaderboard_cache`);
    for (const e of entries) {
      const id = String(
        e.id ?? e.user_id ?? e.userId ?? e.student_id ?? e.email ?? Math.random()
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO leaderboard_cache
          (id, firstname, lastname, email, points, rank, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          e.firstname ?? e.firstName ?? e.first_name ?? null,
          e.lastname  ?? e.lastName  ?? e.last_name  ?? null,
          e.email ?? null,
          e.points ?? 0,
          e.rank ?? 0,
          now,
        ]
      );
    }
  });
}

export async function getLeaderboard() {
  const db = await getDb();
  return db.getAllAsync(`SELECT * FROM leaderboard_cache ORDER BY rank ASC`);
}

// ─── Student progress cache ───────────────────────────────────────────────────

export async function saveStudentProgress(studentId, overview, games) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO student_progress_cache
      (student_id, overview_json, games_json, synced_at)
     VALUES (?, ?, ?, ?)`,
    [String(studentId), JSON.stringify(overview ?? null), JSON.stringify(games ?? null), Date.now()]
  );
}

export async function getStudentProgress(studentId) {
  const db = await getDb();
  const row = await db.getFirstAsync(
    `SELECT * FROM student_progress_cache WHERE student_id = ?`,
    [String(studentId)]
  );
  if (!row) return null;
  return {
    overview: row.overview_json ? JSON.parse(row.overview_json) : null,
    games:    row.games_json    ? JSON.parse(row.games_json)    : null,
    synced_at: row.synced_at,
  };
}

// ─── Game progress ────────────────────────────────────────────────────────────

export async function saveGameProgress(userId, gameId, levelId, score, completed) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO game_progress
      (user_id, game_id, level_id, score, completed, played_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [String(userId), gameId, levelId, score, completed ? 1 : 0, Date.now()]
  );
}

export async function getUserGameProgress(userId) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT * FROM game_progress WHERE user_id = ? ORDER BY played_at DESC`,
    [String(userId)]
  );
}

// ─── Coins log ────────────────────────────────────────────────────────────────

export async function logCoins(userId, amount, reason) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO coins_log (user_id, amount, reason, logged_at) VALUES (?, ?, ?, ?)`,
    [String(userId), amount, reason ?? null, Date.now()]
  );
}

export async function getCoinsLog(userId) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT * FROM coins_log WHERE user_id = ? ORDER BY logged_at DESC LIMIT 100`,
    [String(userId)]
  );
}

// ─── Utility ──────────────────────────────────────────────────────────────────

export async function clearCache() {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM leaderboard_cache;
    DELETE FROM student_progress_cache;
  `);
}

export async function closeDb() {
  if (_db) {
    await _db.closeAsync();
    _db = null;
  }
}
