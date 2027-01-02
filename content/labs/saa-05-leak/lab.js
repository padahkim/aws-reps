/* 장면 진행 틀. 실습 내용은 app.js 에 있다.
   장면 = { id, name, init(), view(s), act(s, 이름, 값), again? }
   view 가 돌려주는 것: ctx, title, text, board, ask, ok(요구를 모두 지켰나), next(다음 버튼 글) */
const $ = (q) => document.querySelector(q);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* 글 속의 [[보이는 말|열쇠]] 는 누르거나 올리면 풀이가 나온다 */
const words = (h) => h.replace(/\[\[([^\]|]+)\|([a-z0-9-]+)\]\]/g, (_, t, k) => `<button type="button" class="w" data-w="${k}" aria-expanded="false">${t}</button>`);
const ui = {
  talk: (who, t) => `<div class="talk"><small>${who}</small><p>${t}</p></div>`,
  todo: (t) => `<p class="todo">${t}</p>`,
  fb: (kind, head, body) => `<div class="fb ${kind}" role="status"><b>${head}</b>${body ? `<p>${body}</p>` : ''}</div>`,
  exam: (t) => `<p class="exam">${t}</p>`,
  opts: (name, cur, list, label, off) => `<div class="opts" role="group" aria-label="${label || ''}">${label ? `<small>${label}</small>` : ''}${list.map(([v, t, d]) => `<button type="button" class="opt" data-act="${name}" data-val="${v}" aria-pressed="${cur === v}" ${off ? 'disabled' : ''}><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span></button>`).join('')}</div>`,
  seg: (name, cur, list, label, off, head) => `${head ? `<p class="cap">${label}</p>` : ''}<div class="seg" role="group" aria-label="${label || ''}">${list.map(([v, t]) => `<button type="button" data-act="${name}" data-val="${v}" aria-pressed="${cur === v}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`,
  /* 배운 규칙을 새 상황에 한 번 써 보기. 다음 단추와는 상관없다 */
  tryq: (cur, q, list, R) => `<p><b>써 보기.</b> ${q}</p>${ui.opts('q', cur, list, '새 상황이에요. 골라 보세요')}${cur ? ui.fb('note', ...R[cur]) : ''}`,
  sw: (name, on, t, d, off) => `<button type="button" class="sw" role="switch" data-act="${name}" aria-checked="${!!on}" ${off ? 'disabled' : ''}><span>${t}${d ? `<small>${d}</small>` : ''}</span><i></i></button>`,
  go: (name, t, off) => `<button type="button" class="go" data-act="${name}" ${off ? 'disabled' : ''}>${t}</button>`,
};
/* 마지막 장면: 동료의 물음에 내 말로 답하고 견준다 */
const sayStep = (o) => ({
  id: 'say', name: '내 말로 정리', init: () => ({ text: '', open: 0, marks: {} }),
  act: (s, a, v) => { if (a === 'text') s.text = v; if (a === 'mark') s.marks[v] = !s.marks[v]; if (a === 'open') s.open = 1; if (a === 'rewrite') { s.open = 0; s.marks = {}; } },
  view: (s) => ({
    ctx: o.ctx, title: s.open ? '내 답에 들어 있었나요?' : o.title, text: s.open ? '' : o.text,
    board: o.board(s),
    ask: s.open
      ? `${s.text.trim() ? `<div class="talk"><small>내가 쓴 답</small><p>${esc(s.text)}</p></div>` : ''}<p><b>들어 있던 줄을 눌러 표시해 보세요.</b></p><div class="marks">${o.marks.map((m, i) => `<button type="button" data-act="mark" data-val="${i}" aria-pressed="${!!s.marks[i]}"><i></i><span>${m}</span></button>`).join('')}</div>${ui.exam(o.exam)}${ui.fb('note', '다음에 할 것', o.after)}`
      : `<textarea class="say" data-act="text" aria-label="동료에게 할 답" placeholder="편하게 써 보세요. 소리 내어 말해도 좋아요.">${esc(s.text)}</textarea>${ui.go('open', '들어가야 할 내용과 비교해 보기')}`,
    ok: !!s.open, next: null, link: o.link,
  }),
});

