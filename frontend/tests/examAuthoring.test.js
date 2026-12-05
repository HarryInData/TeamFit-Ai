import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyQuestion, restoreQuestion, serializeQuestion } from '../src/services/examAuthoring.js';

test('blank authoring starts without a hidden or public test', () => {
  assert.deepEqual(serializeQuestion(emptyQuestion()).test_cases, []);
});

test('a professor can run a deliberately empty example as a test', () => {
  const question = { ...emptyQuestion(), includeExample: true, useExampleAsTest: true };
  const saved = serializeQuestion(question);
  assert.deepEqual(saved.examples, [{ input: '', output: '' }]);
  assert.deepEqual(saved.test_cases, [{ stdin: '', expected_output: '', hidden: false }]);
  assert.deepEqual(serializeQuestion(restoreQuestion(saved)), saved);
});

test('a display-only example leaves grading to existing tests', () => {
  const saved = serializeQuestion({ ...emptyQuestion(), exampleInput: '5', exampleOutput: '25',
    useExampleAsTest: false, testCases: [{ stdin: '0', expectedOutput: '0' }] });
  assert.equal(saved.examples.length, 1);
  assert.deepEqual(saved.test_cases, [{ stdin: '0', expected_output: '0', hidden: true }]);
});
