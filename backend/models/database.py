"""
═══════════════════════════════════════════
Database Layer — TeamFit AI
Supports PostgreSQL (production) and SQLite (dev/fallback).
Reads DATABASE_URL from environment.
═══════════════════════════════════════════
"""

import os
import logging
import threading
import uuid
import secrets
import string
import json
from contextlib import closing, contextmanager, nullcontext
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash

logger = logging.getLogger("teamfit")

# ═══════════════════════════════════════════
#  CONNECTION FACTORY
# ═══════════════════════════════════════════

DATABASE_URL = os.environ.get("DATABASE_URL", "")

# Detect database engine
_use_postgres = DATABASE_URL.startswith("postgres")
_db_lock = threading.Lock()
_SQLITE_TIMEOUT_SECONDS = 30

# SQLite path (fallback)
_SQLITE_PATH = os.environ.get("SQLITE_PATH") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "teamfit.db")


def _ph(n=1):
    """Return the correct placeholder(s) for the active DB engine.
    _ph()  → '%s' or '?'
    _ph(3) → '%s, %s, %s' or '?, ?, ?'
    """
    p = "%s" if _use_postgres else "?"
    return ", ".join([p] * n)


def get_db():
    """Return a database connection (PostgreSQL or SQLite)."""
    if _use_postgres:
        try:
            import psycopg2
            import psycopg2.extras
            conn = psycopg2.connect(DATABASE_URL)
            conn.autocommit = False
            return conn
        except Exception:
            logger.exception("PostgreSQL connection failed")
            from config import Config
            if Config.IS_PRODUCTION:
                raise
            # In development only, allow local SQLite as a convenience.
    # SQLite fallback
    import sqlite3
    # Render currently runs the free backend on SQLite. Give concurrent
    # requests time to acquire SQLite's single-writer lock instead of failing
    # login/registration immediately with "database is locked".
    conn = sqlite3.connect(
        _SQLITE_PATH,
        timeout=_SQLITE_TIMEOUT_SECONDS,
        check_same_thread=False,
    )
    conn.row_factory = sqlite3.Row
    conn.execute(f"PRAGMA busy_timeout = {_SQLITE_TIMEOUT_SECONDS * 1000}")
    return conn


def _fetchone(conn, sql, params=()):
    """Execute a query and return one row as a dict (or None)."""
    cur = _cursor(conn)
    cur.execute(sql, params)
    row = cur.fetchone()
    cur.close()
    if row is None:
        return None
    return dict(row)


def _fetchall(conn, sql, params=()):
    """Execute a query and return all rows as list of dicts."""
    cur = _cursor(conn)
    cur.execute(sql, params)
    rows = cur.fetchall()
    cur.close()
    return [dict(r) for r in rows]


def _execute(conn, sql, params=()):
    """Execute a write query and return the cursor."""
    cur = _cursor(conn)
    cur.execute(sql, params)
    return cur


def _cursor(conn):
    """Create a cursor with dict support."""
    if _use_postgres:
        import psycopg2.extras
        return conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    return conn.cursor()


# ═══════════════════════════════════════════
#  TABLE CREATION
# ═══════════════════════════════════════════


