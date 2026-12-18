import { buildGraph, breadthFirst, connectionKey, findStarts, matchesName, shortestPath, stepsBetween, withoutConnections } from './graph.js';
import {
  attemptKey, awardScore, blockedKey, challengeLink, challengeResult, dailyPuzzle, dailyStreak, difficulties, emptyProfile, feels,
  formatTime, levelFor, levelSteps, localDate, moveFeel, pathFeels, profileKey, readLink, shareText, startKey, themeKey, undoCost, undoCount,
} from './game.js';
import { icon } from './icons.js';
import { createMapView } from './map-view.js';
import { buildNetworks, genrePairs, linkedGenres, rankArtists } from './networks.js';
import { completePathTurn, correctGuess, fairLines, games, lockGuess, makeQuestion, newMatch, nextQuestion, startTurn } from './versus.js';

const root = document.querySelector('#game');
const hero = document.querySelector('#hero');
const navigation = document.querySelector('#navigation');
const dialog = document.querySelector('#dialog');
const announcement = document.querySelector('#announcement');
const statsButton = document.querySelector('#stats-button');
const themeButton = document.querySelector('#theme-button');
const modes = { play: 'Play', daily: 'Daily', guess: 'Guess', versus: 'Versus', explore: 'Explore', map: 'Map' };
const edgeLabels = { member_of: 'Band member', performed_with: 'Performed with', recorded_with: 'Recorded with' };
const rosterLabels = { member_of: 'Band member', performed_with: 'Performed with the band', recorded_with: 'Recorded with the band' };
const directLabels = { member_of: 'Direct connection', performed_with: 'Played with directly', recorded_with: 'Recorded together' };
const guessNames = [
  'Eric Clapton', 'Bob Dylan', 'Dolly Parton', 'Ozzy Osbourne', 'Mick Jagger', 'Jerry Garcia',
  'Freddie Mercury', 'Taylor Swift', 'Robert Johnson', 'Paul McCartney', 'Miles Davis', 'Jimi Hendrix',
  'Elvis Presley', 'Beyoncé', 'Louis Armstrong', 'Prince', 'Kurt Cobain', 'Willie Nelson',
  'Billie Holiday', 'Bessie Smith', 'Count Basie', 'King Oliver', 'Dave Brubeck', 'Bing Crosby', 'Scotty Moore',
];
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Play continues in memory. */ } },
};
const themeQuery = matchMedia('(prefers-color-scheme: light)');

let graph;
let photos = {};
let photoSheets = {};
let start;
let treeFrom;
let practiceAdjacency;
let practiceTreeFrom;
const blockedLinks = new Map();
let dailyPicks;
let collections;
let exploreCollection = 'featured';
let knownMusicians;
let knownStarts;
let startGroups;
let startGroup = 'popular';
let startQuery = '';
let startLimit;
const startPage = 24;
let round;
let dailyRound;
let guess;
let guessGame = 'degree';
let match;
const matchSetup = { game: 'path', players: ['', ''], degree: 2 };
let mode = 'play';
let connectionsQuery = '';
let exploreQuery = '';
let targetQuery = '';
let explored;
let networks;
let mapView;
const mapPage = 10;
const mapState = { genre: null, person: null, scope: 'inside', query: '', limit: mapPage };
let profile = readProfile();

function readProfile() {
  try {
    const saved = JSON.parse(storage.get(profileKey));
    if (saved?.bests && saved?.daily) return saved;
  } catch { /* A fresh profile replaces an unreadable one. */ }
  return structuredClone(emptyProfile);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]
  ));
}

const artist = id => graph.people.get(id) ?? graph.bands.get(id);
const name = id => artist(id).name;
const parFor = (id, from = start) => treeFrom(from).distances.get(id);
const linksFor = (a, b) => graph.adjacency.get(a)?.get(b);
const roundTree = current => (current.blockedCount ? practiceTreeFrom : treeFrom)(current.start);
const roundLinks = current => current.blockedCount ? practiceAdjacency : graph.adjacency;
const stepCount = steps => `${steps} ${steps === 1 ? 'step' : 'steps'}`;
const activeRound = () => {
  if (mode === 'daily') return dailyRound;
  if (mode === 'versus') return match?.rounds[match.turn];
  return round;
};
const randomItem = items => items[Math.floor(Math.random() * items.length)];
const action = (label, key, glyph, className = 'button') =>
  `<button type="button" class="${className}" data-action="${key}">${glyph ? icon(glyph) : ''}${label}</button>`;

function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  document.querySelector('meta[name="theme-color"]').content = value === 'light' ? '#fff8ef' : '#151216';
  const label = `Switch to ${value === 'light' ? 'dark' : 'light'} mode`;
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
  themeButton.innerHTML = icon(value === 'light' ? 'moon' : 'sun');
  mapView?.recolor();
}

function updateStatsButton() {
  const streak = dailyStreak(profile.daily);
  statsButton.innerHTML = `${icon('fire')}<span>${streak} ${streak === 1 ? 'day' : 'days'}</span>`;
  statsButton.setAttribute('aria-label', `Your record, ${streak} day daily streak`);
}

// Distances from any start, worked out once and kept.
function cachedTrees(adjacency) {
  const trees = new Map();
  return id => {
    if (!trees.has(id)) trees.set(id, breadthFirst(adjacency, id));
    return trees.get(id);
  };
}

const targetsFrom = (from, fits) => [...treeFrom(from).distances].filter(([, steps]) => fits(steps)).map(([id]) => id);
const levelTargets = degree => targetsFrom(start, steps => levelFor(steps) === degree);
const quizPool = () => knownMusicians.filter(id => parFor(id) > 0);
const roundLevel = () => levelFor(parFor(round.target));

function newRound(target, { from = start, date } = {}) {
  return { start: from, target, date, path: [from], trail: [], hints: 0, hint: null, started: null, result: null, beat: null, replay: false };
}

function useStart(id) {
  start = id;
  explored = id;
  newGuess();
  renderHero();
}

// A target the player picked stays put when the start changes. Otherwise the difficulty stays put and the target changes.
function changeStart(id) {
  const degree = roundLevel();
  useStart(id);
  storage.set(startKey, id);
  if (round.picked && roundLevel()) resetPractice(round.target, true);
  else newPractice(degree);
}

function newPractice(degree) {
  const candidates = levelTargets(degree);
  const reachable = candidates.filter(id => practiceTreeFrom(start).distances.has(id));
  const pool = reachable.length ? reachable : candidates;
  const alternatives = pool.filter(id => id !== round.target);
  resetPractice(randomItem(alternatives.length ? alternatives : pool));
}

function resetPractice(target, picked = false) {
  round = { ...newRound(target), blockedCount: blockedLinks.size, picked };
  connectionsQuery = '';
  // A fresh target replaces any challenge link, so a reload doesn't bring the old one back.
  if (mode === 'play' && location.hash.includes('?')) history.replaceState(null, '', '#play');
}

// Challenges always use the original links, so both players get the same par.
function startChallenge(puzzle, beat) {
  useStart(puzzle.start);
  round = { ...newRound(puzzle.target), blockedCount: 0, beat, picked: true };
  connectionsQuery = '';
}

function updatePracticeGraph() {
  practiceAdjacency = withoutConnections(graph.adjacency, blockedLinks);
  practiceTreeFrom = blockedLinks.size ? cachedTrees(practiceAdjacency) : treeFrom;
}

function loadBlocks() {
  try {
    const saved = JSON.parse(storage.get(blockedKey));
    if (!Array.isArray(saved)) return;
    for (const pair of saved) {
      if (!Array.isArray(pair) || pair.length !== 2 || !linksFor(...pair)) continue;
      blockedLinks.set(connectionKey(...pair), pair);
    }
  } catch { /* Start with the supplied connections if storage is unreadable. */ }
}

function applyBlocks() {
  storage.set(blockedKey, JSON.stringify([...blockedLinks.values()]));
  updatePracticeGraph();
  resetPractice(round.target, round.picked);
  if (mode === 'play') renderRound();
}

function newGuess() {
  const pool = quizPool();
  guess = { ...newQuestion(randomItem(pool.filter(id => id !== guess?.target)), pool), answer: null };
}

function newQuestion(target, pool) {
  return { ...makeQuestion(target, fairLines(pool.map(id => parFor(id)))), start };
}

// The Daily stays within five steps, however far the start's connections reach.
function puzzleOn(date) {
  return dailyPuzzle(date, knownStarts, from => targetsFrom(from, steps => steps >= 2 && steps <= 5), dailyPicks);
}

function isPlayedPath(path, from, target) {
  return Array.isArray(path) && path[0] === from && path.slice(1).every((id, index) => linksFor(path[index], id))
    && (!target || path.at(-1) === target);
}

