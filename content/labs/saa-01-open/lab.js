/* 인터넷에서 서버까지 닿으려면 무엇이 이어져야 하나.
   사실의 근거(2027-01-02 확인)
   - 퍼블릭 서브넷, 퍼블릭 IP, 경로: https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html
   - 게이트웨이 없이 탄력적 IP를 붙이면 Gateway.NotAttached: https://docs.aws.amazon.com/ec2/latest/devguide/errors-overview.html
   - 응답이 인터넷으로 나가려면 게이트웨이로 가는 길이 필요: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-eip-overview.html
   - 새 라우팅 테이블에는 local 줄만: https://docs.aws.amazon.com/vpc/latest/userguide/subnet-route-tables.html
   - 보안 그룹은 허용만: https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html
   - 흐름 로그의 ACCEPT/REJECT: https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html */
(() => {
  "use strict";
  const t = (k, w) => Lab.t(k, w), { who, table, server, subnet, at, mark } = Pic;
  const WEB = "10.0.1.23", PUB = "203.0.113.10", SUBIN = "198.51.100.7", GUEST = "192.0.2.84", KNOCK = "198.51.100.66";

  Lab.terms({
    vpc: ["VPC (Virtual Private Cloud)", "AWS 안에 만드는 우리 회사만의 네트워크예요. 밖과는 따로 떨어져 있고, 잇고 싶으면 직접 이어야 해요."],
    subnet: ["서브넷", "VPC의 주소를 나눈 조각이에요. 서버는 VPC에 바로 두지 않고 꼭 서브넷 하나를 골라 그 안에 띄워요."],
    priv: ["프라이빗 IP", "VPC 안에서만 쓰는 주소예요. 10.으로 시작하는 주소는 세상 어디서나 자기 네트워크 안에서만 쓰기로 정해져 있어요."],
    pubip: ["퍼블릭 IP", "인터넷에서 부를 수 있는 주소예요. 세상에 하나뿐이에요."],
    eip: ["탄력적 IP (Elastic IP)", "내가 빌려 두는 퍼블릭 IP예요. 서버를 껐다 켜도 바뀌지 않아요."],
    igw: ["인터넷 게이트웨이", "VPC와 인터넷을 잇는 문이에요. VPC 하나에 하나만 달 수 있어요."],
    rt: ["라우팅 테이블", "서브넷에서 나가는 것을 목적지마다 어디로 보낼지 적은 표예요. 서브넷마다 하나씩 연결돼요."],
    local: ["local", "이 VPC 안이라는 뜻이에요. VPC를 만들면 저절로 생기고, 그래서 안에서는 서로 통해요."],
    sg: ["보안 그룹", "서버 바로 앞의 방화벽이에요. 허용할 것만 적고, 적지 않은 것은 모두 막혀요. 새로 만들면 들여보내는 줄이 하나도 없어요."],
    port: ["포트", "서버 한 대가 여러 일을 나눠 받으려고 쓰는 번호예요. 웹은 80번(https는 443번), 원격 접속은 22번, MySQL은 3306번을 써요."],
    cidr: ["주소 범위 (CIDR)", "10.0.0.0/16은 10.0.으로 시작하는 주소 모두, 10.0.1.0/24는 10.0.1.으로 시작하는 주소 모두예요. / 뒤의 숫자가 클수록 좁아지고, /32는 주소 하나예요."],
    flow: ["VPC 흐름 로그", "VPC에 오간 연결이 들어왔는지(ACCEPT) 막혔는지(REJECT) 적는 기록이에요. 켜 두어야 남아요."],
    pubsn: ["퍼블릭 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 있는 서브넷이에요."],
    prisn: ["프라이빗 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없는 서브넷이에요."]
  });

  const LOCAL = ["10.0.0.0/16", "local"], ANY = ["0.0.0.0/0", "인터넷 게이트웨이"];

  /** 지도 한 장. o = { who, gate, rows, rule, pub, stop, pick, web, priBody } */
  function map(o, v) {
    const here = v.busy ? null : o.stop;
    const gate = o.slot ? `<div class="gate empty"${at("igw")} data-drop="wall">VPC 벽</div>` : o.gate ? `<div class="gate on"${at("igw")}>인터넷 게이트웨이</div>` : `<div class="gate empty"${at("igw")}>이어진 곳 없음</div>`;
    const pick = (k, w) => o.pick === undefined ? "" : `<button type="button" class="pick" data-act="guess" data-arg="${k}" aria-pressed="${o.pick === k}">${w}</button>`;
    const isPub = (o.rows || []).some(r => r[0] === ANY[0]);
    return `<div class="map"><div class="net"${at("net")}><b>인터넷</b>${o.who}${mark(here, "net")}${pick("net", "인터넷을 못 벗어나요")}</div>
      <div class="vpc"><header>한끼 VPC <code>10.0.0.0/16</code></header>${gate}${pick("wall", "VPC 벽에서 멈춰요")}
      ${subnet(isPub ? "pub" : "pri", isPub ? "퍼블릭 서브넷" : "웹 서버 서브넷", "10.0.1.0/24",
        `<div class="in">${table("rt", "라우팅 테이블", o.rows || [LOCAL], here)}<div class="srvs">${server("web", { name: "웹 서버", run: true, ip: WEB, pub: o.pub ? PUB : "", rule: o.rule || "들여보내는 줄 없음" }, here)}${pick("web", "서버 앞에서 멈춰요")}${o.slot ? `<div class="slot" data-drop="server">웹 서버에 달기</div>` : ""}${o.pubExtra || ""}</div></div>${o.slot ? `<div class="slot" data-drop="subnet">서브넷에 달기</div>` : ""}`)}
      ${subnet("pri", o.priName || "DB 서브넷", "10.0.11.0/24", `<div class="in">${o.priTable ? table("rt2", "라우팅 테이블", [LOCAL], here) : `<p class="ask-t">밖으로 가는 줄이 없어요.</p>`}<div class="srvs"><div class="srv soft"${at("db")}>DB<code>10.0.11.50</code></div>${o.priExtra || ""}</div></div>`)}
      </div></div>`;
  }

  const S1 = {
    id: "stuck", nav: "안 열리는 주소",
    ctx: "도시락 주문 서비스 ‘한끼’를 여는 날",
    title: "서버는 실행 중인데 화면은 돌기만 해요",
    text: () => `<p>어제 내가 AWS에 ${t("vpc", "VPC")}를 만들고, 그 안을 칸으로 나눈 ${t("subnet", "서브넷")}에 웹 서버와 DB를 하나씩 띄웠어요. 상태가 ‘실행 중’이라 서버 정보에 적힌 주소를 기획자 수빈에게 보냈어요.</p>` +
      Lab.says("수빈", "기획", "받은 주소 http://10.0.1.23 을 눌렀는데 계속 돌기만 해요. 집이라 그런가요?") +
      `<p>수빈의 요청은 어디까지 갔을까요? <b>멈췄을 것 같은 곳을 지도에서 짚어 보세요.</b></p>`,
    init: () => ({ pick: null }),
    act: { guess: (s, k) => { s.pick = k; return { fly: [["subin", "net"]] }; } },
    goals: s => [["요청이 어디까지 가는지 보기", s.pick !== null]],
    tell: s => !s.pick ? null : [s.pick === "net" ? "ok" : "", s.pick === "net" ? "맞아요. VPC 근처에도 못 갔어요" : "그 앞에서 이미 멈췄어요",
      `10.으로 시작하는 주소는 ${t("priv", "프라이빗 IP")}라 자기 네트워크 안에서만 써요. 인터넷에서는 어디로 보낼지 정할 수가 없어서, 수빈의 요청은 한끼 VPC를 찾아오지도 못했어요.`],
    board: (s, v) => map({ who: who("subin", "수빈", SUBIN, s.pick && !v.busy ? "bad" : "", s.pick && !v.busy ? "계속 도는 중" : ""), pick: s.pick, stop: s.pick && { at: "net", say: "10.0.1.23이 어딘지 몰라요" } }, v),
    hint: ["수빈은 회사 밖, 집에서 눌렀어요.", "주소가 10.으로 시작해요. 우리 집 공유기 안의 주소처럼, 다른 집에서도 똑같이 쓰는 주소예요."],
    next: "밖에서 부를 주소 붙이기"
  };

  const WHERE = {
    subnet: ["서브넷에는 달 수 없어요", "게이트웨이는 VPC와 인터넷을 잇는 문이에요. 서브넷은 VPC 안쪽의 칸이라, 여기 달아도 VPC는 여전히 밖과 떨어져 있어요."],
    server: ["서버에는 달 수 없어요", "서버는 VPC 안에 있어요. VPC가 밖과 떨어져 있으면 서버에 무엇을 달아도 밖에 닿지 않아요."]
  };
  const S2 = {
    id: "gate", nav: "주소 붙이기",
    ctx: "",
    title: "퍼블릭 IP를 붙이려니 오류가 나요",
    text: () => `<p>밖에서 부를 수 있는 ${t("pubip", "퍼블릭 IP")}가 필요해요. 바뀌지 않는 ${t("eip", "탄력적 IP")}를 하나 받아 웹 서버에 붙이려 했더니, 지도 위에 보이는 오류가 나왔어요. 이 VPC에 ${t("igw", "인터넷 게이트웨이")}가 없대요.</p>
      <p>VPC는 처음에 밖과 떨어진 채로 만들어져요. <b>게이트웨이를 끌어서 달 자리에 놓아 보세요.</b> 달리면 주소 붙이기는 이어서 끝나요.</p>`,
    init: () => ({ on: null }),
    act: { drop: (s, [, where]) => { s.on = where; } },
    goals: s => [["오류 없이 웹 서버에 퍼블릭 IP 붙이기", s.on === "wall"]],
    tell: s => !s.on ? null : s.on === "wall" ? ["ok", "문이 달리고, 주소도 붙었어요", `웹 서버는 이제 ${PUB}으로 부를 수 있어요. 안쪽 주소 ${WEB}도 그대로예요. 수빈에게 새 주소를 보냈는데, 수빈은 아직도 돌기만 한대요.`] : ["no", ...WHERE[s.on]],
    board: (s, v) => (s.on === "wall"
      ? `<div class="con fine"><b>성공</b> 탄력적 IP ${PUB} → 웹 서버</div>`
      : `<div class="con"><b>Gateway.NotAttached</b> 이 VPC에 인터넷 게이트웨이가 달려 있지 않아 탄력적 IP를 붙일 수 없어요.</div><div class="tray"><button type="button" class="chip" data-drag="igw">인터넷 게이트웨이</button><p>끌거나, 한 번 누른 뒤 달 자리를 누르세요.</p></div>`) +
      map({ who: who("subin", "수빈", SUBIN), slot: s.on !== "wall", gate: s.on === "wall", pub: s.on === "wall" }, v),
    hint: ["무엇과 무엇이 떨어져 있는지 보세요.", "떨어져 있는 것은 인터넷과 VPC예요. 그 사이의 벽에 달아요."],
    next: "그래도 안 열리는 까닭 찾기"
  };

  const PORTS = {
    web: ["80번만", "웹 화면"],
    ssh: ["22번만", "원격 접속"],
    all: ["모든 포트", "가리지 않고 열기"]
  };
  const S3 = {
    id: "sg", nav: "서버 앞 방화벽",
    ctx: "",
    title: "주소는 생겼는데 서버가 안 받아요",
    text: () => `<p>이제 수빈의 요청이 VPC 안까지 와요. 그런데 서버 바로 앞에서 멈췄어요. 서버 앞에는 ${t("sg", "보안 그룹")}이 있어요. 허용한다고 적은 것만 들여보내는 방화벽인데, 내가 어제 새로 만들어서 들여보내는 줄이 하나도 없어요.</p>
      <p>줄에는 누구에게, 몇 번 ${t("port", "포트")}를 열지 적어요. <b>누구에게나 열어 줄 포트를 고르세요.</b></p>`,
    init: () => ({ open: null }),
    act: { open: (s, k) => { s.open = k; return { fly: k === "ssh" ? [["subin", "igw", "web"]] : [["subin", "igw", "web"], { path: ["web", "rt"], back: true }] }; } },
    goals: s => [["수빈의 요청이 서버까지 들어오기", s.open === "web" || s.open === "all"], ["쓰지 않는 포트는 닫아 두기", s.open === "web"]],
    tell: s => ({
      web: ["ok", "요청이 서버까지 들어왔어요", "서버도 답을 보냈어요. 들여보낸 요청의 응답은 보안 그룹이 기억했다가 저절로 내보내니, 나가는 쪽에 따로 적을 것은 없어요. 그런데 수빈의 화면은 아직 돌기만 해요."],
      ssh: ["no", "수빈은 여전히 못 들어와요", "수빈은 80번으로 오는데 22번을 열었어요. 22번은 서버를 관리하는 사람이 원격으로 들어올 때 쓰는 포트예요."],
      all: ["no", "들어오긴 했는데 다른 포트까지 다 열렸어요", "손님에게 필요한 포트는 80번 하나예요. 22번으로 누가 서버에 들어오려 해도 보안 그룹이 막아 주지 않아요."]
    })[s.open] || null,
    board: (s, v) => {
      const ok = s.open && s.open !== "ssh";
      return `<p class="ask-t">웹 서버의 보안 그룹: 누구에게나(0.0.0.0/0) 열 포트</p><div class="opts row" style="margin-bottom:14px">${Object.entries(PORTS).map(([k, d]) => `<button type="button" data-act="open" data-arg="${k}" aria-pressed="${s.open === k}">${d[0]}<small>${d[1]}</small></button>`).join("")}</div>` +
        map({ who: who("subin", "수빈", SUBIN, "", "계속 도는 중"), gate: true, pub: true, rule: s.open ? `${PORTS[s.open][0]} 누구나 허용` : "들여보내는 줄 없음", stop: ok ? { at: "rt", say: "응답이 여기서 멈췄어요" } : { at: "web", say: "80번을 들여보내는 줄이 없어요" } }, v);
    },
    hint: ["수빈이 누르는 주소는 http://로 시작해요. 낱말 ‘포트’를 누르면 어떤 일에 몇 번을 쓰는지 나와요.", "웹 화면에 쓰는 포트 하나만 열면 돼요."],
    next: "응답이 못 나간 까닭 보기"
  };

  const DEST = {
    any: ["0.0.0.0/0", "그 밖의 모든 주소"],
    subin: [SUBIN + "/32", "수빈의 주소 하나만"],
    vpc: ["10.0.0.0/16", "이 VPC의 주소"]
  };
  const S4 = {
    id: "route", nav: "길 안내표",
    ctx: "",
    title: "서버는 답했는데 수빈은 못 받았어요",
    text: () => `<p>서브넷마다 ${t("rt", "라우팅 테이블")}이 하나씩 연결돼 있어요. 나가는 것을 어디로 보낼지 적은 표인데, 지금은 ${t("local", "local")} 한 줄뿐이에요. VPC 안으로 가는 길만 있어서, 응답이 수빈에게 돌아가지 못했어요.</p>
      <p>게이트웨이로 보내는 줄을 하나 더해요. 목적지는 ${t("cidr", "주소 범위")}로 적어요. <b>어떤 목적지를 게이트웨이로 보낼까요?</b> 고르면 수빈과 첫 손님이 접속해 봐요.</p>`,
    init: () => ({ to: null }),
    act: {
      dest: (s, k) => {
        s.to = k;
        const trip = (a, ok) => [[a, "igw", "web"], { path: ok ? ["web", "rt", "igw", a] : ["web", "rt"], back: true }];
        return { fly: [...trip("subin", k !== "vpc"), ...(k === "vpc" ? [] : trip("guest", k === "any"))] };
      }
    },
    goals: s => [["수빈이 화면 받기", s.to === "any" || s.to === "subin"], ["처음 온 손님도 화면 받기", s.to === "any"]],
    tell: s => ({
      any: ["ok", "화면이 열렸어요!", `0.0.0.0/0은 ‘표의 다른 줄에 없는 모든 주소’예요. 게이트웨이로 가는 이 줄이 있는 서브넷을 ${t("pubsn", "퍼블릭 서브넷")}이라고 불러요.`],
      subin: ["no", "수빈만 화면을 받았어요", "표에 적은 주소로만 답을 보낼 수 있어요. 손님의 주소는 미리 알 수 없으니 한 명씩 적을 수는 없어요."],
      vpc: ["no", "이 목적지는 이미 local 줄에 있어요", "10.0.0.0/16은 우리 VPC 안의 주소예요. 밖의 손님에게 가는 길은 여전히 없어요."]
    })[s.to] || null,
    board: (s, v) => {
      const rows = [LOCAL], go = s.to && s.to !== "vpc", res = ok => v.busy || !s.to ? ["", "계속 도는 중"] : ok ? ["good", "오늘의 도시락"] : ["", "계속 도는 중"];
      if (go) rows.push([DEST[s.to][0], "인터넷 게이트웨이", "new"]);
      const say = s.to === "any" ? null : { at: "rt", say: s.to === "subin" ? `${GUEST}에게 답을 보낼 줄이 없어요` : "밖으로 답을 보낼 줄이 없어요" };
      return `<p class="ask-t">인터넷 게이트웨이로 보낼 목적지</p><div class="opts row" style="margin-bottom:14px">${Object.entries(DEST).map(([k, d]) => `<button type="button" data-act="dest" data-arg="${k}" aria-pressed="${s.to === k}"><code>${d[0]}</code><small>${d[1]}</small></button>`).join("")}</div>` +
        map({ who: who("subin", "수빈", SUBIN, ...res(go)) + who("guest", "첫 손님", GUEST, ...res(s.to === "any")), gate: true, pub: true, rows, rule: "80번 누구나 허용", stop: say }, v);
    },
    hint: ["손님이 어떤 주소에서 올지는 미리 알 수 없어요.", "‘그 밖의 모든 주소’를 뜻하는 목적지가 있어요."],
    next: "문을 연 첫날의 기록 보기"
  };

  const S5 = {
    id: "hide", nav: "숨길 서버",
    ctx: "문을 연 지 한 시간 뒤",
    title: "모르는 주소가 벌써 두드리고 있어요",
    text: () => `<p>${t("flow", "VPC 흐름 로그")}를 켜 보니 손님이 아닌 주소가 웹 서버의 22번(원격 접속)과 3306번(DB)을 두드리고 있어요. 80번만 열어 둬서 모두 막혔어요.</p>
      <p>그런데 오늘 서버를 한 대 더 띄워야 해요. 밤마다 그날 주문 금액을 합산해 DB에 적는 <b>정산 서버</b>예요. 손님이 부를 일은 없어요.</p>
      <p><b>어느 서브넷에 둘지 끌어 놓아 보세요.</b> 놓으면, 누가 실수로 정산 서버에 퍼블릭 IP를 붙이고 보안 그룹까지 활짝 연 날을 미리 돌려 봐요.</p>`,
    init: () => ({ put: null }),
    act: { drop: (s, [, where]) => { s.put = where; return { fly: [["acct", "db"], where === "pub" ? { path: ["knock", "igw", "acct"], label: "22번" } : { path: ["knock", "igw", "acct"], label: "22번" }, { path: where === "pub" ? ["acct", "rt", "igw", "knock"] : ["acct", "rt2"], back: true }] }; } },
    goals: s => [["정산 서버가 DB에 닿기", s.put !== null], ["실수가 겹친 날에도 밖에서 연결되지 않기", s.put === "pri"]],
    tell: s => ({
      pub: ["no", "실수 두 번에 바로 뚫렸어요", "DB에는 닿지만, 이 서브넷에는 인터넷으로 가는 줄이 있어요. 퍼블릭 IP와 보안 그룹만 잘못 건드리면 남이 들어올 수 있어요."],
      pri: ["ok", "같은 실수를 해도 연결이 안 돼요", `이 서브넷의 표에는 인터넷으로 가는 줄이 없어서, 밖에서 두드려도 답이 나갈 길이 없고, 그래서 연결이 맺어지지 않아요. 이런 곳을 ${t("prisn", "프라이빗 서브넷")}이라고 해요. DB에는 local 줄로 닿아요.`]
    })[s.put] || null,
    board: (s, v) => {
      const acct = server("acct", { name: "정산 서버", run: true, ip: s.put === "pub" ? "10.0.1.40" : "10.0.11.40", pub: "실수로 붙은 203.0.113.77", rule: "실수로 모두 허용" });
      const row = (ip, port, x) => `<tr><td><code>${ip}</code></td><td>${port}</td><td class="${x ? "o" : "x"}">${x ? "ACCEPT 들어옴" : "REJECT 막힘"}</td></tr>`;
      const slot = (k, w) => s.put === k ? acct : `<div class="slot" data-drop="${k}">${w}</div>`;
      return `<div class="two"><div class="logbox"><p>흐름 로그 (웹 서버)</p><table class="log"><thead><tr><th>보낸 주소</th><th>포트</th><th>결과</th></tr></thead><tbody>${row(GUEST, "80", 1)}${row(KNOCK, "22", 0)}${row(KNOCK, "3306", 0)}</tbody></table></div>
        <div class="tray"><button type="button" class="chip dark" data-drag="acct">정산 서버</button><p>${s.put ? "다른 서브넷에도 놓아 볼 수 있어요." : "끌거나, 한 번 누른 뒤 서브넷의 빈칸을 누르세요."}</p></div></div>` +
        map({ who: who("knock", "모르는 주소", KNOCK, s.put === "pub" && !v.busy ? "bad" : "", s.put && !v.busy ? (s.put === "pub" ? "연결됨" : "연결 안 됨") : ""), gate: true, pub: true, rows: [LOCAL, ANY], rule: "80번 누구나 허용", priName: s.put === "pri" ? "프라이빗 서브넷" : "DB 서브넷", priTable: true, pubExtra: slot("pub", "여기에 정산 서버"), priExtra: slot("pri", "여기에 정산 서버"), stop: s.put === "pri" ? { at: "rt2", say: "인터넷으로 답을 보낼 줄이 없어요" } : null }, v);
    },
    hint: ["두 서브넷의 라우팅 테이블을 견주어 보세요.", "밖에서 부를 일이 없는 서버예요. 인터넷으로 가는 줄이 없는 쪽에서도 DB에는 닿아요."],
    next: "배운 것을 내 말로 설명하기"
  };

  const S6 = {
    id: "say", nav: "내 말로",
    ctx: "다음 날 아침",
    title: "배달팀 동료도 같은 일을 겪고 있어요",
    text: () => Lab.says("민재", "배달팀 개발자", "저도 VPC를 만들고 서버를 퍼블릭 서브넷에 뒀거든요. 표에 게이트웨이로 가는 줄도 넣었는데 왜 안 열리죠?"),
    say: {
      ask: "민재의 서버에서 더 확인할 것을 말해 주세요.",
      checks: ["서버에 퍼블릭 IP가 있는지", "보안 그룹이 손님이 오는 포트를 들여보내는지", "퍼블릭 서브넷은 ‘표에 게이트웨이로 가는 줄이 있다’는 뜻일 뿐이라는 것"],
      answer: "“퍼블릭 서브넷은 밖으로 가는 길이 있다는 뜻이지, 서버가 열렸다는 뜻은 아니에요. 서버에 퍼블릭 IP가 붙었는지, 보안 그룹이 80번을 들여보내는지 보세요.” 게이트웨이, 표의 줄, 퍼블릭 IP, 보안 그룹. 안 열릴 때는 이 넷부터 봐요. 서브넷 경계에도 막는 곳이 하나 더 있는데, 다음 실습에서 만나요."
    },
    board: () => map({ who: who("subin", "수빈", SUBIN, "good", "오늘의 도시락"), gate: true, pub: true, rows: [LOCAL, ANY], rule: "80번 누구나 허용", priName: "프라이빗 서브넷", priTable: true, priExtra: server("acct", { name: "정산 서버", run: true, ip: "10.0.11.40", rule: "들여보내는 줄 없음" }) }, {})
  };

  Lab.start({
    key: "saa-01-open.v1",
    title: "실행 중인데 안 열려요",
    label: "한끼의 네트워크 지도",
    bye: "손님은 들어오고 정산 서버는 숨었어요. 다음 실습에서는 들어온 손님 가운데 골치 아픈 한 명을 막아요.",
    after: [["saa-01-guard", "다음 실습: 이 주소만 막아 주세요"]],
    notes: [
      { on: "stuck", t: "프라이빗 IP", b: "10.으로 시작하는 주소는 VPC 안에서만 써요. 인터넷에서 부르려면 퍼블릭 IP가 따로 있어야 해요." },
      { on: "gate", t: "인터넷 게이트웨이", b: "VPC와 인터넷을 잇는 문. 서브넷이나 서버가 아니라 VPC에 달고, VPC 하나에 하나예요." },
      { on: "sg", t: "보안 그룹", b: "서버 앞의 방화벽. 허용만 적고, 들여보낸 요청의 응답은 저절로 나가요." },
      { on: "route", t: "라우팅 테이블과 퍼블릭 서브넷", b: "0.0.0.0/0을 인터넷 게이트웨이로 보내는 줄이 있으면 퍼블릭 서브넷이에요. 이름을 그렇게 짓는다고 되는 것이 아니에요." },
      { on: "hide", t: "프라이빗 서브넷", b: "인터넷 게이트웨이로 가는 줄이 없는 서브넷. DB처럼 손님이 부를 일이 없는 것을 둬요. 같은 VPC 안에서는 local 줄로 서로 닿아요." }
    ],
    scenes: [S1, S2, S3, S4, S5, S6]
  });
})();
