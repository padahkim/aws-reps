/* 섹션 10 실습들이 함께 쓰는 뼈대 — 장면 이동, 되돌리기, 끌어 놓기, 힌트, 개념 노트, 진도 저장. 섹션 5 실습의 뼈대에서 가져왔다.
   앱은 실습 폴더 안의 파일만 합치므로 다른 폴더의 shell.js·shell.css 는 이 파일을 가리키는 심볼릭 링크다.

   장면 = { id, nav, ctx, title, text, init(), act{}, goals(s), tell(s), board(s), hint[2], next }
   실습이 끝나면 bye 와 함께 after: [[실습 id, 버튼 글, "big" | "small"]] 로 가는 버튼이 나온다. big 은 큰 화면에서만, small 은 좁은 화면에서만 보인다.
   상태는 장면마다 따로 쌓는다. act 는 복사본을 고치고, false 를 돌려주면 없던 일이 된다.
   누르는 것은 data-act(+ data-arg), 막대는 input[data-act], 끄는 것은 data-drag → data-drop 이고 act.drop([무엇, 어디]) 로 온다.
   끄는 대신 한 번 눌러 집고, 놓을 곳을 눌러도 된다(키보드도 같다). 끄는 것이 있는 장면은 drag: true 를 적어 두 방법을 함께 안내한다.
   손가락으로 끌 때는 집은 것만 화면을 밀지 않고(touch-action), 화면 끝에 닿으면 저절로 민다. */
