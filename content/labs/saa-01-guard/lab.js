/* 보안 그룹과 네트워크 ACL 가운데 누가 막고 여나, 응답은 저절로 나가나.
   사실의 근거(2027-01-02 확인)
   - 보안 그룹은 허용만, 다른 보안 그룹을 출발지로: https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html
   - ACL 은 낮은 번호부터, 처음 맞으면 끝, 응답을 기억하지 않음: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
   - 직접 만든 ACL 은 줄을 넣기 전까지 모두 거부, 임시 포트 1024-65535: https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html
   - 기본 ACL 은 모두 허용: https://docs.aws.amazon.com/vpc/latest/userguide/default-network-acl.html
   - 응답만 ACL 에 막히면 흐름 로그에 ACCEPT 와 REJECT 가 한 줄씩: https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-records-examples.html
   - 두 방화벽 비교: https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html */
(() => {
  "use strict";
  const t = (k, w) => Lab.t(k, w), { who, server, subnet, at, mark } = Pic;
  const GUEST = "192.0.2.84", BOT = "198.51.100.66", PUB = "203.0.113.10";

  Lab.terms({
    sg: ["보안 그룹", "서버 바로 앞의 방화벽이에요. 허용만 적을 수 있고, 적지 않은 것은 막혀요. 들여보낸 요청을 기억해서 응답은 저절로 내보내요."],
    acl: ["네트워크 ACL (Access Control List)", "서브넷 경계의 방화벽이에요. 드나드는 것의 허용과 거부를 번호 붙은 줄로 적어요. 서브넷 하나에 ACL 하나가 연결돼요. 시험에서는 NACL이라고도 해요."],
    sub: ["서브넷", "VPC(AWS 안에 만든 우리 네트워크)의 주소를 나눈 조각이에요. 서버는 서브넷 하나를 골라 그 안에 띄워요."],
    rt: ["라우팅 테이블", "서브넷에서 나가는 것을 목적지마다 어디로 보낼지 적은 표예요."],
    flow: ["VPC 흐름 로그", "VPC에 오간 연결이 허용됐는지(ACCEPT) 막혔는지(REJECT) 적는 기록이에요. 들어온 것과 나간 것이 따로 적혀요."],
    port: ["포트", "연결할 곳을 가리키는 번호예요. https 화면은 443번, MySQL은 3306번을 써요."],
    eph: ["임시 포트", "요청을 보내는 쪽이 응답을 받으려고 잠깐 여는 포트예요. 번호는 그때그때 달라요. 1024-65535를 열어 두면 여러 종류의 손님을 모두 받을 수 있어요."],
    any: ["0.0.0.0/0", "모든 주소라는 뜻이에요."],
    one: ["/32", "주소 하나만 가리킨다는 뜻이에요. 10.0.1.23/32는 10.0.1.23 하나예요."],
    star: ["* 줄", "ACL마다 맨 끝에 있고 지울 수 없는 줄이에요. 앞의 어느 줄에도 안 맞은 것을 거부해요."]
  });

  const LOCAL = [90, "y", "10.0.0.0/16", "모든 포트"], WEBIN = [100, "y", "0.0.0.0/0", "443번"], END = ["*", "n", "나머지 전부", ""];
  const DENY = no => [no, "n", BOT, "모든 포트", "deny"];
  const line = (r, tag = "div", attr = "") => `<${tag} class="line ${r[5] || ""}" ${attr}><code>${r[0]}</code><u class="${r[1]}">${r[1] === "y" ? "허용" : "거부"}</u><span><code>${r[2]}</code>${r[3] ? `<small>${r[3]}</small>` : ""}${r[6] ? `<em>${r[6]}</em>` : ""}</span></${tag}>`;

  /** o = { who, acl:{in,out,inHtml}, aclName, rule, stop, picks, log } */
  function map(o, v) {
    const here = v.busy ? null : o.stop;
    const pick = (k, w) => o.pick === undefined ? "" : `<button type="button" class="pick" data-act="guess" data-arg="${k}" aria-pressed="${o.pick === k}">${w}</button>`;
    const way = (k, name, rows) => `<div class="way ${Pic.stop(here, k)}"${at(k)}><b>${name}</b>${rows}${mark(here, k)}</div>`;
    return `<div class="map"><div class="net"${at("net")}><b>인터넷</b>${o.who}</div><div class="vpc"><header>한끼 VPC</header><div class="gate on"${at("igw")}>인터넷 게이트웨이</div>
      ${subnet("pub", "퍼블릭 서브넷", "10.0.1.0/24", `<div class="acl"><header>네트워크 ACL<small>${o.aclName || "도윤이 새로 만든 것"}</small></header><div class="ways">${way("in", "들어올 때", o.inHtml || o.ins.map(r => line(r)).join(""))}${way("out", "나갈 때", o.outs.map(r => line(r)).join(""))}</div>${o.pick === undefined ? "" : `<div class="ways">${pick("in", "들어오다 여기서")}${pick("out", "응답이 나가다 여기서")}</div>`}</div>
        ${server("web", { name: "웹 서버", run: true, ip: "10.0.1.23", pub: PUB, rule: "443번 누구나 허용" }, here)}${pick("web", "응답이 서버 앞 보안 그룹에서")}`)}</div></div>`;
  }
  const folk = (g, b, v) => who("guest", "손님", GUEST, v.busy || g === null ? "" : g ? "good" : "bad", v.busy || g === null ? "" : g ? "메뉴가 보여요" : "계속 도는 중") + (b === undefined ? "" : who("bot", "긁어 가는 주소", BOT, v.busy || b === null ? "" : b ? "bad" : "", v.busy || b === null ? "" : b ? "계속 긁는 중" : "막혔어요"));

  const flowLine = (a, b, ok) => `<li><code>${a}</code> → <code>${b}</code> <b class="${ok ? "o" : "x"}">${ok ? "ACCEPT" : "REJECT"}</b></li>`;
  const flowLog = ok => `<div class="flow2"><p>VPC 흐름 로그</p><ul>${flowLine(GUEST + ":51832", "10.0.1.23:443", true)}${flowLine("10.0.1.23:443", GUEST + ":51832", ok)}</ul></div>`;
  const ALLOWALL = [[100, "y", "0.0.0.0/0", "모든 포트"], END];
  const PLACE = {
    sg: ["no", "보안 그룹에는 ‘거부’를 적는 칸이 없어요", "허용만 적는 방화벽이에요. 누구에게나 연 443번 줄이 있는 한 이 주소도 들어와요. 그 줄을 지우면 손님까지 모두 막혀요."],
    rt: ["no", "라우팅 테이블에도 거부를 적는 칸이 없어요", "나가는 것을 어디로 보낼지만 적어요. 누가 들어와도 되는지는 따지지 않아요."],
    acl: ["ok", "여기에는 거부 줄을 적을 수 있어요", `${t("acl", "네트워크 ACL")}은 ${t("sub", "서브넷")} 경계에서 허용과 거부를 모두 적어요. 지금 ACL은 다른 서브넷도 함께 쓰고 있어서, 도윤이 이 서브넷에만 쓸 것을 새로 만들어 붙이기로 했어요.`]
  };
  const S1 = {
    id: "where", nav: "막을 곳",
    ctx: "도시락 주문 서비스 ‘한끼’가 https(443번)로 바꾼 주",
    title: "한 IP 주소가 메뉴를 긁어 가요",
    text: () => Lab.says("도윤", "운영", "198.51.100.66에서 1초에 수백 번씩 메뉴를 불러요. 서버가 느려졌어요. 이 주소만 막아 주세요.") +
      `<p>서버 코드에서 걸러 낼 수도 있지만, 그래도 요청은 계속 서버까지 오고, 서버가 늘면 한 대마다 고쳐야 해요. 서버에 닿기 전에 막고 싶어요.</p><p><b>‘이 주소는 거부’를 어디에 적을 수 있을까요?</b></p>`,
    init: () => ({ at: null }),
    act: { place: (s, k) => { s.at = k; if (k === "sg") return { fly: [["bot", "igw", "in", "web"]] }; } },
    goals: s => [["거부 줄을 적을 수 있는 곳 찾기", s.at === "acl"]],
    tell: s => PLACE[s.at] || null,
    board: (s, v) => `<p class="ask-t">‘이 주소는 거부’를 적을 곳</p><div class="opts row" style="margin-bottom:14px">${[["sg", "웹 서버의 보안 그룹", "서버 바로 앞"], ["rt", "라우팅 테이블", "보낼 곳을 적는 표"], ["acl", "네트워크 ACL", "서브넷의 경계"]].map(([k, a, b]) => `<button type="button" data-act="place" data-arg="${k}" aria-pressed="${s.at === k}">${a}<small>${b}</small></button>`).join("")}</div>` +
      map({ who: folk(true, true, v), ins: ALLOWALL, outs: ALLOWALL, aclName: "처음부터 있던 것, 모든 서브넷이 함께 씀" }, v),
    hint: ["지도에서 ‘허용’과 ‘거부’가 둘 다 보이는 곳을 찾아보세요.", "서브넷의 경계에 있는 것에는 거부 줄이 있어요."],
    next: "도윤이 붙인 뒤의 일 보기"
  };

  const S2 = {
    id: "back", nav: "멈춘 곳",
    ctx: "도윤이 새 ACL을 붙인 직후",
    title: "이제 손님까지 전부 안 열려요",
    text: () => Lab.says("도윤", "운영", "들어오는 쪽에는 443번 허용이랑 그 주소 거부를 적었어요. 나가는 쪽은 막을 게 없으니 허용도 따로 안 적어도 되는 줄 알고, VPC 안끼리 주고받는 줄만 적었고요. 그런데 손님이 다 안 열린대요!") +
      `<p>웹 서버의 접속 기록은 텅 비어 있어요. 그래서 ${t("flow", "VPC 흐름 로그")}를 봤더니 손님 한 명에게 두 줄이 남아 있었어요.</p><p><b>왕복하던 중에 어디서 멈췄을까요?</b> 지도에서 짚어 보세요.</p>`,
    init: () => ({ pick: null }),
    act: { guess: (s, k) => { s.pick = k; return { fly: [["guest", "igw", "in", "web"], { path: ["web", "out"], back: true }] }; } },
    goals: s => [["손님의 왕복이 멈춘 곳 보기", s.pick !== null]],
    tell: s => !s.pick ? null : [s.pick === "out" ? "ok" : "", { out: "맞아요. 응답이 나가다 막혔어요", in: "들어오는 것은 됐어요", web: "보안 그룹은 응답을 내보냈어요" }[s.pick],
      { out: "", in: "흐름 로그의 첫 줄이 ACCEPT예요. 들어오는 길은 지났어요. ", web: "보안 그룹은 들여보낸 요청을 기억해서 응답을 저절로 내보내요. " }[s.pick] + `ACL은 기억하지 않아요. 나가는 응답도 처음 보는 것처럼 줄과 맞춰 봐요. 맞는 줄이 없어서 맨 끝의 ${t("star", "* 줄")}에 걸려 거부됐어요. 연결을 맺는 첫 답부터 못 나가서 접속 기록에도 안 남은 거예요.`],
    board: (s, v) => flowLog(false) +
      map({ who: folk(false, undefined, v), ins: [LOCAL, WEBIN, DENY(200), END], outs: [LOCAL, END], pick: s.pick, stop: s.pick && { at: "out", say: "손님에게 나가도 된다는 줄이 없어요" } }, v),
    hint: ["흐름 로그의 두 줄을 보세요. 하나는 ACCEPT, 하나는 REJECT예요. 어느 쪽으로 가던 것인가요?", "나갈 때의 줄을 위에서부터 읽어 보세요. 손님 주소에 맞는 허용이 있나요?"],
    next: "나가는 줄 적기"
  };

  const OUT = { a: "443번", b: "80번", c: "1024-65535번" };
  const S3 = {
    id: "ports", nav: "나가는 줄",
    ctx: "",
    title: "응답은 몇 번 포트에 도착할까요?",
    text: () => `<p>나가는 쪽에 ‘누구에게나(${t("any", "0.0.0.0/0")}) 허용’ 줄을 하나 더해요. 줄에는 <b>받는 쪽의 ${t("port", "포트")}</b>를 적어야 해요.</p>
      <p>흐름 로그를 다시 보세요. 손님은 <code>${GUEST}:51832</code>에서 우리 443번으로 왔어요. 응답은 거꾸로, 그 손님에게 돌아가요. 손님 쪽 포트 번호는 요청할 때마다 바뀌어요.</p><p><b>나가는 줄에 적을 포트를 고르세요.</b></p>`,
    init: () => ({ p: null }),
    act: { port: (s, k) => { s.p = k; const go = [["guest", "igw", "in", "web"]]; return { fly: [...go, { path: k === "c" ? ["web", "out", "igw", "guest"] : ["web", "out"], back: true }] }; } },
    goals: s => [["손님 화면에 메뉴가 뜨기", s.p === "c"]],
    tell: s => ({
      a: ["no", "그대로 막혔어요", "443번은 우리 서버의 포트예요. 응답이 도착할 곳은 손님 쪽의 51832번이라 이 줄에 맞지 않아요."],
      b: ["no", "그대로 막혔어요", "80번은 http를 받는 서버의 포트예요. 손님 쪽에서 응답을 기다리는 포트는 51832번이에요."],
      c: ["ok", "손님이 돌아왔어요", `손님은 요청할 때마다 ${t("eph", "임시 포트")}를 하나 열고 응답을 기다려요. 번호는 매번 달라서 범위로 열어요. 처음 ACL처럼 나갈 때 모든 포트를 열어도 돼요. 여기서는 응답에 필요한 만큼만 열었어요.`]
    })[s.p] || null,
    board: (s, v) => flowLog(s.p === "c" && !v.busy) + `<p class="ask-t">나갈 때 허용할 받는 쪽 포트</p><div class="opts row" style="margin-bottom:14px">${Object.entries(OUT).map(([k, w]) => `<button type="button" data-act="port" data-arg="${k}" aria-pressed="${s.p === k}">${w}</button>`).join("")}</div>` +
      map({ who: folk(s.p === "c", undefined, v), ins: [LOCAL, WEBIN, DENY(200), END], outs: [LOCAL, ...(s.p ? [[100, "y", "0.0.0.0/0", OUT[s.p], "", "new"]] : []), END], stop: s.p === "c" ? null : { at: "out", say: "51832번으로 나가도 된다는 줄이 없어요" } }, v),
    hint: ["응답이 도착하는 곳은 우리 서버가 아니라 손님이에요.", "51832가 들어가는 범위를 고르세요."],
    next: "그 주소는 막혔는지 보기"
  };

  const S4 = {
    id: "order", nav: "줄의 번호",
    ctx: "손님이 돌아온 지 1분 뒤",
    title: "그 주소도 함께 돌아왔어요",
    text: () => Lab.says("도윤", "운영", "거부 줄을 분명히 적었는데요? 200번 줄에 있잖아요.") +
      `<p>줄은 위에서부터, 번호가 낮은 것부터 맞춰 봐요. 이 주소의 요청을 한 줄씩 맞춰 보세요.</p><p><b>거부 줄을 끌어서 옮겨 보세요.</b> 놓은 자리에 맞춰 번호가 바뀌어요.</p>`,
    init: () => ({ no: 200, moved: false }),
    act: { drop: (s, [, n]) => { s.no = +n; s.moved = true; const r = { path: ["web", "out", "igw", "guest"], back: true }; return { fly: [["guest", "igw", "in", "web"], r, ["bot", "igw", "in", ...(s.no < 100 ? [] : ["web"])]] }; } },
    goals: s => [["손님은 계속 들어오기", true], [`${BOT}은 막기`, s.no < 100]].map((g, i) => i ? g : [g[0], s.moved]),
    tell: s => !s.moved ? null : s.no < 100 ? ["ok", "그 주소만 막혔어요", `${s.no}번에서 거부로 끝나서 100번 허용까지 가지 않아요. 손님은 ${s.no}번에 맞지 않으니 100번에서 들어와요. 100번보다 앞이면 어디든 돼요.`] : ["no", "100번에서 이미 들여보냈어요", "이 주소도 ‘모든 주소의 443번’에 맞아요. ACL은 처음 맞는 줄에서 끝내고, 뒤의 200번은 보지도 않아요."],
    board: (s, v) => {
      const d = line(DENY(s.no), "button", 'type="button" data-drag="deny"'), gap = n => `<div class="gap" data-drop="${n}">여기로 (${n}번)</div>`, hit = s.moved && !v.busy;
      const win = s.no < 100 ? s.no : 100, seen = no => !hit ? "" : no === win ? "여기서 끝" : no < win ? "안 맞음" : "안 봄";
      const row = (r, no) => line([...r.slice(0, 4), "", hit && no === win ? "hit" : "", seen(no)]), d2 = d.replace("</span></button>", hit ? `<em>${seen(s.no)}</em></span></button>` : "</span></button>");
      const rows = [s.no === 50 ? d2 : gap(50), row(LOCAL, 90), s.no === 95 ? d2 : gap(95), row(WEBIN, 100), s.no === 200 ? d2 : gap(200), row(END, 999)].join("") + (hit ? `<p class="cap">${BOT}의 요청을 맞춰 본 결과</p>` : "");
      return map({ who: folk(v.busy ? null : true, v.busy ? null : s.no > 100, v), inHtml: rows, outs: [LOCAL, [100, "y", "0.0.0.0/0", OUT.c], END], stop: hit && s.no < 100 ? { at: "in", good: true, say: `${s.no}번에서 ${BOT} 거부` } : null }, v);
    },
    hint: ["그 주소의 요청을 위에서부터 한 줄씩 맞춰 보세요. 처음 맞는 줄은 몇 번인가요?", "100번 허용보다 먼저 보게 하려면 번호가 100보다 낮아야 해요."],
    next: "그사이 밀린 주문 받기"
  };

  const SRC = { ip: ["새 서버 주소도 더하기", "10.0.1.24/32"], net: ["서브넷 전체로 바꾸기", "10.0.1.0/24"], sg: ["출발지를 보안 그룹으로 적기", "웹 서버용 보안 그룹"] };
  const S5 = {
    id: "source", nav: "DB의 손님",
    ctx: "같은 날 점심",
    title: "새 서버로 온 주문만 저장이 안 돼요",
    text: () => `<p>느려진 동안 밀린 주문을 받으려고 도윤이 웹 서버를 한 대 더 띄웠어요. 첫 서버와 같은 ‘웹 서버용’ ${t("sg", "보안 그룹")}을 붙였고, 손님 앱이 두 서버의 주소를 번갈아 부르게 했어요. 같은 서브넷에는 밖의 업체가 관리하는 홍보 서버도 있어요.</p>` +
      Lab.says("도윤", "운영", "새 서버로 들어온 주문만 DB에 저장이 안 돼요. 내일도 점심 전에 한 대 더 띄울 건데요.") +
      `<p>DB의 보안 그룹에는 밤에 매출을 합산하는 정산 서버의 줄이 따로 있어서, 정산은 잘 돼요. 웹 서버 쪽은 첫 서버의 주소 하나(${t("one", "/32")})만 적혀 있어요. 출발지에는 주소 말고 보안 그룹 이름도 적을 수 있어요. <b>DB에 누구를 들일지 고쳐 보세요.</b></p>`,
    init: () => ({ src: null }),
    act: { src: (s, k) => { s.src = k; const go = a => ({ path: [a, "db"], label: "저장" }); return { fly: [go("w2"), go("w3"), go("promo")] }; } },
    goals: s => [["새 서버의 주문도 저장되기", s.src !== null], ["내일 띄울 서버도 손대지 않고 되기", s.src === "net" || s.src === "sg"], ["홍보 서버는 DB에 못 들어가기", s.src === "ip" || s.src === "sg"]],
    tell: s => ({
      ip: ["no", "오늘은 되는데 내일 또 막혀요", "내일 띄울 서버는 주소가 또 달라요. 서버를 늘릴 때마다 DB의 보안 그룹을 고쳐야 해요."],
      net: ["no", "홍보 서버까지 DB에 들어와요", "같은 서브넷에 있다고 모두 DB를 써도 되는 것은 아니에요. 홍보 서버를 만지는 사람은 밖의 업체예요."],
      sg: ["ok", "웹 서버면 몇 대든 들어와요", "주소 대신 ‘이 보안 그룹이 붙은 서버’를 들이기로 했어요. 내일 띄울 서버에도 같은 보안 그룹을 붙이면 끝이에요."]
    })[s.src] || null,
    board: (s, v) => {
      const ok = { w1: true, w2: !!s.src, w3: s.src === "net" || s.src === "sg", promo: s.src === "net" }, res = (k, bad) => v.busy || (!s.src && k !== "w1" && k !== "w2") ? "" : `<span class="res ${ok[k] !== !!bad ? "y" : "n"}">${ok[k] ? "DB에 들어감" : "DB에 못 들어감"}</span>`;
      const w = (k, name, ip, rule, extra, bad) => server(k, { name, run: !extra, ip, rule, extra: res(k, bad) }).replace('class="sg ', `class="sg ${extra || ""} `);
      const rule = !s.src ? "10.0.1.23/32에서 오는 3306번 허용" : s.src === "ip" ? "10.0.1.23/32, 10.0.1.24/32에서 오는 3306번 허용" : `${SRC[s.src][1]}에서 오는 3306번 허용`;
      return `<p class="ask-t">DB 보안 그룹의 출발지</p><div class="opts row" style="margin-bottom:14px">${Object.entries(SRC).map(([k, a]) => `<button type="button" data-act="src" data-arg="${k}" aria-pressed="${s.src === k}">${a[0]}<small>${a[1]}</small></button>`).join("")}</div>` +
        `<div class="vpc" style="padding-left:14px"><header>한끼 VPC</header>${subnet("pub", "퍼블릭 서브넷", "10.0.1.0/24", `<div class="pair">${w("w1", "웹 서버 1", "10.0.1.23", "웹 서버용")}${w("w2", "웹 서버 2", "10.0.1.24", "웹 서버용")}${w("w3", "내일 띄울 서버", "10.0.1.25", "웹 서버용", "later")}${w("promo", "홍보 서버", "10.0.1.80", "홍보용", "", true)}</div>`)}
        ${subnet("pri", "프라이빗 서브넷", "10.0.11.0/24", server("db", { name: "DB", run: true, ip: "10.0.11.50", rule }))}</div>`;
    },
    hint: ["세 목표를 하나씩 보세요. 주소로 적으면 내일이, 서브넷으로 적으면 홍보 서버가 걸려요.", "웹 서버 셋에는 있고 홍보 서버에는 없는 것이 있어요."],
    next: "배운 것을 내 말로 설명하기"
  };

  const S6 = {
    id: "say", nav: "내 말로",
    ctx: "그날 저녁",
    title: "도윤이 묻습니다",
    text: () => Lab.says("도윤", "운영", "보안 그룹에는 443번 들어오는 줄만 적어도 됐잖아요. 왜 ACL에서는 나가는 줄까지 적어야 했어요?"),
    say: {
      ask: "두 방화벽의 차이로 답해 주세요.",
      checks: ["보안 그룹은 들여보낸 요청을 기억해서 응답을 저절로 내보낸다", "ACL은 기억하지 않아서 나가는 응답도 줄이 있어야 한다", "응답은 손님의 임시 포트로 나간다"],
      answer: "“보안 그룹은 들여보낸 요청을 기억했다가 응답을 그냥 내보내요. ACL은 기억을 안 해서, 나가는 응답도 허용 줄이 있어야 해요. 응답은 손님이 잠깐 연 임시 포트로 가니까 1024-65535를 열었고요.”"
    },
    board: () => map({ who: folk(true, false, {}), ins: [LOCAL, DENY(95), WEBIN, END], outs: [LOCAL, [100, "y", "0.0.0.0/0", OUT.c], END] }, {})
  };

  Lab.start({
    key: "saa-01-guard.v1",
    title: "이 IP 주소만 막아 주세요",
    label: "한끼의 방화벽",
    bye: "들어오는 쪽은 정리됐어요. 다음 실습에서는 숨겨 둔 정산 서버가 밖으로 나가지 못해요.",
    after: [["saa-01-nat", "다음 실습: 정산이 안 돌았어요"]],
    notes: [
      { on: "where", t: "거부를 적을 수 있는 곳", b: "보안 그룹은 허용만, 네트워크 ACL은 허용과 거부를 모두 적어요. 로드 밸런서나 CloudFront(섹션 7)를 앞에 두었다면 웹 요청을 거르는 AWS WAF도 쓸 수 있어요. 지금처럼 서버가 바로 받는 구성에는 붙일 수 없어요." },
      { on: "back", t: "응답을 기억하나", b: "보안 그룹은 기억하고(stateful), 네트워크 ACL은 기억하지 않아요(stateless). 그래서 ACL에는 나가는 줄도 적어요." },
      { on: "ports", t: "임시 포트", b: "응답은 손님 쪽의 임시 포트로 가요. ACL의 나가는 줄에 1024-65535를 열면 여러 종류의 손님을 받을 수 있어요." },
      { on: "order", t: "ACL의 번호", b: "낮은 번호부터 보고 처음 맞는 줄에서 끝나요. 상대가 주소를 바꿔 오면 줄을 또 적어야 해요. 처음부터 있던 기본 ACL은 모두 허용하고, 새로 만든 ACL은 줄을 적기 전까지 모두 거부해요. 기본 ACL에 거부 줄을 넣어도 되지만, 그 ACL을 쓰는 서브넷 모두에 걸려요." },
      { on: "source", t: "보안 그룹을 출발지로", b: "주소 대신 다른 보안 그룹을 적으면 그 보안 그룹이 붙은 서버는 모두 들어와요. 서버 수가 바뀌어도 고칠 것이 없어요." }
    ],
    scenes: [S1, S2, S3, S4, S5, S6]
  });
})();
