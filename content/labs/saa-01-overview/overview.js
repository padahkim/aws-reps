/* "VPC 한눈에"의 화면. 글은 data.js. 다른 섹션의 "한눈에"와 같은 틀이고, 그림만 네트워크 길(path)에 맞췄다. */
'use strict';
const D = window.OVERVIEW;
const LAB = '/labs/';
const KEY = 'saa-01-overview.v1';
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

/* ── 눌러서 뜻 보는 말. 글에 {낱말} 로 적은 것만, 한 카드에서 처음 나올 때 한 번 밑줄을 긋는다. */
// 단추(button)는 한 덩어리라 뒤의 조사가 다음 줄로 떨어진다. 그래서 글자처럼 흐르는 span 에 단추 구실을 준다.
function rich(s, used) {
  return s.split(/(`[^`]+`|\{[^}]+\})/).map(seg => {
    if (seg.startsWith('`') && seg.length > 2) return codeEl(seg.slice(1, -1));
    if (!seg.startsWith('{')) return esc(seg);
    const m = seg.slice(1, -1);
    return used.has(m) ? esc(m) : (used.add(m), `<span class="term" role="button" tabindex="0" data-term="${esc(m)}" data-fk="t-${esc(m)}" aria-expanded="${ui.term === m}">${esc(m)}</span>`);
  }).join('');
}
const termNote = () => { const t = ui.term && D.terms.find(x => x.t === ui.term); return t ? `<p class="termnote xnote" role="note"><b>${esc(t.t)}</b>${code(t.d)}</p>` : ''; };

