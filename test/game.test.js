import assert from 'node:assert/strict';
import test from 'node:test';
import {
  awardScore, challengeLink, challengeResult, dailyPuzzle, dailyStreak, levelFor, levelSteps, localDate, moveFeel, pathFeels, readLink,
  shareText, undoCount,
} from '../app/game.js';

test('a move is closer, no closer, or farther by its distance to the target', () => {
  assert.equal(moveFeel(3, 2), 'closer');
  assert.equal(moveFeel(3, 3), 'same');
  assert.equal(moveFeel(3, 4), 'farther');
});

test('an undone move leaves the path and stays in the trail', () => {
  const trail = ['farther', 'undo', 'closer', 'same', 'undo', 'closer'];
  assert.deepEqual(pathFeels(trail), ['closer', 'closer']);
  assert.equal(undoCount(trail), 2);
});

test('undoing a wrong turn costs less than keeping it and more than nothing', () => {
  const perfect = awardScore(3, 3, 0, 0);
  const undone = awardScore(3, 3, 0, 0, 1);
  assert.equal(perfect, 1000);
  assert.equal(undone, 940);
  assert.ok(undone > awardScore(4, 3, 0, 0));
  assert.equal(awardScore(20, 2, 4, 900, 5), 0);
});

test('the Daily date is the player’s own calendar date', () => {
  assert.equal(localDate(new Date(2026, 11, 15, 21, 42)), '2026-12-15');
  assert.equal(localDate(new Date(2026, 11, 16, 0, 0)), '2026-12-16');
  assert.equal(localDate(new Date(2027, 0, 1, 12)), '2027-01-01');
});

test('the streak counts consecutive days and survives until today is played', () => {
  const daily = { '2026-12-30': {}, '2026-12-31': {}, '2027-01-01': {} };
  assert.equal(dailyStreak(daily, '2027-01-01'), 3);
  assert.equal(dailyStreak(daily, '2027-01-02'), 3);
  assert.equal(dailyStreak(daily, '2027-01-03'), 0);
});

test('the Daily gives everyone the same start and target, and a hand-picked puzzle wins only when it is playable', () => {
  const starts = ['b-one', 'p-a', 'p-b', 'p-c', 'p-d', 'p-e'];
  const targetsFrom = start => starts.filter(id => id.startsWith('p-') && id !== start);
  const picks = { '2026-12-25': { start: 'b-one', target: 'p-b' }, '2026-12-26': { start: 'p-a', target: 'p-a' } };
  assert.deepEqual(dailyPuzzle('2026-12-25', starts, targetsFrom, picks), { start: 'b-one', target: 'p-b' });
  assert.deepEqual(dailyPuzzle('2026-12-26', starts, targetsFrom, picks), dailyPuzzle('2026-12-26', starts, targetsFrom));
  const shuffled = [...starts].reverse();
  const seen = new Set();
  for (let day = 1; day <= 31; day++) {
    const date = `2027-01-${String(day).padStart(2, '0')}`;
    const puzzle = dailyPuzzle(date, starts, targetsFrom);
    assert.deepEqual(puzzle, dailyPuzzle(date, shuffled, start => targetsFrom(start).reverse()));
    assert.ok(targetsFrom(puzzle.start).includes(puzzle.target));
    seen.add(puzzle.start);
  }
  assert.equal(seen.size, starts.length);
});

test('everything from five steps up is Legendary, and nothing under two is a target', () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5, 9].map(levelFor), [null, null, null, 2, 3, 4, 5, 5]);
  assert.equal(levelSteps(2), '2 steps');
  assert.equal(levelSteps(5), '5+ steps');
});

test('challenge links reopen the same start, target, and score', () => {
  const base = 'https://example.com/music/';
  const practice = challengeLink(base, { start: 'b-the-beatles', target: 'p-bob-dylan' }, 910);
  assert.equal(practice, 'https://example.com/music/#play?start=b-the-beatles&target=p-bob-dylan&beat=910');
  assert.deepEqual(readLink(new URL(practice).hash), { mode: 'play', start: 'b-the-beatles', target: 'p-bob-dylan', date: null, beat: 910 });
  const daily = challengeLink(base, { start: 'p-cher', target: 'p-prince', date: '2026-12-25' }, 0);
  assert.equal(/prince|cher/.test(daily), false);
  assert.deepEqual(readLink(new URL(daily).hash), { mode: 'daily', start: null, target: null, date: '2026-12-25', beat: 0 });
  assert.equal(challengeLink(base, { start: 'p-cher', target: 'p-prince', blockedCount: 2 }, 910).includes('beat'), false);
});

test('malformed links fall back to a plain mode', () => {
  assert.deepEqual(readLink('#explore'), { mode: 'explore', start: null, target: null, date: null, beat: null });
  const bad = readLink('#daily?date=tomorrow&beat=99999');
  assert.equal(bad.date, null);
  assert.equal(bad.beat, null);
  assert.equal(readLink('#play?beat=<b>').beat, null);
});

test('challenge results cover a win, a tie, and a loss', () => {
  assert.match(challengeResult(910, 940), /You beat the challenge, 940 to 910/);
  assert.match(challengeResult(910, 910), /tied/);
  assert.match(challengeResult(910, 900), /10 points short/);
});

test('shared results tell the route’s story without naming anyone on it', () => {
  const round = { date: '2026-12-25', trail: ['farther', 'undo', 'closer', 'closer'], hints: 1 };
  const text = shareText(round, { steps: 2, par: 2, score: 820 }, { link: 'https://example.com/#daily', startName: 'Cher', targetName: 'Prince' });
  assert.equal(text, [
    '🎙️ Six Degrees of Music',
    'Daily · 2026-12-25',
    '🧊↩️🔥🔥',
    '2 steps (par 2) · 1 hint · 820 pts',
    'Beat my 820: https://example.com/#daily',
  ].join('\n'));
  const practice = shareText({ ...round, date: undefined }, { steps: 7, par: 7, score: 880 }, { link: 'x', startName: 'Cher', targetName: 'Prince' });
  assert.ok(practice.includes('Legendary · Cher to Prince'));
});
