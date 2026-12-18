// Groups musicians into genres, counts the links inside and between them, and works out where everyone sits on the map.

export function buildNetworks(graph, genres) {
  const genreOf = new Map(genres.flatMap(genre => genre.artists.map(id => [id, genre.id])));
  const inside = new Map();
  const between = new Map(genres.map(genre => [genre.id, new Map()]));
  for (const id of graph.people.keys()) {
    const genre = genreOf.get(id);
    let count = 0;
    for (const other of graph.adjacency.get(id).keys()) {
      const otherGenre = genreOf.get(other);
      if (otherGenre === genre) count++;
      else between.get(genre).set(otherGenre, (between.get(genre).get(otherGenre) ?? 0) + 1);
    }
    inside.set(id, count);
  }
  return { genres: new Map(genres.map(genre => [genre.id, genre])), genreOf, inside, between, total: id => graph.adjacency.get(id).size };
}

// Musicians with the same number of connections share a rank, and the next rank skips ahead.
export function rankArtists(ids, countFor, nameFor, tieBreak = () => 0) {
  const ranked = [...ids].map(id => ({ id, count: countFor(id) }))
    .sort((a, b) => b.count - a.count || tieBreak(b.id) - tieBreak(a.id) || nameFor(a.id).localeCompare(nameFor(b.id), 'en'));
  ranked.forEach((entry, index) => {
    const above = ranked[index - 1];
    entry.rank = above?.count === entry.count ? above.rank : index + 1;
  });
  return ranked;
}

export function linkedGenres(networks, genreId) {
  return [...networks.between.get(genreId)].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

export function genrePairs(networks) {
  const pairs = [];
  for (const [from, links] of networks.between) {
    for (const [to, count] of links) if (from < to) pairs.push({ from, to, count });
  }
  return pairs.sort((a, b) => b.count - a.count);
}

const spotRadius = connections => 3.5 + Math.sqrt(connections) * 1.15;

const spotGap = 2.5;
const regionPadding = 9;
const regionGap = 30;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

function separate(spots, gap) {
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const a = spots[i];
      const b = spots[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const least = a.r + b.r + gap;
      const squared = dx * dx + dy * dy;
      if (squared >= least * least) continue;
      const distance = Math.sqrt(squared) || .01;
      const push = (least - distance) / distance / 2;
      a.x -= dx * push;
      a.y -= dy * push;
      b.x += dx * push;
      b.y += dy * push;
    }
  }
}

// Linked musicians pull together and nobody overlaps, so bandmates end up side by side.
function arrangeGenre(genre, graph, networks) {
  const ids = [...genre.artists].sort((a, b) => networks.total(b) - networks.total(a) || (a < b ? -1 : 1));
  const spots = ids.map((id, index) => ({
    id,
    r: spotRadius(networks.total(id)),
    x: Math.cos(index * goldenAngle) * Math.sqrt(index) * 10,
    y: Math.sin(index * goldenAngle) * Math.sqrt(index) * 10,
  }));
  const indexes = new Map(ids.map((id, index) => [id, index]));
  const links = [];
  for (const [index, id] of ids.entries()) {
    for (const other of graph.adjacency.get(id).keys()) {
      const otherIndex = indexes.get(other);
      if (otherIndex > index) {
        links.push([spots[index], spots[otherIndex], 1 / Math.min(networks.inside.get(id), networks.inside.get(other))]);
      }
    }
  }
  const rounds = 130;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const [a, b, strength] of links) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || .01;
      const pull = Math.max(0, distance - a.r - b.r - spotGap) / distance * strength * heat * .25;
      a.x += dx * pull;
      a.y += dy * pull;
      b.x -= dx * pull;
      b.y -= dy * pull;
    }
    for (const spot of spots) {
      spot.x *= 1 - .05 * heat;
      spot.y *= 1 - .05 * heat;
    }
    separate(spots, spotGap);
  }
  for (let round = 0; round < 60; round++) separate(spots, spotGap);

  const middle = axis => (Math.min(...spots.map(spot => spot[axis] - spot.r)) + Math.max(...spots.map(spot => spot[axis] + spot.r))) / 2;
  const [x, y] = [middle('x'), middle('y')];
  for (const spot of spots) {
    spot.x -= x;
    spot.y -= y;
  }
  return { id: genre.id, label: genre.label, spots, r: Math.max(...spots.map(spot => Math.hypot(spot.x, spot.y) + spot.r)) + regionPadding };
}