function startLab({ key, steps, words: W, notes }) {
  const S = { cur: 0, at: {}, done: {} };
  try { const o = JSON.parse(localStorage.getItem(key)); if (o && o.at && steps[o.cur]) Object.assign(S, o); } catch { /* 저장이 막혀도 계속된다 */ }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(S)); } catch { /* 위와 같다 */ } };
  const step = () => steps[S.cur], st = () => S.at[step().id] || (S.at[step().id] = step().init());
  let shown = null, prevOk = false;

  function render() {
    const d = step(), s = st(), v = d.view(s), a = document.activeElement, fk = a && a.dataset && a.dataset.act ? [a.dataset.act, a.dataset.val] : null;
    const fresh = shown !== d.id, wasOk = !fresh && prevOk;
    if (v.ok) S.done[d.id] = 1;
    save();
    if (!(a && a.tagName === 'TEXTAREA' && !fresh && $('#ask').contains(a))) {
      $('#tell').innerHTML = words(`${v.ctx ? `<p class="ctx">${v.ctx}</p>` : ''}<h2 tabindex="-1">${v.title}</h2>${v.text || ''}`);
      $('#board').innerHTML = words(v.board || ''); $('#ask').innerHTML = words(v.ask || '');
    }
    sum(); place(); $('.page').classList.toggle('last', d.id === 'say');
    const last = S.cur === steps.length - 1, pass = !!v.ok, skipped = steps.slice(0, S.cur).filter((x) => !S.done[x.id]).length;
    $('#skip').textContent = skipped ? `안 해 본 장면이 ${skipped}개 있어요.` : '';
    $('#again').hidden = JSON.stringify(s) === JSON.stringify(d.init());
    $('#end').hidden = !(last && (pass || S.done[d.id]) && v.link); if (v.link) { $('#end').href = v.link[0]; $('#end').textContent = v.link[1]; }
    $('#cta').hidden = last; $('#cta').disabled = !pass;
    $('#cta').textContent = pass ? v.next || '다음 장면으로' : v.wait || '위에서 직접 해 보세요';
    $('#dots').innerHTML = steps.map((x, i) => `<button type="button" data-i="${i}" class="${S.done[x.id] ? 'done' : ''}" ${i === S.cur ? 'aria-current="step"' : ''} aria-label="${i + 1}번째 장면: ${x.name}" title="${x.name}"></button>`).join('');
    $('#prev').setAttribute('aria-disabled', S.cur === 0); $('#next').setAttribute('aria-disabled', last);
    if (fresh) { $('#scroll').scrollTop = 0; if (shown !== null) $('#tell h2').focus({ preventScroll: true }); }
    else if (fk) { const e = [...document.querySelectorAll(`[data-act="${fk[0]}"]`)].find((x) => x.dataset.val === fk[1]); if (e && e !== document.activeElement && !e.disabled) e.focus({ preventScroll: true }); }
    shown = d.id; prevOk = pass;
    if (v.ok && !wasOk && !fresh) reveal();
  }
  /* 그림 속 줄마다 이름과 결과만 모아 결과 글 위에 붙인다. 큰 화면에서는 그림의 줄이 다 보이면 감춘다 */
  function sum() {
    const fb = result(), L = [...document.querySelectorAll('#board .lane')];
    if (!fb || !L.length || fb.previousElementSibling?.className === 'sum') return;
    const name = (e) => e.querySelector('b').textContent, all = L.map(name), d = document.createElement('div');
    d.className = 'sum'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = L.map((e) => `<span class="${e.classList[1]}">${esc(name(e))}${all.filter((n) => n === name(e)).length > 1 ? ` · ${esc(e.querySelector('small').textContent)}` : ''}<b>${esc(e.querySelector('.r').textContent)}</b></span>`).join('');
    fb.before(d);
  }
  const result = () => [...document.querySelectorAll('.page .fb:not(.note)')].pop();
  /* 휴대폰: 그림 속 단추를 눌렀으면 결과 글을 그 자리 바로 아래로 옮긴다 */
  let pressed = null;
  function place() {
    const fb = result(), b = pressed && innerWidth < 900 && [...document.querySelectorAll('#board [data-act]')].find((x) => x.dataset.act === pressed[0] && x.dataset.val === pressed[1]);
    if (!fb || !b) return;
    const host = b.closest('.doc,.shield') || b, chips = fb.previousElementSibling;
    host.after(fb); if (chips && chips.className === 'sum') fb.before(chips);
  }
  /* 결과가 화면 밖에 생기면 보이는 곳까지 올린다 */
  function reveal() {
    const e = result(), up = (x, at) => x.scrollIntoView({ block: at });
    if (!e) return step().id === 'say' && st().open ? up($('#ask'), 'start') : undefined;
    if ($('#ask').contains(e)) up($('#ask').lastElementChild, 'nearest');
    up(e, e.offsetHeight > $('#scroll').clientHeight ? 'start' : 'nearest');
    const c = $('.sum'), v = $('#scroll').getBoundingClientRect();
    if (c && innerWidth >= 900 && [...document.querySelectorAll('#board .lane')].every((x) => { const r = x.getBoundingClientRect(); return r.top >= v.top && r.bottom <= v.bottom; })) c.hidden = true;
  }
  function go(i) { if (!steps[i]) return; S.cur = i; pressed = null; hidePop(); render(); }
  function act(name, val, el) { hidePop(); pressed = el && $('#board').contains(el) ? [name, val] : null; step().act(st(), name, val); render(); if (name === 'q') $('#ask').lastElementChild.scrollIntoView({ block: 'nearest' }); else if (name !== 'mark' && name !== 'text') reveal(); }

  const pop = $('#pop'); let popFor = null;
  function showPop(b) {
    const w = W[b.dataset.w]; if (!w) return;
    if (popFor && popFor !== b) popFor.setAttribute('aria-expanded', 'false');
    popFor = b; b.setAttribute('aria-expanded', 'true');
    pop.innerHTML = `<b>${w[0]}</b>${w[1]}`; pop.hidden = false;
    const r = b.getBoundingClientRect(), p = pop.getBoundingClientRect();
    pop.style.left = `${Math.max(12, Math.min(innerWidth - p.width - 12, r.left))}px`;
    pop.style.top = `${r.bottom + p.height + 14 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - p.height - 6)}px`;
  }
  function hidePop() { if (popFor) popFor.setAttribute('aria-expanded', 'false'); popFor = null; pop.hidden = true; }

  const sheet = $('#sheet');
  function openNotes() {
    const on = notes.filter((n) => !n.on || S.done[n.on]);
    $('#notes').innerHTML = on.map((n) => `<div class="nt"><b>${n.t}</b><p>${n.b}</p></div>`).join('');
    sheet.hidden = false; $('#closeNotes').focus();
  }
  const closeNotes = () => { sheet.hidden = true; $('#openNotes').focus(); };

  document.addEventListener('click', (e) => {
    const w = e.target.closest('[data-w]'), b = e.target.closest('[data-act]'), i = e.target.closest('[data-i]');
    if (w) { if (popFor === w && !pop.hidden && w.dataset.stuck) { w.dataset.stuck = ''; hidePop(); } else { showPop(w); w.dataset.stuck = '1'; } return; }
    if (!e.target.closest('#pop')) hidePop();
    if (b && b.tagName === 'BUTTON' && !b.disabled) return act(b.dataset.act, b.dataset.val, b);
    if (i) return go(+i.dataset.i);
    if (e.target === sheet) closeNotes();
  });
  /* 글이 밀려 가만히 있던 마우스 밑에 낱말이 들어온 것이면 열지 않고, 마우스가 움직이면 연다 */
  let mx = -1, my = -1, wait = null;
  const moved = (e) => { const m = e.clientX !== mx || e.clientY !== my; mx = e.clientX; my = e.clientY; return m; };
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const w = e.target.closest('[data-w]'), m = moved(e); wait = w && !m ? w : null; if (w && m) showPop(w); });
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && moved(e) && wait) { if (e.target.closest('[data-w]') === wait) showPop(wait); wait = null; } });
  document.addEventListener('pointerout', (e) => { if (e.pointerType !== 'mouse') return; const w = e.target.closest('[data-w]'); if (w && !w.dataset.stuck) hidePop(); });
  document.addEventListener('focusin', (e) => { const w = e.target.closest('[data-w]'); if (w && w.matches(':focus-visible')) showPop(w); else if (!w) hidePop(); });
  document.addEventListener('input', (e) => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act, b.value); });
  $('#scroll').addEventListener('scroll', hidePop, { passive: true });
  $('#cta').onclick = () => go(S.cur + 1);
  $('#again').onclick = () => { S.at[step().id] = step().init(); shown = null; render(); };
  $('#prev').onclick = () => go(S.cur - 1); $('#next').onclick = () => go(S.cur + 1);
  $('#openNotes').onclick = openNotes; $('#closeNotes').onclick = closeNotes;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!sheet.hidden) closeNotes(); else hidePop(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || !sheet.hidden || /TEXTAREA|INPUT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') go(S.cur - 1); if (e.key === 'ArrowRight') go(S.cur + 1);
  });
  render();
}
