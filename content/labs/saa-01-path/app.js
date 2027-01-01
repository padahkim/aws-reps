/* 요청이 사라지는 곳 — 화면과 진행. 길 계산은 sim.js, 단계 데이터는 stages.js */
(function () {
  "use strict";
  var STAGES = window.STAGES, CTL = window.CTL, PROBES = window.PROBES, SIM = window.SIM;
  var KEY = "saa01.path.v1";
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (id) { return document.getElementById(id); };
  var done = load();          // 마친 단계 id
  var at = 0, S, s;           // 지금 단계, 그 데이터, 설정값
  var results, met, trip;     // 요청별 마지막 결과, 채운 목표, 지금 보여 주는 여행
  var sent, guess;            // 그림 지도: 이 단계에서 한 번이라도 보냈는지, 보내기 전에 짚은 자리
  var ART = window.ART;
  var IP = { me: "198.51.100.7", bad: "192.0.2.66", upd: "203.0.113.80", s3: "같은 리전", web: "10.0.1.10", webOut: "203.0.113.10", nat: "203.0.113.20", appA: "10.0.2.10", appB: "10.0.4.10" };

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY));
      return STAGES.map(function (x) { return x.id; }).filter(function (id) { return raw && Array.isArray(raw.done) && raw.done.indexOf(id) >= 0; });
    } catch (e) { return []; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ done: done })); } catch (e) { /* 저장 없이 계속 */ } }
  function copy(o) { var r = {}, k; for (k in o) r[k] = o[k]; return r; }
  function has(id) { return S.show.indexOf(id) >= 0; }

  /* ── 지도 ── */
  var NAME = { me: "내 브라우저", bad: "수상한 IP", upd: "업데이트 서버", s3: "S3", igw: "인터넷 게이트웨이", gwe: "S3 엔드포인트", nacl: "NACL",
    rtPub: "라우팅 테이블", rtA: "라우팅 테이블", rtB: "라우팅 테이블", sgWeb: "보안 그룹", sgApp: "보안 그룹", web: "웹 서버", appA: "앱 서버", appB: "앱 서버 b", natA: "NAT 게이트웨이", natB: "NAT 게이트웨이" };
  /* 처음 보내기 전에는 "어디서 멈출까"를 짚고, 그 뒤로는 그 자리의 설정으로 간다 */
  function ctlAt(id) { return S.ctl.filter(function (c) { return CTL[c].at === id; })[0]; }
  function drawMap() {
    var hits = {};
    if (sent) S.ctl.forEach(function (c) { hits[CTL[c].at] = CTL[c].t + " 설정으로 가기"; });
    else Object.keys(S.guess).forEach(function (id) { hits[id] = NAME[id] + " 짚기"; });
    ART.draw($("map"), S.art, s, { show: S.show, blind: S.blind, ip: IP, hits: hits, guessing: !sent, guess: sent ? null : guess });
    $("map").querySelectorAll("[data-hit]").forEach(function (g) {
      g.onclick = function () { tap(g.dataset.n); };
      g.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(g.dataset.n); } };
    });
  }
  function tap(id) {
    if (!sent) {
      guess = guess === id ? null : id;
      drawMap(); drawLog();
      $("map").querySelector('[data-n="' + id + '"]').focus({ preventScroll: true });
      return;
    }
    var f = $("panel").querySelector('[data-c="' + ctlAt(id) + '"]');
    f.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
    f.querySelector("input:checked").focus({ preventScroll: true });
    $("panel").querySelectorAll("fieldset").forEach(function (x) { x.classList.toggle("here", x === f); });
  }
  /* ── 보내기 ── */
  function send(probe) {
    stop();
    var first = !sent;
    sent = true;
    drawMap();
    if (first) drawPanel();
    trip = SIM.run(probe, s);
    trip.probe = probe;
    trip.guess = first && probe === S.probes[0] ? guess : null;
    trip.n = 0;
    if (expected()) trip.hops[trip.hops.length - 1].good = true;
    if (S.id === "reply") trip.hops.forEach(look);
    trip.hide = !!S.blind && !trip.ok;
    trip.end = trip.hide ? 0 : trip.hops.length - 1;
    var box = $("board").getBoundingClientRect();
    if (trip.end && !still.matches && (box.top < 0 || box.top > window.innerHeight * 0.4)) $("board").scrollIntoView({ behavior: "smooth", block: "start" });
    if (still.matches) trip.n = trip.end;
    step();
  }
  function step() {
    if (trip.n >= trip.end && (still.matches || trip.jump || !trip.end)) { ART.all($("map"), trip.hops, trip.end); finish(); drawLog(true); reveal(); return; }
    drawLog(false);
    ART.go($("map"), trip.hops, trip.n, false, function () {
      if (trip.n < trip.end) { trip.n++; step(); } else { finish(); drawLog(true); reveal(); }
    });
  }
  /* 좁은 화면: 지도가 길어 결과가 가려지면 결과 머리가 보이는 데까지만 내린다 */
  function reveal() {
    var gap = $("log").getBoundingClientRect().top + 110 - $("send").getBoundingClientRect().top;
    if (window.innerWidth <= 760 && gap > 0) window.scrollBy({ top: gap, behavior: still.matches ? "auto" : "smooth" });
  }
  function stop() { ART.halt(); }
  /* 검문소에서 번호 순서대로 대조한 줄을 봉투 위에 하나씩 띄운다 */
  function look(x) {
    if (x.at === "nacl" && !x.back) x.look = s.block !== "n90" ? ["100번 443 허용 ✓"] : trip.probe === "bad" ? ["90번 수상한 IP 거부"] : ["90번 주소가 달라요", "100번 443 허용 ✓"];
    else if (x.at === "nacl") x.look = s.naclOut === "eph" ? ["100번 1024–65535 ✓"] : [s.naclOut === "443" ? "100번 443 ✕" : "맞는 줄 없음", "* 모두 거부"];
    else if (x.at === "sgWeb" && x.back) x.look = ["기억한 요청의 답장 ✓"];
  }
  function finish() {
    results[trip.probe] = trip;
    S.goals.forEach(function (g, i) { if (g.ok(results, s)) met[i] = true; });
    drawGoals();
    var all = S.goals.every(function (_, i) { return met[i]; });
    if (all && $("learn").hidden) {
      if (done.indexOf(S.id) < 0) { done.push(S.id); save(); drawNav(); }
      drawLearn();
    }
  }
  function drawLog(last) {
    var h;
    if (!trip && !sent) h = '<div class="ask"><b>' + S.ask[0] + "</b><p>" + S.ask[1] + "</p>" + (guess ? '<p class="mine"><b>' + NAME[guess] + "</b>" + (S.about && ctlAt(guess) ? " " + S.about[ctlAt(guess)] : " 자리를 짚었어요. 이제 보내 보세요.") + "</p>" : "") + "</div>";
    else if (!trip) h = '<p class="idle">' + (Object.keys(results).length ? "" : "보낼 요청을 눌러 보세요. 지도에서 고칠 자리를 누르면 그 설정으로 가요.") + "</p>";
    else if (trip.hide) {
      h = '<p class="end bad"><b>응답이 없어요</b>시간이 다 되도록 답장이 오지 않았어요.</p><button type="button" class="link" id="peek">막힌 곳 보기(힌트)</button>';
    } else {
      var cur = trip.hops[trip.n];
      h = '<p class="end ' + (!last ? "" : trip.ok ? "good" : expected() ? "good" : "bad") + '"><b>' +
        (!last ? (cur.back ? "답장 · " : "요청 · ") + NAME[cur.at] : trip.ok ? "다녀왔어요" : expected() ? "바라던 대로 막혔어요" : "여기서 막혔어요 · " + NAME[trip.at]) + "</b>" + cur.say + "</p>";
      if (last) h += (trip.guess ? '<p class="mine"><b>내 예상 · ' + NAME[trip.guess] + "</b> " + S.guess[trip.guess] + "</p>" : "") + compare();
      if (last) h += '<details><summary>지나온 길 ' + trip.hops.length + "칸 보기</summary><ol>" + trip.hops.map(function (x) {
        return "<li" + (x.stop ? ' class="stop"' : x.back ? ' class="back"' : "") + "><b>" + NAME[x.at] + "</b> " + x.say + "</li>"; }).join("") + "</ol></details>";
      else h += '<button type="button" class="link" id="skip">끝까지 바로 보기</button>';
    }
    $("log").innerHTML = h;
    if ($("peek")) $("peek").onclick = function () { trip.hide = false; trip.end = trip.hops.length - 1; trip.n = 0; step(); };
    if ($("skip")) $("skip").onclick = function () { stop(); trip.n = trip.end; trip.jump = true; step(); };
  }
  /* 막히는 것이 목표인 요청. 수상한 IP 가 답장 길에서 막힌 것은 모두가 막힌 것이라 성공이 아니다 */
  function expected() { return trip.probe === "in" || (trip.probe === "bad" && !trip.hops[trip.hops.length - 1].back && s.block === "n90"); }

  /* 패킷에 적힌 주소와 그 자리에 적힌 것을 나란히 놓는다 */
  var WHO = { web: ["me", "web", "443"], bad: ["bad", "web", "443"], outA: ["appA", "upd", "443"], outB: ["appB", "upd", "443"], s3: ["appA", "s3", "443"], "in": ["me", "appA", ""], webapp: ["web", "appA", "8080"] };
  var KEYS = { web: "rtPub", bad: "nacl", outA: "rtA", outB: "rtB", s3: "rtA", webapp: "sgApp" };   // 통과했을 때 대조해 보여 줄 자리
  function li(mark, main, sub) { return '<li class="' + { "✓": "yes", "✕": "no", "·": "skip" }[mark] + '"><i>' + mark + '<span class="sr">' + { "✓": " 맞음", "✕": " 안 맞음", "·": " 보지 않음" }[mark] + "</span></i><span><code>" + main + "</code><small>" + sub + "</small></span></li>"; }
  function compare() {
    var at = trip.ok ? KEYS[trip.probe] : trip.at, last = trip.hops[trip.hops.length - 1], who = WHO[trip.probe];
    var back = trip.ok ? trip.probe === "web" : !!last.back, from = IP[who[0]], to = who[1] === "web" ? IP.webOut : who[1] === "s3" ? "S3의 주소" : IP[who[1]], hot = "to", port = "", title = "", rows = [], met = false, out, v;
    if (back) { to = from; from = who[1] === "web" ? IP.web : IP[who[1]]; }
    function first(mark, main, sub, no) { if (met) rows.push(li("·", main, no)); else { rows.push(li(mark, main, sub)); met = true; } }
    if (at === "me") {
      to = "모름"; title = trip.probe === "in" ? "앱 서버의 주소" : "웹 서버의 주소";
      rows = [li("✕", trip.probe === "in" ? IP.appA : IP.web, "프라이빗 IP. 인터넷에서는 통하지 않아요"), li("✕", "없음", "공인 IP. 인터넷에서 찾아오는 주소예요")];
    } else if (at === "igw" && s.rtA === "igw" && trip.probe === "outA") {
      hot = "from"; title = "앱 서버의 주소"; rows = [li("✕", IP.appA, "프라이빗 IP. 인터넷에서는 통하지 않아요"), li("✕", "없음", "공인 IP. 인터넷과 주고받을 때 필요해요")];
    } else if (at === "natA" && s.natA === "prv") {
      title = "NAT 게이트웨이가 놓인 서브넷"; rows = [li("✕", "프라이빗 서브넷", "인터넷 게이트웨이로 가는 줄이 없어서, NAT 게이트웨이도 나갈 수 없어요")];
    } else if (at === "rtPub" || at === "rtA" || at === "rtB") {
      if (at === "rtPub" && !back) from = IP.nat;
      title = "표지판(라우팅 테이블)의 줄"; v = s[at];
      if (at === "rtA" && s.gwe) { if (trip.probe === "s3") first("✓", "S3의 주소 목록", "S3만 적은 좁은 줄. S3 엔드포인트로 가요"); else rows.push(li("✕", "S3의 주소 목록", "S3로 가는 것만")); }
      if (!met) rows.push(li("✕", "10.0.0.0/16", "10.0.으로 시작하는 주소만"));
      if (v !== "none") first("✓", "0.0.0.0/0", trip.ok ? "다른 줄에 없는 모든 주소. " + (at === "rtB" && v === "nat" ? "AZ a의 NAT 게이트웨이" : TO[v]) + "로 가요" : "NAT 게이트웨이를 가리켜요. 그런데 아직 만들지 않았어요", "더 좁은 줄을 먼저 따라서 쓰지 않아요");
    } else if (at === "sgWeb" || at === "sgApp") {
      hot = "port"; port = who[2]; if (at === "sgApp") title = "앱 서버 보안 그룹의 규칙"; else title = "보안 그룹의 규칙";
      if (at === "sgWeb") rows = [li("✕", "규칙 없음", "허용하는 줄이 없으면 모두 막혀요")];
      else rows = [s.sgApp === "web443" ? li("✕", "443 · 웹의 보안 그룹", "포트가 달라요") : li("✓", "8080 · " + (s.sgApp === "all" ? "모든 주소" : "웹의 보안 그룹"), s.sgApp === "all" ? "허용해요. 그런데 웹 서버가 아닌 곳도 모두 허용해요" : "웹 서버가 보낸 것이라 허용해요")];
    } else if (at === "nacl") {
      out = back || trip.probe !== "bad"; if (trip.probe === "outA" && !back) from = IP.nat;
      hot = trip.probe === "bad" && !back ? "from" : "port"; port = back ? "52100 (임시 포트)" : who[2];
      title = "NACL의 " + (out ? "나가는" : "들어오는") + " 규칙, 번호 순서대로";
      if (out) { v = s.naclOut; if (v !== "none") { if (v === "443") rows.push(li("✕", "100 · 443 허용", "포트가 달라요")); else first("✓", "100 · " + (v === "eph" ? "1024–65535" : "모두") + " 허용", "여기서 허용하고 끝나요"); } first("✕", "* · 모두 거부", "맞는 줄이 없어서 여기서 거부돼요", "보지 않아요"); }
      else {
        if (s.block === "n90") first("✕", "90 · 수상한 IP 거부", "주소가 맞아서 여기서 거부하고 끝나요");
        first("✓", "100 · 443 허용", "포트가 맞아서 여기서 허용하고 끝나요", "보지 않아요");
        if (s.block === "n200") first("✕", "200 · 수상한 IP 거부", "", "보지 않아요. 100번에서 이미 끝났어요");
        first("✕", "* · 모두 거부", "", "보지 않아요");
      }
    } else return "";
    function row(name, val, on) { return "<p" + (on ? ' class="hot"' : "") + ">" + name + "<code>" + val + "</code></p>"; }
    return '<div class="cmp"><div class="ticket' + (back ? " back" : "") + '"><h4>' + (back ? "답장" : "요청") + "</h4>" + row("보낸 곳", from, hot === "from") + row("찾아갈 곳", to, hot === "to") + (port ? row("포트", port, hot === "port") : "") + "</div><div><h4>" + title + "</h4><ul>" + rows.join("") + "</ul></div></div>";
  }

  /* ── 설정 ── */
  function table(head, rows) {
    return "<table><caption>" + head + "</caption><tbody>" + rows.map(function (r) { return "<tr" + (r[2] ? ' class="' + r[2] + '"' : "") + "><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("") + "</tbody></table>";
  }
  var TO = { igw: "인터넷 게이트웨이", nat: "NAT 게이트웨이", natB: "AZ b의 NAT 게이트웨이" };
  var LOCAL = ["10.0.0.0/16", "VPC 안(local)"];
  function sheet(id) {
    var c = CTL[id], v = s[c.k];
    if (c.rt && S.about) return table("목적지 → 보낼 곳", [[LOCAL[0] + "<small>10.0.으로 시작하는 주소. 우리 VPC예요</small>", LOCAL[1]]].concat(v === "none" ? [] : [["0.0.0.0/0<small>다른 줄에 없는 모든 주소. 인터넷이에요</small>", TO[v], "new"]]));
    if (c.rt) return table("목적지 → 보낼 곳", [LOCAL].concat(v === "none" ? [] : [["0.0.0.0/0", id === "rtB" && v === "nat" ? "AZ a의 NAT 게이트웨이" : TO[v]]]));
    if (id === "gwe") return table("앱 서버 쪽 라우팅 테이블", [LOCAL].concat(s.gwe ? [["S3의 주소 목록", "S3 엔드포인트", "new"]] : [], [["0.0.0.0/0", "NAT 게이트웨이"]]));
    if (id === "sgWeb") return table("들어오는 통신 · 허용만 적어요", v ? [["443", "모든 주소에서 허용"]] : [["규칙 없음", "모두 막힘"]]);
    if (id === "sgApp") return table("들어오는 통신 · 허용만 적어요", [[v === "web443" ? "443" : "8080", v === "all" ? "모든 주소에서 허용" : "웹 서버의 보안 그룹에서 허용"]]);
    if (id === "block") return table("NACL 인바운드 · 위에서부터 봐요", [].concat(v === "n90" ? [["90", "수상한 IP 거부", "new"]] : [], [["100", "443 허용"]], v === "n200" ? [["200", "수상한 IP 거부", "new"]] : [], [["*", "나머지 모두 거부"]]));
    if (c.k === "naclOut") return table("NACL 아웃바운드 · 위에서부터 봐요", [].concat(v === "none" ? [] : [["100", v === "443" ? "443 허용" : v === "eph" ? "1024–65535 허용" : "모두 허용"]], [["*", "나머지 모두 거부"]]));
    return "";
  }
  function drawPanel() {
    if (!sent) { $("panel").innerHTML = '<h2>설정</h2><p class="wait">요청을 한 번 보내면, 여기서 설정을 고칠 수 있어요.</p>'; return; }
    $("panel").innerHTML = "<h2>설정</h2>" + S.ctl.map(function (id) {
      var c = CTL[id], tip = c.hint && c.hint[s[c.k]];
      return '<fieldset data-c="' + id + '"><legend>' + c.t + "</legend>" + (S.about ? '<p class="about">' + S.about[id] + "</p>" : "") + sheet(id) + '<div class="seg">' + c.v.map(function (o, i) {
        return '<label><input type="radio" name="' + id + '" value="' + i + '"' + (s[c.k] === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>"; }).join("") + "</div>" + (tip ? '<p class="tip">' + tip + "</p>" : "") + "</fieldset>";
    }).join("") + '<button type="button" class="link" id="reset">처음 설정으로 되돌리기</button>';
    $("panel").querySelectorAll("input").forEach(function (x) {
      x.onchange = function () {
        var c = CTL[x.name];
        s[c.k] = c.v[+x.value][0];
        cleared("설정을 바꿨어요. 다시 보내 보세요.");
        $("panel").querySelector('input[name="' + x.name + '"]:checked').focus({ preventScroll: true });
      };
    });
    $("reset").onclick = function () { s = copy(S.base); cleared("처음 설정으로 되돌렸어요."); };
  }
  function cleared(msg) {
    stop(); trip = null; results = {};
    drawMap(); drawPanel();
    $("log").innerHTML = '<p class="idle">' + msg + "</p>";
  }

  /* ── 이야기와 목표 ── */
  function drawNav() {
    $("nav").innerHTML = "<h1>요청이 사라지는 곳</h1><ol>" + STAGES.map(function (x, i) {
      var fin = done.indexOf(x.id) >= 0;
      return '<li><button type="button" data-i="' + i + '"' + (i === at ? ' aria-current="step"' : "") + (fin ? ' class="fin"' : "") + "><i>" + (fin ? "✓" : i + 1) + "</i><span>" + x.nav + "</span></button></li>"; }).join("") + "</ol>";
    $("nav").querySelectorAll("button").forEach(function (b) { b.onclick = function () { open(+b.dataset.i); }; });
  }
  function drawBrief() {
    $("brief").innerHTML = '<h2 tabindex="-1" id="head">' + S.title + "</h2><p>" + S.story + "</p>" +
      (S.words.length ? '<div class="words"><h3>처음 나오는 말</h3><div class="chips">' + S.words.map(function (w, i) {
        return '<button type="button" data-w="' + i + '" aria-pressed="' + (i === 0) + '">' + w[0] + "</button>"; }).join("") + '</div><p id="word" aria-live="polite"></p></div>' : "") +
      '<div class="goals"><h3>목표</h3><ul id="goals"></ul></div>';
    function word(i) { $("word").innerHTML = "<b>" + S.words[i][0] + "</b> " + S.words[i][1]; }
    if (S.words.length) word(0);
    $("brief").querySelectorAll("[data-w]").forEach(function (b) {
      b.onclick = function () {
        $("brief").querySelectorAll("[data-w]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        word(+b.dataset.w);
      };
    });
    drawGoals();
  }
  function drawGoals() {
    $("goals").innerHTML = S.goals.map(function (g, i) { return "<li" + (met[i] ? ' class="ok"' : "") + "><i>" + (met[i] ? "✓" : "") + "</i>" + g.t + (met[i] ? '<span class="sr"> (마침)</span>' : "") + "</li>"; }).join("");
  }
  function drawLearn() {
    var next = at + 1 < STAGES.length;
    $("learn").hidden = false;
    $("learn").innerHTML = "<h2>" + (next ? "해냈어요. 이것만 기억해요" : "여섯 단계를 모두 살펴봤어요") + "</h2><ul>" + S.learn.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" +
      (S.note ? '<p class="note">' + S.note + "</p>" : "") + '<p class="exam"><b>시험에서는</b>' + S.exam + "</p>" +
      (next ? '<button type="button" class="go" id="next">다음: ' + STAGES[at + 1].nav + "</button>" : '<p class="note">이제 VPC 카드와 출퇴근 복습으로 이어서 공부해 보세요.</p>');
    if (next) $("next").onclick = function () { open(at + 1); };
  }
  function drawSend() {
    $("send").innerHTML = S.probes.map(function (p) { return '<button type="button" data-p="' + p + '">' + PROBES[p] + "<b>보내기</b></button>"; }).join("");
    $("send").querySelectorAll("button").forEach(function (b) { b.onclick = function () { send(b.dataset.p); }; });
  }
  function open(i, quiet) {
    stop();
    at = i; S = STAGES[i]; s = copy(S.base); results = {}; met = []; trip = null; sent = !S.guess; guess = null;
    $("learn").hidden = true; $("learn").innerHTML = "";
    drawNav(); drawBrief(); drawMap(); drawPanel(); drawSend(); drawLog();
    if (!quiet) { window.scrollTo(0, 0); $("head").focus({ preventScroll: true }); }
  }

  var first = STAGES.findIndex(function (x) { return done.indexOf(x.id) < 0; });
  open(first < 0 ? 0 : first, true);
})();