function readAttempt(date, puzzle) {
  try {
    const saved = JSON.parse(storage.get(attemptKey));
    if (saved?.date === date && saved.target === puzzle.target && isPlayedPath(saved.path, puzzle.start) && Array.isArray(saved.trail)) return saved;
  } catch { /* An unreadable attempt starts over. */ }
  return null;
}

function saveAttempt(current) {
  if (!current.date || current.replay || current.result) return;
  const { date, target, path, trail, hints, hint, started, beat } = current;
  storage.set(attemptKey, JSON.stringify({ date, target, path, trail, hints, hint, started, beat }));
}

function ensureDaily() {
  const date = localDate();
  if (dailyRound?.date === date) return;
  const puzzle = puzzleOn(date);
  const record = profile.daily[date];
  dailyRound = newRound(puzzle.target, { from: puzzle.start, date });
  if (record && isPlayedPath(record.path, puzzle.start, puzzle.target)) {
    const { path, trail, hints, beat = null, steps, par, seconds, score } = record;
    Object.assign(dailyRound, { path, trail, hints, beat, result: { steps, par, seconds, score } });
  } else if (record) {
    dailyRound.replay = true;
  } else {
    Object.assign(dailyRound, readAttempt(date, puzzle));
  }
}

// Returns the mode a link should open after setting up any challenge it carries.
function openLink(link) {
  if (link.mode === 'daily' && link.date) {
    const today = localDate();
    if (link.date === today) {
      ensureDaily();
      dailyRound.beat = link.beat ?? dailyRound.beat;
      saveAttempt(dailyRound);
    } else if (link.date < today) {
      startChallenge(puzzleOn(link.date), link.beat);
      history.replaceState(null, '', challengeLink('', round, link.beat ?? ''));
      return 'play';
    }
  } else if (link.mode === 'play' && link.target) {
    const from = graph.adjacency.has(link.start) ? link.start : start;
    if (levelFor(parFor(link.target, from))) startChallenge({ start: from, target: link.target }, link.beat);
  }
  return link.mode;
}

function heading(title, description, tag = 'h1', control = '') {
  return `<div class="section-head"><div><${tag} id="mode-heading" tabindex="-1">${title}</${tag}>${description ? `<p>${description}</p>` : ''}</div>${control}</div>`;
}

const initials = label => label.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/)
  .filter((_, index, words) => index === 0 || index === words.length - 1).map(word => word[0]).join('').toUpperCase();

// Photos are packed into a few sheets. The viewBox picks one out, a pixel in from its edges so no neighbor shows.
function photoImage(id, label = '') {
  const { sheet, x, y, width, height } = photos[id];
  const size = photoSheets[sheet];
  return `<svg width="${width}" height="${height}" viewBox="${x + 1} ${y + 1} ${width - 2} ${height - 2}" preserveAspectRatio="xMidYMid slice" focusable="false"
    ${label ? `role="img" aria-label="${escapeHtml(label)}"` : 'aria-hidden="true"'}><image href="./images/${escapeHtml(sheet)}" width="${size.width}" height="${size.height}"/></svg>`;
}

// Every picture sits beside the name it belongs to, so screen readers skip it.
function avatar(id, className = '') {
  const inner = photos[id] ? photoImage(id) : `<span aria-hidden="true">${escapeHtml(initials(name(id)))}</span>`;
  return `<span class="avatar ${className}">${inner}</span>`;
}

function photoCredit(id, label) {
  const { author, license, license_url: licenseUrl, source } = photos[id];
  const licenseName = licenseUrl
    ? `<a href="${escapeHtml(licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(license)}</a>` : escapeHtml(license);
  return `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a> by ${escapeHtml(author)}, ${licenseName}`;
}

function showCredits() {
  const credited = Object.keys(photos).filter(id => photos[id].source)
    .map(id => [id, graph.people.get(id)?.name ?? graph.bands.get(id).name]).sort((a, b) => a[1].localeCompare(b[1], 'en'));
  openDialog('Photo credits', `<p>These photos come from Wikimedia Commons under free licenses. Each one was cropped and resized for the game.</p>
    <ul class="credits">${credited.map(([id, label]) => `<li>${photoCredit(id, label)}</li>`).join('')}</ul>`);
}

function renderHero() {
  const label = name(start);
  const title = document.querySelector('#hero-name');
  title.textContent = label;
  title.classList.toggle('long', label.length > 16);
  document.querySelector('#hero-description').textContent = `Follow the music from ${label} to your target, one connection at a time.`;
  document.querySelector('#hero-record').innerHTML = avatar(start, 'hero-label');
  for (const button of hero.querySelectorAll('button')) button.disabled = false;
}

const startControl = (label = 'Change start') =>
  `<button type="button" class="text-button" data-action="choose-start" aria-label="${label}, choose a starting artist or band">${label}</button>`;

function startCard(from, changeable) {
  return `<section class="card start-card">
    ${avatar(from)}
    <div class="start-name"><p class="eyebrow">Starting from</p><h2>${escapeHtml(name(from))}</h2></div>
    ${changeable ? startControl('Change') : ''}
  </section>`;
}

function targetCard(target, label, subtitle, control = '') {
  return `<section class="card target-card${photos[target] ? ' with-photo' : ''}">
    ${photos[target] ? avatar(target, 'target-photo') : ''}
    <div class="target-header"><p class="eyebrow">${icon('target')}${label}</p>${control}</div>
    <h2>${escapeHtml(name(target))}</h2>
    <p>${subtitle}</p>
  </section>`;
}

function reasonLabel(reason) {
  if (reason.kind === 'band') return `Via ${reason.band.name}`;
  return (reason.kind === 'roster' ? rosterLabels : directLabels)[reason.edges[0].type];
}

function bandThumb(reason) {
  return photos[reason.band?.id] ? `<span class="band-thumb">${photoImage(reason.band.id)}</span>` : '';
}

function reasonYears(reason, a, b) {
  if (reason.kind !== 'band') return [...new Set(reason.edges.map(edge => edge.years).filter(Boolean))].join(', ') || 'Year not listed';
  const byPerson = [a, b].map(id => [...new Set(reason.edges
    .filter(edge => edge.from === id || edge.to === id)
    .map(edge => edge.years).filter(Boolean))].join(', '));
  if (byPerson[0] === byPerson[1]) return byPerson[0] || 'Years not listed';
  return byPerson.map((years, index) => `${name([a, b][index])}: ${years || 'year not listed'}`).join(' · ');
}

function pathCard(title, path, { undo = false, showYears = false, subtitle = '', trail = [] } = {}) {
  const feelings = pathFeels(trail);
  const steps = path.map((id, index) => {
    const from = path[index - 1];
    const reason = index ? linksFor(from, id)[0] : null;
    const reasonText = reason
      ? `${reasonLabel(reason)}${showYears ? ' · ' + reasonYears(reason, from, id) : ''}`
      : '';
    return `<li class="path-step">
      ${avatar(id, 'step-photo')}
      <div class="step-detail"><strong>${escapeHtml(name(id))}</strong>${feelings[index - 1] ? ` ${feelIcon(feelings[index - 1])}` : ''}
        ${reason ? `<button class="source-inline" type="button" data-action="source" data-from="${escapeHtml(from)}" data-to="${escapeHtml(id)}"
          aria-label="${escapeHtml(reasonText)}. Sources for ${escapeHtml(name(from))} and ${escapeHtml(name(id))}">${escapeHtml(reasonText)} ${icon('info')}</button>` : ''}
      </div>
    </li>`;
  }).join('');
  const count = path.length - 1;
  return `<section class="card path-card">
    <div class="path-header"><h3>${title}</h3><span class="path-summary">${subtitle || `${count} ${count === 1 ? 'step' : 'steps'}`}</span>
      ${undo ? `<button class="text-button" type="button" data-action="undo" title="Taking back a move costs ${undoCost} points" ${count ? '' : 'disabled'}>${icon('undo')}Undo</button>` : ''}
    </div><ol class="path-list">${steps}</ol>
  </section>`;
}

const feelIcon = feel => `<span class="feel" role="img" aria-label="${feels[feel].label}" title="${feels[feel].label}">${feels[feel].emoji}</span>`;

const trailIcons = trail => `<p class="trail"><span>Your trail</span> ${trail.map(feelIcon).join(' ')}</p>`;

function feelMessage(current) {
  const feel = current.trail.at(-1);
  if (!feel) return '';
  if (feel === 'undo') return `Move taken back. That cost ${undoCost} points.`;
  const left = stepsBetween(roundLinks(current), current.path.at(-1), current.target);
  return `${feels[feel].label}. ${name(current.target)} is ${stepCount(left)} away.`;
}

function searchField(id, label, value, placeholder) {
  return `<label class="search-field" for="${id}">${icon('search')}<span class="sr-only">${label}</span>
    <input id="${id}" type="search" value="${escapeHtml(value)}" placeholder="${placeholder}" autocomplete="off" spellcheck="false">
  </label>`;
}

