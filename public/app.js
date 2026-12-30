// Browser side. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { check, review } from './check.js';
import { REPORT, RUN, SOURCES, TAMPERED, TOPIC } from './example.js';
const $ = (id) => document.getElementById(id),
  el = (t, c, ...k) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    e.append(...k);
    return e;
  };
/** The agents run on the local server, so the public page has none. */
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
/** Who answers on this computer: a free local model or Claude. */
let ai = { kind: 'none' };
let sources = [],
  stop = null,
  result = null,
  title = '';
function render(text) {
  const kids = [el('h2', '', title)];
  for (const block of text.split(/\n+/)) {
    if (!block.trim()) continue;
    const head = block.match(/^#+\s+(.*)/),
      e = el(head ? 'h3' : 'p');
    for (const part of (head ? head[1] : block).replace(/\s+(?=\[\d+\])/g, '').split(/(\[\d+\])/)) {
      const n = part.match(/^\[(\d+)\]$/);
      if (n && sources[n[1] - 1]) {
        const a = el('a', '', n[1]);
        a.href = '#s' + n[1];
        a.onclick = (e) => {
          e.preventDefault();
          $('s' + n[1]).scrollIntoView({ block: 'center' });
          $('s' + n[1]).focus();
        };
        a.title = sources[n[1] - 1].title;
        e.append(el('sup', '', a));
      } else if (!n) e.append(part);
    }
    kids.push(e);
  }
  $('report').replaceChildren(...kids);
}
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
/** What an automatic comparison of the report with its sources found. */
function showCheck(c) {
  const look = c.look.map((l) => el('li', '', l.text, el('small', '', l.why)));
  $('checked').replaceChildren(
    el('h2', '', 'Source check'),
    el('p', '', `${c.cited} of ${c.claims} sentences name a source.`),
    ...(c.figures
      ? [el('p', '', `${c.found} of ${c.figures} figures appear in the text quoted from their source.`)]
      : []),
    ...(look.length
      ? [el('details', '', el('summary', '', `Look again at ${look.length}`), el('ul', '', ...look))]
      : []),
  );
  $('checked').hidden = false;
}
export function handle(m) {
  const card = (i) => $('team').children[i]?.lastChild;
  if (m.plan) {
    title = m.plan.title;
    $('team').hidden = false;
    $('team').replaceChildren(
      ...m.plan.questions.map((q) => el('li', '', el('span', '', q), el('small', '', 'Starting…'))),
    );
    $('msg').textContent =
      ai.kind === 'local'
        ? `${m.plan.questions.length} questions, answered one after the other on this computer. This can take many minutes.`
        : `${m.plan.questions.length} researchers are searching the web.`;
  }
  if (m.search && card(m.search.i)) card(m.search.i).textContent = `Searched: ${m.search.query}`;
  if (m.found && card(m.found.i)) {
    card(m.found.i).textContent = m.found.error ?? `Used ${m.found.pages} ${m.found.pages === 1 ? 'page' : 'pages'}`;
    $('team').children[m.found.i].className = m.found.error ? 'bad' : 'done';
  }
  if (m.sources) {
    sources = m.sources;
    $('sources').replaceChildren(
      ...sources.map((s, i) => {
        const a = el('a', '', s.title);
        if (/^https?:/.test(s.url) && !/\.example$/.test(host(s.url))) a.href = s.url; // made-up pages have no address
        if (a.href) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        const li = el('li', '', a, el('small', '', host(s.url) || 'Your file'));
        li.id = 's' + (i + 1);
        li.tabIndex = -1;
        return li;
      }),
    );
    $('paper').hidden = false;
    $('msg').textContent = 'Writing the report.';
  }
  if (m.done) {
    result = m.done;
    render(result.report);
    $('save').hidden = false;
    showCheck(result.check);
    $('msg').textContent = [
      result.cutOff ? 'The report was cut short.' : 'Done. Check the sources before you rely on it.',
      result.bad.length
        ? `Removed ${result.bad.length} citation ${result.bad.length === 1 ? 'number' : 'numbers'} that matched no source.`
        : '',
      result.dropped ? `Facts thrown away because their words were not in the source: ${result.dropped}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }
}
$('go').onsubmit = async (e) => {
  e.preventDefault();
  const topic = $('topic').value.trim();
  if (!topic) return;
  clearTimeout(timer);
  $('run').disabled = $('replay').disabled = true;
  $('paper').hidden = $('team').hidden = $('save').hidden = $('checked').hidden = true;
  $('report').replaceChildren();
  sources = [];
  result = null;
  $('msg').textContent = 'Planning the research.';
  $('halt').hidden = false;
  stop = new AbortController();
  let text = '';
  try {
    await meet();
    const own = ai.kind === 'local' && document.querySelector('[name=where]:checked').value === 'files',
      files = own ? await Promise.all([...$('files').files].map(async (f) => ({ name: f.name, text: await f.text() }))) : [];
    if (own && !files.length) throw new Error('Choose one or more text files first.');
    const r = await fetch('/api/research', {
      method: 'POST',
      signal: stop.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic, ...(files.length && { files }) }),
    });
    if (!r.ok) throw new Error((await r.json()).error);
    let buf = '';
    const dec = new TextDecoder();
    for await (const c of r.body) {
      buf += dec.decode(c, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) {
        const m = JSON.parse(l);
        if (m.error) throw new Error(m.error);
        if (m.text) render((text += m.text));
        else handle(m);
      }
    }
    if (!result) throw new Error('The research stopped early. Try again.');
  } catch (err) {
    $('msg').textContent = stop.signal.aborted
      ? 'Stopped.'
      : err instanceof TypeError ? 'The app is not responding. Check that it is still running.' : err.message;
  }
  $('halt').hidden = true;
  $('run').disabled = $('replay').disabled = false;
};
$('halt').onclick = () => stop.abort();
$('save').onclick = () => {
  const bad = new Set(result.bad),
    md = `# ${title}\n\n${result.report.replace(/\[(\d+)\]/g, (m, n) => (bad.has(+n) ? '' : m))}\n\n## Sources\n\n${sources.map((s, i) => `${i + 1}. [${s.title.replace(/[[\]]/g, '')}]${/^https?:/.test(s.url) ? `(${s.url.replaceAll(')', '%29')})` : ''}`).join('\n')}\n\nMade with Research Assistant, © Mohammed Aflah, support@aflah.xyz\n`,
    a = el('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = (title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'report') + '.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// The example run
let timer = 0;
function example(delay) {
  clearTimeout(timer);
  $('topic').value = TOPIC;
  $('paper').hidden = $('team').hidden = $('save').hidden = $('checked').hidden = true;
  $('report').replaceChildren();
  const step = (i) => {
    if (i === RUN.length) {
      $('msg').textContent = 'This is a made-up run about a made-up city. No model was called.';
      return;
    }
    handle(RUN[i]);
    if (delay) timer = setTimeout(step, delay, i + 1);
    else step(i + 1);
  };
  step(0);
}
$('replay').onclick = () => example(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700);
example(0);
/** Asks the local server who answers, and says what that means for your topic. */
async function meet() {
  try {
    ai = await (await fetch('api/ai')).json();
  } catch {
    ai = { kind: 'none', problem: 'The app is not responding. Check that it is still running.' };
  }
  const own = document.querySelector('[name=where]:checked').value === 'files';
  $('where').hidden = ai.kind !== 'local';
  $('files').hidden = !own;
  if (ai.kind === 'local')
    $('lead').textContent = 'The model plans the questions, the program finds the pages, and the model writes.';
  $('about').textContent =
    ai.problem ??
    (ai.kind === 'local'
      ? `A free model on this computer (${ai.model}) answers. ${own ? 'Your topic and files do not leave this computer.' : 'The model sends nothing out. Only its search words go to Wikipedia and arXiv.'} Small models make more mistakes.`
      : "Claude answers. Each report uses several web searches and model calls, billed to your API account. Your topic is sent to Anthropic's API.");
}
$('where').onchange = meet;
if (LOCAL) void meet();
else {
  $('run').disabled = $('topic').readOnly = true;
  $('about').textContent =
    'This public page has no AI account behind it. Run the app on your computer to research your own topic. Below is a made-up run.';
}

// Check a report
function compare() {
  const quotes = $('quotes')
      .value.split(/\n\s*\n/)
      .map((q) => q.trim())
      .filter(Boolean),
    text = $('text').value,
    all = review(text, quotes),
    c = check(text, quotes);
  $('verdict').textContent = !all.length
    ? 'Paste a report to check it'
    : c.look.length
      ? `Look again at ${c.look.length} of ${c.claims} sentences`
      : `All ${c.claims} sentences name a source that holds their figures`;
  $('counts').textContent = all.length
    ? `${c.cited} of ${c.claims} sentences name a source. ${c.found} of ${c.figures} figures were found in it.`
    : '';
  $('lines').replaceChildren(
    ...all.map((s) => {
      const bad = !s.used.length || s.missing.length > 0,
        from = `ource ${s.used.join(', ')}`;
      return el(
        'li',
        bad ? 'bad' : 'good',
        el('b', '', bad ? '✕' : '✓'),
        el('span', '', s.text),
        el(
          'small',
          '',
          !s.used.length
            ? 'No source named'
            : s.missing.length
              ? `Not in s${from}: ${s.missing.join(', ')}`
              : `S${from}${s.stated.length ? `, ${s.stated.length} ${s.stated.length === 1 ? 'figure' : 'figures'} found` : ''}`,
        ),
      );
    }),
  );
}
$('text').oninput = $('quotes').oninput = compare;
const load = (report) => {
  $('text').value = report;
  $('quotes').value = SOURCES.map((s) => s.quote).join('\n\n');
  compare();
};
$('sound').onclick = () => load(REPORT);
$('tampered').onclick = () => load(TAMPERED);
load(TAMPERED);
