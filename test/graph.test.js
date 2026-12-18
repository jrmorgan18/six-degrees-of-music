import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildGraph, breadthFirst, connectionKey, findStarts, matchesName, searchKey, shortestPath, stepsBetween, withoutConnections,
} from '../app/graph.js';

const read = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const data = read('graph.json');
const expansion = read('encores.json');
const nodes = [...data.nodes, ...expansion.nodes];
const graph = buildGraph({ nodes, edges: [...data.edges, ...expansion.edges] });

const person = id => ({ id, kind: 'person', name: id });
const band = id => ({ id, kind: 'band', name: id });
const edge = (from, to, type) => ({ from, to, type, verified: 'yes' });

test('shared-band edges produce undirected person steps for all three edge types', () => {
  const edges = [
    edge('b-band', 'p-a', 'member_of'),
    edge('p-b', 'b-band', 'performed_with'),
    edge('b-band', 'p-c', 'recorded_with'),
    edge('p-d', 'p-c', 'recorded_with'),
    edge('p-d', 'b-band', 'unrelated'),
  ];
  const { adjacency } = buildGraph({
    nodes: ['p-a', 'p-b', 'p-c', 'p-d'].map(person).concat(band('b-band')),
    edges,
  });
  assert.deepEqual([...adjacency.get('p-a').keys()], ['p-b', 'p-c']);
  assert.deepEqual([...adjacency.get('p-c').keys()], ['p-a', 'p-b', 'p-d']);
  assert.equal([...adjacency.values()].some(links => links.has('b-band')), false);
  assert.deepEqual(adjacency.get('p-b').get('p-a')[0].edges, edges.slice(0, 2));
  assert.strictEqual(adjacency.get('p-c').get('p-d')[0].edges[0], edges[3]);
  const visit = breadthFirst(adjacency, 'p-a');
  assert.deepEqual(shortestPath(visit, 'p-d'), ['p-a', 'p-c', 'p-d']);
  assert.deepEqual(shortestPath(visit, 'p-a'), ['p-a']);
});

test('a band-to-band edge never creates a step or joins separate rosters', () => {
  const { adjacency } = buildGraph({
    nodes: [person('p-left'), person('p-right'), band('b-left'), band('b-right')],
    edges: [
      edge('p-left', 'b-left', 'member_of'),
      edge('b-left', 'b-right', 'performed_with'),
      edge('b-right', 'p-right', 'recorded_with'),
    ],
  });
  assert.equal(adjacency.get('p-left').size, 0);
  assert.equal(shortestPath(breadthFirst(adjacency, 'p-left'), 'p-right'), null);
  assert.equal(shortestPath(breadthFirst(adjacency, 'b-left'), 'p-right'), null);
});

test('bandmates are explained by their band before a direct link or a band one of them only recorded with', () => {
  const { adjacency } = buildGraph({
    nodes: [person('p-a'), person('p-b'), band('b-aaa'), band('b-zzz')],
    edges: [
      edge('p-a', 'b-aaa', 'recorded_with'), edge('p-b', 'b-aaa', 'recorded_with'),
      edge('p-a', 'b-zzz', 'member_of'), edge('p-b', 'b-zzz', 'member_of'),
      edge('p-a', 'p-b', 'performed_with'),
    ],
  });
  assert.equal(graph.adjacency.get('p-b-la-fleck').get('p-victor-wooten')[0].band.id, 'b-bela-fleck-and-the-flecktones');
  assert.deepEqual(adjacency.get('p-a').get('p-b').map(reason => reason.band?.id ?? reason.kind), ['b-zzz', 'direct', 'b-aaa']);
});

test('a route can start at a band and never pass through one', () => {
  const { adjacency, starts } = buildGraph({
    nodes: [person('p-a'), person('p-b'), person('p-c'), band('b-one'), band('b-two'), band('b-empty')],
    edges: [
      edge('p-a', 'b-one', 'performed_with'),
      edge('p-a', 'b-one', 'member_of'),
      edge('p-b', 'b-two', 'member_of'),
      edge('p-c', 'b-two', 'recorded_with'),
      edge('p-a', 'p-b', 'recorded_with'),
      edge('b-one', 'b-two', 'performed_with'),
    ],
  });
  assert.deepEqual(shortestPath(breadthFirst(adjacency, 'b-one'), 'p-c'), ['b-one', 'p-a', 'p-b', 'p-c']);
  assert.equal(stepsBetween(adjacency, 'b-one', 'p-c'), 3);
  assert.equal(breadthFirst(adjacency, 'p-a').distances.has('b-two'), false);
  assert.equal(adjacency.get('b-one').get('p-a')[0].edges[0].type, 'member_of');
  assert.deepEqual(starts.map(({ id }) => id), ['b-one', 'b-two', 'p-a', 'p-b', 'p-c']);
  const blocked = withoutConnections(adjacency, new Set([connectionKey('b-one', 'p-a')]));
  assert.equal(stepsBetween(blocked, 'b-one', 'p-c'), undefined);
});

