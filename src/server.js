// Local web server. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { research, explain, UserError } from './research.js';
import { chooser, describe } from './local.js';
import { find } from './files.js';
const MAX = 2 * 1024 * 1024;
/** Text files that the person gave, with their size checked. */
function filesOf(list) {
  if (list === undefined) return [];
  const good =
    Array.isArray(list) &&
    list.length <= 10 &&
    list.every((f) => typeof f?.name === 'string' && f.name.length <= 200 && typeof f.text === 'string');
  if (!good) throw new UserError('Those files could not be read. Choose up to ten text files.');
  return list.filter((f) => f.text.trim()).map(({ name, text }) => ({ name, text }));
}
/** `client` is a Claude client, a local model, or a function that chooses one for each request. */
export const createServer = (client) => {
  const choose = typeof client === 'function' ? client : async () => client;
  return http.createServer(async (req, res) => {
    const json = (code, data) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(data)),
      path = req.url.split('?')[0];
    res.setHeader('x-content-type-options', 'nosniff');
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? ''))
        return json(403, { error: 'Open this app through localhost.' });
      if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
        return json(403, { error: 'Request blocked: it came from another site.' });
      if (req.method === 'GET') {
        const file = await find(path);
        if (file) return res.writeHead(200, { 'content-type': file.type }).end(file.body);
        if (path === '/api/ai') return json(200, await describe(await choose()));
      }
      if (req.method === 'POST' && path === '/api/research') {
        const parts = [];
        let n = 0;
        for await (const c of req) {
          n += c.length;
          if (n > MAX) throw new UserError('That is too much to read. All files together may have 2 MB.');
          parts.push(c);
        }
        const body = JSON.parse(Buffer.concat(parts)),
          topic = String(body.topic ?? '').trim(),
          files = filesOf(body.files);
        if (topic.length < 3) throw new UserError('Type a topic first.');
        if (topic.length > 2000) throw new UserError('That topic is too long.');
        const stop = new AbortController();
        res.on('close', () => stop.abort());
        res.writeHead(200, { 'content-type': 'application/x-ndjson' });
        const send = (o) => {
          if (!res.destroyed) res.write(JSON.stringify(o) + '\n');
        };
        try {
          await research(await choose(), topic, send, stop.signal, files);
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
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createServer(chooser(new Anthropic())).listen(port, '127.0.0.1', () =>
    console.log(`Research assistant is running at http://localhost:${port}`),
  );
}
