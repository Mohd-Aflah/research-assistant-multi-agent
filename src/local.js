// Asks a free model on this computer, through Ollama. The same file is in several projects.
// Interface: https://docs.ollama.com/api. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import http from 'node:http';

export const LOCAL_MODEL = process.env.LOCAL_MODEL || 'ministral-3:3b';
/** A problem the person can act on. The message is shown as it is. */
export class LocalError extends Error {}

const JSON_TYPES = {
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === 'string',
  integer: Number.isInteger,
  number: Number.isFinite,
  boolean: (v) => typeof v === 'boolean',
  null: (v) => v === null,
};
/** Where a value does not fit a schema, or '' when it fits. Knows the parts of JSON Schema that these apps use. */
export function misfit(value, schema, at = 'reply') {
  if (schema.anyOf) return schema.anyOf.some((s) => !misfit(value, s, at)) ? '' : at;
  if (!JSON_TYPES[schema.type](value) || (schema.enum && !schema.enum.includes(value))) return at;
  if (schema.type === 'array') return value.reduce((bad, v, i) => bad || misfit(v, schema.items, `${at}[${i}]`), '');
  if (schema.type !== 'object') return '';
  const missing = schema.required?.find((k) => !Object.hasOwn(value, k));
  if (missing) return `${at}.${missing}`;
  for (const [k, v] of Object.entries(value)) {
    const inner = Object.hasOwn(schema.properties, k) ? schema.properties[k] : null;
    if (!inner && schema.additionalProperties === false) return `${at}.${k}`;
    const bad = inner && misfit(v, inner, `${at}.${k}`);
    if (bad) return bad;
  }
  return '';
}

export class Local {
  constructor({
    host = 'http://127.0.0.1:11434',
    model = LOCAL_MODEL,
    context = Number(process.env.LOCAL_CONTEXT) || 8192,
  } = {}) {
    Object.assign(this, { host, model, context });
  }

  /** One request. Plain http is used because fetch gives up when a slow computer needs minutes for the first word. */
  request(method, path, body, { signal, timeout } = {}) {
    return new Promise((done, fail) => {
      const req = http.request(this.host + path, { method, signal, headers: { 'content-type': 'application/json' } });
      req.on('response', (res) => done(res.setEncoding('utf8')));
      req.on('error', () => fail(signal?.aborted ? signal.reason : this.notRunning()));
      if (timeout) req.setTimeout(timeout, () => req.destroy(new Error('No answer in time')));
      req.end(body && JSON.stringify(body));
    });
  }

