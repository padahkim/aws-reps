/* 섹션 4 · 실습 1 — 새로 고치면 로그인하래요.
   이야기: 사진책 서비스의 서버를 어젯밤 한 대에서 두 대로 늘렸더니, 로그인 기록과 사진이 첫 서버 안에만 있어서 손님이 오락가락한다.
   고정 세션으로 막지만(stick), 밤에 서버가 줄면 서버 안의 것이 함께 사라진다(night). 로그인 기록(login)과 사진(photo)을 밖에 두고, 고정을 푼다(even).
   동작의 근거: ELB edit-target-group-attributes(Sticky sessions) · EC2 configure-root-volume-delete-on-termination ·
   Auto Scaling health-checks-overview(종료된 인스턴스의 EBS 볼륨) · Well-Architected REL05-BP06 · EFS how-it-works */
(() => {
  "use strict";
  const { says, word } = Lab;

  /* ── 그림 조각 ── */
  const shot = (sky, land, sun) => `<svg viewBox="0 0 30 38" aria-hidden="true"><rect width="30" height="38" fill="${sky}"/><circle cx="${sun}" cy="11" r="4.5" fill="#fff3c4"/><path d="M0 27q8-9 16-2t14-4v17H0Z" fill="${land}"/></svg>`;
  const SHOTS = shot("#8ec5e8", "#3f8f63", 21) + shot("#f2b58a", "#7a4e6b", 10) + shot("#b9d7c8", "#3c6a8c", 17);
  const LBI = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16h9M12 16 27 6M12 16h16M12 16l15 10M23 5l4.500 1L26 10.500M25 12.500 28.500 16 25 19.500M26 21.500l1.500 4.500-4.500 1"/></svg>';
  const logChip = '<span class="chip log">하린 님 로그인</span>', picChip = '<span class="chip pic">하린 님 사진 3장</span>';
  const none = t => `<span class="chip none">${t}</span>`;

  const MAP = '<div class="mapz" role="img" aria-label="서울 리전 안의 내 네트워크 VPC에 로드 밸런서와 서버 두 대가 있다. 손님 휴대폰은 밖에 있다."><b>서울 리전 · 내 네트워크(VPC) 안</b><span>로드 밸런서<small>손님이 처음 닿는 곳</small></span><span>서버 1, 서버 2<small>AWS에서 빌린 컴퓨터(EC2)</small></span></div>';

  /** v = { at, in, pics, sticky, n, list: [{ n, log, pic, gone, note, load }], ext, tap, relog, peek } */
  function net(v) {
    const live = v.list, k = live.findIndex(x => x.n === v.at && !x.gone), mid = i => (i + .5) / live.length * 100;
    const scr = v.at === null ? '<div class="scr"><b>아직 안 열었어요</b></div>'
      : v.in ? `<div class="scr"><b>하린 님의 책장</b>${v.pics ? `<div class="shots">${SHOTS}</div><small>사진 3장</small>` : "<small>사진이 없어요</small>"}</div>`
      : `<div class="scr out"><b>로그인해 주세요</b>${v.relog ? '<button type="button" class="mini" data-act="relog">다시 로그인</button>' : ""}</div>`;
    return `<div class="net"><figure class="phone" aria-label="하린 님 휴대폰"><figcaption>하린 님 휴대폰</figcaption>${scr}${v.tap ? `<button type="button" class="do main" data-act="reload">새로 고침</button>` : ""}</figure>
      <div class="wire" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 50H100"/>${v.at ? `<path data-k="a${v.n}" class="hot" d="M0 50H100"/>` : ""}</svg></div>
      <div class="lb">${LBI}<span>로드<br>밸런서</span>${v.sticky ? "<em>고정 켬</em>" : ""}</div>
      <div class="wire" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${live.map((x, i) => x.gone ? "" : `<path d="M0 50 100 ${mid(i)}"/>`).join("")}${k >= 0 ? `<path data-k="b${v.n}" class="hot" d="M0 50 100 ${mid(k)}"/>` : ""}</svg></div>
      <div class="srvs">${live.map((x, i) => x.gone ? `<div class="srv gone" data-k="s${x.n}"><h3>서버 ${x.n} <small>${x.note || "없어졌어요"}</small></h3></div>`
        : `<div class="srv ${i === k ? "hit" : ""}" data-k="s${x.n}"><h3>서버 ${x.n} ${x.note ? `<small>${x.note}</small>` : i === k ? "<small>방금 답함</small>" : ""}</h3>
          ${x.load !== undefined ? `<div class="load ${x.load > 90 ? "hot" : ""}"><i style="width:${x.load}%"></i></div><span class="loadn ${x.load > 90 ? "hot" : ""}">일하는 정도 ${x.load}%</span>`
          : x.veil ? '<div class="slot wide"><span>안에 무엇이 있는지는 아직 몰라요</span></div>'
          : x.shut ? `<button type="button" class="do" data-act="peek" data-arg="${x.n}">안을 열어 보기</button>`
          : `<div class="slot"><span>메모리</span>${x.log ? logChip : none(x.old ? "못 쓰는 옛 기록" : "로그인 기록 없음")}</div><div class="slot"><span>디스크</span><div>${x.logd ? logChip : ""}${x.pic ? picChip : x.logd ? "" : none("사진 없음")}</div></div>`}</div>`).join("")}</div></div>`;
  }
  const ext = list => `<div class="out"><b>서버 밖 · 서버가 없어져도 남는 곳</b><div>${list.map(([t, d, c]) => `<div class="ext"><b>${t}</b><small>${d}</small>${c || ""}</div>`).join("")}</div></div>`;
  const REDIS = has => ["ElastiCache", "서버들이 함께 보는 메모리 저장소", has ? logChip : ""];
  const EFS = has => ["EFS", "서버들이 함께 쓰는 폴더", has ? picChip : ""];

  /* ── 하룻밤 ── t: 0 = 밤 10시, 100 = 아침 9시. 새벽 1시에 서버 하나가 줄고, 아침 8시에 새 서버가 생긴다. */
  const hour = t => { const h = Math.round(22 + t * .11) % 24; return h >= 12 ? `밤 ${h - 12}시` : h < 6 ? (h ? `새벽 ${h}시` : "밤 12시") : `아침 ${h}시`; };
  const clock = t => `<div class="clock"><span>${hour(t)}</span><i><u style="left:${t}%"></u></i></div>`;
  /** old: 줄어들 서버, stay: 남는 서버, fresh: 아침에 생기는 서버. log·pic 은 어디에 두었는지. */
  function night(s, { old, stay, fresh }) {
    const cut = s.t >= 27, born = s.t >= 91, am = s.t >= 100, mem = s.log !== "ext", inDisk = s.pic === "disk";
    return {
      list: [cut ? { n: old, gone: true, note: "줄이며 없앰" } : { n: old, log: mem && s.log !== "disk", logd: s.log === "disk", pic: inDisk }, { n: stay }, ...(born ? [{ n: fresh, note: "새로 생김" }] : [])],
      at: am ? stay : cut ? null : old, in: am ? !mem : true, pics: am ? s.pic === "efs" : true, n: am ? "am" : "pm"
    };
  }
  const spots = (key, s, list) => `<div class="pick"><p>${list.q}</p><div class="spots">${list.of.map(([id, t, d, out]) => `<div class="spot ${s[key] === id ? "has" : ""}" data-drop="${id}"><em class="${out ? "far" : ""}">${out ? "서버 밖" : "서버 안"}</em><b>${t}</b><small>${d}</small>${s[key] === id ? `<button type="button" class="chip ${list.cls}" data-drag="it">${list.name}</button>` : ""}</div>`).join("")}</div>
    <button type="button" class="do main" data-act="sleep">${s.t >= 100 ? "이 자리로 다시 하룻밤 지내 보기" : "하룻밤 지내 보기"}</button></div>`;
  const opts = (list, s) => `<div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`;
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };
  const time = (s, v) => { s.t = v; };
  const sleep = s => { s.t = 0; return { play: ["time", 0, 100, 3600] }; };
  const sw = (on, t) => `<button type="button" class="sw" role="switch" aria-checked="${on}" data-act="stick"><i></i>${t}</button>`;

  const LEFT = { all: "로그인도, 사진도 그대로다", pic: "로그인은 풀리지만, 디스크에 저장한 사진은 남는다", none: "둘 다 없다" };
  const OFF = { out: "새로 고칠 때마다 또 로그인하라고 나온다", stay: "어느 서버로 가도 로그인이 그대로다" };

  Lab.start({
    key: "saa-04-state.v1",
    title: "새로 고치면 로그인하래요",
    label: "손님의 요청이 서버까지 가는 길",
    bye: "<b>여기까지 했어요.</b> 이제 서버가 없어지거나 새로 생겨도 손님은 몰라요. 그런데 며칠 뒤 새벽, 서버 한 대가 멈췄는데 아무도 바꿔 주지 않았어요.",
    after: [["saa-04-health", "다음 실습: 멈춘 서버가 왜 그대로죠?"]],
    notes: [
      { on: "swing", t: "EC2와 VPC", b: "EC2는 Elastic Compute Cloud의 줄임말로, AWS에서 빌려 쓰는 서버예요. VPC는 Virtual Private Cloud의 줄임말로, AWS 안에 만드는 나만의 네트워크예요." },
      { on: "swing", t: "로드 밸런서", b: "손님의 요청을 먼저 받아 뒤에 있는 서버들에 나눠 보내는 AWS 서비스예요. 정식 이름은 Elastic Load Balancing이고 줄여서 ELB라고 해요. 이 실습의 것은 웹 요청을 다루는 Application Load Balancer(ALB)예요." },
      { on: "stick", t: "대상 그룹", b: "로드 밸런서가 요청을 나눠 줄 서버들의 묶음이에요. 고정 세션은 대상 그룹의 설정이에요." },
      { on: "stick", t: "고정 세션(Sticky session)", b: "로드 밸런서가 손님의 브라우저에 쿠키를 심어 두고, 정해 둔 시간 동안 같은 손님을 같은 서버로 보내는 설정이에요. 그 서버가 없어지면 다른 서버로 보내요." },
      { on: "night", t: "Auto Scaling 그룹", b: "서버를 몇 대 켜 둘지 맡아서, 정한 조건에 따라 새로 만들거나 없애는 AWS 기능이에요. 줄일 때는 서버를 잠깐 끄는 것이 아니라 없애요(종료). 설정을 따로 바꾸지 않으면 기본 디스크도 함께 지워져요." },
      { on: "login", t: "로그인 기록을 밖에 두기", b: "ElastiCache나 DynamoDB처럼 모든 서버가 함께 보는 곳에 둬요. 어느 서버가 요청을 받아도 같은 기록을 읽어요. 로그인 정보를 토큰(JWT)으로 만들어 손님의 휴대폰에 맡기는 것도 서버 밖에 두는 방법이에요. 대신 이미 내준 토큰은 기간이 끝나기 전에 바로 막기 어려워요." },
      { on: "photo", t: "함께 쓰는 폴더(EFS)", b: "여러 서버가 동시에 붙여 쓰는 폴더예요. EBS 디스크는 보통 서버 한 대에 붙여 써요. 프로그램을 고칠 수 있으면 사진을 S3에 두는 방법도 많이 써요." },
      { on: "swing", t: "이 모형의 단순화", b: "새로 고칠 때마다 서버가 정확히 번갈아 바뀌게 했어요. 실제로는 다른 손님의 요청도 섞여서 순서가 들쭉날쭉해요. 고정 세션도 늘 서버 1에 고정되게 했는데, 실제로는 켠 뒤 처음 간 서버에 고정돼요. 일하는 정도(%)와 시각은 가상 값이에요." }
    ],
    act: { time, sleep, guess, drop: (s, [, where]) => { const k = s.key; if (s[k] === where) return false; s[k] = where; s.t = 0; } },
    scenes: [
      {
        id: "swing", nav: "오락가락", title: "새로 고치면 로그인하래요",
        ctx: "사진을 올리면 책으로 만들어 주는 ‘네모북’에서, 혼자 서버를 맡고 있어요",
        text: says("지우", "고객 상담", "손님들 문의가 쏟아져요. 로그인했는데 새로 고치면 또 로그인하래요. 새로 고침을 한 번 더 누르면 멀쩡하고요. 어제까지는 이런 일이 없었어요.") +
          "<p>12월이 되자 서버 한 대로는 손님을 다 못 받았어요. 그래서 어젯밤 똑같은 서버를 하나 더 만들고, 그 앞에 <b>로드 밸런서</b>를 뒀어요.</p>" +
          word("로드 밸런서", "요청을 먼저 받아서 뒤에 있는 서버들에 나눠 보내는 창구예요.") +
          "<p>문의를 남긴 손님 가운데 한 분이 <b>하린</b> 님이에요. 하린 님이 되어 <b>새로 고침</b>을 누르고, 요청이 어느 서버로 가는지 보세요.</p>",
        init: () => ({ at: null, n: 0, ticket: 1, had: { 1: true }, saw: {}, open: {}, re: false }),
        act: {
          reload: s => { s.at = s.at === 1 ? 2 : 1; s.n++; s.saw[s.at] = true; s.re = false; },
          relog: s => { s.ticket = s.at; s.had[s.at] = true; s.re = true; },
          peek: (s, n) => { s.open[n] = true; }
        },
        goals: s => [["새로 고쳐서 로그인 화면이 나오는 때를 본다", !!(s.saw[1] && s.saw[2])], ["두 서버를 열어 무엇이 다른지 찾는다", !!(s.open[1] && s.open[2])]].slice(0, s.saw[1] && s.saw[2] ? 2 : 1),
        tell: s => s.open[1] && s.open[2] ? ["ok", s.ticket === 1 ? "하린 님의 것은 서버 1에만 있었어요" : "로그인 기록은 서버 2에, 사진은 서버 1에 있어요", "우리 프로그램은 누가 로그인했는지 적은 기록(로그인 기록)을 <b>서버의 메모리</b>에, 사진을 <b>서버의 디스크</b>에 둬요. " + (s.ticket === 1 ? "서버가 한 대일 때는 아무 문제가 없었어요. 서버 2는 하린 님을 처음 봐요." : "다시 로그인하면 휴대폰은 새 로그인만 기억해서, 서버 1의 옛 기록은 못 쓰게 돼요. 서버가 한 대일 때는 아무 문제가 없었어요.")]
          : s.re && s.at === 2 ? ["no", "로그인은 됐는데 사진이 없어요", "이번에는 로그인 기록이 서버 2에 생겼어요. 한 번 더 새로 고쳐서 서버 1로 가면 어떻게 될까요?"]
          : s.at && s.at !== s.ticket ? ["no", `서버 ${s.at}${s.at === 1 ? "이" : "가"} 로그인하라고 해요`, s.ticket === 2 ? "다시 로그인해도 소용이 없네요. 이번에는 서버 1이 모른다고 해요. 두 서버 안을 열어 볼까요?" : "다시 로그인하면 될까요? 눌러 봐도 돼요. 까닭을 찾으려면 두 서버 안을 열어 보세요."]
          : s.at ? ["", `서버 ${s.at}에서는 로그인되어 있어요`, "한 번 더 새로 고쳐 보세요."] : null,
        board: s => MAP + net({ at: s.at, n: s.n, in: s.at === s.ticket, pics: s.at === 1, tap: true, relog: true, list: [1, 2].map(n => ({ n, veil: !(s.saw[1] && s.saw[2]), shut: !s.open[n], log: s.ticket === n, old: !!s.had[n], pic: n === 1 })) }),
        hint: s => s.saw[1] && s.saw[2] ? ["두 서버는 똑같이 만들었지만, 그 뒤에 쌓인 것은 다를 수 있어요.", "서버 1과 서버 2의 ‘안을 열어 보기’를 모두 누르세요."] : ["휴대폰 아래의 파란 버튼을 눌러 보세요.", "‘새로 고침’을 두 번 누르세요."],
        next: "우선 손님 불편부터 멈추기"
      },
      {
        id: "stick", nav: "같은 서버로", title: "하린 님을 계속 같은 서버로 보내면요?",
        ctx: "로그인 기록도 사진도, 그것을 받은 서버 한 대에만 남아요",
        text: "<p>손님이 두 서버를 오가지만 않으면 돼요. 마침 로드 밸런서에 그런 설정이 있어요.</p>" +
          word("고정 세션(Sticky session)", "로드 밸런서가 손님의 브라우저에 쿠키로 표시해 두고, 같은 손님을 계속 같은 서버로 보내요.") +
          "<p>하린 님의 로그인 기록과 사진이 모두 서버 1에 있을 때부터 볼게요. 고정 세션을 켜고, 새로 고침을 여러 번 눌러 보세요.</p>",
        init: () => ({ at: 1, n: 0, on: false, row: 0 }),
        act: {
          stick: s => { s.on = !s.on; s.row = 0; if (s.on) s.at = 1; },
          reload: s => { s.at = s.on ? 1 : s.at === 1 ? 2 : 1; s.n++; s.row = s.on ? s.row + 1 : 0; }
        },
        goals: s => [["세 번 이어서 새로 고쳐도 로그인이 그대로다", s.on && s.row >= 3]],
        tell: s => s.on && s.row >= 3 ? ["ok", "이제 로그인이 풀리지 않아요", "고정 세션은 켠 뒤 처음 간 서버로 계속 보내요. 이번에는 그게 하린 님의 로그인 기록과 사진이 있는 서버 1이었어요. 지우 님에게 고쳤다고 알렸어요."]
          : s.on ? ["", s.row ? `${s.row}번째도 서버 1이에요` : "고정 세션을 켰어요", "새로 고침을 눌러 확인해 보세요."]
          : s.n ? [s.at === 1 ? "" : "no", s.at === 1 ? "서버 1로 갔어요" : "또 서버 2로 갔어요", "고정 세션이 꺼져 있으면 두 서버를 번갈아 가요."] : null,
        board: s => net({ at: s.at, n: s.n, in: s.at === 1, pics: true, tap: true, sticky: s.on, list: [{ n: 1, log: true, pic: true }, { n: 2 }] }) + `<div class="pick"><p>로드 밸런서 설정</p>${sw(s.on, "고정 세션 (같은 손님은 같은 서버로)")}</div>`,
        hint: ["고정 세션은 켠 다음부터 효과가 있어요.", "‘고정 세션’ 스위치를 켜고 ‘새로 고침’을 세 번 누르세요."],
        next: "문의가 멈췄어요. 며칠 뒤로"
      },
      {
        id: "night", nav: "서버가 줄어든 밤", title: "밤에는 한 대면 충분해요",
        ctx: "같은 손님을 같은 서버로 보내는 고정 세션을 켠 뒤로 문의가 멈췄어요",
        text: says("현수", "대표", "밤에는 손님이 거의 없는데 두 대 값을 내고 있네요. 한가할 때는 줄고 바쁠 때는 늘게 할 수 없나요?") +
          word("Auto Scaling 그룹", "서버를 몇 대 둘지 맡아서, 바쁠 때는 늘리고 한가할 때는 줄여 주는 기능이에요.") +
          "<p>그래서 서버를 Auto Scaling 그룹에 맡겼어요. 어느 서버를 뺄지는 그룹이 골라요. 오늘 새벽에는 하린 님이 쓰던 <b>서버 1</b>이 빠져요. 나는 밤에 잠깐 꺼 뒀다가 아침에 다시 켜는 줄 알았어요.</p><p>하린 님이 아침에 다시 열면 무엇이 남아 있을까요?</p>",
        init: () => ({ t: 0, guess: null, log: "mem", pic: "disk", re: false }),
        act: { relog: s => { s.re = true; }, sleep: s => s.guess ? sleep(s) : false },
        goals: s => [["예상을 고르고 아침까지 지내 본다", s.t >= 100]],
        tell: s => s.t < 100 ? null : [s.guess === "none" ? "ok" : "no", s.guess === "none" ? "예상대로 둘 다 없어졌어요" : s.guess === "pic" ? "예상과 달랐어요 — 사진도 없어졌어요" : "예상과 달랐어요 — 둘 다 없어졌어요",
          "줄일 때는 잠깐 끄는 것이 아니라 서버를 없애요. 메모리는 물론이고 <b>서버의 기본 디스크도 함께</b> 지워져요. 고정 세션도 보낼 서버가 없으니 서버 2로 보냈어요. 아침에 다시 늘어난 것은 서버 1이 아니라, 그룹이 새로 만든 빈 서버 3이에요."],
        board: s => { const v = night(s, { old: 1, stay: 2, fresh: 3 }); return clock(s.t) + net({ ...v, in: v.in || s.re, sticky: true, relog: s.t >= 100 }) + (s.t ? "" : `<div class="pick"><p>아침에 하린 님의 로그인과 사진은?</p>${opts(LEFT, s)}<button type="button" class="do main" data-act="sleep" ${s.guess ? "" : "disabled"}>${s.guess ? "아침까지 지내 보기" : "먼저 예상을 골라 주세요"}</button></div>`); },
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 밤을 보낼 수 있어요.", "예상을 하나 고르고 ‘아침까지 지내 보기’를 누르세요."],
        next: "손님들께 사과하고 다시 고치기"
      },
      {
        id: "login", drag: true, nav: "로그인 기록", title: "로그인 기록은 어디에 둘까요?",
        ctx: "밤사이 없어진 서버 1에 사진을 둔 손님들께 사과했어요. 하린 님은 휴대폰에 있던 원본을 다시 올려 주셨어요",
        text: "<p>고칠 때까지는 서버를 줄이지 않게 해 뒀어요. 그래도 고장 난 서버가 새 서버로 바뀌면 또 잃어요. 그래서 <b>로그인 기록</b>과 사진의 자리를 하나씩 새로 정할게요.</p>" +
          "<p>진짜 서버를 고치기 전에, 똑같이 만든 <b>연습용 서버와 사진</b>으로 먼저 해 봐요. 연습용은 밤마다 한 대로 줄어요. 로그인 기록을 다른 곳으로 옮기고 하룻밤을 지내 보세요.</p>" +
          word("ElastiCache", "서버들이 함께 쓰는 메모리 저장소예요. 우리 서버와 따로 있어서, 서버가 없어져도 그대로예요."),
        init: () => ({ key: "log", log: "mem", pic: "disk", t: 0 }),
        goals: s => [["하룻밤이 지나도 하린 님의 로그인이 그대로다", s.t >= 100 && s.log === "ext"]],
        tell: s => s.t < 100 ? null : s.log === "ext" ? ["ok", "서버 2가 받았는데도 로그인이 그대로예요", "어느 서버가 받든 <b>같은 기록</b>을 읽으니까요. DynamoDB 같은 데이터베이스에 둬도 돼요. 로그인 정보를 토큰(JWT, JSON Web Token)으로 만들어 손님 휴대폰에 맡기는 것도 서버 밖에 두는 방법인데, 휴대폰을 잃어버렸을 때 바로 로그아웃시키기는 더 어려워요. 그런데 연습용 사진은 아직 서버 디스크에 있어서 사라졌네요."]
          : s.log === "mem" ? ["no", "또 로그인이 풀렸어요", "메모리에 있던 기록은 서버 1과 함께 없어졌어요. 고정 세션은 손님을 보낼 곳만 정할 뿐, 기록을 지켜 주지는 않아요."]
          : ["no", "디스크에 적어도 로그인이 풀렸어요", "메모리보다 안전해 보이지만 그 디스크도 서버 1의 것이에요. 서버 1과 함께 지워졌어요."],
        board: s => clock(s.t) + net({ ...night(s, { old: 1, stay: 2, fresh: 3 }), sticky: true }) +
          spots("log", s, { q: "로그인 기록을 둘 곳", name: "로그인 기록", cls: "log", of: [["mem", "서버의 메모리", "지금까지 두던 곳"], ["disk", "서버의 디스크", "파일로 적어 둬요"], ["ext", "ElastiCache", "서버들이 함께 봐요", true]] }),
        hint: ["서버 1이 없어져도 서버 2가 읽을 수 있어야 해요.", "‘로그인 기록’을 ElastiCache 칸에 놓고 하룻밤을 지내 보세요."],
        next: "이번에는 사진 차례"
      },
      {
        id: "photo", drag: true, nav: "올린 사진", title: "사진은 어디에 둘까요?",
        ctx: "로그인 기록은 서버들이 함께 보는 메모리인 ElastiCache에 두기로 했어요. 연습용 사진은 서버와 함께 사라졌어요",
        text: "<p>로그인 기록은 둘 곳을 정하는 설정이 있어서 한 줄만 바꿨어요. 사진은 달라요. 책 미리보기를 만드는 프로그램은 밖에서 사 온 것이라 우리가 고칠 수 없고, <code>/photos</code>라는 <b>폴더</b>에 있는 파일만 읽어요.</p><p>그래서 폴더는 그대로 쓰고, 그 폴더가 <b>실제로 있는 곳</b>만 바꿀게요.</p>" +
          word("EBS 디스크(Elastic Block Store)", "서버 한 대에 붙여 쓰는 디스크예요. 서버가 없어져도 남게 따로 만들 수 있어요.") + word("EFS(Elastic File System)", "여러 서버에 한꺼번에 붙여 쓰는 폴더예요."),
        init: () => ({ key: "pic", log: "ext", pic: "disk", t: 0 }),
        goals: s => [["하룻밤이 지나도 사진 3장이 보인다", s.t >= 100 && s.pic === "efs"]],
        tell: s => s.t < 100 ? null : s.pic === "efs" ? ["ok", "서버 2에서도 사진 3장이 보여요", "어느 서버에서 <code>/photos</code>를 열어도 같은 폴더예요. 아침에 새로 생긴 서버 3도 마찬가지예요. 프로그램을 고칠 수 있다면 파일 보관 서비스인 S3에 두는 방법도 많이 써요."]
          : s.pic === "ebs" ? ["no", "디스크는 남았는데 사진이 안 보여요", "서버 1에 붙였던 디스크예요. 서버 1이 없어지자 디스크만 덩그러니 남았고, 서버 2의 <code>/photos</code>는 비어 있어요. 누군가 디스크를 옮겨 붙일 때까지 사진을 볼 수 없어요."]
          : ["no", "사진이 또 사라졌어요", "서버 1의 기본 디스크가 서버 1과 함께 지워졌어요. 남겨 두게 설정해도 서버 2에서는 안 보여요."],
        board: s => clock(s.t) + net({ ...night(s, { old: 1, stay: 2, fresh: 3 }), sticky: true }) +
          spots("pic", s, { q: "/photos 폴더가 실제로 있을 곳", name: "사진 3장", cls: "pic", of: [["disk", "서버의 기본 디스크", "지금까지 두던 곳"], ["ebs", "따로 만든 EBS 디스크", s.pic === "ebs" && s.t >= 27 ? "붙어 있던 서버 1이 없어졌어요" : "서버 1에 붙여요", true], ["efs", "EFS", "모든 서버에 붙여요", true]] }),
        hint: ["사진이 남아 있는 것만으로는 모자라요. 서버 2에서도 보여야 해요.", "‘사진 3장’을 EFS 칸에 놓고 하룻밤을 지내 보세요."],
        next: "주문이 가장 몰리는 날로"
      },
      {
        id: "even", nav: "고정을 풀기", title: "새 서버만 놀고 있어요",
        ctx: "연습한 대로 진짜 서버도 고쳤어요. 로그인 기록은 함께 보는 메모리(ElastiCache)에, 사진은 함께 쓰는 폴더(EFS)에 있어요",
        text: s => "<p>성탄절 선물 주문 마감 날이에요. 손님이 몰리자 Auto Scaling이 서버 4를 새로 만들었어요. 그런데 서버 2와 3은 숨이 차고 <b>서버 4는 놀아요</b>.</p><p>고정 세션이 아직 켜져 있어서, 먼저 온 손님들이 계속 서버 2와 3으로만 가기 때문이에요.</p>" +
          (s.on ? "<p>고정 세션을 끄면 하린 님은 어떻게 될까요? 켜기 전인 첫날에는 로그인이 자꾸 풀렸어요.</p>" + opts(OFF, s) : ""),
        init: () => ({ on: true, guess: null, at: 2, n: 0, row: 0 }),
        act: { stick: s => { if (!s.guess) return false; s.on = !s.on; s.row = 0; }, reload: s => { s.at = s.on ? 2 : s.at % 3 + 2; s.n++; s.row = s.on ? 0 : s.row + 1; } },
        goals: s => [["서버 세 대가 일을 고르게 나눈다", !s.on], ["여러 번 새로 고쳐도 하린 님의 로그인이 그대로다", !s.on && s.row >= 2]].slice(0, s.on ? 1 : 2),
        tell: s => s.on ? null : s.row >= 2 ? ["ok", s.guess === "stay" ? "예상대로 어느 서버로 가도 그대로예요" : "예상과 달랐어요 — 이제는 그대로예요", "첫날과 달라진 것은 하나예요. 기록과 사진이 서버 밖에 있어서 <b>누가 받아도 똑같아요</b>. 그래서 고정할 까닭도 없어졌어요."]
          : ["", "세 대가 고르게 일해요", "하린 님 휴대폰에서 새로 고침을 눌러 로그인이 그대로인지 확인해 보세요."],
        board: s => net({ at: s.at, n: s.n, in: true, pics: true, tap: !s.on, sticky: s.on, list: [2, 3, 4].map((n, i) => ({ n, load: s.on ? [96, 94, 11][i] : [67, 66, 68][i] })) }) + ext([REDIS(true), EFS(true)]) + `<div class="pick"><p>로드 밸런서 설정</p><button type="button" class="sw" role="switch" aria-checked="${s.on}" data-act="stick" ${s.guess ? "" : "disabled"}><i></i>고정 세션 (같은 손님은 같은 서버로)</button>${s.guess ? "" : '<small>물음에 예상을 고르면 바꿀 수 있어요.</small>'}</div>`,
        hint: ["맞히지 않아도 괜찮아요. 예상을 고르면 스위치를 바꿀 수 있어요.", "예상을 고르고 고정 세션을 끈 뒤, 새로 고침을 두 번 누르세요."],
        next: "새 동료의 질문에 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "새 동료가 물어봐요",
        ctx: "주문 마감 날을 무사히 넘겼어요. 서버를 함께 맡을 개발자도 새로 왔어요",
        text: says("은채", "새로 온 개발자", "고정 세션을 켜 두면 서버가 줄거나 바뀌어도 로그인은 안 풀리는 거죠?") + "<p>은채 님은 예전 설정을 보다가 물었어요. 그림도 <b>고치기 전 설정</b>에서 시작해요. 마음대로 바꿔 하룻밤을 지내 봐도 돼요.</p>",
        say: {
          ask: "은채 님에게 뭐라고 답할까요?",
          checks: ["고정 세션은 손님을 <b>어느 서버로 보낼지</b>만 정한다", "서버가 없어지면 <b>그 안에 둔 것도</b> 함께 없어진다", "그래서 기록과 사진을 <b>서버 밖</b>에 두었다"],
          answer: "아니에요. 고정 세션은 같은 손님을 같은 서버로 보내 줄 뿐이에요. 그 서버가 없어지면 안에 있던 로그인 기록도 사라져서 다시 로그인해야 해요. 그래서 로그인 기록과 사진은 모든 서버가 함께 보는 곳에 뒀어요. 이제 어느 서버가 없어져도 괜찮고, 고정할 필요도 없어요."
        },
        init: () => ({ t: 0, log: "mem", pic: "disk", on: true }),
        act: { stick: s => { s.on = !s.on; s.t = 0; }, put: (s, a) => { const [k, v] = a.split(":"); if (s[k] === v) return false; s[k] = v; s.t = 0; } },
        board: s => clock(s.t) + net({ ...night(s, { old: 1, stay: 2, fresh: 3 }), sticky: s.on }) + ext([REDIS(s.log === "ext"), EFS(s.pic === "efs")]) +
          `<div class="pick free">${sw(s.on, "고정 세션")}<div class="opts two"><button type="button" data-act="put" data-arg="log:mem" aria-pressed="${s.log === "mem"}">로그인 기록: 서버 메모리</button><button type="button" data-act="put" data-arg="log:ext" aria-pressed="${s.log === "ext"}">로그인 기록: ElastiCache</button><button type="button" data-act="put" data-arg="pic:disk" aria-pressed="${s.pic === "disk"}">사진: 서버 디스크</button><button type="button" data-act="put" data-arg="pic:efs" aria-pressed="${s.pic === "efs"}">사진: EFS</button></div><button type="button" class="do main" data-act="sleep">하룻밤 지내 보기</button></div>`
      }
    ]
  });
})();
