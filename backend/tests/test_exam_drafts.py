"""Regression coverage for unpublished exam editing and copying."""
import sys
import tempfile
import unittest
import uuid
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from middleware.auth import create_token
from models import database


class ExamDraftTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temporary.cleanup)
        cls.addClassCleanup(setattr, database, "_SQLITE_PATH", database._SQLITE_PATH)
        database._SQLITE_PATH = str(Path(cls.temporary.name) / "drafts.sqlite")
        cls.app = create_app()
        cls.app.config["TESTING"] = True

    def setUp(self):
        self.client = self.app.test_client()
        self.owner, self.owner_headers = self.account("professor")
        self.question = {
            "title": "Pair Sum", "statement": "Print the sum of the input.",
            "examples": [{"input": "2 3", "output": "5"}],
            "test_cases": [
                {"stdin": "2 3", "expected_output": "5", "hidden": False},
                {"stdin": "-2 3", "expected_output": "1", "hidden": True},
            ],
            "max_score": 25, "concept": "Arithmetic", "starter_code": "# Solution",
        }
        self.exam = self.client.post("/api/session/create", headers=self.owner_headers,
                                     json={"title": "Original exam", "questions": [self.question]}).json
        self.base = f"/api/session/{self.exam['session_id']}"
        self.payload = {"title": "Updated exam", "questions": [self.question], "version": 0}

    @staticmethod
    def account(role):
        identity = str(uuid.uuid4())
        user = {"id": identity, "name": identity, "email": identity + "@example.test", "role": role}
        return user, {"Authorization": "Bearer " + create_token(user)}

    def test_owner_reads_draft_metadata_and_test_visibility(self):
        response = self.client.get(self.base + "/draft", headers=self.owner_headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertEqual(response.json["version"], 0)
        self.assertEqual(response.json["questions"][0]["test_cases"], self.question["test_cases"])

    def test_other_professor_cannot_read_edit_or_duplicate(self):
        _, other = self.account("professor")
        self.assertEqual(self.client.get(self.base + "/draft", headers=other).status_code, 404)
        self.assertEqual(self.client.put(self.base + "/draft", headers=other, json=self.payload).status_code, 404)
        self.assertEqual(self.client.post(self.base + "/duplicate", headers=other).status_code, 404)

    def test_student_cannot_use_authoring_endpoints(self):
        _, student = self.account("student")
        self.assertEqual(self.client.get(self.base + "/draft", headers=student).status_code, 403)
        self.assertEqual(self.client.put(self.base + "/draft", headers=student, json=self.payload).status_code, 403)
        self.assertEqual(self.client.post(self.base + "/duplicate", headers=student).status_code, 403)

    def test_draft_update_preserves_join_code_and_question_order(self):
        self.payload["questions"] = [{**self.question, "title": "Loops"}, self.question]
        self.assertEqual(self.client.put(self.base + "/draft", headers=self.owner_headers, json=self.payload).status_code, 200)
        exam = database.get_session(self.exam["session_id"])
        self.assertEqual(exam["join_code"], self.exam["join_code"])
        self.assertEqual(exam["title"], "Updated exam")
        saved = self.client.get(self.base + "/draft", headers=self.owner_headers).json
        self.assertEqual(saved["version"], 1)
        self.assertEqual([question["title"] for question in saved["questions"]], ["Loops", "Pair Sum"])

    def test_stale_revision_cannot_overwrite_the_latest_draft(self):
        self.assertEqual(self.client.put(self.base + "/draft", headers=self.owner_headers, json=self.payload).status_code, 200)
        stale = self.client.put(self.base + "/draft", headers=self.owner_headers,
                                json={**self.payload, "title": "Stale edit"})
        self.assertEqual((stale.status_code, stale.json["code"]), (409, "draft_changed"))
        latest = self.client.get(self.base + "/draft", headers=self.owner_headers).json
        self.assertEqual((latest["title"], latest["version"]), ("Updated exam", 1))

    def test_failed_question_insert_rolls_back_the_title_and_old_questions(self):
        with patch.object(database, "_insert_exam_questions", side_effect=RuntimeError("test write failure")):
            with self.assertRaises(RuntimeError):
                database.update_draft_exam(self.exam["session_id"], self.owner["name"], "Unsaved", [], 0)
        saved = self.client.get(self.base + "/draft", headers=self.owner_headers).json
        self.assertEqual((saved["title"], saved["version"]), ("Original exam", 0))
        self.assertEqual(saved["questions"][0]["title"], "Pair Sum")

    def test_open_or_closed_exams_cannot_be_edited_or_reopened(self):
        self.assertEqual(self.client.post(self.base + "/start", headers=self.owner_headers).status_code, 200)
        self.assertEqual(self.client.put(self.base + "/draft", headers=self.owner_headers, json=self.payload).status_code, 409)
        self.assertEqual(self.client.post(self.base + "/close", headers=self.owner_headers).status_code, 200)
        self.assertEqual(self.client.put(self.base + "/draft", headers=self.owner_headers, json=self.payload).status_code, 409)
        self.assertEqual(self.client.post(self.base + "/start", headers=self.owner_headers).status_code, 403)

    def test_duplicate_has_fresh_code_and_questions_without_roster_or_results(self):
        database.start_session(self.exam["session_id"], self.owner["name"])
        student, _ = self.account("student")
        database.join_session(student["name"], session_id=self.exam["session_id"])
        question_id = database.list_exam_questions(self.exam["session_id"])[0]["id"]
        database.store_exam_submission(self.exam["session_id"], question_id, student["name"], 25, 2, 2, "Accepted")

        copied = self.client.post(self.base + "/duplicate", headers=self.owner_headers)
        self.assertEqual(copied.status_code, 201)
        self.assertNotEqual(copied.json["join_code"], self.exam["join_code"])
        self.assertEqual(copied.json["status"], "draft")
        copied_id = copied.json["session_id"]
        self.assertEqual(database.get_exam_leaderboard(copied_id), [])
        self.assertEqual(database.get_exam_question_breakdown(copied_id), [])
        questions = database.list_exam_questions(copied_id, include_tests=True)
        self.assertNotEqual(questions[0]["id"], question_id)
        self.assertEqual(questions[0]["test_cases"], self.question["test_cases"])

    def test_invalid_visibility_does_not_replace_valid_tests(self):
        payload = deepcopy(self.payload)
        payload["questions"][0]["test_cases"][0]["hidden"] = "false"
        self.assertEqual(self.client.put(self.base + "/draft", headers=self.owner_headers, json=payload).status_code, 400)
        saved = self.client.get(self.base + "/draft", headers=self.owner_headers).json
        self.assertEqual(saved["questions"][0]["test_cases"], self.question["test_cases"])
        self.assertEqual(saved["version"], 0)

    def test_version_is_required_and_is_an_integer(self):
        for version in (None, True, "0", -1):
            with self.subTest(version=version):
                result = self.client.put(self.base + "/draft", headers=self.owner_headers,
                                         json={**self.payload, "version": version})
                self.assertEqual(result.status_code, 400)

    def test_closed_workspace_keeps_account_draft_and_rejects_new_writes(self):
        student, headers = self.account("student")
        database.start_session(self.exam["session_id"], self.owner["name"])
        database.join_session(student["name"], session_id=self.exam["session_id"])
        question_id = database.list_exam_questions(self.exam["session_id"])[0]["id"]
        path = self.base + f"/question/{question_id}/draft/71"
        self.assertEqual(self.client.put(path, headers=headers, json={"draft": "print(5)"}).status_code, 200)
        database.close_session(self.exam["session_id"], self.owner["name"])
        self.assertEqual(self.client.get(path, headers=headers).json["draft"], "print(5)")
        self.assertEqual(self.client.put(path, headers=headers, json={"draft": "new"}).status_code, 409)
        response = self.client.get(self.base + "/workspace", headers=headers)
        self.assertEqual(response.json["status"], "closed")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertNotIn("test_cases", response.json["questions"][0])

    def test_invite_only_exam_is_visible_and_resumable_after_join(self):
        student, headers = self.account("student")
        exam = self.client.post("/api/session/create", headers=self.owner_headers, json={
            "title": "Invitation practical", "questions": [self.question], "access_mode": "invite",
        }).json
        exam_id = exam["session_id"]
        self.assertTrue(database.start_session(exam_id, self.owner["name"]))
        listed = self.client.get("/api/student/dashboard", headers=headers).json["open_exams"]
        self.assertFalse(any(item["id"] == exam_id for item in listed))
        direct = self.client.post("/api/session/join", headers=headers, json={"session_id": exam_id})
        self.assertEqual(direct.status_code, 404)
        self.assertEqual(database.get_exam_leaderboard(exam_id), [])
        code = self.client.post("/api/session/join", headers=headers, json={"join_code": exam["join_code"]})
        self.assertEqual(code.status_code, 200)
        listed = self.client.get("/api/student/dashboard", headers=headers).json["open_exams"]
        self.assertIn(exam_id, [item["id"] for item in listed])
        item = next(item for item in listed if item["id"] == exam_id)
        self.assertNotIn("join_code", item)
        resume = self.client.post("/api/session/join", headers=headers, json={"session_id": exam_id})
        self.assertEqual(resume.status_code, 200)
        self.assertEqual([row["user_name"] for row in database.get_exam_leaderboard(exam_id)], [student["name"]])

    def test_owner_can_change_access_on_draft_and_copy_preserves_it(self):
        change = {**self.payload, "access_mode": "invite"}
        edited = self.client.put(self.base + "/draft", headers=self.owner_headers, json=change)
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(self.client.get(self.base + "/draft", headers=self.owner_headers).json["access_mode"], "invite")
        duplicate = self.client.post(self.base + "/duplicate", headers=self.owner_headers)
        self.assertEqual(duplicate.json["access_mode"], "invite")

    def test_invalid_access_mode_keeps_the_draft_revision_unchanged(self):
        result = self.client.put(self.base + "/draft", headers=self.owner_headers,
                                 json={**self.payload, "access_mode": "public"})
        self.assertEqual(result.status_code, 400)
        saved = self.client.get(self.base + "/draft", headers=self.owner_headers).json
        self.assertEqual((saved["access_mode"], saved["version"]), ("listed", 0))

    def test_report_is_private_and_timestamped(self):
        exam_id = self.exam["session_id"]
        url = f"/api/dashboard/exams/{exam_id}"
        _, other = self.account("professor")
        self.assertEqual(self.client.get(url, headers=other).status_code, 404)
        response = self.client.get(url, headers=self.owner_headers)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertTrue(response.json["captured_at"].endswith("+00:00"))
        self.assertEqual(response.json["exam"]["id"], exam_id)
        self.assertNotIn("test_cases", response.json["questions"][0])

    def test_student_submission_finished_after_close_does_not_alter_final_marks(self):
        student, headers = self.account("student")
        exam_id = self.exam["session_id"]
        database.start_session(exam_id, self.owner["name"])
        database.join_session(student["name"], session_id=exam_id)
        question = database.list_exam_questions(exam_id)[0]

        def finish_runner(*_):
            database.close_session(exam_id, self.owner["name"])
            return [{"status": "Accepted", "stdout": "5"}, {"status": "Accepted", "stdout": "1"}]

        path = self.base + f"/question/{question['id']}/run"
        with patch("routes.session.execute_code_cases", side_effect=finish_runner):
            response = self.client.post(path, headers=headers, json={"code": "print(5)", "submit": True})
        self.assertEqual((response.status_code, response.json["code"]), (409, "exam_closed"))
        self.assertEqual(database.get_exam_question_breakdown(exam_id), [])

    def test_report_uses_one_database_snapshot_if_a_new_grade_arrives(self):
        exam_id = self.exam["session_id"]
        student, _ = self.account("student")
        database.start_session(exam_id, self.owner["name"])
        database.join_session(student["name"], session_id=exam_id)
        question_id = database.list_exam_questions(exam_id)[0]["id"]
        get_leaderboard = database.get_exam_leaderboard

        def record_after_roster(*args, **kwargs):
            roster = get_leaderboard(*args, **kwargs)
            database.store_exam_submission(exam_id, question_id, student["name"], 25, 2, 2, "Accepted")
            return roster

        with patch("services.assessment.get_exam_leaderboard", side_effect=record_after_roster):
            path = f"/api/dashboard/exams/{exam_id}"
            captured = self.client.get(path, headers=self.owner_headers).json
        self.assertEqual(captured["leaderboard"][0]["score"], 0)
        self.assertEqual(captured["question_results"], [])
        self.assertEqual(self.client.get(path, headers=self.owner_headers).json["leaderboard"][0]["score"], 25)
