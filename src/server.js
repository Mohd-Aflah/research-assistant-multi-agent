// Local web server. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import http from 'node:http';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { research, explain, UserError } from './research.js';
const PUBLIC = new URL('../public/', import.meta.url),
  FILES = {
    '/': ['index.html', 'text/html'],
    '/app.js': ['app.js', 'text/javascript'],
    '/style.css': ['style.css', 'text/css'],
  };
export const createServer = (client) =>
  http.createServer(async (req, res) => {
    const json = (code, data) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(data)),
      path = req.url.split('?')[0];
    res.setHeader('x-content-type-options', 'nosniff');
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? ''))
        return json(403, { error: 'Open this app through localhost.' });
      if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
        return json(403, { error: 'Request blocked: it came from another site.' });
      if (req.method === 'GET' && FILES[path]) {
        const [f, t] = FILES[path];
        return res.writeHead(200, { 'content-type': t + '; charset=utf-8' }).end(await fs.readFile(new URL(f, PUBLIC)));
      }
      if (req.method === 'POST' && path === '/api/research') {
        let b = '';
        for await (const c of req) {
          b += c;
          if (b.length > 1e4) throw new UserError('That topic is too long.');
        }
        const topic = String(JSON.parse(b).topic ?? '').trim();
        if (topic.length < 3) throw new UserError('Type a topic first.');
        const stop = new AbortController();
        res.on('close', () => stop.abort());
        res.writeHead(200, { 'content-type': 'application/x-ndjson' });
        const send = (o) => {
          if (!res.destroyed) res.write(JSON.stringify(o) + '\n');
        };
        try {
          await research(client, topic, send, stop.signal);
        } catch (e) {
          if (!stop.signal.aborted) {
            if (!(e instanceof UserError)) console.error(e.name, e.message);
            send({ error: explain(e) });
          }
        }
        return res.end();
      }
      json(404, { error: 'Not found.' });
    } catch (e) {
      if (!(e instanceof UserError) && !(e instanceof SyntaxError)) console.error(e);
      if (!res.headersSent)
        json(400, { error: e instanceof UserError ? e.message : 'That request could not be read.' });
    }
  });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createServer(new Anthropic()).listen(port, '127.0.0.1', () =>
    console.log(`Research assistant is running at http://localhost:${port}`),
  );
}
