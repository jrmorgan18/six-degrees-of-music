import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { files, project } from './files.mjs';

const output = join(project, 'docs');
const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const sources = await Promise.all(files.map(file => readFile(join(project, file))));
const hash = createHash('sha256').update(worker);
for (let index = 0; index < files.length; index++) {
  hash.update(files[index]).update(sources[index]);
}
const version = hash.digest('hex').slice(0, 16);

await Promise.all(files.map(async (file, index) => {
  const destination = join(output, file);
  await mkdir(dirname(destination), { recursive: true });
  const content = file === 'index.html'
    ? sources[index].toString().replace('</head>', `  <meta name="app-build" content="${version}">\n  </head>`)
    : sources[index];
  await writeFile(destination, content);
}));
await writeFile(join(output, 'sw.js'), worker
  .replace('__BUILD_ID__', version)
  .replace("'__BUILD_ASSETS__'", JSON.stringify(files)));
// GitHub Pages serves the files as they are when this marker is present.
await writeFile(join(output, '.nojekyll'), '');
console.log('Built the static site in docs/.');
