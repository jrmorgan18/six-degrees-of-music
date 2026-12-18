import { icon } from './icons.js';
import { arrangeGenres, genrePairs, placeGenres } from './networks.js';

const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mostZoom = 5;
// The overview leaves out the thinnest links between genres. Choosing a genre shows all of its links.
const quietLink = 8;

export function createMapView({ graph, networks, photos, sheets, initials, describe, onPerson, onGenre, onClear }) {
  const element = document.createElement('div');
  element.className = 'map-view';
  element.innerHTML = `<div class="map-stage"><canvas role="img"></canvas><div class="map-tip" hidden><strong></strong><span></span></div></div>
    <div class="map-foot"><p class="with-mouse">Choose a genre or a musician to see their links. Drag to move around, or hold Ctrl and scroll to zoom.</p>
      <p class="with-touch">Tap a genre or a musician to see their links. Pinch to zoom.</p>
      <div class="map-tools" role="group" aria-label="Map zoom">${[['in', 'plus', 'Zoom in'], ['out', 'minus', 'Zoom out'], ['all', 'fit', 'Show the whole map']].map(([zoom, glyph, label]) =>
        `<button type="button" class="icon-button" data-zoom="${zoom}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`).join('')}
    </div></div>`;
  const stage = element.querySelector('.map-stage');
  const canvas = element.querySelector('canvas');
  const tip = element.querySelector('.map-tip');
  const pen = canvas.getContext('2d');
  canvas.setAttribute('aria-label',
    `Map of ${graph.people.size.toLocaleString('en-US')} musicians in ${networks.genres.size} genres. The list on this page has the same musicians and counts.`);

  const regions = arrangeGenres(graph, networks);
  const pairs = genrePairs(networks);
  const images = new Map();
  let colors;
  let map;
  let placedFor;
  let byImportance;
  let innerLinks;
  let genreLabels = [];
  let size = { width: 0, height: 0 };
  let view = { x: 0, y: 0, scale: 1 };
  let shown = { genre: null, person: null };
  let hovered = null;
  let frame = 0;
  let motion = null;
  let waiting = null;

  const nameOf = id => graph.people.get(id).name;
  const toScreen = ({ x, y }) => ({ x: (x - view.x) * view.scale + size.width / 2, y: (y - view.y) * view.scale + size.height / 2 });
  const toMap = ({ x, y }) => ({ x: (x - size.width / 2) / view.scale + view.x, y: (y - size.height / 2) / view.scale + view.y });

  function loadPhotos() {
    for (const sheet of Object.keys(sheets)) {
      const image = new Image();
      image.onload = draw;
      image.src = `./images/${sheet}`;
      images.set(sheet, image);
    }
  }

  function readColors() {
    const styles = getComputedStyle(document.documentElement);
    colors = Object.fromEntries(['bg', 'panel', 'text', 'muted', 'subtle', 'border', 'accent', 'accent-wash']
      .map(name => [name, styles.getPropertyValue(`--${name}`).trim()]));
  }

  const wholeMap = () => ({
    x: map.width / 2,
    y: map.height / 2,
    scale: Math.min(size.width / map.width, size.height / map.height) * .97,
  });

  function limit({ x, y, scale }) {
    const whole = wholeMap();
    const zoom = Math.min(mostZoom, Math.max(whole.scale, scale));
    const slack = 1 - whole.scale / zoom;
    const keep = (value, length) => Math.min(length / 2 * (1 + slack), Math.max(length / 2 * (1 - slack), value));
    return { x: keep(x, map.width), y: keep(y, map.height), scale: zoom };
  }

  function look(next, animate = true) {
    const target = limit(next);
    motion = null;
    hideTip();
    if (animate && !stillMotion.matches && element.isConnected) {
      motion = { from: view, to: target, began: performance.now() };
    } else {
      view = target;
    }
    draw();
  }

  function frameBox(points, mostScale) {
    const left = Math.min(...points.map(point => point.x - point.r));
    const right = Math.max(...points.map(point => point.x + point.r));
    const top = Math.min(...points.map(point => point.y - point.r)) - 18;
    const bottom = Math.max(...points.map(point => point.y + point.r));
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      scale: Math.min(mostScale, size.width / (right - left), size.height / (bottom - top)) * .92,
    };
  }

  function frameShown() {
    if (shown.person) {
      const ids = [shown.person, ...graph.adjacency.get(shown.person).keys()];
      return frameBox(ids.map(id => map.spots.get(id)), 2.6);
    }
    return shown.genre ? frameBox([map.regions.get(shown.genre)], 3.4) : wholeMap();
  }

  function linksInSight() {
    return [shown.person, ...graph.adjacency.get(shown.person).keys()].every(id => {
      const { x, y } = toScreen(map.spots.get(id));
      return x > 0 && y > 0 && x < size.width && y < size.height;
    });
  }

  function place() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2.5);
    size = { width, height };
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    pen.ratio = ratio;
    const aspect = width / height;
    // A new shape, such as a turned phone, gets its own arrangement of the same circles.
    if (!map || Math.abs(Math.log(aspect / placedFor)) > .2) {
      map = placeGenres(regions, networks, { width, height, characterWidth: width < 500 ? 6.6 : 7.4 });
      placedFor = aspect;
      byImportance = [...map.spots.values()].sort((a, b) => b.r - a.r);
      innerLinks = new Map([...map.regions.keys()].map(id => [id, new Path2D()]));
      for (const spot of map.spots.values()) {
        for (const other of graph.adjacency.get(spot.id).keys()) {
          const end = map.spots.get(other);
          if (spot.id > other || end.genre !== spot.genre) continue;
          innerLinks.get(spot.genre).moveTo(spot.x, spot.y);
          innerLinks.get(spot.genre).lineTo(end.x, end.y);
        }
      }
    }
    look(waiting ? frameShown() : { ...view, scale: Math.max(view.scale, wholeMap().scale) }, false);
    waiting = null;
  }

  function draw() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint(now) {
    frame = 0;
    if (!map) return;
    if (motion) {
      const progress = Math.min(1, (now - motion.began) / 520);
      const eased = 1 - (1 - Math.max(0, progress)) ** 3;
      const { from, to } = motion;
      view = {
        x: from.x + (to.x - from.x) * eased,
        y: from.y + (to.y - from.y) * eased,
        scale: from.scale * (to.scale / from.scale) ** eased,
      };
      if (progress < 1) draw();
      else motion = null;
    }
    canvas.style.touchAction = view.scale > wholeMap().scale * 1.02 ? 'none' : 'pan-y';

    const { ratio } = pen;
    const { scale } = view;
    const focus = shown.person ?? hovered?.person ?? null;
    const friends = focus ? graph.adjacency.get(focus) : null;
    const inView = ({ x, y, r }) => {
      const point = toScreen({ x, y });
      const reach = r * scale;
      return point.x > -reach && point.y > -reach && point.x < size.width + reach && point.y < size.height + reach;
    };

    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(ratio * scale, 0, 0, ratio * scale,
      ratio * (size.width / 2 - view.x * scale), ratio * (size.height / 2 - view.y * scale));

    paintGenreLinks();
    for (const region of map.regions.values()) {
      const chosen = region.id === shown.genre;
      pen.beginPath();
      pen.arc(region.x, region.y, region.r, 0, Math.PI * 2);
      pen.fillStyle = colors.panel;
      pen.fill();
      pen.lineWidth = (chosen || hovered?.genre === region.id ? 2 : 1) / scale;
      pen.strokeStyle = chosen || hovered?.genre === region.id ? colors.accent : colors.border;
      pen.stroke();
      if (shown.person) continue;
      pen.globalAlpha = shown.genre && !chosen ? .12 : .3;
      pen.lineWidth = .9 / scale;
      pen.strokeStyle = colors.muted;
      pen.stroke(innerLinks.get(region.id));
      pen.globalAlpha = 1;
    }

    if (focus) {
      const from = map.spots.get(focus);
      pen.beginPath();
      for (const id of friends.keys()) {
        const to = map.spots.get(id);
        pen.moveTo(from.x, from.y);
        pen.lineTo(to.x, to.y);
      }
      pen.globalAlpha = .62;
      pen.lineWidth = 1.2 / scale;
      pen.strokeStyle = colors.accent;
      pen.stroke();
      pen.globalAlpha = 1;
    }

    for (const spot of byImportance) {
      if (!inView(spot)) continue;
      const lit = !shown.person || spot.id === shown.person || friends.has(spot.id);
      pen.globalAlpha = lit ? (shown.genre && shown.genre !== spot.genre && !friends?.has(spot.id) ? .4 : 1) : .16;
      paintSpot(spot, spot.id === focus || spot.id === hovered?.person);
    }
    pen.globalAlpha = 1;
    paintNames(focus, friends, inView);
  }

  function paintGenreLinks() {
    if (shown.person) return;
    for (const { from, to, count } of pairs) {
      const chosen = from === shown.genre || to === shown.genre;
      if (!chosen && (count < quietLink || shown.genre)) continue;
      const a = map.regions.get(from);
      const b = map.regions.get(to);
      const bend = .12;
      pen.beginPath();
      pen.moveTo(a.x, a.y);
      pen.quadraticCurveTo((a.x + b.x) / 2 + (b.y - a.y) * bend, (a.y + b.y) / 2 - (b.x - a.x) * bend, b.x, b.y);
      pen.lineWidth = (1 + Math.sqrt(count) * .65) / view.scale;
      pen.strokeStyle = chosen ? colors.accent : colors.border;
      pen.globalAlpha = chosen ? .55 : 1;
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }

  function paintSpot(spot, ringed) {
    const { x, y, r } = spot;
    const pixels = r * view.scale;
    const photo = photos[spot.id];
    const image = photo && images.get(photo.sheet);
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    if (pixels >= 3.6 && image?.complete && image.naturalWidth) {
      pen.save();
      pen.clip();
      const side = Math.min(photo.width, photo.height) - 2;
      pen.drawImage(image, photo.x + (photo.width - side) / 2, photo.y + (photo.height - side) / 2, side, side, x - r, y - r, r * 2, r * 2);
      pen.restore();
    } else {
      pen.fillStyle = pixels >= 10 ? colors['accent-wash'] : colors.subtle;
      const strength = pen.globalAlpha;
      if (pixels < 10) pen.globalAlpha = strength * .72;
      pen.fill();
      pen.globalAlpha = strength;
    }
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.lineWidth = (ringed ? 3 : 1) / view.scale;
    pen.strokeStyle = ringed ? colors.accent : colors.border;
    pen.stroke();
  }

  // Names go on in order of importance, and one that would cover another is left out until there is room for it.
  function paintNames(focus, friends, inView) {
    const { ratio } = pen;
    const taken = [];
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.lineJoin = 'round';
    pen.lineWidth = 4;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';

    function write(lines, { x, y }, { weight = 600, pixels, color, halo, always = false }) {
      pen.font = `${weight} ${pixels}px ${fontFamily}`;
      const half = Math.max(...lines.map(line => pen.measureText(line).width)) / 2 + 2;
      const step = pixels * 1.12;
      const middle = Math.min(Math.max(x, half + 2), size.width - half - 2);
      const box = { left: middle - half, right: middle + half, top: y - step * lines.length / 2, bottom: y + step * lines.length / 2 };
      if (!always && taken.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) return null;
      taken.push(box);
      lines.forEach((line, index) => {
        const height = box.top + step * (index + .5);
        pen.strokeStyle = halo;
        pen.strokeText(line, middle, height);
        pen.fillStyle = color;
        pen.fillText(line, middle, height);
      });
      return box;
    }

    genreLabels = [];
    const bySize = [...map.regions.values()].sort((a, b) => Number(b.id === shown.genre) - Number(a.id === shown.genre) || b.r - a.r);
    for (const region of bySize) {
      if (!inView({ ...region, r: region.r + 20 })) continue;
      const { x, y } = toScreen({ x: region.x, y: region.y - region.r });
      const box = write([region.label], { x, y: Math.max(12, y - 11) }, {
        weight: 700, pixels: size.width < 500 ? 11 : 12.5, color: region.id === shown.genre ? colors.accent : colors.text, halo: colors.bg,
      });
      if (box) genreLabels.push({ id: region.id, ...box });
    }

    const named = byImportance.filter(spot => inView(spot) && (!shown.person || friends.has(spot.id)) && spot.id !== focus);
    if (focus) named.unshift(map.spots.get(focus));
    const unnamed = [];
    for (const spot of named) {
      const chosen = spot.id === focus;
      const pixels = spot.r * view.scale;
      if (!chosen && pixels < (shown.person ? 6 : 10)) continue;
      const open = !photos[spot.id] && pixels >= 10;
      const label = nameOf(spot.id);
      const split = label.indexOf(' ');
      const { x, y } = toScreen(spot);
      const written = write(open && split > 0 ? [label.slice(0, split), label.slice(split + 1)] : [label], { x, y: open ? y : y + pixels + 4 }, {
        weight: chosen ? 700 : 600, pixels: chosen ? 12.5 : Math.min(12, Math.max(10, pixels * .42)),
        color: chosen ? colors.accent : colors.text, halo: open ? colors['accent-wash'] : colors.panel, always: chosen,
      });
      if (!written && open) unnamed.push(spot);
    }
    for (const spot of unnamed) {
      write([initials(nameOf(spot.id))], toScreen(spot), {
        weight: 700, pixels: Math.min(15, spot.r * view.scale * .72), color: colors.accent, halo: colors['accent-wash'],
      });
    }
  }

  // Small dots are hard to aim at, so from far out a press picks the genre around them.
  function at(point, touch) {
    const spot = toMap(point);
    let near = null;
    let least = (touch ? 14 : 8) / view.scale;
    for (const candidate of map.spots.values()) {
      const distance = Math.hypot(candidate.x - spot.x, candidate.y - spot.y) - candidate.r;
      if (distance < least && (candidate.r * view.scale >= (touch ? 8 : 6) || graph.adjacency.get(shown.person)?.has(candidate.id))) {
        least = distance;
        near = candidate;
      }
    }
    const label = genreLabels.find(({ left, right, top, bottom }) => point.x > left && point.x < right && point.y > top - 4 && point.y < bottom + 4);
    if (near && (least <= 0 || !label)) return { person: near.id };
    const region = label ?? [...map.regions.values()].find(({ x, y, r }) => Math.hypot(x - spot.x, y - spot.y) <= r);
    return region ? { genre: region.id } : null;
  }

  function hideTip() {
    tip.hidden = true;
    if (!hovered) return;
    hovered = null;
    draw();
  }

  function hover(point) {
    const found = at(point, false);
    canvas.style.cursor = found ? 'pointer' : 'grab';
    if (!found) {
      hideTip();
      return;
    }
    if (found.person !== hovered?.person || found.genre !== hovered?.genre) {
      hovered = found;
      const [value, label] = describe(found, shown);
      tip.querySelector('strong').textContent = value;
      tip.querySelector('span').textContent = label;
      tip.hidden = false;
      draw();
    }
    const left = Math.min(point.x + 14, size.width - tip.offsetWidth - 6);
    const below = point.y + 16 + tip.offsetHeight < size.height;
    tip.style.translate = `${Math.max(6, left)}px ${below ? point.y + 16 : point.y - tip.offsetHeight - 10}px`;
  }

  function zoomAt(point, factor) {
    const anchor = toMap(point);
    const next = limit({ ...view, scale: view.scale * factor });
    motion = null;
    view = limit({
      x: anchor.x - (point.x - size.width / 2) / next.scale,
      y: anchor.y - (point.y - size.height / 2) / next.scale,
      scale: next.scale,
    });
    draw();
  }

  const fingers = new Map();
  let press = null;
  const pointOf = event => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  canvas.addEventListener('pointerdown', event => {
    if (event.button) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, pointOf(event));
    press = fingers.size === 1 ? { point: pointOf(event), moved: false } : { moved: true };
    motion = null;
  });
  canvas.addEventListener('pointermove', event => {
    const point = pointOf(event);
    const last = fingers.get(event.pointerId);
    if (!last) {
      if (event.pointerType === 'mouse') hover(point);
      return;
    }
    if (!press.moved && Math.hypot(point.x - press.point.x, point.y - press.point.y) < 6) return;
    if (!press.moved) {
      press.moved = true;
      hideTip();
      canvas.style.cursor = 'grabbing';
    }
    const others = [...fingers].filter(([id]) => id !== event.pointerId).map(([, other]) => other);
    fingers.set(event.pointerId, point);
    if (others.length) {
      const [other] = others;
      zoomAt({ x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 },
        Math.hypot(point.x - other.x, point.y - other.y) / Math.max(1, Math.hypot(last.x - other.x, last.y - other.y)));
    }
    const share = 1 / (others.length + 1);
    view = limit({ ...view, x: view.x - (point.x - last.x) * share / view.scale, y: view.y - (point.y - last.y) * share / view.scale });
    draw();
  });
  function lift(event) {
    if (!fingers.delete(event.pointerId)) return;
    if (event.type === 'pointerup' && !press.moved && !fingers.size) {
      const found = at(press.point, event.pointerType !== 'mouse');
      hideTip();
      if (found?.person) onPerson(found.person);
      else if (found && (shown.person || found.genre !== shown.genre)) onGenre(found.genre);
      else if (!found) onClear();
    }
    canvas.style.cursor = 'grab';
  }
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', event => { if (!fingers.has(event.pointerId)) hideTip(); });
  // One finger scrolls the page until the map is zoomed in. Two fingers always belong to the map.
  canvas.addEventListener('touchmove', event => {
    if (event.touches.length > 1 || view.scale > wholeMap().scale * 1.02) event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    hideTip();
    const lines = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    zoomAt(pointOf(event), Math.exp(-Math.max(-60, Math.min(60, lines)) * .008));
  }, { passive: false });
  element.querySelector('.map-tools').addEventListener('click', event => {
    const zoom = event.target.closest('button')?.dataset.zoom;
    if (!zoom) return;
    const base = motion?.to ?? view;
    look(zoom === 'all' ? wholeMap() : { ...base, scale: base.scale * (zoom === 'in' ? 1.7 : 1 / 1.7) });
  });

  const fontFamily = "'Segoe UI', system-ui, sans-serif";
  readColors();
  loadPhotos();
  new ResizeObserver(place).observe(stage);

  return {
    element,
    // Choosing from the list moves the map there. A tap on the map moves it only if a link would be out of sight.
    show(next, move = true) {
      shown = next;
      hovered = null;
      tip.hidden = true;
      if (!move || (move === 'if-hidden' && linksInSight())) draw();
      else if (map && element.isConnected && stage.clientWidth === size.width) look(frameShown());
      else waiting = true;
    },
    recolor() {
      readColors();
      draw();
    },
  };
}