test('every artist and band can start a game at every difficulty', () => {
  assert.equal(graph.starts.length, graph.people.size + graph.bands.size);
  for (const { id } of graph.starts) {
    const distances = [...breadthFirst(graph.adjacency, id).distances].filter(([other]) => other !== id);
    assert.equal(distances.length, graph.people.has(id) ? graph.people.size - 1 : graph.people.size, id);
    for (const steps of [2, 3, 4, 5]) assert.ok(distances.some(([, distance]) => distance === steps), `${id} has nobody ${steps} steps away`);
  }
});

test('start searches list a band before the people found through it', () => {
  const first = query => findStarts(graph.starts, query)[0].name;
  assert.equal(first('oasis'), 'Oasis');
  assert.equal(first('beatles'), 'The Beatles');
  assert.equal(first('bts'), 'BTS');
  assert.equal(first('prince'), 'Prince');
  assert.equal(first('beyonce'), 'Beyoncé');
  assert.ok(findStarts(graph.starts, 'oasis').some(({ name }) => name === 'Noel Gallagher'));
  assert.deepEqual(findStarts(graph.starts, 'nobody by this name'), []);
});

test('search matches accented, partial, and case-insensitive names', () => {
  assert.ok(matchesName(searchKey('Béla Fleck'), 'Bela Fleck'));
  assert.ok(matchesName(searchKey('Béla Fleck'), 'FLE BE'));
  assert.ok(matchesName(searchKey('B.B. King'), 'bb ki'));
  assert.equal(matchesName(searchKey('Béla Fleck'), 'Count Basie'), false);
});

test('added artists carry sources, and every list names real artists and bands', () => {
  const ids = new Set(nodes.map(node => node.id));
  assert.equal(ids.size, nodes.length);
  for (const edge of expansion.edges) {
    assert.ok(ids.has(edge.from) && ids.has(edge.to));
    assert.equal(new URL(edge.source_url).protocol, 'https:');
    assert.ok(edge.source_note && edge.years);
  }
  for (const id of [...expansion.featured, ...expansion.collections.flatMap(group => group.artists)]) assert.ok(graph.people.has(id), id);
  assert.equal(new Set(expansion.popular).size, expansion.popular.length);
  for (const id of expansion.popular) assert.ok(graph.adjacency.has(id), id);
  for (const [date, { start, target }] of Object.entries(expansion.daily_picks)) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    const steps = stepsBetween(graph.adjacency, start, target);
    assert.ok(steps >= 2 && steps <= 5, `${date}: ${target} must be two to five steps from ${start}`);
  }
  assert.ok(matchesName(graph.people.get('p-liam-gallagher').searchKey, 'Oasis'));
  assert.ok(matchesName(graph.people.get('p-lead-belly').searchKey, 'Huddie Ledbetter'));
  assert.equal(graph.adjacency.get('p-noel-gallagher').get('p-liam-gallagher')[0].band.id, 'b-oasis');
  assert.equal(graph.adjacency.get('p-lady-gaga').get('p-jisoo')[0].band.id, 'b-blackpink');
});

test('no connection is listed twice', () => {
  const supplied = new Set(data.edges.map(edge => connectionKey(edge.from, edge.to)));
  const added = expansion.edges.map(edge => connectionKey(edge.from, edge.to));
  assert.equal(new Set(added).size, added.length);
  assert.deepEqual(added.filter(key => supplied.has(key)), []);
});

test('a blocked practice connection is removed in both directions, including all evidence', () => {
  const { adjacency } = buildGraph({
    nodes: ['p-a', 'p-b', 'p-c'].map(person).concat(band('b-band')),
    edges: [
      edge('p-a', 'p-b', 'performed_with'),
      edge('p-a', 'b-band', 'recorded_with'),
      edge('p-b', 'b-band', 'member_of'),
      edge('p-a', 'p-c', 'recorded_with'),
      edge('p-c', 'p-b', 'recorded_with'),
    ],
  });
  const blocked = new Set([connectionKey('p-b', 'p-a')]);
  assert.equal(connectionKey('p-a', 'p-b'), connectionKey('p-b', 'p-a'));
  let practice = withoutConnections(adjacency, blocked);
  assert.equal(practice.get('p-a').has('p-b'), false);
  assert.equal(practice.get('p-b').has('p-a'), false);
  assert.deepEqual(shortestPath(breadthFirst(practice, 'p-a'), 'p-b'), ['p-a', 'p-c', 'p-b']);
  blocked.add(connectionKey('p-c', 'p-b'));
  practice = withoutConnections(adjacency, blocked);
  assert.equal(shortestPath(breadthFirst(practice, 'p-a'), 'p-b'), null);
  assert.equal(adjacency.get('p-a').get('p-b').length, 2);
  assert.deepEqual(shortestPath(breadthFirst(withoutConnections(adjacency, new Set()), 'p-a'), 'p-b'), ['p-a', 'p-b']);
});