/* ── 그림 부품 */
const W = 320, H = 170, r1 = n => Math.round(n * 10) / 10;
const tw = (s, px) => { let w = 0; for (const ch of String(s)) w += ch.codePointAt(0) > 0x2e7f ? px : ch === ' ' ? px * .32 : px * .57; return w; };
function pill(cx, cy, s, tone) {
  const w = tw(s, 10.5) + 14;
  return `<g class="pill ${tone || ''}"><rect x="${r1(cx - w / 2)}" y="${cy - 9}" width="${r1(w)}" height="18" rx="9"/><text x="${r1(cx)}" y="${cy + 3.6}" text-anchor="middle" style="font-size:10.5px">${esc(s)}</text></g>`;
}
const IC = {
  door: () => '<path class="sh" d="M-12 16v-32h24v32z"/><path class="ln" d="M-17 16h34"/><circle class="dot" cx="6.500" cy="1" r="1.8"/>',
  disk: () => '<rect class="sh" x="-18" y="-9" width="36" height="20" rx="4"/><path class="ln" d="M-18 3h36"/><circle class="dot" cx="12" cy="7" r="1.6"/><path class="ln thin" d="M-13-3h26"/>',
  edge: () => '<circle class="sh" cx="0" cy="0" r="16"/><ellipse class="ln" cx="0" cy="0" rx="7" ry="16"/><path class="ln" d="M-16 0h32"/>',
  web: () => '<rect class="sh" x="-18" y="-14" width="36" height="28" rx="4"/><path class="ln" d="M-18-6h36"/><circle class="dot" cx="-13.500" cy="-10" r="1.3"/><circle class="dot" cx="-9" cy="-10" r="1.3"/><path class="ln thin" d="M-12 1h24M-12 7h15"/>',
  key: () => '<circle class="sh" cx="-8" cy="0" r="8"/><path class="ln" d="M0 0h16M11 0v6M16 0v5"/><circle class="dot" cx="-9.500" cy="0" r="1.8"/>',
  doc: () => '<path class="sh" d="M-12-17h15l9 9v25h-24z"/><path class="ln" d="M3-17v9h9"/><path class="ln thin" d="M-7-2h14M-7 4h14M-7 10h9"/>',
  srv: n => `<g${n.big ? ' transform="scale(1.28)"' : ''}><rect class="sh" x="-17" y="-14" width="34" height="28" rx="5"/><path class="ln" d="M-17 0h34"/><circle class="dot" cx="-10.500" cy="-7" r="1.8"/><circle class="dot" cx="-10.500" cy="7" r="1.8"/><path class="ln thin" d="M-4-7h14M-4 7h14"/></g>`,
  db: n => '<path class="sh" d="M-14-10v21c0 7.300 28 7.300 28 0v-21"/><ellipse class="sh" cx="0" cy="-10" rx="14" ry="5.5"/><path class="ln thin" d="M-14 1c0 7.300 28 7.300 28 0"/>' + (n.full ? '<circle class="dot" cx="-6" cy="4" r="1.7"/><circle class="dot" cx="0" cy="6" r="1.7"/><circle class="dot" cx="6" cy="4" r="1.7"/>' : ''),
  bkt: n => (n.full ? '<rect class="sh" x="-9" y="-22" width="8" height="11" rx="1.5"/><rect class="sh" x="1" y="-20" width="8" height="10" rx="1.5"/>' : '') + '<path class="sh" d="M-15-11h30l-4 26h-22z"/><ellipse class="sh" cx="0" cy="-11" rx="15" ry="4.5"/>',
  user: () => '<circle class="sh" cx="0" cy="-8" r="7.5"/><path class="sh" d="M-14 16c0-9.500 6-13 14-13s14 3.500 14 13z"/>',
  gate: () => '<path class="sh" d="M0-16l13 5v8c0 9-5.500 14.500-13 18-7.500-3.500-13-9-13-18v-8z"/>',
};
// 띄어쓰기에서만 두 줄로 나눈다. 가장 좁아지는 자리를 고른다
function wrap(s, px, max) {
  if (!s) return [];
  const w = s.split(' ');
  if (w.length < 2 || tw(s, px) <= max) return [s];
  let best = [s], bw = tw(s, px);
  for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(tw(p[0], px), tw(p[1], px)); if (m < bw) { bw = m; best = p; } }
  return best;
}
const ICON = [[/손님|주소$/, 'user'], [/^인터넷$|모든 곳/, 'edge'], [/^S3$/, 'bkt'], [/DB$/, 'db'], [/서버/, 'srv']];
function part(t) {
  const [body, c] = t.split('!'), [name, sub] = plain(body).split('|'), i = c === 'k' || /^[nrt]$/.test(c) ? (ICON.find(x => x[0].test(name)) || [])[1] : '';
  const l = wrap(name, 11.5, i ? 66 : 58), s = wrap(sub, 10, 74), w = Math.max(...l.map(x => tw(x, 11.5)), ...s.map(x => tw(x, 10)), i ? 34 : 0) + (i ? 0 : 16);
  return { i, l, s, w, c, half: i ? 17 : w / 2 };
}
const FIG = {
  // 길 하나가 한 줄. "이름|덧말!색 > 이름 x 이름 - 이름"
  path(f) {
    return f.rows.map((row, ri) => {
      const t = row.split(/ ([>x-]) /), ns = t.filter((_, i) => !(i % 2)).map(part), as = t.filter((_, i) => i % 2), cy = f.rows.length > 1 ? 32 + ri * 84 : 74;
      const sum = ns.reduce((a, n) => a + n.w, 0), need = as.reduce((a, k) => a + (k === 'x' ? 30 : 24), 0), k = Math.min(1, 312 / (sum + need)), gap = ns.length > 1 ? Math.min(54, Math.max((312 / k - sum) / as.length, 24)) : 0;
      let x = -(sum + gap * as.length) / 2, g = '';
      ns.forEach((n, i) => {
        const cx = x + n.w / 2, st = n.c === 'r' ? 'fail' : n.c === 'g' ? 'keep' : 'ok'; n.cx = cx; x += n.w + gap;
        if (n.i) g += `<g class="n-${st}"><g transform="translate(${r1(cx)} 0)">${IC[n.i]({})}</g></g>` + n.l.map((s, j) => `<text x="${r1(cx)}" y="${30 + j * 13}" class="l">${esc(s)}</text>`).join('') + n.s.map((s, j) => `<text x="${r1(cx)}" y="${30 + n.l.length * 13 + j * 12}" class="s">${esc(s)}</text>`).join('');
        else { const h = n.l.length * 14 + n.s.length * 12 + 12; g += `<g class="n-${st} c-${n.c}"><rect class="sh" x="${r1(cx - n.w / 2)}" y="${-h / 2}" width="${r1(n.w)}" height="${h}" rx="8"/></g>` + n.l.map((s, j) => `<text x="${r1(cx)}" y="${r1(-h / 2 + 17 + j * 14)}" class="l">${esc(s)}</text>`).join('') + n.s.map((s, j) => `<text x="${r1(cx)}" y="${r1(-h / 2 + 16 + n.l.length * 14 + j * 12)}" class="s">${esc(s)}</text>`).join(''); }
      });
      as.forEach((a, i) => {
        const x1 = ns[i].cx + ns[i].half + 4, x2 = ns[i + 1].cx - ns[i + 1].half - 4, m = (x1 + x2) / 2;
        g += a === '-' ? `<path class="ar hide" d="M${r1(x1)} 0H${r1(x2)}"/>` : a === '>' ? `<path class="ar ok" d="M${r1(x1)} 0H${r1(x2)}M${r1(x2 - 5)} -4.5L${r1(x2)} 0L${r1(x2 - 5)} 4.5"/>` : `<path class="ar bad" d="M${r1(x1)} 0H${r1(m - 6)}"/><path class="x" d="M${r1(m - 3)} -5l10 10M${r1(m + 7)} -5l-10 10"/>`;
      });
      return `<g data-k="${r1(k)}" transform="translate(${W / 2} ${cy})${k < 1 ? ` scale(${Math.floor(k * 1000) / 1000})` : ''}">${g}</g>`;
    }).join('');
  },
  // 주소 32칸. 앞의 n칸은 잠기고(서브넷 안에서 모두 같음) 나머지는 열린다. 위의 네 수는 그 범위
  bits(f) {
    const n = f.n, open = 32 - n, X = i => 4 + i * 9 + Math.floor(i / 8) * 8, num = x => x.toLocaleString('en-US');
    let g = '';
    f.ip.forEach((v, o) => {
      const free = Math.max(0, Math.min(8, (o + 1) * 8 - n)), lo = v - v % 2 ** free, hi = lo + 2 ** free - 1;
      g += `<text x="${X(o * 8) + 35.5}" y="24" class="oct${free ? ' open' : ''}">${free ? `${lo}~${hi}` : v}</text>`;
      if (o < 3) g += `<text x="${X(o * 8) + 75.5}" y="24" class="oct">.</text>`;
    });
    for (let i = 0; i < 32; i++) g += `<rect class="bit ${i < n ? 'lock' : 'open'}" x="${X(i)}" y="34" width="8" height="24" rx="2"/>`;
    g += `<text x="4" y="75" class="cap">잠긴 칸 ${n}</text><text x="316" y="75" class="cap open">열린 칸 ${open}</text>`;
    const all = Array.from({ length: open }, (_, i) => num(2 ** (i + 1))), shown = open > 8 ? ['…', ...all.slice(-4)] : all;
    g += `<text x="160" y="107" class="chain">${shown.map((x, i) => i === shown.length - 1 ? `<tspan class="last">${x}</tspan>` : x).join(' → ')}</text>`;
    return g + `<text x="160" y="146" class="sum">주소 ${num(2 ** open)}개</text>`;
  },
  // 주소 한 칸이 네모 하나. 고른 크기 안에 AWS 몫을 먼저 빼고 서버를 채운다
  fit(f) {
    const size = f.n ? 2 ** (32 - f.n) : 0, room = Math.max(0, size - 5), put = Math.min(f.need, room), left = f.need - put;
    let g = '';
    for (let i = 0; i < 128; i++) g += `<rect class="cell ${i >= size ? 'off' : i < 4 || i === size - 1 ? 'aws' : i - 4 < put ? 'srv' : 'free'}" x="${17 + (i % 16) * 18}" y="${30 + (i >> 4) * 14}" width="16" height="12" rx="2.5"/>`;
    g += `<text x="17" y="19" class="cap">${f.n ? `/${f.n} · 주소 ${size}개` : `서버 ${f.need}대가 들어갈 크기는?`}</text>`;
    if (!f.n) return g;
    g += left ? pill(303 - tw(`${left}대 자리 없음`, 10.5) / 2 - 7, 15, `${left}대 자리 없음`, 'bad') : pill(303 - tw(size > 2 * (f.need + 5) ? '들어가지만 너무 큼' : '모두 들어감', 10.5) / 2 - 7, 15, size > 2 * (f.need + 5) ? '들어가지만 너무 큼' : '모두 들어감', size > 2 * (f.need + 5) ? 'warn' : 'ok');
    return g + `<rect class="cell aws" x="17" y="150" width="11" height="10" rx="2.5"/><text x="32" y="159" class="leg">AWS 몫 5</text><rect class="cell srv" x="88" y="150" width="11" height="10" rx="2.5"/><text x="103" y="159" class="leg">서버 ${put}</text><rect class="cell free" x="153" y="150" width="11" height="10" rx="2.5"/><text x="168" y="159" class="leg">남는 자리</text><rect class="cell off" x="228" y="150" width="11" height="10" rx="2.5"/><text x="243" y="159" class="leg">서브넷 밖</text>`;
  },
  // 웹 서버가 쓰는 범위와 새로 고른 범위를 0~255 자 위에 나란히
  span(f) {
    const X = a => 16 + a * 288 / 256, bar = (a, n, y, c, t, mid = a + n / 2) => `<rect class="blk ${c}" x="${X(a)}" y="${y}" width="${n * 288 / 256}" height="26" rx="5"/><text x="${X(mid)}" y="${y + 17}" class="l">${t}</text>`;
    let g = `<text x="16" y="20" class="cap">10.0.3. 다음의 끝자리</text>`;
    for (const a of [0, 64, 128, 192, 256]) g += `<path class="ar hide" d="M${X(a)} 42V134"/>`;
    for (const a of [0, 64, 128, 192]) g += `<text x="${X(a) + 2}" y="38" class="leg">${a}</text>`;
    g += bar(...f.used, 50, 'web', '웹 서버') ;
    if (!f.at) return g + `<text x="232" y="68" class="l halo">배달 서버는 어디에?</text>`;
    const [a, n] = f.at, hit = a < f.used[0] + f.used[1] && f.used[0] < a + n;
    g += bar(a, n, 92, hit ? 'hit' : 'fine', `배달 ${a}~${a + n - 1}`, hit ? (f.used[0] + f.used[1] + a + n) / 2 : undefined);
    if (hit) g += `<rect class="both" x="${X(f.used[0])}" y="46" width="${f.used[1] * 288 / 256}" height="76" rx="6"/>`;
    return g + pill(160, 152, hit ? '겹쳐요' : '안 겹쳐요', hit ? 'bad' : 'ok');
  },
  // 상자 안에 상자: VPC > AZ 안의 서브넷 > 웹 서버
  nest(f) {
    const w = 132, gap = 12, n = f.nets.length, x0 = 160 - (n * w + (n - 1) * gap) / 2;
    let g = `<rect class="box vpc" x="10" y="10" width="300" height="152" rx="12"/><text x="22" y="28" class="cap">한끼 VPC · 10.0.0.0/16</text>`;
    if (!n) g += `<text x="160" y="96" class="leg" style="text-anchor:middle">서울 리전 안의 우리만의 자리</text>`;
    f.nets.forEach(([az, ip], i) => { const x = x0 + i * (w + gap), c = x + w / 2; g += `<text x="${c}" y="48" class="al">${az}</text><rect class="box net" x="${x}" y="54" width="${w}" height="98" rx="9"/><text x="${c}" y="70" class="l">서브넷</text><text x="${c}" y="84" class="s">${ip}</text><g class="n-ok" transform="translate(${c} 108)">${IC.srv({})}</g><text x="${c}" y="140" class="l">웹 서버</text>`; });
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
};
function figure(c, label) {
  // start: 처음 보일 것, idle: 누르기 전의 그림, step: 하나씩 옮기는 두 단추
  const at = ui.fs ?? c.fig.start ?? (c.fig.idle ? -1 : 0), spec = c.fig.st ? c.fig.st[at] || c.fig.idle : c.fig, svg = FIG[spec.k](spec);
  const seg = c.fig.step ? `<div class="seg step" role="group" aria-label="그림 바꾸기">${[[at - 1, c.fig.step[0]], [at + 1, c.fig.step[1]]].map(([i, t], j) => { const to = c.fig.st[i]; return `<button type="button" ${to ? `data-fs="${i}"` : 'aria-disabled="true"'} data-fk="step-${j}">${to ? `${esc(t)} → ${esc(to.b)}` : '여기가 끝'}</button>`; }).join('')}</div>` : c.fig.st ? `<div class="seg" role="group" aria-label="그림 바꾸기">${c.fig.st.map((s, i) => `<button type="button" data-fs="${i}" data-fk="fs-${i}" aria-pressed="${i === at}">${esc(s.b)}</button>`).join('')}</div>` : '';
  return { html: `<div class="fig"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label + (spec.b ? ' · ' + spec.b : ''))} 그림">${svg}</svg></div>${seg}`, more: spec.m || c.more || '' };
}

/* ── 화면 */
const NAME = 'VPC 한눈에';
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
  return { view: 'home', title: NAME, html: `<main id="main"><div class="homewrap in-fade">
    <header><p class="kicker"><span class="badge">정리</span> SAA · 섹션 1</p><h1 tabindex="-1">${NAME}</h1><p class="lead">${esc(D.intro.lead)}</p></header>
    <ol class="map" aria-label="여섯 단계">${map}</ol>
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
  const c = D.concepts[ci], used = new Set(), fg = figure(c, plain(c.t)), ctx = rich(c.ctx, used), egb = c.eg ? esc(c.eg.b) : '';
  const body = `<p class="one">${rich(c.one, used)}</p>${fg.more ? `<p class="more${c.fig.step || c.fig.idle ? ' two' : ''}" aria-live="polite">${rich(fg.more, used)}</p>` : ''}`;
  const btn = c.eg ? `<button type="button" class="egbtn" data-eg data-fk="eg" aria-expanded="${!!ui.eg}">${egb}</button>` : '';
  const note = ui.eg && c.eg ? `<p class="eg xnote" role="note">${rich(c.eg.t, used)}</p>` : termNote();
  return `<article class="card concept" data-st="${st}"><p class="kicker"><i class="tick"></i>${kick}${c.ex ? `<span class="ex">시험에서는 <b>${esc(c.ex)}</b></span>` : ''}</p><h1 tabindex="-1">${code(c.t)}</h1><p class="ctx">${ctx}</p>${fg.html}${body}${btn}${note}</article>`;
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
  const { t, d } = totals(), lab = labOf('saa-01-commute');
  return { view: 'flow', st: 'use', title: '마무리', top: topBar('', '<b>마무리</b>'), dots: '',
    card: `<article class="card done"><p class="kicker">여섯 단계 끝</p><h1 tabindex="-1">끝까지 왔어요</h1><p class="sum">지금까지 본 것: 개념 ${d.c}/${t.c} · 짝 ${d.p}/${t.p} · 떠올리기 ${d.r}/${t.r}</p><div class="links"><a href="#/exam/needs">시험 직전 <span>표로 한꺼번에 보기</span></a>${D.labsLive ? labA('saa-01-commute', `${esc(lab.title)} <span>${esc(lab.kind)} ↗</span>`) : ''}<a href="#/">지도로 <span>단계 골라 다시 보기</span></a></div></article>` };
}
const TABS = [['needs', '요구와 선택'], ['pairs', '헷갈리는 짝'], ['concepts', '개념']];
function examRows(tab, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = txt => words.every(w => txt.toLowerCase().includes(w));
  const out = { needs: [], pairs: [], concepts: [] };
  D.needs.forEach(n => { if (hit(plain(n.need + ' ' + n.pick + ' ' + n.why))) out.needs.push(`<li><p class="need">${mark(n.need)}</p><p class="pick">${code(n.pick)}</p><p class="whyx">${code(n.why)}</p></li>`); });
  D.pairs.forEach(p => { if (hit(plain(p.names.join(' ') + ' ' + p.opts.map(o => o.c + ' ' + o.why).join(' ')))) out.pairs.push(`<li><h3>${p.names.map(code).join(' · ')}</h3><dl>${p.opts.map(o => `<div><dt>${esc(o.c)}</dt><dd>${o.pick.length ? `<b>${o.pick.map(i => code(p.names[i])).join(' + ')}</b> · ` : ''}${code(plain(o.why))}</dd></div>`).join('')}</dl></li>`); });
  let lastSt = '';
  D.concepts.forEach(c => { if (hit(plain(c.t + ' ' + (c.ex || '') + ' ' + c.x))) { if (c.s !== lastSt) { lastSt = c.s; out.concepts.push(`<li class="head" data-st="${c.s}"><h2>${esc(stageOf(c.s).name)}</h2></li>`); } out.concepts.push(`<li class="crow"><b>${code(c.t)}${c.ex ? ` <i>${esc(c.ex)}</i>` : ''}</b><span>${code(c.x)}</span></li>`); } });
  const n = { needs: out.needs.length, pairs: out.pairs.length, concepts: out.concepts.filter(x => !x.startsWith('<li class="head"')).length };
  return { html: out[tab].length ? `<ul class="rows">${out[tab].join('')}</ul>` : `<p class="empty">“${esc(q)}”에 맞는 줄이 없어요. 다른 탭도 눌러 보세요.</p>`, n };
}
const tabsHtml = (tab, n) => TABS.map(([id, name]) => `<a role="tab" href="#/exam/${id}" aria-selected="${id === tab}">${name}<i>${n[id]}</i></a>`).join('');
function viewExam(tab) {
  if (!TABS.some(t => t[0] === tab)) tab = 'needs';
  const q = ui.q || '', r = examRows(tab, q);
  return { view: 'exam', title: '시험 직전', html: `${topBar('', '<b>시험 직전</b> 표로 한꺼번에 보기')}<div class="tools"><div class="tabs" role="tablist" id="tabs">${tabsHtml(tab, r.n)}</div><input class="find" id="find" type="search" placeholder="낱말로 찾기 (예: NAT, 응답)" aria-label="낱말로 찾기" value="${esc(q)}" autocomplete="off"></div><main id="main"><h1 class="sr" tabindex="-1">시험 직전 · ${TABS.find(t => t[0] === tab)[1]}</h1><div id="list" class="in-fade">${r.html}</div></main>`, tab };
}
function viewLabs() {
  const where = id => D.bundles.filter(b => b.lab === id).map(b => `<a href="#/b/${b.id}/1">${esc(stageOf(b.s).name)} · ${esc(b.name)}</a>`).join('<br>') || '<span class="nonev">전체</span>';
  const rows = D.labs.map(l => `<tr><td>${D.labsLive ? labA(l.id, esc(l.title) + ' ↗') : `<b>${esc(l.title)}</b>`}</td><td data-th="종류">${esc(l.kind)}</td><td data-th="이어지는 묶음"><div>${where(l.id)}</div></td></tr>`).join('');
  return { view: 'chapters', title: '실습 목록', html: `${topBar('', '<b>실습 목록</b> 어느 묶음 뒤에 하면 되는지')}<main id="main"><h1 class="sr" tabindex="-1">실습 목록</h1><div class="in-fade">
    <section class="tbl"><h2>실습과 복습</h2><table><thead><tr><th>무엇을 해 보나</th><th>종류</th><th>이어지는 묶음</th></tr></thead><tbody>${rows}</tbody></table></section>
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
  document.title = v.title === NAME ? v.title : v.title + ' · ' + NAME;
  const main = document.getElementById('main');
  if (keep) { main.scrollTop = sc; const el = fk && app.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (el) el.focus({ preventScroll: true }); }
  else if (started) { const h = app.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
}
let started = false;
function go(r) { if (r == null) return; if (route() === r) return; location.hash = '#/' + r; }

// 시험 직전 안에서 탭을 바꿀 때는 찾는 낱말을 남긴다
window.addEventListener('hashchange', () => { const q = cur.startsWith('exam') && route().startsWith('exam') ? ui.q : ''; ui = q ? { q } : {}; render(false); });
app.addEventListener('keydown', e => {
  const tm = (e.key === 'Enter' || e.key === ' ') && e.target.closest ? e.target.closest('.term') : null;
  if (tm) { e.preventDefault(); tm.click(); }
});
app.addEventListener('click', e => {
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