  async read(method, path, body, options) {
    const res = await this.request(method, path, body, options);
    let text = '';
    for await (const part of res) text += part;
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.statusCode, data };
  }

  notRunning() {
    return new LocalError(
      `Ollama is not running on this computer. Install it from https://ollama.com and start it, then run: ollama pull ${this.model}`,
    );
  }
  missing() {
    return new LocalError(`The model ${this.model} is not on this computer yet. Run: ollama pull ${this.model}`);
  }
  tooLong() {
    return new LocalError(
      `That is too long for the local model, which can hold ${this.context} tokens (parts of words). Use a shorter text, or set LOCAL_CONTEXT higher, which needs more memory.`,
    );
  }
  /** Turns an error from Ollama into a sentence the person can act on. */
  problem(status, said) {
    if (status === 404) return this.missing();
    if (/longer than the context|exceeds? .*context/i.test(said)) return this.tooLong();
    if (/memory/i.test(said))
      return new LocalError('There is not enough free memory for the local model. Close other programs and try again.');
    return new LocalError('Ollama had a problem with this request. Look at its window or log, then try again.');
  }

  /** Whether Ollama answers at all. */
  async answers() {
    try {
      return (await this.read('GET', '/api/version', null, { timeout: 1500 })).status === 200;
    } catch {
      return false;
    }
  }

  /** Checks that the model is here and really runs here, and says what it can do. */
  async inspect(signal) {
    const { status, data } = await this.read('POST', '/api/show', { model: this.model }, { signal });
    if (status !== 200) throw this.problem(status, String(data.error ?? ''));
    // Ollama also offers models that run on its own servers. Those would send the text away.
    const list = (await this.read('GET', '/api/tags', null, { signal })).data.models ?? [],
      entry = list.find((m) => [m.name, m.model].some((n) => n === this.model || n === `${this.model}:latest`)) ?? {};
    if ([data, entry].some((m) => m.remote_host || m.remote_model) || /[-:]cloud$/.test(this.model))
      throw new LocalError(`${this.model} runs on Ollama's servers, not on this computer. Choose another LOCAL_MODEL.`);
    const can = data.capabilities ?? [],
      longest = Object.entries(data.model_info ?? {}).find(([k]) => k.endsWith('.context_length'))?.[1];
    return { vision: can.includes('vision'), thinking: can.includes('thinking'), longest: longest || Infinity };
  }

  /** Text from the model. `cut` is true when it ran out of room before it was finished. */
  async text({ system, content, images, format, limit = 2048, signal, onText }) {
    const { vision, thinking, longest } = await this.inspect(signal);
    if (images?.length && !vision)
      throw new LocalError(`The model ${this.model} cannot read pictures. Choose a LOCAL_MODEL that can.`);
    // No language here needs fewer than one token for eight characters, so this is certainly too long.
    if ((system.length + content.length) / 8 > this.context) throw this.tooLong();
    const res = await this.request(
        'POST',
        '/api/chat',
        {
          model: this.model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content, ...(images?.length && { images }) },
          ],
          stream: true,
          ...(format && { format }),
          ...(thinking && { think: false }),
          // Without these two, Ollama leaves out part of a long text and does not say so.
          truncate: false,
          shift: false,
          options: { num_ctx: Math.min(this.context, longest), num_predict: limit, temperature: 0.1 },
        },
        { signal },
      ),
      out = { text: '', cut: false };
    let rest = '',
      end = null;
    const line = (l) => {
      if (!l.trim()) return;
      const m = JSON.parse(l);
      if (m.error) throw this.problem(res.statusCode, String(m.error));
      if (m.message?.content) {
        out.text += m.message.content;
        onText?.(m.message.content);
      }
      if (m.done) end = m;
    };
    try {
      for await (const part of res) {
        const lines = (rest + part).split('\n');
        rest = lines.pop();
        lines.forEach(line);
      }
      line(rest);
    } catch (e) {
      if (signal?.aborted) throw signal.reason;
      if (e instanceof LocalError) throw e;
      throw new LocalError('Ollama stopped in the middle of its reply. Try again.');
    }
    if (res.statusCode !== 200) throw this.problem(res.statusCode, '');
    if (!end) throw new LocalError('Ollama stopped in the middle of its reply. Try again.');
    if (end.prompt_eval_count >= this.context) throw this.tooLong();
    out.cut = end.done_reason === 'length';
    return out;
  }

  /** A value that fits the schema. Ollama is asked for that form, and the reply is checked here as well. */
  async json({ system, schema, ...rest }) {
    const asked = `${system}\nAnswer only with JSON that fits this schema: ${JSON.stringify(schema)}`;
    for (let turn = 0; turn < 2; turn++) {
      const { text, cut } = await this.text({ ...rest, system: asked, format: schema });
      if (cut)
        throw new LocalError('The reply of the local model was cut off before it was complete. Try a shorter text.');
      try {
        const value = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ''));
        if (!misfit(value, schema)) return value;
      } catch {}
    }
    throw new LocalError('The local model twice gave a reply in the wrong form, so it is not shown. Try again.');
  }
}

/** Whether the Claude client has a key or a sign-in. Its request stops here: nothing is sent. */
export async function signedIn(claude) {
  const stopped = async () => {
    throw new Error('This request is never sent');
  };
  try {
    await claude.withOptions({ fetch: stopped, maxRetries: 0 }).models.list();
  } catch (e) {
    return e?.name !== 'CredentialsError';
  }
  return true;
}

/**
 * Chooses who answers, anew for each request. AI=local or AI=claude decides it. Without that, the free local model is
 * used when Claude has no key or sign-in and Ollama answers.
 */
export function chooser(claude, local = new Local(), want = process.env.AI) {
  if (want && !['local', 'claude'].includes(want)) throw new Error('Set AI to local or claude, or leave it out.');
  return async () => {
    if (want) return want === 'local' ? local : claude;
    return (await signedIn(claude)) || !(await local.answers()) ? claude : local;
  };
}

/** What the page shows about the one who answers. `problem` says what is still missing. */
export async function describe(ai) {
  if (!(ai instanceof Local))
    return {
      kind: 'claude',
      problem: (await signedIn(ai))
        ? null
        : `No AI is ready. For the free one, install Ollama from https://ollama.com, start it and run: ollama pull ${LOCAL_MODEL}. For Claude, which is paid, set ANTHROPIC_API_KEY.`,
    };
  try {
    return { kind: 'local', model: ai.model, vision: (await ai.inspect()).vision, problem: null };
  } catch (e) {
    return { kind: 'local', model: ai.model, vision: false, problem: e.message };
  }
}
