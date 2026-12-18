const bandLinkTypes = new Set(['member_of', 'performed_with', 'recorded_with']);
const collator = new Intl.Collator('en', { sensitivity: 'base' });

export function searchKey(value) {
  return value.normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}

export function matchesName(key, query) {
  return searchKey(query).split(/\s+/).every(word => key.includes(word));
}

const sortName = name => name.replace(/^The /, '');

export function buildGraph(data) {
  const people = new Map();
  const bands = new Map();
  for (const node of data.nodes) {
    if (node.kind === 'person') {
      people.set(node.id, { ...node, searchKey: searchKey([node.name, ...(node.aliases ?? [])].join(' ')) });
    }
    if (node.kind === 'band') bands.set(node.id, { ...node, searchKey: searchKey(node.name) });
  }

  const adjacency = new Map([...people.keys()].map(id => [id, new Map()]));
  const rosters = new Map([...bands.keys()].map(id => [id, new Map()]));

  function connect(a, b, reason) {
    if (a === b) return;
    const reasons = adjacency.get(a).get(b) ?? [];
    reasons.push(reason);
    adjacency.get(a).set(b, reasons);
    adjacency.get(b).set(a, reasons);
  }

  for (const edge of data.edges) {
    const { from, to, type } = edge;
    const fromPerson = people.has(from);
    const toPerson = people.has(to);
    if (fromPerson && toPerson) {
      connect(from, to, { kind: 'direct', edges: [edge] });
    } else if (fromPerson !== toPerson && bandLinkTypes.has(type)) {
      const person = fromPerson ? from : to;
      const roster = rosters.get(fromPerson ? to : from);
      if (!roster) continue;
      const edges = roster.get(person) ?? [];
      edges.push(edge);
      roster.set(person, edges);
    }
  }

  for (const [bandId, roster] of rosters) {
    const entries = [...roster];
    for (let i = 0; i < entries.length; i++) {
      const [a, aEdges] = entries[i];
      for (const [b, bEdges] of entries.slice(i + 1)) {
        connect(a, b, { kind: 'band', band: bands.get(bandId), edges: [...aEdges, ...bEdges] });
      }
    }
  }

  // Prefer stronger evidence for a band where either musician has more than one edge.
  function reliesOnWeakEvidence(reason) {
    const publicOrConfirmed = reason.edges.filter(edge => edge.verified !== 'weak');
    if (reason.kind === 'direct') return publicOrConfirmed.length === 0;
    return new Set(publicOrConfirmed.map(edge => people.has(edge.from) ? edge.from : edge.to)).size < 2;
  }

  // Bandmates come first, then direct links, then a band that one of them only recorded or played with.
  function closeness(reason) {
    if (reason.kind === 'direct') return 1;
    const members = reason.edges.filter(edge => edge.type === 'member_of');
    return new Set(members.map(edge => people.has(edge.from) ? edge.from : edge.to)).size === 2 ? 0 : 2;
  }

  for (const [id, links] of adjacency) {
    for (const reasons of links.values()) {
      reasons.sort((a, b) =>
        Number(reliesOnWeakEvidence(a)) - Number(reliesOnWeakEvidence(b)) ||
        closeness(a) - closeness(b) ||
        collator.compare(a.band?.name ?? '', b.band?.name ?? ''));
    }
    adjacency.set(id, new Map([...links].sort(([a], [b]) => collator.compare(people.get(a).name, people.get(b).name))));
  }

  // A band links out to its musicians and nothing links back, so a route can start at a band but never pass through one.
  for (const [bandId, roster] of rosters) {
    adjacency.set(bandId, new Map([...roster]
      .map(([id, edges]) => [id, [{
        kind: 'roster',
        edges: [...edges].sort((a, b) => Number(b.type === 'member_of') - Number(a.type === 'member_of')),
      }]])
      .sort(([a], [b]) => collator.compare(people.get(a).name, people.get(b).name))));
  }

  return {
    people,
    bands,
    adjacency,
    sortedPeople: [...people.values()].sort((a, b) => collator.compare(a.name, b.name)),
    starts: [...people.values(), ...bands.values()].filter(({ id }) => adjacency.get(id).size)
      .sort((a, b) => collator.compare(sortName(a.name), sortName(b.name))),
  };
}

// Names that begin with the search come first, then other name matches, then people found through an alias or band.
export function findStarts(starts, query) {
  const key = searchKey(query);
  const rank = ({ name }) => {
    const nameKey = searchKey(name);
    if (nameKey.startsWith(key) || searchKey(sortName(name)).startsWith(key)) return 0;
    return matchesName(nameKey, query) ? 1 : 2;
  };
  return starts.filter(start => matchesName(start.searchKey, query))
    .map(start => [rank(start), start]).sort(([a], [b]) => a - b).map(([, start]) => start);
}

export function breadthFirst(adjacency, start) {
  const distances = new Map();
  const previous = new Map();
  if (!adjacency.has(start)) return { distances, previous };
  const queue = [start];
  distances.set(start, 0);

  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    for (const next of adjacency.get(current).keys()) {
      if (distances.has(next)) continue;
      distances.set(next, distances.get(current) + 1);
      previous.set(next, current);
      queue.push(next);
    }
  }
  return { distances, previous };
}

export function stepsBetween(adjacency, from, to) {
  return breadthFirst(adjacency, from).distances.get(to);
}

export function shortestPath(tree, target) {
  if (!tree.distances.has(target)) return null;
  const path = [];
  for (let id = target; id !== undefined; id = tree.previous.get(id)) path.push(id);
  return path.reverse();
}

export function connectionKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function withoutConnections(adjacency, blocked) {
  if (!blocked.size) return adjacency;
  return new Map([...adjacency].map(([from, connections]) => [
    from,
    new Map([...connections].filter(([to]) => !blocked.has(connectionKey(from, to)))),
  ]));
}
