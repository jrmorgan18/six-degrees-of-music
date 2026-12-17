export const difficulties = [
  { name: 'Easy', degree: 2 },
  { name: 'Medium', degree: 3 },
  { name: 'Hard', degree: 4 },
  { name: 'Legendary', degree: 5 },
];
const longestLevel = difficulties.at(-1).degree;

// Some starts have musicians as far as nine steps away. Everything from five steps up is Legendary.
export const levelFor = steps => steps >= difficulties[0].degree ? Math.min(steps, longestLevel) : null;
export const levelSteps = degree => `${degree}${degree === longestLevel ? '+' : ''} steps`;

export const startKey = 'music-start-v1';
export const themeKey = 'music-theme';
export const blockedKey = 'music-blocked-links-v1';
export const profileKey = 'music-six-degrees-v1';
export const attemptKey = 'music-daily-attempt-v1';
export const emptyProfile = { bests: {}, daily: {} };
export const undoCost = 60;

export const feels = {
  closer: { emoji: '🔥', label: 'Closer' },
  same: { emoji: '😐', label: 'No closer' },
  farther: { emoji: '🧊', label: 'Farther' },
  undo: { emoji: '↩️', label: 'Took a move back' },
};

export function moveFeel(before, after) {
  if (after < before) return 'closer';
  return after === before ? 'same' : 'farther';
}

// The trail logs every move and undo. This returns only the moves still on the path.
export function pathFeels(trail) {
  const kept = [];
  for (const entry of trail) {
    if (entry === 'undo') kept.pop();
    else kept.push(entry);
  }
  return kept;
}

export const undoCount = trail => trail.filter(entry => entry === 'undo').length;

// The player's own calendar date, so the Daily changes at midnight where they are.
export function localDate(time = Date.now()) {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

const previousDate = date => new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);

function pickFor(seed, options) {
  let hash = 2166136261;
  for (const character of seed) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  const ids = [...options].sort();
  return ids[(hash >>> 0) % ids.length];
}

// Everyone gets the same start and target for a date. targetsFrom lists the playable targets for a start.
export function dailyPuzzle(date, starts, targetsFrom, picks = {}) {
  const pick = picks[date];
  if (pick && targetsFrom(pick.start).includes(pick.target)) return { start: pick.start, target: pick.target };
  const start = pickFor(`start ${date}`, starts);
  return { start, target: pickFor(date, targetsFrom(start)) };
}

export function awardScore(steps, par, hints, seconds, undos = 0) {
  return Math.max(0, 1000 - 90 * Math.max(0, steps - par) - 120 * hints - undoCost * undos - Math.min(300, Math.floor(seconds / 5) * 5));
}

export function dailyStreak(daily, today = localDate()) {
  let date = Object.hasOwn(daily, today) ? today : previousDate(today);
  let streak = 0;
  while (Object.hasOwn(daily, date)) {
    streak++;
    date = previousDate(date);
  }
  return streak;
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Links look like #play?start=b-the-beatles&target=p-bob-dylan&beat=910 or #daily?date=2026-12-25&beat=910.
export function challengeLink(base, round, score) {
  const params = new URLSearchParams(round.date ? { date: round.date } : { start: round.start, target: round.target });
  if (!round.blockedCount) params.set('beat', score);
  return `${base}#${round.date ? 'daily' : 'play'}?${params}`;
}

export function readLink(hash) {
  const [mode, query = ''] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  const beat = params.get('beat') ?? '';
  const date = params.get('date') ?? '';
  return {
    mode,
    start: params.get('start'),
    target: params.get('target'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    beat: /^\d{1,4}$/.test(beat) && Number(beat) <= 1000 ? Number(beat) : null,
  };
}

export function challengeResult(beat, score) {
  if (score > beat) return `You beat the challenge, ${score} to ${beat}!`;
  if (score === beat) return `You tied the challenge at ${beat}.`;
  return `The ${beat} still stands. You were ${beat - score} points short.`;
}

const longestTrail = 16;

export function shareText(round, result, { link, startName, targetName }) {
  const tiles = round.trail.slice(0, longestTrail).map(entry => feels[entry].emoji).join('');
  const format = round.blockedCount ? 'Practice with blocked links' :
    difficulties.find(level => level.degree === levelFor(result.par))?.name ?? 'Practice';
  return [
    '🎙️ Six Degrees of Music',
    round.date ? `Daily · ${round.date}` : `${format} · ${startName} to ${targetName}`,
    tiles + (round.trail.length > longestTrail ? '…' : ''),
    `${result.steps} ${result.steps === 1 ? 'step' : 'steps'} (par ${result.par}) · ${round.hints} ${round.hints === 1 ? 'hint' : 'hints'} · ${result.score} pts`,
    `${round.blockedCount ? 'Play' : `Beat my ${result.score}`}: ${link}`,
  ].join('\n');
}