function connectionsCard(current, isExplore = false) {
  const hint = isExplore ? null : activeRound().hint;
  return `<section class="card connections" aria-labelledby="connections-title">
    <div class="connections-head">
      <div><h2 id="connections-title" tabindex="-1">${isExplore ? 'Direct connections' : 'Make a connection'}</h2>
      <p>${isExplore ? 'Connected to' : 'You’re at'} <strong>${escapeHtml(name(current))}</strong></p></div>
      <span class="count" id="connection-count"></span>
    </div>
    ${searchField('connection-search', 'Filter connections', connectionsQuery, 'Search connections…')}
    ${!isExplore && activeRound().trail.length ? `<p class="feel-message ${activeRound().trail.at(-1)}">${feelIcon(activeRound().trail.at(-1))} <span>${escapeHtml(feelMessage(activeRound()))}</span></p>` : ''}
    ${hint ? `<p class="hint-message">${icon('bulb')} Try ${escapeHtml(name(hint))} next.</p>` : ''}
    <div id="connection-results"></div>
  </section>`;
}

function updateConnections() {
  const list = document.querySelector('#connection-results');
  if (!list) return;
  const isExplore = mode === 'explore';
  const current = isExplore ? explored : activeRound().path.at(-1);
  const hint = isExplore ? null : activeRound().hint;
  const links = (isExplore ? graph.adjacency : roundLinks(activeRound())).get(current);
  const matching = [...links].filter(([id]) => matchesName(graph.people.get(id).searchKey, connectionsQuery));
  const count = document.querySelector('#connection-count');
  count.textContent = connectionsQuery.trim() ? `${matching.length} of ${links.size}` : `${links.size} ${links.size === 1 ? 'connection' : 'connections'}`;
  list.innerHTML = matching.length ? `<ul class="link-list">${matching.map(([id, reasons]) => {
    return `<li class="connection-row${id === hint ? ' hinted' : ''}">
      <button class="connection-move" type="button" data-action="${isExplore ? 'browse-person' : 'move'}" data-id="${escapeHtml(id)}">
        ${avatar(id)}<span class="connection-text"><span class="connection-name">${escapeHtml(name(id))}</span>
        <span class="connection-reason">${bandThumb(reasons[0])}${escapeHtml(reasonLabel(reasons[0]))}</span></span>${icon('right')}
      </button>
      <button class="icon-button connection-source" type="button" data-action="source" data-from="${escapeHtml(current)}" data-to="${escapeHtml(id)}"
        title="Connection sources" aria-label="Sources for ${escapeHtml(name(current))} and ${escapeHtml(name(id))}">${icon('info')}</button>
    </li>`;
  }).join('')}</ul>` : '<p class="empty-state">No matching connections.</p>';
}

function practiceSettings(level, actionName = 'level') {
  return `<div class="round-settings">
    <span class="eyebrow settings-label" id="difficulty-label">Difficulty</span>
    <div class="levels" role="group" aria-labelledby="difficulty-label">${difficulties.map(({ name: label, degree }) =>
      `<button type="button" class="level" data-action="${actionName}" data-id="${degree}" aria-pressed="${level === degree}">${label}<small>${levelSteps(degree)}</small></button>`).join('')}
    </div>
  </div>`;
}

