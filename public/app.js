// Browser side. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
const $ = (id) => document.getElementById(id),
  el = (t, c, ...k) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    e.append(...k);
    return e;
  };
let sources = [],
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
  $('check').replaceChildren(
    el('h2', '', 'Source check'),
    el('p', '', `${c.cited} of ${c.claims} sentences name a source.`),
    ...(c.figures
      ? [el('p', '', `${c.found} of ${c.figures} figures appear in the text quoted from their source.`)]
      : []),
    ...(look.length
      ? [el('details', '', el('summary', '', `Look again at ${look.length}`), el('ul', '', ...look))]
      : []),
  );
  $('check').hidden = false;
}
export function handle(m) {
  const card = (i) => $('team').children[i]?.lastChild;
  if (m.plan) {
    title = m.plan.title;
    $('team').hidden = false;
    $('team').replaceChildren(
      ...m.plan.questions.map((q) => el('li', '', el('span', '', q), el('small', '', 'Starting…'))),
    );
    $('msg').textContent = `${m.plan.questions.length} researchers are searching the web.`;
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
        a.href = /^https?:/.test(s.url) ? s.url : '#';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const li = el('li', '', a, el('small', '', host(s.url)));
        li.id = 's' + (i + 1);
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
    ]
      .filter(Boolean)
      .join(' ');
  }
}
$('go').onsubmit = async (e) => {
  e.preventDefault();
  const topic = $('topic').value.trim();
  if (!topic) return;
  $('run').disabled = true;
  $('paper').hidden = $('team').hidden = $('save').hidden = $('check').hidden = true;
  $('report').replaceChildren();
  sources = [];
  result = null;
  $('msg').textContent = 'Planning the research.';
  let text = '';
  try {
    const r = await fetch('/api/research', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic }),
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
    $('msg').textContent =
      err instanceof TypeError ? 'The app is not responding. Check that it is still running.' : err.message;
  }
  $('run').disabled = false;
};
$('save').onclick = () => {
  const bad = new Set(result.bad),
    md = `# ${title}\n\n${result.report.replace(/\[(\d+)\]/g, (m, n) => (bad.has(+n) ? '' : m))}\n\n## Sources\n\n${sources.map((s, i) => `${i + 1}. [${s.title.replace(/[[\]]/g, '')}](${s.url.replaceAll(')', '%29')})`).join('\n')}\n\nMade with Research Assistant, © Mohammed Aflah, support@aflah.xyz\n`,
    a = el('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = (title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'report') + '.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
