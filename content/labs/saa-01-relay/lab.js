/* VPC 가 여럿일 때 무엇으로 잇나.
   사실의 근거(2027-01-02 확인)
   - 피어링은 거쳐 갈 수 없음, 양쪽 표에 줄, 겹치는 대역 불가: https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html
   - 상대 VPC 의 주소만 피어링을 지남: https://docs.aws.amazon.com/vpc/latest/reachability/explanation-codes.html (PCX_REQUIRES_ADDRESS_IN_VPC_CIDR)
   - 피어링 요금: https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html
   - Transit Gateway: https://docs.aws.amazon.com/vpc/latest/tgw/how-transit-gateways-work.html */
(() => {
  "use strict";
  const t = (k, w) => Lab.t(k, w), { table, server, at, mark, stop } = Pic;
  Lab.terms({
    vpc: ["VPC", "AWS 안에 만드는 따로 떨어진 네트워크예요. VPC끼리도 처음에는 서로 이어져 있지 않아요."],
    pcx: ["VPC 피어링", "VPC 두 개를 1:1로 잇는 연결이에요. 서로의 프라이빗 IP로 바로 부를 수 있어요. 두 VPC의 주소 범위가 겹치면 만들 수 없어요."],
    rt: ["라우팅 테이블", "서브넷에서 나가는 것을 목적지마다 어디로 보낼지 적은 표예요."],
    tgw: ["Transit Gateway", "여러 VPC를 한곳에 모아 잇는 중앙 라우터예요. 리전(서울 같은 지역)에 하나를 두고 VPC마다 한 번씩만 연결해요. 연결마다 시간 요금, 지나간 양에 GB 요금이 붙어요."]
  });
  const D = "10.1.0.0/16", C = "10.2.0.0/16", O = "10.0.0.0/16";

  /** o = { rd, rc, ro, direct, pick, stop } : 배달·공용·주문의 표에 더할 줄 */
  function isles(o, v) {
    const here = v.busy ? null : o.stop;
    const pick = (k, w) => o.pick === undefined ? "" : `<button type="button" class="pick" data-act="guess" data-arg="${k}" aria-pressed="${o.pick === k}">${w}</button>`;
    const isle = (name, cidr, rt, rows, srv, body) => `<section class="isle"><header>${name}<code>${cidr}</code></header>${table(rt, "라우팅 테이블", [[cidr, "local"], ...rows], here)}${server(srv[0], { name: srv[1], run: true, ip: srv[2], rule: srv[3] }, here)}${body}</section>`;
    return `<div class="isles">${isle("배달 VPC", D, "rt-d", [[C, "피어링 1"], ...(o.rd ? [[O, o.rd, "new"]] : [])], ["d", "배달 서버", "10.1.1.30", "나가는 것 모두 허용"], pick("rt-d", "배달 VPC를 못 나가요"))}
      <div class="link ${stop(here, "p1")}"${at("p1")}>피어링 1${mark(here, "p1")}</div>
      ${isle("공용 VPC", C, "rt-c", [[D, "피어링 1"], [O, "피어링 2"]], ["c", "로그 서버", "10.2.1.10", "두 VPC에서 허용"], pick("rt-c", "공용 VPC에서 멈춰요"))}
      <div class="link"${at("p2")}>피어링 2</div>
      ${isle("주문 VPC", O, "rt-o", [[C, "피어링 2"], ...(o.ro ? [[D, o.ro, "new"]] : [])], ["o", "주문 서버", "10.0.31.20", "배달 VPC에서 오는 443번 허용"], pick("o", "주문 서버 앞에서 멈춰요"))}</div>
      ${o.direct === undefined ? "" : `<div class="direct"${at("p3")}>피어링 3 · 배달 VPC ↔ 주문 VPC</div>`}`;
  }

  const S1 = {
    id: "stuck", nav: "둘만 안 됨",
    ctx: "배달팀이 자기 VPC에 새 서버를 연 주",
    title: "두 팀 다 공용 VPC랑은 잘 되는데요",
    text: () => Lab.says("민재", "배달팀 개발자", "배달 서버에서 주문 서버(10.0.31.20)를 부르면 시간 초과예요. 두 팀이 함께 쓰는 공용 VPC랑은 우리도, 주문팀도 잘 되거든요. 로그 서버가 있는 곳요.") +
      `<p>팀마다 ${t("vpc", "VPC")}를 따로 써요. 한 팀이 네트워크 설정을 잘못 고쳐도 다른 팀은 멈추지 않게요. 도시락 주문 서비스 ‘한끼’의 VPC는 이제 주문 VPC라고 불러요. 둘 다 공용 VPC와는 ${t("pcx", "VPC 피어링")}으로 이어 두었어요. 서버끼리만 부르는 주소라 인터넷에는 열지 않았고, 주문 서버는 배달팀의 요청을 받게 이미 열어 뒀어요. 밖으로 나갈 일이 없어서, 인터넷으로 나가는 길이 없는 새 서브넷에 있어요.</p><p><b>배달 서버의 요청은 어디까지 갈까요?</b> 짚어 보세요.</p>`,
    init: () => ({ pick: null }),
    act: { guess: (s, k) => { s.pick = k; return { fly: [["d", "rt-d"]] }; } },
    goals: s => [["요청이 멈춘 곳 보기", s.pick !== null]],
    tell: s => !s.pick ? null : [s.pick === "rt-d" ? "ok" : "", s.pick === "rt-d" ? "맞아요. 첫 표에서 멈췄어요" : "거기까지 가지도 못했어요", `배달 VPC의 ${t("rt", "라우팅 테이블")}에는 10.0.으로 시작하는 주소를 어디로 보낼지 적혀 있지 않아요. 지도에서는 이어져 보여도, 표에 줄이 없으면 나가지 못해요.`],
    board: (s, v) => isles({ pick: s.pick, stop: s.pick && { at: "rt-d", say: "10.0.31.20으로 가는 줄이 없어요" } }, v),
    hint: ["배달 서버에서 나온 요청이 처음 만나는 표를 읽어 보세요.", "10.0.31.20은 10.1.과 10.2. 어느 쪽에도 안 맞아요."],
    next: "공용 VPC로 보내 보기"
  };

  const S2 = {
    id: "relay", nav: "거쳐 가기",
    ctx: "",
    title: "공용 VPC를 거쳐 가면 안 될까요?",
    text: () => Lab.says("민재", "배달팀 개발자", "그럼 표에 줄을 넣을게요. 주문 VPC로 가는 것은 피어링 1로 보내는 거예요. 공용 VPC는 주문 VPC랑 이어져 있으니까 넘겨주지 않을까요?") +
      `<p>표에 그 줄을 적어 두었어요. 공용 VPC의 표에도 주문 VPC로 가는 줄이 있어요.</p><p><b>될까요? 고르면 요청을 보내 봐요.</b></p>`,
    init: () => ({ g: null }),
    act: { bet: (s, k) => { s.g = k; return { fly: [["d", "rt-d", "p1"]] }; } },
    goals: s => [["거쳐 갈 수 있는지 확인하기", s.g !== null]],
    tell: s => !s.g ? null : [s.g === "no" ? "ok" : "", s.g === "no" ? "맞아요. 거쳐 갈 수 없어요" : "그럴듯하지만, 거쳐 갈 수 없어요", "피어링은 이어진 두 VPC끼리 주고받는 것만 날라요. 받는 곳이 공용 VPC가 아니면 피어링 1에서 버려져요. 그래서 A–B, B–C가 이어져 있어도 A–C는 통하지 않아요."],
    board: (s, v) => `<p class="ask-t">배달 → 공용 → 주문으로 넘어갈까요?</p><div class="opts row" style="margin-bottom:12px"><button type="button" data-act="bet" data-arg="yes" aria-pressed="${s.g === "yes"}">넘겨줄 것 같아요</button><button type="button" data-act="bet" data-arg="no" aria-pressed="${s.g === "no"}">안 될 것 같아요</button></div>` +
      isles({ rd: "피어링 1", stop: s.g && { at: "p1", say: "받는 곳이 공용 VPC가 아니에요" } }, v),
    hint: ["어느 쪽을 골라도 결과를 볼 수 있어요.", "피어링 1의 두 끝은 어디와 어디인가요?"],
    next: "둘을 바로 잇기"
  };

  const S3 = {
    id: "both", nav: "바로 잇기",
    ctx: "",
    title: "바로 이었는데 아직 줄이 없어요",
    text: () => `<p>그래서 배달 VPC와 주문 VPC를 직접 잇는 피어링 3을 만들고, 앞에서 적은 줄은 지웠어요. 피어링은 선만 놓아 줘요. ${t("rt", "라우팅 테이블")}의 줄은 우리가 따로 적어야 해요.</p>
      <p><b>어느 표에 줄이 필요할까요?</b> 켜고 끈 다음 요청을 보내 보세요.</p>`,
    init: () => ({ d: false, o: false, sent: null }),
    act: {
      flip: (s, k) => { s[k] = !s[k]; s.sent = null; },
      send: s => {
        s.sent = s.d && s.o ? "ok" : s.d ? "half" : "none";
        return { fly: s.sent === "none" ? [["d", "rt-d"]] : [["d", "rt-d", "p3", "o"], { path: s.sent === "ok" ? ["o", "rt-o", "p3", "d"] : ["o", "rt-o"], back: true }] };
      }
    },
    goals: s => [["요청이 주문 서버에 닿기", s.sent === "ok" || s.sent === "half"], ["응답이 배달 서버로 돌아오기", s.sent === "ok"]],
    tell: s => ({
      none: ["no", "배달 VPC를 나가지도 못했어요", "배달 VPC의 표에 주문 VPC로 가는 줄이 없어요."],
      half: ["no", "요청은 갔는데 응답이 못 돌아와요", "주문 VPC의 표에는 10.1.로 시작하는 주소를 보낼 곳이 없어요. 응답도 나가는 길이 필요해요."],
      ok: ["ok", "주문 서버가 답했어요", "피어링은 양쪽 표에 줄이 있어야 통해요. 서로 상대의 주소 범위를 피어링으로 보내게 적어요."]
    })[s.sent] || null,
    board: (s, v) => `<div class="sws"><button type="button" class="sw" role="switch" data-act="flip" data-arg="d" aria-checked="${s.d}"><i></i>배달 표에 ${O} → 피어링 3</button><button type="button" class="sw" role="switch" data-act="flip" data-arg="o" aria-checked="${s.o}"><i></i>주문 표에 ${D} → 피어링 3</button><button type="button" class="do main" data-act="send">주문 서버 부르기</button></div>` +
      isles({ direct: true, rd: s.d ? "피어링 3" : "", ro: s.o ? "피어링 3" : "", stop: s.sent === "none" ? { at: "rt-d", say: "10.0.으로 가는 줄이 없어요" } : s.sent === "half" ? { at: "rt-o", say: "10.1.로 답을 보낼 줄이 없어요" } : null }, v),
    hint: ["요청이 가는 길과 응답이 오는 길은 서로 다른 표를 봐요.", "두 표 모두에 상대 VPC로 가는 줄이 있어야 해요."],
    next: "팀이 늘어난 반년 뒤로"
  };

  const TEAMS = ["주문", "배달", "공용", "정산", "홍보", "고객 지원"];
  function web(n, mode) {
    const cx = 210, cy = 170, R = 125, p = [...Array(n)].map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + R * 1.25 * Math.cos(a), cy + R * Math.sin(a)]; });
    let lines = "";
    if (mode === "tgw") p.forEach(([x, y]) => { lines += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; });
    else p.forEach(([x, y], i) => p.slice(i + 1).forEach(([a, b]) => { lines += `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}"/>`; }));
    return `<svg viewBox="0 0 420 340" role="img" aria-label="VPC ${n}개를 잇는 선"><g stroke="#5b3fa0" stroke-width="2.5">${lines}</g>${mode === "tgw" ? `<rect x="${cx - 72}" y="${cy - 21}" width="144" height="42" rx="10" fill="#5b3fa0"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#fff" font-size="15" font-weight="700">Transit Gateway</text>` : ""}${p.map(([x, y], i) => `<rect x="${x - 48}" y="${y - 20}" width="96" height="40" rx="10" fill="#fff" stroke="#6b7f8c" stroke-width="2.5"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="#17222b">${TEAMS[i]}</text>`).join("")}</svg>`;
  }
  const S4 = {
    id: "many", nav: "여섯 팀",
    ctx: "반년 뒤",
    title: "VPC가 여섯 개가 됐어요",
    text: () => Lab.says("도윤", "운영", "정산, 홍보, 고객 지원도 VPC를 따로 만들어서 여섯 개가 됐어요. 쿠폰은 홍보, 환불은 고객 지원처럼 주문 하나에 여러 팀의 서버가 필요해져서, 이제 모두 서로의 서버를 불러야 해요. 거쳐 갈 수는 없다면서요? 또 생기면 그때마다 어떻게 해요?") +
      `<p>막대를 여섯까지 밀면서 연결이 몇 개로 느는지 보세요. 그다음 <b>여섯 VPC를 무엇으로 이을지 골라 보세요.</b></p>`,
    init: () => ({ n: 2, mode: "pcx", seen: false }),
    act: { n: (s, v) => { s.n = +v; s.seen = s.seen || s.n === 6; }, mode: (s, k) => { s.mode = k; } },
    goals: s => [["여섯 VPC가 모두 서로 통하기", s.n === 6], ["새 VPC가 생겨도 연결 하나만 더하기", s.n === 6 && s.mode === "tgw"]],
    tell: s => s.n === 6 && s.mode === "tgw" ? ["ok", "VPC마다 연결 하나면 돼요", `${t("tgw", "Transit Gateway")}는 가운데서 넘겨줘요. 피어링이 못 하던 ‘거쳐 가기’를 맡는 거예요. VPC마다 표에는 10.0.0.0/8 → Transit Gateway 한 줄을 적어요. 모든 팀이 10.으로 시작하는 주소를 쓰니, 새 팀이 와도 이 줄은 그대로예요. 대신 연결마다 시간 요금이, 지나간 양에 GB 요금이 붙어요.`]
      : s.n === 6 ? ["no", "피어링이 15개예요", "통하기는 해요. 그런데 표마다 다른 팀 다섯의 줄을 적어야 하고, 일곱째 팀이 오면 피어링을 여섯 개 더 만들어야 해요."]
      : s.mode === "tgw" && s.n <= 3 ? ["", `${s.n === 2 ? "둘뿐이면" : "셋이면"} 피어링이 더 간단해요`, "피어링은 만들어 두는 요금이 없어요. Transit Gateway는 연결마다 시간 요금이 붙으니, VPC가 몇 개 안 될 때는 굳이 두지 않아요."]
      : s.n > 2 ? ["", `VPC ${s.n}개에 연결 ${s.mode === "tgw" ? s.n : s.n * (s.n - 1) / 2}개`, "여섯까지 늘려 보세요."] : null,
    board: s => {
      const links = s.mode === "tgw" ? s.n : s.n * (s.n - 1) / 2;
      return `<div class="opts row" style="margin-bottom:10px"><button type="button" data-act="mode" data-arg="pcx" aria-pressed="${s.mode === "pcx"}">VPC 피어링<small>둘씩 직접 잇기</small></button><button type="button" data-act="mode" data-arg="tgw" aria-pressed="${s.mode === "tgw"}">Transit Gateway<small>가운데 한곳에 모으기</small></button></div>
        <div class="sl"><label for="n">서로 통해야 하는 VPC: ${s.n}개</label><input id="n" type="range" min="2" max="6" step="1" value="${s.n}" data-act="n"></div>
        <div class="web">${web(s.n, s.mode)}<div class="count"><div><b>${links}개</b><span>만들고 돌볼 연결</span></div><div><b>+${s.mode === "tgw" ? 1 : s.n}개</b><span>VPC가 하나 더 생기면</span></div></div></div>`;
    },
    hint: ["막대를 6까지 밀고 두 방법의 숫자를 견주어 보세요.", "가운데 한곳에 모으면 VPC마다 연결이 하나예요."],
    next: "배운 것을 내 말로 설명하기"
  };

  const S5 = {
    id: "say", nav: "내 말로",
    ctx: "새로 온 팀의 첫날",
    title: "일곱째 팀이 묻습니다",
    text: () => Lab.says("서윤", "구독팀 개발자", "저희 VPC를 공용 VPC에만 피어링으로 이으면 나머지 팀과도 다 통하는 거죠?"),
    say: {
      ask: "왜 안 되는지, 그럼 어떻게 하는지 말해 주세요.",
      checks: ["피어링은 이어진 두 VPC끼리만 통하고 거쳐 갈 수 없다", "이 회사는 Transit Gateway에 연결 하나를 더하면 된다", "표에도 그쪽으로 보내는 줄이 있어야 한다"],
      answer: "“피어링은 바로 이어진 둘만 통해요. 공용 VPC를 거쳐 다른 팀으로 갈 수는 없어요. 우리는 Transit Gateway를 쓰니까 거기에 연결 하나를 더하고, 표에 다른 팀의 주소를 그쪽으로 보내는 줄을 적으면 돼요.”"
    },
    board: () => `<div class="web">${web(6, "tgw")}<div class="count"><div><b>6개</b><span>지금 있는 연결</span></div><div><b>+1개</b><span>구독팀이 이어지면</span></div></div></div>`
  };

  Lab.start({
    key: "saa-01-relay.v1",
    title: "두 팀 다 공용 VPC랑은 되는데요",
    label: "VPC와 VPC 사이",
    bye: "VPC 실습을 모두 마쳤어요. 여기서 안 다룬 시험 범위는 ‘VPC 한눈에’에 있어요.",
    after: [["saa-01-overview", "VPC 한눈에 보기"]],
    notes: [
      { on: "stuck", t: "이어져 보여도 표가 먼저", b: "피어링이 있어도 라우팅 테이블에 그쪽으로 보내는 줄이 없으면 나가지 못해요." },
      { on: "relay", t: "피어링은 거쳐 갈 수 없다", b: "A–B, B–C가 이어져도 A–C는 안 돼요. 상대 VPC의 인터넷 게이트웨이, NAT 게이트웨이, 게이트웨이 엔드포인트도 빌려 쓸 수 없어요." },
      { on: "both", t: "양쪽 표에 한 줄씩", b: "요청과 응답이 서로 다른 표를 봐요. 보안 그룹도 상대의 요청을 허용해야 하고, 두 VPC의 주소 범위는 겹치면 안 돼요." },
      { on: "many", t: "피어링과 Transit Gateway", b: "몇 개 안 되고 간단하면 피어링, 많고 서로 다 통해야 하면 Transit Gateway. 회사 전산실에서 오는 VPN과 Direct Connect도 Transit Gateway에 모을 수 있어요." }
    ],
    scenes: [S1, S2, S3, S4, S5]
  });
})();