function resultCard(current) {
  const { score, steps, par, seconds } = current.result;
  const metrics = [['Score', score], ['Steps', steps], ['Par', par], ['Hints', current.hints], ['Time', formatTime(seconds)]];
  const official = current.replay && profile.daily[current.date];
  return `<section class="card result" aria-labelledby="result-heading">
    <p class="eyebrow">${current.replay ? 'Replay finished' : 'Target reached'}</p><h2 id="result-heading" class="result-title" tabindex="-1">${escapeHtml(name(current.target))}</h2>
    <p>${steps === par ? 'You found a shortest route.' : `You reached your target in ${steps - par} ${steps - par === 1 ? 'step' : 'steps'} over par.`}</p>
    ${current.beat === null || current.replay ? '' : `<p class="challenge-result">${challengeResult(current.beat, score)}</p>`}
    ${official ? `<p>Replays are for fun. Your first score, ${official.score} pts, is the one that counts.</p>` : ''}
    ${trailIcons(current.trail)}
    <div class="result-numbers">${metrics.map(([label, value]) => `<div class="result-stat"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>
    <div class="result-actions">
      ${current.replay ? '' : action(current.blockedCount ? 'Share result' : 'Challenge someone', 'share', 'share', 'button primary')}
      ${action(current.date ? 'Replay for fun' : 'New target', 'new-round', 'shuffle')}
      ${current.date ? '' : blockedButton()}
      ${official?.path ? action('Back to my result', 'daily-result', null, 'text-button') : ''}
    </div>
    <p id="copy-status" hidden></p>
  </section>
  <div class="comparison">
    ${pathCard('Your path', current.path, { showYears: true, trail: current.trail })}
    ${pathCard(current.blockedCount ? 'Shortest path with blocks' : 'Shortest path', shortestPath(roundTree(current), current.target), { showYears: true })}
  </div>`;
}

function renderRound() {
  const current = activeRound();
  const daily = mode === 'daily';
  const dateLabel = daily ? new Intl.DateTimeFormat('en', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(current.date)) : '';
  const intro = daily
    ? heading('Daily puzzle', `${dateLabel} · Everyone gets the same start and target. Your first try counts.`, 'h1', action('How to play', 'help', 'info', 'text-button'))
    : heading('Find the path', '', 'h2', action('How to play', 'help', 'info', 'text-button'));
  if (current.result) {
    root.innerHTML = intro + resultCard(current);
    return;
  }

  root.innerHTML = intro + roundBoard(current, daily ? 'daily' : 'practice');
  updateConnections();
}

function roundBoard(current, format) {
  const par = roundTree(current).distances.get(current.target);
  const daily = format === 'daily';
  const practice = format === 'practice';
  const dailyRecord = daily && current.replay && profile.daily[current.date];
  let subtitle = `Par ${stepCount(par)} · Shortest possible route`;
  if (dailyRecord) subtitle = `Par ${stepCount(par)} · Your score today: ${dailyRecord.score} pts`;
  if (current.blockedCount) {
    subtitle = par === undefined ? 'No route with the current blocks' : `Par ${stepCount(par)} with blocks · Original par ${parFor(current.target, current.start)}`;
  }
  return `${current.beat === null || current.replay ? '' : `<p class="challenge-banner">${icon('target')}<span>You’ve been challenged. <strong>Beat ${current.beat} points.</strong></span></p>`}<div class="game-grid">
    <div class="round-column">
      ${startCard(current.start, practice)}
      ${targetCard(current.target, daily ? 'Today’s target' : 'Your target', subtitle,
        practice ? action('Choose target', 'choose-target', null, 'text-button target-select') : '')}
      ${practice ? practiceSettings(levelFor(parFor(current.target))) : ''}
      <div class="round-actions">
        ${practice ? `<div class="practice-actions">${action('New target', 'new-round', 'shuffle', 'text-button')}${blockedButton()}</div>` : '<span></span>'}
        <button class="button" type="button" data-action="hint" title="A hint costs 120 points" ${current.hint || par === undefined ? 'disabled' : ''}>${icon('bulb')}Hint</button>
      </div>
      ${pathCard('Your path', current.path, { undo: true, trail: current.trail })}
    </div>
    ${par === undefined ? `<section class="card connections unavailable">
      <h2>No route to ${escapeHtml(name(current.target))}</h2><p>Restore a blocked link or choose another target.</p>
    </section>` : connectionsCard(current.path.at(-1))}
  </div>`;
}

const longestGuess = from => Math.max(5, ...knownMusicians.map(id => parFor(id, from)));

function guessOptions(question, format, handler) {
  const exact = format === 'degree';
  const options = exact
    ? Array.from({ length: longestGuess(question.start) }, (_, index) => index + 1).map(number => [number, number, `${number} ${number === 1 ? 'step' : 'steps'}`])
    : ['under', 'over'].map((side, index) => [side, index === 0 ? 'Under' : 'Over', `${side} ${question.line} steps`]);
  return `<div class="guess-options ${exact ? '' : 'over-under-options'}" role="group" aria-label="${exact ? 'Guess the number of steps' : 'Over or under ' + question.line + ' steps'}">
    ${options.map(([value, label, accessible]) =>
      `<button class="button" type="button" data-action="${handler}" data-id="${value}" aria-label="${accessible}">${label}</button>`).join('')}
  </div>`;
}

function guessTarget(question, format) {
  const from = `<strong>${escapeHtml(name(question.start))}</strong>`;
  const subtitle = format === 'degree' ? `How many steps from ${from}? Pick a number from 1 to ${longestGuess(question.start)}.`
    : `Is the shortest path from ${from} over or under <strong>${question.line} steps</strong>?`;
  return targetCard(question.target, 'Your musician', subtitle);
}

function guessLabel(answer) {
  if (typeof answer === 'number') return stepCount(answer);
  return answer === 'over' ? 'Over' : 'Under';
}

function renderGuess() {
  const answered = guess.answer !== null;
  const par = parFor(guess.target, guess.start);
  const correct = guess.answer === correctGuess(guessGame, par, guess.line);
  const formats = ['degree', 'over-under'];
  root.innerHTML = `<div class="mode-shell">
    ${heading('Guess the degree', `How many connections does it take to get from ${escapeHtml(name(start))} to this musician?`, 'h1', startControl())}
    <div class="quiz-switch" role="group" aria-label="Guessing format">
      ${formats.map(format => `<button class="button" type="button" data-action="guess-format" data-id="${format}" aria-pressed="${guessGame === format}">${icon(games[format].icon)}${games[format].name}</button>`).join('')}
    </div>
    <section class="card guess-card">
      ${guessTarget(guess, guessGame)}
      ${answered ? `<p class="guess-feedback ${correct ? 'correct' : ''}" id="guess-feedback" tabindex="-1">
        ${correct ? 'You got it!' : `You picked ${guessLabel(guess.answer)}.`} The shortest path is ${guessLabel(par)}.
      </p>${pathCard('Shortest path', shortestPath(treeFrom(guess.start), guess.target), { showYears: true })}
      ${action('Guess another', 'new-guess', 'shuffle', 'button primary')}` :
      guessOptions(guess, guessGame, 'guess')}
    </section>
  </div>`;
}

function renderMatchSetup() {
  root.innerHTML = `<div class="mode-shell">
    ${heading('Versus', 'Two players, one device. Pass it over between turns.')}
    <form class="card match-setup" id="match-setup">
      ${startCard(start, true)}
      <fieldset><legend>Pick a game</legend><div class="match-games">
        ${Object.entries(games).map(([id, game]) => `<button class="button match-game" type="button" data-action="match-game" data-id="${id}" aria-pressed="${matchSetup.game === id}">
          ${icon(game.icon)}<span><strong>${game.name}</strong><small>${game.description}</small></span>
        </button>`).join('')}
      </div></fieldset>
      <div class="match-players">${matchSetup.players.map((player, index) =>
        `<label>Player ${index + 1}<input type="text" name="player-${index}" maxlength="24" value="${escapeHtml(player)}" placeholder="Player ${index + 1}" autocomplete="off"></label>`).join('')}
      </div>
      ${matchSetup.game === 'path' ? practiceSettings(matchSetup.degree, 'match-level') : '<p class="match-note">Five questions. Both players answer each one before the path is revealed.</p>'}
      <button type="submit" class="button primary">Start match ${icon('right')}</button>
    </form>
  </div>`;
}

function matchScoreboard() {
  return `<ul class="match-scoreboard" aria-label="Match scores">${match.players.map((player, index) =>
    `<li><span>${escapeHtml(player)}</span><strong>${match.scores[index]} pts</strong></li>`).join('')}</ul>`;
}

function undoLabel(trail) {
  const count = undoCount(trail);
  return count ? ` · ${count} ${count === 1 ? 'undo' : 'undos'}` : '';
}

function matchWinner() {
  const [first, second] = match.scores;
  if (first === second) return 'It’s a tie!';
  return `${escapeHtml(match.players[first > second ? 0 : 1])} wins!`;
}

function renderVersus() {
  if (!match) {
    renderMatchSetup();
    return;
  }
  const isPath = match.game === 'path';
  const playing = match.phase === 'play';
  const reveal = match.phase === 'reveal';
  const finished = reveal && (isPath || match.index === match.rounds.length - 1);
  const player = escapeHtml(match.players[match.turn]);
  const status = isPath ? `Turn ${match.turn + 1} of 2` : `Question ${match.index + 1} of ${match.rounds.length}`;
  const title = heading(games[match.game].name, finished ? matchWinner() : status, 'h1',
    finished ? '' : action('End match', 'confirm-end-match', null, 'text-button'));

  let content;
  if (match.phase === 'handoff') {
    content = `<section class="card turn-card">
      ${icon('versus')}<h2 id="match-focus" tabindex="-1">Pass to ${player}</h2>
      <p>${isPath ? 'Look at the screen only on your own turn.' : 'Keep each guess to yourself until both players have answered.'}</p>
      ${action('Ready', 'match-ready', 'right', 'button primary')}
    </section>`;
  } else if (isPath && playing) {
    content = `<p class="player-turn" id="match-focus" tabindex="-1">${player}’s turn</p>${roundBoard(activeRound(), 'versus')}`;
  } else if (isPath) {
    const [first] = match.rounds;
    content = `<section class="card duel-result">
      <h2 id="match-focus" tabindex="-1">${escapeHtml(name(first.target))}</h2>
      <div class="duel-metrics">${match.rounds.map(({ result, hints, trail }, index) =>
        `<p><strong>${escapeHtml(match.players[index])}</strong><span>${guessLabel(result.steps)} · ${hints} ${hints === 1 ? 'hint' : 'hints'}${undoLabel(trail)} · ${formatTime(result.seconds)} · ${result.score} pts</span></p>`).join('')}</div>
      ${action('New match', 'end-match', null, 'button primary')}
    </section>
    <div class="comparison">${match.rounds.map((round, index) =>
      pathCard(`${escapeHtml(match.players[index])}’s path`, round.path, { showYears: true, trail: round.trail })).join('')}</div>
    <div class="match-shortest">${pathCard('Shortest path', shortestPath(treeFrom(first.start), first.target), { showYears: true })}</div>`;
  } else {
    const question = match.rounds[match.index];
    const par = parFor(question.target, question.start);
    const correct = correctGuess(match.game, par, question.line);
    content = `<section class="card guess-card">
      ${guessTarget(question, match.game)}
      ${playing ? `<p class="player-turn" id="match-focus" tabindex="-1">${player}’s guess</p>${guessOptions(question, match.game, 'match-guess')}` : `
      <p class="guess-feedback" id="match-focus" tabindex="-1">The shortest path is ${guessLabel(par)}.</p>
      <ul class="match-answers">${question.answers.map((answer, index) =>
        `<li><strong>${escapeHtml(match.players[index])}</strong><span>${guessLabel(answer)} · ${answer === correct ? 'Correct' : 'No point'}</span></li>`).join('')}</ul>
      ${pathCard('Shortest path', shortestPath(treeFrom(question.start), question.target), { showYears: true })}
      ${finished ? action('New match', 'end-match', null, 'button primary') : action('Next question', 'match-next', 'right', 'button primary')}`}
    </section>`;
  }

  root.innerHTML = `<div class="mode-shell ${isPath ? 'wide' : ''}">
    ${title}${isPath ? '' : matchScoreboard()}${content}
  </div>`;
  if (isPath && playing) updateConnections();
}

function updateRoundView() {
  if (mode === 'versus') renderVersus();
  else renderRound();
}

function updateExploreResults() {
  const list = document.querySelector('#people-results');
  const searching = Boolean(exploreQuery.trim());
  for (const button of document.querySelectorAll('[data-action="collection"]')) {
    button.setAttribute('aria-pressed', String(!searching && button.dataset.id === exploreCollection));
  }
  const collection = collections.find(group => group.id === exploreCollection);
  const matching = searching ? graph.sortedPeople.filter(person => matchesName(person.searchKey, exploreQuery))
    : collection.artists.map(id => graph.people.get(id));
  list.innerHTML = matching.length ? `<ul class="people-list">${matching.slice(0, 18).map(person =>
    `<li><button type="button" class="button person-result" data-action="browse-person" data-id="${escapeHtml(person.id)}"
      aria-pressed="${person.id === explored}">${avatar(person.id, 'small')}<span>${escapeHtml(person.name)}${!searching && person.aliases?.includes('Oasis') ? '<small> · Oasis</small>' : ''}</span></button></li>`).join('')}</ul>
    ${matching.length > 18 ? `<p class="search-note">Showing 18 of ${matching.length}. Add more of the name to narrow the search.</p>` : ''}` :
    '<p class="empty-state">No musicians match that search.</p>';
}

function renderExplore() {
  const path = shortestPath(treeFrom(start), explored);
  root.innerHTML = `<div class="mode-shell wide">
    ${heading('Explore the connections', `Look up a musician and see how they connect to ${escapeHtml(name(start))}.`, 'h1', startControl())}
    <div class="card explore-search">
      ${searchField('people-search', 'Search musicians', exploreQuery, 'Search musicians…')}
      <div class="collection-switch" role="group" aria-label="Artist collections">
        ${collections.map(({ id, label }) => `<button type="button" class="button" data-action="collection" data-id="${id}" aria-pressed="${!exploreQuery.trim() && id === exploreCollection}">${escapeHtml(label)}</button>`).join('')}
      </div>
      <div id="people-results"></div>
    </div>
    <div class="game-grid">
      <div class="round-column">
        ${pathCard('Shortest path', path, { showYears: true, subtitle: path.length === 1 ? 'Starting point' : '' })}
        ${explored === start ? '' : `<div class="explore-actions">
          ${levelFor(parFor(explored)) ? action('Try this target', 'play-explored', 'right') : ''}
          ${action('Start from here', 'start-explored', 'play')}
        </div>`}
        ${graph.people.has(explored) ? `<div class="explore-actions">${action('Show on the map', 'map-explored', 'map')}</div>` : ''}
      </div>
      ${connectionsCard(explored, true)}
    </div>
  </div>`;
  updateExploreResults();
  updateConnections();
}

const genreLabel = id => networks.genres.get(id).label;
const linkCount = count => `${count} ${count === 1 ? 'connection' : 'connections'}`;

// With a genre chosen, the list can count links inside that genre or links to anyone.
function mapRanking() {
  const { genre, scope } = mapState;
  if (!genre) return rankArtists(graph.people.keys(), networks.total, name);
  const inside = id => networks.inside.get(id);
  const { artists } = networks.genres.get(genre);
  return scope === 'inside' ? rankArtists(artists, inside, name, networks.total) : rankArtists(artists, networks.total, name, inside);
}

const bar = (count, most) => `<span class="rank-bar" aria-hidden="true"><span style="width:${Math.max(1.5, count / most * 100)}%"></span></span>`;

const personRow = (id, before, below, after) =>
  `<li><button type="button" class="rank-row" data-action="map-person" data-id="${escapeHtml(id)}">
    ${before}${avatar(id, 'small')}<span class="rank-name"><span>${escapeHtml(name(id))}</span>${below}</span>${after}</button></li>`;

const rankRow = ({ id, count, rank }, most) => personRow(id, `<span class="rank-number"><span class="sr-only">Number </span>${rank}</span>`,
  bar(count, most), `<strong>${count}<span class="sr-only"> ${count === 1 ? 'connection' : 'connections'}</span></strong>`);

function genreRows(links, rowLabel = ({ id }) => escapeHtml(genreLabel(id))) {
  const most = links[0]?.count;
  return `<ul class="genre-links">${links.map(link => {
    const content = `<span class="rank-name"><span>${rowLabel(link)}</span>${bar(link.count, most)}</span><strong>${link.count}</strong>`;
    return `<li>${link.id ? `<button type="button" class="rank-row" data-action="map-genre" data-id="${link.id}">${content}</button>`
      : `<div class="rank-row">${content}</div>`}</li>`;
  }).join('')}</ul>`;
}

function updateMapRanking() {
  const ranking = mapRanking();
  const matching = ranking.filter(({ id }) => matchesName(graph.people.get(id).searchKey, mapState.query));
  document.querySelector('#map-results').innerHTML = matching.length
    ? `<ol class="rank-list">${matching.slice(0, mapState.limit).map(entry => rankRow(entry, ranking[0].count || 1)).join('')}</ol>
      ${matching.length > mapState.limit ? action('Show more', 'map-more', null, 'text-button') : ''}`
    : '<p class="empty-state">No musicians match that search.</p>';
}

function mapRankingPanel() {
  const { genre, scope, query } = mapState;
  const links = genre ? linkedGenres(networks, genre) : genrePairs(networks);
  const label = genre ? escapeHtml(genreLabel(genre)) : 'all genres';
  return `<div class="connections-head">
      <div><h2 id="map-panel-title" tabindex="-1">Most connected</h2><p>In <strong>${label}</strong></p></div>
      <span class="count">${genre ? networks.genres.get(genre).artists.length : graph.people.size.toLocaleString('en-US')} musicians</span>
    </div>
    ${genre ? `<div class="map-scope" role="group" aria-label="Which connections to count">
      ${[['inside', 'Inside this genre'], ['all', 'With anyone']].map(([id, text]) =>
        `<button type="button" class="button" data-action="map-scope" data-id="${id}" aria-pressed="${scope === id}">${text}</button>`).join('')}
    </div>` : ''}
    ${searchField('map-search', 'Find a musician', query, 'Find a musician…')}
    <div id="map-results"></div>
    ${links.length ? `<h3>${genre ? `Where ${label} links to` : 'Strongest links between genres'}</h3>
    ${genre ? genreRows(links.slice(0, 5)) : genreRows(links.slice(0, 5).map(({ from, to, count }) => ({ pair: [from, to], count })),
    ({ pair }) => pair.map(id => escapeHtml(genreLabel(id))).join(' ↔ '))}` : ''}`;
}

function mapPersonPanel() {
  const { person } = mapState;
  const genre = networks.genreOf.get(person);
  const links = graph.adjacency.get(person);
  const rankIn = ranking => ranking.find(({ id }) => id === person).rank;
  const overall = rankIn(rankArtists(graph.people.keys(), networks.total, name));
  const inGenre = networks.inside.get(person) ? `No. ${rankIn(rankArtists(networks.genres.get(genre).artists, id => networks.inside.get(id), name))}` : 'No links';
  const byGenre = new Map();
  for (const id of links.keys()) byGenre.set(networks.genreOf.get(id), (byGenre.get(networks.genreOf.get(id)) ?? 0) + 1);
  const friends = rankArtists(links.keys(), networks.total, name);
  return `${action('Most connected', 'map-back', 'left', 'text-button map-back')}
    <div class="map-person">${avatar(person, 'large')}<div><h2 id="map-panel-title" tabindex="-1">${escapeHtml(name(person))}</h2>
      <p>${escapeHtml(genreLabel(genre))}</p></div></div>
    <ul class="map-facts">
      <li><strong>${links.size}</strong><span>${links.size === 1 ? 'connection' : 'connections'}</span></li>
      <li><strong>No. ${overall}</strong><span>of all ${graph.people.size.toLocaleString('en-US')}</span></li>
      <li><strong>${inGenre}</strong><span>inside ${escapeHtml(genreLabel(genre))}</span></li>
    </ul>
    <div class="explore-actions">${action('Open in Explore', 'explore-mapped', 'explore')}${person === start ? '' : action('Start from here', 'start-mapped', 'play')}</div>
    <h3>Connections by genre</h3>
    ${genreRows([...byGenre].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count))}
    <h3>Connected to</h3>
    <ul class="rank-list">${friends.slice(0, mapState.limit).map(({ id }) =>
      personRow(id, '', `<small>${escapeHtml(reasonLabel(links.get(id)[0]))}</small>`, icon('right'))).join('')}</ul>
    ${friends.length > mapState.limit ? action('Show more', 'map-more', null, 'text-button') : ''}`;
}

function updateMapPanel() {
  document.querySelector('#map-genre').value = mapState.genre ?? '';
  document.querySelector('#map-panel').innerHTML = mapState.person ? mapPersonPanel() : mapRankingPanel();
  if (!mapState.person) updateMapRanking();
}

// The map's hover label. It leads with the count, or with the shared band when a musician is already chosen.
function describeSpot({ person, genre }, shown) {
  if (genre) return [genreLabel(genre), `${networks.genres.get(genre).artists.length} musicians`];
  const reason = shown.person && linksFor(shown.person, person)?.[0];
  return [name(person), reason ? reasonLabel(reason) : `${linkCount(networks.total(person))} · ${genreLabel(networks.genreOf.get(person))}`];
}

function showOnMap(change, { move = true, focus = true } = {}) {
  Object.assign(mapState, { person: null, query: '', limit: mapPage }, change);
  const { genre, person } = mapState;
  updateMapPanel();
  mapView.show({ genre, person }, move);
  announce(person ? `${name(person)}. ${linkCount(networks.total(person))}.` : `Most connected in ${genre ? genreLabel(genre) : 'all genres'}.`);
  if (focus) focusOn('#map-panel-title');
}

function renderMap() {
  if (!mapView) {
    mapView = createMapView({
      graph, networks, photos, sheets: photoSheets, initials, describe: describeSpot,
      onPerson: person => showOnMap({ person }, { move: 'if-hidden', focus: false }),
      onGenre: genre => showOnMap({ genre }, { focus: false }),
      onClear: () => showOnMap({ genre: mapState.person ? mapState.genre : null }, { move: !mapState.person, focus: false }),
    });
    mapView.show({ genre: mapState.genre, person: mapState.person });
  }
  root.innerHTML = `<div class="mode-shell wide map-shell">
    ${heading('The music map', `All ${graph.people.size.toLocaleString('en-US')} musicians, grouped by genre. Bigger circles have more connections.`, 'h1',
    `<label class="map-filter">Genre <select id="map-genre"><option value="">All genres</option>
      ${[...networks.genres.values()].map(({ id, label, artists }) => `<option value="${id}">${escapeHtml(label)} (${artists.length})</option>`).join('')}
    </select></label>`)}
    <div class="map-grid">
      <div id="map-slot"></div>
      <section class="card connections map-panel" id="map-panel" aria-labelledby="map-panel-title"></section>
    </div>
  </div>`;
  document.querySelector('#map-slot').replaceWith(mapView.element);
  updateMapPanel();
}

function render() {
  for (const link of navigation.querySelectorAll('a')) {
    if (link.hash === `#${mode}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  hero.hidden = mode !== 'play';
  if (!graph) return;
  if (mode === 'guess') renderGuess();
  else if (mode === 'versus') renderVersus();
  else if (mode === 'explore') renderExplore();
  else if (mode === 'map') renderMap();
  else renderRound();
}

