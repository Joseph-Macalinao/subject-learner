import { esc, refreshCourse, LEVELS, MODELS, TRUSTED, cleanDomain, placeLevel, shuffle, nextLesson, mergeCourses, safeUrl } from './logic.js?v=2';
import { visuals, wire } from './visuals.js?v=3';

const $ = id => document.getElementById(id), main = $('main');
const STORE = 'subjectLearner', KEY = 'subjectLearnerKey';
const load = () => ({ courses: [], spent: 0, model: 'claude-opus-5-6', sites: [], ...JSON.parse(localStorage.getItem(STORE) || '{}') });
let data = load();
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(data)); }
  catch { alert("This browser is out of space, so that wasn't saved. Download a backup in Settings, then delete a subject you're done with."); }
}
addEventListener('storage', e => { if (e.key === STORE) { data = load(); if (!$('busy').open) route(); } }); // changed in another tab
const touch = c => { c.updated = Date.now(); save(); };
const courseOf = id => data.courses.find(c => c.id === id);
const money = n => n < 0.01 ? 'under 1¢' : n < 1 ? `${Math.round(n * 100)}¢` : `$${n.toFixed(2)}`;
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
const picture = (c, cls) => /^img\/[\w-]+\.(jpg|png|svg)$/.test(c.cover) ? `<img class="${cls}" src="${c.cover}" alt="">` : '';
const link = s => { const u = safeUrl(s.url); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.title || u)}</a>` : esc(s.title); };
// Plain text to paragraphs, bullets and bold.
const prose = t => String(t).split(/\n\s*\n/).map(p => {
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'), lines = p.split('\n').filter(l => l.trim());
  return lines.map((l, i) => /^\s*[-•] /.test(l) ? `${i && /^\s*[-•] /.test(lines[i - 1]) ? '' : '<ul>'}<li>${fmt(l.replace(/^\s*[-•] /, ''))}</li>${/^\s*[-•] /.test(lines[i + 1] ?? '') ? '' : '</ul>'}` : `<p>${fmt(l)}</p>`).join('');
}).join('');

// ---------- asking the AI ----------
async function ask(title, job) {
  const key = localStorage.getItem(KEY);
  if (!key) { alert('Making new lessons needs a Claude API key. Settings shows how to add one.'); go('#/settings'); return null; }
  const stop = new AbortController(); let cost = 0;
  $('busyTitle').textContent = title; $('steps').innerHTML = '';
  $('stop').onclick = () => stop.abort(); $('busy').oncancel = e => { e.preventDefault(); stop.abort(); };
  $('busy').showModal();
  try {
    const ai = await import('./ai.js?v=3');
    const result = await job(ai, { key, model: data.model, extraSites: data.sites, signal: stop.signal, onStep: s => { const li = document.createElement('li'); li.textContent = s; $('steps').append(li); },
      onCost: c => { cost += c; data.spent += c; save(); } });
    return { result, cost };
  } catch (e) { alert(e.message); return null; }
  finally { $('busy').close(); }
}

// ---------- pages ----------
function home() {
  main.innerHTML = `<h1>What do you want to learn?</h1><div class="pair">
    <form class="card" id="new"><label>Subject <input id="topic" required maxlength="200" autocomplete="off" placeholder="Black holes, personal finance, the Roman Empire…"></label>
      <label>Why, if you have a reason <small>Optional. It helps pick what to cover.</small><input id="why" maxlength="300" autocomplete="off"></label>
      <div class="row"><button class="primary" value="test">Take a quick starter test</button><button value="new">I'm brand new, skip it</button></div></form>
    ${data.courses.length ? `<div class="card"><h2>Your subjects</h2>${[...data.courses].sort((a, b) => (b.updated || 0) - (a.updated || 0)).map(c => {
      const done = c.lessons.filter(l => l.score).length;
      return `<a class="item" href="#/s/${esc(c.id)}">${picture(c, 'thumb')}<span><b>${esc(c.title)}</b><small>${LEVELS[c.level]} · ${done} of ${c.lessons.length} lessons done</small></span></a>`;
    }).join('')}</div>` : ''}</div>`;
  $('new').onsubmit = e => {
    e.preventDefault();
    const c = { topic: $('topic').value.trim(), why: $('why').value.trim() };
    if (!c.topic) return;
    if (e.submitter?.value === 'new') build({ ...c, level: 1 }); else starterTest(c);
  };
}

async function starterTest(c) {
  const got = await ask('Writing your starter test', (ai, o) => ai.makeTest(c.topic, o));
  if (!got) return;
  const qs = got.result.map(q => shuffle(q)), answers = [];
  const show = () => {
    const i = answers.length, q = qs[i];
    // two misses at one level settle it, so don't make them sit through harder ones
    const over = !q || [1, 2, 3, 4].some(l => answers.filter(a => a.level === l && !a.right).length >= 2);
    if (over) {
      const level = placeLevel(answers);
      main.innerHTML = `<h1>Start at: ${LEVELS[level]}</h1><p>You got ${answers.filter(a => a.right).length} of ${answers.length} right. Change the level if that feels off.</p>
        <div class="card"><label>Starting level <select id="lvl">${LEVELS.slice(1).map((n, k) => `<option value="${k + 1}" ${k + 1 === level ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <button class="primary" id="make">Build my path</button></div>`;
      $('make').onclick = () => build({ ...c, level: +$('lvl').value });
    } else {
      main.innerHTML = `<p class="muted">${esc(c.topic)} · question ${i + 1} of up to ${qs.length}</p><progress max="${qs.length}" value="${i}"></progress><h1>${esc(q.question)}</h1>
        ${q.options.map((o, k) => `<button class="choice" data-k="${k}">${esc(o)}</button>`).join('')}<button class="choice muted" data-k="-1">I don't know</button>`;
      main.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { answers.push({ level: q.level, right: +b.dataset.k === q.answer }); show(); });
    }
    main.focus();
  };
  show();
}

