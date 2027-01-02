/* 섹션 3 실습 다섯의 공통 뼈대. 앱이 실습 폴더 안의 파일만 읽어서 다섯 폴더에 같은 사본을 둔다.
   고치면 saa-03-rent 의 것을 고치고 나머지 넷에 그대로 복사한다.

   Lab(def) 이 받는 것
     key                저장 열쇠 (해 본 단계와 보던 자리만 저장한다)
     steps              [{ id, name }]
     start(id)          그 단계의 처음 상태 (앞 단계를 건너뛰어도 혼자 서는 상태)
     reached(id, s)     이 단계를 해냈는가
     view(id, s)        왼쪽 설명 { ctx, title, text, more, goals, picks, cta, wait, hint, tips, after }
                        after 는 마지막 단계를 해냈을 때 나오는 [[실습 id, 단추 글, 'only-big' | 'only-small']]. 큰 화면이나 좁은 화면에서만 보일 수 있다
     board(id, s)       그림 HTML. 끄는 동안 바뀌는 곳에는 data-live="이름" 을 붙인다
     act                그림과 설명의 단추 { 이름(s, 값) → 새 상태 } (data-do="이름" data-v="값")
     slide              막대 { 이름(s, 숫자) → 새 상태 } (input data-slide="이름")
     drop(s, tok, zone) 끌어 놓기 → 새 상태 또는 null (data-tok, data-zone)
     play               시간이 흐르는 조작 { 이름: { ms, at(s, 0~1) → 그 순간의 상태, end(s) → 끝난 상태 } } (data-play="이름")
                        ms 는 숫자나 (s) → 숫자. act 와 drop 이 { ...상태, then: '이름' } 을 돌려주면 그 상태에서 바로 재생한다
     notes              개념 노트 [{ t, b, on }] — on 단계를 해내면 열린다 */
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const coach = (t, k) => `<p class="coach ${k || ''}">${t}</p>`;
const fb = (ok, t) => `<p class="fb ${ok ? 'ok' : 'no'}">${t}</p>`;
const quote = t => `<blockquote class="quote">${t}</blockquote>`;
const mk = ok => `<i class="mk ${ok === true ? 'y' : ok === false ? 'n' : ''}" role="img" aria-label="${ok === true ? '지킴' : ok === false ? '못 지킴' : '아직'}">${ok === true ? '✓' : ok === false ? '✕' : ''}</i>`;
const cond = (ok, t) => `<div class="cond ${ok === true ? 'y' : ok === false ? 'n' : 'z'}">${mk(ok)}<span>${t}</span></div>`;
const seg = (name, opts, val, dis) => `<div class="seg" role="group" aria-label="${name[1]}">${Object.entries(opts).map(([k, t]) => `<button type="button" data-do="${name[0]}" data-v="${k}" data-fk="${name[0]}-${k}" aria-pressed="${String(val) === k}" ${dis === true || (dis && dis[k]) ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const line = (name, n, max, color, bad) => `<div class="ln${bad ? ' bad' : ''}"><span>${name}</span><b>${won(n)}</b><i style="--w:${max ? Math.min(100, n / max * 100) : 0}%;--c:${color || 'var(--blue)'}"></i></div>`;
/** 마지막에 글로 답하고, 들어 있던 줄을 스스로 표시한다. 채점하지 않는다. */
const sayMore = (s, lines) => s.open
  ? (s.text.trim() ? quote(esc(s.text)) : '') + `<div class="mark">${lines.map((t, i) => `<button type="button" data-do="mark" data-v="${i}" data-fk="mark${i}" aria-pressed="${!!s.marks[i]}">${mk(s.marks[i] ? true : null)}<span>${t}</span></button>`).join('')}</div>`
  : `<textarea class="say" id="say" data-fk="say" aria-label="내가 할 답" placeholder="편하게 써 보세요. 소리 내어 말해도 좋아요.">${esc(s.text)}</textarea>`;
const sayAct = { mark: (s, v) => ({ ...s, marks: { ...s.marks, [v]: !s.marks[v] } }), open: s => ({ ...s, open: true }), close: s => ({ ...s, open: false, marks: {} }) };

function Lab(def) {
  const $ = q => document.querySelector(q), N = def.steps;
  const FAST = /[?&]fast=1/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 0, done = {}, hist = {}, hintN = 0, busy = null, live = null, armed = null, last = null, back = null;
  try { const v = JSON.parse(localStorage.getItem(def.key)); if (v) { N.forEach(n => { if (v.done && v.done[n.id] === true) done[n.id] = true; }); cur = Math.max(0, N.findIndex(n => n.id === v.at)); } } catch { /* 저장 없이 계속 */ }
  const save = () => { try { localStorage.setItem(def.key, JSON.stringify({ done, at: N[cur].id })); } catch { /* 저장 없이 계속 */ } };
  const id = () => N[cur].id, H = () => hist[id()] || (hist[id()] = [def.start(id())]);
  const S = () => live || H()[H().length - 1];
  const push = s => { if (!s || s === S()) return; if (s.then) { const { then, ...from } = s; return play(then, from); } live = null; hintN = 0; H().push(s); render(); };

  /** 지금 초점이 있는 단추나 칸. 다시 그린 뒤 같은 곳으로 돌려놓는다. */
  const held = () => { const d = document.activeElement && document.activeElement.dataset || {}; return d.fk ? `[data-fk="${d.fk}"]` : d.zone ? `[data-zone="${d.zone}"]` : d.cta ? '#foot .cta' : null; };

  /** 아래 칸의 큰 단추 가운데 지금 화면에 보이는 것 */
  const big = () => [...document.querySelectorAll('#foot .cta:not(:disabled)')].find(b => b.offsetParent) || $('#ttl');

  function render(o) {
    const s = S(), k = id(), fk = !busy && back || held(); if (!busy) back = null;
    const ok = !busy && def.reached(k, s); if (ok && !done[k]) done[k] = true;
    save();
    // 통과한 뒤 틀리게 바꾸면 단추도 다시 잠근다. 해 본 장면에 돌아와 아직 안 건드렸을 때는 열어 둔다
    const v = def.view(k, s), pass = ok || (done[k] && H().length < 2), end = cur === N.length - 1;
    $('#ctx').textContent = v.ctx || ''; $('#ttl').textContent = v.title; $('#txt').innerHTML = v.text || '';
    $('#more').innerHTML = (v.picks ? `<div class="picks" role="group" aria-label="예상 고르기">${v.picks.map(p => `<button type="button" data-do="${p[0]}" data-v="${p[1]}" data-fk="p-${p[1]}" aria-pressed="${!!p[3]}">${p[2]}</button>`).join('')}</div>` : '') + (v.more || '') +
      (v.goals ? `<div class="goals"><b>이번에 할 일</b>${v.goals.map(g => `<div>${mk(g[1] ? true : null)}<span>${g[0]}</span></div>`).join('')}</div>` : '');
    const go2 = !busy && end && pass && v.after;
    const c = busy ? ['재생 중이에요', null] : go2 ? null : v.cta || (pass ? (end ? null : ['다음: ' + N[cur + 1].name, 'next']) : [v.wait || '그림에서 직접 해 보세요', null]);
    const tips = !busy && !ok && v.tips, sub = busy ? ['건너뛰고 결과 보기', 'skip'] : go2 && v.cta ? v.cta : tips && hintN < tips.length ? [hintN ? '하나 더 알려 주세요' : '막히면 힌트 보기', 'tip'] : v.sub || (v.cta && pass && !end && v.cta[1] !== 'next' ? ['다음: ' + N[cur + 1].name, 'next'] : null);
    $('#foot').innerHTML = (tips && hintN ? `<p class="tip" role="status">${tips[hintN - 1]}</p>` : '') + (go2 ? go2.map(a => `<a class="cta ${a[2] || ''}" href="/labs/${a[0]}" target="_top">${a[1]}</a>`).join('') : '') + (c ? `<button type="button" class="cta" data-fk="cta" data-cta="${c[1] || ''}" ${c[1] ? '' : 'disabled'}>${c[0]}</button>` : '') + (sub ? `<button type="button" class="sub" data-fk="sub" data-cta="${sub[1]}">${sub[0]}</button>` : '');
    $('#foot').hidden = !c && !sub && !go2;
    $('#dg').innerHTML = def.board(k, s); $('#dg').classList.toggle('busy', !!busy);
    if (busy) document.querySelectorAll('#dg button,#dg input,#more button').forEach(b => { b.disabled = true; });
    const from = def.start(k).log.length;
    $('#log').innerHTML = s.log.map((e, i) => `<li class="${i >= from ? 'now ' : ''}${e[3] || ''}"><span>${e[0]}</span><b>${e[1]}</b><span>${e[2]}</span></li>`).join('') || '<li><span></span><b></b><span>아직 일어난 일이 없어요.</span></li>';
    $('#log').scrollTop = 1e5;
    $('#undo').disabled = $('#redo').disabled = !!busy || H().length < 2;
    const sk = N.slice(0, cur).filter(n => !done[n.id]).length;
    $('#hint').innerHTML = (sk ? `<span class="skip">안 해 본 단계 ${sk}개</span>` : '') + (v.hint || '');
    $('#wT').textContent = `${cur + 1}/${N.length} ${N[cur].name}`;
    $('#dots').innerHTML = N.map((n, i) => `<button type="button" data-i="${i}" class="${done[n.id] ? 'done' : ''}" ${i === cur ? 'aria-current="step"' : ''} aria-label="${i + 1}단계 ${n.name}${done[n.id] ? ', 해 봤어요' : ''}" title="${n.name}"></button>`).join('');
    $('#prev').disabled = !cur; $('#next').disabled = end;
    const on = def.notes.filter(n => !n.on || done[n.on]);
    $('#cnt').textContent = on.length; $('#notes').innerHTML = on.map(n => `<div><b>${n.t}</b>${n.b}</div>`).join('');
    if (armed) arm(armed);
    // 초점을 잃지 않게: 있던 곳 → (재생 중이면) 건너뛰기 → 큰 단추 → 장면 제목 순서로 찾는다
    const moved = last !== k && !(o && o.pager), was = !moved && fk && document.querySelector(fk);
    if (last !== k) { $('#body').scrollTop = 0; $('#dg').scrollTop = 0; if (last !== null) scrollTo(0, 0); }
    if (moved || fk) (was && !was.disabled ? was : busy ? $('#foot .sub') : big()).focus({ preventScroll: true });
    last = k;
  }
  /** 끌거나 재생하는 동안에는 data-live 조각만 갈아 끼운다 (손에 쥔 막대를 놓치지 않게). */
  function patch() {
    const t = document.createElement('template'); t.innerHTML = def.board(id(), S());
    t.content.querySelectorAll('[data-live]').forEach(n => {
      const old = $(`#dg [data-live="${n.dataset.live}"]`); if (!old) return;
      [...n.attributes].forEach(a => { if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value); });
      if (old.innerHTML !== n.innerHTML) old.innerHTML = n.innerHTML;
    });
    if (busy) t.content.querySelectorAll('input[data-slide]').forEach(n => { const o = $(`#dg input[data-slide="${n.dataset.slide}"]`); if (o) o.value = n.getAttribute('value'); });
  }
  /** setInterval 을 쓰는 까닭: 보이지 않는 탭에서는 requestAnimationFrame 이 멈춰 재생이 끝나지 않는다. */
  function play(name, from) {
    const p = def.play[name]; if (!p || busy) return;
    const s0 = from || S(), ms = typeof p.ms === 'function' ? p.ms(s0) : p.ms, t0 = performance.now(), finish = () => { clearInterval(busy.timer); busy = null; live = null; push(p.end(s0)); };
    back = held(); hintN = 0; busy = { finish, timer: 0 };
    if (FAST) return finish();
    live = p.at(s0, 0); render();
    if (innerWidth < 900 && !from) document.querySelector('.board').scrollIntoView({ block: 'start' });
    busy.timer = setInterval(() => { const t = (performance.now() - t0) / ms; if (t >= 1) return finish(); live = p.at(s0, t); patch(); }, 30);
  }
  function stop() { if (busy) clearInterval(busy.timer); busy = null; live = null; armed = null; back = null; hintN = 0; }
  function go(i, pager) { if (!N[i]) return; stop(); cur = i; render({ pager }); }
  function undo() { if (busy || H().length < 2) return; H().pop(); stop(); render(); }
  function restart() { stop(); cur = 0; done = {}; hist = {}; last = null; render(); scrollTo(0, 0); }
  function drawer(on) { $('#drawer').hidden = !on; (on ? $('#drawerX') : $('#btnNote')).focus(); }
  function cta(c) {
    if (c === 'next') return go(cur + 1); if (c === 'skip') return busy && busy.finish(); if (c === 'tip') { hintN++; return render(); }
    if (c.startsWith('play:')) return play(c.slice(5));
    const [d, v] = c.split(':'); push(def.act[d](S(), v));
  }

  /* 끌어 놓기: 끌어도 되고, 눌러서 고른 뒤 놓을 곳을 눌러도 된다 (키보드와 휴대폰) */
  function arm(tok) { armed = tok; $('#dg').classList.toggle('armed', !!tok); document.querySelectorAll('[data-tok]').forEach(t => t.setAttribute('aria-pressed', t.dataset.tok === tok)); }
  function put(tok, zone) { arm(null); const r = def.drop(S(), tok, zone); if (r) push(r); }
  let drag = null, swallow = false;
  $('#dg').addEventListener('pointerdown', e => { swallow = false; const t = e.target.closest('[data-tok]'); if (!t || t.disabled || busy || e.button) return; drag = { tok: t.dataset.tok, x: e.clientX, y: e.clientY, el: t, g: null }; });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.g) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.g = drag.el.cloneNode(true); drag.g.removeAttribute('data-tok'); drag.g.classList.add('ghost'); drag.g.style.width = drag.el.offsetWidth + 'px'; document.body.append(drag.g); arm(drag.tok); }
    drag.g.style.left = e.clientX + 'px'; drag.g.style.top = e.clientY + 'px';
    const z = zoneAt(e); document.querySelectorAll('.zone.over').forEach(n => n !== z && n.classList.remove('over')); if (z) z.classList.add('over');
  });
  const zoneAt = e => { const n = document.elementFromPoint(e.clientX, e.clientY); return n && n.closest('#dg [data-zone]'); };
  const drop = e => { if (!drag) return; const d = drag; drag = null; if (!d.g) return; d.g.remove(); swallow = true; setTimeout(() => { swallow = false; }, 0); document.querySelectorAll('.zone.over').forEach(n => n.classList.remove('over')); const z = e.type === 'pointerup' && zoneAt(e); if (z) put(d.tok, z.dataset.zone); else arm(null); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  $('.main').addEventListener('click', e => {
    if (swallow) { swallow = false; return; }
    const c = e.target.closest('[data-cta]'); if (c && !c.disabled) return c.dataset.cta && cta(c.dataset.cta);
    if (busy) return;
    const t = e.target.closest('[data-tok]'); if (t && !t.disabled && !(armed && t.closest('[data-zone]') && armed !== t.dataset.tok)) { arm(armed === t.dataset.tok ? null : t.dataset.tok); return; }
    const z = e.target.closest('[data-zone]'); if (z && armed) return put(armed, z.dataset.zone);
    const p = e.target.closest('[data-play]'); if (p && !p.disabled) return play(p.dataset.play);
    const b = e.target.closest('[data-do]'); if (b && !b.disabled) push(def.act[b.dataset.do](S(), b.dataset.v));
  });
  $('#dg').addEventListener('input', e => { const n = e.target.dataset.slide; if (!n || busy) return; live = def.slide[n](H()[H().length - 1], +e.target.value); e.target.setAttribute('aria-valuetext', e.target.value); patch(); });
  $('#dg').addEventListener('change', e => { const n = e.target.dataset.slide; if (!n || busy) return; live = null; push((def.slideEnd && def.slideEnd[n] || def.slide[n])(H()[H().length - 1], +e.target.value)); });
  $('#body').addEventListener('input', e => { if (e.target.id === 'say') H()[H().length - 1].text = e.target.value; });
  $('#prev').onclick = () => go(cur - 1, true); $('#next').onclick = () => go(cur + 1, true);
  $('#dots').onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i, true); };
  $('#undo').onclick = undo; $('#redo').onclick = () => { stop(); hist[id()] = null; render(); };
  $('#btnRestart').onclick = restart; $('#btnNote').onclick = () => drawer($('#drawer').hidden); $('#drawerX').onclick = () => drawer(false);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA') { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === 'Escape') { if (!$('#drawer').hidden) return drawer(false); if (armed) return arm(null); }
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.type === 'range') return;
    if (e.code === 'KeyN') return drawer($('#drawer').hidden);
    if (!$('#drawer').hidden) return;
    if (e.code === 'KeyS' && busy) return busy.finish();
    if (e.code === 'KeyZ') return undo();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.zone) { e.preventDefault(); return armed && put(armed, e.target.dataset.zone); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1), true); }
  });
  $('#ttl').tabIndex = -1;
  render({ pager: true });
}
