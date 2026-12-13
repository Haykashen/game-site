import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
createServer(async (req, res) => {
  try {
    const route = new URL(req.url, 'http://localhost').pathname;
    const name = route === '/' ? 'index.html' : decodeURIComponent(route.slice(1));
    const file = path.resolve(root, name);
    if (!file.startsWith(root) || !types[path.extname(file)]) {
      res.writeHead(404).end('Not found');
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(4177, '127.0.0.1', () => console.log('DiscVault concepts: http://127.0.0.1:4177'));
