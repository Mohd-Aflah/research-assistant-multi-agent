// Hands out the files in public/ and nothing else. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import fs from 'node:fs/promises';
import { extname } from 'node:path';
const PUBLIC = new URL('../public/', import.meta.url),
  TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml',
  };
/** The file at a web address, or null. An address that leads out of the folder finds nothing. */
export async function find(path) {
  const url = new URL('.' + path + (path.endsWith('/') ? 'index.html' : ''), PUBLIC),
    type = TYPES[extname(url.pathname)];
  if (!type || !url.href.startsWith(PUBLIC.href) || /%2f|%5c|%00/i.test(url.pathname)) return null;
  try {
    return { type, body: await fs.readFile(url) };
  } catch {
    return null;
  }
}