async function build(c) {
  const got = await ask('Planning your path', (ai, o) => ai.makePath(c, [], o));
  if (!got) return;
  const { title, overview, lessons, basedOn } = got.result;
  const course = { ...c, id: crypto.randomUUID(), title: title || c.topic, overview, basedOn, lessons, cost: got.cost };
  data.courses.push(course); touch(course); go(`#/s/${course.id}`);
}

function subject(c) {
  const next = nextLesson(c), done = c.lessons.filter(l => l.score).length;
  main.innerHTML = `<p class="muted"><a href="#/">All subjects</a></p><h1>${esc(c.title)}</h1><div class="pair top">${picture(c, 'cover')}<div><p>${esc(c.overview)}</p>
    <p class="muted">${LEVELS[c.level]} · ${done} of ${c.lessons.length} done${c.cost ? ` · about ${money(c.cost)} so far` : ''}</p><progress max="${c.lessons.length}" value="${done}"></progress>
    <div class="row">${next >= 0 ? `<a class="btn primary" href="#/s/${esc(c.id)}/${next}">${done ? 'Continue' : 'Start'}: ${esc(c.lessons[next].title)}</a>` : `<button class="primary" id="more">Keep going: ${LEVELS[Math.min(5, c.level + 1)].toLowerCase()} lessons</button>`}</div></div></div>
    <div class="card">${c.lessons.map((l, i) => `<a class="item ${l.score ? 'done' : ''}" href="#/s/${esc(c.id)}/${i}"><span class="n">${l.score ? '✓' : i + 1}</span><span><b>${esc(l.title)}</b><small>${esc(l.goal)}${l.score ? ` · quiz ${l.score.right}/${l.score.of}` : ''}</small></span></a>`).join('')}</div>
    ${c.basedOn?.length ? `<p class="muted">Order based on: ${c.basedOn.map(link).join(', ')}</p>` : ''}<button class="danger" id="del">Delete this subject</button>`;
  if ($('more')) $('more').onclick = async () => {
    const level = Math.min(5, c.level + 1), got = await ask('Planning your next lessons', (ai, o) => ai.makePath({ ...c, level }, c.lessons.map(l => l.title), o));
    if (!got) return;
    c.lessons.push(...got.result.lessons); c.level = level; c.cost = (c.cost || 0) + got.cost; touch(c); route();
  };
  $('del').onclick = () => { if (confirm(`Delete "${c.title}" and its lessons? This can't be undone.`)) { data.courses = data.courses.filter(x => x !== c); save(); go('#/'); } };
}

