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
  var ART = window.ART, IP = { me: "198.51.100.7", webIn: "10.0.1.10", webOut: "203.0.113.10" };
  var timer = null;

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
  var NODES = {
    me: ["내 브라우저"], bad: ["수상한 IP"], upd: ["업데이트 서버"], s3: ["S3", "같은 리전"],
    igw: ["인터넷 게이트웨이"], gwe: ["S3 엔드포인트"],
    rtPub: ["라우팅 테이블"], nacl: ["NACL"], sgWeb: ["보안 그룹"], web: ["웹 서버"],
    natA: ["NAT 게이트웨이"], rtA: ["라우팅 테이블"], sgApp: ["보안 그룹"], appA: ["앱 서버", "공인 IP 없음"],
    rtPubB: ["라우팅 테이블"], natB: ["NAT 게이트웨이"], rtB: ["라우팅 테이블"], appB: ["앱 서버 b", "공인 IP 없음"]
  };
  var CHECK = { rtPub: 1, rtPubB: 1, nacl: 1, sgWeb: 1, rtA: 1, rtB: 1, sgApp: 1 };
  function note(id) {
    if (id === "igw") return s.igw ? "" : "아직 없음";
    if (id === "gwe") return s.gwe ? "" : "아직 없음";
    if (id === "natB") return s.natB ? "" : "아직 없음";
    if (id === "web") return s.pip ? "공인 IP 있음" : "공인 IP 없음";
    return NODES[id][1] || "";
  }
  function node(id) {
    if (!has(id)) return "";
    var n = note(id), ghost = n === "아직 없음";
    return '<div class="n' + (CHECK[id] ? " chk" : "") + (ghost ? " ghost" : "") + '" data-n="' + id + '"><b>' + NODES[id][0] + "</b>" + (n ? "<small>" + n + "</small>" : "") + "</div>";
  }
  function subnet(cls, title, inner) { return '<div class="sub ' + cls + '"><h4>' + title + "</h4>" + inner + "</div>"; }
  function row() { var h = [].map.call(arguments, node).join(""); return h ? '<div class="row">' + h + "</div>" : ""; }
  function drawMap() {
    $("map").className = S.art ? "pic" : "";
    if (S.art) return drawArt();
    var two = has("appB"), nat = s.natA !== "none";
    var natPub = has("natA") && s.natA !== "prv" && nat ? node("natA") : "";
    var natPrv = has("natA") && s.natA === "prv" ? node("natA") : "";
    var natNone = has("natA") && !nat ? '<div class="n ghost" data-n="natA"><b>NAT 게이트웨이</b><small>아직 없음</small></div>' : "";
    var pubName = S.blind ? "웹 서버 쪽 서브넷" : s.rtPub === "igw" ? "퍼블릭 서브넷" : "서브넷 · 인터넷 길 없음";
    var prvName = S.blind ? "앱 서버 쪽 서브넷" : s.rtA === "igw" ? "퍼블릭 서브넷" : "프라이빗 서브넷";
    function az(name, down, inner) { return '<div class="az' + (down ? " down" : "") + '"><h3>' + name + (down ? " · 멈춤" : "") + "</h3>" + inner + "</div>"; }
    var a = subnet("pub", pubName, row("nacl", "rtPub") + row("sgWeb", "web") + (natPub || natNone ? '<div class="row">' + natPub + natNone + "</div>" : "")) +
      (has("prvA") ? subnet("prv", prvName, (natPrv ? '<div class="row">' + natPrv + "</div>" : "") + row("rtA") + row("sgApp", "appA")) : "");
    var b = two ? subnet("pub", "퍼블릭 서브넷", '<div class="row">' + node("natB") + "</div>") + subnet("prv", "프라이빗 서브넷", row("rtB") + row("appB")) : "";
    $("map").innerHTML = '<div class="out"><h3>VPC 밖</h3><div class="row">' + ["me", "bad", "upd", "s3"].map(node).join("") + "</div></div>" +
      '<div class="gates">' + node("igw") + node("gwe") + "</div>" +
      '<div class="vpc"><h3>우리 VPC <i>10.0.0.0/16</i></h3><div class="azs' + (two ? " two" : "") + '">' + az("AZ a", s.azDown, a) + (two ? az("AZ b", 0, b) : "") + "</div></div>" +
      '<svg aria-hidden="true"></svg><i class="dot" hidden></i>';
  }
  /* 처음 보내기 전에는 "어디서 멈출까"를 짚고, 그 뒤로는 그 자리의 설정으로 간다 */
  function ctlAt(id) { return S.ctl.filter(function (c) { return CTL[c].at === id; })[0]; }
  function drawArt() {
    var hits = {};
    Object.keys(S.guess).forEach(function (id) { if (!sent) hits[id] = NODES[id][0] + "에서 멈출 것 같아요"; else if (ctlAt(id)) hits[id] = CTL[ctlAt(id)].t + " 설정으로 가기"; });
    ART.draw($("map"), S.art, s, { ip: IP, hits: hits, guessing: !sent, guess: sent ? null : guess });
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
  function spot(id) {
    var el = $("map").querySelector('[data-n="' + id + '"]');
    if (!el) throw new Error("지도에 없는 자리: " + id);
    var m = $("map").getBoundingClientRect(), r = el.getBoundingClientRect();
    return { el: el, x: r.left - m.left + r.width / 2, y: r.top - m.top + r.height / 2 };
  }

  /* n 번째 자리까지 지나온 길을 그린다 */
  function drawTrip(n) {
    var map = $("map"), svg = map.querySelector("svg"), dot = map.querySelector(".dot"), h = "", hops = trip.hops, i, p, q;
    map.querySelectorAll(".n").forEach(function (x) { x.classList.remove("on", "stop"); });
    for (i = 0; i <= n; i++) {
      q = spot(hops[i].at);
      q.el.classList.add(hops[i].stop ? "stop" : "on");
      if (i && hops[i - 1].at !== hops[i].at) {
        var d = hops[i].back ? 6 : -1;   // 답장 길은 겹치지 않게 살짝 비켜 그린다
        h += '<line class="' + (hops[i].back ? "back" : "go") + '" x1="' + (p.x + d) + '" y1="' + (p.y + d) + '" x2="' + (q.x + d) + '" y2="' + (q.y + d) + '"/>';
      }
      p = q;
    }
    svg.innerHTML = h;
    dot.hidden = false;
    dot.className = "dot" + (hops[n].stop ? " stop" : hops[n].back ? " back" : "");
    dot.style.transform = "translate(" + p.x + "px," + p.y + "px)";
  }

  /* ── 보내기 ── */
  function send(probe) {
    stop();
    var first = S.art && !sent;
    sent = true;
    drawMap();
    if (first) drawPanel();
    trip = SIM.run(probe, s);
    trip.guess = first ? guess : null;
    trip.probe = probe;
    trip.n = 0;
    trip.hide = !!S.blind && !trip.ok;
    trip.end = trip.hide ? 0 : trip.hops.length - 1;
    var box = $("board").getBoundingClientRect();
    if (box.top < 0 || box.top > window.innerHeight * 0.4) $("board").scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "start" });
    if (still.matches) trip.n = trip.end;
    step();
  }
  function step() {
    if (S.art) return stepArt();
    drawTrip(trip.n);
    var last = trip.n >= trip.end;
    if (last) finish();
    drawLog(last);
    if (!last) timer = setTimeout(function () { trip.n++; step(); }, 620);
  }
  function stepArt() {
    if (trip.n >= trip.end && (still.matches || trip.jump)) { ART.all($("map"), trip.hops, trip.end); finish(); drawLog(true); return; }
    drawLog(false);
    ART.go($("map"), trip.hops, trip.n, false, function () {
      if (trip.n < trip.end) { trip.n++; stepArt(); } else { finish(); drawLog(true); }
    });
  }
  function stop() { clearTimeout(timer); timer = null; ART.halt(); }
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
    if (!trip && S.art && !sent) h = '<div class="ask"><b>요청이 어디서 처음 멈출까요?</b><p>멈출 것 같은 자리를 지도에서 짚어 보세요. 틀려도 괜찮고, 그냥 보내도 돼요.</p>' +
      (guess ? '<p class="mine"><b>' + NODES[guess][0] + "</b> " + (ctlAt(guess) ? S.about[ctlAt(guess)] : "인터넷에서 책방 사이트를 여는 쪽이에요.") + "</p>" : "") + "</div>";
    else if (!trip) h = '<p class="idle">' + (Object.keys(results).length ? "" : "보낼 요청을 눌러 보세요. 어디를 지나 어디서 멈추는지 지도에 그려져요.") + "</p>";
    else if (trip.hide) {
      h = '<p class="end bad"><b>응답이 없어요</b>시간이 다 되도록 답장이 오지 않았어요.</p><button type="button" class="link" id="peek">막힌 곳 보기(힌트)</button>';
    } else {
      var cur = trip.hops[trip.n];
      h = '<p class="end ' + (!last ? "" : trip.ok ? "good" : expected() ? "good" : "bad") + '"><b>' +
        (!last ? (cur.back ? "답장 · " : "요청 · ") + (NODES[cur.at] || [""])[0] : trip.ok ? "다녀왔어요" : expected() ? "바라던 대로 막혔어요" : "여기서 막혔어요 · " + NODES[trip.at][0]) + "</b>" + cur.say + "</p>";
      if (last && S.art) h += (trip.guess ? '<p class="mine"><b>내 예상 · ' + NODES[trip.guess][0] + "</b> " + S.guess[trip.guess] + "</p>" : "") + compare();
      if (last) h += '<details><summary>지나온 길 ' + trip.hops.length + "칸 보기</summary><ol>" + trip.hops.map(function (x) {
        return "<li" + (x.stop ? ' class="stop"' : x.back ? ' class="back"' : "") + "><b>" + NODES[x.at][0] + "</b> " + x.say + "</li>"; }).join("") + "</ol></details>";
      else h += '<button type="button" class="link" id="skip">끝까지 바로 보기</button>';
    }
    $("log").innerHTML = h;
    if ($("peek")) $("peek").onclick = function () { trip.hide = false; trip.end = trip.hops.length - 1; trip.n = 0; step(); };
    if ($("skip")) $("skip").onclick = function () { stop(); trip.n = trip.end; trip.jump = true; step(); };
  }
  /* 막히는 것이 목표인 요청. 수상한 IP 가 답장 길에서 막힌 것은 모두가 막힌 것이라 성공이 아니다 */
  function expected() { return trip.probe === "in" || (trip.probe === "bad" && !trip.hops[trip.hops.length - 1].back && s.block === "n90"); }

  /* 패킷에 적힌 주소와 그 자리에 적힌 것을 나란히 놓는다 */
  function compare() {
    var at = trip.ok ? "rtPub" : trip.at, L, R;
    function li(ok, main, sub) { return '<li class="' + (ok ? "yes" : "no") + '"><i>' + (ok ? "✓" : "✕") + '<span class="sr">' + (ok ? " 맞음" : " 안 맞음") + "</span></i><span><code>" + main + "</code><small>" + sub + "</small></span></li>"; }
    function card(back, from, to, hot) { return '<div class="ticket' + (back ? " back" : "") + '"><h4>' + (back ? "답장" : "요청") + "</h4><p>보낸 곳<code>" + from + "</code></p><p" + (hot ? ' class="hot"' : "") + ">찾아갈 곳<code>" + to + "</code></p>"; }
    if (at === "me") { L = card(0, IP.me, "모름", 1) + "</div>"; R = "<h4>웹 서버의 주소</h4><ul>" + li(0, IP.webIn, "프라이빗 IP. 인터넷에서는 통하지 않아요") + li(0, "없음", "공인 IP. 인터넷에서 찾아오는 주소예요") + "</ul>"; }
    else if (at === "sgWeb") { L = card(0, IP.me, IP.webOut) + '<p class="hot">포트<code>443</code></p></div>'; R = "<h4>보안 그룹의 규칙</h4><ul>" + li(0, "규칙 없음", "허용하는 줄이 없으면 모두 막혀요") + "</ul>"; }
    else if (at === "rtPub") { L = card(1, IP.webIn, IP.me, 1) + "</div>"; R = "<h4>표지판(라우팅 테이블)의 줄</h4><ul>" + li(0, "10.0.0.0/16", "10.0.으로 시작하는 주소만") + (s.rtPub === "igw" ? li(1, "0.0.0.0/0", "다른 줄에 없는 모든 주소. 인터넷 게이트웨이로 가요") : "") + "</ul>"; }
    else return "";
    return '<div class="cmp">' + L + "<div>" + R + "</div></div>";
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
    if (S.art && !sent) { $("panel").innerHTML = '<h2>설정</h2><p class="wait">요청을 한 번 보내면, 여기서 설정을 고칠 수 있어요.</p>'; return; }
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
    at = i; S = STAGES[i]; s = copy(S.base); results = {}; met = []; trip = null; sent = false; guess = null;
    $("learn").hidden = true; $("learn").innerHTML = "";
    drawNav(); drawBrief(); drawMap(); drawPanel(); drawSend(); drawLog();
    if (!quiet) { window.scrollTo(0, 0); $("head").focus({ preventScroll: true }); }
  }

  window.addEventListener("resize", function () {
    if (!S.art) { if (trip) drawTrip(trip.n); return; }
    if (!ART.moved(S.art, $("map"))) return;
    stop(); drawMap();
    if (trip) { trip.n = trip.end; trip.jump = true; step(); }
  });
  var first = STAGES.findIndex(function (x) { return done.indexOf(x.id) < 0; });
  open(first < 0 ? 0 : first, true);
})();
