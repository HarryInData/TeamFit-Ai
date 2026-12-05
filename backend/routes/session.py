"""
Session Routes — Create, Join, Stats
"""

from flask import Blueprint, jsonify, request, g
from models.database import (
    create_session, join_session, get_session_members,
    get_session_by_code, get_all_sessions, get_session, list_exam_questions,
    list_open_exams, start_session, close_session, auto_idle_stale_students,
    get_exam_question, store_exam_submission, get_exam_leaderboard,
    get_recent_exam_submissions, get_exam_question_breakdown, update_draft_exam, get_owned_exam_content
)
from services.judge0 import execute_code_cases, ExecutionUnavailable, SUPPORTED_LANGUAGES, MAX_SOURCE_BYTES
from services.ai_summary import generate_ai_summary
from services.exam_authoring import MAX_EXAM_TITLE, validate_exam, validate_access_mode
from middleware.auth import jwt_required, roles_required

session_bp = Blueprint("session", __name__)


@session_bp.route("/session/create", methods=["POST"])
@roles_required("professor")
def create():
    """Create a professor-owned draft practical exam."""
    from flask import g
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    try:
        title, clean_questions = validate_exam(data)
        access_mode = validate_access_mode(data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    user_name = g.current_user["name"]
    session = create_session(created_by=user_name, title=title, questions=clean_questions, access_mode=access_mode)

    return jsonify({
        "session_id": session["session_id"],
        "join_code": session["join_code"],
        "join_link": f"/join/{session['join_code']}",
        "title": session["title"],
        "created_by": session["created_by"],
        "status": session["status"],
        "access_mode": session["access_mode"],
    }), 201


@session_bp.route("/session/<session_id>/draft", methods=["GET", "PUT"])
@roles_required("professor")
def exam_draft(session_id):
    professor = g.current_user["name"]
    session = get_owned_exam_content(session_id, professor)
    if not session:
        return jsonify({"error": "Exam not found"}), 404
    if session["status"] != "draft":
        return jsonify({"error": "Only unpublished drafts can be edited", "code": "exam_locked"}), 409

    if request.method == "GET":
        return jsonify(session), 200, {"Cache-Control": "no-store"}

    data = request.get_json(silent=True)
    try:
        title, questions = validate_exam(data, require_title=True)
        access_mode = validate_access_mode(data, default=session["access_mode"])
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    version = data.get("version")
    if type(version) is not int or not 0 <= version <= 2_147_483_646:
        return jsonify({"error": "Reload the exam draft before saving"}), 400
    if not update_draft_exam(session_id, professor, title, questions, version, access_mode):
        return jsonify({"error": "Another save or publish changed this exam. Load the latest draft before editing again.",
                        "code": "draft_changed"}), 409
    return jsonify({"session_id": session_id, "status": "draft", "title": title})


@session_bp.route("/session/<session_id>/duplicate", methods=["POST"])
@roles_required("professor")
def duplicate_exam(session_id):
    professor = g.current_user["name"]
    source = get_owned_exam_content(session_id, professor)
    if not source:
        return jsonify({"error": "Exam not found"}), 404

    questions = source["questions"]
    if not questions:
        return jsonify({"error": "There are no questions to duplicate"}), 409
    suffix = " (copy)"
    title = source["title"][:MAX_EXAM_TITLE - len(suffix)].rstrip() + suffix
    session = create_session(professor, title, questions, source["access_mode"])
    return jsonify(session), 201


@session_bp.route("/session/join", methods=["POST"])
@jwt_required
def join():
    """Join an existing session by code or ID."""
    from flask import g
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request body required"}), 400

    user_name = g.current_user.get("name", "Unknown")
    if g.current_user.get("role") != "student":
        return jsonify({"error": "Only students can join an exam"}), 403
    session_id = data.get("session_id")
    join_code_value = data.get("join_code", "")
    join_code = join_code_value.strip().upper() if isinstance(join_code_value, str) else ""

    if not session_id and not join_code:
        return jsonify({"error": "session_id or join_code required"}), 400
    if session_id and not isinstance(session_id, str):
        return jsonify({"error": "Invalid exam ID"}), 400

    session = join_session(
        user_name=user_name,
        session_id=session_id,
        join_code=join_code or None,
    )

    if not session:
        return jsonify({"error": "Exam is not open or the session code is invalid"}), 404

    members = get_session_members(session["id"])

    return jsonify({
        "session_id": session["id"],
        "join_code": session["join_code"],
        "title": session["title"],
        "created_by": session["created_by"],
        "members": [m["user_name"] for m in members],
    })


@session_bp.route("/session/<session_id>/stats", methods=["GET"])
@jwt_required
def session_stats(session_id):
    """Get real-time stats for a session."""
    # Auto-idle stale users
    auto_idle_stale_students(timeout_seconds=10)

    members = get_session_members(session_id)
    if not any(m["user_name"] == g.current_user.get("name") for m in members):
        return jsonify({"error": "Session not found"}), 404

    if not members:
        return jsonify({"error": "Session not found or empty"}), 404

    # Calculate contribution within this session
    total_ks = sum(m.get("keystrokes", 0) or 0 for m in members)
    users = []
    for m in members:
        ks = m.get("keystrokes", 0) or 0
        contrib = round((ks / total_ks * 100), 1) if total_ks > 0 else 0
        users.append({
            "user": m["user_name"],
            "keystrokes": ks,
            "activity": m.get("activity", "idle") or "idle",
            "contribution": contrib,
            "role": m.get("role", "member"),
        })

    # AI summary from real data
    ai_summary = generate_ai_summary([
        {"student": u["user"], "keystrokes": u["keystrokes"],
         "contribution": u["contribution"], "activity": u["activity"]}
        for u in users
    ])

    return jsonify({
        "session_id": session_id,
        "users": users,
        "total_keystrokes": total_ks,
        "active_count": sum(1 for u in users if u["activity"] != "idle"),
        "ai_summary": ai_summary,
    })


@session_bp.route("/session/<session_id>/members", methods=["GET"])
@jwt_required
def session_members(session_id):
    """List members in a session."""
    members = get_session_members(session_id)
    if not any(m["user_name"] == g.current_user.get("name") for m in members):
        return jsonify({"error": "Session not found"}), 404
    return jsonify({
        "session_id": session_id,
        "members": [
            {"user": m["user_name"], "role": m.get("role", "member"),
             "keystrokes": m.get("keystrokes", 0) or 0,
             "activity": m.get("activity", "idle") or "idle"}
            for m in members
        ],
    })


@session_bp.route("/sessions", methods=["GET"])
@roles_required("professor")
def list_sessions():
    """List sessions owned by the signed-in professor."""
    sessions = get_all_sessions(g.current_user.get("name"))
    return jsonify({"sessions": sessions})


@session_bp.route("/sessions/open", methods=["GET"])
@roles_required("student")
def open_sessions():
    return jsonify({"sessions": list_open_exams(g.current_user["name"])}), 200, {"Cache-Control": "no-store"}


@session_bp.route("/session/<session_id>/questions", methods=["GET"])
@jwt_required
def questions(session_id):
    session = get_session(session_id)
    if not session:
        return jsonify({"error": "Exam not found"}), 404
    current_name = g.current_user.get("name")
    is_owner = session.get("created_by") == current_name and g.current_user.get("role") == "professor"
    is_member = any(member["user_name"] == current_name for member in get_session_members(session_id))
    if not is_owner and not is_member:
        return jsonify({"error": "Join the exam before reading its questions"}), 403
    items = list_exam_questions(session_id)
    return jsonify({"session_id": session_id, "questions": items})


@session_bp.route("/session/<session_id>/start", methods=["POST"])
@roles_required("professor")
def start(session_id):
    if not start_session(session_id, g.current_user.get("name", "")):
        return jsonify({"error": "Only the owner can open an exam, and it must have questions"}), 403
    return jsonify({"session_id": session_id, "status": "open"})


@session_bp.route("/session/<session_id>/close", methods=["POST"])
@roles_required("professor")
def close(session_id):
    if not close_session(session_id, g.current_user.get("name", "")):
        return jsonify({"error": "Only the owner can close an open exam"}), 403
    return jsonify({"session_id": session_id, "status": "closed"})


@session_bp.route("/session/<session_id>/leaderboard", methods=["GET"])
@jwt_required
def leaderboard(session_id):
    session = get_session(session_id)
    if not session:
        return jsonify({"error": "Exam not found"}), 404
    if not any(member["user_name"] == g.current_user.get("name") for member in get_session_members(session_id)):
        return jsonify({"error": "Join the exam to view the leaderboard"}), 403
    return jsonify({"session_id": session_id, "leaderboard": get_exam_leaderboard(session_id)})


@session_bp.route("/session/<session_id>/workspace", methods=["GET"])
@roles_required("student")
def student_workspace(session_id):
    session = get_session(session_id)
    if not session:
        return jsonify({"error": "Exam not found"}), 404
    student = g.current_user["name"]
    if not any(member["user_name"] == student for member in get_session_members(session_id)):
        return jsonify({"error": "Join the exam before opening the workspace"}), 403
    return jsonify({
        "title": session["title"],
        "status": session["status"],
        "questions": list_exam_questions(session_id),
        "leaderboard": get_exam_leaderboard(session_id),
        "question_scores": {
            row["question_id"]: row["score"] for row in get_exam_question_breakdown(session_id, student)
        },
        "submissions": get_recent_exam_submissions(session_id, student),
    }), 200, {"Cache-Control": "no-store"}


@session_bp.route("/session/<session_id>/question/<question_id>/draft/<int:language_id>", methods=["GET", "PUT"])
@roles_required("student")
def student_code_draft(session_id, question_id, language_id):
    from models.database import get_account_draft, save_account_draft

    session = get_session(session_id)
    student = g.current_user
    if not session or not any(member["user_name"] == student["name"] for member in get_session_members(session_id)):
        return jsonify({"error": "Exam not found"}), 404
    if not get_exam_question(question_id, session_id):
        return jsonify({"error": "Question not found"}), 404
    if language_id not in SUPPORTED_LANGUAGES:
        return jsonify({"error": "Unsupported language"}), 400

    key = f"student:code:{session_id}:{question_id}:{language_id}"
    if request.method == "GET":
        return jsonify({"draft": get_account_draft(student["id"], key)}), 200, {"Cache-Control": "no-store"}
    if session["status"] != "open":
        return jsonify({"error": "Exam is not open"}), 409
    payload = request.get_json(silent=True)
    code = payload.get("draft") if isinstance(payload, dict) else None
    if not isinstance(code, str) or len(code.encode()) > MAX_SOURCE_BYTES:
        return jsonify({"error": "Draft must be text of at most 64 KiB"}), 400
    save_account_draft(student["id"], key, code)
    return jsonify({"saved": True}), 200, {"Cache-Control": "no-store"}


@session_bp.route("/session/<session_id>/question/<question_id>/run", methods=["POST"])
@roles_required("student")
def run_question(session_id, question_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request body required"}), 400
    code = data.get("code")
    language_id = data.get("language_id", 71)
    submit = data.get("submit", True)
    if not isinstance(submit, bool):
        return jsonify({"error": "submit must be a boolean"}), 400
    if not isinstance(code, str) or not code.strip():
        return jsonify({"error": "Code cannot be empty"}), 400
    if len(code.encode("utf-8")) > MAX_SOURCE_BYTES:
        return jsonify({"error": "Code is too large (maximum 64 KiB)"}), 413
    if isinstance(language_id, bool) or not isinstance(language_id, int) or language_id not in SUPPORTED_LANGUAGES:
        return jsonify({"error": "Unsupported language"}), 400

    session = get_session(session_id)
    if not session or session.get("status") != "open":
        return jsonify({"error": "Exam is not open"}), 404
    student_name = g.current_user.get("name", "")
    if not any(member["user_name"] == student_name for member in get_session_members(session_id)):
        return jsonify({"error": "Join the exam before submitting code"}), 403
    question = get_exam_question(question_id, session_id)
    if not question:
        return jsonify({"error": "Question not found"}), 404

    all_tests = question.get("test_cases", [])
    # Run-tests requests can exercise only professor-marked public cases.
    # Hidden cases run only when a student submits for a recorded grade.
    tests = all_tests if submit else [case for case in all_tests if not case.get("hidden", True)]
    if not tests:
        return jsonify({"error": "This question has no public test cases to run. Submit your solution when it is ready."}), 400
    try:
        case_results = execute_code_cases(
            code,
            language_id,
            [(case["stdin"], case["expected_output"]) for case in tests],
        )
    except ExecutionUnavailable as exc:
        return jsonify({"error": str(exc)}), 503
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    results = []
    passed = 0
    for index, result in enumerate(case_results, start=1):
        is_passed = result.get("status") == "Accepted"
        passed += int(is_passed)
        results.append({
            "case": index,
            "passed": is_passed,
            "status": result.get("status"),
            "error_type": result.get("error_type"),
            "error_summary": result.get("error_summary"),
            "stdout": result.get("stdout", "")[:4096],
            "stderr": result.get("stderr", "")[:4096],
            "time": result.get("time", "0"),
            "memory": result.get("memory", "0"),
            "truncated": bool(result.get("truncated")),
        })

    total = len(tests)
    score = round(question["max_score"] * passed / total) if total and submit else None
    overall_status = "Accepted" if passed == total else "Partial" if passed else "Failed"
    visible_results = [result for result, case in zip(results, tests) if not case.get("hidden", True)]
    visible_output = "\n".join(
        f"[Test case {result['case']}]\n{result['stdout']}"
        for result in visible_results if result.get("stdout")
    )
    visible_errors = "\n\n".join(
        f"[Test case {result['case']} · {result.get('error_type') or result.get('status')}]\n{result['stderr']}"
        for result in visible_results if result.get("stderr")
    )
    if submit and not store_exam_submission(session_id, question_id, student_name, score, passed, total, overall_status):
        return jsonify({"error": "This exam closed before the grade could be recorded", "code": "exam_closed"}), 409
    return jsonify({
        "status": overall_status,
        "score": score,
        "max_score": question["max_score"] if submit else None,
        "passed_tests": passed,
        "total_tests": total,
        "submitted": submit,
        # Return execution details only for public tests. Hidden test output,
        # inputs, and expected answers must never be sent to the student.
        "stdout": visible_output[:32_768],
        "stderr": visible_errors[:32_768],
        # Show details only for public samples; hidden-case outcomes are reflected
        # in the aggregate score without exposing a per-case oracle.
        "test_results": visible_results,
        "leaderboard": get_exam_leaderboard(session_id),
    })
