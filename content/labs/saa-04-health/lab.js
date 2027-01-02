/* 섹션 4 · 실습 2 — 멈춘 서버가 왜 그대로죠?
   이야기: 서버가 통째로 꺼졌을 때는 저절로 바뀌었는데(off), 프로그램만 멈춘 서버는 아침까지 남았다(hang).
   그룹이 로드 밸런서의 확인 결과도 보게 켜면(who) 바뀌기는 하지만, 준비 중인 새 서버까지 없앤다 → 유예 기간(grace), 준비가 길어지면 다시 맞춘다(slow).
   동작의 근거: Auto Scaling health-checks-overview(기본은 EC2 상태 확인, ELB 확인 결과은 켜야 본다, running 이 아니면 곧바로 교체) ·
   health-check-grace-period(콘솔 기본 300초, 너무 길면 효과가 준다) · ELB target-group-health-checks(비정상이면 요청을 보내지 않는다) */
(() => {
  "use strict";
  const { says, word } = Lab;
  const READY = 6, AXIS = 30;

  const MAP = '<div class="mapz"><b>서울 리전 · 내 네트워크(VPC) 안</b> 로드 밸런서가 손님의 요청을 받아 서버 네 대에 나눠 보내요. 그리고 서버마다 짧은 요청을 보내 답이 오는지 계속 확인해요.</div>';
  const now = (t, max) => `<div class="now"><span>${Math.round(t)}분 뒤</span><i><u style="width:${t / max * 100}%"></u></i></div>`;
  const HEAD = '<div class="ro hd"><span><b>서버</b>지금 상태</span><span><b>로드 밸런서</b>손님을 보낼까?</span><span><b>Auto Scaling 그룹</b>서버를 바꿀까?</span></div>';
  const line = (k, sv, a, b) => `<div class="ro" data-k="${k}"><div class="sv ${sv[0]}"><b>${sv[1]}</b>${sv[2]}</div><div class="jd ${a[0]}">${a[1]}<small>${a[2]}</small></div><div class="jd ${b[0]}">${b[1]}<small>${b[2]}</small></div></div>`;

  /** s = { t, hit, kind: "off" | "hang", elb } · 바뀌기 시작하는 때는 1분(통째로 꺼짐) 또는 2분(로드 밸런서의 확인 결과을 보고). */
  const seen = s => s.t < 1 ? ["wait", "아직 보내요", "확인하는 중이에요"] : ["stop", "안 보내요", "답이 없어요"]; // 연달아 답이 없어야 비정상으로 본다
  function rows(s, button) {
    const swap = s.kind === "off" ? 1 : s.elb ? 2 : Infinity;
    return HEAD + [1, 2, 3, 4].map(n => {
      if (s.hit !== n) return line("s" + n, ["", `서버 ${n}`, button && !s.hit ? button(n) : "<small>일하는 중</small>"], ["", "보내요", "답을 잘 해요"], ["", "그대로 둬요", "켜져 있어요"]);
      if (s.t >= swap) return s.t >= swap + (s.ready || READY)
        ? line("n", ["came", "새 서버", `<small>서버 ${n} 대신 일하는 중</small>`], ["", "보내요", "답을 잘 해요"], ["", "그대로 둬요", "켜져 있어요"])
        : line("n", ["new", "새 서버", `<small>일할 준비 중 (약 ${s.ready || READY}분)</small>`], ["wait", "아직 안 보내요", "답이 없어요"], ["wait", "기다려요", "방금 만들었어요"]);
      return s.kind === "off"
        ? line("s" + n, ["bad", `서버 ${n}`, "<small>통째로 꺼짐</small>"], seen(s), ["fix", "바꿔요", "꺼져 있어요"])
        : line("s" + n, ["bad", `서버 ${n}`, "<small>프로그램만 멈춤</small>"], seen(s), s.elb ? ["fix", "바꿔요", "로드 밸런서가 비정상이라고 했어요"] : ["", "그대로 둬요", "켜져 있어요"]);
    }).join("");
  }
  function log(s) {
    if (!s.hit) return "";
    const swap = s.kind === "off" ? 1 : s.elb ? 2 : Infinity, L = [[0, s.kind === "off" ? `서버 ${s.hit}의 전원이 꺼졌어요` : `서버 ${s.hit}의 프로그램이 멈췄어요`], [1, "로드 밸런서가 손님을 다른 서버로만 보내요"], [swap, "그룹이 새 서버를 만들어요"], [swap + (s.ready || READY), "새 서버가 일을 시작했어요"]];
    return `<p class="log">${L.filter(x => x[0] <= s.t).map(([m, t]) => `<b>${m ? `약 ${m}분 뒤` : "처음"}</b> ${t}`).join("<br>")}${swap === Infinity && s.t >= (s.ready ? 20 : 10) ? `<br><b>약 ${s.ready ? 20 : 10}분 뒤</b> 그룹은 아직 아무 일도 하지 않았어요` : ""}</p>`;
  }
  const time = (s, v) => { s.t = v; };
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };
  const opts = (list, on, act) => `<div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="${act}" data-arg="${k}" aria-pressed="${on === k}">${t}</button>`).join("")}</div>`;

  /* ── 사흘 밤: 밤마다 새벽 3시에 한 대씩 멈춘다. [멈춘 수, 준비 중인 수, 전체] 를 새벽 5시와 아침 9시에 센다. ── */
  const PLANS = {
    more: "서버를 네 대에서 여섯 대로 늘린다",
    often: "로드 밸런서가 서버를 더 자주 확인하게 한다",
    hand: "내가 아침마다 멈춘 서버를 직접 없앤다",
    elb: "그룹이 로드 밸런서의 확인 결과도 보게 한다"
  };
  const NIGHTS = {
    more: d => [[d, 0, 6], [d, 0, 6]], often: d => [[d, 0, 4], [d, 0, 4]], hand: () => [[1, 0, 4], [0, 0, 4]], elb: d => [[0, d, 4], [0, d, 4]]
  };
  const pips = ([x, w, n]) => `<ul aria-label="일하는 서버 ${n - x - w}대, 멈춘 서버 ${x}대, 준비 중인 서버 ${w}대">${Array.from({ length: n }, (_, i) => i < n - x - w ? "<li></li>" : i < n - w ? '<li class="x">×</li>' : '<li class="w">…</li>').join("")}</ul>`;
  const DAY = ["첫째 날", "둘째 날", "셋째 날"];
  const days = s => `<div class="key"><span><i></i>일하는 서버</span><span><i class="x"></i>멈춘 서버</span><span><i class="w"></i>준비 중인 서버</span></div><div class="days">${DAY.map((t, i) => { const on = s.t >= i + 1, v = on && NIGHTS[s.plan](i + 1); return `<div class="day ${on ? "" : "idle"}"><b>${t}</b><div><span>새벽 5시</span>${on ? pips(v[0]) : pips([0, 0, 4])}</div><div><span>아침 10시</span>${on ? pips(v[1]) : pips([0, 0, 4])}</div></div>`; }).join("")}</div>`;

  /* ── 유예 기간: 새 서버 하나의 30분. 유예가 준비 시간보다 길지 않으면 준비하다 없어지고, 새로 온 서버도 같은 일을 겪는다. ── */
  function bars(g, ready, broken) {
    const out = [], step = Math.max(g, 1);
    for (let t = 0, k = 0; t < AXIS; k++) {
      const bad = broken && !k;
      if (!bad && g > ready) { out.push(["prep", t, t + ready], ["run", t + ready, AXIS]); break; }
      out.push([(bad ? "never" : "prep") + (t + step < AXIS ? " cut" : ""), t, Math.min(t + step, AXIS)]); t += step;
    }
    return out.filter(b => b[1] < AXIS).map(([c, a, b]) => { const e = Math.min(b, AXIS), w = (e - a) / AXIS * 100; return `<i class="${c}" style="left:${a / AXIS * 100}%;width:${w}%">${c === "run" ? (w > 20 ? "일하는 중" : "") : w > 19 ? (c.startsWith("never") ? "준비 못 함" : "준비 중") : ""}</i>`; }).join("");
  }
  const cuts = (g, ready) => g > ready ? 0 : Math.ceil(AXIS / Math.max(g, 1)) - 1;
  const grace = (s, ready) => `<div class="key"><span><i class="p"></i>준비 중</span><span><i class="q"></i>끝내 준비 못 함</span><span><i></i>일하는 중</span><span><i class="x" style="width:4px"></i>그룹이 없앤 때</span></div>
    <div class="lanes"><div class="lane"><p><b>정상으로 만들어진 새 서버</b><small>${ready}분이면 일할 준비가 끝나요. ${cuts(s.g, ready) ? `30분 동안 ${cuts(s.g, ready)}번 없어졌어요.` : "준비를 마치고 일하고 있어요."}</small></p><div class="track">${bars(s.g, ready, false)}</div></div>
    <div class="lane"><p><b>설정 파일이 빠진 새 서버</b><small>아무리 기다려도 준비되지 못해요. ${s.g >= AXIS ? "30분 내내 자리만 차지했어요." : `${Math.max(s.g, 1)}분 만에 없어졌어요.`}</small></p><div class="track">${bars(s.g, ready, true)}</div></div></div>
    <div class="axis" aria-hidden="true"><span>만든 때</span><span>10분</span><span>20분</span><span>30분</span></div>
    <div class="grace"><label for="g">유예 기간<output>${s.g}분</output></label><input id="g" type="range" min="1" max="30" step="1" value="${s.g}" data-act="g" aria-valuetext="${s.g}분"><small>${s.g === 5 ? "지금은 AWS 관리 화면(콘솔)에서 만들 때의 처음 값, 5분(300초)이에요." : "막대를 좌우로 끌어 보세요."}</small></div>`;
  const setG = (s, v) => { s.g = v; s.moved = true; };

  const WHAT = { err: "네 명 가운데 한 명은 멈춘 서버로 가서 오류를 본다", idle: "모두 나머지 세 대로만 간다", all: "사이트가 통째로 멈춘다" };
  const sw = on => `<button type="button" class="sw" role="switch" aria-checked="${on}" data-act="elb"><i></i>ELB 상태 확인 (로드 밸런서의 확인 결과도 본다)</button>`;

  Lab.start({
    key: "saa-04-health.v1",
    title: "멈춘 서버가 왜 그대로죠?",
    label: "같은 서버를 보는 두 눈",
    bye: "<b>여기까지 했어요.</b> 이제 밤에 서버가 멈춰도 아침까지 남지 않아요. 그런데 이번에는 주문이 밀리기 시작했어요. 이상하게도 서버는 한가하대요.",
    after: [["saa-04-scale", "다음 실습: 주문은 밀리는데 서버는 한가해요"]],
    notes: [
      { on: "off", t: "원하는 대수(Desired capacity)", b: "Auto Scaling 그룹이 지키려는 서버 수예요. 한 대가 없어지면 모자란 만큼 새로 만들어요. 새 서버는 미리 적어 둔 설계서(시작 템플릿)대로 만들어요." },
      { on: "hang", t: "상태 확인(Health check)", b: "서버가 괜찮은지 되풀이해서 확인하는 일이에요. 로드 밸런서는 서버에 짧은 요청을 보내 정상이라고 답하는지 봐요. Auto Scaling 그룹은 기본으로 서버가 켜져 있는지, 컴퓨터 자체에 이상이 없는지를 봐요." },
      { on: "who", t: "ELB 상태 확인 켜기", b: "ELB는 로드 밸런서 서비스의 이름이에요. 이 설정은 Auto Scaling 그룹에 있어요. 켜면 로드 밸런서가 비정상이라고 한 서버를 그룹이 새 서버로 바꿔요." },
      { on: "grace", t: "상태 확인 유예 기간(Grace period)", b: "새로 만든 서버가 준비될 때까지, 답이 없어도 바꾸지 않고 기다려 주는 시간이에요. 준비 시간보다 조금 길게 잡아요. 너무 길면 정말 고장 난 새 서버도 그만큼 늦게 바꿔요. 통째로 꺼진 서버는 유예 기간이어도 바로 바꿔요." },
      { on: "off", t: "이 모형의 단순화", b: "시간은 모두 가상 값이고 ‘약’이에요. 실제로는 유예 기간이 끝난 다음 확인 때 바꾸기 시작하고, 없애기 전에 처리하던 요청을 기다리는 시간도 들어요. 프로그램 상태를 EC2에 따로 연결해 확인하는 방법도 있는데, 여기서는 쓰지 않았어요." }
    ],
    act: { time, guess },
    scenes: [
      {
        id: "off", nav: "통째로 꺼지면", title: "지난주에는 저절로 새 서버로 바뀌었어요",
        ctx: "사진을 올리면 책으로 만들어 주는 ‘네모북’의 서버를 맡고 있어요. 새해 선물 주문이 밤새 와서, 새벽에도 서버 네 대가 다 필요해요",
        text: says("지우", "고객 상담", "새벽 내내 사이트가 느렸대요. 서버 한 대가 멈춘 채 아침까지 그대로였다면서요? 지난주에 한 대가 꺼졌을 때는 저절로 새 서버로 바뀌었잖아요.") +
          "<p>서버 네 대는 <b>Auto Scaling 그룹</b>이 맡고 있어요. 그런데 어젯밤에는 왜 가만히 있었을까요?</p><p>진짜 손님은 오지 않는 연습용 그룹을 똑같이 만들어 뒀어요. 먼저 <b>지난주에 잘 바뀐 일</b>부터 일으켜 볼게요. 서버 하나를 골라 전원을 꺼 보세요.</p>" +
          word("Auto Scaling 그룹", "서버를 몇 대 둘지 맡아서, 모자라면 새로 만드는 AWS 기능이에요. 새해 주문 기간에는 요금이 더 늘지 않게 네 대로 고정했어요."),
        init: () => ({ t: 0, hit: null, kind: "off", elb: false }),
        act: { off: (s, n) => { s.hit = +n; return { play: ["time", 0, 10, 3200] }; } },
        goals: s => [["서버 하나를 꺼서 어떻게 되는지 본다", s.t >= 10]],
        tell: s => s.t >= 10 ? ["ok", "꺼진 서버 자리에 새 서버가 왔어요", "그룹은 서버가 <b>꺼진 것</b>을 보고 바로 새 서버를 만들었어요. 프로그램은 서버 이미지(AMI, Amazon Machine Image)에 미리 담아 뒀지만, 켜질 때마다 최신 상품 정보를 불러와야 해서 준비에 <b>약 6분</b>이 걸렸어요. 그러면 어젯밤에는 무엇이 달랐을까요?"] : null,
        board: s => MAP + now(s.t, 10) + `<div class="eye">${rows(s, n => `<button type="button" class="do" data-act="off" data-arg="${n}">전원 끄기</button>`)}</div>` + log(s),
        hint: ["어느 서버를 골라도 괜찮아요.", "서버 1의 ‘전원 끄기’를 누르세요."],
        next: "이번에는 어젯밤 일을 똑같이"
      },
      {
        id: "hang", nav: "프로그램만 멈추면", title: "어젯밤에는 전원이 켜져 있었어요",
        ctx: "통째로 꺼진 서버는 저절로 바뀌었어요",
        text: "<p>어젯밤 기록을 보니 지난주와 다른 점이 하나 있어요. 서버는 <b>켜져 있었고</b>, 그 안의 우리 프로그램만 멈춰서 답을 못 했어요.</p><p>서버가 그대로 남은 것은 알아요. 그러면 아침까지 <b>손님은</b> 어떻게 됐을까요? 예상을 고르고, 연습용 그룹의 서버 3에서 프로그램을 멈춰 보세요.</p>" ,
        init: () => ({ t: 0, hit: null, kind: "hang", elb: false, guess: null }),
        act: { hang: (s, n) => { if (!s.guess) return false; s.hit = +n; return { play: ["time", 0, 10, 2600] }; } },
        goals: s => [["예상을 고르고 프로그램을 멈춰 본다", s.t >= 10]],
        tell: s => s.t < 10 ? null : [s.guess === "idle" ? "ok" : "no", s.guess === "idle" ? "예상대로 손님은 나머지 세 대로만 가요" : "예상과 달랐어요 — 손님은 나머지 세 대로만 가요",
          "로드 밸런서가 짧은 요청을 보내 답을 보는 일을 <b>상태 확인</b>이라고 해요. 멈춘 뒤 1분쯤은 오류를 본 손님도 있었지만, 계속 답이 없자 손님을 보내지 않았어요. 하지만 서버를 바꾸는 것은 그룹의 일이에요. 그룹은 <b>서버가 켜져 있는지, 기계에 이상이 없는지</b>만 보고, 프로그램이 답하는지는 몰라요. 그래서 세 대가 네 대 몫을 하느라 아침까지 느렸어요."],
        board: s => (s.hit ? "" : `<div class="set first"><p>프로그램이 멈추고 몇 분이 지나면 손님은</p>${opts(WHAT, s.guess, "guess")}<button type="button" class="do main" data-act="hang" data-arg="3" ${s.guess ? "" : "disabled"}>${s.guess ? "서버 3의 프로그램 멈추기" : "먼저 예상을 골라 주세요"}</button></div>`) + now(s.t, 10) + `<div class="eye">${rows(s)}</div>` + log(s),
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 멈춰 볼 수 있어요.", "예상을 고르고 ‘서버 3의 프로그램 멈추기’를 누르세요."],
        next: "오늘 밤에도 또 멈출 수 있어요"
      },
      {
        id: "who", nav: "누가 바꿀까", title: "자는 동안 누가 바꿔 줄까요?",
        ctx: "어젯밤 프로그램만 멈춘 서버는 아침에 내가 직접 없앨 때까지 그대로였어요",
        text: says("은채", "함께 일하는 개발자", "멈추면 프로그램이 저절로 다시 켜지게도 해 봤는데, 켜지자마자 또 멈춰요. 새 서버로 바꾸면 괜찮고요. 까닭을 찾는 며칠 동안은 밤마다 한 대씩 또 멈출 수 있어요.") +
          "<p>우리가 바라는 것은 하나예요. <b>아무도 깨지 않아도, 멈춘 서버가 새 서버로 바뀌는 것.</b> 방법을 하나 골라 <b>연습용 그룹</b>에서 사흘 밤을 빨리 돌려 보세요. 밤마다 새벽 3시에 한 대씩 멈춰요.</p>",
        init: () => ({ plan: null, t: 0 }),
        act: { plan: (s, k) => { s.plan = k; s.t = 0; return { play: ["time", 0, 3, 2400] }; } },
        goals: s => [["사람이 깨지 않아도 멈춘 서버가 없어진다", s.t >= 3 && s.plan === "elb"]],
        tell: s => s.t < 3 ? null : {
          more: ["no", "멈춘 서버가 하루에 하나씩 쌓였어요", "첫날은 넉넉했어요. 하지만 아무도 바꾸지 않으니 사흘 뒤에는 여섯 대 값을 내고 세 대만 일해요."],
          often: ["no", "더 빨리 알아챘지만 바꾸지는 않아요", "손님을 더 빨리 안 보낼 뿐이에요. 로드 밸런서는 요청을 나눌 뿐, 서버를 만들거나 없애지 않아요."],
          hand: ["no", "아침에는 괜찮아졌지만 새벽에는 그대로예요", "직접 없애면 그룹이 새 서버를 만들어 줘요. 오늘 아침에도 이렇게 했어요. 하지만 새벽 3시부터 내가 출근하는 9시까지는 세 대뿐이라 사이트가 느려요."],
          elb: ["ok", "멈춘 서버는 하나도 안 남았어요. 그런데…", "그룹에서 <b>ELB 상태 확인</b>을 켰어요. ELB는 로드 밸런서 서비스의 이름이에요. 이제 그룹도 로드 밸런서의 확인 결과를 보고 멈춘 서버를 없애요. 그런데 새 서버는 아침 10시까지도 <b>준비 중</b>이라, 일하는 서버는 오히려 줄었어요. 6분이면 된다더니 왜일까요?"]
        }[s.plan],
        board: s => days(s) + `<div class="set"><p>어떻게 할까요?</p>${opts(PLANS, s.plan, "plan")}</div>`,
        hint: ["바꾸는 일은 그룹만 할 수 있어요. 그룹이 모르는 것을 누가 알고 있었죠?", "‘그룹이 로드 밸런서의 확인 결과도 보게 한다’를 고르세요."],
        next: "새 서버에 무슨 일이 있었는지 보기"
      },
      {
        id: "grace", nav: "기다려 주기", title: "새 서버가 일도 하기 전에 없어져요",
        ctx: "그룹이 로드 밸런서의 확인 결과도 보게 하자(ELB 상태 확인) 멈춘 서버는 없어졌어요. 그런데 몇 시간째 새 서버가 준비 중이었어요",
        text: "<p>기록을 펼쳐 보니 새 서버가 만들어졌다가 없어지기를 되풀이했어요. 준비 중인 서버도 <b>답을 못 해요</b>. 그룹은 그것을 멈춘 서버로 보고 또 없앴어요.</p>" +
          word("유예 기간", "새로 만든 서버는 답이 없어도 이 시간 동안은 바꾸지 않고 기다려 줘요. 이 그룹은 처음부터 5분이었어요.") +
          "<p>그렇다고 한없이 기다릴 수도 없어요. 얼마 전에는 설정 파일이 빠져서 <b>끝내 준비되지 못한</b> 새 서버도 있었어요. </p><p>세 대로 도는 동안은 사이트가 느려요. 느린 시간은 18분을 넘기지 않기로 했어요. 멈춘 것을 알아채는 데 2분, 다음 새 서버의 준비에 6분이 들어요. 18분에서 둘을 빼면, 준비 못 하는 서버는 <b>10분 안에</b> 없애야 해요.</p><p>막대를 끌어 아래 두 목표를 모두 이뤄 보세요.</p>",
        init: () => ({ g: 5, moved: false }),
        act: { g: setG },
        goals: s => [["준비 중인 정상 서버는 없애지 않는다", s.g > READY], ["준비 못 하는 서버는 10분 안에 없앤다", s.g <= 10]],
        tell: s => !s.moved ? null : s.g < READY ? ["no", "준비가 끝나기 전에 없앴어요", `준비에는 6분이 걸리는데 ${s.g}분만 기다렸어요. 새로 온 서버도 똑같은 일을 겪어요.`]
          : s.g === READY ? ["no", "딱 맞추면 새 서버가 또 없어져요", "준비가 끝나는 때와 그룹이 확인하는 때가 겹쳤어요. 조금 더 여유를 주세요."]
          : s.g <= 10 ? ["ok", "정상 서버는 기다리고, 고장 난 서버는 바꿔요", "유예 기간은 <b>준비 시간보다 조금 길게</b> 잡아요. 처음 값 5분은 준비 시간 6분보다 짧았어요."]
          : ["no", "고장 난 새 서버를 너무 오래 기다려요", `정상 서버는 괜찮아요. 하지만 준비 못 하는 서버가 ${s.g}분 동안 자리만 차지해요.`],
        board: s => grace(s, READY),
        hint: ["위쪽 막대는 준비가 끝나는 6분보다 길어야 해요. 아래쪽 막대는 10분을 넘으면 안 돼요.", "유예 기간을 8분쯤으로 옮겨 보세요."],
        next: "이 값으로 계속 괜찮을까?"
      },
      {
        id: "slow", nav: "준비가 길어지면", title: "새 프로그램을 올린 날부터 또 그래요",
        ctx: "유예 기간을 8분으로 맞추고 며칠 동안 조용했어요",
        text: says("은채", "함께 일하는 개발자", "멈추는 문제를 고쳤어요! 지금 새 프로그램을 넣은 새 서버로 한 대씩 바꾸고 있어요. 날마다 바뀌는 책 꾸미기 그림을 켜질 때 모두 불러와서, 화면은 빨라졌는데 준비에 12분이 걸려요.") +
          "<p>그런데 바꿔 넣은 새 서버들이 또 일하기 전에 없어져요. 유예 기간을 다시 맞춰 주세요. 화면이 빨라져서, 한 대가 빠져 세 대로 도는 시간은 이제 34분까지 괜찮아요. 알아채는 데 2분, 다음 새 서버의 준비에 12분이 들어요. 34분에서 둘을 빼면, 준비 못 하는 서버는 <b>20분 안에</b> 없애면 돼요.</p>",
        init: () => ({ g: 8, moved: false }),
        act: { g: setG },
        goals: s => [["준비 중인 정상 서버는 없애지 않는다", s.g > 12], ["준비 못 하는 서버는 20분 안에 없앤다", s.g <= 20]],
        tell: s => !s.moved ? null : s.g < 12 ? ["no", "아직 준비가 끝나기 전이에요", `이제 준비에는 12분이 걸려요. ${s.g}분으로는 모자라요.`]
          : s.g === 12 ? ["no", "딱 맞추면 새 서버가 또 없어져요", "준비가 끝나는 때와 그룹이 확인하는 때가 겹쳤어요. 조금 더 여유를 주세요."]
          : s.g <= 20 ? ["ok", "다시 조용해졌어요", "외울 것은 8분 같은 숫자가 아니에요. <b>우리 서버가 준비되는 데 얼마나 걸리는지</b>를 재고, 그보다 조금 길게 잡아요."]
          : ["no", "고장 난 새 서버를 너무 오래 기다려요", `준비 못 하는 서버가 ${s.g}분 동안 자리만 차지해요.`],
        board: s => grace(s, 12),
        hint: ["이번에는 위쪽 막대의 준비가 12분에 끝나요.", "유예 기간을 15분쯤으로 옮겨 보세요."],
        next: "지우 님에게 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "지우 님이 다시 물어봐요",
        ctx: "이제 밤에 서버가 멈춰도 저절로 바뀌어요",
        text: says("지우", "고객 상담", "그러니까 로드 밸런서가 멈춘 서버를 찾아내서, 로드 밸런서가 새 서버로 바꿔 주는 거죠?") + "<p>그림에서 서버를 끄거나 프로그램을 멈춰 보고 답해도 돼요.</p>",
        say: {
          ask: "지우 님에게 뭐라고 답할까요?",
          checks: ["로드 밸런서는 답이 없는 서버로 <b>손님을 안 보낼 뿐</b>이다", "서버를 <b>바꾸는 것은 Auto Scaling 그룹</b>이다", "그룹은 따로 켜 줘야 <b>로드 밸런서의 확인 결과</b>도 본다"],
          answer: "반만 맞아요. 로드 밸런서는 답이 없는 서버를 알아채고 손님을 다른 서버로 보내요. 거기까지예요. 서버를 새로 만드는 것은 Auto Scaling 그룹이에요. 그룹은 원래 서버가 켜져 있고 기계에 이상이 없는지만 봐서, 로드 밸런서의 확인 결과도 보게 켜 줬어요. 그리고 새 서버가 준비될 시간도 기다려 주게 했어요."
        },
        init: () => ({ t: 0, hit: null, kind: "off", elb: true, ready: 12 }),
        act: {
          elb: s => { s.elb = !s.elb; s.hit = null; s.t = 0; },
          off: (s, n) => { s.hit = +n; s.kind = "off"; return { play: ["time", 0, 20, 2600] }; },
          hang: (s, n) => { s.hit = +n; s.kind = "hang"; return { play: ["time", 0, 20, 2600] }; },
          again: s => { s.hit = null; s.t = 0; }
        },
        board: s => now(s.t, 20) + `<div class="eye">${rows(s)}</div>${log(s)}<div class="set">${s.hit ? '<button type="button" class="do" data-act="again">네 대가 일하는 때로 돌아가기</button>' : '<div class="two"><button type="button" class="do" data-act="off" data-arg="2">서버 2 전원 끄기</button><button type="button" class="do" data-act="hang" data-arg="2">서버 2 프로그램만 멈추기</button></div>'}${sw(s.elb)}<small>준비에는 12분이 걸리고, 유예 기간은 그보다 길게 맞춰 둔 그대로예요.</small></div>`
      }
    ]
  });
})();
