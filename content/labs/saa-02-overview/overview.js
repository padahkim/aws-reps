'use strict';
const D = window.OVERVIEW;
D.concepts.forEach(c => { if (c.tips) c.tips = new Map(c.tips.map(t => [t.n, t])); });
const LAB = 'https://aws-reps.vercel.app/labs/';
const KEY = 'saa-02-overview.v1';
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 짧은 코드 낱말은 가운데에서 줄이 바뀌지 않게 한다 (cfn-signal 같은 것)
const codeEl = x => `<code${x.length <= 22 ? ' class="nb"' : ''}>${esc(x)}</code>`;
const code = s => String(s).split(/(`[^`]+`)/).map(seg => seg.startsWith('`') && seg.length > 2 ? codeEl(seg.slice(1, -1)) : esc(seg)).join('');
const mark = s => code(s).replace(/\{([^}]+)\}/g, '<mark>$1</mark>');
const plain = s => s.replace(/[`{}]/g, '');
const labOf = id => D.labs.find(l => l.id === id);
const labA = (id, inner, cls) => !D.labsLive ? `<div ${cls ? `class="${cls}" ` : ''}data-lab="${id}">${inner}</div>` : `<a ${cls ? `class="${cls}" ` : ''}href="${LAB}${id}" target="_blank" rel="noopener" data-lab="${id}">${inner}</a>`;

/* ── 저장. 막히면 메모리만 쓴다. */
const fresh = () => ({ v: 1, seen: {}, again: {}, pos: '' });
let storeOK = true;
let S = (() => {
  try {
    const t = localStorage.getItem(KEY);
    localStorage.setItem(KEY + ':probe', '1'); localStorage.removeItem(KEY + ':probe');
    const o = t && JSON.parse(t);
    if (o && o.v === 1 && o.seen && typeof o.seen === 'object' && o.again && typeof o.again === 'object') return { v: 1, seen: o.seen, again: o.again, pos: typeof o.pos === 'string' ? o.pos : '' };
  } catch (e) { storeOK = false; }
  return fresh();
})();
function save() { if (!storeOK) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { storeOK = false; } }

/* ── 화면 순서 */
const stageOf = id => D.stages.find(s => s.id === id);
const bundlesOf = st => D.bundles.filter(b => b.s === st);
const SEQ = [];
D.stages.forEach(st => { SEQ.push('s/' + st.id); bundlesOf(st.id).forEach(b => { b.items.forEach((_, i) => SEQ.push(`b/${b.id}/${i + 1}`)); SEQ.push(`b/${b.id}/end`); }); });
SEQ.push('done');
const key = it => it[0] + it[1];
const stageRecalls = st => bundlesOf(st).flatMap(b => b.items.filter(i => i[0] === 'r').map(i => i[1]));
const lastWrap = st => { const bs = bundlesOf(st); return `b/${bs[bs.length - 1].id}/end`; };
const afterStage = st => { const i = D.stages.findIndex(s => s.id === st); return i < D.stages.length - 1 ? 's/' + D.stages[i + 1].id : 'done'; };
function nextOf(r) {
  const p = r.split('/');
  if (p[0] === 'again') { const list = stageRecalls(p[1]), nx = list.slice(list.indexOf(+p[2]) + 1).find(i => S.again['r' + i]); return nx != null ? `again/${p[1]}/${nx}` : afterStage(p[1]); }
  const i = SEQ.indexOf(r); if (i < 0 || i === SEQ.length - 1) return null;
  if (p[0] === 'b' && p[2] === 'end') { const st = D.bundles.find(b => b.id === p[1]).s; if (r === lastWrap(st)) { const f = stageRecalls(st).find(i => S.again['r' + i]); if (f != null) return `again/${st}/${f}`; } }
  return SEQ[i + 1];
}
function prevOf(r) {
  const p = r.split('/');
  if (p[0] === 'again') { const list = stageRecalls(p[1]), pv = list.slice(0, list.indexOf(+p[2])).reverse().find(i => S.again['r' + i]); return pv != null ? `again/${p[1]}/${pv}` : lastWrap(p[1]); }
  const i = SEQ.indexOf(r); return i > 0 ? SEQ[i - 1] : null;
}
const orderOf = r => { const p = r.split('/'); if (p[0] === 'again') return SEQ.indexOf(lastWrap(p[1])) + .5; const i = SEQ.indexOf(r); return i; };
const doneIn = b => b.items.filter(it => S.seen[key(it)]).length;
const totals = () => { const t = { c: 0, p: 0, r: 0 }, d = { c: 0, p: 0, r: 0 }; D.bundles.forEach(b => b.items.forEach(it => { t[it[0]]++; if (S.seen[key(it)]) d[it[0]]++; })); return { t, d }; };

/* ── 눌러서 뜻 보는 말. on 이 붙은 말은 카드가 고른 것(ct)만 밑줄을 긋는다. 코드 글자로 적힌 말도 된다. */
const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const GTERMS = D.terms.filter(t => !t.on).map(t => t.t), RE_CACHE = {};
function termRe(ct) {
  const k = (ct || []).join('|');
  if (!RE_CACHE[k]) { const list = GTERMS.concat((ct || []).filter(n => !D.terms.find(t => t.t === n).code)); RE_CACHE[k] = new RegExp(list.sort((a, b) => b.length - a.length).map(reEsc).join('|'), 'g'); }
  return RE_CACHE[k];
}
// 단추(button)는 한 덩어리라 뒤의 조사가 다음 줄로 떨어진다. 그래서 글자처럼 흐르는 span 에 단추 구실을 준다.
function rich(s, used, ct) {
  const btn = (m, inner) => used.has(m) ? inner : (used.add(m), `<span class="term" role="button" tabindex="0" data-term="${esc(m)}" data-fk="t-${esc(m)}" aria-expanded="${ui.term === m}">${inner}</span>`);
  const re = termRe(ct);
  return s.split(/(`[^`]+`)/).map(seg => {
    if (seg.startsWith('`') && seg.length > 2) { const x = seg.slice(1, -1); return ct && ct.includes(x) ? btn(x, codeEl(x)) : codeEl(x); }
    return esc(seg).replace(re, m => btn(m, m));
  }).join('');
}
const xl = c => [[null, c.one], [null, c.more], ...(c.fig.st || []).map(s => [s.b, s.m])].filter(x => x[1]); // 표에 적는 줄. 단추마다의 글에는 단추 이름을 붙인다
const termNote = () => { const t = ui.term && D.terms.find(x => x.t === ui.term); return t ? `<p class="termnote xnote" role="note"><b>${esc(t.t)}</b>${code(t.d)}</p>` : ''; };

