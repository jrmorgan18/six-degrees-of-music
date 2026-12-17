import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { files, project } from './files.mjs';

const args = process.argv.slice(2);
const preview = args.includes('--preview');
const host = args.includes('--host') ? '0.0.0.0' : '127.0.0.1';
const portIndex = args.indexOf('--port');
const port = portIndex < 0 ? (preview ? 4173 : 5173) : Number(args[portIndex + 1]);
const directory = preview ? join(project, 'docs') : project;
const allowed = new Set(preview ? [...files, 'sw.js'] : files);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};

if (preview) {
  try {
    await readFile(join(directory, 'index.html'));
  } catch {
    console.error('Build the site with npm run build before previewing it.');
    process.exit(1);
  }
}

createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!allowed.has(file)) {
      response.writeHead(404).end('Not found');
      return;
    }
    const content = await readFile(join(directory, file));
    response.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-cache' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : 500).end('Could not serve the requested file');
  }
}).listen(port, host, () => {
  console.log(`${preview ? 'Preview' : 'Game'}: http://localhost:${port}`);
});