const sourcesOf = s => {
  const ok = s.sources.some(x => x.checked);
  return `${ok ? '' : '<p class="warn">The quote for this part couldn\'t be matched to its page. Check the source before relying on it.</p>'}
    <details class="src"><summary>${s.sources.length ? `${s.sources.length} source${s.sources.length > 1 ? 's' : ''}${ok ? ' · <span class="ok">quote checked</span>' : ''}` : 'No source'}</summary>
    ${s.sources.map(x => `<blockquote>“${esc(x.quote)}”<br>${link(x)} · <span class="${x.checked ? 'ok">found on the page' : 'no">wording not found on the page'}</span></blockquote>`).join('')}</details>`;
};
// On wide screens the first visual sits beside the text (a picture is tall, so the next one goes under the text) and the rest go in columns below. Pictures come first, also on phones.
const body = s => {
  const all = s.visuals ?? [], pics = all.filter(x => x.kind === 'image'), [lead, ...rest] = [...pics, ...all.filter(x => x.kind !== 'image')];
  const side = lead ? `<div class="lead">${visuals([lead])}</div>` : '', words = `<div class="words">${prose(s.text)}${pics.length ? visuals(rest.splice(0, 1)) : ''}</div>`;
  return `<div class="split">${pics.length ? side + words : words + side}</div>${rest.length ? `<div class="rest">${visuals(rest)}</div>` : ''}`;
};
function lesson(c, i, simple = false) {
  const l = c.lessons[i], v = simple && l.simpler ? l.simpler : l.main, here = `#/s/${c.id}/${i}`;
  const deeper = c.lessons.findIndex(x => x.deeperThan === l.title); // without a key, only offer it when that lesson exists
  const top = `<p class="muted"><a href="#/s/${esc(c.id)}">${esc(c.title)}</a> · lesson ${i + 1} of ${c.lessons.length}</p><h1>${esc(l.title)}</h1>`;
  if (!l.main) {
    main.innerHTML = `${top}<p>${esc(l.goal)}</p>${localStorage.getItem(KEY) ? '' : `<p>This lesson hasn't been written yet. To get it for free, ask Claude Code to write "${esc(l.title)}" and it will show up here. The button below needs a Claude API key.</p>`}<button class="primary" id="write">Make this lesson</button>`;
    $('write').onclick = async () => {
      const got = await ask('Reading sources and writing your lesson', (ai, o) => ai.makeLesson(c, l, {}, o));
      if (!got) return;
      got.result.quiz = got.result.quiz.map(q => shuffle(q));
      l.main = got.result; c.cost = (c.cost || 0) + got.cost; touch(c); if (location.hash === here) route();
    };
    return;
  }
  main.innerHTML = `${top}<p class="muted">${esc(l.goal)}</p>
    ${v.sections.map(s => `<section class="card"><h2>${esc(s.heading)}</h2>${body(s)}${sourcesOf(s)}</section>`).join('')}
    ${v.gaps?.length ? `<p class="warn"><b>Left out, no good source found:</b> ${esc(v.gaps.join('; '))}</p>` : ''}
    <section class="card pair"><div><h2>Remember this</h2><ul>${v.keyPoints.map(k => `<li>${esc(k)}</li>`).join('')}</ul></div>${v.practice ? `<div><h2>Try it</h2>${prose(v.practice)}</div>` : ''}</section>
    <button id="simple">${simple ? 'Back to the full version' : 'Explain it simpler'}</button>
    <form class="card" id="quiz"><h2>Quick quiz</h2>${l.main.quiz.map((q, n) => `<fieldset><legend>${n + 1}. ${esc(q.question)}</legend>${q.options.map((o, k) => `<label class="opt"><input type="radio" name="q${n}" value="${k}" required><span>${esc(o)}</span></label>`).join('')}<p class="muted" data-why hidden></p></fieldset>`).join('') || '<p>No quiz for this one.</p>'}
      <button class="primary">${l.main.quiz.length ? 'Check my answers' : 'Mark as done'}</button></form>
    <div id="after" ${l.score ? '' : 'hidden'}><p id="score" role="status">${l.score ? `Quiz: ${l.score.right} of ${l.score.of} right.` : ''}</p><div class="row">
      ${c.lessons[i + 1] ? `<a class="btn primary" href="#/s/${esc(c.id)}/${i + 1}">Next lesson</a>` : `<a class="btn primary" href="#/s/${esc(c.id)}">Finish</a>`}${c.lessons[deeper]?.main || localStorage.getItem(KEY) ? '<button id="deeper">Go deeper on this</button>' : ''}</div></div>`;
  wire(main, v.sections.flatMap(s => s.visuals ?? []));
  $('simple').onclick = async () => {
    if (!simple && !l.simpler) {
      const got = await ask('Making it simpler', (ai, o) => ai.makeLesson(c, l, { simpler: true }, o));
      if (!got) return;
      l.simpler = got.result; c.cost = (c.cost || 0) + got.cost; touch(c);
    }
    lesson(c, i, !simple); scrollTo(0, 0);
  };
  $('quiz').onsubmit = e => {
    e.preventDefault();
    let right = 0; const missed = [];
    l.main.quiz.forEach((q, n) => {
      const set = $('quiz').querySelectorAll('fieldset')[n], pick = +set.querySelector('input:checked').value;
      if (pick === q.answer) right++; else missed.push(q.question);
      set.querySelectorAll('.opt').forEach((o, k) => o.className = `opt ${k === q.answer ? 'right' : k === pick ? 'wrong' : ''}`);
      const why = set.querySelector('[data-why]'); why.hidden = false; why.textContent = `${pick === q.answer ? 'Right.' : `Not quite. The answer is: ${q.options[q.answer]}.`} ${q.why}`;
    });
    l.score = { right, of: l.main.quiz.length }; l.missed = missed; touch(c);
    $('score').textContent = l.score.of ? `Quiz: ${right} of ${l.score.of} right.${right / l.score.of < 0.6 ? ' Worth another read, or try the simpler version.' : ''}` : 'Done.';
    $('after').hidden = false; $('after').scrollIntoView({ block: 'nearest' });
  };
  if ($('deeper')) $('deeper').onclick = () => {
    if (deeper < 0) { c.lessons.splice(i + 1, 0, { title: `Deeper: ${l.title.replace(/^Deeper: /, '')}${l.deeperThan ? ' (more)' : ''}`, goal: `Go a step beyond "${l.title}"`, deeperThan: l.title, covered: l.main.keyPoints }); touch(c); }
    go(`#/s/${c.id}/${deeper < 0 ? i + 1 : deeper}`);
  };
}