function announce(message) {
  announcement.textContent = message;
}

function focusOn(selector, scroll = false) {
  const element = document.querySelector(selector);
  if (!element) return;
  element.focus({ preventScroll: true });
  if (scroll) element.scrollIntoView({ block: 'nearest' });
}

function openDialog(title, content) {
  delete dialog.dataset.returnFocus;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2>
    <form method="dialog"><button class="icon-button" type="submit" aria-label="Close" autofocus>${icon('close')}</button></form>
    </div><div class="dialog-body">${content}</div>`;
  if (dialog.open) dialog.querySelector('[autofocus]').focus();
  else dialog.showModal();
}

function showHelp() {
  openDialog('How to play', `<p>Pick any artist or band to start from, then tap a musician to move one step toward your target. Two musicians connect when they have a direct link or both have a link to the same band. If you start from a band, your first step goes to one of its musicians.</p>
  <ul class="feel-key">${['closer', 'same', 'farther'].map(feel => `<li>${feelIcon(feel)} ${feels[feel].label}</li>`).join('')}</ul>
  <p>Every move tells you whether you’re warmer or colder. You can take a move back for ${undoCost} points or spend 120 on a hint.</p>
  <p>Par is the shortest route. Your score starts at 1,000, with 90 points off for each step over par and 5 points off for every 5 seconds, up to a 300-point time penalty. The clock starts with your first move or hint.</p>
  <p>The Daily puzzle has the same start and target for everyone. It changes at midnight where you are, and only your first try counts. Solve it on consecutive days to build your streak. Finish any round and tap Challenge someone to send a link to the same puzzle with your score to beat.</p>
  <p>Tap the information icon beside a connection to see its evidence. In Play or Explore, that panel can also block a link for practice, which starts a new attempt at your current target.</p>
  <p>The Map shows every musician by genre and ranks who has the most connections, overall and inside each genre.</p>
  <p>In Over / Under, guess which side of the line the shortest path falls on. Open Versus to play a guessing game or a Path Duel with someone on the same device.</p>`);
}

function showStats() {
  const streak = dailyStreak(profile.daily);
  const dailyScores = Object.values(profile.daily).map(entry => entry.score);
  const bestDaily = dailyScores.length ? Math.max(...dailyScores) : null;
  openDialog('Your record', `<p>${streak} ${streak === 1 ? 'day' : 'days'} in your current Daily streak.</p>
  <ul class="stats-list">${[...difficulties.map(level => [level.name, profile.bests[level.degree]]), ['Daily', bestDaily]]
    .map(([label, score]) => `<li><span>${label}</span><strong>${score == null ? '—' : `${score} pts`}</strong></li>`).join('')}</ul>`);
}

function updateTargetResults() {
  const degree = roundLevel();
  const matching = graph.sortedPeople.filter(person => levelFor(parFor(person.id)) === degree && matchesName(person.searchKey, targetQuery));
  if (!targetQuery.trim()) {
    const featured = new Set(knownMusicians.filter(id => levelFor(parFor(id)) === degree).slice(0, 6));
    matching.sort((a, b) => Number(featured.has(b.id)) - Number(featured.has(a.id)));
  }
  document.querySelector('#target-results').innerHTML = matching.length
    ? `<ul class="people-list">${matching.slice(0, 18).map(person =>
      `<li><button type="button" class="button person-result" data-action="pick-target" data-id="${escapeHtml(person.id)}"
        aria-pressed="${person.id === round.target}">${avatar(person.id, 'small')}<span>${escapeHtml(person.name)}</span></button></li>`).join('')}</ul>
      ${matching.length > 18 ? `<p class="search-note">Showing 18 of ${matching.length} targets. Search to narrow the list.</p>` : ''}`
    : '<p class="empty-state">No targets match that search.</p>';
}

function chooseTarget() {
  targetQuery = '';
  openDialog('Choose a target', searchField('target-search', 'Search targets at this difficulty', targetQuery, 'Search targets…')
    + '<div id="target-results"></div>');
  updateTargetResults();
}

function updateStartResults() {
  const searching = Boolean(startQuery.trim());
  for (const button of dialog.querySelectorAll('[data-action="start-group"]')) {
    button.setAttribute('aria-pressed', String(!searching && button.dataset.id === startGroup));
  }
  const matching = searching ? findStarts(graph.starts, startQuery) : startGroups.find(group => group.id === startGroup).starts;
  dialog.querySelector('#start-results').innerHTML = matching.length
    ? `<ul class="people-list">${matching.slice(0, startLimit).map(({ id, name: label }) =>
      `<li><button type="button" class="button person-result" data-action="pick-start" data-id="${escapeHtml(id)}" aria-pressed="${id === start}">
        ${avatar(id, 'small')}<span>${escapeHtml(label)}${graph.bands.has(id) ? '<small>Band</small>' : ''}</span></button></li>`).join('')}</ul>
      ${matching.length > startLimit ? `<p class="search-note">Showing ${startLimit} of ${matching.length}.</p>${action('Show more', 'more-starts', null)}` : ''}`
    : '<p class="empty-state">No artists or bands match that search.</p>';
}

function chooseStart() {
  startQuery = '';
  startLimit = startPage;
  openDialog('Start from anyone', `<p>Pick any of ${graph.starts.length.toLocaleString('en-US')} artists and bands.</p>
    ${searchField('start-search', 'Search artists and bands', startQuery, 'Search artists and bands…')}
    <div class="collection-switch" role="group" aria-label="Artist and band collections">
      ${startGroups.map(({ id, label }) => `<button type="button" class="button" data-action="start-group" data-id="${id}">${escapeHtml(label)}</button>`).join('')}
    </div>
    <div id="start-results"></div>`);
  updateStartResults();
}

function startFrom(id) {
  if (dialog.open) dialog.close();
  if (id !== start) {
    changeStart(id);
    render();
    announce(`Starting from ${name(id)}.${mode === 'play' ? ` Target: ${name(round.target)}.` : ''}`);
  }
  focusOn('#mode-heading');
  if (mode === 'play') document.querySelector('#mode-heading').scrollIntoView({ block: 'start' });
}

function blockedButton() {
  const label = blockedLinks.size ? `Blocked links · ${blockedLinks.size}` : 'Blocked links';
  return action(label, 'blocked-links', 'block', 'text-button blocked-button');
}

function showBlocks() {
  const details = '<p>In Play or Explore, open a connection’s information panel to block it for practice. Changing the list starts a fresh attempt at the same target.</p>';
  const content = blockedLinks.size ? `<ul class="blocked-list">${[...blockedLinks].map(([id, [from, to]]) =>
    `<li><span>${escapeHtml(name(from))} ↔ ${escapeHtml(name(to))}</span>
    <button type="button" class="text-button" data-action="restore-link" data-id="${escapeHtml(id)}" aria-label="Restore the link between ${escapeHtml(name(from))} and ${escapeHtml(name(to))}">Restore</button></li>`).join('')}</ul>
    ${action('Restore all', 'restore-all', null)}` : '<p>No links are blocked.</p>';
  openDialog('Blocked links', details + content);
  dialog.dataset.returnFocus = '[data-action="blocked-links"]';
}

function showSources(from, to) {
  const reasons = linksFor(from, to);
  const content = reasons.map(reason => `<section class="reason-block">
    <h3>${escapeHtml(reasonLabel(reason))}</h3>
    ${photos[reason.band?.id] ? `<figure class="band-photo">${photoImage(reason.band.id, reason.band.name)}
      <figcaption>${photoCredit(reason.band.id, 'Photo')}</figcaption></figure>` : ''}
    <ul>${reason.edges.map(edge => {
      const person = graph.people.has(edge.from) ? edge.from : edge.to;
      const label = reason.kind === 'band' ? `${name(person)} · ${edgeLabels[edge.type]}` : edgeLabels[edge.type];
      const badge = edge.verified === 'weak' ? '<span class="badge weak">Weak source</span>' : '';
      const link = /^https?:\/\//i.test(edge.source_url)
        ? `<a class="source-link" href="${escapeHtml(edge.source_url)}" target="_blank" rel="noopener noreferrer">Open source ${icon('external')}<span class="sr-only"> in a new tab</span></a>`
        : '<p>No public link listed.</p>';
      return `<li><strong>${escapeHtml(label)}</strong> ${badge}
        <p>${escapeHtml(edge.years || 'Year not listed')}</p>
        ${edge.source_note ? `<p>${escapeHtml(edge.source_note)}</p>` : '<p>No source note listed.</p>'}
        ${link}
      </li>`;
    }).join('')}</ul>
  </section>`).join('');
  const blocked = blockedLinks.has(connectionKey(from, to));
  const rules = mode === 'play' || mode === 'explore' ? `<div class="source-rules">
    <button type="button" class="button" data-action="toggle-link" data-from="${escapeHtml(from)}" data-to="${escapeHtml(to)}">
      ${icon('block')}${blocked ? 'Restore for practice' : 'Block for practice'}
    </button><p>${graph.bands.has(from) ? 'Starts' : 'Applies in both directions and starts'} a fresh practice attempt at the same target.</p>
  </div>` : '';
  const pair = `<div class="pair-photos">${avatar(from, 'large')}${icon('link')}${avatar(to, 'large')}</div>`;
  openDialog(`${escapeHtml(name(from))} ↔ ${escapeHtml(name(to))}`, pair + rules + content);
}

function finishRound(current) {
  const steps = current.path.length - 1;
  const par = roundTree(current).distances.get(current.target);
  const seconds = Math.max(0, Math.floor((Date.now() - current.started) / 1000));
  const score = awardScore(steps, par, current.hints, seconds, undoCount(current.trail));
  current.result = { steps, par, seconds, score };
  if (mode === 'versus' || current.blockedCount || current.replay) return;

  const saved = readProfile();
  for (const [degree, best] of Object.entries(saved.bests)) {
    profile.bests[degree] = Math.max(best, profile.bests[degree] ?? 0);
  }
  for (const [date, record] of Object.entries(saved.daily)) {
    profile.daily[date] ??= record;
  }
  if (current.date) {
    // Another tab may have finished today's puzzle first. That try is the one that counts.
    if (profile.daily[current.date]) current.replay = true;
    else profile.daily[current.date] = { score, steps, par, hints: current.hints, seconds, path: current.path, trail: current.trail, beat: current.beat };
  } else {
    const level = levelFor(par);
    profile.bests[level] = Math.max(score, profile.bests[level] ?? 0);
  }
  storage.set(profileKey, JSON.stringify(profile));
  updateStatsButton();
}

function move(id) {
  const current = activeRound();
  if (!roundLinks(current).get(current.path.at(-1)).has(id) || current.result) return;
  current.started ??= Date.now();
  const stepsLeft = from => stepsBetween(roundLinks(current), from, current.target);
  current.trail.push(moveFeel(stepsLeft(current.path.at(-1)), stepsLeft(id)));
  current.path.push(id);
  current.hint = null;
  connectionsQuery = '';
  const won = id === current.target;
  if (won) finishRound(current);
  else saveAttempt(current);
  if (won && mode === 'versus') {
    completePathTurn(match);
    renderVersus();
    focusOn('#match-focus', true);
    return;
  }
  updateRoundView();
  announce(won ? `Target reached. ${current.result.score} points.` : `${feelMessage(current)} You’re at ${name(id)}.`);
  focusOn(won ? '#result-heading' : '#connections-title', true);
}

function showHint() {
  const current = activeRound();
  if (current.hint) return;
  const currentTree = breadthFirst(roundLinks(current), current.path.at(-1));
  const next = shortestPath(currentTree, current.target)?.[1];
  if (!next) return;
  current.started ??= Date.now();
  current.hints++;
  current.hint = next;
  connectionsQuery = '';
  saveAttempt(current);
  updateRoundView();
  announce(`Hint. Try ${name(next)} next.`);
  focusOn('#connections-title', true);
}

async function copyResult(button) {
  const current = activeRound();
  const base = location.origin + location.pathname.replace(/index\.html$/, '');
  const text = shareText(current, current.result, {
    link: challengeLink(base, current, current.result.score),
    startName: name(current.start),
    targetName: name(current.target),
  });
  // Phones get their own share sheet. Computers copy the text.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    if (!button.isConnected) return;
    const status = document.querySelector('#copy-status');
    status.textContent = 'Copied. Paste it in a message to challenge someone.';
    status.hidden = false;
    announce(status.textContent);
  } catch {
    if (!button.isConnected) return;
    openDialog('Share your result', `<p>Copy this result to share it.</p><textarea class="share-fallback" aria-label="Result text" readonly>${escapeHtml(text)}</textarea>`);
    const field = dialog.querySelector('textarea');
    field.focus();
    field.select();
  }
}

function refreshMatchFocus() {
  renderVersus();
  focusOn(match ? '#match-focus' : '#mode-heading', true);
}

function setupMatch() {
  const players = matchSetup.players.map((player, index) => player.trim() || `Player ${index + 1}`);
  if (players[0].toLowerCase() === players[1].toLowerCase()) {
    players[0] += ' (1)';
    players[1] += ' (2)';
  }
  let rounds;
  if (matchSetup.game === 'path') {
    const target = randomItem(levelTargets(matchSetup.degree));
    rounds = players.map(() => newRound(target));
  } else {
    const pool = quizPool();
    const available = [...pool];
    rounds = Array.from({ length: 5 }, () => {
      const [target] = available.splice(Math.floor(Math.random() * available.length), 1);
      return { ...newQuestion(target, pool), answers: [null, null] };
    });
  }
  match = newMatch(matchSetup.game, players, rounds);
  connectionsQuery = '';
  refreshMatchFocus();
}

const handlers = {
  help: showHelp,
  credits: showCredits,
  'choose-start': chooseStart,
  'pick-start': button => startFrom(button.dataset.id),
  'random-start': () => startFrom(randomItem(knownStarts.filter(id => id !== start))),
  'start-group': button => {
    startGroup = button.dataset.id;
    startQuery = '';
    startLimit = startPage;
    dialog.querySelector('#start-search').value = '';
    updateStartResults();
  },
  'more-starts': () => {
    const shown = startLimit;
    startLimit += startPage * 2;
    updateStartResults();
    dialog.querySelectorAll('[data-action="pick-start"]')[shown].focus();
  },
  'choose-target': chooseTarget,
  'pick-target': button => {
    dialog.close();
    if (button.dataset.id === round.target) return;
    resetPractice(button.dataset.id, true);
    updateRoundView();
    focusOn('[data-action="choose-target"]');
    announce(`New target: ${name(round.target)}.`);
  },
  source: button => showSources(button.dataset.from, button.dataset.to),
  'blocked-links': showBlocks,
  'toggle-link': button => {
    const { from, to } = button.dataset;
    const key = connectionKey(from, to);
    const restored = blockedLinks.delete(key);
    if (!restored) blockedLinks.set(key, [from, to]);
    if (mode === 'play') dialog.close();
    applyBlocks();
    announce(`Link between ${name(from)} and ${name(to)} ${restored ? 'restored' : 'blocked'} for practice.`);
    if (mode === 'play') focusOn('[data-action="blocked-links"]', true);
    else showSources(from, to);
  },
  'restore-link': button => {
    blockedLinks.delete(button.dataset.id);
    applyBlocks();
    showBlocks();
  },
  'restore-all': () => {
    blockedLinks.clear();
    applyBlocks();
    showBlocks();
  },
  move: button => move(button.dataset.id),
  hint: showHint,
  undo: () => {
    const current = activeRound();
    if (current.path.length <= 1) return;
    current.path.pop();
    current.trail.push('undo');
    current.hint = null;
    connectionsQuery = '';
    saveAttempt(current);
    updateRoundView();
    announce(`${feelMessage(current)} You’re at ${name(current.path.at(-1))}.`);
    focusOn(document.querySelector('[data-action="undo"]:disabled') ? '#connections-title' : '[data-action="undo"]');
  },
  level: button => {
    const degree = Number(button.dataset.id);
    if (roundLevel() === degree) return;
    newPractice(degree);
    renderRound();
    focusOn(`[data-action="level"][data-id="${degree}"]`);
    announce(`New target: ${name(round.target)}. Par ${parFor(round.target)}.`);
  },
  'new-round': () => {
    if (mode === 'daily') {
      ensureDaily();
      if (dailyRound.result) dailyRound = { ...newRound(dailyRound.target, { from: dailyRound.start, date: dailyRound.date }), replay: true };
      connectionsQuery = '';
    } else newPractice(roundLevel());
    renderRound();
    focusOn('#mode-heading', true);
    announce(`New round. Target: ${name(activeRound().target)}.`);
  },
  'daily-result': () => {
    refreshDaily();
    focusOn('#result-heading', true);
  },
  'guess-format': button => {
    if (guessGame === button.dataset.id) return;
    guessGame = button.dataset.id;
    newGuess();
    renderGuess();
    focusOn(`[data-action="guess-format"][data-id="${guessGame}"]`);
  },
  guess: button => {
    guess.answer = guessGame === 'degree' ? Number(button.dataset.id) : button.dataset.id;
    renderGuess();
    focusOn('#guess-feedback', true);
  },
  'new-guess': () => {
    newGuess();
    renderGuess();
    focusOn('#mode-heading', true);
  },
  'match-game': button => {
    matchSetup.game = button.dataset.id;
    renderMatchSetup();
    focusOn(`[data-action="match-game"][data-id="${matchSetup.game}"]`);
  },
  'match-level': button => {
    matchSetup.degree = Number(button.dataset.id);
    renderMatchSetup();
    focusOn(`[data-action="match-level"][data-id="${matchSetup.degree}"]`);
  },
  'match-ready': () => {
    startTurn(match);
    connectionsQuery = '';
    refreshMatchFocus();
  },
  'match-guess': button => {
    const question = match.rounds[match.index];
    const answer = match.game === 'degree' ? Number(button.dataset.id) : button.dataset.id;
    lockGuess(match, answer, parFor(question.target, question.start));
    refreshMatchFocus();
  },
  'match-next': () => {
    nextQuestion(match);
    refreshMatchFocus();
  },
  'confirm-end-match': () => {
    openDialog('End this match?', `<p>The current match will end.</p>${action('End match', 'end-match', null, 'button primary')}`);
  },
  'end-match': () => {
    if (dialog.open) dialog.close();
    match = null;
    connectionsQuery = '';
    refreshMatchFocus();
  },
  'browse-person': button => {
    explored = button.dataset.id;
    connectionsQuery = '';
    renderExplore();
    focusOn('#connections-title', true);
    announce(`Exploring ${name(explored)}.`);
  },
  'play-explored': () => {
    resetPractice(explored, true);
    showPlay();
  },
  'start-explored': () => {
    changeStart(explored);
    showPlay();
  },
  collection: button => {
    exploreCollection = button.dataset.id;
    exploreQuery = '';
    document.querySelector('#people-search').value = '';
    updateExploreResults();
  },
  'map-person': button => showOnMap({ person: button.dataset.id }),
  'map-genre': button => showOnMap({ genre: button.dataset.id }),
  'map-back': () => showOnMap({}),
  'map-scope': button => {
    mapState.scope = button.dataset.id;
    mapState.limit = mapPage;
    updateMapPanel();
    focusOn(`[data-action="map-scope"][data-id="${mapState.scope}"]`);
  },
  'map-more': () => {
    const shown = mapState.limit;
    mapState.limit += mapPage * 2;
    if (mapState.person) updateMapPanel();
    else updateMapRanking();
    document.querySelectorAll('.rank-list .rank-row')[shown].focus();
  },
  'map-explored': () => {
    openMode('map');
    showOnMap({ genre: null, person: explored });
  },
  'explore-mapped': () => {
    explored = mapState.person;
    openMode('explore');
  },
  'start-mapped': () => {
    changeStart(mapState.person);
    showPlay();
  },
  share: copyResult,
};

function openMode(next) {
  history.pushState(null, '', `#${next}`);
  changeMode();
}

