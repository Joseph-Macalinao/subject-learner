// Everything that isn't plain text in a lesson. One shape for all: { kind, title, text, rows, unit, xUnit, note }. README lists what each kind needs.
import { esc, safeUrl } from './logic.js?v=2';

// "KE = {1}/{2} m v^{2}" -> HTML with fractions, powers and subscripts.
export const equation = s => esc(s).replace(/[A-Za-zΔ]+/g, '<i>$&</i>')
  .replace(/_(?:\{([^{}]*)\}|(<i>\w+<\/i>|\d+))/g, (_, a, b) => `<sub>${a ?? b}</sub>`).replace(/\^(?:\{([^{}]*)\}|(<i>\w+<\/i>|[-−]?\d+))/g, (_, a, b) => `<sup>${a ?? b}</sup>`)
  .replace(/\{([^{}]*)\}\/\{([^{}]*)\}/g, '<span class="frac"><span>$1</span><span class="vh"> over </span><span>$2</span></span>');
const num = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const table = (rows, cls = '') => `<div class="scroll"><table class="${cls}"><thead><tr>${rows[0].map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;

// ---------- graphs ----------
function bars({ rows, unit, title }) {
  const max = Math.max(...rows.map(r => +r[1])) || 1, H = rows.length * 46;
  return `<svg class="chart" viewBox="0 0 360 ${H}" role="img" aria-label="${esc(`${title}. ${rows.map(r => `${r[0]}: ${num(r[1])}${unit ?? ''}`).join('; ')}`)}">${rows.map(([label, n], i) => {
    const w = +n / max * 270, y = i * 46 + 20, r = Math.min(4, w);
    return `<text x="0" y="${y - 6}">${esc(label)}</text><path class="bar" d="M0 ${y}h${w - r}q${r} 0 ${r} ${r}v${18 - 2 * r}q0 ${r} ${-r} ${r}H0z"/><text class="val" x="${w + 7}" y="${y + 14}">${num(n)}${esc(unit)}</text>`;
  }).join('')}</svg>`;
}
const PLOT = { l: 46, r: 342, t: 14, b: 176 };
function scale(rows) {
  const xs = rows.map(r => +r[0]), ys = rows.map(r => +r[1]), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), raw = (hi - lo || 1) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(k => k * p >= raw) * p;
  const y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step || step, x0 = Math.min(...xs), x1 = Math.max(...xs);
  return { step, y0, y1, x: v => PLOT.l + (v - x0) / (x1 - x0) * (PLOT.r - PLOT.l), y: v => PLOT.b - (v - y0) / (y1 - y0) * (PLOT.b - PLOT.t) };
}
function line({ rows, unit, xUnit, title }) {
  const s = scale(rows), ticks = []; for (let v = s.y0; v <= s.y1 + s.step / 2; v += s.step) ticks.push(v);
  let last = -99; const labels = rows.filter(r => s.x(+r[0]) - last >= 44 && (last = s.x(+r[0]))); // far enough apart not to overlap
  return `<p class="readout muted" aria-live="polite">Slide along the graph to read it.</p><svg class="chart line" viewBox="0 0 360 212" tabindex="0" role="img" aria-label="${esc(title)}. Use the arrow keys to read values.">
    ${ticks.map(v => `<path class="grid" d="M${PLOT.l} ${s.y(v)}H${PLOT.r}"/><text class="tick" x="${PLOT.l - 6}" y="${s.y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
    ${labels.map(r => `<text class="tick" x="${s.x(+r[0])}" y="192" text-anchor="middle">${esc(r[0])}</text>`).join('')}<text class="tick" x="${(PLOT.l + PLOT.r) / 2}" y="208" text-anchor="middle">${esc(xUnit)}</text>
    <path class="cross" hidden d=""/><path class="curve" d="M${rows.map(r => `${s.x(+r[0])} ${s.y(+r[1])}`).join('L')}"/><circle class="dot" r="5" cx="${s.x(+rows.at(-1)[0])}" cy="${s.y(+rows.at(-1)[1])}"/></svg>
    <details class="src"><summary>See the numbers</summary>${table([[xUnit || 'x', unit?.trim() || 'value'], ...rows])}</details>`;
}
function wireLine(el, { rows, unit, xUnit }) {
  const svg = el.querySelector('svg'), s = scale(rows); let at = rows.length - 1;
  const show = i => {
    at = Math.max(0, Math.min(rows.length - 1, i)); const x = s.x(+rows[at][0]);
    svg.querySelector('.dot').setAttribute('cx', x); svg.querySelector('.dot').setAttribute('cy', s.y(+rows[at][1]));
    svg.querySelector('.cross').removeAttribute('hidden'); svg.querySelector('.cross').setAttribute('d', `M${x} ${PLOT.t}V${PLOT.b}`);
    const b = document.createElement('b'); b.textContent = `${num(rows[at][1])}${unit ?? ''}`; el.querySelector('.readout').replaceChildren(b, ` at ${rows[at][0]} ${xUnit ?? ''}`);
  };
  const move = e => { const box = svg.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * 360; show(rows.reduce((best, r, i) => Math.abs(s.x(+r[0]) - x) < Math.abs(s.x(+rows[best][0]) - x) ? i : best, 0)); };
  svg.onpointermove = svg.onpointerdown = move;
  svg.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } };
}

