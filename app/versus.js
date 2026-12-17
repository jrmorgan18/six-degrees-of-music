export const games = {
  path: { name: 'Path Duel', icon: 'play', description: 'Race to the same target and compare your scores.' },
  degree: { name: 'Guess the Degree', icon: 'guess', description: 'Pick the exact number of steps.' },
  'over-under': { name: 'Over / Under', icon: 'split', description: 'Pick which side of the line the shortest path falls on.' },
};

// Lines with at least 15% of the musicians on each side, so neither answer is a giveaway from any start.
export function fairLines(distances) {
  const longest = Math.max(...distances);
  const lines = Array.from({ length: longest - 1 }, (_, index) => index + 1.5);
  const fair = lines.filter(line => {
    const under = distances.filter(distance => distance < line).length / distances.length;
    return under >= .15 && under <= .85;
  });
  if (fair.length) return fair;
  const middle = [...distances].sort((a, b) => a - b)[Math.floor(distances.length / 2)];
  return [Math.max(1.5, middle - .5)];
}

export function makeQuestion(target, lines, random = Math.random) {
  return { target, line: lines[Math.floor(random() * lines.length)] };
}

export function correctGuess(game, degree, line) {
  if (game === 'degree') return degree;
  return degree > line ? 'over' : 'under';
}

export function newMatch(game, players, rounds) {
  return { game, players, rounds, index: 0, turn: 0, scores: [0, 0], phase: 'handoff' };
}

export function startTurn(match) {
  if (match.phase === 'handoff') match.phase = 'play';
}

export function lockGuess(match, answer, degree) {
  if (match.phase !== 'play' || match.game === 'path') return;
  const question = match.rounds[match.index];
  question.answers[match.turn] = answer;
  if (question.answers.includes(null)) {
    match.turn = 1 - match.turn;
    match.phase = 'handoff';
    return;
  }
  const correct = correctGuess(match.game, degree, question.line);
  question.answers.forEach((guess, index) => {
    if (guess === correct) match.scores[index]++;
  });
  match.phase = 'reveal';
}

export function nextQuestion(match) {
  if (match.phase !== 'reveal' || match.index + 1 === match.rounds.length) return;
  match.index++;
  match.turn = match.index % 2;
  match.phase = 'handoff';
}

export function completePathTurn(match) {
  if (match.game !== 'path' || match.phase !== 'play') return;
  const round = match.rounds[match.turn];
  if (!round.result) return;
  match.scores[match.turn] = round.result.score;
  if (match.turn === 0) {
    match.turn = 1;
    match.phase = 'handoff';
  } else {
    match.phase = 'reveal';
  }
}
