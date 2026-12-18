const paths = {
  play: '<path d="m9 5 12 7-12 7z"/><path d="M3 6v12"/>',
  daily: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-11 5h4m-2-2v4"/>',
  guess: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a2.9 2.9 0 0 1 5.7.7c0 1.6-2.8 2-2.8 3.8m0 3.3h.01"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2 5.2-5.2 2 2-5.2z"/>',
  versus: '<circle cx="8" cy="8" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m6 9v-2a4 4 0 0 0-4-4"/>',
  split: '<path d="m4 9 4-4 4 4M8 5v14m4-4 4 4 4-4m-4 4V5"/>',
  block: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
  fire: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-7 .2 2-1 3-2 3 0-4-1-6-4-9 1 5-3 7-4 11a7 7 0 0 0 7 9Z"/><path d="M12 22c-2 0-3.5-1.7-3-3.5.4-1.4 2-2.4 3-4.5 1 2 3 3 3 5a3 3 0 0 1-3 3Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M21 13.2a9 9 0 1 1-10.2-10.2 7 7 0 0 0 10.2 10.2Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  shuffle: '<path d="M3 7h3c4 0 6 10 10 10h5m-4-4 4 4-4 4M3 17h3c1.3 0 2.5-1.1 3.5-2.5M13 9.5c1-1.4 2-2.5 3-2.5h5m-4-4 4 4-4 4"/>',
  bulb: '<path d="M9 18h6m-5 4h4M8.5 15a6 6 0 1 1 7 0L15 16.5H9z"/>',
  undo: '<path d="M9 14 4 9l5-5M4 9h10a5 5 0 1 1 0 10h-2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  map: '<circle cx="6" cy="7" r="3"/><circle cx="18.5" cy="8" r="2.5"/><circle cx="12" cy="18.5" r="2.5"/><path d="m9 7.3 7 .5M7.5 9.6l3.2 6.7m6.2-6.2-3.5 6.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m6 0v6H5V7h6"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M6 11H4v9h16v-9h-2"/>',
};

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
