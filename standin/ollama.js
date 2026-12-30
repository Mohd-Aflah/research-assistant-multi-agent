// A stand-in for Ollama, for the tests. It speaks the same interface and holds no model. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import http from 'node:http';

export const listen = (server) =>
  new Promise((done) => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)));

/**
 * `answer(body)` gives the reply to one chat request: a value, which is sent as JSON in small pieces, or a text, or
 * { text, reason, status, error, broken, wait } for the ways in which it can go wrong.
 */
export async function standIn(
  answer,
  { model = 'ministral-3:3b', capabilities = ['completion', 'vision'], remote } = {},
) {
  const chats = [],
    state = { closed: 0 },
    server = http.createServer(async (req, res) => {
      let text = '';
      for await (const part of req) text += part;
      const body = text ? JSON.parse(text) : {},
        json = (code, data) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(data));
      if (req.url === '/api/version') return json(200, { version: '0.0.0' });
      if (req.url === '/api/tags')
        return json(200, { models: [{ name: model, model, ...(remote && { remote_host: remote }) }] });
      if (body.model !== model) return json(404, { error: `model '${body.model}' not found` });
      if (req.url === '/api/show') return json(200, { capabilities, model_info: { 'x.context_length': 262144 } });
      chats.push(body);
      res.on('close', () => (state.closed += res.writableEnded ? 0 : 1));
      const given = await answer(body, chats.length),
        r = typeof given === 'string' ? { text: given } : (given?.how ?? { text: JSON.stringify(given) });
      if (r.status) return json(r.status, { error: r.error });
      res.writeHead(200, { 'content-type': 'application/x-ndjson' });
      const line = (o) => res.write(JSON.stringify({ model, ...o }) + '\n');
      for (const piece of (r.text ?? '').match(/[^]{1,7}/g) ?? [])
        line({ message: { role: 'assistant', content: piece }, done: false });
      if (r.wait) return;
      if (r.broken) return res.end();
      if (r.error) line({ error: r.error });
      else
        line({
          message: { role: 'assistant', content: '' },
          done: true,
          done_reason: r.reason ?? 'stop',
          prompt_eval_count: r.read ?? 50,
        });
      res.end();
    }),
    host = await listen(server);
  return {
    host,
    chats,
    state,
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}
/** An answer that goes wrong in the way described. */
export const how = (r) => ({ how: r });
