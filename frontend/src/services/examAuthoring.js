export function emptyQuestion() {
  return { idea: '', concept: '', difficulty: 'intermediate', title: '', statement: '',
    exampleInput: '', exampleOutput: '', testCases: [],
    starterCode: '', maxScore: 100 };
}

export function serializeQuestion(question) {
  const hasExample = question.includeExample === true || Boolean(question.exampleInput || question.exampleOutput);
  const originalSample = question.sampleTest;
  const publicTests = question.publicTests ?? [];
  const sample = hasExample && (question.useExampleAsTest ?? (Boolean(originalSample) || question.publicTests === undefined))
    ? [{ stdin: question.exampleInput, expected_output: question.exampleOutput, hidden: false }]
    : [];
  return {
    title: question.title, concept: question.concept, statement: question.statement,
    starter_code: question.starterCode,
    examples: [...(hasExample ? [{ input: question.exampleInput, output: question.exampleOutput }] : []),
      ...(question.extraExamples ?? [])],
    test_cases: [...sample, ...publicTests, ...question.testCases.map(({ stdin, expectedOutput }) => ({
      stdin, expected_output: expectedOutput, hidden: true,
    }))],
    max_score: Number(question.maxScore),
  };
}

export function restoreQuestion(source) {
  const [example, ...extraExamples] = source.examples || [];
  const tests = source.test_cases || [];
  const publicTests = tests.filter((item) => !item.hidden);
  const index = publicTests.findIndex((item) => item.stdin === example?.input && item.expected_output === example?.output);
  const sampleTest = publicTests[index] ?? null;
  return {
    ...emptyQuestion(),
    title: source.title, statement: source.statement, concept: source.concept ?? '',
    starterCode: source.starter_code, maxScore: source.max_score,
    exampleInput: example?.input ?? '', exampleOutput: example?.output ?? '',
    includeExample: Boolean(example),
    extraExamples, useExampleAsTest: Boolean(sampleTest),
    publicTests: publicTests.filter((_, position) => position !== index),
    testCases: tests.filter((item) => item.hidden).map(({ stdin, expected_output }) => ({ stdin, expectedOutput: expected_output })),
  };
}
