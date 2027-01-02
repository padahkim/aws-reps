/* 섹션 4 · 실습 3 — 주문은 밀리는데 서버는 한가해요.
   이야기: 책 제작 주문이 큐에 밀리는데 CPU 를 보는 그룹은 서버를 늘리지 않는다(look). 손님의 기다림과 함께 움직이는 숫자를 찾고(gauge),
   목표값을 정해(target) 같은 저녁을 다시 돌린다(run). 줄이 없는 웹 서버에서는 답이 달라진다(web).
   동작의 근거: Auto Scaling as-using-sqs-queue(인스턴스당 밀린 수 = 메시지 수 ÷ 일하는 서버 수, 목표 = 참을 수 있는 지연 ÷ 한 건 처리 시간) ·
   as-scaling-target-tracking(지표는 서버 수에 비례해 변해야 한다. 전체 메시지 수와 전체 요청 수는 안 된다) */
(() => {
  "use strict";
  const { says, word } = Lab;
  const BOOK = 3, STEP = 6, N = 60; // 한 권 3분, 6분씩 60칸 = 저녁 6시부터 밤 12시까지

  /* ── 어제 저녁 ── 밤 11시까지 한 시간에 80권씩 들어온다. 새 서버는 한 칸(6분) 뒤부터 일한다. */
  function evening(goal) { // goal = 한 대당 밀린 주문의 목표. 없으면 CPU 를 보는 어제 규칙
    const out = [{ q: 0, n: 2 }];
    let q = 0, n = 2, soon = 2;
    for (let i = 1; i <= N; i++) {
      n = soon;
      q = Math.max(0, q + (i <= 50 ? 8 : 0) - n * STEP / BOOK);
      if (goal) soon = Math.max(2, Math.min(20, Math.ceil(q / goal)));
      out.push({ q, n });
    }
    return out;
  }
  const RUN = { cpu: evening(0), 20: evening(20), 15: evening(15) };
  const at = (rule, t) => RUN[rule][Math.round(t / 100 * N)];
  const wait = (q, n) => Math.round(q / n * BOOK);
  const long = m => m < 60 ? `${m}분` : m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m / 60}시간`;
  const hour = t => { const m = Math.round(t / 100 * N) * STEP, h = 6 + Math.floor(m / 60); return h === 12 ? "밤 12시" : `${h < 9 ? "저녁" : "밤"} ${h}시${m % 60 ? ` ${m % 60}분` : ""}`; };
  const HRS = '<div class="hrs" aria-hidden="true"><span>저녁 6시</span><span>8시</span><span>10시</span><span>밤 12시</span></div>';

  function graph(rule, t, ghost) {
    const k = Math.round(t / 100 * N), A = RUN[rule].slice(0, k + 1), x = i => (i / N * 300).toFixed(1), y = q => (100 - q / 220 * 100).toFixed(1), v = A[A.length - 1];
    const lineOf = L => L.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.q)}`).join(""), steps = L => L.map((p, i) => `${i ? `H${x(i)}V` : "M0 "}${60 - p.n * 9}`).join("");
    return `<div class="ch"><p><span>밀린 주문${ghost ? " (회색은 어제)" : ""}</span><b>${Math.round(v.q)}권</b></p><svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="${hour(t)}, 밀린 주문 ${Math.round(v.q)}권">${ghost ? `<path d="${lineOf(RUN.cpu)}" fill="none" stroke="#a9b4c0" stroke-width="2.500" stroke-dasharray="5 4"/>` : ""}<path d="${lineOf(A)}L${x(k)} 100L0 100Z" fill="#f3b9ae" opacity=".55"/><path d="${lineOf(A)}" fill="none" stroke="#b3311f" stroke-width="3"/></svg></div>
      <div class="ch low"><p><span>책 만드는 서버</span><b>${v.n}대</b></p><svg viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="서버 ${v.n}대"><path d="${steps(A)}V60H0Z" fill="#b9cdf0"/><path d="${steps(A)}" fill="none" stroke="#2b5bb5" stroke-width="3"/></svg>${HRS}</div>`;
  }
  const gauges = v => `<div class="ga"><div>서버의 평균 CPU<b>${v.q ? 30 : 0}%</b></div><div>서버의 메모리<b>${v.q ? 90 : 10}%</b></div><div class="${v.q >= 60 ? "hot" : ""}">밀린 주문<b>${Math.round(v.q)}권</b></div><div class="${wait(v.q, v.n) > 60 ? "hot" : ""}">지금 주문하면 기다릴 시간<b>${long(wait(v.q, v.n))}</b></div></div>`;
  const law = t => `<p class="law">Auto Scaling 규칙: ${t}</p>`;
  const CPU = "책 만드는 서버의 <b>평균 CPU</b>가 60% 근처에 머물게 늘리고 줄인다 (최소 2대)", PER = g => `<b>한 대당 밀린 주문</b>이 ${g}권이 되게 서버 수를 맞춘다 (최소 2대)`;
  const FLOW = '<div class="flow"><div>웹 서버<small>주문을 받아요</small></div><i aria-hidden="true">→</i><div>큐<small>주문이 줄을 서요</small></div><i aria-hidden="true">→</i><div>책 만드는 서버<small>하나씩 꺼내 만들어요</small></div></div>';
  const MAP = '<div class="mapz"><b>서울 리전</b> 책 만드는 서버는 내 네트워크(VPC) 안에 있고, 서버 수를 저절로 늘리고 줄이는 Auto Scaling 그룹이 맡아요. 큐는 AWS가 맡아 주는 서비스라 서버와 따로 있어요.</div>';

  const time = (s, v) => { s.t = v; };
  const play = s => { s.t = 0; return { play: ["time", 0, 100, 3800] }; };
  const pick = (s, k) => { if (s.pick === k) return false; s.pick = k; };
  const opts = (list, on) => `<div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="pick" data-arg="${k}" aria-pressed="${on === k}">${t}</button>`).join("")}</div>`;

  /* ── 세 순간 ── 각 순간에 계기판이 무엇을 가리켰는지 */
  const trio = (list, cells, read, name) => `<div class="mo">${list.map((m, i) => `<div><h3>${m[0]}</h3><span>${m[1]}</span><div class="w ${m[3] ? "hi" : "lo"}">${cells}<b>${m[2]}</b></div><div class="r ${read ? "on" : ""}">${read ? `${name}<b>${read[i]}</b>` : "계기판을 고르면 여기에 나와요"}</div></div>`).join("")}</div>`;
  const WORK = [["화요일", "서버 2대", "1시간", true], ["목요일", "서버 10대", "1시간", true], ["금요일", "서버 10대", "12분", false]];
  const G1 = { cpu: "평균 CPU", mem: "평균 메모리", all: "밀린 주문 전체", per: "한 대당 밀린 주문" }, R1 = { cpu: ["30%", "30%", "30%"], mem: ["90%", "90%", "90%"], all: ["40권", "200권", "40권"], per: ["20권", "20권", "4권"] };
  const WEB = [["월요일 점심", "웹 서버 4대", "4초", true], ["수요일 점심", "웹 서버 8대", "4초", true], ["목요일 점심", "웹 서버 8대", "0.5초", false]];
  const G2 = { per: "한 대당 밀린 주문", all: "들어온 요청 전체", cpu: "평균 CPU" }, R2 = { per: ["0권", "0권", "0권"], all: ["1분에 4천 건", "1분에 8천 건", "1분에 4천 건"], cpu: ["90%", "90%", "45%"] };

  Lab.start({
    key: "saa-04-scale.v1",
    title: "주문은 밀리는데 서버는 한가해요",
    label: "주문이 책이 되기까지",
    bye: "<b>섹션 4의 실습을 모두 마쳤어요.</b> 로드 밸런서의 종류와 나머지 확장 방법은 정리 페이지에 있어요.",
    after: [["saa-04-overview", "정리 페이지에서 이어 보기"]],
    notes: [
      { on: "look", t: "대상 추적(Target tracking)", b: "숫자 하나와 목표값을 정해 두면, 그 숫자가 목표 근처에 머물도록 서버를 늘리고 줄이는 규칙이에요. 방 온도를 맞추는 에어컨과 비슷해요." },
      { on: "look", t: "큐(대기열, Amazon SQS)", b: "할 일을 쌓아 두는 AWS 서비스예요. 일하는 서버가 꺼내 가고, 다 하면 지워요. 꺼내 간 일은 정해 둔 시간 동안 숨겨져요. 그 안에 끝내지 못하면 다시 나타나니, 그 시간을 처리 시간보다 길게 잡아요." },
      { on: "gauge", t: "대상 추적에 맞는 숫자", b: "서버를 늘리면 그만큼 내려가고, 줄이면 올라가는 숫자여야 해요. 큐에 밀린 전체 수나 들어온 요청 전체는 서버 수를 바꿔도 그만큼 바뀌지 않아서 맞지 않아요." },
      { on: "target", t: "한 대당 밀린 수의 목표값", b: "참을 수 있는 기다림 ÷ 한 건을 처리하는 시간. 예: 60분 ÷ 3분 = 20건. 필요한 서버 수는 밀린 수 ÷ 목표값이에요." },
      { on: "web", t: "웹 서버에 맞는 숫자", b: "평균 CPU나, 로드 밸런서가 세어 주는 서버 한 대당 요청 수를 많이 써요. 들어온 요청 전체는 쓰지 않아요." },
      { on: "look", t: "이 모형의 단순화", b: "주문 수, 처리 시간, CPU 값은 모두 가상이에요. 모든 책이 똑같이 3분 걸리고, 서버는 6분마다 늘거나 줄어요. 실제 대상 추적은 늘릴 때보다 줄일 때 더 천천히 움직여요." }
    ],
    act: { time, play, pick },
    scenes: [
      {
        id: "look", nav: "어제 저녁", title: "주문한 책을 새벽 4시에야 만들기 시작했대요",
        ctx: "사진을 올리면 책으로 만들어 주는 ‘네모북’에서 서버를 맡고 있어요. 사진을 모아 인쇄할 책 파일로 만드는 일도 서버가 해요",
        text: says("지우", "고객 상담", "어젯밤 11시에 사진책을 주문한 손님이 화가 많이 났어요. 다섯 시간이나 ‘제작 준비 중’이었대요. 서버가 모자랐던 건가요?") +
          "<p>화면을 보여 주는 웹 서버 말고, <b>책 만드는 서버</b>가 따로 두 대 있어요. 주문이 들어오면 <b>큐</b>에 줄을 서고, 이 서버가 하나씩 꺼내 인쇄용 파일로 만들어요. 한 권에 <b>3분</b>이 걸리고, 사진 수백 장을 메모리에 펼쳐 놓아야 해서 <b>한 대가 한 번에 한 권</b>만 만들 수 있어요.</p>" +
          word("큐(대기열, Amazon SQS)", "할 일을 쌓아 두는 줄이에요. SQS는 Simple Queue Service의 줄임말이에요. 서버가 준비되는 대로 꺼내 가요.") + "<p>어제 저녁을 다시 돌려서 서버가 몇 대였는지 보세요.</p>",
        init: () => ({ t: 0 }),
        goals: s => [["어제 저녁을 끝까지 돌려 본다", s.t >= 100]],
        tell: s => s.t >= 100 ? ["no", "주문은 쌓이는데 서버는 두 대 그대로였어요", "밤 11시에는 200권이 밀려서 5시간을 기다려야 했어요. 그런데 CPU는 내내 <b>30%</b>였어요. 책을 만드는 시간의 대부분은 사진을 불러오며 <b>기다리는</b> 시간이라서요. CPU만 보는 Auto Scaling 그룹은 서버가 한가한 줄 알았어요."] : null,
        board: s => MAP + FLOW + `<button type="button" class="do main go" data-act="play">${s.t ? "어제 저녁 다시 돌리기" : "어제 저녁 돌려 보기"}</button>` + graph("cpu", s.t) + gauges(at("cpu", s.t)) + law(CPU),
        hint: ["그래프 바로 위에 단추가 있어요.", "‘어제 저녁 돌려 보기’를 누르세요."],
        next: "CPU 말고 무엇을 봐야 할까?"
      },
      {
        id: "gauge", nav: "무엇을 볼까", title: "손님의 기다림을 말해 주는 숫자",
        ctx: "Auto Scaling 그룹이 보던 CPU는 주문이 밀리는 것을 알려 주지 못했어요",
        text: "<p>그룹은 숫자 하나를 보고 서버 수를 맞춰요. 그러니 그 숫자가 손님의 기다림과 <b>함께 움직여야</b> 해요.</p><p>지난주 기록에서 세 순간을 꺼냈어요. 목요일과 금요일에는 단체 주문이 있어서 내가 최소 대수를 열 대로 올려 뒀어요. 화요일과 목요일 손님은 똑같이 1시간을 기다렸고, 금요일 손님은 12분만 기다렸어요.</p>" +
          "<p>계기판을 하나씩 눌러 보고, <b>화요일과 목요일은 같고 금요일은 낮게</b> 나오는 것을 찾으세요.</p>",
        init: () => ({ pick: null }),
        goals: s => [["기다림과 함께 움직이는 숫자를 찾는다", s.pick === "per"]],
        tell: s => ({
          cpu: ["no", "세 번 다 30%예요", "기다림이 1시간이든 12분이든 똑같아요. CPU는 <b>몇 권이 밀렸는지</b>를 몰라요. 기준을 60%에서 30% 아래로 낮추면, 이번에는 한 권이 밀리든 200권이 밀리든 똑같이 늘려요."],
          mem: ["no", "세 번 다 90%예요", "한 권만 만들어도 메모리를 거의 다 써요. 뒤에 한 권이 밀렸든 200권이 밀렸든 똑같아서, 이것도 기다림을 알려 주지 못해요. 게다가 메모리는 서버에 CloudWatch 에이전트라는 프로그램을 설치해야 볼 수 있는 숫자예요."],
          all: ["no", "40권인데 1시간도, 12분도 기다려요", "화요일과 금요일은 똑같이 40권이 밀렸어요. 두 대가 나눠 하면 1시간, 열 대가 나눠 하면 12분이에요. 전체 수만으로는 손님이 얼마나 기다리는지 알 수 없어요."],
          per: ["ok", "기다림과 똑같이 움직여요", "<b>밀린 주문 ÷ 일하는 서버 수</b>로, 우리가 나눠서 만든 숫자예요. 한 대당 20권이 밀려 있으면 20권 × 3분, 언제나 1시간이에요. 기다릴 시간을 바로 셈해도 결국 이 숫자를 써요. 서버를 늘리면 그만큼 내려가니 Auto Scaling이 맞추기에도 좋아요."]
        })[s.pick] || null,
        board: s => trio(WORK, "손님이 기다린 시간", s.pick && R1[s.pick], G1[s.pick]) + `<div class="pk"><p>어느 계기판을 볼까요?</p>${opts(G1, s.pick)}</div>`,
        hint: ["밀린 주문이 같아도 나눠서 할 서버가 많으면 덜 기다려요.", "‘한 대당 밀린 주문’을 눌러 보세요."],
        next: "이 숫자를 몇으로 맞출까?"
      },
      {
        id: "target", nav: "목표값", title: "한 대당 몇 권까지 괜찮을까요?",
        ctx: "이제 그룹이 ‘한 대당 밀린 주문’을 보게 할 거예요",
        text: says("현수", "대표", "손님께는 주문하고 <b>1시간 안에</b> 제작을 시작한다고 약속할게요. 서버는 그 약속을 지킬 만큼만 켜 주세요.") +
          word("대상 추적", "숫자 하나와 목표값을 정하면, 그 숫자가 목표 근처에 머물도록 그룹이 서버를 늘리고 줄여요.") +
          "<p>어젯밤처럼 <b>200권</b>이 밀려 있다고 해요. 막대를 끌어 한 대가 맡을 권수를 정해 보세요. 한 권에는 3분이 걸려요.</p>",
        init: () => ({ g: 50, moved: false }),
        act: { g: (s, v) => { s.g = v; s.moved = true; } },
        goals: s => [["1시간 안에 제작을 시작한다", s.g * BOOK <= 60], ["서버를 꼭 필요한 만큼만 켠다", s.g * BOOK >= 60]],
        tell: s => !s.moved ? null : s.g > 20 ? ["no", `기다림이 ${long(s.g * BOOK)}이나 돼요`, `한 대당 ${s.g}권이 밀려 있으면 마지막 손님은 ${s.g}권 × 3분을 기다려요. 약속을 못 지켜요.`]
          : s.g < 20 ? ["no", "약속은 지키지만 서버가 너무 많아요", `${long(s.g * BOOK)}이면 시작해요. 약속보다 빠른 만큼 서버 값을 더 내고 있어요.`]
          : ["ok", "60분 ÷ 3분 = 20권", "<b>참을 수 있는 기다림 ÷ 한 건을 처리하는 시간</b>이 목표값이에요. 밀린 200권을 이 20권으로 나누면 필요한 서버 10대가 나와요. 한 대당 밀린 수는 큐가 바로 알려 주는 숫자가 아니에요. 밀린 수를 일하는 서버 수로 나누도록 규칙에 계산식을 넣어요. 여유를 얼마나 둘지는 다음에 봐요."],
        board: s => { const n = Math.ceil(200 / s.g), w = s.g * BOOK; return `<div class="calc"><div>밀린 주문<b>200권</b></div><div class="${s.moved && w < 60 ? "no" : w === 60 ? "ok" : ""}">필요한 서버<b>${n}대</b></div><div class="${w > 60 ? "no" : "ok"}">마지막 손님의 기다림(길어도)<b>${long(w)}</b></div></div><div class="fleet" aria-hidden="true">${"<i></i>".repeat(n)}</div><div class="knob"><label for="g">한 대당 밀린 주문의 목표<output>${s.g}권</output></label><input id="g" type="range" min="10" max="60" step="5" value="${s.g}" data-act="g" aria-valuetext="${s.g}권"></div>`; },
        hint: ["한 대가 1시간 동안 몇 권을 만들 수 있을까요?", "목표를 20권으로 맞춰 보세요."],
        next: "이 규칙으로 어제 저녁 다시 돌리기"
      },
      {
        id: "run", nav: "다시 그 저녁", title: "처음부터 이 규칙이었다면요?",
        ctx: "한 대당 밀린 주문을 20권으로 맞추는 규칙을 넣었어요",
        text: "<p>200권이 이미 밀린 뒤라면 서버가 열 대나 필요했어요. 그런데 저녁 6시부터 이 규칙이었다면 어땠을까요?</p><p>어제와 똑같이 주문이 들어오는 저녁을 돌려 보세요. 1시간 약속을 못 지키면 목표를 바꿔 다시 돌려요.</p>",
        init: () => ({ t: 0, g: 20 }),
        act: { goal: (s, g) => { if (s.g === +g) return false; s.g = +g; s.t = 0; } },
        goals: s => [["가장 오래 기다린 손님도 1시간 안에 시작한다", s.t >= 100 && s.g === 15]],
        tell: s => s.t < 100 ? null
          : s.g === 20 ? ["no", "서버는 네 대면 되는데, 약속보다 6분 늦었어요", "밀리기 시작할 때 바로 늘려서 200권까지 쌓이지는 않았어요. 그런데 새 서버가 준비되는 동안 조금 더 밀려서, 가장 오래 기다린 손님은 <b>66분</b>이었어요. 목표를 20권보다 낮춰 여유를 둬 보세요."]
          : ["ok", "서버는 그대로 네 대, 가장 긴 기다림은 48분", "조금 더 일찍 늘려서 약속을 지켰고, 주문이 끊기자 서버도 다시 줄었어요. 60분 ÷ 3분으로 나온 20권은 <b>딱 맞는 값</b>이에요. 새 서버가 준비되는 시간이 있으니 실제로는 그보다 조금 낮게 잡아요."],
        board: s => `<div class="opts">${[20, 15].map(g => `<button type="button" data-act="goal" data-arg="${g}" aria-pressed="${s.g === g}">목표 ${g}권</button>`).join("")}</div><button type="button" class="do main go" data-act="play">${s.t ? "다시 돌리기" : "같은 저녁 돌려 보기"}</button>` + graph(s.g, s.t, true) + gauges(at(s.g, s.t)) + law(PER(s.g)),
        hint: ["그래프 바로 위에 단추가 있어요.", "‘목표 15권’을 고르고 저녁을 다시 돌려 보세요."],
        next: "잘됐으니 웹 서버에도?"
      },
      {
        id: "web", nav: "줄이 없는 서버", title: "웹 서버도 같은 숫자로 늘릴까요?",
        ctx: "책 만드는 서버는 이제 저절로 늘고 줄어요",
        text: says("현수", "대표", "잘됐네요! 점심마다 사이트가 느린데, 웹 서버도 이 숫자를 보고 늘게 해 주세요.") +
          "<p>웹 서버는 새해부터 내가 손으로 대수를 바꿔 왔어요. 이제 저절로 늘게 할 차례예요. 그런데 웹 서버는 일이 달라요. 손님이 화면을 열면 <b>줄을 세우지 않고 바로</b> 화면을 만들어 줘요.</p>" +
          "<p>이번에도 세 순간이에요. 월요일과 수요일은 똑같이 느렸고, 목요일은 빨랐어요. <b>월요일과 수요일은 같고 목요일은 낮게</b> 나오는 숫자를 찾으세요.</p>",
        init: () => ({ pick: null }),
        goals: s => [["웹 서버의 느림과 함께 움직이는 숫자를 찾는다", s.pick === "cpu"]],
        tell: s => ({
          per: ["no", "언제나 0이에요", "웹 서버 앞에는 큐가 없어요. 밀린 주문을 세어도 화면이 느린지는 알 수 없어요."],
          all: ["no", "4천 건인데 느리기도, 빠르기도 해요", "월요일과 목요일은 요청이 똑같이 들어왔어요. 네 대가 나눠 받으면 느리고, 여덟 대가 나눠 받으면 빨라요. 아까 ‘밀린 주문 전체’와 같은 까닭이에요."],
          cpu: ["ok", "이번에는 CPU가 맞아요", "화면을 만드는 일은 대부분 계산이에요. 그래서 바쁜 만큼 CPU가 올라가고, 서버를 늘리면 그만큼 내려가요. 로드 밸런서가 세어 주는 <b>서버 한 대당 요청 수</b>를 써도 돼요. 이렇게 맞추니 점심에도 화면이 바로 떠요."]
        })[s.pick] || null,
        board: s => trio(WEB, "화면이 뜨는 시간", s.pick && R2[s.pick], G2[s.pick]) + `<div class="pk"><p>어느 계기판을 볼까요?</p>${opts(G2, s.pick)}</div>`,
        hint: ["웹 서버는 무엇을 하느라 바쁠까요?", "‘평균 CPU’를 눌러 보세요."],
        next: "은채 님의 질문에 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "하나로 통일하면 안 돼요?",
        ctx: "웹 서버는 CPU로, 책 만드는 서버는 한 대당 밀린 주문으로 늘고 줄어요",
        text: says("은채", "함께 일하는 개발자", "규칙이 두 가지라 헷갈려요. 웹 서버가 CPU로 잘 되니까 책 만드는 서버도 CPU로 통일하면 안 돼요?") + "<p>그림에서 규칙을 바꿔 저녁을 돌려 보고 답해도 돼요.</p>",
        say: {
          ask: "은채 님에게 뭐라고 답할까요?",
          checks: ["책 만드는 서버는 주문이 밀려도 <b>CPU가 오르지 않는다</b>", "봐야 할 것은 <b>손님의 기다림과 함께 움직이는</b> 숫자다", "전체가 아니라 <b>서버 한 대당</b>으로 나눈 숫자여야 한다"],
          answer: "웹 서버는 바쁘면 CPU가 올라가서 CPU를 보면 돼요. 책 만드는 서버는 사진을 불러오며 기다리느라, 주문이 아무리 밀려도 CPU가 그대로예요. 그래서 한 대당 주문이 몇 권 밀렸는지를 봐요. 그 숫자가 손님의 기다림과 똑같이 움직이거든요."
        },
        init: () => ({ t: 0, rule: "cpu" }),
        act: { rule: (s, r) => { if (s.rule === r) return false; s.rule = r; s.t = 0; } },
        board: s => `<div class="opts"><button type="button" data-act="rule" data-arg="cpu" aria-pressed="${s.rule === "cpu"}">평균 CPU 60%에 맞추기</button><button type="button" data-act="rule" data-arg="15" aria-pressed="${s.rule === "15"}">한 대당 밀린 주문 15권에 맞추기</button></div><button type="button" class="do main go" data-act="play">저녁 돌려 보기</button>` + graph(s.rule, s.t) + gauges(at(s.rule, s.t))
      }
    ]
  });
})();