/* ── 그림 글자의 뜻. 그림을 그리는 동안 TIPS 에 있는 글자를 만나면 누를 수 있게 감싼다. */
let TIPS = null, TIPON = null, TIPN = 0, TIPSEEN = [];
function tipWrap(k, inner, hit, ul) {
  if (!TIPS || !TIPS.has(k)) return inner;
  TIPSEEN.push(k);
  return `<g class="tip" tabindex="0" role="button" data-tip="${esc(k)}" data-fk="tip-${TIPN++}" aria-pressed="${k === TIPON}" aria-label="${esc(k)} 설명 보기"><rect class="hit" x="${r1(hit[0])}" y="${r1(hit[1])}" width="${r1(hit[2])}" height="${r1(hit[3])}" rx="7"/>${inner}${ul ? `<path class="tipline" d="M${r1(ul[0])} ${r1(ul[2])}H${r1(ul[1])}"/>` : ''}</g>`;
}
function setTip(k) {
  const x = app.querySelector('.tips>.xnote');
  if (ui.tip === k && !x) return;
  if (x) { x.remove(); ui.term = null; ui.eg = false; app.querySelectorAll('.term,.egbtn').forEach(el => el.setAttribute('aria-expanded', 'false')); }
  ui.tip = k;
  app.querySelectorAll('[data-tip]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.tip === k)));
  app.querySelectorAll('.tips>[data-tn]').forEach(el => { const on = el.dataset.tn === k; el.classList.toggle('on', on); if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true'); });
}

/* ── 그림 부품 */
const W = 320, H = 170, r1 = n => Math.round(n * 10) / 10;
const tw = (s, px, mono) => { let w = 0; for (const ch of String(s)) w += ch.codePointAt(0) > 0x2e7f ? px : ch === ' ' ? px * .32 : mono ? px * .6 : px * .57; return w; };
function T(x, y, s, cls) {
  const t = `<text x="${r1(x)}" y="${r1(y)}" class="${cls}">${esc(s)}</text>`;
  if (!TIPS || !TIPS.has(s)) return t;
  const c = cls.split(' '), px = c.includes('l') ? 11.5 : 10.5, w = tw(s, px, c.includes('m')), x0 = c.includes('pt') || c.includes('fl') ? x : c.includes('rl') ? x - w : x - w / 2;
  return tipWrap(s, t, [x0 - 8, y - 17, w + 16, 26], [x0, x0 + w, y + 2.6]);
}
function pill(cx, cy, s, tone, mono) {
  const px = mono ? 9.5 : 10.5, w = tw(s, px, mono) + 14;
  const g = `<g class="pill ${tone || ''}${mono ? ' mono' : ''}"><rect x="${r1(cx - w / 2)}" y="${cy - 9}" width="${r1(w)}" height="18" rx="9"/><text x="${r1(cx)}" y="${cy + 3.6}" text-anchor="middle" style="font-size:${px}px">${esc(s)}</text></g>`;
  return tipWrap(s, g, [cx - w / 2 - 4, cy - 15, w + 8, 30], [cx - w / 2 + 7, cx + w / 2 - 7, cy + 6.3]);
}
const IC = {
  box2: () => '<path class="sh" d="M-13 16v-30h17v30zM4 16v-19h10v19z"/><path class="ln thin" d="M-8-8h7M-8-2h7M-8 4h7"/>',
  fun: () => '<path class="sh" d="M-16-14h32l-12 14v13l-8 4v-17z"/>',
  mag: () => '<circle class="sh" cx="-3" cy="-3" r="11.5"/><path class="ln" d="M5.500 5.500l10 10" style="stroke-width:3"/><path class="ln thin" d="M-9-5h12M-9 0h8"/>',
  door: () => '<path class="sh" d="M-12 16v-32h24v32z"/><path class="ln" d="M-17 16h34"/><circle class="dot" cx="6.500" cy="1" r="1.8"/>',
  run: () => '<rect class="sh" x="-15" y="-16" width="30" height="32" rx="5"/><path class="ln" d="M-10-8l2.500 2.500 4-4.500M-10 1l2.500 2.500 4-4.500M-10 10l2.500 2.500 4-4.500"/><path class="ln thin" d="M1-7h9M1 2h9M1 11h9"/>',
  out: () => '<path class="sh" d="M-16 2v13h32v-13"/><path class="ln" d="M0 8v-22M-7-7l7-8 7 8"/>',
  vid: () => '<rect class="sh" x="-17" y="-13" width="34" height="26" rx="4"/><path class="ln" d="M-4-5.500l9 5.500-9 5.500z"/>',
  docs: () => '<path class="sh" d="M-17-13h13l5 5v19h-18z"/><path class="sh" d="M-10-9h13l5 5v19h-18z"/><path class="sh" d="M-3-5h13l5 5v19h-18z"/>',
  zip: () => '<path class="sh" d="M-12-17h15l9 9v25h-24z"/><path class="ln" d="M3-17v9h9"/><path class="ln dash" d="M-4-15v20"/><rect class="ln" x="-7" y="5" width="6" height="7" rx="1.5"/>',
  disk: () => '<rect class="sh" x="-18" y="-9" width="36" height="20" rx="4"/><path class="ln" d="M-18 3h36"/><circle class="dot" cx="12" cy="7" r="1.6"/><path class="ln thin" d="M-13-3h26"/>',
  edge: () => '<circle class="sh" cx="0" cy="0" r="16"/><ellipse class="ln" cx="0" cy="0" rx="7" ry="16"/><path class="ln" d="M-16 0h32"/>',
  web: () => '<rect class="sh" x="-18" y="-14" width="36" height="28" rx="4"/><path class="ln" d="M-18-6h36"/><circle class="dot" cx="-13.500" cy="-10" r="1.3"/><circle class="dot" cx="-9" cy="-10" r="1.3"/><path class="ln thin" d="M-12 1h24M-12 7h15"/>',
  key: () => '<circle class="sh" cx="-8" cy="0" r="8"/><path class="ln" d="M0 0h16M11 0v6M16 0v5"/><circle class="dot" cx="-9.500" cy="0" r="1.8"/>',
  phone: () => '<rect class="sh" x="-9" y="-17" width="18" height="34" rx="4"/><path class="ln" d="M-3 12h6"/><path class="ln thin" d="M-5-8h10M-5-3h10"/>',
  lock: () => '<path class="ln" d="M-7-3v-5a7 7 0 0 1 14 0v5"/><rect class="sh" x="-12" y="-3" width="24" height="18" rx="4"/><circle class="dot" cx="0" cy="6" r="2"/>',
  bell: () => '<path class="sh" d="M-12 9c4-4 2-9 3-14a9 9 0 0 1 18 0c1 5-1 10 3 14z"/><path class="ln" d="M-3 13a3.200 3.200 0 0 0 6 0"/>',
  q: () => '<rect class="sh" x="-18" y="-8" width="10" height="16" rx="2"/><rect class="sh" x="-5" y="-8" width="10" height="16" rx="2"/><rect class="sh" x="8" y="-8" width="10" height="16" rx="2"/>',
  doc: () => '<path class="sh" d="M-12-17h15l9 9v25h-24z"/><path class="ln" d="M3-17v9h9"/><path class="ln thin" d="M-7-2h14M-7 4h14M-7 10h9"/>',
  srv: n => `<g${n.big ? ' transform="scale(1.28)"' : ''}><rect class="sh" x="-17" y="-14" width="34" height="28" rx="5"/><path class="ln" d="M-17 0h34"/><circle class="dot" cx="-10.500" cy="-7" r="1.8"/><circle class="dot" cx="-10.500" cy="7" r="1.8"/><path class="ln thin" d="M-4-7h14M-4 7h14"/></g>`,
  db: n => '<path class="sh" d="M-14-10v21c0 7.300 28 7.300 28 0v-21"/><ellipse class="sh" cx="0" cy="-10" rx="14" ry="5.5"/><path class="ln thin" d="M-14 1c0 7.300 28 7.300 28 0"/>' + (n.full ? '<circle class="dot" cx="-6" cy="4" r="1.7"/><circle class="dot" cx="0" cy="6" r="1.7"/><circle class="dot" cx="6" cy="4" r="1.7"/>' : ''),
  snap: () => '<path class="sh dash" d="M-14-10v21c0 7.300 28 7.300 28 0v-21"/><ellipse class="sh dash" cx="0" cy="-10" rx="14" ry="5.5"/>',
  bkt: n => (n.full ? '<rect class="sh" x="-9" y="-22" width="8" height="11" rx="1.5"/><rect class="sh" x="1" y="-20" width="8" height="10" rx="1.5"/>' : '') + '<path class="sh" d="M-15-11h30l-4 26h-22z"/><ellipse class="sh" cx="0" cy="-11" rx="15" ry="4.5"/>',
  fn: () => '<rect class="sh" x="-15" y="-15" width="30" height="30" rx="7"/><path class="ln" d="M-5.500-8h3l7.500 16M-5.500 8l5-9.500"/>',
  cfn: () => '<path class="sh" d="M0-16l17 7.500-17 7.500-17-7.500z"/><path class="ln" d="M-17-1l17 7.500 17-7.500M-17 6.500l17 7.500 17-7.500"/>',
  user: () => '<circle class="sh" cx="0" cy="-8" r="7.5"/><path class="sh" d="M-14 16c0-9.500 6-13 14-13s14 3.500 14 13z"/>',
  scr: () => '<rect class="sh" x="-17" y="-14" width="34" height="23" rx="4"/><path class="ln" d="M-7 15h14M0 9v6"/><path class="ln thin" d="M-10-6h12M-10-1h18"/>',
  safe: () => '<rect class="sh" x="-15" y="-14" width="30" height="28" rx="5"/><circle class="ln" cx="2" cy="0" r="6"/><path class="ln" d="M2-3v3h3M-10-6v12"/>',
  stk: () => '<rect class="sh dash" x="-18" y="-15" width="36" height="30" rx="7"/><rect class="ln" x="-11" y="-7" width="9" height="9" rx="2"/><rect class="ln" x="2" y="-1" width="9" height="9" rx="2"/>',
  gate: () => '<path class="sh" d="M0-16l13 5v8c0 9-5.500 14.500-13 18-7.500-3.500-13-9-13-18v-8z"/>',
};
const ckBadge = (x, y) => `<g class="bdg ok" transform="translate(${x} ${y})"><circle r="7"/><path d="M-3.200 0l2.300 2.400 4.200-4.800"/></g>`;
const noBadge = (x, y) => `<g class="bdg bad" transform="translate(${x} ${y})"><circle r="7"/><path d="M0-3.500v4M0 3.400v.2"/></g>`;
const lockMark = (x, y) => `<g transform="translate(${x} ${y})"><path class="ln" d="M-3.500-1v-3a3.500 3.500 0 0 1 7 0v3"/><rect class="sh" x="-6" y="-1" width="12" height="9" rx="2.500" style="fill:var(--ink)"/></g>`;
const listSize = n => ({ w: Math.max(tw(n.t || '', 10.5) + 18, ...n.rows.map(r => tw(typeof r === 'string' ? r : r.t, 10) + (typeof r === 'string' ? 18 : 30))), h: 24 + n.rows.length * 15 });
const halfW = n => n.i === 'list' ? listSize(n).w / 2 : n.i === 'inp' ? Math.max(tw(n.v, 10.5, 1) + 36, 72) / 2 : n.i === 'box' ? (tw(n.l, 11.5) + (n.wide ? 44 : 22)) / 2 : n.big ? 23 : 19;
const slotW = n => Math.max(halfW(n) * 2, n.i === 'box' || n.i === 'list' ? 0 : tw(n.l || '', 11.5), tw(n.s || '', 10.5), n.tag ? tw(n.tag, n.mono ? 9.5 : 10.5, n.mono) + 14 : 0);
function node(n, cx, cy) {
  if (n.st === 'hidden') return '';
  let g = `<g class="n-${n.st || 'ok'}"><g transform="translate(${r1(cx)} ${cy})">`;
  if (n.i === 'list') {
    const { w, h } = listSize(n);
    g += `<rect class="panel" x="${r1(-w / 2)}" y="${-h / 2}" width="${r1(w)}" height="${h}" rx="7"/>` + T(-w / 2 + 9, -h / 2 + 15, n.t, 'pt');
    n.rows.forEach((r, i) => { const y = -h / 2 + 31 + i * 15; g += typeof r === 'string' ? T(-w / 2 + 9, y, r, 'pr m') : `<text x="${r1(-w / 2 + 9)}" y="${y}" class="pr ${r.no ? 'no' : 'yes'}">${r.no ? '' : '✓ '}${esc(r.t)}</text>`; });
  } else if (n.i === 'inp') {
    const w = halfW(n) * 2;
    g += `<rect class="sh" x="${r1(-w / 2)}" y="-13" width="${r1(w)}" height="26" rx="6"/><path class="ln" d="M${r1(w / 2 - 9)}-4l-4 6-4-6" style="stroke-width:1.4"/>` + `<text x="${r1(-w / 2 + 8)}" y="3.800" class="m" style="font-size:10.500px;font-weight:700">${esc(n.v)}</text>`;
  } else if (n.i === 'box') {
    const w = halfW(n) * 2;
    g += `<rect class="sh${n.wide ? ' hl' : ''}" x="${r1(-w / 2)}" y="-14" width="${r1(w)}" height="28" rx="8"/><text y="4" class="l">${esc(n.l)}</text>`;
  } else g += IC[n.i](n);
  if (n.st === 'gone') g += '<path class="x" d="M-11-11l22 22M11-11l-22 22"/>';
  g += '</g>';
  if (n.lock) g += lockMark(r1(cx + 17), cy - 14);
  if (n.st === 'keep') g += ckBadge(r1(cx + 15), cy - 15);
  if (n.st === 'fail') g += noBadge(r1(cx + 15), cy - 15);
  g += '</g>';
  if (n.i === 'box' && !n.s && !n.tag) { const w = halfW(n) * 2, lw = tw(n.l, 11.5); return tipWrap(n.l, g, [cx - w / 2 - 3, cy - 19, w + 6, 38], [cx - lw / 2, cx + lw / 2, cy + 8.5]); }
  if (n.i !== 'box' && n.l) g += T(cx, cy + 34, n.l, 'l');
  if (n.s) g += T(cx, cy + (n.i === 'box' ? 30 : 48), n.s, 's' + (/^[a-z0-9.]+$/i.test(n.s) ? ' m' : ''));
  if (n.tag) g += pill(cx, cy - 34, n.tag, n.tt, n.mono);
  return g;
}
function arrow(x1, x2, y, a) {
  const st = a.st || '', mid = (x1 + x2) / 2;
  if (st === 'none' || x2 - x1 < 8) return '';
  const lab0 = a.l ? `<text x="${r1(mid)}" y="${y - 8}" class="al ${st === 'badleft' ? 'bad' : st === 'neq' ? 'warn' : st}${a.mono ? ' m' : ''}"${a.mono ? ' style="font-size:9.500px"' : ''}>${esc(a.l)}</text>` : '';
  const lw = a.l ? tw(a.l, a.mono ? 9.5 : 10.5, a.mono) : 0, lab = a.l ? tipWrap(a.l, lab0, [mid - lw / 2 - 7, y - 25, lw + 14, 26], [mid - lw / 2, mid + lw / 2, y - 5]) : '';
  const hd = (x, d) => `M${r1(x - 6 * d)} ${y - 4.5}L${r1(x)} ${y}L${r1(x - 6 * d)} ${y + 4.5}`;
  const X = x => `<path class="x" d="M${r1(x - 5)} ${y - 5}l10 10M${r1(x + 5)} ${y - 5}l-10 10"/>`;
  if (st === 'hide') return `<path class="ar hide" d="M${r1(x1)} ${y}H${r1(x2)}"/>` + lab;
  if (st === 'neq') return `<path class="ar warn dashed" d="M${r1(x1)} ${y}H${r1(x2)}"/><circle cx="${r1(mid)}" cy="${y}" r="10" style="fill:var(--amber-soft);stroke:var(--amber);stroke-width:1.5"/><text x="${r1(mid)}" y="${y + 4.5}" text-anchor="middle" style="font-size:14px;font-weight:800;fill:var(--amber-text)">≠</text>` + lab;
  if (st === 'cmp') return `<path class="ar dashed" d="M${r1(x1)} ${y}H${r1(x2)}${hd(x2, 1)}${hd(x1, -1)}"/>` + lab;
  if (st === 'bad') return `<path class="ar bad" d="M${r1(x1)} ${y}H${r1(mid - 2)}"/>${X(mid + 6)}` + lab;
  if (st === 'badleft') return `<path class="ar bad" d="M${r1(x2)} ${y}H${r1(mid + 2)}"/>${X(mid - 6)}` + lab;
  if (st === 'left') return `<path class="ar" d="M${r1(x2)} ${y}H${r1(x1)}${hd(x1, -1)}"/>` + lab;
  return `<path class="ar ${st}" d="M${r1(x1)} ${y}H${r1(x2)}${hd(x2, 1)}"/>` + lab;
}
function spreadRow(ns, as, fr) {
  const ws = ns.map(slotW), pad = fr ? 26 : 14;
  let gs = ns.slice(1).map((_, i) => { const a = (as || [])[i] || {}; let g = a.st === 'none' ? 30 : a.l ? Math.max(tw(a.l, a.mono ? 9.5 : 10.5, a.mono) + 28, 54) : 46; if (fr && (i + 1 === fr.f || i === fr.t)) g += 16; return g; });
  const sw = ws.reduce((a, b) => a + b, 0), avail = W - 2 * pad - sw, sg = gs.reduce((a, b) => a + b, 0) || 1;
  const k = avail < sg ? avail / sg : Math.min(avail / sg, 1.55);
  gs = gs.map(g => g * k);
  let x = (W - sw - gs.reduce((a, b) => a + b, 0)) / 2;
  return ns.map((n, i) => { const c = x + ws[i] / 2; x += ws[i] + (gs[i] || 0); return c; });
}
function spread(ns, pad) {
  const ws = ns.map(slotW), total = ws.reduce((a, b) => a + b, 0), gap = ns.length > 1 ? (W - 2 * pad - total) / (ns.length - 1) : 0;
  let x = ns.length > 1 ? pad : (W - total) / 2;
  return ns.map((n, i) => { const c = x + ws[i] / 2; x += ws[i] + gap; return c; });
}
const FIG = {
  // 계정 나무. lv = 층마다의 칸, up = 윗층에서 이어지는 칸, tag = 거기에 건 것, st: bad = 걸린 칸
  tree(f) {
    const ys = [22, 76, 132], at = []; let g = '', box = '';
    f.lv.forEach((ns, d) => {
      const ws = ns.map(n => tw(n.l, 11.5) + 20), gap = ns.length > 1 ? Math.min((W - 8 - ws.reduce((a, b) => a + b, 0)) / (ns.length - 1), 26) : 0;
      let x = (W - ws.reduce((a, b) => a + b, 0) - gap * (ns.length - 1)) / 2;
      at[d] = ns.map((n, i) => {
        const c = x + ws[i] / 2, y = ys[d]; x += ws[i] + gap;
        if (d) { const p = at[d - 1][n.up]; g += `<path class="ar" style="stroke:var(--muted);stroke-width:1.3" d="M${r1(p)} ${ys[d - 1] + 13}V${y - 19}H${r1(c)}V${y - 13}"/>`; }
        box += `<rect class="sh" x="${r1(c - ws[i] / 2)}" y="${y - 13}" width="${r1(ws[i])}" height="26" rx="7"${n.st === 'bad' ? ' style="stroke:var(--red);fill:var(--red-soft)"' : ''}/>` + T(c, y + 4, n.l, 'l');
        if (n.tag) box += pill(d ? c : c + ws[i] / 2 + (tw(n.tag, 10.5) + 14) / 2 + 6, d ? y + 24 : y, n.tag, n.tt);
        return c;
      });
    });
    return g + box;
  },
  row(f) {
    const ns = f.n, cy = f.under ? 62 : 76, cx = spreadRow(ns, f.a, f.fr);
    let g = '', fx1, fx2;
    if (f.fr) {
      fx1 = cx[f.fr.f] - slotW(ns[f.fr.f]) / 2 - 12; fx2 = cx[f.fr.t] + slotW(ns[f.fr.t]) / 2 + 12;
      g += `<rect class="frame ${f.fr.st || ''}" x="${r1(fx1)}" y="26" width="${r1(fx2 - fx1)}" height="110" rx="12"/>` + T(fx1 + 4, 19, f.fr.l, 'fl') + (f.fr.foot ? T(fx2 - 4, 19, f.fr.foot, 'ff') : '');
    }
    (f.a || []).forEach((a, i) => {
      let x1 = cx[i] + halfW(ns[i]) + 6, x2 = cx[i + 1] - halfW(ns[i + 1]) - 6;
      if (f.fr && i + 1 === f.fr.f) x2 = fx1 - 4;
      if (f.fr && i === f.fr.t) x1 = fx2 + 4;
      if (ns[i + 1].st === 'hidden' || ns[i].st === 'hidden') return;
      g += arrow(x1, x2, cy, a);
    });
    ns.forEach((n, i) => g += node(n, cx[i], cy));
    if (f.chip) g += pill(W / 2, 155, f.chip, f.chipTone || '', /^[A-Z_]+$/.test(f.chip.split(' ')[0]));
    if (f.back) { const a = cx[0], b = cx[ns.length - 1]; g += `<path class="ar warn" d="M${r1(b)} ${cy + 42}C${r1(b)} ${cy + 74} ${r1(a)} ${cy + 74} ${r1(a)} ${cy + 44}M${r1(a - 5)} ${cy + 50}L${r1(a)} ${cy + 43}L${r1(a + 5)} ${cy + 50}"/><text x="${W / 2}" y="${cy + 62}" class="al warn">${esc(f.back)}</text>`; }
    if (f.under) { const ws = f.under.chips.map(c => tw(c, 10.5) + 14), tot = ws.reduce((a, b) => a + b, 0) + 8 * (ws.length - 1); let x = (W - tot) / 2; f.under.chips.forEach((c, i) => { g += pill(x + ws[i] / 2, 134, c, 'dim'); x += ws[i] + 8; }); g += T(W / 2, 160, f.under.l, 's'); }
    return g;
  },
  paper(f) {
    const x = 34, w = 150, rh = 25, y0 = 10;
    let g = `<path class="sh" d="M${x} 3h${w - 14}l14 14v150h-${w}z"/><path class="ln" d="M${x + w - 14} 3v14h14"/>`;
    f.rows.forEach((r, i) => {
      const y = y0 + i * rh, on = r === f.hl;
      const row = `<rect class="prow${on ? ' req' : ''}" x="${x + 8}" y="${y + 2}" width="${w - 16 - (i ? 0 : 12)}" height="${rh - 4}" rx="6"/><text x="${x + 17}" y="${y + 16}" class="prt${on ? ' req' : ''}">${esc(r)}</text>`;
      g += tipWrap(r, row, [x + 6, y, w - 12, rh]);
      if (on) g += `<path class="ar" d="M${x + w - 6} ${y + 12.5}H${x + w + 10}"/>` + pill(x + w + 12 + (tw(f.badge, 10.5) + 14) / 2, y + 12.5, f.badge, 'ok');
    });
    return g;
  },
  // 템플릿 몇 줄. 같은 이름(f.name)이 나오는 두 줄을 잇고, 오른쪽에 한마디씩 붙인다.
  tpl(f) {
    const bx = 6, bw = f.bw || 196, lh = 22, y0 = 27, cw = 6, X = (ind, col) => bx + 18 + ind * 12 + col * cw;
    let g = `<g class="codebox"><rect x="${bx}" y="8" width="${bw}" height="${lh * f.lines.length + 12}" rx="8"/>`, at = [];
    f.lines.forEach(([ind, s], i) => {
      const y = y0 + i * lh, k = s.indexOf(f.name), x = X(ind, 0);
      if (k >= 0) { at.push([X(ind, k), y, x]); g += `<rect class="nm2" x="${X(ind, k) - 3}" y="${y - 11.5}" width="${f.name.length * cw + 6}" height="16" rx="4"/>`; }
      const tk = TIPS && [...TIPS.keys()].find(t => s.includes(t)), tx = tk ? X(ind, s.indexOf(tk)) : 0; // 코드 줄 안의 낱말에 붙인 뜻
      const line = `<text x="${x}" y="${y}" style="font-size:10px" textLength="${s.length * cw}"${k < 0 && !tk && !(f.lit || []).includes(i) && !f.notes.some(n => n[0] === i) ? ' class="dimc"' : ''}>${k >= 0 ? esc(s.slice(0, k)) + `<tspan class="nmt">${esc(f.name)}</tspan>` + esc(s.slice(k + f.name.length)) : esc(s)}</text>`;
      g += tk ? tipWrap(tk, line, [tx - 5, y - 16.5, tk.length * cw + 10, 26], [tx, tx + tk.length * cw, y + 3.4]) : line;
    });
    if (at.length === 2) { const [a, b] = at, lx = bx + 9; g += `<path class="cwire" d="M${b[2] - 4} ${b[1] - 3.5}H${lx}V${a[1] - 3.5}H${a[2] - 5}M${a[2] - 10} ${a[1] - 7.5}l5 4-5 4"/>`; }
    g += '</g>';
    f.notes.forEach(([i, t, tone, mono]) => {
      const y = y0 + i * lh - 3.5, [ind, s] = f.lines[i], ex = X(ind, s.length) + 5, pw = tw(t, mono ? 9.5 : 10.5, mono) + 14, cx = Math.min(W - 4 - pw / 2, (bx + bw + W) / 2 + 2);
      g += `<path class="lead" d="M${ex} ${y}H${r1(cx - pw / 2 - 2)}"/>` + pill(cx, y, t, tone, mono);
    });
    return g;
  },
  // 같은 리소스에 함수 둘을 나란히
  fn2(f) {
    const vx = 216, vw = 98, cw = 6;
    let g = T(W / 2, 18, f.head, 'l');
    f.rows.forEach((r, i) => {
      const y = 50 + i * 60, full = r.code + (r.attr || ''), bw = full.length * cw + 16, x = 6;
      g += `<g class="codebox"><rect x="${x}" y="${y - 14}" width="${bw}" height="28" rx="7"/><text x="${x + 8}" y="${y + 3.5}" style="font-size:10px" textLength="${full.length * cw}">${esc(r.code)}${r.attr ? `<tspan class="nmt">${esc(r.attr)}</tspan>` : ''}</text></g>`;
      g += arrow(x + bw + 5, vx - 5, y, {});
      g += `<rect class="hl" x="${vx}" y="${y - 14}" width="${vw}" height="28" rx="8"/><text x="${vx + vw / 2}" y="${y + 4}" text-anchor="middle" class="m" style="font-size:11px;font-weight:800">${esc(r.val)}</text>` + T(vx + vw / 2, y + 28, r.s, 's');
      if (r.attr) { const ax = x + 8 + r.code.length * cw, aw = r.attr.length * cw; g += `<path class="ar" style="stroke-width:1.3" d="M${ax} ${y + 17}v4h${aw}v-4"/><text x="${ax + aw / 2}" y="${y + 34}" class="al">${esc(r.call)}</text>`; }
    });
    return g;
  },
  fn(f) {
    const cw = tw(f.code, 11, 1) + 26, vw = Math.max(tw(f.val, 12, 1) + 28, 90);
    return `<g class="codebox"><rect x="${r1(W / 2 - cw / 2)}" y="16" width="${r1(cw)}" height="30" rx="8"/><text x="${W / 2}" y="35" text-anchor="middle">${esc(f.code)}</text></g>`
      + `<path class="ar" d="M${W / 2} 52V88M${W / 2 - 5} 82L${W / 2} 89L${W / 2 + 5} 82"/>` + `<text x="${W / 2 + 10}" y="73" class="al" style="text-anchor:start">${esc(f.al)}</text>`
      + `<rect class="hl" x="${r1(W / 2 - vw / 2)}" y="94" width="${r1(vw)}" height="32" rx="9"/><text x="${W / 2}" y="114.500" text-anchor="middle" class="m" style="font-size:12px;font-weight:800">${esc(f.val)}</text>` + T(W / 2, 146, f.s, 's');
  },
  map(f) {
    const [k, v] = f.rows[f.sel], tx = 112, twd = 112, ty = 34, rh = 26;
    let g = pill(52, ty + 26 + f.sel * rh + 13, `${f.key} = ${k}`, '', 1);
    g += `<rect class="panel" x="${tx}" y="${ty}" width="${twd}" height="${26 + f.rows.length * rh}" rx="8"/>` + T(tx + 10, ty + 17, f.name, 'pt m');
    f.rows.forEach((r, i) => {
      const y = ty + 26 + i * rh, on = i === f.sel;
      if (on) g += `<rect class="hl" x="${tx + 5}" y="${y + 2}" width="${twd - 10}" height="${rh - 5}" rx="5"/>`;
      g += `<text x="${tx + 12}" y="${y + 17}" class="m" style="font-size:10.500px;${on ? 'font-weight:800' : 'opacity:.55'}">${esc(r[0])}</text><text x="${tx + twd - 12}" y="${y + 17}" text-anchor="end" class="m" style="font-size:10.500px;${on ? 'font-weight:800' : 'opacity:.55'}">${esc(r[1])}</text>`;
    });
    const y = ty + 26 + f.sel * rh + 13;
    g += arrow(90, tx - 4, y, {}) + arrow(tx + twd + 4, 252, y, {}) + pill(284, y, v, 'ok', 1);
    g += T(tx + twd / 2, ty + 26 + f.rows.length * rh + 22, '이름으로 값 찾기', 's');
    return g;
  },
  cond(f) {
    const y = 72;
    let g = pill(50, y, f.inp, '', 1) + arrow(92, 118, y, {});
    g += `<path class="sh" d="M146 ${y - 26}l26 26-26 26-26-26z" style="fill:var(--st-soft);stroke:var(--st)"/><text x="146" y="${y + 5}" text-anchor="middle" style="font-size:15px;font-weight:800">?</text>` + T(146, y + 44, f.q, 'l m');
    g += arrow(176, 236, y, { l: f.yes ? '네' : '아니요', st: f.yes ? 'ok' : 'hide' });
    g += node(f.res, 266, y);
    return g;
  },
  rows3(f) {
    let g = '';
    f.rows.forEach((r, i) => {
      const y = 32 + i * 53, px = r.mono ? 9.5 : 10.5, w = tw(r.c, px, r.mono) + 14;
      g += `<g transform="translate(30 ${y}) scale(.82)">${IC[r.i]({})}</g>` + `<text x="54" y="${y + 4}" class="l" style="text-anchor:start">${esc(r.l)}</text>` + pill(308 - w / 2, y, r.c, r.t, r.mono);
      if (i) g += `<path class="ar hide" d="M12 ${y - 26}H308"/>`;
    });
    return g;
  },
  fan(f) {
    const top = f.top, bot = f.bottom, ty = top[0].i === 'box' ? 30 : 32, by = bot[0].i === 'box' ? 124 : f.wrap ? 103 : 106;
    const tx = top.length > 1 ? spread(top, 18) : [W / 2], bx = bot.length > 1 ? spread(bot, f.wrap ? 84 : 22) : [W / 2];
    let g = '';
    if (f.wrap) { const a = bx[0] - 44, b = bx[bx.length - 1] + 44; g += `<rect class="frame" x="${r1(a)}" y="72" width="${r1(b - a)}" height="80" rx="12"/>` + T(a + 4, 67, f.wrap.l, 'fl') + T(b - 4, 165, f.wrap.foot, 'ff'); } // 틀은 아래 이름표까지 감싼다
    const y1 = ty + (top[0].i === 'box' ? 17 : 22), y2 = by - (bot[0].i === 'box' ? 18 : f.wrap ? 25 : 22);
    const pairs = top.length === 1 ? bx.map(b => [tx[0], b]) : tx.map((t, i) => [t, bx[0] + (i - (tx.length - 1) / 2) * 34]);
    pairs.forEach(([a, b]) => { if (f.up) { const an = Math.atan2(y1 - y2, a - b), e = a + (b - a) * .1, ey = y1 + (y2 - y1) * .1, c1 = 7 * Math.cos(an), s1 = 7 * Math.sin(an), n1 = 4 * Math.sin(an), n2 = -4 * Math.cos(an); g += `<path class="ar" d="M${r1(b)} ${y2}L${r1(e)} ${r1(ey)}M${r1(e - c1 + n1)} ${r1(ey - s1 + n2)}L${r1(e)} ${r1(ey)}L${r1(e - c1 - n1)} ${r1(ey - s1 - n2)}"/>`; return; } const ang = Math.atan2(y2 - y1, b - a), hx = b - 7 * Math.cos(ang), hy = y2 - 7 * Math.sin(ang), nx = 4 * Math.sin(ang), ny = -4 * Math.cos(ang); g += `<path class="ar" d="M${r1(a)} ${y1}L${r1(b)} ${y2}M${r1(hx + nx)} ${r1(hy + ny)}L${r1(b)} ${y2}L${r1(hx - nx)} ${r1(hy - ny)}"/>`; });
    if (f.al) g += `<text x="${r1(f.up || f.wrap ? W / 2 + 34 : W / 2 + (bx[bx.length - 1] - W / 2) / 2 + 12)}" y="${(y1 + y2) / 2 - 4}" class="al" style="text-anchor:start">${esc(f.al)}</text>`;
    top.forEach((n, i) => { if (n.i === 'box') g += node(n, tx[i], ty); else { g += node({ ...n, l: '', s: '' }, tx[i], ty) + `<text x="${r1(tx[i] + 22)}" y="${ty + 4}" class="l" style="text-anchor:start">${esc(n.l)}</text>`; } });
    bot.forEach((n, i) => g += node(n, bx[i], by));
    return g;
  },
  link(f) {
    const ax = 84, bx = 236, y = 80;
    let g = '';
    if (f.one) g += `<rect class="zone" x="10" y="14" width="300" height="126" rx="12"/>` + T(W / 2, 157, f.one, 's');
    if (f.zone) g += `<rect class="zone" x="10" y="14" width="144" height="126" rx="12"/><rect class="zone" x="166" y="14" width="144" height="126" rx="12"/>` + T(82, 157, f.zone[0], 's') + T(238, 157, f.zone[1], 's');
    if (f.line === 'thick') g += `<path class="wire" d="M${ax + 24} ${y}H${bx - 24}"/>`;
    if (f.line === 'copy') g += arrow(ax + 26, bx - 26, y, { st: 'ok' }) + (f.cl ? pill((ax + bx) / 2, y - 19, f.cl, 'ok') : '');
    if (f.line === 'nocopy') g += arrow(ax + 26, bx - 26, y, { st: 'bad' }) + (f.cl ? pill((ax + bx) / 2, y - 19, f.cl, 'bad') : '');
    if (f.line === 'thick' && f.cl) g += pill((ax + bx) / 2, y - 19, f.cl, 'ok');
    if (f.line === 'thin') g += `<path class="wire thin" d="M${ax + 24} ${y}H${bx - 24}"/>`;
    if (f.ll) g += `<text x="${W / 2}" y="${y - 9}" class="al ok">${esc(f.ll)}</text>`;
    const mono = t => /^[A-Z][A-Za-z]+$/.test(t || '');
    g += node({ i: f.lf.i || f.ic || 'stk', full: f.lf.full, st: f.lf.st, s: f.lf.s, l: f.lf.l, tag: f.lf.tag, tt: f.lf.tt, mono: mono(f.lf.tag) }, ax, y) + node({ i: f.rt.i || f.ic || 'stk', full: f.rt.full, st: f.rt.st, s: f.rt.s, l: f.rt.l, tag: f.rt.tag, tt: f.rt.tt, mono: mono(f.rt.tag) }, bx, y);
    if (f.lf.lock) g += lockMark(ax + 19, y - 17);
    return g;
  },
  // 버킷 하나와 그 안의 파일(키)
  bkt(f) {
    const x = 42, w = 236;
    let g = `<path class="sh" d="M${x} 34h${w}l-12 122a8 8 0 0 1-8 7h${-(w - 40)}a8 8 0 0 1-8-7z"/><ellipse class="sh" cx="${W / 2}" cy="34" rx="${w / 2}" ry="9"/>` + pill(W / 2, 15, f.name, '', 1);
    f.rows.forEach((r, i) => {
      const y = 68 + i * 34, kw = tw(r.k, 11, 1), bw = kw + 52, bx = W / 2 - bw / 2;
      const row = `<rect class="prow" x="${r1(bx)}" y="${y - 14}" width="${r1(bw)}" height="28" rx="8"/><g transform="translate(${r1(bx + 20)} ${y}) scale(.56)">${IC[r.i]({})}</g><text x="${r1(bx + 38)}" y="${y + 4}" class="m" style="font-size:11px;font-weight:700">${esc(r.k)}</text>`;
      g += tipWrap(r.k, row, [bx - 2, y - 16, bw + 4, 32]);
    });
    return g;
  },
  // 가용 영역 셋(또는 하나)에 둔 파일
  zones(f) {
    const n = 3, w = 92, gap = 10, x0 = (W - n * w - (n - 1) * gap) / 2;
    let g = `<rect class="frame" x="${x0 - 8}" y="24" width="${W - 2 * x0 + 16}" height="118" rx="12"/>` + T(x0 - 4, 17, f.region || '리전', 'fl');
    f.z.forEach((z, i) => {
      const x = x0 + i * (w + gap), cx = x + w / 2, dead = z.st === 'dead';
      g += `<g${z.st === 'none' ? ' opacity=".38"' : ''}><rect class="zone" x="${x}" y="34" width="${w}" height="98" rx="10"${dead ? ' style="stroke:var(--red);fill:var(--red-soft)"' : ''}/></g>` + T(cx, 52, z.l, 's');
      if (z.has) g += `<g class="n-${dead ? 'gone' : 'keep'}" transform="translate(${cx} 86)">${IC[f.ic || 'vid']({})}${dead ? '<path class="x" d="M-11-11l22 22M11-11l-22 22"/>' : ''}</g>` + T(cx, 122, dead ? '사라짐' : '그대로', 's');
      else g += T(cx, 90, '두지 않음', 's');
    });
    if (f.foot) g += T(W / 2, 160, f.foot, 'l');
    return g;
  },
  // 큰 파일을 조각으로. up = 올리기, down = 읽기
  parts(f) {
    const y = 66, cw = 30, n = 4, x0 = 92;
    let g = node(f.from, 40, y) + node(f.to, 280, y);
    for (let i = 0; i < n; i++) { const x = x0 + i * (cw + 5), bad = f.bad === i; g += `<rect x="${x}" y="${y - 13}" width="${cw}" height="26" rx="6" style="fill:${bad ? 'var(--red-soft)' : 'var(--teal-soft)'};stroke:${bad ? 'var(--red)' : 'var(--teal)'};stroke-width:1.6"/><text x="${x + cw / 2}" y="${y + 4}" text-anchor="middle" style="font-size:11.500px;font-weight:800;fill:${bad ? 'var(--red)' : 'var(--teal)'}">${bad ? '!' : i + 1}</text>`; }
    g += `<path class="ar" d="M${x0 + n * (cw + 5) - 1} ${y}H254M248 ${y - 4.5}L254 ${y}L248 ${y + 4.5}"/>`;
    if (f.bad != null) { const x = x0 + f.bad * (cw + 5) + cw / 2; g += `<path class="ar bad" d="M${x} ${y + 18}V${y + 42}M${x - 4.5} ${y + 24}L${x} ${y + 17}L${x + 4.5} ${y + 24}"/>` + pill(x, y + 56, f.retry, 'bad'); }
    else if (f.note) g += pill(x0 + 2 * (cw + 5) - 2, y + 50, f.note, 'ok');
    return g;
  },
  // 버전이 쌓인 더미. 맨 위가 열면 나오는 것.
  stack(f) {
    const x = 104, w = 124, h = 30, gap = 8, n = f.items.length, y0 = 88 - (n * h + (n - 1) * gap) / 2;
    const a0 = y0 + Math.max(0, f.items.findIndex(t => t.st !== 'gone')) * (h + gap); let g = `<path class="ar" d="M${x - 8} ${a0 + h / 2}H${x - 26}M${x - 20} ${a0 + h / 2 - 4.5}L${x - 26} ${a0 + h / 2}L${x - 20} ${a0 + h / 2 + 4.5}"/>` + T(40, a0 + h / 2 - 2, '열면', 's') + `<text x="40" y="${a0 + h / 2 + 13}" class="l">${esc(f.see)}</text>`;
    f.items.forEach((t, i) => {
      const y = y0 + i * (h + gap), C = { top: ['var(--card-bg)', 'var(--ink)'], old: ['var(--card-bg)', 'var(--muted)'], bad: ['var(--red-soft)', 'var(--red)'], mark: ['var(--amber-soft)', 'var(--amber)'], ok: ['var(--teal-soft)', 'var(--teal)'], gone: ['none', 'var(--red)'] }[t.st || 'old'];
      const body = `<g${t.st === 'gone' ? ' opacity=".55"' : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" style="fill:${C[0]};stroke:${C[1]};stroke-width:1.7${t.st === 'gone' || t.st === 'mark' ? ';stroke-dasharray:4 3' : ''}"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" class="l"${t.st === 'gone' ? ' style="text-decoration:line-through"' : ''}>${esc(t.l)}</text></g>`;
      g += tipWrap(t.l, body, [x - 2, y - 2, w + 4, h + 4]);
      if (t.r) g += T(x + w + 42, y + h / 2 + 4, t.r, 's');
    });
    return g;
  },
  // 날짜가 지나면 내려가는 계단
  stair(f) {
    const n = f.steps.length, w = 88, dx = (W - 24 - w) / (n - 1), dy = n > 3 ? 38 : n > 2 ? 44 : 60;
    let g = '';
    f.steps.forEach((s, i) => {
      const x = 12 + i * dx, y = 20 + i * dy, body = `<rect class="${s.st === 'gone' ? 'zone' : 'sh'}" x="${r1(x)}" y="${y}" width="${w}" height="30" rx="8"${s.st === 'gone' ? ' style="stroke:var(--red)"' : ''}/><text x="${r1(x + w / 2)}" y="${y + 19}" class="l"${s.st === 'gone' ? ' style="fill:var(--red)"' : ''}>${esc(s.l)}</text>`;
      g += tipWrap(s.l, body, [x - 2, y - 2, w + 4, 34]);
      if (i < n - 1) { const X = x + dx + w / 2; g += `<path class="ar" d="M${r1(x + w + 4)} ${y + 15}H${r1(X)}V${y + dy - 5}M${r1(X - 4.5)} ${y + dy - 11}L${r1(X)} ${y + dy - 4}L${r1(X + 4.500)} ${y + dy - 11}"/>` + (X + 8 + tw(f.steps[i + 1].d, 10.5) > W - 6 ? `<text x="${W - 6}" y="${y + 7}" class="al" style="text-anchor:end">${esc(f.steps[i + 1].d)}</text>` : `<text x="${r1(X + 8)}" y="${y + 9}" class="al" style="text-anchor:start">${esc(f.steps[i + 1].d)}</text>`); }
    });
    if (f.back) g += `<path class="ar ok dashed" d="M${12 + (n - 1) * dx - 6} ${20 + (n - 1) * dy + 15}H${12 + w / 2}V58M${12 + w / 2 - 4.5} 65L${12 + w / 2} 57L${12 + w / 2 + 4.5} 65"/><text x="${12 + w / 2 + 8}" y="${20 + (n - 1) * dy + 31}" class="al ok" style="text-anchor:start">${esc(f.back)}</text>`;
    return g;
  },
  // 등급마다 보관료와 꺼내는 값의 크기 견주기 (크고 작은 순서만. 실제 비율이 아니다)
  bars(f) {
    const x = 104, w = 196;
    let g = `<rect x="${x}" y="9" width="11" height="11" rx="3" style="fill:var(--st)"/>` + `<text x="${x + 16}" y="18.500" class="s" style="text-anchor:start">보관료</text><rect x="${x + 76}" y="9" width="11" height="11" rx="3" style="fill:var(--muted)"/><text x="${x + 92}" y="18.500" class="s" style="text-anchor:start">꺼내는 값</text>`;
    f.rows.forEach((r, i) => { const y = 34 + i * 45; g += T(x - 10, y + 17, r.l, 'rl') + `<rect x="${x}" y="${y}" width="${r1(w * r.a)}" height="12" rx="4" style="fill:var(--st)"/>` + (r.b ? `<rect x="${x}" y="${y + 15}" width="${r1(w * r.b)}" height="12" rx="4" style="fill:var(--muted)"/>` : `<text x="${x}" y="${y + 25}" class="s" style="text-anchor:start">없음</text>`); });
    return g;
  },
  // 청구서. 줄을 누르면 무엇에 내는 돈인지 나온다.
  bill(f) {
    const x = 62, w = 196, rh = 31;
    let g = `<path class="sh" d="M${x} 5h${w}v${f.rows.length * rh + 29}l-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6-9.800 6-9.800-6z"/>` + T(W / 2, 22, f.t, 'l');
    f.rows.forEach((r, i) => { const y = 30 + i * rh; g += tipWrap(r.l, `<rect class="prow" x="${x + 10}" y="${y}" width="${w - 20}" height="${rh - 5}" rx="7"/><g transform="translate(${x + 26} ${y + 13}) scale(.48)">${IC[r.i]({})}</g><text x="${x + 44}" y="${y + 17}" style="font-size:12px;font-weight:700">${esc(r.l)}</text>`, [x + 8, y - 2, w - 16, rh - 1]); });
    return g;
  },
  time(f) {
    const x0 = 72, x1 = 302, span = x1 - x0, ys = [62, 104];
    let g = `<path class="ar hide" d="M${x0} 136H${x1}M${x1 - 6} 131.500L${x1} 136L${x1 - 6} 140.500"/><text x="${x1}" y="152" class="s" style="text-anchor:end">시간</text>`;
    f.rows.forEach((r, i) => {
      const y = ys[i], a = x0 + r.f * span, b = x0 + r.t * span;
      g += T(x0 - 10, y + 4, r.l, 'rl') + `<rect class="track" x="${x0}" y="${y - 10}" width="${span}" height="20" rx="6"/><rect class="bar ${r.st || ''}" x="${r1(a)}" y="${y - 10}" width="${r1(b - a)}" height="20" rx="6"/>`;
      if (r.tag) g += `<text x="${r1((a + b) / 2)}" y="${y + 3.6}" class="bt${/^[a-z-]+$/.test(r.tag) ? ' m' : ''}">${esc(r.tag)}</text>`;
    });
    if (f.note) g += `<path class="ar dashed" d="M${x0} 40V122"/>` + pill(x0 + 26, 34, f.note, 'warn');
    if (f.link) { const xe = x0 + f.rows[0].t * span, xs = x0 + f.rows[1].f * span + 2; g += `<path class="ar" d="M${r1(xe)} ${ys[0]}H${r1(xs + 6)}V${ys[1] - 14}M${r1(xs + 1.5)} ${ys[1] - 19}L${r1(xs + 6)} ${ys[1] - 12.5}L${r1(xs + 10.5)} ${ys[1] - 19}"/>` + pill(xs + 6 + (tw(f.link, 9.5, 1) + 14) / 2 + 10, 34, f.link, 'ok', 1) + `<path class="ar ok dashed" d="M${r1(xs + 6)} 43V52"/>`; }
    if (f.mark) { const x = x0 + f.mark.x * span, mono = /^[A-Z_]+$/.test(f.mark.l), w = tw(f.mark.l, mono ? 9.5 : 10.5, mono) + 14, cx = Math.min(Math.max(x, x0 + w / 2 - 40), x1 - w / 2 + 6); g += `<path class="ar ${f.mark.st} dashed" d="M${r1(x)} 34V126"/>` + pill(cx, 25, f.mark.l, f.mark.st, mono); }
    return g;
  },
};
function figure(c, label) {
  const spec = c.fig.st ? c.fig.st[ui.fs] || c.fig.st[0] : c.fig, tips = c.tips || null;
  let on = null;
  if (tips) { // 먼저 한 번 그려서 이 그림에 나온 글자를 알아낸다
    TIPS = tips; TIPON = null; TIPN = 0; TIPSEEN = []; FIG[spec.k](spec);
    on = TIPSEEN.includes(ui.tip) ? ui.tip : TIPSEEN.includes(c.tip0) ? c.tip0 : TIPSEEN[0] || null;
    TIPON = on; TIPN = 0; TIPSEEN = []; ui.tip = on;
  }
  const svg = FIG[spec.k](spec); TIPS = null;
  const seg = c.fig.st ? `<div class="seg" role="group" aria-label="그림 바꾸기">${c.fig.st.map((s, i) => `<button type="button" data-fs="${i}" data-fk="fs-${i}" aria-pressed="${i === (ui.fs || 0)}">${esc(s.b)}</button>`).join('')}</div>` : '';
  const notes = tips ? `<p class="tiphint">${esc(c.tipHint || '점선 밑줄 글자를 눌러 보세요.')}</p><div class="tips" aria-live="polite">${[...tips].map(([k, v]) => `<p class="termnote${k === on && !ui.term && !ui.eg ? ' on' : ''}" data-tn="${esc(k)}"${k === on && !ui.term && !ui.eg ? '' : ' aria-hidden="true"'}><b>${esc(v.l || k)}</b>${code(v.d)}${v.ex ? `<code class="ex">${esc(v.ex)}</code>` : ''}</p>`).join('')}</div>` : '';
  return { html: `<div class="fig"><svg viewBox="0 0 ${W} ${H}" role="${tips ? 'group' : 'img'}" aria-label="${esc(label + (c.fig.st ? ' · ' + spec.b : ''))} 그림">${svg}</svg></div>${seg}${notes}`, more: spec.m || c.more || '' };
}

/* ── 화면 */
let ui = {}, lastOrder = -1, cur = '';
const nav = (prev, next) => `<footer class="nav"><a class="btn" data-prev href="#/${prev == null ? '' : prev}">${prev == null ? '지도' : '이전'}</a>${next == null ? '' : `<a class="btn primary" data-next href="#/${next}">다음</a>`}</footer>`;
const topBar = (st, html) => `<header class="top"${st ? ` data-st="${st}"` : ''}><a class="home" href="#/" aria-label="지도로 돌아가기"><span aria-hidden="true">‹</span> 지도</a><div class="where">${html}</div></header>`;

function viewHome() {
  const { t, d } = totals(), seenAny = d.c + d.p + d.r > 0, pos = S.pos && (SEQ.includes(S.pos) || S.pos.startsWith('again/')) ? S.pos : '';
  let where = '';
  if (pos) { const p = pos.split('/'); const b = p[0] === 'b' && D.bundles.find(x => x.id === p[1]); where = pos === 'done' ? '끝까지 봤어요' : b ? `${stageOf(b.s).name} · ${b.name}` : stageOf(p[1]) ? stageOf(p[1]).name : ''; }
  const map = D.stages.map((s, i) => {
    const bs = bundlesOf(s.id), full = bs.filter(b => doneIn(b) === b.items.length).length;
    return `<li data-st="${s.id}"><a href="#/s/${s.id}"><span class="no">${i + 1}</span><b>${esc(s.name)}</b><span class="q">${esc(s.q)}</span><span class="bd" role="img" aria-label="묶음 ${bs.length}개 가운데 ${full}개를 다 봤어요">${bs.map(b => `<i class="${doneIn(b) === b.items.length ? 'all' : doneIn(b) ? 'part' : ''}"></i>`).join('')}</span></a></li>`;
  }).join('');
  const menu = ui.menu ? `<div class="menu" role="group" aria-label="메뉴">${ui.ask ? `<p class="ask">본 기록을 지우고 처음부터 볼까요?</p><div class="row"><button type="button" class="danger" data-reset data-fk="reset">지우기</button><button type="button" data-cancel data-fk="cancel">그대로 두기</button></div>` : `<a href="#/labs">실습 목록</a><button type="button" data-ask data-fk="ask">처음부터</button>`}</div>` : '';
  return { view: 'home', title: 'IAM 한눈에', html: `<main id="main"><div class="homewrap in-fade">
    <header><p class="kicker"><span class="badge">정리</span> SAA · 섹션 2</p><h1 tabindex="-1">IAM과 다중 계정 한눈에</h1><p class="lead">${esc(D.intro.lead)}</p></header>
    <ol class="map" aria-label="다섯 단계">${map}</ol>
    <div class="cta"><a class="btn primary" data-start href="#/${pos || SEQ[0]}">${pos ? '이어서 하기' : '시작하기'}</a>${pos ? `<p class="resume">${esc(where)}</p>` : ''}</div>
    <div class="mini"><a href="#/exam/needs">시험 직전</a><button type="button" data-menu data-fk="menu" aria-expanded="${!!ui.menu}">메뉴</button>${menu}</div>
    ${storeOK ? '' : '<p class="warnline">이 브라우저는 저장이 막혀 있어요. 본 기록은 이 탭에서만 남아요.</p>'}
  </div></main>` };
}
function viewStage(id) {
  const s = stageOf(id), i = D.stages.indexOf(s), bs = bundlesOf(id);
  const list = bs.map((b, j) => { const n = k => b.items.filter(x => x[0] === k).length, dn = doneIn(b); return `<li><a href="#/b/${b.id}/1" class="${dn === b.items.length ? 'all' : ''}"><span class="no">${j + 1}</span><b>${esc(b.name)}</b><span class="meta">개념 ${n('c')}${n('p') ? ' · 짝 ' + n('p') : ''}${n('r') ? ' · 떠올리기 ' + n('r') : ''}</span><span class="pg">${dn ? `본 것 ${dn}/${b.items.length}` : ''}</span></a></li>`; }).join('');
  return { view: 'flow', st: id, title: s.name, top: topBar(id, `<b>${esc(s.name)}</b> 단계 ${i + 1}/${D.stages.length}`), dots: '',
    card: `<article class="card stage" data-st="${id}"><p class="kicker"><i class="tick"></i>단계 ${i + 1}/${D.stages.length} · 묶음 ${bs.length}개</p><h1 tabindex="-1">${esc(s.name)}</h1><p class="stageq">${esc(s.q)}</p><p class="one">${esc(s.line)}</p><ol class="blist">${list}</ol></article>` };
}
function bundleTop(b, n) {
  const s = stageOf(b.s), bs = bundlesOf(b.s), bi = bs.indexOf(b), tot = b.items.length + 1;
  const dots = `<div class="dots" data-st="${b.s}" role="img" aria-label="이 묶음 ${tot}개 화면 가운데 ${n}번째">${b.items.map((it, i) => `<i class="${i + 1 === n ? 'now' : S.seen[key(it)] ? 'seen' : ''}"></i>`).join('')}<i class="end${n === tot ? ' now' : ''}"></i></div>`;
  return { top: topBar(b.s, `<b>${esc(s.name)}</b> 묶음 ${bi + 1}/${bs.length} · ${esc(b.name)}`), dots };
}
function cardConcept(ci, st, kick) {
  const c = D.concepts[ci], used = new Set(c.nou || []), fg = figure(c, plain(c.t));
  const body = `<p class="one">${rich(c.one, used, c.terms)}</p>${fg.more ? `<p class="more">${rich(fg.more, used, c.terms)}</p>` : ''}`;
  const ctx = rich(c.ctx, used, c.terms), egb = c.eg ? esc(c.eg.b || '예를 들면') : '';
  const btn = c.eg ? `<button type="button" class="egbtn" data-eg data-fk="eg" aria-expanded="${!!ui.eg}">${egb}</button>` : '';
  // 펼친 풀이는 카드를 늘리지 않게 그림 아래의 풀이 칸에 바꿔 넣는다. 그 칸이 없는 카드는 맨 아래에 붙인다.
  const note = ui.eg && c.eg ? `<p class="${c.tips ? 'termnote on' : 'eg'} xnote" role="note">${c.tips ? `<b>${egb}</b>` : ''}${rich(c.eg.t, used, c.terms)}</p>` : termNote().replace('xnote', c.tips ? 'on xnote' : 'xnote');
  const fig = c.tips && note ? fg.html.replace(/<\/div>$/, () => note + '</div>') : fg.html;
  return `<article class="card concept" data-st="${st}"><p class="kicker"><i class="tick"></i>${kick}${c.ex ? `<span class="ex">시험에서는 <b>${esc(c.ex)}</b></span>` : ''}</p><h1 tabindex="-1">${code(c.t)}</h1><p class="ctx">${ctx}</p>${fig}${body}${btn}${c.tips ? '' : note}</article>`;
}
function cardPair(pi, st) {
  const p = D.pairs[pi], sel = ui.pc, o = sel != null ? p.opts[sel] : null, used = new Set();
  const names = p.names.map((n, i) => `<div class="nm ${o ? (o.pick.includes(i) ? 'hit' : 'miss') : ''}">${code(n)}</div>`).join('');
  const conds = p.opts.map((x, i) => `<button type="button" class="cond" data-cond="${i}" data-fk="cond-${i}" aria-pressed="${i === sel}">${esc(x.c)}</button>`).join('');
  const why = o ? `${o.pick.length ? `<b>${o.pick.map(i => code(p.names[i])).join(' + ')}</b> · ` : ''}${rich(o.why, used)}` : '';
  return `<article class="card pair" data-st="${st}"><p class="kicker"><i class="tick"></i>헷갈리는 짝</p><h1 tabindex="-1">이럴 때는 어느 쪽일까요?</h1><div class="names">${names}</div><p class="hint">${o ? '다른 경우도 눌러 보세요.' : '먼저 짐작하고, 경우를 눌러 확인해 보세요.'}</p><div class="conds">${conds}</div><p class="why" aria-live="polite">${why}</p>${termNote()}</article>`;
}
function cardRecall(ri, st, kick) {
  const r = D.recall[ri], used = new Set(), open = !!ui.open, ag = S.again['r' + ri], lab = labOf(r.lab), rated = ui.rated || (ag ? 'again' : '');
  const body = open
    ? `<ul class="ans">${r.a.map(a => `<li>${rich(a, used)}</li>`).join('')}</ul><div class="rate" role="group" aria-label="어땠나요?"><button type="button" data-rate="ok" data-fk="rate-ok" aria-pressed="${rated === 'ok'}">알겠어요</button><button type="button" data-rate="again" data-fk="rate-again" aria-pressed="${rated === 'again'}">다시 볼래요</button></div>${rated === 'again' && (!kick.startsWith('다시') || (lab && D.labsLive)) ? `<p class="note">${kick.startsWith('다시') ? '' : '이 단계 끝에서 한 번 더 나와요. '}${lab && D.labsLive ? labA(r.lab, '실습에서 다시 보기: ' + esc(lab.title) + ' ↗') : ''}</p>` : ''}`
    : `<p class="hint">먼저 머릿속으로 답해 보세요. 건너뛰어도 돼요.</p><button type="button" class="reveal" data-open data-fk="open">답 보기</button>`;
  return `<article class="card recall" data-st="${st}"><p class="kicker"><i class="tick"></i>${kick}${ag && !open ? ' · 다시 볼 것' : ''}</p><h1 tabindex="-1">${rich(r.q, used)}</h1>${body}${termNote()}</article>`;
}
function viewItem(bid, n) {
  const b = D.bundles.find(x => x.id === bid); if (!b) return null;
  const tot = b.items.length + 1, bt = bundleTop(b, n === 'end' ? tot : +n);
  if (n === 'end') {
    const bs = bundlesOf(b.s), bi = bs.indexOf(b), lab = labOf(b.lab), nx = nextOf(`b/${bid}/end`), np = nx.split('/');
    const up = np[0] === 'again' ? `다음 · <b>다시 볼 것 ${stageRecalls(b.s).filter(i => S.again['r' + i]).length}개</b>` : np[0] === 'b' ? `다음 묶음 · <b>${esc(D.bundles.find(x => x.id === np[1]).name)}</b>` : np[0] === 's' ? `다음 단계 · <b>${esc(stageOf(np[1]).name)}</b>` : '다음 · <b>마무리</b>';
    const did = b.items.filter(it => it[0] === 'c').map(it => `<li class="${S.seen[key(it)] ? 'seen' : ''}">${esc(plain(D.concepts[it[1]].t))}</li>`).join('');
    return { view: 'flow', st: b.s, title: b.name + ' 마무리', ...bt,
      card: `<article class="card wrap" data-st="${b.s}"><p class="kicker"><i class="tick"></i>${esc(stageOf(b.s).name)} · 묶음 ${bi + 1}/${bs.length}</p><h1 tabindex="-1">여기까지 했어요</h1><ul class="did" aria-label="이 묶음의 개념">${did}</ul>${lab ? labA(b.lab, `<small>${lab.kind === '카드' ? '눌러 볼 카드' : '직접 해 볼 실습'}</small><b>${esc(lab.title)}</b>${b.see ? `<em>${code(b.see)}</em>` : ''}<span>${D.labsLive ? '새 탭에서 열려요. 끝나면 이 탭으로 돌아오세요 ↗' : '아직 만드는 중이에요. 다 되면 여기서 열려요.'}</span>`, 'labcard') : ''}<p class="upnext">${up}</p></article>` };
  }
  const it = b.items[+n - 1]; if (!it) return null;
  const kinds = b.items.filter(x => x[0] === it[0]), ki = kinds.indexOf(it) + 1;
  if (it[0] !== 'r' && !S.seen[key(it)]) { S.seen[key(it)] = 1; }
  const card = it[0] === 'c' ? cardConcept(it[1], b.s, `개념 ${ki}/${kinds.length}`) : it[0] === 'p' ? cardPair(it[1], b.s) : cardRecall(it[1], b.s, '떠올리기');
  const title = it[0] === 'c' ? plain(D.concepts[it[1]].t) : it[0] === 'p' ? '헷갈리는 짝' : '떠올리기';
  return { view: 'flow', st: b.s, title, ...bundleTop(b, +n), card, recall: it[0] === 'r' ? it[1] : null };
}
function viewAgain(st, ri) {
  const s = stageOf(st), list = s ? stageRecalls(st) : []; if (!list.includes(ri)) return null;
  const left = list.filter(i => S.again['r' + i]).length;
  return { view: 'flow', st, title: '다시 보기', top: topBar(st, `<b>${esc(s.name)}</b> 단계 끝 · 다시 보기`), dots: `<div class="dots" data-st="${st}" aria-hidden="true">${list.filter(i => S.again['r' + i] || i === ri).map(i => `<i class="${i === ri ? 'now' : ''}"></i>`).join('')}</div>`,
    card: cardRecall(ri, st, `다시 보기${left > 1 ? ` · ${left}개 남음` : ''}`), recall: ri };
}
function viewDone() {
  const { t, d } = totals(), lab = labOf('saa-02-commute');
  return { view: 'flow', st: 'all', title: '마무리', top: topBar('', '<b>마무리</b>'), dots: '',
    card: `<article class="card done"><p class="kicker">다섯 단계 끝</p><h1 tabindex="-1">끝까지 왔어요</h1><p class="sum">지금까지 본 것: 개념 ${d.c}/${t.c} · 짝 ${d.p}/${t.p} · 떠올리기 ${d.r}/${t.r}</p><div class="links"><a href="#/exam/needs">시험 직전 <span>표로 한꺼번에 보기</span></a>${D.labsLive ? labA('saa-02-commute', `${esc(lab.title)} <span>${esc(lab.kind)} ↗</span>`) : ''}<a href="#/">지도로 <span>단계 골라 다시 보기</span></a></div></article>` };
}
const TABS = [['needs', '요구와 선택'], ['pairs', '헷갈리는 짝'], ['concepts', '개념']];
function examRows(tab, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = txt => words.every(w => txt.toLowerCase().includes(w));
  const out = { needs: [], pairs: [], concepts: [] };
  D.needs.forEach(n => { if (hit(plain(n.need + ' ' + n.pick + ' ' + n.why))) out.needs.push(`<li><p class="need">${mark(n.need)}</p><p class="pick">${code(n.pick)}</p><p class="whyx">${code(n.why)}</p></li>`); });
  D.pairs.forEach(p => { if (hit(plain(p.names.join(' ') + ' ' + p.opts.map(o => o.c + ' ' + o.why).join(' ')))) out.pairs.push(`<li><h3>${p.names.map(code).join(' · ')}</h3><dl>${p.opts.map(o => `<div><dt>${esc(o.c)}</dt><dd>${o.pick.length ? `<b>${o.pick.map(i => code(p.names[i])).join(' + ')}</b> · ` : ''}${code(o.why)}</dd></div>`).join('')}</dl></li>`); });
  let lastSt = '';
  D.concepts.forEach(c => { if (hit(plain([c.t, c.ex, ...xl(c).flat()].filter(Boolean).join(' ')))) { if (c.s !== lastSt) { lastSt = c.s; out.concepts.push(`<li class="head" data-st="${c.s}"><h2>${esc(stageOf(c.s).name)}</h2></li>`); } out.concepts.push(`<li class="crow"><b>${code(c.t)}${c.ex ? ` <i>${esc(c.ex)}</i>` : ''}</b><span>${xl(c).map(([b, t]) => `${b ? `<b>${esc(b)}</b> ` : ''}${code(t)}`).join('<br>')}</span></li>`); } });
  const n = { needs: out.needs.length, pairs: out.pairs.length, concepts: out.concepts.filter(x => !x.startsWith('<li class="head"')).length };
  return { html: out[tab].length ? `<ul class="rows">${out[tab].join('')}</ul>` : `<p class="empty">“${esc(q)}”에 맞는 줄이 없어요. 다른 탭도 눌러 보세요.</p>`, n };
}
const tabsHtml = (tab, n) => TABS.map(([id, name]) => `<a role="tab" href="#/exam/${id}" aria-selected="${id === tab}">${name}<i>${n[id]}</i></a>`).join('');
function viewExam(tab) {
  if (!TABS.some(t => t[0] === tab)) tab = 'needs';
  const q = ui.q || '', r = examRows(tab, q);
  return { view: 'exam', title: '시험 직전', html: `${topBar('', '<b>시험 직전</b> 표로 한꺼번에 보기')}<div class="tools"><div class="tabs" role="tablist" id="tabs">${tabsHtml(tab, r.n)}</div><input class="find" id="find" type="search" placeholder="낱말로 찾기 (예: 역할, SCP)" aria-label="낱말로 찾기" value="${esc(q)}" autocomplete="off"></div><main id="main"><h1 class="sr" tabindex="-1">시험 직전 · ${TABS.find(t => t[0] === tab)[1]}</h1><div id="list" class="in-fade">${r.html}</div></main>`, tab };
}
function viewLabs() {
  const where = id => D.bundles.filter(b => b.lab === id).map(b => `<a href="#/b/${b.id}/1">${esc(stageOf(b.s).name)} · ${esc(b.name)}</a>`).join('<br>') || '<span class="nonev">전체</span>';
  const rows = D.labs.map(l => `<tr><td>${D.labsLive ? labA(l.id, esc(l.title) + ' ↗') : `<b>${esc(l.title)}</b>`}</td><td data-th="종류">${esc(l.kind)}</td><td data-th="이어지는 묶음"><div>${where(l.id)}</div></td></tr>`).join('');
  return { view: 'chapters', title: '실습 목록', html: `${topBar('', '<b>실습 목록</b> 어느 묶음 뒤에 하면 되는지')}<main id="main"><h1 class="sr" tabindex="-1">실습 목록</h1><div class="in-fade">
    <section class="tbl"><h2>이어지는 실습과 복습</h2><table><thead><tr><th>무엇을 해 보나</th><th>종류</th><th>이어지는 묶음</th></tr></thead><tbody>${rows}</tbody></table></section>
    ${D.labsLive ? '' : '<ul class="foot"><li>실습은 아직 만드는 중이에요. 다 되면 여기서 열려요.</li></ul>'}</div></main>` };
}

function route() { return decodeURIComponent(location.hash.replace(/^#\/?/, '')); }
function resolve(r) {
  const p = r.split('/');
  if (p[0] === 's' && stageOf(p[1])) return viewStage(p[1]);
  if (p[0] === 'b') return viewItem(p[1], p[2]);
  if (p[0] === 'again') return viewAgain(p[1], +p[2]);
  if (r === 'done') return viewDone();
  if (p[0] === 'exam') return viewExam(p[1]);
  if (r === 'labs') return viewLabs();
  return null;
}
function render(keep) {
  let r = route(), v = resolve(r);
  if (!v) { r = ''; v = viewHome(); }
  const flow = v.view === 'flow';
  let dir = 'in-fade';
  if (!keep) {
    if (flow) { const o = orderOf(r); dir = lastOrder < 0 || o === lastOrder ? 'in-fade' : o > lastOrder ? 'in-next' : 'in-prev'; lastOrder = o; if (S.pos !== r) { S.pos = r; } } else lastOrder = -1;
    save();
  }
  const fk = keep && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fk : null;
  const sc = keep && document.getElementById('main') ? document.getElementById('main').scrollTop : 0;
  app.dataset.view = v.view;
  app.innerHTML = flow ? `${v.top}${v.dots}<main id="main" data-st="${v.st}">${keep ? v.card : v.card.replace('class="card', `class="${dir} card`)}</main>${nav(prevOf(r), nextOf(r))}` : v.html;
  cur = r;
  document.title = v.title === 'IAM 한눈에' ? v.title : v.title + ' · IAM 한눈에';
  const main = document.getElementById('main');
  if (keep) { main.scrollTop = sc; const el = fk && app.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (el) el.focus({ preventScroll: true }); }
  else if (started) { const h = app.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
}
let started = false;
function go(r) { if (r == null) return; if (route() === r) return; location.hash = '#/' + r; }

// 시험 직전 안에서 탭을 바꿀 때는 찾는 낱말을 남긴다
window.addEventListener('hashchange', () => { const q = cur.startsWith('exam') && route().startsWith('exam') ? ui.q : ''; ui = q ? { q } : {}; render(false); });
// 그림 글자의 뜻: 마우스를 올리거나, 누르거나, 키보드 초점이 가면 열린다. 다시 그리지 않고 그 자리에서 바꾼다.
const tipOf = e => e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
// mouseover 는 화면을 다시 그리면 가만히 있는 마우스에도 생긴다. 그러면 방금 연 낱말 풀이를 닫아 버리므로 실제로 움직일 때만 본다
app.addEventListener('mousemove', e => { const t = tipOf(e); if (t) setTip(t.dataset.tip); });
app.addEventListener('focusin', e => { const t = tipOf(e); if (t) setTip(t.dataset.tip); });
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const t = tipOf(e), tm = e.target.closest ? e.target.closest('.term') : null;
  if (t) { e.preventDefault(); setTip(t.dataset.tip); } else if (tm) { e.preventDefault(); tm.click(); }
});
app.addEventListener('click', e => {
  const tp = tipOf(e); if (tp) { setTip(tp.dataset.tip); return; }
  const t = e.target.closest('button,.term'); if (!t) return;
  const d = t.dataset, r = cur.split('/');
  if ('fs' in d) ui.fs = +d.fs;
  // 눌러 보는 말과 접어 둔 예는 한 번에 하나만 연다 (한 화면에 글을 쌓지 않는다)
  else if ('term' in d) { ui.term = ui.term === d.term ? null : d.term; if (ui.term) ui.eg = false; }
  else if ('eg' in d) { ui.eg = !ui.eg; if (ui.eg) ui.term = null; }
  else if ('cond' in d) ui.pc = +d.cond;
  else if ('open' in d) { ui.open = true; const v = resolve(cur); if (v && v.recall != null) { S.seen['r' + v.recall] = 1; save(); } }
  else if ('rate' in d) { ui.rated = d.rate; const v = resolve(cur); if (v && v.recall != null) { if (d.rate === 'again') S.again['r' + v.recall] = 1; else delete S.again['r' + v.recall]; save(); } }
  else if ('menu' in d) { ui.menu = !ui.menu; ui.ask = false; }
  else if ('ask' in d) ui.ask = true;
  else if ('cancel' in d) { ui.ask = false; ui.menu = false; }
  else if ('reset' in d) { S = fresh(); save(); ui = {}; }
  else return;
  render(true);
});
app.addEventListener('input', e => {
  if (e.target.id !== 'find') return;
  ui.q = e.target.value;
  const tab = (cur.split('/')[1]) || 'needs', r = examRows(TABS.some(t => t[0] === tab) ? tab : 'needs', ui.q);
  document.getElementById('list').innerHTML = r.html;
  document.getElementById('tabs').innerHTML = tabsHtml(TABS.some(t => t[0] === tab) ? tab : 'needs', r.n);
});
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (app.dataset.view !== 'flow') return;
  if (e.key === 'ArrowRight') { const n = nextOf(cur); if (n != null) { e.preventDefault(); go(n); } }
  if (e.key === 'ArrowLeft') { e.preventDefault(); const p = prevOf(cur); go(p == null ? '' : p); }
});
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); location.hash = a.getAttribute('href'); }, true);
let tx = null;
app.addEventListener('touchstart', e => { tx = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
app.addEventListener('touchend', e => {
  if (!tx || app.dataset.view !== 'flow') return;
  const t = e.changedTouches[0], dx = t.clientX - tx.x, dy = t.clientY - tx.y; tx = null;
  if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
  if (dx < 0) go(nextOf(cur)); else { const p = prevOf(cur); go(p == null ? '' : p); }
}, { passive: true });
document.addEventListener('click', e => { if (ui.menu && !e.target.closest('.mini')) { ui.menu = false; ui.ask = false; render(true); } });

render(false);
started = true;
