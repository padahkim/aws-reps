/* 요청이 사라지는 곳 — 그림 지도. 단계 데이터에 art 가 있으면 상자 지도 대신 이것을 쓴다.
   legs = sim.js 가 돌려주는 자리에서 자리까지의 길. "b:" 는 답장 길. 좌표는 넓은 칸(wide)과 좁은 칸(narrow) 두 벌.
   새 단계를 넣을 때는 그 단계에서 나올 수 있는 모든 이동에 legs 가 있어야 한다(없으면 오류를 낸다). */
(function () {
  "use strict";
  var DOOR = {
    wide: { w: 600, h: 344, vpc: [150, 8, 446, 328], vlabel: [166, 29], sub: [206, 40, 382, 286], title: [220, 63],
      me: [54, 152], start: [104, 155], gate: [150, 166], glabel: [150, 210, "middle", 2],
      sg: [428, 84, 150, 232], sglabel: [440, 104], srv: [446, 132, 114, 86], sign: [236, 188, 168], pole: 292,
      legs: { "me>igw": "M92 155 L150 155", "igw>sgWeb": "M150 155 L428 155", "sgWeb>web": "M428 155 L446 155",
        "b:web>sgWeb": "M503 218 L503 280 C503 292 497 298 485 298 L428 298", "b:sgWeb>rtPub": "M428 298 L320 298",
        "b:rtPub>igw": "M320 298 L236 298 C192 298 202 178 150 178", "b:igw>me": "M150 178 L92 178" } },
    narrow: { w: 330, h: 484, vpc: [2, 112, 326, 370], vlabel: [14, 473], sub: [10, 150, 310, 306], title: [92, 177],
      me: [243, 24], start: [231, 90], gate: [243, 112], glabel: [212, 92, "end", 1],
      sg: [18, 292, 152, 154], sglabel: [34, 416], srv: [36, 310, 116, 86], sign: [174, 206, 138], pole: 320,
      legs: { "me>igw": "M231 76 L231 112", "igw>sgWeb": "M231 112 C231 146 62 124 62 180 L62 292", "sgWeb>web": "M62 292 L62 310",
        "b:web>sgWeb": "M152 353 L170 353", "b:sgWeb>rtPub": "M170 353 L222 353 C236 353 243 346 243 332 L243 320",
        "b:rtPub>igw": "M243 320 L243 180 C243 146 255 146 255 112", "b:igw>me": "M255 112 L255 76" } }
  };
  var ARTS = { door: DOOR };
  var timer = null, L = null;

  function t(x, y, cls, s, anchor) { return '<text x="' + x + '" y="' + y + '" class="' + cls + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + s + "</text>"; }
  function box(b, cls, r) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="' + (r || 8) + '" class="' + cls + '"/>'; }
  function pick(art, el) { return ARTS[art][el.clientWidth >= 520 ? "wide" : "narrow"]; }

  /* o: { ip, hits 누를 수 있는 자리와 읽어 줄 이름, guess 예상한 자리, stop 멈춘 자리 } */
  function draw(el, art, s, o) {
    L = pick(art, el);
    var h = "", pub = s.rtPub === "igw", N = L.legs;
    function hit(id, b, inner) {
      var can = o.hits[id];
      return '<g data-n="' + id + '" class="spot' + (o.stop === id ? " stop" : "") + (o.guess === id ? " sel" : "") + '"' + (can ? ' data-hit role="button" tabindex="0" aria-label="' + can + '"' + (o.guessing ? ' aria-pressed="' + (o.guess === id) + '"' : "") : "") + ">" + inner + box(b, "ring", 10) +
        (o.guess === id ? '<g transform="translate(' + (b[0] + b[2] / 2) + " " + Math.max(b[1] + 1, 12) + ')">' + box([-31, -11, 62, 21], "flag", 5) + t(0, 4, "flagt", "내 예상", "middle") + "</g>" : "") + "</g>";
    }
    function road(ids, open) { return ids.map(function (id) { return '<path d="' + N[id] + '" class="road' + (open ? "" : " cut") + '"/>'; }).join(""); }

    h += box([1, 1, L.w - 2, L.h - 2], "sky", 12) + box(L.vpc, "vpcbox", 12) + box(L.sub, "net " + (pub ? "pubnet" : "nonet"));
    h += t(L.vlabel[0], L.vlabel[1], "h", "우리 VPC") + t(L.vlabel[0] + 62, L.vlabel[1], "m", "10.0.0.0/16");
    h += t(L.title[0], L.title[1], "h", pub ? "퍼블릭 서브넷" : "서브넷") + (pub ? "" : t(L.title[0] + 48, L.title[1], "s", "나가는 길 없음"));

    // 보안 그룹은 서버를 두른 울타리. 길은 그 위로 지나간다
    h += hit("sgWeb", L.sg, box(L.sg, "fence" + (s.sgWeb ? " open" : ""), 10) + t(L.sglabel[0], L.sglabel[1], "h", "보안 그룹") + t(L.sglabel[0], L.sglabel[1] + 17, "s", s.sgWeb ? "443 들어오기 허용" : "허용 규칙 없음"));
    h += road(["me>igw", "b:igw>me"], !!s.igw) + road(["igw>sgWeb", "sgWeb>web", "b:web>sgWeb", "b:sgWeb>rtPub"], true) + road(["b:rtPub>igw"], pub);
    h += '<g class="trails"></g>';

    // 라우팅 테이블은 나가는 길가의 표지판
    var g = L.sign, mid = g[0] + g[2] / 2, rows = [["10.0.0.0/16", "→ VPC 안(local)", ""]].concat(pub ? [["0.0.0.0/0", "→ 인터넷 게이트웨이", " new"]] : []);
    h += hit("rtPub", [g[0] - 5, g[1] - 20, g[2] + 10, L.pole - g[1] + 20], '<path d="M' + mid + " " + g[1] + "V" + L.pole + '" class="pole"/>' + t(mid, g[1] - 6, "k halo", "라우팅 테이블", "middle") +
      [0, 1].map(function (i) {
        var r = rows[i], y = g[1] + i * 39;
        return r ? box([g[0], y, g[2], 36], "sign" + r[2], 4) + t(g[0] + 9, y + 15, "m", r[0]) + t(g[0] + 9, y + 30, "s", r[1]) : box([g[0], y, g[2], 36], "sign none", 4) + t(mid, y + 23, "s", "더 적힌 줄 없음", "middle");
      }).join(""));

    var v = L.srv;
    h += hit("web", [v[0] - 3, v[1] - 3, v[2] + 6, v[3] + 6], box(v, "srv", 8) + '<circle cx="' + (v[0] + v[2] - 24) + '" cy="' + (v[1] + 16) + '" r="3" class="led"/><circle cx="' + (v[0] + v[2] - 13) + '" cy="' + (v[1] + 16) + '" r="3" class="led"/>' +
      t(v[0] + 10, v[1] + 21, "sh", "웹 서버") + t(v[0] + 10, v[1] + 41, "sm", o.ip.webIn) +
      box([v[0] + 6, v[1] + 54, v[2] - 12, 24], "plate" + (s.pip ? "" : " none"), 4) + t(v[0] + v[2] / 2, v[1] + 70, s.pip ? "pm" : "ps", s.pip ? o.ip.webOut : "공인 IP 없음", "middle"));

    var q = L.gate, gl = L.glabel, x = q[0], y = q[1], miss = s.igw ? "" : "아직 없음";
    h += hit("igw", [x - 28, y - 30, 56, 58], '<path d="M' + (x - 22) + " " + (y + 22) + "V" + (y - 2) + "a22 20 0 0 1 44 0v24h-9v-22a13 12 0 0 0-26 0v22z" + '" class="arch' + (s.igw ? "" : " none") + '"/>' +
      (gl[3] === 2 ? t(gl[0], gl[1], "h halo", "인터넷", gl[2]) + t(gl[0], gl[1] + 16, "h halo", "게이트웨이", gl[2]) + (miss ? t(gl[0], gl[1] + 32, "s halo", miss, gl[2]) : "")
        : t(gl[0], gl[1] - 7, "h", "인터넷 게이트웨이", gl[2]) + (miss ? t(gl[0], gl[1] + 8, "s", miss, gl[2]) : "")));

    x = L.me[0]; y = L.me[1];
    var side = L === ARTS[art].narrow;   // 좁은 칸에서는 이름을 옆에 적어 길을 비운다
    h += hit("me", side ? [x - 126, y - 21, 150, 50] : [x - 46, y - 25, 92, 92], '<circle cx="' + x + '" cy="' + (y - 8) + '" r="10" class="face"/><path d="M' + (x - 18) + " " + (y + 20) + "c1-14 8-18 18-18s17 4 18 18z" + '" class="body"/>' +
      (side ? t(x - 26, y - 1, "h", "내 브라우저", "end") + t(x - 26, y + 16, "m", o.ip.me, "end") : t(x, y + 40, "h halo", "내 브라우저", "middle") + t(x, y + 57, "m halo", o.ip.me, "middle")));

    el.innerHTML = '<svg class="art" viewBox="0 0 ' + L.w + " " + L.h + '" role="group" aria-label="브라우저에서 웹 서버까지의 길">' + h + '<g class="top" aria-hidden="true"></g></svg>' +
      '<p class="key" aria-hidden="true"><span class="k-go">요청</span><span class="k-back">답장</span><span class="k-cut">끊긴 길</span></p>';
  }

  function legOf(hops, n) {
    var a = hops[n - 1], b = hops[n];
    if (!a || a.at === b.at) return null;
    var id = (b.back ? "b:" : "") + a.at + ">" + b.at;
    if (!L.legs[id]) throw new Error("그림 지도에 없는 길: " + id);
    return L.legs[id];
  }
  function packet(el, x, y, hop, end) {
    var stop = end && hop.stop;
    el.querySelector(".top").innerHTML = '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ')" class="pkt' + (stop ? " stop" : hop.back ? " back" : "") + '">' + box([-17, -12, 34, 24], "", 3) + '<path d="M-17 -10 L0 3 L17 -10"/>' +
      (stop ? '<g transform="translate(0 -25)">' + box([-22, -11, 44, 21], "tag", 4) + t(0, 4, "flagt", "멈춤", "middle") + "</g>" : "") + "</g>";
  }
  /* n 번째 자리로 한 칸 간다. fast 면 바로 도착한다 */
  function go(el, hops, n, fast, then) {
    var hop = hops[n], d = legOf(hops, n), p, len, now = 0, x, y;
    clearTimeout(timer);
    function arrive() {
      el.querySelectorAll(".spot").forEach(function (g) { g.classList.toggle("stop", !!hop.stop && g.dataset.n === hop.at); });
      if (then) { if (fast) then(); else timer = setTimeout(then, 260); }
    }
    if (!d) {
      if (n === 0) { x = L.start[0]; y = L.start[1]; }
      else { p = el.querySelector(".trails").lastChild; if (p) { len = p.getTotalLength(); x = p.getPointAtLength(len).x; y = p.getPointAtLength(len).y; } else { x = L.start[0]; y = L.start[1]; } }
      packet(el, x, y, hop, true);
      return arrive();
    }
    p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d); p.setAttribute("class", "trail" + (hop.back ? " back" : ""));
    el.querySelector(".trails").appendChild(p);
    len = p.getTotalLength();
    (function tick() {
      var end = fast || now >= len, at = end ? len : now, q = p.getPointAtLength(at);
      p.style.strokeDasharray = at + " " + (len + 10);
      packet(el, q.x, q.y, hop, end);
      if (end) return arrive();
      now += 5; timer = setTimeout(tick, 16);
    })();
  }
  function all(el, hops, n) {
    el.querySelector(".trails").innerHTML = "";
    for (var i = 0; i <= n; i++) go(el, hops, i, true);
  }

  window.ART = { draw: draw, go: go, all: all, halt: function () { clearTimeout(timer); }, moved: function (art, el) { return L !== pick(art, el); }, ARTS: ARTS };
})();