function showPlay() {
  openMode('play');
  focusOn('#mode-heading');
  document.querySelector('#mode-heading').scrollIntoView({ block: 'start' });
}

function readMode() {
  const link = readLink(location.hash);
  return Object.hasOwn(modes, link.mode) ? link : null;
}

function changeMode() {
  const link = readMode() ?? (location.hash ? null : { mode: 'play' });
  if (!link) return;
  const challenged = Boolean(link.target || link.date);
  const next = graph ? openLink(link) : link.mode;
  if (next === mode && !challenged) return;
  mode = next;
  connectionsQuery = '';
  if (graph && mode === 'daily') ensureDaily();
  if (dialog.open) dialog.close();
  render();
  window.scrollTo(0, 0);
  if (mode === 'play' && !challenged) focusOn('#content');
  else focusOn('#mode-heading', challenged);
}

// Another tab can start or finish today's puzzle, so reload it from storage.
function refreshDaily() {
  if (!graph) return;
  dailyRound = null;
  ensureDaily();
  if (mode === 'daily') renderRound();
}

navigation.innerHTML = Object.entries(modes).map(([key, label]) =>
  `<a href="#${key}">${icon(key)}<span>${label}</span></a>`).join('');
themeButton.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  storage.set(themeKey, next);
  applyTheme(next);
});
themeQuery.addEventListener('change', event => {
  if (!storage.get(themeKey)) applyTheme(event.matches ? 'light' : 'dark');
});
statsButton.addEventListener('click', showStats);
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button && !button.disabled) handlers[button.dataset.action]?.(button);
});
root.addEventListener('input', event => {
  if (event.target.id === 'connection-search') {
    connectionsQuery = event.target.value;
    updateConnections();
  } else if (event.target.id === 'people-search') {
    exploreQuery = event.target.value;
    updateExploreResults();
  } else if (event.target.id === 'map-search') {
    mapState.query = event.target.value;
    mapState.limit = mapPage;
    updateMapRanking();
  } else if (event.target.name === 'player-0' || event.target.name === 'player-1') {
    matchSetup.players[Number(event.target.name.at(-1))] = event.target.value;
  }
});
root.addEventListener('change', event => {
  if (event.target.id === 'map-genre') showOnMap({ genre: event.target.value || null }, { focus: false });
});
root.addEventListener('submit', event => {
  if (event.target.id !== 'match-setup') return;
  event.preventDefault();
  setupMatch();
});
dialog.addEventListener('input', event => {
  if (event.target.id === 'target-search') {
    targetQuery = event.target.value;
    updateTargetResults();
  } else if (event.target.id === 'start-search') {
    startQuery = event.target.value;
    startLimit = startPage;
    updateStartResults();
  }
});
dialog.addEventListener('close', () => {
  if (!dialog.open && dialog.dataset.returnFocus && document.activeElement === document.body) {
    focusOn(dialog.dataset.returnFocus);
  }
});
window.addEventListener('hashchange', changeMode);
window.addEventListener('storage', event => {
  if (event.key === profileKey) {
    profile = readProfile();
    updateStatsButton();
  }
  if ((event.key === profileKey || event.key === attemptKey) && !dailyRound?.replay) refreshDaily();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  updateStatsButton();
  if (graph && mode === 'daily' && dailyRound.date !== localDate() && (dailyRound.started === null || dailyRound.result)) {
    ensureDaily();
    renderRound();
  }
});

