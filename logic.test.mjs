import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, TRUSTED, cleanDomain, placeLevel, shuffle, goodQuestions, collectPages, checkSources, cleanLesson, costOf, nextLesson, mergeCourses, safeUrl } from './logic.js';

// placement
const ans = (...r) => r.map((right, i) => ({ level: Math.floor(i / 2) + 1, right }));
assert.equal(placeLevel([]), 1); assert.equal(placeLevel(ans(true, false, true, true)), 1); assert.equal(placeLevel(ans(true, true, false, false)), 2);
assert.equal(placeLevel(ans(true, true, true, true, true, true, true, true)), 5); assert.equal(LEVELS.length, 6);
// shuffling keeps the right answer right
const q = { question: 'x', options: ['a', 'b', 'c', 'd'], answer: 2 };
for (let i = 0; i < 50; i++) { const s = shuffle(q); assert.equal(s.options[s.answer], 'c'); assert.equal(new Set(s.options).size, 4); }
assert.equal(goodQuestions([q, { ...q, answer: 4 }, { ...q, options: ['a', 'a'] }, { ...q, answer: '1' }, null]).length, 1); assert.deepEqual(goodQuestions(undefined), []);
// sources: only pages really opened count, and quotes must be on the page
const fetched = (url, data, type = 'text') => ({ type: 'web_fetch_tool_result', content: { type: 'web_fetch_result', url, content: { type: 'document', title: 'T', source: { type, data } } } });
const pages = collectPages([
  { type: 'web_search_tool_result', content: [{ url: 'https://a.org/only-searched', title: 'S' }] }, { type: 'web_search_tool_result', content: { type: 'web_search_tool_result_error' } },
  { type: 'web_fetch_tool_result', content: { type: 'web_fetch_tool_result_error' } }, fetched('https://www.A.org/page/', 'Memory is the set of  processes — “used” to encode, store, and retrieve information.'), fetched('https://a.org/x.pdf', 'AAAA', 'base64')]);
const src = (url, quote) => checkSources([{ url, quote }], pages)[0];
assert.equal(src('https://a.org/page#top', 'the set of processes, "used" to encode, store').checked, true); // punctuation and spacing don't matter
assert.equal(src('https://a.org/page', 'memory is stored in the left foot').checked, false); assert.equal(src('https://a.org/page', 'memory').checked, false); // made up; too short to mean anything
assert.equal(src('https://a.org/page', 'et of processes used to encode').checked, false); // whole words only
assert.equal(src('https://a.org/only-searched', 'x'), undefined); assert.equal(src('https://made-up.org', 'x'), undefined); assert.equal(src('https://a.org/x.pdf', 'some long enough quote here').checked, false);
assert.throws(() => cleanLesson({ sections: [{ heading: 'h', text: 't', sources: [{ url: 'https://made-up.org', quote: 'x' }] }] }, pages), /trusted source/); assert.throws(() => cleanLesson({}, pages), /empty/);
assert.equal(safeUrl('javascript:alert(1)'), null); assert.equal(cleanDomain('https://www.Example.org/a?b'), 'example.org'); assert.equal(cleanDomain('*.gov'), null); assert.equal(cleanDomain('hello'), null);
for (const d of TRUSTED) assert.equal(cleanDomain(d), d);
// cost, progress, backups
assert.equal(costOf('claude-opus-5-6', { input_tokens: 1e6, output_tokens: 1e5, server_tool_use: { web_search_requests: 3 } }), 6.03);
assert.equal(nextLesson({ lessons: [{ score: { right: 0, of: 3 } }, {}] }), 1); assert.equal(nextLesson({ lessons: [{ score: {} }] }), -1);
const c = (id, updated, n) => ({ id, updated, n, lessons: [] });
assert.deepEqual(mergeCourses([c('a', 5, 1), c('b', 1, 1)], [c('a', 3, 2), c('b', 2, 2), c('d', 1, 2), { junk: 1 }]).map(x => x.id + x.n), ['a1', 'b2', 'd2']);
// the ready-made subjects
const ids = ['starter', 'physics', 'psychology', 'history'].map(f => {
  const s = JSON.parse(readFileSync(new URL(`./${f}.json`, import.meta.url)));
  for (const l of s.lessons) { assert.ok(l.main.quiz.length); assert.equal(goodQuestions(l.main.quiz).length, l.main.quiz.length); for (const x of l.main.sections) assert.ok(x.sources.length && x.sources.every(y => y.checked && safeUrl(y.url))); }
  return s.id;
});
assert.equal(new Set(ids).size, ids.length);
console.log('all passed');