// ---------- things to play with ----------
const hill = x => 0.5 + 0.42 * Math.cos(x / 100 * Math.PI * 3) * (1 - x / 260); // coaster height, 0 to 1
const PLAY = {
  time: { inputs: [['Speed', '% of the speed of light', 0, 99, 50]], bars: v => { const g = 1 / Math.sqrt(1 - (v / 100) ** 2); return [['1 year on the ship is this long on Earth', g, ' years', g / 7.1]]; }, say: v => `Spend 10 years on the ship at this speed, and ${num(10 / Math.sqrt(1 - (v / 100) ** 2))} years go by on Earth.` },
  force: { inputs: [['Push', 'N', 0, 100, 20], ['Mass', 'kg', 1, 20, 4]], bars: (f, m) => [['Acceleration', f / m, ' m/s²', f / m / 100]], say: (f, m) => `${f} N ÷ ${m} kg = ${num(f / m)} m/s² of acceleration.` },
  kinetic: { inputs: [['Speed', 'mph', 0, 80, 20]], bars: v => [['Kinetic energy, compared to 20 mph', v * v / 400, ' times', v * v / 6400]], say: v => `At ${v} mph, a car has ${num(v * v / 400)} times the kinetic energy it has at 20 mph.` },
  crash: { inputs: [['Time to stop', 'thousandths of a second', 10, 200, 20]], bars: t => [['Force on a 70 kg person', 938.7 / t, ' thousand N', 10 / t]], say: t => `Going from 30 mph to zero in this time pushes on you with about ${num(Math.round(938700 / t / 686))} times your own weight. With no airbag, the stop is very short.` },
  lever: { inputs: [['Your side of the lever', 'meters', 0.5, 4, 1, 0.5]], bars: m => [['Force you need', 200 / m, ' N', 0.5 / m], ['How far you push to lift it 10 cm', 20 * m, ' cm', m / 4]], say: m => `${num(200 / m)} N × ${num(m / 5)} m = 40 joules. The work is always the same. (The rock's side is half a meter long.)` },
  mean: { inputs: [['What is at stake', 'out of 10', 0, 10, 8], ['Risk you take', 'out of 10', 0, 10, 3]], bars: (stake, risk) => [['Risk worth taking here', stake, '', stake / 10], ['Risk you take', risk, '', risk / 10]], say: (stake, risk) => risk < stake - 2 ? 'Too little for what is at stake: that leans toward cowardice.' : risk > stake + 2 ? 'Too much for what is at stake: that leans toward rashness.' : 'About right for what is at stake: that looks like courage.' },
  trolley: { inputs: [['People on the main track', '', 1, 10, 5], ['People on the side track', '', 1, 10, 1], ['Causing a death counts', 'times as much as letting one happen', 1, 10, 1]], bars: (stay, pull, k) => [['Weight against doing nothing', stay, '', stay / 20], ['Weight against pulling the lever', pull * k, '', pull * k / 20]], say: (stay, pull, k) => stay === pull * k ? 'A tie. On these numbers, the sum can\'t tell you what to do.' : stay > pull * k ? 'The sum says to pull the lever.' : 'The sum says to leave the lever alone.' },
  cache: { inputs: [['Answered from the cache', '%', 0, 100, 80], ['The slow way takes', 'milliseconds', 50, 1000, 400, 50]], bars: (hit, slow) => { const a = (hit * 5 + (100 - hit) * slow) / 100; return [['Average wait', a, ' ms', a / slow]]; }, say: (hit, slow) => { const a = (hit * 5 + (100 - hit) * slow) / 100; return `On average ${num(slow / a)} times as fast as with no cache.${hit > 0 && hit < 100 ? ` The ${100 - hit}% that miss still wait ${slow} ms.` : ''}`; } },
  load: { inputs: [['People using it each day', '', 10, 20000, 1000, 10], ['Actions per person', 'a day', 1, 200, 50]], bars: (u, a) => [['Average', u * a / 86400, ' requests per second', u * a / 86400 / 50], ['Busy moments', u * a / 8640, ' requests per second', u * a / 8640 / 500]], say: (u, a) => `${num(u * a)} requests a day. ${u * a / 8640 < 50 ? 'One small server can often handle that.' : u * a / 8640 < 200 ? 'Worth measuring, but a single good server may still do.' : 'Now load is a real design question. Measure first.'}` },
  uptime: { inputs: [['Parts that must all work', '', 1, 20, 3], ['Each part is up', '% of the time', 99, 99.99, 99.9, 0.01]], bars: (n, p) => { const all = (p / 100) ** n; return [['The whole app is up', all * 100, '%', all], ['Down each month', (1 - all) * 730, ' hours', (1 - all) * 5]]; }, say: (n, p) => `${n} ${n === 1 ? 'part' : 'parts in a row'}: about ${num((1 - (p / 100) ** n) * 43800)} minutes of trouble a month.` },
  steps: { inputs: [['Steps in a row without a check', '', 1, 40, 10], ['Chance each step is right', '%', 80, 99, 95]], bars: (n, p) => { const all = (p / 100) ** n; return [['Chance that everything is right', all * 100, '%', all]]; }, say: (n, p) => (p / 100) ** n < 0.5 ? 'More likely than not, something is wrong by the end. Add checks along the way.' : (p / 100) ** n < 0.8 ? 'A real chance of a mistake somewhere. A check in the middle would help.' : 'Short enough to check once at the end.' },
  coaster: { inputs: [['Move the car', '% of the track', 0, 100, 0]], draw: true, bars: x => { const p = hill(x) / hill(0) * 100; return [['Stored (potential) energy', p, '%', p / 100], ['Moving (kinetic) energy', 100 - p, '%', 1 - p / 100]]; }, say: () => 'The two always add up to 100%, because this track has no friction.' },
};
const track = x => `${10 + x * 3.4} ${120 - hill(x) * 100}`;
const play = ({ text }) => { const p = PLAY[text]; return `${p.draw ? `<svg class="chart" viewBox="0 0 360 130" aria-hidden="true"><path class="track" d="M${Array.from({ length: 51 }, (_, i) => track(i * 2)).join('L')}"/><circle class="dot" r="8"/></svg>` : ''}
  ${p.inputs.map(([name, unit, min, max, val, step = 1]) => `<label class="slide"><span>${name}: <output>${val}</output> ${unit}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`).join('')}<div class="bars">${p.bars(...p.inputs.map(i => i[4])).map(b => `<p><span>${b[0]}: <b></b></span><span class="meter"><span></span></span></p>`).join('')}</div><p class="muted say" aria-live="polite"></p>`; };
