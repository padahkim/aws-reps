/* "VPC 한눈에"의 화면. 글은 content.js. 주소는 #/ 처음, #/needs 표, #/단계/장. */
(() => {
  "use strict";
  const { TERMS, CARDS, PAIRS, RECALL, STAGES, NEEDS } = window.DATA, KEY = "saa-01-overview.v1", app = document.getElementById("app");
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const rich = s => esc(s).replace(/\{([^}]+)\}/g, (_, w) => `<button type="button" class="term" data-term="${w}">${w}</button>`);
  let saved = { seen: {}, last: "" };
  try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* 저장소를 못 쓰면 기억만 안 한다 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* 위와 같다 */ } };

  const DECK = STAGES.map(s => [...s.c.map(k => ["c", k]), ...s.p.map(k => ["p", k]), ...s.r.map(k => ["r", k]), ...(s.lab ? [["l", s.lab]] : [])]);
  let view = { tab: 0, picks: {}, open: false };

  const KIND = { ">": ["→", "to", "통함"], "x": ["✕", "x", "막힘"], "-": ["–", "li", "이어짐"] };
  function flow(row) {
    return `<div class="flow">${row.split(/ ([>x-]) /).map((p, i) => {
      if (i % 2) { const [mark, cls, say] = KIND[p]; return `<span class="ar ${cls}" role="img" aria-label="${say}">${mark}</span>`; }
      const [body, color] = p.split("!"), [name, sub] = body.split("|");
      return `<span class="nd ${color || "n"}">${rich(name)}${sub ? `<small>${rich(sub)}</small>` : ""}</span>`;
    }).join("")}</div>`;
  }
  const tab = (k, w, on, cls) => `<button type="button" data-tab="${k}" aria-pressed="${on}" class="${cls || ""}">${esc(w)}</button>`;

  function body([kind, k]) {
    if (kind === "c") {
      const c = CARDS[k], v = c.v[view.tab];
      return `<h2 tabindex="-1">${esc(c.t)}</h2><p class="ctx">${rich(c.c)}</p>${c.v.length > 1 ? `<div class="tabs">${c.v.map((x, i) => tab(i, x[0], i === view.tab)).join("")}</div>` : ""}
        <div class="fig">${v[1].map(flow).join("")}</div><p class="say" aria-live="polite">${rich(v[2])}</p><p class="one">${rich(c.o)}</p>${c.m ? `<p class="more">${rich(c.m)}</p>` : ""}`;
    }
    if (kind === "p") {
      const p = PAIRS[k];
      return `<h2 tabindex="-1">어느 쪽일까요?</h2><p class="ctx">요구마다 알맞은 것을 골라 보세요.</p>${p.q.map(([q, a, why], i) => {
        const got = view.picks[i];
        return `<div class="q"><p>${rich(q)}</p><div class="tabs">${p.n.map((n, j) => `<button type="button" data-q="${i}" data-a="${j}" aria-pressed="false" class="${got === undefined ? "" : j === a ? "good" : j === got ? "bad" : ""}">${esc(n)}</button>`).join("")}</div>${got === undefined ? "" : `<p class="why" role="status"><b>${got === a ? "맞아요." : "다시 볼게요."}</b> ${rich(why)}</p>`}</div>`;
      }).join("")}${p.note ? `<p class="more">${rich(p.note)}</p>` : ""}`;
    }
    if (kind === "r") {
      const [q, a] = RECALL[k];
      return `<h2 tabindex="-1">떠올려 보기</h2><p class="ctx">답을 먼저 말해 본 다음 눌러 보세요.</p><p><b>${esc(q)}</b></p>${view.open ? `<p class="ans" role="status">${esc(a)}</p>` : `<p style="margin-top:14px"><button type="button" class="btn" data-open>답 보기</button></p>`}`;
    }
    const [id, title, see] = k;
    return `<h2 tabindex="-1">실습으로 해 보기</h2><p class="ctx">방금 본 것을 손으로 해 보는 실습이에요.</p><p><b>${esc(title)}</b></p><p>${esc(see)}</p><p style="margin:14px 0 8px"><a class="btn" href="/labs/${id}" target="_blank" rel="noopener">실습 열기</a></p><p class="more">새 탭에서 열려요. 끝나면 이 탭으로 돌아오세요. 먼저 끝까지 넘겨 봐도 괜찮아요.</p>`;
  }
  const top = right => `<header class="top"><a href="#/">VPC 한눈에</a><span>${right}</span></header>`;

  function home() {
    const back = /^#\/\d+\/\d+$/.test(saved.last) ? `<a class="btn main" href="${saved.last}">보던 곳부터</a>` : `<a class="btn main" href="#/1/1">처음부터 보기</a>`;
    return top("") + `<main class="wrap"><h1 tabindex="-1">VPC 한눈에</h1><p class="lead">도시락 주문 서비스 ‘한끼’의 네트워크를 만들어 가며, SAA 시험에 나오는 VPC를 처음부터 끝까지 봐요.</p>
      <div class="row">${back}<a class="btn" href="#/needs">시험 직전에 볼 표</a></div>
      <ol class="stages">${STAGES.map((s, i) => { const all = DECK[i].length, seen = Object.keys(saved.seen).filter(x => x.startsWith(i + 1 + "/")).length; return `<li><a href="#/${i + 1}/1" class="${seen >= all ? "done" : ""}"><i>${i + 1}</i><span><b>${esc(s.n)}</b><small>${esc(s.l)}</small></span><em>${Math.min(seen, all)} / ${all}</em></a></li>`; }).join("")}</ol></main>`;
  }
  function needs() {
    let group = "";
    return top("") + `<main class="wrap"><h1 tabindex="-1">이렇게 물으면 이것</h1><p class="lead">시험 문제에 나오는 요구와, 그때 고를 것이에요.</p><table class="need"><thead><tr><th scope="col">요구</th><th scope="col">고를 것</th></tr></thead><tbody>${NEEDS.map(([g, a, b]) => { const h = g !== group ? `<tr class="h"><th colspan="2" scope="rowgroup">${esc(g)}</th></tr>` : ""; group = g; return h + `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td></tr>`; }).join("")}</tbody></table></main><nav class="nav"><a class="btn" href="#/">처음으로</a></nav>`;
  }
  function card(si, ci) {
    const s = STAGES[si], deck = DECK[si], at = `${si + 1}/${ci + 1}`;
    const prev = ci ? `#/${si + 1}/${ci}` : si ? `#/${si}/${DECK[si - 1].length}` : "#/", last = ci === deck.length - 1, next = !last ? `#/${si + 1}/${ci + 2}` : si < STAGES.length - 1 ? `#/${si + 2}/1` : "#/needs";
    return top(`${si + 1}단계 · ${esc(s.n)}`) + `<main class="wrap"><div class="crumb"><span>${esc(s.l)}</span><span>${ci + 1} / ${deck.length}</span></div><div class="bars" aria-hidden="true">${deck.map((_, i) => `<i class="${i <= ci ? "on" : ""}"></i>`).join("")}</div>
      <article class="card" data-at="${at}">${body(deck[ci])}</article></main><nav class="nav"><a class="btn" href="${prev}" data-go="prev">이전</a><a class="btn main" href="${next}" data-go="next">${!last ? "다음" : si < STAGES.length - 1 ? `다음 단계: ${esc(STAGES[si + 1].n)}` : "시험 직전에 볼 표"}</a></nav>`;
  }
  function draw(move) {
    const m = /^#\/(\d+)\/(\d+)$/.exec(location.hash), si = m ? m[1] - 1 : -1, ci = m ? m[2] - 1 : -1, ok = m && DECK[si] && DECK[si][ci];
    if (ok) { saved.seen[`${si + 1}/${ci + 1}`] = 1; saved.last = location.hash; save(); }
    app.innerHTML = ok ? card(si, ci) : location.hash === "#/needs" ? needs() : home();
    if (move) { scrollTo(0, 0); const h = app.querySelector("h1,h2"); if (h) h.focus({ preventScroll: true }); }
  }
  const unDef = () => { const d = document.querySelector(".def"); if (d) d.remove(); };
  /* iframe srcdoc 안에서는 # 링크가 바깥 주소로 풀리므로 직접 옮긴다 */
  document.addEventListener("click", e => {
    const el = e.target.closest("a[href^='#/'],button");
    if (!el || !el.classList.contains("term")) unDef();
    if (!el) return;
    if (el.tagName === "A") { e.preventDefault(); location.hash = el.getAttribute("href"); return; }
    const d = el.dataset;
    if (d.term) {
      const was = document.querySelector(".def"), same = was && was.dataset.of === d.term; unDef();
      if (!same) { const box = document.createElement("div"); box.className = "def"; box.dataset.of = d.term; box.setAttribute("role", "status"); box.innerHTML = `<b>${esc(d.term)}</b>${esc(TERMS[d.term] || "")}<button type="button" aria-label="닫기">×</button>`; document.body.append(box); }
      return;
    }
    let again = "";
    if (d.tab) { view.tab = +d.tab; again = `[data-tab="${d.tab}"]`; }
    else if (d.q) { view.picks[d.q] = +d.a; again = `[data-q="${d.q}"][data-a="${d.a}"]`; }
    else if ("open" in d) { view.open = true; }
    else return;
    draw(false); const b = again && app.querySelector(again); if (b) b.focus({ preventScroll: true });
  });
  addEventListener("keydown", e => {
    if (e.key === "Escape") return unDef();
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key === "ArrowRight" ? "next" : e.key === "ArrowLeft" ? "prev" : "", a = k && app.querySelector(`[data-go="${k}"]`);
    if (a) a.click();
  });
  addEventListener("hashchange", () => { view = { tab: 0, picks: {}, open: false }; unDef(); draw(true); });
  draw(false);
})();
