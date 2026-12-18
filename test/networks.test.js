import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildGraph } from '../app/graph.js';
import { arrangeGenres, buildNetworks, genrePairs, linkedGenres, placeGenres, rankArtists } from '../app/networks.js';

const load = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const base = load('graph.json');
const expansion = load('encores.json');
const { genres } = load('genres.json');
const graph = buildGraph({ nodes: [...base.nodes, ...expansion.nodes], edges: [...base.edges, ...expansion.edges] });
const networks = buildNetworks(graph, genres);
const name = id => graph.people.get(id).name;

test('every musician has exactly one genre', () => {
  const listed = genres.flatMap(genre => genre.artists);
  assert.deepEqual([...listed].sort(), [...graph.people.keys()].sort());
  assert.equal(new Set(listed).size, listed.length);
  assert.equal(new Set(genres.map(genre => genre.label)).size, genres.length);
  assert.equal(networks.genreOf.get('p-billy-strings'), 'bluegrass');
  assert.equal(networks.genreOf.get('p-jerry-garcia'), 'jam');
});

test('links inside and between genres add up to every connection', () => {
  const ends = [...graph.people.keys()].reduce((sum, id) => sum + networks.total(id), 0);
  const inside = [...networks.inside.values()].reduce((sum, count) => sum + count, 0);
  const between = genrePairs(networks).reduce((sum, pair) => sum + pair.count, 0);
  assert.equal(inside + between * 2, ends);
  for (const { from, to, count } of genrePairs(networks)) {
    assert.equal(networks.between.get(to).get(from), count);
  }
  assert.deepEqual(linkedGenres(networks, 'jam')[0].id, 'rock');
});

test('rankings run from most to fewest connections, and ties share a rank', () => {
  const ranking = rankArtists(graph.people.keys(), networks.total, name);
  assert.equal(ranking.length, graph.people.size);
  assert.equal(ranking[0].count, Math.max(...[...graph.people.keys()].map(networks.total)));
  for (let index = 1; index < ranking.length; index++) {
    assert.ok(ranking[index].count <= ranking[index - 1].count);
    assert.equal(ranking[index].rank === ranking[index - 1].rank, ranking[index].count === ranking[index - 1].count);
  }
  const counts = { a: 3, b: 5, c: 3, d: 1 };
  assert.deepEqual(rankArtists(['d', 'c', 'b', 'a'], id => counts[id], id => id).map(({ id, rank }) => [id, rank]),
    [['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  assert.deepEqual(rankArtists(['a', 'c'], id => counts[id], id => id, id => (id === 'c' ? 1 : 0)).map(({ id }) => id), ['c', 'a']);
});

test('nobody overlaps on the map and everyone sits inside their genre, on wide and tall screens', () => {
  const regions = arrangeGenres(graph, networks);
  for (const [width, height] of [[740, 620], [345, 430]]) {
    const map = placeGenres(regions, networks, { width, height, characterWidth: 7 });
    const spots = [...map.spots.values()];
    assert.equal(spots.length, graph.people.size);
    for (const [index, spot] of spots.entries()) {
      const region = map.regions.get(networks.genreOf.get(spot.id));
      assert.ok(Math.hypot(spot.x - region.x, spot.y - region.y) + spot.r <= region.r, spot.id);
      assert.ok(spot.x > 0 && spot.y > 0 && spot.x < map.width && spot.y < map.height, spot.id);
      for (const other of spots.slice(index + 1)) {
        assert.ok(Math.hypot(spot.x - other.x, spot.y - other.y) > spot.r + other.r - .5, `${spot.id} covers ${other.id}`);
      }
    }
    const circles = [...map.regions.values()];
    for (const [index, circle] of circles.entries()) {
      for (const other of circles.slice(index + 1)) {
        assert.ok(Math.hypot(circle.x - other.x, circle.y - other.y) > circle.r + other.r, `${circle.id} covers ${other.id}`);
      }
    }
    assert.deepEqual(placeGenres(regions, networks, { width, height, characterWidth: 7 }).regions, map.regions);
  }
});