function wirePlay(el, { text }) {
  const p = PLAY[text], ins = [...el.querySelectorAll('input')];
  const run = () => {
    const v = ins.map(i => +i.value); el.querySelectorAll('output').forEach((o, i) => { o.textContent = v[i]; });
    p.bars(...v).forEach(([, n, unit, part], i) => { const row = el.querySelectorAll('.bars p')[i]; row.querySelector('b').textContent = num(n) + unit; row.querySelector('.meter span').style.width = `${Math.max(0, Math.min(1, part)) * 100}%`; });
    el.querySelector('.say').textContent = p.say(...v);
    if (p.draw) { const [x, y] = track(v[0]).split(' '); el.querySelector('.dot').setAttribute('cx', x); el.querySelector('.dot').setAttribute('cy', y - 8); }
  };
  ins.forEach(i => { i.oninput = run; }); run();
}

// ---------- putting them on the page ----------
const credit = v => { const page = safeUrl(v.page), lic = safeUrl(v.licenseUrl); return v.credit ? `<small>${page ? `<a href="${esc(page)}" target="_blank" rel="noopener noreferrer">${esc(v.credit)}</a>` : esc(v.credit)}${v.license ? `, ${lic ? `<a href="${esc(lic)}" target="_blank" rel="noopener noreferrer">${esc(v.license)}</a>` : esc(v.license)}` : ''}</small>` : ''; };
const KINDS = {
  image: v => `<img src="${esc(v.src)}" alt="${esc(v.alt)}" loading="lazy">`,
  equation: v => `<p class="eq">${equation(v.text)}</p>${v.rows?.length ? `<ul class="where">${v.rows.map(r => `<li><b>${equation(r[0])}</b> ${esc(r[1])}</li>`).join('')}</ul>` : ''}`,
  bars, line, play,
  timeline: v => `<ol class="time">${v.rows.map(r => `<li><b>${esc(r[0])}</b> ${esc(r[1])}</li>`).join('')}</ol>`,
  table: v => table(v.rows, 'big'),
  flow: v => `<ol class="flow">${v.rows.map(r => `<li><b>${esc(r[0])}</b>${r[1] ? `<small>${esc(r[1])}</small>` : ''}</li>`).join('')}</ol>${v.text === 'loop' ? '<p class="muted loop">↻ Then it starts again</p>' : ''}`,
  guess: v => `<details class="guess"><summary><b>Your turn:</b> ${esc(v.text)}<span class="tap">Tap for the answer</span></summary><p>${esc(v.rows[0][0])}</p></details>`,
};
export const visuals = (list = []) => list.map(v => KINDS[v.kind] && (v.kind !== 'play' || PLAY[v.text]) ? `<figure class="v ${v.kind}" data-v="${v.kind}">${v.title ? `<h3>${esc(v.title)}</h3>` : ''}${KINDS[v.kind](v)}${v.note || v.credit ? `<figcaption>${esc(v.note)} ${credit(v)}</figcaption>` : ''}</figure>` : '').join('');
// Turns on the sliders and graphs. `list` is every visual on the page, in order.
export function wire(root, list) {
  const wires = { line: wireLine, play: wirePlay };
  for (const kind of Object.keys(wires)) { const mine = list.filter(v => v.kind === kind && (kind !== 'play' || PLAY[v.text])); root.querySelectorAll(`[data-v=${kind}]`).forEach((el, i) => wires[kind](el, mine[i])); }
}
export const PLAYS = Object.keys(PLAY);
