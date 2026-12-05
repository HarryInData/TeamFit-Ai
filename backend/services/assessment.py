"""Read models shared by the professor's exam analysis and reports."""
from datetime import datetime, timezone

from models.database import (
    assessment_snapshot, get_session, get_exam_leaderboard,
    get_exam_question_breakdown, list_exam_questions,
)


def exam_analysis(session_id, professor_name):
    with assessment_snapshot() as connection:
        session = get_session(session_id, connection=connection)
        if not session or session["created_by"] != professor_name:
            return None
        captured_at = datetime.now(timezone.utc).isoformat()
        questions = list_exam_questions(session_id, connection=connection)
        return {
            "exam": {key: session[key] for key in ("id", "title", "status", "created_at")},
            "leaderboard": get_exam_leaderboard(session_id, connection=connection),
            "questions": [{key: q[key] for key in ("id", "title", "max_score", "position", "concept")}
                          for q in questions],
            "question_results": get_exam_question_breakdown(session_id, connection=connection),
            "captured_at": captured_at,
        }
