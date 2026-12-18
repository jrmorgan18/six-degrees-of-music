import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const project = fileURLToPath(new URL('../', import.meta.url));
export const files = [
  'index.html',
  'app/game.js',
  'app/graph.js',
  'app/icons.js',
  'app/main.js',
  'app/map-view.js',
  'app/networks.js',
  'app/styles.css',
  'app/versus.js',
  'graph.json',
  'encores.json',
  'genres.json',
  'images.json',
  'manifest.webmanifest',
  'icons/vinyl-192.png',
  'icons/vinyl-512.png',
  ...readdirSync(new URL('../images/', import.meta.url)).filter(file => file.endsWith('.jpg')).sort().map(file => `images/${file}`),
];