def init_db():
    """Create tables if they don't exist. Works for both PostgreSQL and SQLite."""
    conn = get_db()
    cur = _cursor(conn)

    if not _use_postgres:
        # Set journal mode during initialization only. Running this pragma on
        # every connection can itself contend for an exclusive lock.
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA synchronous=NORMAL")

    if _use_postgres:
        # PostgreSQL DDL
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                avatar TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS students (
                id SERIAL PRIMARY KEY,
                name TEXT UNIQUE NOT NULL,
                keystrokes INTEGER DEFAULT 0,
                score INTEGER DEFAULT 0,
                activity TEXT DEFAULT 'idle',
                role TEXT DEFAULT '',
                contribution REAL DEFAULT 0.0,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                join_code TEXT UNIQUE NOT NULL,
                title TEXT DEFAULT 'Coding Session',
                created_by TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS session_members (
                id SERIAL PRIMARY KEY,
                session_id TEXT NOT NULL,
                user_name TEXT NOT NULL,
                role TEXT DEFAULT 'member',
                joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(session_id, user_name)
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS keystroke_log (
                id SERIAL PRIMARY KEY,
                student_name TEXT NOT NULL,
                keystrokes INTEGER NOT NULL,
                activity TEXT DEFAULT 'idle',
                logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS session_activity (
                session_id TEXT NOT NULL,
                user_name TEXT NOT NULL,
                keystrokes INTEGER NOT NULL DEFAULT 0,
                activity TEXT NOT NULL DEFAULT 'idle',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(session_id, user_name)
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS exam_questions (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                title TEXT NOT NULL,
                statement TEXT NOT NULL,
                examples_json TEXT NOT NULL DEFAULT '[]',
                starter_code TEXT NOT NULL DEFAULT '',
                test_cases_json TEXT NOT NULL DEFAULT '[]',
                max_score INTEGER NOT NULL DEFAULT 100,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS exam_submissions (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                question_id TEXT NOT NULL,
                student_name TEXT NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                passed_tests INTEGER NOT NULL DEFAULT 0,
                total_tests INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL,
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("ALTER TABLE exam_questions ADD COLUMN IF NOT EXISTS concept TEXT NOT NULL DEFAULT ''")
        cur.execute("ALTER TABLE sessions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'")
        cur.execute("ALTER TABLE sessions ADD COLUMN IF NOT EXISTS draft_version INTEGER NOT NULL DEFAULT 0")
        cur.execute("ALTER TABLE sessions ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'listed'")
    else:
        # SQLite DDL
        cur.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                avatar TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                keystrokes INTEGER DEFAULT 0,
                score INTEGER DEFAULT 0,
                activity TEXT DEFAULT 'idle',
                role TEXT DEFAULT '',
                contribution REAL DEFAULT 0.0,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                join_code TEXT UNIQUE NOT NULL,
                title TEXT DEFAULT 'Coding Session',
                created_by TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS session_members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                user_name TEXT NOT NULL,
                role TEXT DEFAULT 'member',
                joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(session_id, user_name)
            );

            CREATE TABLE IF NOT EXISTS keystroke_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_name TEXT NOT NULL,
                keystrokes INTEGER NOT NULL,
                activity TEXT DEFAULT 'idle',
                logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS session_activity (
                session_id TEXT NOT NULL,
                user_name TEXT NOT NULL,
                keystrokes INTEGER NOT NULL DEFAULT 0,
                activity TEXT NOT NULL DEFAULT 'idle',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(session_id, user_name)
            );

            CREATE TABLE IF NOT EXISTS exam_questions (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                title TEXT NOT NULL,
                statement TEXT NOT NULL,
                examples_json TEXT NOT NULL DEFAULT '[]',
                starter_code TEXT NOT NULL DEFAULT '',
                test_cases_json TEXT NOT NULL DEFAULT '[]',
                max_score INTEGER NOT NULL DEFAULT 100,
                position INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS exam_submissions (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                question_id TEXT NOT NULL,
                student_name TEXT NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                passed_tests INTEGER NOT NULL DEFAULT 0,
                total_tests INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL,
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
        session_columns = {row[1] for row in conn.execute("PRAGMA table_info(sessions)").fetchall()}
        if "status" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN status TEXT NOT NULL DEFAULT 'open'")

        if "draft_version" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN draft_version INTEGER NOT NULL DEFAULT 0")

        if "access_mode" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN access_mode TEXT NOT NULL DEFAULT 'listed'")

        question_columns = {row[1] for row in conn.execute("PRAGMA table_info(exam_questions)").fetchall()}
        if "concept" not in question_columns:
            conn.execute("ALTER TABLE exam_questions ADD COLUMN concept TEXT NOT NULL DEFAULT ''")

    cur.execute("""
        CREATE TABLE IF NOT EXISTS account_drafts (
            user_id TEXT NOT NULL,
            draft_key TEXT NOT NULL,
            payload TEXT NOT NULL,
            PRIMARY KEY (user_id, draft_key)
        )
    """)
    cur.execute("""CREATE INDEX IF NOT EXISTS exam_questions_position_idx
                   ON exam_questions(session_id, position)""")
    cur.execute("""CREATE INDEX IF NOT EXISTS exam_submissions_results_idx
                   ON exam_submissions(session_id, student_name, question_id, score DESC)""")
    cur.execute("""CREATE INDEX IF NOT EXISTS exam_submissions_student_idx
                   ON exam_submissions(student_name, session_id)""")
    cur.close()
    conn.commit()
    conn.close()
    db_type = "PostgreSQL" if _use_postgres else "SQLite"
    logger.info(f"Database tables initialized ({db_type})")


# ═══════════════════════════════════════════
#  USER OPERATIONS
# ═══════════════════════════════════════════


def seed_users():
    """Seed demo users if they don't exist."""
    from config import Config
    if Config.IS_PRODUCTION:
        logger.info("Skipping demo account seeding in production")
        return
    conn = get_db()

    demo_users = [
        ("s1", "Daksh", "daksh@teamfit.ai", "demo123", "student", ""),
        ("s2", "Harry", "harry@teamfit.ai", "demo123", "student", ""),
        ("s3", "Rohan", "student@teamfit.ai", "demo123", "student", ""),
        ("s4", "Sarah", "sarah@teamfit.ai", "demo123", "student", ""),
        ("p1", "Dr. Smith", "professor@teamfit.ai", "demo123", "professor", ""),
    ]

    for uid, name, email, pwd, role, avatar in demo_users:
        pwd = generate_password_hash(pwd)
        if _use_postgres:
            _execute(conn,
                f"INSERT INTO users (id, name, email, password, role, avatar) VALUES ({_ph(6)}) ON CONFLICT DO NOTHING",
                (uid, name, email, pwd, role, avatar),
            )
        else:
            _execute(conn,
                f"INSERT OR IGNORE INTO users (id, name, email, password, role, avatar) VALUES ({_ph(6)})",
                (uid, name, email, pwd, role, avatar),
            )

    conn.commit()
    conn.close()


def get_user_by_email(email: str) -> dict:
    conn = get_db()
    row = _fetchone(conn, f"SELECT * FROM users WHERE email = {_ph()}", (email,))
    conn.close()
    return row


def get_user_by_name(name: str) -> dict:
    conn = get_db()
    row = _fetchone(conn, f"SELECT id FROM users WHERE lower(name) = {_ph()}", (name.lower(),))
    conn.close()
    return row


def update_user_password(email: str, password_hash: str):
    conn = get_db()
    _execute(conn, f"UPDATE users SET password = {_ph()} WHERE email = {_ph()}", (password_hash, email))
    conn.commit()
    conn.close()


def create_user(uid: str, name: str, email: str, password: str, role: str) -> dict:
    with _db_lock:
        conn = get_db()
        _execute(conn,
            f"INSERT INTO users (id, name, email, password, role) VALUES ({_ph(5)})",
            (uid, name, email, password, role),
        )
        conn.commit()
        conn.close()
    return {"id": uid, "name": name, "email": email, "role": role, "avatar": ""}


def create_or_get_user(uid: str, name: str, email: str, password: str, role: str) -> dict:
    """Atomically create a user or return the existing account for that email.

    Google sign-in may retry the same first-login request while multiple
    browser tabs or network retries are in flight. This makes account
    provisioning idempotent without weakening normal password registration.
    """
    with _db_lock:
        conn = get_db()
        try:
            _execute(
                conn,
                f"INSERT INTO users (id, name, email, password, role) VALUES ({_ph(5)}) ON CONFLICT(email) DO NOTHING",
                (uid, name, email, password, role),
            )
            user = _fetchone(conn, f"SELECT * FROM users WHERE email = {_ph()}", (email,))
            conn.commit()
            if user is None:
                raise RuntimeError("Account could not be created or loaded")
            return user
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


# ═══════════════════════════════════════════
#  STUDENT OPERATIONS
# ═══════════════════════════════════════════


def seed_students():
    """Seed demo students if they don't exist."""
    from config import Config
    if Config.IS_PRODUCTION:
        logger.info("Skipping demo student seeding in production")
        return
    conn = get_db()

    demo_students = [
        ("Daksh", 0, 0, "idle", "Lead Developer"),
        ("Harry", 0, 0, "idle", "UI Designer"),
    ]

    for name, ks, score, act, role in demo_students:
        if _use_postgres:
            _execute(conn,
                f"INSERT INTO students (name, keystrokes, score, activity, role) VALUES ({_ph(5)}) ON CONFLICT DO NOTHING",
                (name, ks, score, act, role),
            )
        else:
            _execute(conn,
                f"INSERT OR IGNORE INTO students (name, keystrokes, score, activity, role) VALUES ({_ph(5)})",
                (name, ks, score, act, role),
            )

    conn.commit()
    conn.close()


def upsert_student(name: str, keystrokes: int = 0, score: int = 0, activity: str = "idle", role: str = "") -> dict:
    """Insert or update student. Keystrokes are INCREMENTED, not overwritten."""
    now = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
    with _db_lock:
        conn = get_db()
        existing = _fetchone(conn, f"SELECT * FROM students WHERE name = {_ph()}", (name,))

        if existing:
            # INCREMENT keystrokes
            new_ks = existing["keystrokes"] + keystrokes
            new_score = score if score > 0 else existing["score"]
            _execute(conn,
                f"""UPDATE students SET keystrokes = {_ph()}, score = {_ph()}, activity = {_ph()},
                   role = CASE WHEN {_ph()} != '' THEN {_ph()} ELSE role END, updated_at = {_ph()}
                   WHERE name = {_ph()}""",
                (new_ks, new_score, activity, role, role, now, name),
            )
        else:
            _execute(conn,
                f"INSERT INTO students (name, keystrokes, score, activity, role, updated_at) VALUES ({_ph(6)})",
                (name, keystrokes, score, activity, role, now),
            )

        # Log the keystroke batch
        if keystrokes > 0:
            _execute(conn,
                f"INSERT INTO keystroke_log (student_name, keystrokes, activity) VALUES ({_ph(3)})",
                (name, keystrokes, activity),
            )

        conn.commit()

        # Recalculate ALL contributions
        _recalculate_contributions(conn)

        row = _fetchone(conn, f"SELECT * FROM students WHERE name = {_ph()}", (name,))
        conn.close()
    return row if row else {}


def get_all_students() -> list:
    conn = get_db()
    rows = _fetchall(conn, "SELECT * FROM students ORDER BY keystrokes DESC")
    conn.close()
    return rows


def get_student_by_name(name: str) -> dict:
    conn = get_db()
    row = _fetchone(conn, f"SELECT * FROM students WHERE name = {_ph()}", (name,))
    conn.close()
    return row


def delete_student(name: str) -> bool:
    with _db_lock:
        conn = get_db()
        cur = _execute(conn, f"DELETE FROM students WHERE name = {_ph()}", (name,))
        affected = cur.rowcount
        cur.close()
        _execute(conn, f"DELETE FROM keystroke_log WHERE student_name = {_ph()}", (name,))
        _recalculate_contributions(conn)
        conn.commit()
        conn.close()
        return affected > 0


def _recalculate_contributions(conn):
    """Recalculates contribution percentages for ALL students based on keystrokes."""
    row = _fetchone(conn, "SELECT SUM(keystrokes) as total FROM students")
    total = (row["total"] if row else 0) or 0

    students = _fetchall(conn, "SELECT name, keystrokes FROM students")
    for s in students:
        contrib = round((s["keystrokes"] / total) * 100, 1) if total > 0 else 0
        _execute(conn, f"UPDATE students SET contribution = {_ph()} WHERE name = {_ph()}", (contrib, s["name"]))
    conn.commit()


def update_student_score(name: str, score: int, activity: str = "submitted"):
    """Update just the score and activity for a student."""
    now = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
    with _db_lock:
        conn = get_db()
        _execute(conn,
            f"UPDATE students SET score = {_ph()}, activity = {_ph()}, updated_at = {_ph()} WHERE name = {_ph()}",
            (score, activity, now, name),
        )
        conn.commit()
        conn.close()


def auto_idle_stale_students(timeout_seconds: int = 10):
    """Mark students as 'idle' if they haven't sent an update recently."""
    with _db_lock:
        conn = get_db()
        if _use_postgres:
            _execute(conn,
                f"""UPDATE students SET activity = 'idle'
                   WHERE activity != 'idle'
                   AND updated_at < NOW() - ({_ph()} * INTERVAL '1 second')""",
                (timeout_seconds,),
            )
        else:
            _execute(conn,
                f"""UPDATE students SET activity = 'idle'
                   WHERE activity != 'idle'
                   AND julianday(updated_at) < julianday('now', {_ph()} || ' seconds')""",
                (f"-{timeout_seconds}",),
            )
        conn.commit()
        conn.close()


# ═══════════════════════════════════════════
#  ANALYTICS HELPERS
# ═══════════════════════════════════════════


def get_keystroke_history(student_name: str = None, limit: int = 50) -> list:
    """Get recent keystroke log entries."""
    conn = get_db()
    if student_name:
        rows = _fetchall(conn,
            f"SELECT * FROM keystroke_log WHERE student_name = {_ph()} ORDER BY logged_at DESC LIMIT {_ph()}",
            (student_name, limit),
        )
    else:
        rows = _fetchall(conn,
            f"SELECT * FROM keystroke_log ORDER BY logged_at DESC LIMIT {_ph()}",
            (limit,),
        )
    conn.close()
    return rows


# ═══════════════════════════════════════════
#  SESSION OPERATIONS
# ═══════════════════════════════════════════


def _generate_join_code():
    """Generate an 8-character cryptographically random join code."""
    chars = string.ascii_uppercase + string.digits
    code = "TF-" + "".join(secrets.choice(chars) for _ in range(8))
    return code


def _insert_exam_questions(conn, session_id, questions):
    for position, question in enumerate(questions or []):
        _execute(conn,
            f"""INSERT INTO exam_questions
               (id, session_id, title, statement, examples_json, starter_code,
                test_cases_json, max_score, position, concept)
               VALUES ({_ph(10)})""",
            (str(uuid.uuid4()), session_id, question["title"], question["statement"],
             json.dumps(question["examples"]), question["starter_code"],
             json.dumps(question["test_cases"]), question["max_score"], position, question.get("concept", "")),
        ).close()


def create_session(created_by: str, title: str = "Coding Session", questions: list = None, access_mode: str = "listed") -> dict:
    """Create a professor-owned draft exam and its questions."""
    session_id = str(uuid.uuid4())
    join_code = _generate_join_code()

    with _db_lock, closing(get_db()) as conn:
        # Ensure unique join_code
        while _fetchone(conn, f"SELECT id FROM sessions WHERE join_code = {_ph()}", (join_code,)):
            join_code = _generate_join_code()

        _execute(conn,
            f"INSERT INTO sessions (id, join_code, title, created_by, status, access_mode) VALUES ({_ph(6)})",
            (session_id, join_code, title, created_by, "draft", access_mode),
        )
        # Auto-add creator as member
        _execute(conn,
            f"INSERT INTO session_members (session_id, user_name, role) VALUES ({_ph(3)})",
            (session_id, created_by, "professor"),
        )
        _insert_exam_questions(conn, session_id, questions)
        conn.commit()

    return {
        "session_id": session_id,
        "join_code": join_code,
        "title": title,
        "created_by": created_by,
        "status": "draft",
        "access_mode": access_mode,
    }


def join_session(user_name: str, session_id: str = None, join_code: str = None) -> dict:
    """Join a session by session_id or join_code."""
    with _db_lock:
        conn = get_db()

        if join_code:
            session = _fetchone(conn,
                f"SELECT * FROM sessions WHERE join_code = {_ph()}", (join_code.upper(),)
            )
        elif session_id:
            session = _fetchone(conn,
                f"SELECT * FROM sessions WHERE id = {_ph()}", (session_id,)
            )
        else:
            conn.close()
            return None

        if not session:
            conn.close()
            return None
        if session.get("status") != "open":
            conn.close()
            return None
        if _use_postgres:
            session = _fetchone(conn, f"SELECT * FROM sessions WHERE id = {_ph()} AND status = 'open' FOR UPDATE",
                                (session["id"],))
            if not session:
                conn.close()
                return None

        if session["access_mode"] == "invite" and not join_code:
            membership = _fetchone(conn,
                f"SELECT 1 FROM session_members WHERE session_id = {_ph()} AND user_name = {_ph()} AND role != 'professor'",
                (session["id"], user_name),
            )
            if not membership:
                conn.close()
                return None

        # Add member (skip if already joined)
        if _use_postgres:
            _execute(conn,
                f"INSERT INTO session_members (session_id, user_name) VALUES ({_ph(2)}) ON CONFLICT DO NOTHING",
                (session["id"], user_name),
            )
        else:
            _execute(conn,
                f"INSERT OR IGNORE INTO session_members (session_id, user_name) VALUES ({_ph(2)})",
                (session["id"], user_name),
            )

        # Also ensure student record exists
        existing = _fetchone(conn, f"SELECT * FROM students WHERE name = {_ph()}", (user_name,))
        if not existing:
            _execute(conn,
                f"INSERT INTO students (name, keystrokes, score, activity, role) VALUES ({_ph(5)})",
                (user_name, 0, 0, "idle", ""),
            )

        conn.commit()
        conn.close()

    return session


def get_session_members(session_id: str) -> list:
    """Get all members in a session."""
    conn = get_db()
    rows = _fetchall(conn,
        f"""SELECT sm.user_name, sm.role, sm.joined_at,
                  COALESCE(sa.keystrokes, 0) AS keystrokes,
                  COALESCE(sa.activity, 'idle') AS activity
           FROM session_members sm
           LEFT JOIN session_activity sa
             ON sa.session_id = sm.session_id AND sa.user_name = sm.user_name
           WHERE sm.session_id = {_ph()}
           ORDER BY sm.joined_at ASC""",
        (session_id,),
    )
    conn.close()
    total = sum(row.get("keystrokes", 0) or 0 for row in rows)
    for row in rows:
        row["contribution"] = round((row.get("keystrokes", 0) / total) * 100, 1) if total else 0
    return rows


def record_session_activity(session_id: str, user_name: str, keystrokes: int, activity: str) -> bool:
    """Increment activity only for a user who is a member of that session."""
    with _db_lock:
        conn = get_db()
        membership = _fetchone(conn,
            f"SELECT 1 FROM session_members WHERE session_id = {_ph()} AND user_name = {_ph()}",
            (session_id, user_name),
        )
        if not membership:
            conn.close()
            return False
        if _use_postgres:
            _execute(conn,
                f"""INSERT INTO session_activity (session_id, user_name, keystrokes, activity, updated_at)
                   VALUES ({_ph(4)}, {_ph()})
                   ON CONFLICT (session_id, user_name) DO UPDATE SET
                   keystrokes = session_activity.keystrokes + EXCLUDED.keystrokes,
                   activity = EXCLUDED.activity, updated_at = CURRENT_TIMESTAMP""",
                (session_id, user_name, keystrokes, activity, datetime.now(timezone.utc).replace(tzinfo=None)),
            )
        else:
            _execute(conn,
                f"""INSERT INTO session_activity (session_id, user_name, keystrokes, activity, updated_at)
                   VALUES ({_ph(5)})
                   ON CONFLICT(session_id, user_name) DO UPDATE SET
                   keystrokes = session_activity.keystrokes + excluded.keystrokes,
                   activity = excluded.activity, updated_at = excluded.updated_at""",
                (session_id, user_name, keystrokes, activity,
                 datetime.now(timezone.utc).replace(tzinfo=None).isoformat()),
            )
        conn.commit()
        conn.close()
    return True


def get_session_by_code(join_code: str) -> dict:
    """Look up a session by its join code."""
    conn = get_db()
    row = _fetchone(conn, f"SELECT * FROM sessions WHERE join_code = {_ph()}", (join_code.upper(),))
    conn.close()
    return row


def get_session(session_id: str, *, connection=None) -> dict:
    with nullcontext(connection) if connection is not None else closing(get_db()) as conn:
        return _fetchone(conn, f"SELECT * FROM sessions WHERE id = {_ph()}", (session_id,))


def start_session(session_id: str, professor_name: str) -> bool:
    with _db_lock:
        conn = get_db()
        session = _fetchone(conn,
            f"SELECT id FROM sessions WHERE id = {_ph()} AND created_by = {_ph()}",
            (session_id, professor_name),
        )
        question = _fetchone(conn,
            f"SELECT id FROM exam_questions WHERE session_id = {_ph()} LIMIT 1", (session_id,)
        )
        if not session or not question:
            conn.close()
            return False
        cursor = _execute(conn, f"UPDATE sessions SET status = 'open' WHERE id = {_ph()} AND status = 'draft'", (session_id,))
        changed = cursor.rowcount == 1
        cursor.close()
        conn.commit()
        conn.close()
    return changed


def close_session(session_id: str, professor_name: str) -> bool:
    with _db_lock:
        conn = get_db()
        cursor = _execute(conn,
            f"UPDATE sessions SET status = 'closed' WHERE id = {_ph()} AND created_by = {_ph()} AND status = 'open'",
            (session_id, professor_name),
        )
        changed = cursor.rowcount > 0
        conn.commit()
        conn.close()
    return changed


def _decode_exam_questions(rows, include_tests):
    for row in rows:
        row["examples"] = json.loads(row.pop("examples_json") or "[]")
        test_cases = row.pop("test_cases_json", None)
        if include_tests:
            row["test_cases"] = json.loads(test_cases or "[]")
    return rows


def list_exam_questions(session_id: str, include_tests: bool = False, *, connection=None) -> list:
    with nullcontext(connection) if connection is not None else closing(get_db()) as conn:
        rows = _fetchall(conn,
            f"SELECT * FROM exam_questions WHERE session_id = {_ph()} ORDER BY position ASC",
            (session_id,),
        )
    return _decode_exam_questions(rows, include_tests)


def list_open_exams(student_name=None) -> list:
    conn = get_db()
    rows = _fetchall(conn,
        f"""SELECT id, title, created_by, created_at, access_mode FROM sessions s
           WHERE status = 'open' AND EXISTS (
             SELECT 1 FROM exam_questions q WHERE q.session_id = s.id
           ) AND (access_mode = 'listed' OR EXISTS (
             SELECT 1 FROM session_members sm WHERE sm.session_id = s.id AND sm.user_name = {_ph()}
               AND sm.role != 'professor'
           )) ORDER BY created_at DESC, id""",
        (student_name,),
    )
    for row in rows:
        count = _fetchone(conn,
            f"SELECT COUNT(*) AS count FROM session_members WHERE session_id = {_ph()} AND role != 'professor'", (row["id"],)
        )
        row["member_count"] = count["count"] if count else 0
    conn.close()
    return rows


def get_exam_question(question_id: str, session_id: str) -> dict:
    conn = get_db()
    row = _fetchone(conn,
        f"SELECT * FROM exam_questions WHERE id = {_ph()} AND session_id = {_ph()}",
        (question_id, session_id),
    )
    conn.close()
    if row:
        row["examples"] = json.loads(row.pop("examples_json") or "[]")
        row["test_cases"] = json.loads(row.pop("test_cases_json") or "[]")
    return row


def store_exam_submission(session_id: str, question_id: str, student_name: str,
                          score: int, passed_tests: int, total_tests: int, status: str) -> dict:
    submission_id = str(uuid.uuid4())
    with _db_lock, closing(get_db()) as conn:
        if _use_postgres:
            session = _fetchone(conn, f"SELECT status FROM sessions WHERE id = {_ph()} FOR UPDATE", (session_id,))
        else:
            conn.execute("BEGIN IMMEDIATE")
            session = _fetchone(conn, f"SELECT status FROM sessions WHERE id = {_ph()}", (session_id,))
        if not session or session["status"] != "open":
            return None
        _execute(conn,
            f"""INSERT INTO exam_submissions
               (id, session_id, question_id, student_name, score, passed_tests, total_tests, status)
               VALUES ({_ph(8)})""",
            (submission_id, session_id, question_id, student_name, score, passed_tests, total_tests, status),
        ).close()
        conn.commit()
    return {"id": submission_id, "score": score, "passed_tests": passed_tests,
            "total_tests": total_tests, "status": status}


def get_exam_leaderboard(session_id: str, *, connection=None) -> list:
    with nullcontext(connection) if connection is not None else closing(get_db()) as conn:
        rows = _fetchall(conn,
            f"""SELECT sm.user_name,
                      COALESCE(SUM(best.score), 0) AS score,
                      COALESCE(SUM(q.max_score), 0) AS max_score,
                      COUNT(DISTINCT q.id) AS questions_total,
                      COUNT(DISTINCT CASE WHEN best.score = q.max_score THEN q.id END) AS questions_solved
               FROM session_members sm
               LEFT JOIN exam_questions q ON q.session_id = sm.session_id
               LEFT JOIN (
                   SELECT session_id, question_id, student_name, MAX(score) AS score
                   FROM exam_submissions WHERE session_id = {_ph()}
                   GROUP BY session_id, question_id, student_name
               ) best ON best.session_id = sm.session_id AND best.question_id = q.id
                    AND best.student_name = sm.user_name
               WHERE sm.session_id = {_ph()} AND sm.role != 'professor'
               GROUP BY sm.user_name
               ORDER BY score DESC, sm.user_name ASC""",
            (session_id, session_id),
        )
    for index, row in enumerate(rows, start=1):
        row["rank"] = index
    return rows


def get_exam_question_breakdown(session_id: str, student_name: str | None = None, *, connection=None) -> list:
    """Best recorded score and test outcomes for each student/question pair."""
    student_filter = f" AND student_name = {_ph()}" if student_name is not None else ""
    params = (session_id, student_name) if student_name is not None else (session_id,)
    with nullcontext(connection) if connection is not None else closing(get_db()) as conn:
        rows = _fetchall(conn,
            f"""WITH ranked AS (
                   SELECT sub.*, COUNT(*) OVER (
                       PARTITION BY student_name, question_id
                   ) AS attempts, ROW_NUMBER() OVER (
                       PARTITION BY student_name, question_id
                       ORDER BY score DESC, passed_tests DESC, submitted_at DESC, id DESC
                   ) AS result_order
                   FROM exam_submissions sub WHERE session_id = {_ph()}{student_filter}
               )
               SELECT sub.student_name, q.id AS question_id, q.title AS question_title,
                      q.max_score, sub.score, sub.passed_tests, sub.total_tests, sub.status, sub.attempts
               FROM ranked sub JOIN exam_questions q ON q.id = sub.question_id
               WHERE sub.result_order = 1 ORDER BY sub.student_name, q.position""",
            params,
        )
    return rows


def get_student_exam_progress(student_name: str) -> dict:
    conn = get_db()
    exams = _fetchall(conn,
        f"""SELECT s.id, s.title, s.status, s.created_by, s.created_at,
                  COUNT(DISTINCT q.id) AS questions_total,
                  COALESCE(SUM(best.score), 0) AS earned_score,
                  COALESCE(SUM(q.max_score), 0) AS possible_score,
                  MAX(best.last_submitted_at) AS last_submitted_at
           FROM session_members sm
           JOIN sessions s ON s.id = sm.session_id
           LEFT JOIN exam_questions q ON q.session_id = s.id
           LEFT JOIN (
               SELECT session_id, question_id, student_name, MAX(score) AS score, MAX(submitted_at) AS last_submitted_at
               FROM exam_submissions GROUP BY session_id, question_id, student_name
           ) best ON best.session_id = s.id AND best.question_id = q.id
                AND best.student_name = sm.user_name
           WHERE sm.user_name = {_ph()}
           GROUP BY s.id
           ORDER BY s.created_at DESC""",
        (student_name,),
    )
    submissions = _fetchall(conn,
        f"""WITH ranked AS (
               SELECT es.*, COUNT(*) OVER (
                   PARTITION BY session_id, question_id
               ) AS attempts, ROW_NUMBER() OVER (
                   PARTITION BY session_id, question_id
                   ORDER BY score DESC, passed_tests DESC, submitted_at DESC, id DESC
               ) AS result_order
               FROM exam_submissions es WHERE es.student_name = {_ph()}
           )
           SELECT es.session_id, es.question_id, q.title AS question_title, q.max_score,
                  q.concept, es.score, es.passed_tests, es.total_tests, es.attempts, es.status
           FROM ranked es JOIN exam_questions q ON q.id = es.question_id
           WHERE es.result_order = 1 ORDER BY es.session_id, q.position""",
        (student_name,),
    )
    conn.close()
    total_earned = sum(exam.get("earned_score", 0) or 0 for exam in exams)
    total_possible = sum(exam.get("possible_score", 0) or 0 for exam in exams)
    return {"exams": exams, "submissions": submissions,
            "earned_score": total_earned, "possible_score": total_possible,
            "overall_percentage": round(total_earned * 100 / total_possible, 1) if total_possible else None}


def get_all_sessions(created_by: str = None) -> list:
    """List professor-authored practical exams, optionally restricted to their owner."""
    conn = get_db()
    if created_by:
        rows = _fetchall(conn,
            f"""SELECT * FROM sessions s WHERE created_by = {_ph()}
                AND EXISTS (SELECT 1 FROM exam_questions q WHERE q.session_id = s.id)
                ORDER BY created_at DESC""",
            (created_by,),
        )
    else:
        rows = _fetchall(conn,
            "SELECT * FROM sessions s WHERE EXISTS (SELECT 1 FROM exam_questions q WHERE q.session_id = s.id) ORDER BY created_at DESC"
        )
    result = []
    for session in rows:
        members = _fetchall(conn,
            f"SELECT user_name FROM session_members WHERE session_id = {_ph()} AND role != 'professor'", (session["id"],)
        )
        session["members"] = [m["user_name"] for m in members]
        session["member_count"] = len(session["members"])
        result.append(session)
    conn.close()
    return result


def get_recent_exam_submissions(session_id: str, student_name: str) -> list:
    conn = get_db()
    try:
        return _fetchall(conn,
            f"""SELECT id, question_id, score, passed_tests, total_tests, status, submitted_at
                FROM exam_submissions WHERE session_id = {_ph()} AND student_name = {_ph()}
                ORDER BY submitted_at DESC, id DESC LIMIT 20""",
            (session_id, student_name),
        )
    finally:
        conn.close()


def get_account_draft(user_id: str, key: str):
    conn = get_db()
    try:
        row = _fetchone(conn, f"SELECT payload FROM account_drafts WHERE user_id = {_ph()} AND draft_key = {_ph()}", (user_id, key))
        return json.loads(row["payload"]) if row else None
    finally:
        conn.close()


def save_account_draft(user_id: str, key: str, draft):
    with _db_lock:
        conn = get_db()
        try:
            if draft is None:
                _execute(conn, f"DELETE FROM account_drafts WHERE user_id = {_ph()} AND draft_key = {_ph()}", (user_id, key)).close()
            else:
                _execute(conn, f"""INSERT INTO account_drafts (user_id, draft_key, payload) VALUES ({_ph(3)})
                    ON CONFLICT (user_id, draft_key) DO UPDATE SET payload = excluded.payload""",
                    (user_id, key, json.dumps(draft, ensure_ascii=False))).close()
            conn.commit()
        finally:
            conn.close()


def update_draft_exam(session_id, professor_name, title, questions, version, access_mode=None):
    """Replace a draft atomically, retaining the session and join code."""
    with _db_lock:
        conn = get_db()
        try:
            sql = f"""UPDATE sessions SET title = {_ph()}, access_mode = COALESCE({_ph()}, access_mode),
                      draft_version = draft_version + 1
                      WHERE id = {_ph()} AND created_by = {_ph()} AND status = 'draft' AND draft_version = {_ph()}"""
            cursor = _execute(conn, sql, (title, access_mode, session_id, professor_name, version))
            changed = cursor.rowcount == 1
            cursor.close()
            if not changed:
                return False
            _execute(conn, f"DELETE FROM exam_questions WHERE session_id = {_ph()}", (session_id,)).close()
            _insert_exam_questions(conn, session_id, questions)
            conn.commit()
            return True
        finally:
            conn.close()


def get_owned_exam_content(session_id, professor_name):
    """Read the exam metadata and questions at the same database snapshot."""
    with closing(get_db()) as conn:
        rows = _fetchall(conn,
            f"""SELECT s.title AS exam_title, s.status AS exam_status, s.draft_version, s.access_mode, q.*
                FROM sessions s LEFT JOIN exam_questions q ON q.session_id = s.id
                WHERE s.id = {_ph()} AND s.created_by = {_ph()} ORDER BY q.position""",
            (session_id, professor_name),
        )
    if not rows:
        return None
    first = rows[0]
    exam = {"title": first["exam_title"], "status": first["exam_status"], "version": first["draft_version"],
            "access_mode": first["access_mode"]}
    for row in rows:
        for field in ("exam_title", "exam_status", "draft_version", "access_mode"):
            del row[field]
    exam["questions"] = _decode_exam_questions([row for row in rows if row["id"] is not None], True)
    return exam


@contextmanager
def assessment_snapshot():
    """Keep roster, questions, and marks on one read-only database snapshot."""
    with closing(get_db()) as conn:
        if _use_postgres:
            conn.set_session(isolation_level="REPEATABLE READ", readonly=True)
        else:
            conn.execute("BEGIN")
        yield conn
