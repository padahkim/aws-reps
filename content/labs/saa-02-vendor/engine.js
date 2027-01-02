/* 장면 진행기와 화면 부품: 섹션 2의 새 실습 네 개가 같은 파일을 쓴다. 장면의 내용은 lab.js 에 있다.
   startLab({ key, simple, notes:[{t,b,on}], scenes:[{ id, name, init, map(s,ui), view(s,ui), ok(s) }], act:{ 이름(s, v) } }) */
const LINE = {
  prog: '<path d="M4 5h16v12H4zM8 21h8M12 17v4M8 9l2 2-2 2M12 13h4"/>',
  bucket: '<path d="M4 6l2 14c0 1 3 2 6 2s6-1 6-2l2-14"/><ellipse cx="12" cy="6" rx="8" ry="3"/>',
  server: '<path d="M4 4h16v7H4zM4 13h16v7H4zM7.500 7.500h.01M7.500 16.500h.01M11 7.500h6M11 16.500h6"/>',
  people: '<path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.500 2.500 3.500 5.500"/>',
  person: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-4.500 3.500-7 7.500-7s7.500 2.500 7.500 7"/>',
  role: '<path d="M5 3h14v18H5zM9 3v3h6V3M12 13a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM8.500 17.500c.5-2 2-2.800 3.500-2.800s3 .8 3.500 2.800"/>',
  lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
  firm: '<path d="M4 21V5l9-2v18M13 9h7v12M2.500 21h19M7 8h3M7 12h3M7 16h3M16 13h1.500M16 17h1.500"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
};
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${LINE[n]}</svg>`;
const U = {
  icon,
  say: (who, t) => `<p class="say"><b>${who}</b>${t}</p>`,
  w: (word, def) => `<button type="button" class="w">${word}<span class="pop">${def}</span></button>`,
  opt: (act, v, label, small, cls, on) => `<button type="button" class="opt ${cls || ''}" data-do="${act}" data-v="${v}" data-fk="${act}-${v}"${on == null ? '' : ` aria-pressed="${!!on}"`}><span>${label}</span>${small ? `<small>${small}</small>` : ''}</button>`,
  opts: a => `<div class="opts">${a.join('')}</div>`,
  /* 둘이나 셋 가운데 하나를 켜 둔다. list = [[값, 글]…] */
  seg: (name, label, val, list, cls) => `<fieldset class="seg ${cls || ''}"><legend>${label}</legend><div>${list.map(([v, t]) => `<button type="button" data-do="set" data-v="${name}:${v}" data-fk="${name}-${v}" aria-pressed="${String(val) === String(v)}">${t}</button>`).join('')}</div></fieldset>`,
  res: (tone, t) => `<div class="res ${tone}" role="status" data-show>${t}</div>`,
  log: t => `<p class="log" lang="en">${t}</p>`,
  nd: (id, ic, t, small, cls) => `<div class="nd ${cls || ''}" data-n="${id}">${ic ? icon(ic) : ''}<span>${t}</span>${small ? `<small>${small}</small>` : ''}</div>`,
  pp: (t, body, cls) => `<div class="pp ${cls || ''}"><b>${t}</b>${body}</div>`,
  /* 요청 하나를 이 종이가 어떻게 판정했나. v = true | false | null(아직) */
  mark: (v, yes, no) => v == null ? '' : `<em class="mk ${v ? 'y' : 'n'}">${v ? '✓ ' + (yes || '허용') : '✗ ' + (no || '허용 없음')}</em>`,
  /* 물음을 하나씩: qs = [{k, show, a:[[값,글]], right, why, no}], 답은 s['p'+k] */
  ask1: (s, qs) => {
    const i = qs.findIndex(q => s['p' + q.k] !== q.right), past = (i < 0 ? qs : qs.slice(0, i)).map(q => `<li><b>${q.short}</b>${q.why}</li>`).join('');
    const q = qs[i], v = q && s['p' + q.k];
    return (past ? `<ul class="past">${past}</ul>` : '') + (q ? `<div class="q"><p class="cnt">${i + 1}/${qs.length}</p>${q.show}${U.opts(q.a.map(a => U.opt('pick', q.k + ':' + a[0], a[1], a[2] || '', v === a[0] ? 'bad' : '', v === a[0])))}${v ? U.res('warn', typeof q.no === 'string' ? q.no : q.no[v]) : ''}</div>` : '');
  },
  /* 다 맞히면 마지막 까닭까지 읽고 나서 넘어간다 */
  right: (s, qs) => qs.every(q => s['p' + q.k] === q.right),
  asked: (s, qs) => !!s.seen && U.right(s, qs),
  done: (s, qs) => U.right(s, qs) ? ['마지막 질문 보기', 'seen'] : null,
  acct: (cls, name, body, small) => `<section class="acct ${cls}"><h2 class="nm">${name}${small ? `<small>${small}</small>` : ''}</h2>${body}</section>`,
  /* 마지막 장면의 "내 말로" 칸: 다 쓰면 모범 답의 요점과 견준다 */
  tell: (s, ask, marks, exam) => s.open
    ? `<div class="tell">${s.mine && s.mine.trim() ? `<p class="mine">${esc(s.mine.trim())}</p>` : ''}<h3>이 말이 들어 있으면 돼요</h3><ul>${marks.map(m => `<li>${m}</li>`).join('')}</ul>${exam ? `<p class="exam">${exam}</p>` : ''}</div>`
    : `<div class="tell"><p>${ask || '동료에게 답하듯 써 보세요. 소리 내어 말하고 넘어가도 돼요.'}</p><textarea data-keep="mine" data-fk="mine" aria-label="내 말로 쓴 답" placeholder="여기에 써 보기">${esc(s.mine || '')}</textarea></div>`,
};
const LAB_URL = 'https://aws-reps.vercel.app/labs/';
function startLab(L) {
  const $ = q => document.querySelector(q), N = L.scenes;
  const own = L.act.set;
  L.act.set = (s, v) => { const i = v.indexOf(':'), k = v.slice(0, i), x = v.slice(i + 1); if (String(s[k]) === x) return false; s[k] = x; if (!(L.calm || []).includes(k)) s.r = null; return own ? own(s, k, x) : undefined; };
  L.act.pick = (s, v) => { const i = v.indexOf(':'); s['p' + v.slice(0, i)] = v.slice(i + 1); };
  L.act.seen = s => { if (s.seen) return false; s.seen = 1; };
  L.act.open = s => { if (s.open) return false; s.open = true; };
  const SLOW = !matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]fast=1/.test(location.search);
  const clone = o => JSON.parse(JSON.stringify(o));
  let cur = 0, done = {}, hist = {}, lastId = null, lastTitle = '', segs = '', run = 0;
  const ui = { busy: false, skip: false, hint: 0, guess: {} };

  /* 저장: 막혀 있으면 메모리만 쓴다 */
  function save() { try { localStorage.setItem(L.key, JSON.stringify({ cur, done, hist, guess: ui.guess })); } catch (e) { /* 저장 없이 계속한다 */ } }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(L.key) || 'null');
      if (!d || !d.hist) return;
      cur = Math.min(Math.max(0, d.cur | 0), N.length - 1); done = d.done || {}; ui.guess = d.guess || {};
      N.forEach(n => { if (Array.isArray(d.hist[n.id]) && d.hist[n.id].length) hist[n.id] = d.hist[n.id]; });
    } catch (e) { /* 깨진 기록은 버리고 처음부터 */ }
  }
  const H = () => hist[N[cur].id] || (hist[N[cur].id] = [clone(N[cur].init)]);
  const S = () => H()[H().length - 1];

  /* 그림 위에서 점 하나를 옮긴다. path = ['a','b'…] 는 data-n 이름 */
  const center = n => { const e = $(`#map [data-n="${n}"]`), m = $('#map'); if (!e) return null; const r = e.getBoundingClientRect(), b = m.getBoundingClientRect(); return { x: r.x + r.width / 2 - b.x + m.scrollLeft, y: r.y + r.height / 2 - b.y + m.scrollTop }; };
  function move(a, b, ms, dot) {
    return new Promise(res => {
      const t0 = performance.now(), my = run;
      (function f(now) {
        if (my !== run) return res();
        const t = ui.skip ? 1 : Math.min(1, Math.max(0, (now - t0) / ms)), k = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        dot.style.transform = `translate(${a.x + (b.x - a.x) * k}px,${a.y + (b.y - a.y) * k}px)`;
        t < 1 ? requestAnimationFrame(f) : res();
      })(t0);
    });
  }
  async function play(path, label, tone) {
    if (!SLOW || document.hidden) return;
    const pts = path.map(center); if (pts.some(p => !p)) return;
    const dot = document.createElement('div'); dot.className = 'dot' + (tone ? ' ' + tone : ''); dot.setAttribute('aria-hidden', 'true'); dot.innerHTML = `<b>${label || ''}</b>`;
    $('#map').appendChild(dot); dot.style.transform = `translate(${pts[0].x}px,${pts[0].y}px)`;
    for (let i = 1; i < pts.length; i++) await move(pts[i - 1], pts[i], 620, dot);
    await new Promise(r => setTimeout(r, ui.skip ? 0 : 160)); dot.remove();
  }

  /* 누른 일을 처리한다. 처리 함수는 상태 사본을 고치고, 돌려준 값이 있으면 그 길을 먼저 그린다 */
  async function act(name, v) {
    if (ui.busy || !L.act[name]) return;
    const next = clone(S()), r = L.act[name](next, v, { id: N[cur].id, ui });
    if (r === false) return;
    ui.hint = 0;
    if (r && r.play) {
      const my = ++run; ui.busy = true; ui.skip = false; render();
      for (const p of r.play) { await play(p.path, p.label, p.tone); if (my !== run) return; }
      ui.busy = false;
    }
    H().push(next); render();
  }
  function stop() { run++; ui.busy = false; ui.skip = false; ui.hint = 0; const d = $('#map .dot'); if (d) d.remove(); }
  function go(i) { if (!N[i] || i === cur) return; stop(); cur = i; render(); }

  const tick = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.500 3.200 3.200L13 5" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function render() {
    const sc = N[cur], s = S(), ok = !ui.busy && !!sc.ok(s);
    if (ok) done[sc.id] = true;
    const v = sc.view(s, ui, ok), keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fk : null;
    document.body.classList.toggle('busy', ui.busy); document.body.classList.toggle('mini', !!sc.mini);
    $('#map').innerHTML = sc.map(s, ui, ok);
    const goals = (v.goals || []).map(g => `<li class="${g[1] ? 'on' : ''}"><i>${g[1] ? tick : ''}</i><span>${g[0]}</span></li>`).join('');
    const skipped = N.slice(0, cur).filter(n => !done[n.id]).length;
    $('#card').innerHTML = (skipped ? `<p class="skipped">아직 안 해 본 앞 장면이 ${skipped}개 있어요.</p>` : '') + (v.ctx ? `<p class="ctx">${v.ctx}</p>` : '') + `<h1>${v.title}</h1>` + (v.text ? `<div class="txt">${v.text}</div>` : '') + (v.body || '') + (goals ? `<ul class="goals" aria-label="목표">${goals}</ul>` : '');
    const tips = !ok && v.tips, last = cur === N.length - 1;
    // 통과하면 고르던 칸은 치운다. 고른 것은 그림에 남고, 다시 고르려면 되돌리기를 누른다
    if (ok && !last) document.querySelectorAll('#card .seg').forEach(e => e.remove());
    let foot = '';
    if (tips && ui.hint) foot += `<p class="tip" role="status">${tips[ui.hint - 1]}</p>`;
    const main = ui.busy ? ['보내는 중', null] : ok && !last ? [v.next || '다음 장면으로', () => go(cur + 1)] : v.cta || null;
    if (main && main[1] && main[1].lab) foot += `<a class="cta" id="cta" data-fk="cta" href="${LAB_URL}${main[1].lab}" target="_blank" rel="noopener">${main[0]}</a>`;
    else if (main) foot += `<button type="button" class="cta" id="cta" data-fk="cta"${main[1] ? '' : ' disabled'}>${main[0]}</button>`;
    else if (!ok) foot += `<p class="wait">${v.wait || '위에서 골라 보세요.'}</p>`;
    if (ui.busy) foot += '<button type="button" class="sub" id="sub" data-fk="sub">바로 결과 보기</button>';
    else if (tips && ui.hint < tips.length) foot += `<button type="button" class="sub" id="sub" data-fk="sub">${ui.hint ? '힌트 하나 더' : '힌트 보기'}</button>`;
    if (ok && last) foot += '<button type="button" class="sub" id="again" data-fk="again">처음부터 다시 해 보기</button>';
    $('#foot').innerHTML = '<button type="button" id="more" hidden></button>' + foot;
    $('#more').onclick = () => { const e = below(); if (e) (e.closest('.seg') || e).scrollIntoView({ block: 'start' }); else $('#card').scrollTop = 1e5; more(); };
    if ($('#again')) $('#again').onclick = () => window.labRestart();
    if ($('#cta') && main[1] && !main[1].lab) $('#cta').onclick = () => typeof main[1] === 'string' ? act(main[1], main[2]) : main[1]();
    if ($('#sub')) $('#sub').onclick = ui.busy ? () => { ui.skip = true; } : () => { ui.hint++; render(); };
    $('#undo').disabled = $('#redo').disabled = ui.busy || H().length < 2;
    $('#where').innerHTML = `${cur + 1}/${N.length} <span>${sc.name}</span>`;
    $('#dots').innerHTML = N.map((n, i) => `<button type="button" data-i="${i}" class="${done[n.id] ? 'done' : ''}"${i === cur ? ' aria-current="step"' : ''} aria-label="${i + 1}번째 장면 ${n.name}${done[n.id] ? ', 해 봄' : ''}"></button>`).join('');
    $('#prev').disabled = cur === 0; $('#next').disabled = last;
    const on = L.notes.filter(n => done[n.on]);
    $('#cnt').textContent = on.length; $('#noteBody').innerHTML = (on.length ? on.map(n => `<section><h3>${n.t}</h3><p>${n.b}</p></section>`).join('') : '<p class="none">장면을 마칠 때마다 배운 말이 여기에 쌓여요.</p>') + `<section class="about"><h3>실제와 다르게 줄인 것</h3><p>${L.simple}</p></section>`;
    if (lastId !== sc.id) $('#map').scrollTop = 0;
    const fresh = lastId !== sc.id || lastTitle !== v.title; if (fresh) $('#card').scrollTop = 0; lastTitle = v.title;
    const f = keep && document.querySelector(`[data-fk="${keep}"]`);
    if (f && !f.disabled) f.focus({ preventScroll: true });
    // 같은 화면에서 결과, 새 물음, 새로 생긴 칸이 나오면 보이는 데까지 내려 준다
    const out = $('#card [data-show]'), q = $('#card .q'), now = [...document.querySelectorAll('#card .seg')].map(e => e.querySelector('button').dataset.fk), add = now.findIndex(k => !segs.includes('|' + k));
    if (!fresh) { if (out) out.scrollIntoView({ block: q ? 'nearest' : 'start' }); else if (q) q.scrollIntoView({ block: 'start' }); else if (add >= 0) document.querySelectorAll('#card .seg')[add].scrollIntoView({ block: 'nearest' }); }
    segs = '|' + now.join('|'); passed = ok; more();
    lastId = sc.id; save();
  }
  /* 고를 것이 카드 아래로 가려져 있으면 알려 주고, 누르면 그리로 내려간다 */
  let passed = false;
  const below = () => { const edge = $('#card').getBoundingClientRect().bottom; return passed ? null : [...document.querySelectorAll('#card .seg button,#card .opt,#card textarea')].find(e => e.getBoundingClientRect().bottom > edge + 1); };
  function more() {
    const b = $('#more'), c = $('#card'); if (!b) return;
    const e = !ui.busy && below(), edge = c.getBoundingClientRect().bottom, rest = passed ? c.scrollHeight - c.scrollTop - c.clientHeight > 40 : [...c.querySelectorAll('.txt p')].some(x => x.getBoundingClientRect().bottom > edge + 8);
    b.hidden = ui.busy || (!e && !rest); b.textContent = e ? '고를 것이 아래에 더 있어요 ↓' : '아래에 더 있어요 ↓';
  }
  const note = o => { $('#note').hidden = !o; $('#btnNote').setAttribute('aria-expanded', o); (o ? $('#noteX') : $('#btnNote')).focus({ preventScroll: true }); };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (b && !b.disabled) return act(b.dataset.do, b.dataset.v);
    const d = e.target.closest('#dots [data-i]'); if (d) return go(+d.dataset.i);
    const w = e.target.closest('.w'); document.querySelectorAll('.w.on').forEach(x => { if (x !== w) x.classList.remove('on'); });
    if (w) { w.classList.toggle('on'); place(w); }
  });
  /* 낱말 풀이: 마우스, 손가락, 키보드에서 모두 열리고 화면 밖으로 나가지 않는다 */
  function place(w) { const t = w.querySelector('.pop'); if (!t) return; t.style.left = '0px'; const r = t.getBoundingClientRect(), W = document.documentElement.clientWidth; if (r.right > W - 10) t.style.left = (W - 10 - r.right) + 'px'; }
  for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, e => { const w = e.target.closest && e.target.closest('.w'); if (w) place(w); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { document.querySelectorAll('.w.on').forEach(x => x.classList.remove('on')); if (!$('#note').hidden) note(false); return; }
    if (/TEXTAREA|INPUT|SELECT/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') go(cur - 1); else if (e.key === 'ArrowRight') go(cur + 1);
  });
  $('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
  $('#undo').onclick = () => { if (H().length > 1) { stop(); H().pop(); render(); } };
  $('#redo').onclick = () => { stop(); hist[N[cur].id] = null; render(); };
  $('#btnNote').onclick = () => note($('#note').hidden); $('#noteX').onclick = () => note(false);
  document.addEventListener('input', e => { if (e.target.matches('[data-keep]')) { S()[e.target.dataset.keep] = e.target.value; save(); } });
  window.labRestart = () => { stop(); cur = 0; done = {}; hist = {}; ui.guess = {}; lastId = null; render(); };
  $('#card').addEventListener('scroll', more, { passive: true }); addEventListener('resize', more);
  load(); render(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(more);
}
