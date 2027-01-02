/* 섹션 1의 새 실습들이 함께 쓰는 뼈대 — 장면 이동, 되돌리기, 끌어 놓기, 지도 위로 요청 보내기, 낱말 풀이, 힌트, 진도 저장.
   앱은 실습 폴더 안의 파일만 합치므로 다른 폴더의 shell.js·shell.css 는 이 파일을 가리키는 심볼릭 링크다.

   장면 = { id, nav, ctx, title, text, init(), act{}, goals(s), tell(s), board(s), hint[2], next }, 마지막 장면은 say{ ask, checks[], answer }
   누르는 것은 data-act(+ data-arg), 끄는 것은 data-drag → data-drop 이고 act.drop([무엇, 어디]) 로 온다.
   끄는 대신 한 번 눌러 집고, 놓을 곳을 눌러도 된다(키보드도 같다).
   조작이 { fly: [[곳, 곳, …], …] } 를 돌려주면 그 순서로 지도(data-at) 위를 점이 지나간 뒤에 결과를 보여 준다.
   낱말은 Lab.t("igw") 처럼 쓰고 뜻은 Lab.start 의 terms 에 적는다. 어느 장면에서든 올리거나 누르면 뜻이 나온다. */
(() => {
  "use strict";
  const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]fast=1/.test(location.search);
  const $ = q => document.querySelector(q);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const svg = (d, w = 1.8) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const OK = svg("M3 8.5 6.5 12 13 4.5", 2.4), NO = svg("M4 4l8 8M12 4l-8 8", 2.2), DOT = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>';
  let TERMS = {};

  /* 다시 그릴 때 바뀐 곳만 고친다 — 초점과 움직임이 끊기지 않게 */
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
    /** 눌러서 뜻을 보는 낱말. 둘째 인자는 화면에 보일 글(없으면 이름 그대로). */
    t: (key, show) => `<button type="button" class="term" data-term="${key}">${show || TERMS[key][0]}</button>`,
    /** 요구가 지켜졌는지 보여 주는 줄. ok 가 null 이면 아직 모름. */
    rule: (t, ok, note) => `<li class="${ok === null ? "" : ok ? "ok" : "no"}">${ok === null ? DOT : ok ? OK : NO}<span>${t}${note ? `<small>${note}</small>` : ""}</span></li>`,
    terms: d => { TERMS = d; },
    start
  };

  function start(L) {
    const scenes = L.scenes, ids = scenes.map(s => s.id), narrow = matchMedia("(max-width: 900px)");
    const P = load();
    let cur = Math.max(0, ids.indexOf(P.at)), hist = {}, hint = 0, held = null, moved = null, busy = null, drag = null, noteOpen = false, sure = false, essay = { text: "", open: false, marks: {} };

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
    const H = () => hist[sc().id] || (hist[sc().id] = [sc().init ? sc().init() : {}]);
    const top = () => H()[H().length - 1];
    const goals = () => sc().say ? [["내 말로 답해 보기", essay.open]] : sc().goals(top());
    const fn = n => (sc().act && sc().act[n]) || (L.act && L.act[n]);
    const val = (x, ...a) => typeof x === "function" ? x(...a) : x;

    /* ── 조작 ── */
    function act(name, arg, soft) {
      if (busy) busy.stop();
      const f = fn(name), next = structuredClone(top());
      if (!f) return;
      const r = f(next, arg);
      held = null;
      if (r === false) return render();
      if (soft && H().soft === name) H()[H().length - 1] = next; else H().push(next);
      H().soft = soft ? name : null; hint = 0;
      if (r && r.fly && !CALM) return fly(r.fly);
      settle(); render();
      if (!soft) show();
    }
    /** 점이 legs 의 곳을 차례로 지난다. 지도에 없는 곳은 건너뛴다. 아무 때나 건너뛸 수 있다. */
    function fly(legs) {
      busy = { stop: () => { clearTimeout(busy.id); document.querySelectorAll(".pkt").forEach(n => n.remove()); busy = null; settle(); render(); show(); } };
      render();
      const board = $("#board"), run = i => {
        if (!busy) return;
        if (i >= legs.length) return busy.stop();
        const box = board.getBoundingClientRect(), leg = legs[i], back = leg.back;
        const pts = (leg.path || leg).map(a => board.querySelector(`[data-at="${a}"]`)).filter(Boolean).map(n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + Math.min(r.height / 2, 34) - box.top]; });
        if (pts.length < 2) return run(i + 1);
        const p = document.createElement("i"), ms = Math.min(2200, 520 * (pts.length - 1));
        p.className = "pkt" + (back ? " back" : ""); p.textContent = back ? "응답" : leg.label || "요청"; p.setAttribute("aria-hidden", "true");
        board.append(p);
        if (i === 0 && narrow.matches) board.querySelector(`[data-at="${(leg.path || leg)[0]}"]`)?.scrollIntoView({ block: "center", behavior: "auto" });
        p.animate(pts.map(([x, y]) => ({ transform: `translate(${x}px,${y}px) translate(-50%,-50%)` })), { duration: ms, easing: "linear", fill: "both" });
        busy.id = setTimeout(() => { p.remove(); run(i + 1); }, ms + 160);
      };
      run(0);
    }
    function settle() { if (!busy && goals().every(g => g[1])) { P.done[sc().id] = true; save(); } }
    /** 좁은 화면에서는 결과가 그림 아래에 있으니, 안 보이면 보이는 데까지만 민다. */
    function show() {
      const r = $("#result .tell");
      if (!r || busy || !r.textContent) return;
      const b = r.getBoundingClientRect(), edge = $("#foot").getBoundingClientRect().top;
      if (b.bottom > edge || b.top < 0) r.scrollIntoView({ block: b.height > edge * .7 ? "start" : "nearest", behavior: CALM ? "auto" : "smooth" });
    }
    function go(i) {
      if (busy) busy.stop();
      if (i < 0 || i >= scenes.length) return;
      cur = i; hint = 0; held = null; save(); render();
      scrollTo(0, 0); $("#read").scrollTop = 0; $("#stage").scrollTop = 0;
      $("#ttl").focus({ preventScroll: true });
    }

    /* ── 그리기 ── */
    function sayBox(S) {
      const marks = S.checks.map((c, i) => `<li><button type="button" data-mark="${i}" aria-pressed="${!!essay.marks[i]}"><i>${essay.marks[i] ? OK : ""}</i><span>${c}</span></button></li>`).join("");
      return essay.open
        ? (essay.text.trim() ? `<p class="mine">${esc(essay.text)}</p>` : "") + `<p class="ask">내 답에 들어 있던 것을 눌러 표시하세요.</p><ul class="marks">${marks}</ul><p class="model"><b>이렇게 답할 수도 있어요</b>${S.answer}</p>`
        : `<label class="ask" for="essay">${S.ask}</label><textarea id="essay" rows="3" placeholder="편하게 써 보세요. 소리 내어 말해도 좋아요."></textarea>`;
    }
    /* 다시 그리면서 누른 것이 사라지거나 꺼지면 초점이 맨 위로 튄다 — 같은 조작, 없으면 결과 칸으로 돌려놓는다 */
    const sameAs = el => { const k = ["drag", "act", "ui", "go", "drop"].find(n => el.dataset && el.dataset[n] !== undefined); return k && `[data-${k}="${CSS.escape(el.dataset[k])}"]${el.dataset.arg !== undefined ? `[data-arg="${CSS.escape(el.dataset.arg)}"]` : ""}:not(:disabled)`; };
    function render() {
      const was = document.activeElement, sel = was && was !== document.body ? sameAs(was) : null;
      draw();
      const zone = was && was.dataset && was.dataset.drop !== undefined && !was.hasAttribute("tabindex");
      if (!was || was === document.body || (was.isConnected && !was.disabled && !zone && document.activeElement === was)) return;
      const to = zone ? (moved !== null && $(`[data-drag="${CSS.escape(moved)}"]:not(:disabled)`)) || $("#result") : (sel && $(sel)) || (essay.open && $("[data-mark]")) || $("#result");
      to.focus({ preventScroll: true });
    }
    function draw() {
      // 통과한 뒤 값을 바꾸면 지금 값으로 다시 판단한다. 해 본 장면에 돌아와 아직 안 건드렸을 때만 그냥 지나간다
      const S = sc(), s = top(), G = goals(), met = G.every(g => g[1]), open = met || (P.done[S.id] && H().length < 2), tell = S.say || busy ? null : S.tell(s), last = cur === scenes.length - 1, end = last && open;
      const skipped = scenes.slice(0, cur).filter(x => !P.done[x.id]).length;
      pop(null);
      paint($("#steps"), `<button type="button" class="ar" data-go="${cur - 1}" ${cur ? "" : "disabled"} aria-label="앞 장면">${svg("M10 3.5 5.5 8l4.5 4.5")}</button>
        <div class="at"><span><b>${cur + 1}/${scenes.length}</b> ${S.nav}</span><ol>${scenes.map((x, i) => `<li><button type="button" data-go="${i}" class="${P.done[x.id] ? "fin" : ""}" ${i === cur ? 'aria-current="step"' : ""} aria-label="${i + 1}번 장면 ${x.nav}${P.done[x.id] ? ", 해 봄" : ""}"></button></li>`).join("")}</ol></div>
        <button type="button" class="ar" data-go="${cur + 1}" ${last ? "disabled" : ""} aria-label="다음 장면">${svg("M6 3.5 10.5 8 6 12.5")}</button>`);
      paint($("#brief"), `${skipped ? `<p class="skip">안 해 본 장면이 ${skipped}개 있어요. 앞의 일이 이미 일어난 것으로 보여 드려요.</p>` : ""}<p class="ctx">${val(S.ctx, s) || ""}</p><h2 id="ttl" tabindex="-1">${S.title}</h2><div class="text">${val(S.text, s)}</div>${S.say ? sayBox(S.say) : ""}`);
      paint($("#board"), S.board(s, { busy: !!busy, held }));
      const tip = val(S.hint, s);
      paint($("#result"), (busy ? '<div class="tell idle"><b>가는 길을 따라가 보세요</b></div>' : tell ? `<div class="tell ${tell[0]}"><b>${tell[1]}</b><p>${tell[2]}</p></div>` : '<div class="tell"></div>') +
        (S.say ? "" : `<ul class="goals" aria-label="목표">${G.map(g => Lab.rule(g[0], g[1] ? true : null)).join("")}</ul>`) +
        (hint && tip && !met ? `<p class="hint">${tip[hint - 1]}</p>` : "") + (end ? `<p class="bye">${L.bye}</p>` : ""));
      paint($("#foot"), busy ? '<button type="button" class="cta" data-ui="skip">결과 바로 보기</button>'
        : S.say && !essay.open ? '<button type="button" class="cta" data-ui="reveal">내 답 확인하기</button>'
        : end ? L.after.map(([id, t], i) => `<a class="${i ? "sub" : "cta"}" href="/labs/${id}" target="_top">${t}</a>`).join("") + '<button type="button" class="sub" data-ui="rewrite">다시 써 보기</button>'
        : `<button type="button" class="cta ${open ? "ready" : ""}" data-go="${cur + 1}" ${open ? "" : "disabled"}>${open ? S.next : "목표를 이루면 다음으로 가요"}</button>` + (tip && !met && hint < 2 ? `<button type="button" class="sub" data-ui="hint">${hint ? "하나 더 알려 주세요" : "막히면 힌트 보기"}</button>` : ""));
      $("#undo").disabled = H().length < 2; $("#redo").disabled = H().length < 2;
      if ($("#essay") && $("#essay").value !== essay.text) $("#essay").value = essay.text;
      document.querySelectorAll("[data-drop]").forEach(el => { if (held !== null) { el.classList.add("can"); el.tabIndex = 0; el.setAttribute("role", "button"); } });
      document.querySelectorAll("[data-drag]").forEach(el => el.setAttribute("aria-pressed", el.dataset.drag === held));
      const known = L.notes.filter(n => P.done[n.on] || ids.indexOf(n.on) < cur);
      $("#cnt").textContent = known.length;
      $("#notes").hidden = !noteOpen;
      if (noteOpen) paint($("#noteList"), (known.length ? known : [{ t: "아직 비어 있어요", b: "장면을 하나 마칠 때마다 배운 말이 쌓여요." }]).map(n => `<li><b>${n.t}</b><p>${n.b}</p></li>`).join(""));
      $("#reset").textContent = sure ? "기록을 지울까요?" : "처음부터";
    }

    /* ── 낱말 풀이: 올리거나, 누르거나, 초점이 가면 ── */
    function pop(el) {
      const box = $("#pop"), on = el && TERMS[el.dataset.term];
      box.hidden = !on;
      document.querySelectorAll(".term[aria-describedby]").forEach(n => n.removeAttribute("aria-describedby"));
      if (!on) return;
      box.innerHTML = `<b>${on[0]}</b>${on[1]}`;
      el.setAttribute("aria-describedby", "pop");
      const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + "px";
      box.style.top = (r.bottom + h + 14 > innerHeight && r.top > h + 14 ? r.top - h - 8 : r.bottom + 8) + "px";
    }
    document.addEventListener("pointerover", e => { if (e.pointerType === "mouse") { const t = e.target.closest(".term"); if (t) pop(t); else if (!e.target.closest("#pop") && document.activeElement?.className !== "term") pop(null); } });
    document.addEventListener("focusin", e => { const t = e.target.closest(".term"); if (t && t.matches(":focus-visible")) pop(t); });
    addEventListener("scroll", () => pop(null), true);

    /* ── 누르기와 끌기 ── */
    const drop = (what, el) => { moved = what; act("drop", [what, el.dataset.drop]); };
    let skipClick = false;
    document.addEventListener("click", e => {
      if (skipClick) { skipClick = false; e.preventDefault(); return; }
      const t = e.target, el = q => t.closest(q), w = el(".term");
      if (w) { e.preventDefault(); return pop(w); }
      pop(null);
      if (sure && !el("#reset")) { sure = false; render(); }
      const d = el("[data-drag]"), z = el("[data-drop]"), a = el("[data-act]");
      if (held !== null && z && !(d && d.dataset.drag === held)) return drop(held, z);
      if (d && !d.disabled) { if (busy) busy.stop(); held = held === d.dataset.drag ? null : d.dataset.drag; return render(); }
      if (a && a.nodeName !== "INPUT" && !a.disabled) return act(a.dataset.act, a.dataset.arg);
      const g = el("[data-go]"), u = el("[data-ui]"), m = el("[data-mark]");
      if (g && !g.disabled) return go(+g.dataset.go);
      if (m) { essay.marks[m.dataset.mark] = !essay.marks[m.dataset.mark]; return render(); }
      if (!u) return;
      const k = u.dataset.ui;
      if (k === "skip") busy && busy.stop();
      if (k === "hint") { hint++; render(); $(".hint")?.scrollIntoView({ block: "nearest" }); }
      if (k === "reveal") { essay.open = true; settle(); render(); $("#read").scrollTop = 0; }
      if (k === "rewrite") { essay.open = false; essay.marks = {}; render(); $("#essay").focus(); }
      if (k === "notes") { noteOpen = !noteOpen; render(); if (noteOpen) $("#notes button").focus(); else $("#noteBtn").focus(); }
      if (k === "undo" && H().length > 1) { if (busy) busy.stop(); H().pop(); H().soft = null; held = null; render(); }
      if (k === "redo") { if (busy) busy.stop(); hist[sc().id] = null; held = null; hint = 0; render(); }
      if (k === "reset") { if (!sure) { sure = true; return render(); } sure = false; if (busy) busy.stop(); P.done = {}; hist = {}; essay = { text: "", open: false, marks: {} }; go(0); }
    });
    document.addEventListener("input", e => {
      if (e.target.id === "essay") essay.text = e.target.value;
      else if (e.target.dataset.act) act(e.target.dataset.act, +e.target.value, true);
    });
    document.addEventListener("change", e => { if (e.target.dataset.act) show(); });
    document.addEventListener("keydown", e => {
      const t = e.target, typing = /^(TEXTAREA|INPUT)$/.test(t.nodeName);
      if ((e.key === "Enter" || e.key === " ") && held !== null && t.dataset && t.dataset.drop !== undefined && !t.dataset.drag) { e.preventDefault(); return drop(held, t); }
      if (e.key === "Escape") { if (!$("#pop").hidden) return pop(null); if (noteOpen) { noteOpen = false; render(); $("#noteBtn").focus(); } else if (held !== null) { held = null; render(); } return; }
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
      const edge = 70, v = drag.py < edge ? drag.py - edge : drag.py > innerHeight - edge ? drag.py - innerHeight + edge : 0;
      if (v) { (narrow.matches ? window : $("#stage")).scrollBy(0, v / 5); aim(); }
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
        drag.roll = requestAnimationFrame(roll);
      }
      e.preventDefault();
      drag.ghost.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px) rotate(1.5deg)`;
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
      <main><div id="side"><div id="read"><section id="brief" aria-label="이야기"></section><section id="result" tabindex="-1" aria-label="결과와 목표" aria-live="polite"></section></div><div id="foot"></div></div>
      <section id="stage" aria-label="직접 해 보는 그림"><div class="back"><span>${L.label}</span><button type="button" id="undo" data-ui="undo">한 번 전으로</button><button type="button" id="redo" data-ui="redo">이 장면 처음으로</button></div><div id="board"></div></section></main>
      <div id="pop" role="tooltip" hidden></div>
      <aside id="notes" role="dialog" aria-label="개념 노트" hidden><div><b>개념 노트</b><button type="button" data-ui="notes">닫기</button></div><ul id="noteList"></ul></aside>`);
    settle(); render();
  }
})();
