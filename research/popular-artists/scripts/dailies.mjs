// Prints the Daily puzzles each game would serve for the given dates with its current data.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [which, root, ...dates] = process.argv.slice(2);
const load = f => JSON.parse(readFileSync(`${root}/${f}`, 'utf8'));
const { buildGraph, breadthFirst } = await import(pathToFileURL(`${root}/app/graph.js`));
const game = await import(pathToFileURL(`${root}/app/game.js`));
const main = readFileSync(`${root}/app/main.js`, 'utf8');
const guessNames = eval(main.match(/const guessNames = (\[[\s\S]*?\]);/)[1]);
const base = load('graph.json'), expansion = load('encores.json');
const graph = buildGraph({ meta: base.meta, nodes: [...base.nodes, ...expansion.nodes], edges: [...base.edges, ...expansion.edges] });
const out = {};
if (which === 'rachel') {
  const tree = breadthFirst(graph.adjacency, graph.center);
  const pools = new Map(game.difficulties.map(({ degree }) => [degree, [...tree.distances].filter(([, d]) => d === degree).map(([id]) => id)]));
  const basePeople = new Set(base.nodes.filter(n => n.kind === 'person').map(n => n.id));
  const baseDaily = [...pools.values()].flat().filter(id => basePeople.has(id));
  for (const date of dates) {
    const candidates = date < expansion.daily_from ? baseDaily : [...pools.values()].flat().filter(id => {
      const from = graph.people.get(id).daily_from; return !from || date >= from; });
    out[date] = game.dailyTarget(date, candidates, expansion.daily_picks);
  }
} else {
  const sorted = graph.sortedPeople;
  const classic = sorted.filter(p => guessNames.includes(p.name)).map(p => p.id);
  const collections = [{ artists: expansion.featured.slice(0, 8) }, ...expansion.collections];
  const known = [...new Set([...classic, ...expansion.popular.filter(id => graph.people.has(id)), ...expansion.featured, ...collections.flatMap(g => g.artists)])];
  const starts = [...new Set([...expansion.popular, ...known])];
  const trees = new Map(); const treeFrom = id => trees.get(id) ?? trees.set(id, breadthFirst(graph.adjacency, id)).get(id);
  for (const date of dates) out[date] = game.dailyPuzzle(date, starts, from => [...treeFrom(from).distances].filter(([, s]) => s >= 2 && s <= 5).map(([id]) => id), expansion.daily_picks);
}
console.log(JSON.stringify(out));
