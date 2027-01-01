/* 요청이 사라지는 곳 — 그림 지도. 세로 한 벌(너비 330)만 두고, 넓은 화면에서는 설명을 옆에 놓는다.
   legs = sim.js 가 돌려주는 자리에서 자리까지의 길(꺾이는 점들). "b:" 는 답장 길, "@prv" 는 NAT 게이트웨이를 프라이빗 서브넷에 둔 경우.
   검문소(nacl)가 없는 단계에서는 검문소 앞뒤의 길을 이어서 쓴다. 나올 수 있는 이동에 길이 없으면 오류를 낸다.
   표지판(라우팅 테이블)은 서브넷 바깥 길가에 세운다: 나갈 때 보안 그룹 → NACL → 라우팅 테이블 순서라서. */
(function () {
  "use strict";
  var STREET = {
    h: 540, vpc: 424, hosts: { me: [300, 24, "l"], bad: [30, 24, "r"] }, start: { me: [294, 62], bad: [24, 62] },
    gates: { igw: [165, 112, 136, 136, "end"] }, signs: { rtPub: [180, 176, 138, 249, 268, 2] },
    booths: [[14, 282, 302, 40, 62, 249]], subs: [["pub", 10, 302, 310, 206, 156, 345, "middle"]],
    fences: { sgWeb: [30, 356, 270, 142, 40] }, srvs: { web: [99, 404, 114, 86] },
    legs: { "me>igw": [294, 48, 294, 84, 153, 84, 153, 112], "bad>igw": [24, 48, 24, 84, 153, 84, 153, 112], "igw>nacl": [153, 112, 153, 196, 62, 196, 62, 282],
      "nacl>sgWeb": [62, 282, 62, 356], "sgWeb>web": [62, 356, 62, 446, 99, 446], "b:web>sgWeb": [213, 446, 249, 446, 249, 356], "b:sgWeb>nacl": [249, 356, 249, 322],
      "b:nacl>rtPub": [249, 322, 249, 268], "b:rtPub>igw": [249, 268, 249, 150, 177, 150, 177, 112], "b:igw>me": [177, 112, 177, 98, 306, 98, 306, 48], "b:igw>bad": [177, 112, 177, 98, 36, 98, 36, 48] }
  };
  var PRIV = {
    h: 546, vpc: 430, hosts: { upd: [30, 24, "r"], me: [290, 24, "l"], s3: [290, 24, "l"] }, start: { me: [280, 62] },
    gates: { igw: [120, 112, 148, 134, "start"], gwe: [290, 112, 268, 166, "end"] }, signs: { rtPub: [12, 174, 138, 70, 220, 1], rtA: [12, 334, 138, 70, 422, 2] },
    booths: [], subs: [["pub", 10, 230, 262, 72, 194, 260, "start"], ["prv", 10, 436, 262, 80, 194, 456, "start"]],
    fences: {}, srvs: { appA: [44, 448, 138, 62] }, nats: { natA: [44, 242, 138, 46], "natA@prv": [190, 477, 76, 36] },
    legs: { "appA>rtA": [70, 448, 70, 422], "rtA>natA": [70, 422, 70, 288], "rtA>natA@prv": [70, 422, 290, 422, 290, 495, 282, 495], "rtA>igw": [70, 422, 70, 318, 300, 318, 300, 164, 130, 164, 130, 112],
      "natA>rtPub": [70, 242, 70, 220], "rtPub>igw": [70, 220, 70, 144, 110, 144, 110, 112], "igw>upd": [110, 112, 110, 84, 24, 84, 24, 48], "b:upd>igw": [36, 48, 36, 66, 130, 66, 130, 112],
      "b:igw>natA": [130, 112, 130, 164, 166, 164, 166, 242], "b:natA>appA": [166, 288, 166, 448],
      "igw>s3": [110, 112, 110, 84, 280, 84, 280, 48], "b:s3>igw": [300, 48, 300, 97, 130, 97, 130, 112],
      "rtA>gwe": [70, 422, 70, 352, 280, 352, 280, 112], "gwe>s3": [280, 112, 280, 48], "b:s3>gwe": [300, 48, 300, 112], "b:gwe>appA": [300, 112, 300, 497, 182, 497] }
  };
  var AZ = {
    h: 520, vpc: 404, hosts: { upd: [165, 24, "r"] }, start: {}, gates: { igw: [165, 112, 194, 138, "start", 1] },
    signs: { rtPub: [10, 164, 136, 50, 208, 1], rtB: [176, 356, 106, 210, 402, 1] }, booths: [],
    azs: [["AZ a", 8, 220, 154, 268, 62, 239], ["AZ b", 168, 220, 154, 268, 222, 239]],
    subs: [["pub", 14, 246, 142, 68, 62, 262, "start"], ["pubB", 174, 246, 142, 68, 222, 262, "start"], ["prv", 14, 410, 142, 72, 62, 426, "start"], ["prvB", 174, 410, 142, 72, 222, 426, "start"]],
    fences: {}, srvs: { appA: [20, 432, 130, 44], appB: [180, 432, 130, 44] }, nats: { natA: [20, 269, 130, 38], natB: [180, 269, 130, 38] },
    legs: { "appB>rtB": [210, 432, 210, 402], "rtB>natA": [210, 402, 210, 331, 50, 331, 50, 307], "rtB>natB": [210, 402, 210, 307], "natA>rtPub": [50, 269, 50, 208], "rtPub>igw": [50, 208, 50, 140, 155, 140, 155, 112],
      "natB>igw": [210, 269, 210, 196, 155, 196, 155, 112], "igw>upd": [155, 112, 155, 48], "b:upd>igw": [175, 48, 175, 112], "b:igw>natA": [175, 112, 175, 210, 120, 210, 120, 269], "b:igw>natB": [175, 112, 175, 180, 296, 180, 296, 269],
      "b:natA>appB": [120, 307, 120, 319, 296, 319, 296, 432], "b:natB>appB": [296, 307, 296, 432] }
  };
  var CHECK = {
    h: 662, vpc: 546, hosts: { me: [300, 24, "l"], upd: [30, 24, "r"] }, start: { me: [294, 62] }, gates: { igw: [165, 112, 136, 138, "end", 1] },
    signs: { rtPub: [190, 166, 118, 249, 208, 1], rtA: [196, 476, 78, 236, 518, 1] }, booths: [[14, 222, 292, 26, 62, 249], [14, 410, 292, 26]],
    subs: [["pub", 10, 235, 300, 188, 90, 401, "start"], ["prv", 10, 532, 300, 102, 184, 625, "start"]],
    fences: { sgWeb: [18, 290, 160, 92, 26], sgApp: [18, 540, 160, 86, 26] }, srvs: { web: [30, 322, 136, 48], appA: [30, 571, 136, 46] }, nats: { natA: [196, 300, 108, 44] },
    legs: { "me>igw": STREET.legs["me>igw"], "b:igw>me": STREET.legs["b:igw>me"], "igw>nacl": [153, 112, 153, 176, 62, 176, 62, 222], "nacl>sgWeb": [62, 222, 62, 290], "sgWeb>web": [62, 290, 62, 322],
      "b:web>sgWeb": [166, 346, 178, 346], "b:sgWeb>nacl": [178, 346, 188, 346, 188, 277, 249, 277, 249, 248], "b:nacl>rtPub": [249, 248, 249, 208], "b:rtPub>igw": [249, 208, 249, 142, 177, 142, 177, 112],
      "web>nacl": [48, 370, 48, 410], "nacl>sgApp": [48, 410, 48, 540], "sgApp>appA": [48, 540, 48, 571], "b:appA>sgApp": [74, 571, 74, 540], "b:sgApp>web": [74, 540, 74, 370],
      "appA>rtA": [166, 585, 236, 585, 236, 518], "rtA>natA": [236, 518, 236, 344], "rtA>igw": [236, 518, 236, 453, 319, 453, 319, 142, 177, 142, 177, 112],
      "natA>nacl": [226, 300, 226, 277, 249, 277, 249, 248], "nacl>rtPub": [249, 248, 249, 208], "rtPub>igw": [249, 208, 249, 142, 177, 142, 177, 112],
      "igw>upd": [177, 112, 177, 98, 24, 98, 24, 48], "b:upd>igw": [36, 48, 36, 84, 153, 84, 153, 112], "b:igw>natA": [153, 112, 153, 176, 62, 176, 62, 262, 290, 262, 290, 300],
      "b:natA>nacl": [290, 344, 290, 410], "b:natA>appA": [290, 344, 290, 603, 166, 603] }
  };
  var ARTS = { street: STREET, priv: PRIV, az: AZ, check: CHECK };
  var timer = null, L = null, st = null;

  function t(x, y, cls, s, anchor) { return '<text x="' + x + '" y="' + y + '" class="' + cls + '"' + (anchor && anchor !== "start" ? ' text-anchor="' + anchor + '"' : "") + ">" + s + "</text>"; }
  function box(b, cls, r) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="' + (r || 8) + '" class="' + cls + '"/>'; }
  /* 꺾이는 점들을 모서리가 둥근 길로 */
  function line(p) {
    var d = "M" + p[0] + " " + p[1], i, n = p.length, a, b, r;
    for (i = 2; i < n - 2; i += 2) {
      a = Math.abs(p[i] - p[i - 2]) + Math.abs(p[i + 1] - p[i - 1]); b = Math.abs(p[i + 2] - p[i]) + Math.abs(p[i + 3] - p[i + 1]); r = Math.min(12, a / 2, b / 2);
      d += " L" + (p[i] - Math.sign(p[i] - p[i - 2]) * r) + " " + (p[i + 1] - Math.sign(p[i + 1] - p[i - 1]) * r) + " Q" + p[i] + " " + p[i + 1] + " " + (p[i] + Math.sign(p[i + 2] - p[i]) * r) + " " + (p[i + 1] + Math.sign(p[i + 3] - p[i + 1]) * r);
    }
    return d + " L" + p[n - 2] + " " + p[n - 1];
  }
  function points(lay, s, id) {
    var m = /^(b:)?(.+)>(.+)$/.exec(id), g = lay.legs, via;
    if (id === "rtA>natA" && s.natA === "prv") id += "@prv";
    if (g[id]) return g[id];
    via = [g[(m[1] || "") + m[2] + ">nacl"], g[(m[1] || "") + "nacl>" + m[3]]];
    return via[0] && via[1] ? via[0].concat(via[1]) : null;
  }

  var NAME = { igw: ["인터넷", "게이트웨이"], gwe: ["S3", "엔드포인트"], me: "내 브라우저", bad: "수상한 IP", upd: "업데이트 서버", s3: "S3", web: "웹 서버", appA: "앱 서버", appB: "앱 서버 b" };
  var TO = { igw: "→ 인터넷 게이트웨이", nat: "→ NAT 게이트웨이", natB: "→ AZ b의 NAT" };

  /* o: { show, blind, ip, hits 누를 수 있는 자리와 읽어 줄 이름, guessing, guess 예상한 자리, looks 이전 단계와 달라 강조할 줄 } */
  function draw(el, art, s, o) {
    L = ARTS[art]; st = s;
    var h = "", pub = s.rtPub === "igw", natAt = s.natA === "prv" ? "natA@prv" : "natA", LOCAL = ["10.0.0.0/16", "→ VPC 안(local)"], k;
    function has(id) { return o.show.indexOf(id) >= 0; }
    function hit(id, b, inner, top) {
      var can = o.hits[id];
      return '<g data-n="' + id + '" class="spot' + (o.guess === id ? " sel" : "") + '"' + (can ? ' data-hit role="button" tabindex="0" aria-label="' + can + '"' + (o.guessing ? ' aria-pressed="' + (o.guess === id) + '"' : "") : "") + ">" + inner + box(b, "ring", 10) +
        (o.guess === id ? '<g transform="translate(' + Math.max(34, Math.min(296, b[0] + b[2] / 2)) + " " + Math.max(b[1] + (top || 0), 12) + ')">' + box([-31, -11, 62, 21], "flag", 5) + t(0, 4, "flagt", "내 예상", "middle") + "</g>" : "") + "</g>";
    }
    function road(id, open) { var p = points(L, s, id); if (p) h += '<path d="' + line(p) + '" class="road' + (open || o.blind ? "" : " cut") + '"/>'; }

    h += box([1, 1, 328, L.h - 2], "sky", 12) + box([2, 112, 326, L.vpc], "vpcbox", 12) + t(14, L.vpc + 104, "h", "우리 VPC") + t(76, L.vpc + 104, "m", "10.0.0.0/16");
    (L.azs || []).forEach(function (a, i) { var down = !i && s.azDown; h += box(a.slice(1, 5), "azbox" + (down ? " down" : ""), 10) + t(a[5], a[6], "h" + (down ? " red" : ""), a[0] + (down ? " 멈춤" : "")); });
    L.subs.forEach(function (b) {
      if (b[0] !== "pub" && !has(b[0] === "prv" ? "prvA" : b[0])) return;
      var left = b[0].slice(0, 3) === "pub", open = b[0] === "pub" ? pub : left || (b[0] === "prv" && s.rtA === "igw"), nm = open ? "퍼블릭" : left ? "" : "프라이빗", x = b[5], y = b[6];
      h += box(b.slice(1, 5), "net " + (o.blind ? "nonet" : open ? "pubnet" : left ? "nonet" : "prvnet"));
      if (o.blind) h += t(x, y, "k", left ? "웹 서버 쪽 서브넷" : "앱 서버 쪽 서브넷");
      else if (art === "street") h += open ? t(x, y, "h halo2", "퍼블릭 서브넷", "middle") : t(x, y, "h halo2", "서브넷 · 나가는 길 없음", "middle");
      else if (art === "az") h += t(x, y, "k", nm, b[7]);
      else h += t(x, y, "h", nm || "서브넷", b[7]) + (nm ? t(x, y + 16, "h", "서브넷", b[7]) : "");
    });

    // 보안 그룹은 서버를 두른 울타리와 문
    for (k in L.fences) if (has(k)) {
      var f = L.fences[k], web = k === "sgWeb", none = web ? !s.sgWeb : false, rule = web ? (s.sgWeb ? "443 들어오기 허용" : "허용 규칙 없음") : "";
      h += box(f, "frame", 9) + hit(k, [f[0], f[1], f[2], f[4]], '<path d="M' + f[0] + " " + (f[1] + f[4]) + "v-" + (f[4] - 9) + "q0-9 9-9h" + (f[2] - 18) + "q9 0 9 9v" + (f[4] - 9) + 'z" class="door"/>' +
        (o.blind ? t(f[0] + 80, f[1] + 18, "k", "보안 그룹") : t(f[0] + 110, f[1] + 17, "k", "보안 그룹", "middle") + t(f[0] + 110, f[1] + 33, "s" + (none ? " red" : ""), rule, "middle")), 4);
    }

    // 길: 이어진 길은 굵게, 끊긴 길은 점선
    if (has("me") && L.legs["me>igw"]) { road("me>igw", s.igw); road("b:igw>me", s.igw); }
    if (has("me") && art === "priv") { road("igw>s3", 1); road("b:s3>igw", 1); }
    if (has("bad")) { road("bad>igw", 1); road("b:igw>bad", 1); }
    if (has("web")) { ["igw>sgWeb", "sgWeb>web", "b:web>sgWeb", "b:sgWeb>rtPub"].forEach(function (id) { road(id, 1); }); road("b:rtPub>igw", pub); }
    if (has("upd")) { road("igw>upd", 1); road("b:upd>igw", 1); }
    if (has("natA")) {
      var on = s.natA === "pub";
      if (on) ["natA>rtPub", "b:igw>natA"].forEach(function (id) { road(id, 1); });
      if (on || art !== "priv") road("rtPub>igw", pub);
      if (has("appA") && art !== "az") {
        road("appA>rtA", 1);
        if (s.rtA === "igw" && !o.blind) road("rtA>igw", 1);
        if (s.natA !== "none") road("rtA>natA", s.rtA === "nat");
        if (on) road("b:natA>appA", s.rtA === "nat");
      }
    }
    if (has("sgApp")) ["web>nacl", "nacl>sgApp", "sgApp>appA", "b:appA>sgApp", "b:sgApp>web"].forEach(function (id) { road(id, 1); });
    if (has("natB")) {
      var own = s.rtB === "natB";
      road("appB>rtB", 1); road(own ? "rtB>natB" : "rtB>natA", own ? s.natB : 1);
      road("natB>igw", s.natB); road("b:igw>natB", s.natB); road(own ? "b:natB>appB" : "b:natA>appB", own ? s.natB : 1);
    }
    if (has("gwe")) {
      if (s.gwe) { road("gwe>s3", 1); road("b:s3>gwe", 1); road("rtA>gwe", 1); road("b:gwe>appA", 1); } else { road("igw>s3", 1); road("b:s3>igw", 1); }
    }
    h += '<g class="trails"></g>';

    // 라우팅 테이블은 나가는 길가의 표지판
    for (k in L.signs) if (has(k)) {
      var g = L.signs[k], v = s[k], mid = g[0] + g[2] / 2, main = v === "none" ? null : ["0.0.0.0/0", k === "rtB" && v === "nat" ? "→ AZ a의 NAT" : TO[v], "new"], rows;
      if (k === "rtPub") rows = g[5] === 2 ? [LOCAL, main] : [["0.0.0.0/0", TO.igw]];
      else if (k === "rtA") rows = has("gwe") ? [s.gwe ? ["S3의 주소 목록", "→ S3 엔드포인트", "new"] : null, ["0.0.0.0/0", TO.nat]] : [LOCAL, main];
      else rows = [main];
      if (o.blind) rows = ["look"];
      h += hit(k, [g[0] - 4, g[1] - 20, g[2] + 8, g[4] - g[1] + 20], '<path d="M' + g[3] + " " + g[1] + "V" + g[4] + '" class="pole"/>' + t(mid, g[1] - 6, "k halo", "라우팅 테이블", "middle") +
        rows.map(function (r, i) {
          var y = g[1] + i * 39;
          if (r === "look") return box([g[0], y, g[2], 28], "sign", 4) + t(mid, y + 19, "s", "설정 보기", "middle");
          return r ? box([g[0], y, g[2], 36], "sign" + (r[2] && !(k === "rtPub" && o.show.indexOf("bad") >= 0) ? " new" : ""), 4) + t(g[0] + 8, y + 15, /^[0-9]/.test(r[0]) ? "m" : "s", r[0]) + t(g[0] + 8, y + 30, "s", r[1]) : box([g[0], y, g[2], 36], "sign none", 4) + t(mid, y + 23, "s", "더 적힌 줄 없음", "middle");
        }).join(""));
    }

    // NACL 은 서브넷 입구의 검문소. 번호 순서대로 대조한다
    if (has("nacl")) L.booths.forEach(function (b) {
      var inn = s.block === "n90" ? "90 거부, 443" : "443 허용", out = { none: "허용 없음", "443": "443 허용", eph: "1024–65535", all: "모두 허용" }[s.naclOut];
      h += hit("nacl", b.slice(0, 4), box(b.slice(0, 4), "booth", 6) + (b[4] ? '<path transform="translate(' + b[4] + " " + (b[1] + b[3] / 2) + ')" d="M-7 -5 L0 5 L7 -5z" class="slot"/><path transform="translate(' + b[5] + " " + (b[1] + b[3] / 2) + ')" d="M-7 5 L0 -5 L7 5z" class="slot back"/>' : "") +
        (o.blind ? t(156, b[1] + 18, "boothT", "NACL", "middle") : t(156, b[1] + 16, "boothT", "NACL", "middle") + t(b[4] + 14, b[1] + 33, "boothS", inn) + t(b[5] - 27, b[1] + 33, "boothS", out, "end")), 2);
    });

    for (k in L.srvs) if (has(k)) {
      var q = L.srvs[k], plate = k === "web" && q[3] > 80, low = q[3] < 60, dark = art === "az" && k === "appA" && s.azDown;
      h += hit(k, [q[0] - 3, q[1] - 3, q[2] + 6, q[3] + 6], box(q, "srv" + (dark ? " off" : ""), 8) + '<circle cx="' + (q[0] + q[2] - 24) + '" cy="' + (q[1] + 15) + '" r="3" class="led' + (dark ? " off" : "") + '"/><circle cx="' + (q[0] + q[2] - 13) + '" cy="' + (q[1] + 15) + '" r="3" class="led' + (dark ? " off" : "") + '"/>' +
        t(q[0] + 10, q[1] + (low ? 19 : 21), "sh", art === "az" && k === "appA" ? "앱 서버 a" : NAME[k]) + t(q[0] + 10, q[1] + (low ? 36 : 40), "sm", o.ip[k]) +
        (plate ? box([q[0] + 6, q[1] + 54, q[2] - 12, 24], "plate" + (s.pip ? "" : " none"), 4) + t(q[0] + q[2] / 2, q[1] + 70, s.pip ? "pm" : "ps", s.pip ? o.ip.webOut : "공인 IP 없음", "middle") : low ? "" : t(q[0] + 10, q[1] + 56, "ps", "공인 IP 없음")));
    }
    ["natA", "natB"].forEach(function (id) {
      if (!has(id) || (id === "natA" && s.natA === "none")) return;
      var n = L.nats[id === "natA" ? natAt : id], ghost = id === "natB" && !s.natB, off = id === "natA" && s.azDown, two = n[2] < 90, x = n[0] + n[2] / 2, y = n[1];
      h += hit(id, [n[0] - 3, n[1] - 3, n[2] + 6, n[3] + 6], box(n, "nat" + (ghost ? " none" : off ? " off" : ""), 7) + (two ? t(x, y + 16, "natT", "NAT", "middle") + t(x, y + 30, "natT", "게이트웨이", "middle") : t(x, y + (ghost ? 17 : n[3] / 2 + 5), ghost ? "k" : "natT", "NAT 게이트웨이", "middle") + (ghost ? t(x, y + 32, "s", "아직 없음", "middle") : "")), -2);
    });

    for (k in L.gates) if (has(k)) {
      var a = L.gates[k], x = a[0], y = a[1], there = s[k], nm = a[5] ? [NAME[k].join(" ")] : NAME[k];
      h += hit(k, [x - 28, y - 30, 56, 58], '<path d="M' + (x - 22) + " " + (y + 22) + "V" + (y - 2) + "a22 20 0 0 1 44 0v24h-9v-22a13 12 0 0 0-26 0v22z" + '" class="arch ' + k + (there ? "" : " none") + '"/>' +
        nm.concat(there ? [] : ["아직 없음"]).map(function (w, i) { return t(a[2], a[3] + i * 16, i < nm.length ? "h halo2" : "s halo2", w, a[4]); }).join(""));
    }

    for (k in L.hosts) if (has(k)) {
      var c = L.hosts[k], X = c[0], Y = c[1], r = c[2] === "r", lx = X + (r ? 26 : -26), human = k === "me" || k === "bad";
      h += hit(k, [r ? X - 26 : X - 124, 2, 150, 50], (human ? '<circle cx="' + X + '" cy="' + (Y - 8) + '" r="10" class="face"/><path d="M' + (X - 18) + " " + (Y + 20) + 'c1-14 8-18 18-18s17 4 18 18z" class="body ' + k + '"/>'
        : k === "s3" ? '<path d="M' + (X - 18) + " " + (Y - 14) + "h36l-5 32q-13 5-26 0z" + '" class="bucket"/><ellipse cx="' + X + '" cy="' + (Y - 14) + '" rx="18" ry="5" class="rim"/>'
          : box([X - 16, Y - 18, 32, 17], "host", 3) + box([X - 16, Y + 2, 32, 17], "host", 3) + '<circle cx="' + (X + 9) + '" cy="' + (Y - 9) + '" r="2.5" class="led"/><circle cx="' + (X + 9) + '" cy="' + (Y + 11) + '" r="2.5" class="led"/>') +
        t(lx, Y - 1, "h", NAME[k], r ? "" : "end") + t(lx, Y + 16, k === "s3" ? "s" : "m", o.ip[k], r ? "" : "end"));
    }

    el.innerHTML = '<svg class="art" viewBox="0 0 330 ' + L.h + '" role="group" aria-label="VPC와 바깥을 잇는 길">' + h + '<g class="top" aria-hidden="true"></g></svg>' +
      '<p class="key" aria-hidden="true"><span class="k-go">요청</span><span class="k-back">답장</span>' + (/class="road cut"/.test(h) ? '<span class="k-cut">끊긴 길</span>' : "") + "</p>";
  }

  function packet(el, x, y, hop, tag, cls) {
    var w = 18;
    (tag || "").split("").forEach(function (c) { w += /[가-힣]/.test(c) ? 12.5 : c === " " ? 4 : 8; });
    var dx = Math.max(w / 2 + 3 - x, Math.min(0, 327 - w / 2 - x));   // 꼬리표가 그림 밖으로 나가지 않게
    el.querySelector(".top").innerHTML = '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ')" class="pkt' + (hop.back ? " back" : "") + (cls ? " " + cls : "") + '">' + box([-17, -12, 34, 24], "", 3) + '<path d="M-17 -10 L0 3 L17 -10"/>' +
      (tag ? '<g transform="translate(' + dx.toFixed(1) + ' -25)">' + box([-w / 2, -11, w, 21], "tag", 4) + t(0, 4, "flagt", tag, "middle") + "</g>" : "") + "</g>";
  }
  /* n 번째 자리로 한 칸 간다. fast 면 바로 도착한다. hop.look = 그 자리에서 하나씩 띄울 대조 결과, hop.good = 막아야 할 것을 막음 */
  function go(el, hops, n, fast, then) {
    var hop = hops[n], was = hops[n - 1], look = fast ? [] : (hop.look || []).slice(), p, len, now = 0, q, d;
    clearTimeout(timer);
    function end(x, y) {
      if (look.length) { packet(el, x, y, hop, look.shift(), "look"); timer = setTimeout(function () { end(x, y); }, 620); return; }
      packet(el, x, y, hop, hop.stop ? (hop.good ? "막음" : "멈춤") : "", hop.stop ? (hop.good ? "good" : "stop") : "");
      el.querySelectorAll(".spot").forEach(function (g) { g.classList.toggle("stop", !!hop.stop && !hop.good && g.dataset.n === hop.at); });
      if (then) { if (fast) then(); else timer = setTimeout(then, 260); }
    }
    if (!was || was.at === hop.at) {
      p = el.querySelector(".trails").lastChild;
      if (n && p) { q = p.getPointAtLength(p.getTotalLength()); return end(q.x, q.y); }
      if (n || hop.stop || L.start[hop.at]) { q = L.start[hop.at]; return end(q[0], q[1]); }
      for (d in L.legs) if (d.indexOf(hop.at + ">") === 0) { q = L.legs[d]; return end(q[0], q[1]); }
      return end(L.srvs[hop.at][0], L.srvs[hop.at][1]);
    }
    d = (hop.back ? "b:" : "") + was.at + ">" + hop.at;
    q = points(L, st, d);
    if (!q) throw new Error("그림 지도에 없는 길: " + d);
    p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", line(q)); p.setAttribute("class", "trail" + (hop.back ? " back" : ""));
    el.querySelector(".trails").appendChild(p);
    len = p.getTotalLength();
    (function tick() {
      var last = fast || now >= len, at = last ? len : now, c = p.getPointAtLength(at);
      p.style.strokeDasharray = at + " " + (len + 10);
      if (last) return end(c.x, c.y);
      packet(el, c.x, c.y, hop);
      now += 5; timer = setTimeout(tick, 16);
    })();
  }
  function all(el, hops, n) {
    el.querySelector(".trails").innerHTML = "";
    for (var i = 0; i <= n; i++) go(el, hops, i, true);
  }

  window.ART = { draw: draw, go: go, all: all, halt: function () { clearTimeout(timer); }, has: function (art, s, id) { return !!points(ARTS[art], s, id); } };
})();