applyTheme(storage.get(themeKey) ?? (themeQuery.matches ? 'light' : 'dark'));
updateStatsButton();
mode = readMode()?.mode ?? 'play';
render();

try {
  const [base, expansion, pictures, { genres }] = await Promise.all(['graph.json', 'encores.json', 'images.json', 'genres.json'].map(async file => {
    const response = await fetch(new URL(`../${file}`, import.meta.url));
    if (!response.ok) throw new Error(`Data request failed for ${file}: ${response.status}`);
    return response.json();
  }));
  graph = buildGraph({ nodes: [...base.nodes, ...expansion.nodes], edges: [...base.edges, ...expansion.edges] });
  networks = buildNetworks(graph, genres);
  photos = pictures.photos;
  photoSheets = pictures.sheets;
  treeFrom = cachedTrees(graph.adjacency);
  dailyPicks = expansion.daily_picks;
  collections = [{ id: 'featured', label: 'Featured', artists: expansion.featured.slice(0, 8) }, ...expansion.collections];
  const classicQuizIds = graph.sortedPeople.filter(person => guessNames.includes(person.name)).map(person => person.id);
  const popularMusicians = expansion.popular.filter(id => graph.people.has(id));
  knownMusicians = [...new Set([...classicQuizIds, ...popularMusicians, ...expansion.featured, ...collections.flatMap(group => group.artists)])];
  knownStarts = [...new Set([...expansion.popular, ...knownMusicians])];
  startGroups = [
    { id: 'popular', label: 'Popular', starts: expansion.popular.map(artist) },
    { id: 'bands', label: 'Bands', starts: graph.starts.filter(({ id }) => graph.bands.has(id)) },
    ...expansion.collections.map(({ id, label, artists }) => ({ id, label, starts: artists.map(artist) })),
    { id: 'all', label: 'A to Z', starts: graph.starts },
  ];
  loadBlocks();
  updatePracticeGraph();
  const savedStart = storage.get(startKey);
  useStart(graph.adjacency.has(savedStart) ? savedStart : expansion.popular[0]);
  // The first target is an easy one most people know.
  const easy = levelTargets(difficulties[0].degree);
  const familiar = easy.filter(id => knownMusicians.includes(id) && practiceTreeFrom(start).distances.has(id));
  round = { ...newRound(randomItem(familiar.length ? familiar : easy)), blockedCount: blockedLinks.size };
  ensureDaily();
  mode = openLink(readMode() ?? { mode });
  render();
  if ('serviceWorker' in navigator && document.querySelector('meta[name="app-build"]')) {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
  }
} catch (error) {
  console.error(error);
  root.innerHTML = '<p class="empty-state">The connections couldn’t load. Refresh to try again.</p>';
} finally {
  root.removeAttribute('aria-busy');
}
