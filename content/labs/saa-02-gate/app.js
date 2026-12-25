/* 출입 심사대 — 화면과 진행. 문제 데이터는 data.js */
(function () {
  "use strict";
  var DAYS = window.GATE.DAYS, CASES = window.GATE.CASES, PARTS = window.GATE.PARTS;
  var KEY = "saa02.gate.v1";
  var app = document.getElementById("app");
  var day = null;    // 지금 근무 중인 날 (없으면 근무표)
  var queue = [];    // 오늘 남은 방문객
  var cur = null;    // 지금 창구에 온 방문객
  var picks = [];    // 고른 근거
  var done = null;   // 판정 결과
  var today = {};    // 오늘의 첫 시도 기록 — 하루를 마쳐야 P 로 옮긴다 (도중에 나가도 이전 기록이 남는다)
  var P = load();

  /* ── 진도: first[방문객] = 첫 시도에 맞혔는지, days = 마친 날 ── */
  function load() {
    var s = { first: {}, days: [] };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && typeof raw === "object") {
        CASES.forEach(function (c) { if (raw.first && typeof raw.first[c.id] === "boolean") s.first[c.id] = raw.first[c.id]; });
        if (Array.isArray(raw.days)) s.days = DAYS.map(function (_, i) { return i; }).filter(function (i) { return raw.days.indexOf(i) >= 0; });
      }
    } catch (e) { /* 저장이 막혔거나 깨졌으면 처음부터 */ }
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* 저장 없이 계속 */ } }

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function of(d) { return CASES.filter(function (c) { return c.d === d; }); }
  function score(d) { return of(d).filter(function (c) { return P.first[c.id]; }).length; }
  function on(id, fn) { document.getElementById(id).onclick = fn; }
  function show(html) {
    app.innerHTML = html;
    document.getElementById("day").textContent = day === null ? "" : (day + 1) + "일째 · " + DAYS[day].title;
    document.getElementById("home").hidden = day === null;
    document.getElementById("dots").innerHTML = day === null ? "" : of(day).map(function (c) {
      return '<li class="' + (c === cur && !done ? "now" : c.id in today ? (today[c.id] ? "ok" : "no") : "") + '"></li>'; }).join("");
  }
  function top() { document.getElementById("focus").focus({ preventScroll: true }); window.scrollTo(0, 0); }

  /* ── 근무표 ── */
  function roster() {
    day = null; cur = null; done = null;
    var next = DAYS.findIndex(function (_, i) { return P.days.indexOf(i) < 0; });
    var h = '<section class="paper sheet roster"><h2 tabindex="-1" id="focus">' + (next < 0 ? "7일 근무를 모두 마쳤어요" : next === 0 ? "여러분은 AWS의 출입 심사관이에요" : "이어서 근무할까요?") + "</h2>" +
      "<p>" + (next < 0 ? "다시 보고 싶은 날을 골라 보세요. 아래에는 7일 동안 배운 수칙을 모아 두었어요." : "요청이 오면 서류에서 근거를 찾고, 통과시킬지 막을지 정해요. 하루에 새 수칙을 두세 개씩 배워요.") + "</p>";
    PARTS.forEach(function (name, p) {
      h += "<h3>" + name + "</h3>";
      DAYS.forEach(function (D, i) {
        if (D.part !== p) return;
        var fin = P.days.indexOf(i) >= 0;
        h += '<button class="shift' + (i === next ? " todo" : "") + '" data-day="' + i + '"><i>' + (i + 1) + "</i><b>" + D.title + "</b><span>" +
          (fin ? of(i).length + "명 중 " + score(i) + "명 한 번에" : i === next ? "근무 시작" : "방문객 " + of(i).length + "명") + "</span></button>";
      });
    });
    if (next < 0) h += '<h3>7일 동안 배운 수칙</h3><ul class="brief">' + DAYS.map(function (D) { return ruleItems(D); }).join("") + "</ul>";
    show(h + "</section>");
    app.querySelectorAll("[data-day]").forEach(function (b) { b.onclick = function () { startDay(+b.dataset.day); }; });
    top();
  }
  function ruleItems(D) { return D.rules.map(function (r) { return "<li><b>" + r[0] + "</b><span>" + r[1] + "</span></li>"; }).join(""); }

  /* ── 하루 시작과 끝 ── */
  function startDay(d) {
    day = d; cur = null; done = null; today = {};
    var D = DAYS[d];
    show('<section class="paper sheet"><p class="label">' + (d + 1) + '일째 근무</p><h2 tabindex="-1" id="focus">' + D.title + "</h2><p>" + D.intro + '</p><div class="words">' +
      D.words.map(function (w) { return "<div><b>" + w[0] + "</b> " + w[1] + "</div>"; }).join("") + '</div><ul class="brief">' + ruleItems(D) +
      '</ul><div class="acts"><button class="next" id="go">창구 열기</button></div></section>');
    on("go", function () { queue = of(d); nextCase(); });
    top();
  }
  function endDay() {
    cur = null; done = null;
    of(day).forEach(function (c) { P.first[c.id] = today[c.id]; });
    if (P.days.indexOf(day) < 0) P.days.push(day);
    save();
    var list = of(day), last = day === DAYS.length - 1;
    show('<section class="paper sheet"><p class="label">' + (day + 1) + '일째 근무 기록</p><h2 tabindex="-1" id="focus">' + list.length + "명 중 " + score(day) + '명을 한 번에 맞혔어요</h2><ul class="log">' +
      list.map(function (c) {
        var ok = P.first[c.id], ans = c.ans === "allow" ? "허용" : c.ans === "deny" ? "거부" : c.ans;
        return '<li><span class="' + (ok ? "ok" : "no") + '">' + (ok ? "한 번에" : "다시") + "</span><span><b>" + c.who + " · " + (c.a ? c.a + " → " : "") + ans + "</b><br>" + c.why + "</span></li>"; }).join("") +
      '</ul><div class="acts"><button class="next" id="go">' + (last ? "근무표로" : day + 2 + "일째 근무하기") + '</button><button class="sub" id="again">오늘을 다시 근무</button></div></section>');
    on("go", function () { if (last) roster(); else startDay(day + 1); });
    on("again", function () { startDay(day); });
    top();
  }

  /* ── 창구 ── */
  function nextCase() {
    if (!queue.length) return endDay();
    cur = queue.shift(); picks = []; done = null;
    draw(); top();
  }
  function person(name) {
    var c = { "민지": ["#e7b48f", "#3b2a23", "#d98a3d"], "준호": ["#d9a27c", "#1f2322", "#6f93c9"], "서연": ["#efc3a2", "#6a3f2a", "#c77a93"], "하린": ["#e3ad86", "#2c2440", "#7fb59a"],
              "지우": ["#f0c8a8", "#4b2f22", "#b9a13c"], "도윤": ["#d39b74", "#2b2b2b", "#9a7fc0"], "대표": ["#e2ab86", "#8d9490", "#4a5568"], "지사장": ["#dba47e", "#6e6a66", "#8a4b3f"] }[name];
    return '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M8 80c2-20 14-28 32-28s30 8 32 28z" fill="' + c[2] + '"/><path d="M33 44h14v12a7 7 0 0 1-14 0z" fill="' + c[0] + '"/><ellipse cx="40" cy="31" rx="15" ry="18" fill="' + c[0] + '"/><path d="M23 32C21 14 30 8 40 8s20 6 17 24c-3-9-9-12-17-12s-14 3-17 12z" fill="' + c[1] + '"/></svg>';
  }
  function json(doc) {
    return JSON.stringify({ Version: "2012-10-17", Statement: doc.l.map(function (l) {
      var o = { Effect: l.e === "allow" ? "Allow" : "Deny" };
      if (l.p) o.Principal = { AWS: l.p };
      o.Action = l.a;
      if (l.arn) o.Resource = l.arn;   // 신뢰 정책에는 Resource 가 없다
      if (l.cond) o.Condition = l.cond;
      return o; }) }, null, 2);
  }
  function answer(c) { return c.any || c.ev; }
  function pickBtn(id, cls, inner) {
    var key = done && answer(cur).indexOf(id) >= 0 ? " key" + (cur.ans === "deny" ? " bad" : "") : "";
    return '<button class="' + cls + key + '" data-ev="' + id + '" aria-pressed="' + (picks.indexOf(id) >= 0) + '"' + (done ? " disabled" : "") + ">" + inner + "</button>";
  }
  function slip(c) {
    var facts = [["행동", c.a], ["대상", c.r]].concat(c.facts || []);
    var stamp = !done ? "" : '<div class="stamped ' + (c.any ? "desk" : done.v) + '">' + (done.v === "allow" ? "허용" : done.v === "deny" ? "거부" : done.v) + "</div>";
    return '<section><div class="window">' + person(c.who) + '<div><b tabindex="-1" id="focus">' + c.who + "</b><span>" + c.kind + (c.id in today && !done ? " · 다시 옴" : "") + '</span></div></div><div class="paper slip"><p class="label">' + (c.any ? "상담 신청서" : "요청서") + (c.now ? " · 지금 " + c.now : "") + "</p>" +
      (c.any ? '<p class="say">어디로 가면 될까요?</p>' : '<p class="say">“' + c.say + '”</p><dl>' + facts.map(function (f) { return "<dt>" + f[0] + "</dt><dd>" + f[1] + "</dd>"; }).join("") + "</dl>") + stamp + "</div></section>";
  }
  function papers(c) {
    if (c.any) return '<div class="paper doc"><h3>방문객의 고민</h3><p class="att">창구를 정하는 구절을 고르세요</p>' + c.say.map(function (s, i) { return pickBtn("p" + i, "phrase", s); }).join("") + "</div>";
    var h = "";
    if (c.card) h += '<div class="paper doc card"><h3>' + c.card[0] + '</h3><p class="att">' + c.card[1] + "</p>" + pickBtn("card", "line", '<span class="label">' + c.card[2] + "</span><span><code>" + c.card[3] + "</code></span>") + "</div>";
    c.docs.forEach(function (d, i) {
      h += '<div class="paper doc"><h3>' + d.t + '</h3><p class="att">' + d.at + "</p>" +
        (d.l.length ? d.l.map(function (l, j) {
          return pickBtn(i + "-" + j, "line", '<span class="eff ' + l.e + '">' + (l.e === "allow" ? "허용" : "거부") + "</span><span><code>" + l.a + (l.r ? " → " + l.r : "") + "</code><small>" + l.human + "</small></span>"); }).join("") +
          "<details><summary>JSON 원문 보기</summary><pre>" + esc(json(d)) + "</pre></details>" : '<p class="empty">직접 붙은 정책이 없어요.</p>') + "</div>"; });
    return h + pickBtn("none", "none", c.d >= 2 ? "필요한 허용 줄이 빠져 있음" : "이 요청에 맞는 허용 줄이 없음");
  }
  function verdicts(c) {
    var off = picks.length ? "" : " disabled", p = '<p id="hint">' + hint() + "</p>";
    if (c.any) return '<div class="judge desks">' + p + DAYS[c.d].desks.map(function (n) { return '<button class="stamp desk" data-v="' + n + '"' + off + ">" + n + "</button>"; }).join("") + "</div>";
    return '<div class="judge">' + p + '<button class="stamp allow" data-v="allow"' + off + '>허용</button><button class="stamp deny" data-v="deny"' + off + ">거부</button></div>";
  }
  function hint() {
    if (cur.any) return picks.length ? "어느 창구로 보낼까요?" : "결정적인 구절을 먼저 고르세요.";
    if (DAYS[cur.d].multi) return picks.length ? "더 고르거나, 도장을 찍으세요." : "근거를 고르세요. 통과시키려면 필요한 허용 줄을 모두 골라요.";
    return picks.length ? "이제 도장을 찍으세요." : "판정을 가르는 줄을 먼저 고르세요.";
  }
  function note(c) {
    var label = done.ok ? (queue.length ? "다음 방문객" : "하루 마치기") : "다음으로 (이 방문객은 다시 와요)";
    return '<div class="paper note ' + (done.ok ? "ok" : "no") + '" role="status"><h2 tabindex="-1" id="result">' + done.head + "</h2>" + (done.extra ? '<p class="extra">' + done.extra + "</p>" : "") + "<p>" + c.why + "</p>" +
      (c.term ? '<p class="term">' + c.term + "</p>" : "") + '<div class="acts"><button class="next" id="next">' + label + "</button></div></div>";
  }
  function ruleBook() {
    var old = DAYS.slice(0, day).map(ruleItems).join("");
    return '<aside class="paper rules"><h2>' + (DAYS[day].desks ? "창구 안내" : "오늘의 수칙") + '</h2><ol class="new">' + ruleItems(DAYS[day]) + "</ol>" + (old ? "<details><summary>지난 수칙 보기</summary><ol>" + old + "</ol></details>" : "") + "</aside>";
  }
  function draw() {
    var c = cur;
    show(slip(c) + '<section class="docs">' + papers(c) + (done ? note(c) : verdicts(c)) + "</section>" + ruleBook());
    app.querySelectorAll("[data-ev]").forEach(function (b) { b.onclick = function () { choose(b.dataset.ev); }; });
    app.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { judge(b.dataset.v); }; });
    if (done) on("next", nextCase);
  }
  /* 고를 때는 다시 그리지 않는다 — 펼친 JSON 과 포커스를 지킨다 */
  function choose(id) {
    if (!DAYS[cur.d].multi) picks = [id];
    else if (picks.indexOf(id) >= 0) picks = picks.filter(function (x) { return x !== id; });
    else picks = id === "none" ? ["none"] : picks.filter(function (x) { return x !== "none"; }).concat(id);
    app.querySelectorAll("[data-ev]").forEach(function (b) { b.setAttribute("aria-pressed", picks.indexOf(b.dataset.ev) >= 0); });
    app.querySelectorAll("[data-v]").forEach(function (b) { b.disabled = !picks.length; });
    document.getElementById("hint").textContent = hint();
  }
  function judge(v) {
    var c = cur, got = picks.slice().sort().join(","), vOk = v === c.ans;
    var eOk = c.any ? c.any.indexOf(got) >= 0 : got === c.ev.slice().sort().join(",");
    var some = !eOk && !c.any && c.ans === "allow" && picks.every(function (x) { return c.ev.indexOf(x) >= 0; });
    var ok = vOk && eOk;
    if (!(c.id in today)) today[c.id] = ok;
    if (!ok) queue.push(c);
    done = { v: v, ok: ok,
      extra: eOk ? "" : (c.alt && c.alt[got]) || (some ? "고른 줄은 맞지만, 필요한 허용 줄이 하나 더 있어요." : ""),
      head: ok ? (c.any ? "알맞은 창구예요" : "정확한 판정이에요") : vOk ? (c.any ? "창구는 맞았지만 결정적인 구절이 달라요" : "판정은 맞았지만 근거가 달라요") : c.any ? "다른 창구로 가야 해요" : c.ans === "allow" ? "통과시켜야 하는 요청이에요" : "막아야 하는 요청이에요" };
    draw();
    var r = document.getElementById("result");
    r.focus({ preventScroll: true });
    r.parentNode.scrollIntoView({ block: "nearest" });
  }

  on("home", roster);
  roster();
})();
