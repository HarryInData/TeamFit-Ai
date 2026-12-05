"""Read models shared by the professor's exam analysis and reports."""
from models.database import get_exam_leaderboard, get_exam_question_breakdown, list_exam_questions


def exam_analysis(session):
    session_id = session['id']
    return {
        'exam': {key: session[key] for key in ('id', 'title', 'status', 'created_at')},
        'leaderboard': get_exam_leaderboard(session_id),
        'questions': [{key: q[key] for key in ('id', 'title', 'max_score', 'position', 'concept')}
                      for q in list_exam_questions(session_id)],
        'question_results': get_exam_question_breakdown(session_id),
    }