export function arrangeGenres(graph, networks) {
  return [...networks.genres.values()].map(genre => arrangeGenre(genre, graph, networks));
}

// The same numbers every time, so the map looks the same on every visit.
function repeatable(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// Tries many arrangements of the genre circles and keeps the one that best fills the space with linked genres close together.
export function placeGenres(regions, networks, { width, height, characterWidth }) {
  const aspect = width / height;
  const area = regions.reduce((sum, region) => sum + (region.r + regionGap / 2) ** 2, 0) * Math.PI;
  const scale = Math.sqrt(width * height / area) * .8;
  const pairs = genrePairs(networks);
  const strongest = pairs[0].count;
  const random = repeatable(19);
  let best;
  for (let attempt = 0; attempt < 50; attempt++) {
    const reach = Math.sqrt(area) * .5;
    // Small circles need room for a name that is wider than they are.
    const circles = new Map(regions.map(region => [region.id, {
      x: (random() - .5) * reach * 2 * aspect,
      y: (random() - .5) * reach * 2,
      r: Math.max(region.r, region.label.length * characterWidth / scale / 2),
    }]));
    const list = [...circles.values()];
    for (let round = 0; round < 130; round++) {
      const heat = 1 - round / 130;
      for (const { from, to, count } of pairs) {
        const a = circles.get(from);
        const b = circles.get(to);
        const pull = Math.sqrt(count / strongest) * heat * .05;
        const dx = (b.x - a.x) * pull;
        const dy = (b.y - a.y) * pull;
        a.x += dx;
        a.y += dy;
        b.x -= dx;
        b.y -= dy;
      }
      for (const circle of list) {
        circle.x *= 1 - .03 * heat / Math.max(1, aspect);
        circle.y *= 1 - .03 * heat * Math.max(1, aspect);
      }
      separate(list, regionGap);
    }
    for (let round = 0; round < 80; round++) separate(list, regionGap);
    const bounds = {
      left: Math.min(...list.map(circle => circle.x - circle.r)),
      right: Math.max(...list.map(circle => circle.x + circle.r)),
      top: Math.min(...list.map(circle => circle.y - circle.r)) - regionGap,
      bottom: Math.max(...list.map(circle => circle.y + circle.r)),
    };
    const size = Math.max((bounds.right - bounds.left) / aspect, bounds.bottom - bounds.top);
    const length = pairs.reduce((sum, { from, to, count }) =>
      sum + count * Math.hypot(circles.get(from).x - circles.get(to).x, circles.get(from).y - circles.get(to).y), 0)
      / pairs.reduce((sum, { count }) => sum + count, 0);
    const score = size + length * .9;
    if (!best || score < best.score) best = { score, circles, bounds };
  }

  const { circles, bounds } = best;
  const placed = regions.map(region => {
    const { x, y } = circles.get(region.id);
    return { id: region.id, label: region.label, r: region.r, x: x - bounds.left, y: y - bounds.top, spots: region.spots };
  });
  const spots = new Map(placed.flatMap(region => region.spots.map(spot =>
    [spot.id, { id: spot.id, genre: region.id, r: spot.r, x: region.x + spot.x, y: region.y + spot.y }])));
  return {
    width: bounds.right - bounds.left,
    height: bounds.bottom - bounds.top,
    regions: new Map(placed.map(({ spots: _, ...region }) => [region.id, region])),
    spots,
  };
}
