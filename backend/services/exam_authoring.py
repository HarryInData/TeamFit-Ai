"""Validate exam drafts before writing them to the database."""


MAX_EXAM_TITLE = 120
MAX_QUESTIONS = 20
MAX_TEST_CASES = 10
MAX_STREAM_LENGTH = 10000


def validate_exam(data, *, require_title=False):
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object")
    title = data.get("title") if require_title else data.get("title", "Practical Exam")
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > MAX_EXAM_TITLE:
        raise ValueError("Session title must be between 1 and 120 characters")
    title = title.strip()

    questions = data.get("questions")
    if not isinstance(questions, list) or not 1 <= len(questions) <= MAX_QUESTIONS:
        raise ValueError("Add between 1 and 20 questions before creating the exam")
    clean_questions = []
    for position, question in enumerate(questions):
        if not isinstance(question, dict):
            raise ValueError(f"Question {position + 1} must be an object")
        q_title = question.get("title")
        statement = question.get("statement")
        starter_code = question.get("starter_code", "")
        examples = question.get("examples", [])
        test_cases = question.get("test_cases")
        max_score = question.get("max_score", 100)
        concept = question.get("concept", "")
        if not isinstance(concept, str) or len(concept) > 80:
            raise ValueError(f"Question {position + 1} concept must be at most 80 characters")
        if not isinstance(q_title, str) or not q_title.strip() or len(q_title) > 160:
            raise ValueError(f"Question {position + 1} needs a title (maximum 160 characters)")
        if not isinstance(statement, str) or not statement.strip() or len(statement) > 20000:
            raise ValueError(f"Question {position + 1} needs a problem statement (maximum 20,000 characters)")
        if not isinstance(starter_code, str) or len(starter_code) > 16384:
            raise ValueError(f"Question {position + 1} starter code is too large")
        if not isinstance(examples, list) or len(examples) > 10:
            raise ValueError(f"Question {position + 1} can have at most 10 examples")
        if not isinstance(test_cases, list) or not 1 <= len(test_cases) <= MAX_TEST_CASES:
            raise ValueError(f"Question {position + 1} needs between 1 and 10 test cases")
        if isinstance(max_score, bool) or not isinstance(max_score, int) or not 1 <= max_score <= 1000:
            raise ValueError(f"Question {position + 1} max_score must be from 1 to 1000")
        normalized_tests = []
        for case in test_cases:
            if (not isinstance(case, dict) or not isinstance(case.get("stdin", ""), str)
                    or not isinstance(case.get("expected_output"), str)
                    or len(case.get("stdin", "")) > MAX_STREAM_LENGTH or len(case["expected_output"]) > MAX_STREAM_LENGTH):
                raise ValueError(f"Question {position + 1} has an invalid test case")
            if "hidden" in case and not isinstance(case["hidden"], bool):
                raise ValueError(f"Question {position + 1} test visibility must be true or false")
            normalized_tests.append({
                "stdin": case.get("stdin", ""),
                "expected_output": case["expected_output"],
                "hidden": case.get("hidden", True),
            })
        clean_examples = []
        for example in examples:
            if not isinstance(example, dict) or not isinstance(example.get("input", ""), str) or not isinstance(example.get("output", ""), str):
                raise ValueError(f"Question {position + 1} has an invalid example")
            if any(len(example.get(key, "")) > MAX_STREAM_LENGTH for key in ("input", "output")):
                raise ValueError(f"Question {position + 1} example input or output is too long")
            clean_examples.append({"input": example.get("input", ""), "output": example.get("output", "")})
        clean_questions.append({
            "title": q_title.strip(), "statement": statement.strip(),
            "starter_code": starter_code, "examples": clean_examples,
            "test_cases": normalized_tests, "max_score": max_score, "concept": concept.strip(),
        })

    return title, clean_questions


def validate_access_mode(payload, default="listed"):
    access_mode = payload.get("access_mode", default)
    if access_mode not in ("listed", "invite"):
        raise ValueError("Exam access must be listed or invite-only")
    return access_mode