(() => {
  "use strict";
  const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]fast=1/.test(location.search);
  const $ = q => document.querySelector(q);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const svg = (d, w = 1.8) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const OK = svg("M3 8.5 6.5 12 13 4.5", 2.4), NO = svg("M4 4l8 8M12 4l-8 8", 2.2), DOT = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>';

  /* 다시 그릴 때 바뀐 곳만 고친다 — 끄는 막대, 초점, 나타나는 움직임이 끊기지 않게 */
  const keyOf = n => n && n.dataset ? n.dataset.k : undefined;
  function morph(a, b) {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    if (a.nodeType !== 1) return;
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    if (a.nodeName === "TEXTAREA") return;
    if (a.nodeName === "INPUT") { if (a.value !== b.getAttribute("value")) a.value = b.getAttribute("value"); return; }
    kids(a, b);
  }
  function kids(a, b) {
    const keyed = {};
    for (const n of a.childNodes) if (keyOf(n)) keyed[keyOf(n)] = n;
    const wants = [...b.childNodes], n = wants.length;
    wants.forEach((want, i) => {
      let have = a.childNodes[i];
      const k = keyOf(want);
      if (k && keyed[k] && keyed[k] !== have) { a.insertBefore(keyed[k], have || null); have = keyed[k]; }
      if (have && have.nodeName === want.nodeName && keyOf(have) === k) morph(have, want);
      else a.insertBefore(want, have || null);
    });
    while (a.childNodes.length > n) a.lastChild.remove();
  }
  function paint(el, html) {
    const t = document.createElement("template");
    t.innerHTML = html;
    kids(el, t.content);
  }

  window.Lab = {
    esc, OK, NO, CALM,
    says: (who, role, text) => `<blockquote class="says"><p>“${text}”</p><footer><b>${who}</b> ${role}</footer></blockquote>`,
    word: (w, d) => `<p class="word"><b>${w}</b> ${d}</p>`,
    /** 요구가 지켜졌는지 보여 주는 줄. ok 가 null 이면 아직 모름. */
    rule: (t, ok, note) => `<li class="${ok === null ? "" : ok ? "ok" : "no"}">${ok === null ? DOT : ok ? OK : NO}<span>${t}${note ? `<small>${note}</small>` : ""}</span></li>`,
    start
  };

  function start(L) {
    const scenes = L.scenes, ids = scenes.map(s => s.id), wide = document.body.hasAttribute("data-wide");
    const P = load();
    let cur = Math.max(0, ids.indexOf(P.at)), hist = {}, led = {}, hint = 0, held = null, moved = null, busy = null, lastSoft = null, drag = null, noteOpen = false, sure = false, essay = { text: "", open: false, marks: {} };

    function load() {
      const p = { done: {}, at: ids[0] };
      try {
        const raw = JSON.parse(localStorage.getItem(L.key));
        if (raw && typeof raw === "object") { ids.forEach(i => { if (raw.done && raw.done[i] === true) p.done[i] = true; }); if (ids.includes(raw.at)) p.at = raw.at; }
      } catch { /* 저장이 막혔거나 깨졌으면 처음부터 */ }
      return p;
    }
    function save() { P.at = ids[cur]; try { localStorage.setItem(L.key, JSON.stringify(P)); } catch { /* 저장 없이 계속 */ } }

    const sc = () => scenes[cur];
    const H = () => hist[sc().id] || (hist[sc().id] = [sc().init()]);
    const top = () => H()[H().length - 1];
    const goals = () => sc().say ? [["내 말로 답해 보기", essay.open]] : sc().goals(top());
    const fn = n => (sc().act && sc().act[n]) || (L.act && L.act[n]);
    const val = (x, ...a) => typeof x === "function" ? x(...a) : x;

    /* ── 조작 ── */
    function act(name, arg, soft) {
      if (busy) { busy.stop(); return; }
      const f = fn(name), next = structuredClone(top());
      if (!f) return;
      const r = f(next, arg);
      held = null;
      if (r === false) return render();
      if (soft && lastSoft === name) H()[H().length - 1] = next; else H().push(next);
      lastSoft = soft ? name : null; hint = 0;
      if (r && r.play) play(...r.play); else settle();
      render();
      if (!soft) show();
    }
    function play(name, from, to, ms) {
      const set = v => { const n = structuredClone(top()); fn(name)(n, v); H()[H().length - 1] = n; };
      if (CALM) { set(to); return settle(); }
      const t0 = performance.now();
      const stop = () => { clearInterval(busy.id); busy = null; set(to); settle(); render(); show(); };
      busy = { stop, id: setInterval(() => { const p = (performance.now() - t0) / ms; if (p >= 1) return stop(); set(from + (to - from) * p); render(); }, 40) };
    }
    function settle() { if (!busy && goals().every(g => g[1])) { P.done[sc().id] = true; save(); } }
    /** 좁은 화면에서는 결과가 그림 아래에 있으니, 안 보이면 보이는 데까지만 민다. 목표를 이뤘으면 다음 단추까지 보이게 한다.
        막대는 손을 뗀 때(soft) 부르고, 장면마다 처음 이룬 때 한 번만 민다 — 그 뒤에는 그림을 보며 더 움직일 수 있게. */
    function show(soft) {
      if (wide || busy || sc().say) return;
      const met = goals().every(g => g[1]);
      if (soft && (!met || led[sc().id])) return;
      if (met) led[sc().id] = true;
      const r = $(met ? "#result .foot" : "#result .tell");
      if (r && (r.getBoundingClientRect().bottom > innerHeight || r.getBoundingClientRect().top < 0)) r.scrollIntoView({ block: "nearest", behavior: CALM ? "auto" : "smooth" });
    }
    /** 답을 연 뒤 다음 실습 단추까지 보이게 민다. 답의 첫 줄이 화면 밖으로 나갈 만큼 길면 그대로 둔다. */
    function showEnd() {
      const e = $(".end"), a = $(".mine") || $(".ask");
      if (e && a && e.getBoundingClientRect().bottom - a.getBoundingClientRect().top < innerHeight - 70) e.scrollIntoView({ block: "nearest", behavior: CALM ? "auto" : "smooth" });
    }
    function go(i) {
      if (busy) busy.stop();
      if (i < 0 || i >= scenes.length) return;
      cur = i; hint = 0; held = null; lastSoft = null; save(); render();
      scrollTo(0, 0); $("#brief").scrollTop = 0; $("#side").scrollTop = 0;
      $("#ttl").focus({ preventScroll: true });
    }

    /* ── 그리기 ── */
    function sayBox(S, end) {
      const marks = S.checks.map((c, i) => `<li><button type="button" data-mark="${i}" aria-pressed="${!!essay.marks[i]}"><i>${essay.marks[i] ? OK : ""}</i><span>${c}</span></button></li>`).join("");
      return essay.open
        ? (essay.text.trim() ? `<p class="mine">${esc(essay.text)}</p>` : "") + `<p class="ask">내 답에 들어 있던 것을 눌러 표시하세요.</p><ul class="marks">${marks}</ul><p class="model"><b>이렇게 답할 수도 있어요</b>${S.answer}</p>` + end + '<div class="foot"><button type="button" class="sub" data-ui="rewrite">다시 써 보기</button></div>'
        : `<label class="ask" for="essay">${S.ask}</label><textarea id="essay" rows="3" placeholder="편하게 써 보세요. 소리 내어 말해도 좋아요."></textarea><div class="foot"><button type="button" class="cta" data-ui="reveal">내 답 확인하기</button></div>` + end;
    }
    /* 다시 그리면서 누른 것이 사라지거나 꺼지면 초점이 맨 위로 튄다 — 같은 조작, 없으면 결과 칸으로 돌려놓는다 */
    const sameAs = el => { const k = ["drag", "act", "ui", "go", "drop"].find(n => el.dataset && el.dataset[n] !== undefined); return k && `[data-${k}="${CSS.escape(el.dataset[k])}"]${el.dataset.arg !== undefined ? `[data-arg="${CSS.escape(el.dataset.arg)}"]` : ""}:not(:disabled)`; };
    function render() {
      const was = document.activeElement, sel = was && was !== document.body ? sameAs(was) : null;
      draw();
      // 놓을 곳은 놓고 나면 초점을 받을 수 없는 칸으로 돌아간다 → 방금 옮긴 것으로
      const zone = was && was.dataset && was.dataset.drop !== undefined && !was.hasAttribute("tabindex");
      if (!was || was === document.body || (was.isConnected && !was.disabled && !zone && document.activeElement === was)) return;
      const to = zone ? (moved !== null && $(`[data-drag="${CSS.escape(moved)}"]:not(:disabled)`)) || $("#result") : (sel && $(sel)) || (essay.open && $("[data-mark]")) || $("#result");
      to.focus({ preventScroll: true });
    }
    function draw() {
      const S = sc(), s = top(), G = goals(), met = G.every(g => g[1]), open = met || (P.done[S.id] && (S.say || H().length < 2)), tell = S.say ? null : busy ? null : S.tell(s), last = cur === scenes.length - 1,
        end = last && open ? `<div class="end"><p>${L.bye}</p>${L.after.map(([id, t, only]) => `<a class="cta ${only || ""}" href="/labs/${id}" target="_top">${t}</a>`).join("")}</div>` : "";
      const skipped = scenes.slice(0, cur).filter(x => !P.done[x.id]).length;
      paint($("#steps"), `<button type="button" class="ar" data-go="${cur - 1}" ${cur ? "" : "disabled"} aria-label="앞 장면">${svg("M10 3.5 5.5 8l4.5 4.5")}</button>
        <div class="at"><span><b>${cur + 1}/${scenes.length}</b> ${S.nav}</span><ol>${scenes.map((x, i) => `<li><button type="button" data-go="${i}" class="${P.done[x.id] ? "fin" : ""}" ${i === cur ? 'aria-current="step"' : ""} aria-label="${i + 1}번 장면 ${x.nav}${P.done[x.id] ? ", 해 봄" : ""}"></button></li>`).join("")}</ol></div>
        <button type="button" class="ar" data-go="${cur + 1}" ${last ? "disabled" : ""} aria-label="다음 장면">${svg("M6 3.5 10.5 8 6 12.5")}</button>`);
      paint($("#brief"), `${skipped ? `<p class="skip">안 해 본 장면이 ${skipped}개 있어요. 앞의 일이 이미 일어난 것으로 보여 드려요.</p>` : ""}<p class="ctx">${val(S.ctx, s) || ""}</p><h2 id="ttl" tabindex="-1">${S.title}</h2><div class="text">${val(S.text, s)}${val(S.drag, s) && !S.say ? '<p class="how">끌어서 옮겨요. 한 번 눌러 집고, 놓을 곳을 눌러도 돼요.</p>' : ""}</div>${S.say ? sayBox(S.say, end) : ""}`);
      paint($("#board"), S.board(s, { busy: !!busy, held }));
      const tip = val(S.hint, s);
      paint($("#result"), `<div class="tell ${tell ? tell[0] : "idle"}">${busy ? "<b>시간이 흐르고 있어요</b>" : tell ? `<b>${tell[1]}</b><p>${tell[2]}</p>` : ""}</div>` +
        (S.say ? "" : `<ul class="goals" aria-label="목표">${G.map(g => Lab.rule(g[0], g[1] ? true : null)).join("")}</ul>`) +
        (hint && tip && !met ? `<p class="hint">${tip[hint - 1]}</p>` : "") +
        `<div class="foot">${busy ? '<button type="button" class="cta" data-ui="skip">끝까지 바로 보기</button>'
          : S.say ? ""
          : end ? end : `<button type="button" class="cta" data-go="${cur + 1}" ${open ? "" : "disabled"}>${open ? S.next : "목표를 이루면 다음으로 가요"}</button>` + (tip && !met && hint < 2 ? `<button type="button" class="sub" data-ui="hint">${hint ? "하나 더 알려 주세요" : "막히면 힌트 보기"}</button>` : "")}</div>`);
      $("#undo").disabled = !!busy || H().length < 2; $("#redo").disabled = !!busy || H().length < 2;
      if ($("#essay") && $("#essay").value !== essay.text) $("#essay").value = essay.text;
      // 집은 것이 있으면 놓을 수 있는 곳을 누를 수 있게 한다
      document.querySelectorAll("[data-drop]").forEach(el => { if (held !== null) { el.classList.add("can"); el.tabIndex = 0; el.setAttribute("role", "button"); } });
      document.querySelectorAll("[data-drag]").forEach(el => el.setAttribute("aria-pressed", el.dataset.drag === held));
      const known = L.notes.filter(n => P.done[n.on] || ids.indexOf(n.on) < cur);
      $("#cnt").textContent = known.length;
      $("#notes").hidden = !noteOpen;
      if (noteOpen) paint($("#noteList"), (known.length ? known : [{ t: "아직 비어 있어요", b: "장면을 하나 마칠 때마다 배운 말이 쌓여요." }]).map(n => `<li><b>${n.t}</b><p>${n.b}</p></li>`).join(""));
      $("#reset").textContent = sure ? "기록을 지울까요?" : "처음부터";
    }

    /* ── 누르기와 끌기 ── */
    const drop = (what, el) => { moved = what; act("drop", [what, el.dataset.drop]); };
    let skipClick = false;
    document.addEventListener("click", e => {
      if (skipClick) { skipClick = false; e.preventDefault(); return; }
      const t = e.target, el = q => t.closest(q);
      if (sure && !el("#reset")) { sure = false; render(); }
      const d = el("[data-drag]"), z = el("[data-drop]"), a = el("[data-act]");
      // 집은 채로 다른 칸을 누르면, 그 칸에 이미 놓인 것을 눌렀더라도 거기 놓는다
      const from = held !== null && $(`[data-drag="${CSS.escape(held)}"]`), home = from && from.closest("[data-drop]");
      if (from && z && z !== home && held !== (d && d.dataset.drag)) return drop(held, z);
      if (d && !d.disabled) { if (busy) return busy.stop(); held = held === d.dataset.drag ? null : d.dataset.drag; return render(); }
      if (held !== null && z) return drop(held, z);
      if (a && a.nodeName !== "INPUT" && !a.disabled) return act(a.dataset.act, a.dataset.arg);
      const g = el("[data-go]"), u = el("[data-ui]"), m = el("[data-mark]");
      if (g && !g.disabled) return go(+g.dataset.go);
      if (m) { essay.marks[m.dataset.mark] = !essay.marks[m.dataset.mark]; return render(); }
      if (!u) return;
      const k = u.dataset.ui;
      if (k === "skip") busy && busy.stop();
      if (k === "hint") { hint++; render(); }
      if (k === "reveal") { essay.open = true; settle(); render(); showEnd(); }
      if (k === "rewrite") { essay.open = false; essay.marks = {}; render(); $("#essay").focus(); }
      if (k === "notes") { noteOpen = !noteOpen; render(); if (noteOpen) $("#notes button").focus(); else $("#noteBtn").focus(); }
      if (k === "undo" && H().length > 1) { H().pop(); lastSoft = null; held = null; render(); }
      if (k === "redo") { hist[sc().id] = null; lastSoft = null; held = null; hint = 0; render(); }
      if (k === "reset") { if (!sure) { sure = true; return render(); } sure = false; P.done = {}; hist = {}; led = {}; essay = { text: "", open: false, marks: {} }; go(0); }
    });
    document.addEventListener("input", e => {
      if (e.target.id === "essay") essay.text = e.target.value;
      else if (e.target.dataset.act) act(e.target.dataset.act, +e.target.value, true);
    });
    document.addEventListener("change", e => { if (e.target.nodeName === "INPUT" && e.target.dataset.act) show(true); });
    document.addEventListener("keydown", e => {
      const t = e.target, typing = /^(TEXTAREA|INPUT)$/.test(t.nodeName);
      if ((e.key === "Enter" || e.key === " ") && held !== null && t.dataset && t.dataset.drop !== undefined && !t.dataset.drag) { e.preventDefault(); return drop(held, t); }
      if (e.key === "Escape") { if (noteOpen) { noteOpen = false; render(); $("#noteBtn").focus(); } else if (held !== null) { held = null; render(); } return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") go(cur + 1);
      if (e.key === "ArrowLeft") go(cur - 1);
    });
    const over = (x, y) => { const n = document.elementFromPoint(x, y); return n && n.closest("[data-drop]"); };
    function endDrag() {
      if (!drag) return;
      cancelAnimationFrame(drag.roll);
      if (drag.ghost) drag.ghost.remove();
      document.querySelectorAll(".over").forEach(n => n.classList.remove("over"));
      document.body.classList.remove("dragging"); drag = null;
    }
    document.addEventListener("pointerdown", e => {
      skipClick = false;
      const el = e.target.closest("[data-drag]");
      if (el && !el.disabled && !e.button && !busy) drag = { el, id: el.dataset.drag, x: e.clientX, y: e.clientY, slack: e.pointerType === "mouse" ? 6 : 10 };
    });
    /* 놓을 곳이 화면 밖에 있을 수 있다. 끌고 위나 아래 끝에 가면 화면이 따라간다. */
    function aim() {
      const z = over(drag.px, drag.py);
      document.querySelectorAll(".over").forEach(n => n !== z && n.classList.remove("over"));
      if (z) z.classList.add("over");
    }
    function roll() {
      if (!drag) return;
      const edge = 56, v = drag.py < edge ? drag.py - edge : drag.py > innerHeight - edge ? drag.py - innerHeight + edge : 0;
      if (v) { scrollBy(0, v / 5); aim(); }
      drag.roll = requestAnimationFrame(roll);
    }
    document.addEventListener("pointermove", e => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < drag.slack) return;
        const r = drag.el.getBoundingClientRect();
        drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add("ghost"); drag.ghost.removeAttribute("data-drag");
        Object.assign(drag.ghost.style, { width: r.width + "px", height: r.height + "px", left: r.left + "px", top: r.top + "px" });
        document.body.append(drag.ghost); document.body.classList.add("dragging");
        drag.px = e.clientX; drag.py = e.clientY;
        if (!wide) drag.roll = requestAnimationFrame(roll);
      }
      e.preventDefault();
      drag.ghost.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px) rotate(2deg)`;
      drag.px = e.clientX; drag.py = e.clientY; aim();
    });
    document.addEventListener("pointerup", e => {
      if (!drag || !drag.ghost) { drag = null; return; }
      const z = over(e.clientX, e.clientY), id = drag.id;
      endDrag(); skipClick = true; setTimeout(() => { skipClick = false; }, 0);
      if (z) drop(id, z);
    });
    document.addEventListener("pointercancel", endDrag);

    /* ── 틀 ── */
    document.body.insertAdjacentHTML("afterbegin", `<header class="bar"><h1>${L.title}</h1><nav id="steps" aria-label="장면 이동"></nav><div class="tools"><button type="button" id="noteBtn" data-ui="notes" aria-haspopup="dialog">개념 노트 <i id="cnt">0</i></button><button type="button" id="reset" data-ui="reset">처음부터</button></div></header>
      <main><div id="side"><section id="brief" aria-label="이야기"></section><section id="result" tabindex="-1" aria-label="결과와 목표" aria-live="polite"></section></div>
      <section id="stage" aria-label="직접 해 보는 그림"><div class="back"><span>${L.label}</span><button type="button" id="undo" data-ui="undo">한 번 전으로</button><button type="button" id="redo" data-ui="redo">이 장면 처음으로</button></div><div id="board"></div></section></main>
      <aside id="notes" role="dialog" aria-label="개념 노트" hidden><div><b>개념 노트</b><button type="button" data-ui="notes">닫기</button></div><ul id="noteList"></ul></aside>`);
    settle(); render();
  }
})();
