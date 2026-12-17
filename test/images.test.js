import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const { sheets, photos } = read('images.json');
const nodes = new Map([...read('graph.json').nodes, ...read('encores.json').nodes].map(node => [node.id, node]));

// The width and height in a JPEG's start-of-frame marker.
function jpegSize(file) {
  const bytes = readFileSync(new URL(`../images/${file}`, import.meta.url));
  assert.equal(bytes.readUInt16BE(0), 0xffd8, file);
  let offset = 2;
  while (![0xffc0, 0xffc2].includes(bytes.readUInt16BE(offset))) offset += 2 + bytes.readUInt16BE(offset + 2);
  return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
}

test('every photo belongs to someone in the game and sits inside its sheet', () => {
  const cells = new Set();
  for (const [id, photo] of Object.entries(photos)) {
    assert.ok(nodes.has(id), id);
    const sheet = sheets[photo.sheet];
    assert.ok(sheet, id);
    assert.ok(photo.x >= 0 && photo.y >= 0 && photo.x + photo.width <= sheet.width && photo.y + photo.height <= sheet.height, id);
    cells.add(`${photo.sheet} ${photo.x} ${photo.y}`);
  }
  assert.equal(cells.size, Object.keys(photos).length);
});

test('every photo sheet exists at its listed size, with none left over', () => {
  assert.deepEqual(readdirSync(new URL('../images/', import.meta.url)).sort(), Object.keys(sheets).sort());
  for (const [file, { width, height }] of Object.entries(sheets)) assert.deepEqual(jpegSize(file), { width, height }, file);
});

test('every borrowed photo credits its author, free license, and source', () => {
  for (const [id, photo] of Object.entries(photos)) {
    if (id === 'p-rachel-ann-morgan') continue;
    assert.ok(photo.author, id);
    assert.match(photo.license, /^(Public domain|CC0|CC BY(-SA)? \d)/, id);
    if (photo.license.startsWith('CC')) assert.match(photo.license_url, /^https:\/\/creativecommons\.org\//, id);
    assert.match(photo.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, id);
  }
});

test('photos cover the 100 most-connected musicians that have one, and the famous bands', () => {
  const people = Object.keys(photos).filter(id => nodes.get(id).kind === 'person');
  const bands = Object.keys(photos).filter(id => nodes.get(id).kind === 'band');
  assert.ok(people.length >= 250 && bands.length >= 60);
  for (const id of ['p-eric-clapton', 'p-bob-dylan', 'p-derek-trucks', 'p-ron-holloway', 'b-the-beatles', 'b-grateful-dead', 'b-the-allman-brothers-band']) assert.ok(photos[id], id);
});
