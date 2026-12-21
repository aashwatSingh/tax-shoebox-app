// Serves the GitHub Pages build (out/) under its subfolder, the way GitHub does.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../out', import.meta.url).pathname;
const BASE = '/tax-shoebox';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  let file = join(ROOT, normalize(pathname.slice(BASE.length)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!pathname.startsWith(`${BASE}/`) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(4610);