function settings() {
  const has = !!localStorage.getItem(KEY);
  main.innerHTML = `<h1>Settings</h1><div class="pair">
    <form class="card" id="set"><h2>Claude API key</h2>
      <p>New tests, paths and lessons are written by Claude, an AI you pay for by use. Saved lessons are free to reread.</p>
      <ol><li>Sign in at <a href="https://platform.claude.com/" target="_blank" rel="noopener noreferrer">platform.claude.com</a> and add a small amount of credit under Billing.</li><li>Set a low monthly spend limit there.</li><li>Create an API key and paste it here.</li></ol>
      <label>API key <small>${has ? 'A key is saved. Leave blank to keep it.' : 'Kept only in this browser and sent only to Claude. Don\'t add it on a shared computer.'}</small><input id="key" type="password" autocomplete="off" placeholder="${has ? '••••••••' : 'sk-ant-…'}"></label>
      <label>AI model <select id="model">${Object.entries(MODELS).map(([id, m]) => `<option value="${id}" ${id === data.model ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
      <label>Extra sites you trust <small>One per line, like example.org. Lessons can use these plus the built-in list.</small><textarea id="sites" rows="3">${esc(data.sites.join('\n'))}</textarea></label>
      <details class="src"><summary>Built-in trusted sites (${TRUSTED.length})</summary><p>${TRUSTED.join(', ')}</p></details>
      <div class="row"><button class="primary">Save</button>${has ? '<button type="button" class="danger" id="forget">Remove key</button>' : ''}</div><p id="said" role="status"></p></form><div>
    <div class="card"><h2>Spent so far</h2><p>About ${data.spent ? money(data.spent) : '$0'} from this browser. Your Claude Console has the exact amount.</p></div>
    <div class="card"><h2>Backup</h2><p>Lessons are saved only in this browser. iPhones can clear them if you don't visit for a while, so download a copy now and then. It doesn't include your key.</p>
      <div class="row"><button id="down">Download backup</button><button id="up">Restore a backup</button><input type="file" id="file" accept=".json,application/json" hidden></div></div></div></div>`;
  $('set').onsubmit = async e => {
    e.preventDefault();
    const lines = $('sites').value.split('\n').filter(x => x.trim()), sites = lines.map(cleanDomain);
    if (sites.includes(null)) return $('said').textContent = `"${lines[sites.indexOf(null)].trim()}" isn't a website name. Use something like example.org.`;
    data.sites = [...new Set(sites)]; data.model = $('model').value; save();
    const key = $('key').value.trim();
    if (!key) return $('said').textContent = 'Saved.';
    $('said').textContent = 'Checking your key…';
    try { await (await import('./ai.js?v=3')).checkKey({ key, model: data.model }); localStorage.setItem(KEY, key); settings(); $('said').textContent = 'Your key works. You\'re ready to learn something.'; }
    catch (err) { $('said').textContent = err.message; }
  };
  if (has) $('forget').onclick = () => { localStorage.removeItem(KEY); settings(); };
  $('down').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ courses: data.courses })], { type: 'application/json' }));
    a.download = 'subject-learner-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('up').onclick = () => $('file').click();
  $('file').onchange = async () => {
    try { const { courses } = JSON.parse(await $('file').files[0].text()); if (!Array.isArray(courses)) throw 0; data.courses = mergeCourses(data.courses, courses); save(); alert('Backup restored.'); go('#/'); }
    catch { alert("That file isn't a Subject Learner backup."); }
  };
}

function route() {
  const [, page, id, n] = location.hash.split('/'), c = page === 's' && courseOf(id);
  if (page === 'settings') settings(); else if (c && c.lessons[n]) lesson(c, +n); else if (c) subject(c); else home();
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); main.focus({ preventScroll: true }); });
// Ready-made subjects: [file, id, rev]. Each is added once so deleting it sticks. Raise rev here and in the file to send out changes.
const READY = [['starter', 'starter-learning', 3], ['physics', 'ready-physics', 4], ['psychology', 'ready-psychology', 3], ['history', 'ready-history', 3]];
data.ready ??= data.starter ? ['starter'] : []; // data.starter: from when there was only one
for (const [name, id, rev] of READY) {
  const seen = data.ready.includes(name), mine = courseOf(id);
  if (mine ? mine.rev >= rev : seen) continue;
  try { const c = await (await fetch(`${name}.json?v=${rev}`)).json(), old = courseOf(id); if (old) refreshCourse(old, c); else data.courses.push(c); if (!seen) data.ready.push(name); save(); } catch { /* offline: try again next visit */ }
}
route();
