export function questionsToReview(results) {
  return results.filter((row) => row.total_tests > 0 && row.passed_tests < row.total_tests)
    .sort((first, second) => (
      first.passed_tests / first.total_tests - second.passed_tests / second.total_tests
      || second.attempts - first.attempts
      || first.question_title.localeCompare(second.question_title)
    ));
}
