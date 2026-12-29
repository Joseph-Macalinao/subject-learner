// Pure helpers: placement, source checking, cost. No page or network access here.
export const LEVELS = ['', 'New to this', 'Beginner', 'Intermediate', 'Advanced', 'Expert'];
export const MODELS = { // dollars per million tokens
  'claude-opus-5-6': { name: 'Claude Opus 5.6 (best)', in: 4, out: 20, read: 0.2, write: 5 },
  'claude-sonnet-5-6': { name: 'Claude Sonnet 5.6 (about half the cost)', in: 2, out: 10, read: 0.1, write: 2.5 },
};
export const TRUSTED = ['openstax.org', 'libretexts.org', 'ocw.mit.edu', 'oyc.yale.edu', 'open.edu', 'plato.stanford.edu', 'iep.utm.edu', 'britannica.com', 'arxiv.org', 'gutenberg.org', 'metmuseum.org',
  'nih.gov', 'cdc.gov', 'fda.gov', 'medlineplus.gov', 'nasa.gov', 'noaa.gov', 'weather.gov', 'usgs.gov', 'nps.gov', 'nist.gov', 'energy.gov', 'epa.gov', 'usda.gov', 'fema.gov', 'osha.gov', 'loc.gov', 'archives.gov', 'si.edu',
  'congress.gov', 'supremecourt.gov', 'law.cornell.edu', 'investor.gov', 'consumerfinance.gov', 'federalreserve.gov', 'bls.gov', 'irs.gov', 'who.int', 'developer.mozilla.org', 'docs.python.org'];

// "https://www.Example.org/a/" -> "example.org"; null when it isn't a plain website name.
export function cleanDomain(text) {
  const d = String(text).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(d) ? d : null;
}

// Starter test: two questions a level. You start at the first level where you didn't get both.
export function placeLevel(answers) {
  for (let l = 1; l <= 4; l++) if (answers.filter(a => a.level === l && a.right).length < 2) return l;
  return 5;
}

// Same questions with the options in a new order, so the right one isn't always in the same spot.
export function shuffle(q, random = Math.random) {
  const order = q.options.map((_, i) => [random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return { ...q, options: order.map(i => q.options[i]), answer: order.indexOf(q.answer) };
}
export const goodQuestions = qs => (Array.isArray(qs) ? qs : []).filter(q => q?.question && Array.isArray(q.options) && q.options.length >= 2 && new Set(q.options).size === q.options.length && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);

// ---------- sources ----------
export const pageKey = url => String(url).replace(/^https?:\/\/(www\.)?/i, '').replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase();
const plain = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const safeUrl = url => { try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null; } catch { return null; } };

// Everything the AI really searched and opened, read from the API's own result blocks, not from what the AI says it did.
export function collectPages(content, pages = new Map()) {
  for (const b of content) {
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) {
      if (!pages.has(pageKey(r.url))) pages.set(pageKey(r.url), { url: r.url, title: r.title, opened: false, text: '' });
    }
    if (b.type === 'web_fetch_tool_result' && b.content?.type === 'web_fetch_result') {
      const { url, content: doc } = b.content, old = pages.get(pageKey(url));
      const text = doc?.source?.type === 'text' ? plain(doc.source.data) : '';
      pages.set(pageKey(url), { url, title: doc?.title || old?.title || url, opened: true, text: [old?.text, text].filter(Boolean).join(' ') });
    }
  }
  return pages;
}
// Keeps only sources that were opened. checked = the quote is word for word on that page.
export function checkSources(list, pages) {
  const out = [];
  for (const s of Array.isArray(list) ? list : []) {
    const p = pages.get(pageKey(s?.url)), url = p && safeUrl(p.url);
    if (!url || !p.opened) continue;
    const q = plain(s.quote ?? '');
    out.push({ url, title: p.title, quote: s.quote ?? '', checked: q.length >= 20 && ` ${p.text} `.includes(` ${q} `) });
  }
  return out;
}
export function cleanLesson(raw, pages) {
  const sections = (Array.isArray(raw?.sections) ? raw.sections : []).filter(s => s?.text).map(s => ({ heading: s.heading ?? '', text: s.text, sources: checkSources(s.sources, pages) }));
  if (!sections.length) throw new Error('The lesson came back empty. Try again.');
  if (!sections.some(s => s.sources.length)) throw new Error("Couldn't find a trusted source for this lesson, so it wasn't saved. Try a broader topic, or add a site you trust in Settings.");
  return { sections, keyPoints: raw.keyPoints ?? [], practice: raw.practice ?? '', gaps: raw.gaps ?? [], quiz: goodQuestions(raw.quiz) };
}

// ---------- cost and progress ----------
export function costOf(model, u = {}) {
  const p = MODELS[model] ?? MODELS['claude-opus-5-6'];
  return ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_read_input_tokens || 0) * p.read + (u.cache_creation_input_tokens || 0) * p.write) / 1e6
    + (u.server_tool_use?.web_search_requests || 0) * 0.01;
}
export const nextLesson = c => c.lessons.findIndex(l => !l.score);
export function mergeCourses(mine, theirs) {
  const by = new Map(mine.map(c => [c.id, c]));
  for (const c of theirs) if (c?.id && Array.isArray(c.lessons) && !((by.get(c.id)?.updated ?? -1) >= (c.updated ?? 0))) by.set(c.id, c);
  return [...by.values()];
}
