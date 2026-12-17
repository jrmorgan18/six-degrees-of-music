import assert from 'node:assert/strict';
import test from 'node:test';
import { completePathTurn, correctGuess, fairLines, lockGuess, makeQuestion, newMatch, nextQuestion, startTurn } from '../app/versus.js';

test('half-step lines produce a single correct over/under answer', () => {
  const lines = [2.5, 3.5, 4.5];
  assert.equal(makeQuestion('musician', lines, () => 0).line, 2.5);
  assert.equal(makeQuestion('musician', lines, () => 0.99).line, 4.5);
  assert.equal(correctGuess('over-under', 3, 2.5), 'over');
  assert.equal(correctGuess('over-under', 3, 3.5), 'under');
  assert.equal(correctGuess('degree', 3, 3.5), 3);
});

test('over/under lines leave a real choice from near and far starts', () => {
  assert.deepEqual(fairLines([1, 2, 2, 3, 3, 3, 4, 4, 5]), [2.5, 3.5]);
  assert.deepEqual(fairLines([5, 6, 6, 7, 7, 8]), [5.5, 6.5, 7.5]);
  assert.deepEqual(fairLines([3, 3, 3]), [2.5]);
  assert.deepEqual(fairLines([1, 1, 1]), [1.5]);
});

test('quiz matches score only when both guesses are locked and alternate the starting player', () => {
  const questions = ['first', 'second'].map(target => ({ target, line: 3.5, answers: [null, null] }));
  const match = newMatch('over-under', ['Ada', 'Bert'], questions);
  lockGuess(match, 'over', 4);
  assert.deepEqual(questions[0].answers, [null, null]);
  startTurn(match);
  lockGuess(match, 'over', 4);
  assert.equal(match.phase, 'handoff');
  assert.equal(match.turn, 1);
  assert.deepEqual(match.scores, [0, 0]);
  startTurn(match);
  lockGuess(match, 'under', 4);
  assert.equal(match.phase, 'reveal');
  assert.deepEqual(match.scores, [1, 0]);
  nextQuestion(match);
  assert.equal(match.turn, 1);
  assert.equal(match.index, 1);
  startTurn(match);
  lockGuess(match, 'under', 3);
  startTurn(match);
  lockGuess(match, 'under', 3);
  assert.deepEqual(match.scores, [2, 1]);
  nextQuestion(match);
  assert.equal(match.index, 1);
  assert.equal(match.phase, 'reveal');
});

test('a path duel waits for both completed routes before revealing the result', () => {
  const rounds = [{ target: 'same', result: null }, { target: 'same', result: null }];
  const match = newMatch('path', ['Ada', 'Bert'], rounds);
  startTurn(match);
  completePathTurn(match);
  assert.equal(match.turn, 0);
  rounds[0].result = { score: 950 };
  completePathTurn(match);
  assert.equal(match.phase, 'handoff');
  assert.equal(match.turn, 1);
  startTurn(match);
  rounds[1].result = { score: 880 };
  completePathTurn(match);
  assert.equal(match.phase, 'reveal');
  assert.deepEqual(match.scores, [950, 880]);
});
