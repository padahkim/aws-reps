/* 섹션 10 · 실습 1 — 몰린 요청을 큐에 쌓고, 밀린 만큼 서버를 늘린다.
   이야기: 방송에 나온 저녁에 카드 서버가 요청을 거절해 카드 48장이 안 나왔다. 내일은 세 배다.
   시간은 1분 칸이다. 카드 서버 한 대는 1분에 6장(한 장 10초)을 만든다. 숫자는 모두 모형이 계산한다.
   밤 배송 차는 8시 30분(VAN)에 떠난다. 그 뒤에 나온 카드는 차를 놓친 것이다.
   동작의 근거: SQS 개발자 안내서 welcome · EC2 Auto Scaling 안내서 as-using-sqs-queue */
(() => {
  "use strict";
  const { NO, says, word, rule } = Lab;

  /* ── 모형 ── */
  const EVE = [3, 3, 12, 24, 24, 12, 3, 3, 3, 3], PER = 6, MAX = 6, BOOT = 3, LEN = 42, VAN = 30;
  const arrive = (m, t) => t >= EVE.length ? 0 : t > 1 && t < 6 ? EVE[t] * m : EVE[t];
  /** how: drop(거절되면 끝) · again(1분 뒤 한 번 더) · queue(큐). goal: 서버 한 대당 밀린 수의 목표. 없으면 대수가 그대로다. */
  function run({ m, how, n, goal }) {
    const rows = [];
    let line = [], back = 0, srv = goal ? 1 : n, soon = [];
    for (let t = 0; t < LEN; t++) {
      srv += soon.filter(x => x === t).length; soon = soon.filter(x => x > t);
      const came = arrive(m, t), cap = srv * PER;
      let made, lost = 0;
      if (how === "queue") {
        for (let i = 0; i < came; i++) line.push(t);
        made = Math.min(cap, line.length);
        line.splice(0, made);
      } else {
        made = Math.min(cap, came + back);
        const over = came + back - made, gone = how === "again" ? Math.min(over, back) : over;
        lost = gone; back = how === "again" ? over - gone : 0;
      }
      rows.push({ came, made, lost, line: line.length, srv });
      if (goal) {
        const want = Math.max(1, Math.min(MAX, Math.ceil(line.length / goal)));
        while (srv + soon.length < want) soon.push(t + 1 + BOOT);
        if (want < srv && !soon.length) srv--;
      }
    }
    const sum = k => rows.reduce((a, r) => a + r[k], 0), end = rows.reduce((a, r, i) => r.made || r.line ? i + 1 : a, 0);
    return { rows, end, late: rows.slice(VAN).reduce((a, x) => a + x.made, 0), lost: sum("lost"), made: sum("made"), came: sum("came"), top: Math.max(...rows.map(r => r.srv)), high: Math.max(...rows.map(r => r.line)) };
  }

  /* ── 그리기 ── */
  const clock = t => t ? `8시 ${t}분` : "8시";
  const bar = (v, max, cls) => `<i class="${cls}" style="height:${(v / max * 100).toFixed(2)}%"></i>`;
  /** 위 칸: 1분마다 온 요청. 아래 칸: 큐에 밀린 주문. t 까지만 채우고 나머지는 윤곽으로 둔다. */
  function chart(r, t, { len = LEN, line = false, srv = false, step = 10 } = {}) {
    const rows = r.rows.slice(0, len), max = Math.max(...rows.map(x => line ? x.came : Math.max(x.came, x.made + x.lost))), high = Math.max(r.high, 1);
    const marks = `<div class="ticks">${Array.from({ length: Math.ceil((len - step / 2) / step) }, (_, i) => `<span style="left:${i * step / len * 100}%">${clock(i * step)}</span>`).join("")}</div>`;
    return `<div class="chart"><p class="cap"><b>1분마다 온 카드 요청</b>${line ? "" : '<span class="key made">만든 카드</span><span class="key lost">빠진 카드</span>'}</p>
      <div class="cols">${rows.map((x, i) => `<div>${i < t ? line ? bar(x.came, max, "came") : bar(x.made, max, "made") + bar(x.lost, max, "lost") : bar(x.came, max, "soon")}</div>`).join("")}</div>${line ? "" : marks}
      ${line ? `<p class="cap"><b>큐에 밀린 주문</b><span>${t ? `지금 ${rows[Math.min(t, len) - 1].line}건` : "0건"}</span></p><div class="cols line">${rows.map((x, i) => `<div>${i < t ? bar(x.line, high, "wait") : ""}</div>`).join("")}${len > VAN ? `<u style="left:${VAN / len * 100}%"><span>배송 차 출발</span></u>` : ""}</div>${marks}` : ""}
      ${srv ? `<p class="cap"><b>켜진 카드 서버</b><span>${t ? `지금 ${rows[Math.min(t, len) - 1].srv}대` : "1대"}</span></p><div class="cols srv">${rows.map((x, i) => `<div>${i < t && (x.made || i < EVE.length) ? '<i class="on"></i>'.repeat(x.srv) : ""}</div>`).join("")}</div>` : ""}</div>`;
  }
  const now = s => Math.floor(s.t || 0);
  const at = (r, t, k) => r.rows.slice(0, t).reduce((a, x) => a + x[k], 0);
  /** 요청이 지나가는 길 */
  function road(r, s, { how, n, cpu }) {
    const t = now(s), live = t > 0 && t < LEN, row = t ? r.rows[Math.min(t, LEN) - 1] : null, full = live && row.lost > 0, k = row ? row.srv : n, q = row ? row.line : 0;
    return `<div class="road"><div class="box web"><b>웹 서버</b><small>주문을 저장하고 카드를 부탁해요</small></div>
      <div class="mid">${how === "queue" ? `<div class="queue"><b>SQS 큐</b><div class="slips" aria-hidden="true">${"<i></i>".repeat(Math.min(12, Math.ceil(q / 12)))}</div><small>${q ? `${q}건이 기다려요` : "비어 있어요"}</small></div>` : `<div class="wire ${full ? "no" : ""}"><span>${full ? `${NO} 거절` : how === "again" ? "거절되면 1분 뒤 한 번 더" : "바로 부르기"}</span></div>`}</div>
      <div class="box card"><b>카드 서버 ${k}대</b><div class="servers" aria-hidden="true">${"<i></i>".repeat(k)}</div><small>1분에 ${k * PER}장${cpu ? " · CPU 10%" : ""}</small></div></div>`;
  }
  const count = (r, s, how) => { const t = now(s); return `<dl class="count"><div><dt>나온 카드</dt><dd>${at(r, t, "made")}장</dd></div><div class="${at(r, t, "lost") ? "no" : ""}"><dt>빠진 카드</dt><dd>${at(r, t, "lost")}장</dd></div>${how === "queue" ? `<div class="${s.ran && r.late ? "late" : ""}"><dt>차를 놓친 카드</dt><dd>${s.ran ? `${r.late}장` : "–"}</dd></div>` : ""}</dl>`; };
  const pick = (act, list, on, off) => `<div class="pick">${list.map(([k, t, d]) => `<button type="button" class="do" data-act="${act}" data-arg="${k}" aria-pressed="${on === k}" ${off ? "disabled" : ""}>${t}${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>`;
  const step = (s, busy) => `<div class="step"><span>카드 서버</span><button type="button" class="do" data-act="less" aria-label="서버 한 대 줄이기" ${s.n < 2 || busy ? "disabled" : ""}>−</button><b>${s.n}대</b><button type="button" class="do" data-act="more" aria-label="서버 한 대 늘리기" ${s.n >= MAX || busy ? "disabled" : ""}>+</button></div>`;
  const go = (t, off) => `<button type="button" class="do main go" data-act="run" ${off ? "disabled" : ""}>${t}</button>`;
  const HOW = [["drop", "지금처럼 두기", "거절되면 그대로 끝나요"], ["again", "한 번 더 보내기", "거절되면 1분 뒤에 다시 보내요"], ["queue", "사이에 큐 두기", "쌓아 두고 차례로 꺼내요"]];
  const still = s => { s.t = 0; s.ran = false; };
  const knobs = {
    how: (s, k) => { if (s.how === k) return false; s.how = k; still(s); },
    more: s => { if (s.n >= MAX) return false; s.n++; still(s); },
    less: s => { if (s.n < 2) return false; s.n--; still(s); }
  };

  /* ── 4장면: 바로 부를 일과 큐에 넣을 일 ── */
  const JOB = {
    area: ["배송되는 주소인지 확인", "결제 단추를 켤지 정해요", true],
    left: ["남은 꽃다발 수 확인", "몇 개까지 담을지 정해요", true],
    mail: ["주문 확인 메일 보내기", "메일이 나가는 데 30초쯤 걸려요", false]
  };
  const right = s => Object.keys(JOB).every(k => s[k] === (JOB[k][2] ? "call" : "queue"));
  const jobs = (s, where) => Object.entries(JOB).filter(([k]) => s[k] === where).map(([k, [t, d]]) => `<button type="button" class="job" data-k="j${k}" data-drag="${k}"><b>${t}</b><small>${d}</small></button>`).join("") || '<p class="none">비어 있어요</p>';
  const spin = '<em class="spin">답을 기다리는 중…</em>';
  const screen = s => `<figure class="phone"><figcaption>손님이 보는 주문 화면</figcaption><div>
      <p><span>받는 주소</span>${s.area === "call" ? "<b>배송돼요</b>" : spin}</p>
      <p><span>남은 꽃다발</span>${s.left === "call" ? "<b>12개</b>" : spin}</p>
      <p class="pay ${s.area === "call" && s.left === "call" ? "on" : ""}">결제하기</p>
      <p><span>결제한 뒤</span>${s.mail === "queue" ? "<b>주문이 끝났어요</b>" : '<em class="spin">메일을 보내는 30초 동안 멈춰 있어요</em>'}</p></div></figure>`;

  Lab.start({
    key: "saa-10-rush.v1",
    title: "새벽 두 시까지 다시 보낸 카드",
    label: "꽃집의 서버들 · 시간과 숫자는 가상 값",
    bye: "<b>여기까지 했어요.</b> 방송 날에도 카드가 빠지지 않았어요. 그런데 며칠 뒤, 꽃다발을 두 개 받았다는 손님이 나타나요.",
    after: [["saa-10-twice", "다음 실습: 꽃다발이 두 개 왔어요"]],
    notes: [
      { on: "eve", t: "직접 부르기의 약한 점", b: "부르는 쪽은 받는 쪽이 지금 받을 수 있어야 일을 넘길 수 있어요. 받는 쪽이 바쁘거나 꺼져 있으면 그 요청은 거절돼요." },
      { on: "triple", t: "Amazon SQS", b: "메시지를 쌓아 두는 큐 서비스예요. 보내는 쪽은 넣고 바로 다음 일을 하고, 받는 쪽은 자기 속도로 꺼내 가요. 메시지는 처리가 끝난 뒤에 지워요. SQS는 Simple Queue Service의 줄임말이에요." },
      { on: "triple", t: "느슨한 결합", b: "서버끼리 직접 부르지 않고 사이에 큐 같은 것을 두는 설계예요. 한쪽이 느리거나 꺼져도 다른 쪽은 계속 일해요." },
      { on: "scale", t: "서버 한 대당 밀린 수", b: "큐에 밀린 수를 켜져 있는 서버 수로 나눈 값이에요. 목표는 ‘기다려도 되는 시간 ÷ 한 건에 걸리는 시간’으로 정해요. 20분까지 기다려도 되고 한 건에 10초면 120건이에요. 서버가 켜지는 시간이 있으면 더 작게 잡아요." },
      { on: "scale", t: "CPU 사용률로 늘리는 일", b: "계산이 많은 일이면 CPU 사용률을 보고 늘려도 잘 맞아요. 다른 곳의 답을 기다리는 일은 아무리 밀려도 CPU가 낮아서 맞지 않아요." },
      { on: "scale", t: "큐에 밀린 수만 보면", b: "그 수만 보고도 서버를 늘릴 수 있어요. 다만 지금 몇 대가 켜져 있는지를 빼고 세기 때문에 필요한 것보다 많이 늘릴 수 있어요." },
      { on: "apart", t: "큐가 안 맞는 일", b: "큐에 넣으면 ‘넣었다’는 답만 바로 와요. 일의 결과가 바로 있어야 다음으로 갈 수 있는 일은 직접 불러요." },
      { on: "eve", t: "이 모형의 단순화", b: "주문 수, 한 장에 걸리는 시간, 서버가 켜지는 시간은 가상 값이에요. 시간은 1분 단위로만 세고, 한 서버가 한 번에 한 장만 만든다고 봤어요. 다시 보내는 횟수는 한 번으로 정했어요." }
    ],
    act: { tick: (s, v) => { s.t = v; if (v >= LEN) s.ran = true; } },
    scenes: [
      {
        id: "eve", nav: "어제 저녁", title: "카드 48장은 왜 안 나왔을까요?",
        ctx: "온라인 꽃집의 개발자로 일한 첫 주예요",
        text: s => says("수아", "주문 담당", "어제 저녁 방송에 우리 꽃집이 잠깐 나왔어요. 주문이 몰렸는데, 결제가 끝난 주문 가운데 48건은 카드가 안 나왔어요. 주문 목록을 보면서 새벽 두 시까지 하나씩 다시 보냈지만, 배송 차는 이미 떠나서 48분이 꽃을 하루 늦게 받으셨어요. 내일 방송에 또 나오는데, 왜 빠졌는지 알 수 있을까요?") +
          "<p>손님이 글을 남기고 결제하면 <b>웹 서버</b>가 주문을 저장하고 <b>카드 서버</b>에 카드를 부탁해요. 카드 서버는 글을 인쇄소에 보내고 다 찍었다는 답을 기다려요. 인쇄소는 서버 한 대에서 한 번에 한 장만 받아요. 한 장에 10초라서 <b>1분에 6장</b>이에요. 카드가 나온 꽃다발은 밤 8시 30분 배송 차에 실어요.</p>" +
          (s.ran ? "" : "<p>카드 서버는 한 대예요. 어제 가장 몰린 1분에는 24건이 왔어요. 그 1분에 무슨 일이 있었을까요?</p>" + `<div class="opts">${[["line", "24건이 줄을 서서 차례로 나왔다"], ["six", "6장만 나오고 18건은 거절됐다"], ["all", "서버가 더 빨리 일해서 다 나왔다"]].map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`),
        init: () => ({ t: 0, ran: false, guess: null }),
        act: { guess: (s, k) => { if (s.guess === k) return false; s.guess = k; }, run: s => { if (!s.guess) return false; still(s); return { play: ["tick", 0, LEN, 3600] }; } },
        goals: s => [["예상을 고르고 어제 저녁을 다시 본다", s.ran]],
        tell: s => s.ran ? [s.guess === "six" ? "ok" : "", s.guess === "six" ? "예상대로 6장만 나오고 나머지는 거절됐어요" : "예상과 달랐어요 — 6장만 나오고 나머지는 거절됐어요", "몰린 4분 동안 72건이 왔는데 24장만 나왔어요. 주문은 저장돼 있어도, 거절된 <b>카드 요청</b>은 어디에도 남지 않아요. 우리 카드 서버는 만드는 중에 온 요청을 바로 거절하거든요. 서버 안에 쌓아 두게 고칠 수도 있지만, 그러면 서버가 꺼질 때 쌓인 것도 함께 사라져요."] : null,
        board: (s, { busy }) => { const o = { m: 1, how: "drop", n: 1 }, r = run(o); return `<div class="set">${go(s.guess ? "어제 저녁 다시 보기" : "먼저 예상을 골라 주세요", !s.guess || busy)}</div>` + road(r, s, o) + chart(r, now(s), { len: 14, step: 5 }) + count(r, s, "drop"); },
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 단추가 켜져요.", "예상을 하나 고르고 ‘어제 저녁 다시 보기’를 누르세요."],
        next: "내일 저녁 준비하기"
      },
      {
        id: "triple", nav: "내일은 세 배", title: "내일은 세 배로 몰려요",
        ctx: "빠진 까닭을 알았어요. 내일 저녁까지 고쳐야 해요",
        text: says("수아", "주문 담당", "방송국에서 내일은 몰리는 몇 분 동안 어제의 세 배가 올 거래요. 어제처럼 빠지면 이번에는 190건이 넘어요. 제가 찾아서 다시 보낼 때쯤이면 배송 차는 또 떠난 뒤예요.") +
          "<p>예산으로는 카드 서버를 여섯 대까지 켤 수 있어요. <b>서버 수</b>와 <b>카드 서버가 바쁠 때 할 일</b>을 정하고, 내일 저녁을 미리 돌려 보세요.</p>" +
          word("큐", "일감을 차례로 쌓아 두는 줄이에요. AWS에서는 <b>Amazon SQS</b>(Simple Queue Service)로 만들어요. 웹 서버는 넣기만 하고, 카드 서버가 손이 빌 때 꺼내 가요."),
        init: () => ({ t: 0, ran: false, how: "drop", n: 1 }),
        act: { ...knobs, run: s => { still(s); return { play: ["tick", 0, LEN, 3600] }; } },
        goals: s => [["세 배로 몰려도 빠지는 카드가 0장이다", s.ran && run({ m: 3, ...s }).lost === 0]],
        tell: s => {
          if (!s.ran) return null;
          const r = run({ m: 3, how: s.how, n: s.n });
          if (!r.lost) return ["ok", "빠진 카드가 0장이에요", `한꺼번에 온 요청이 큐에 쌓였다가 카드 서버가 꺼내는 만큼 줄었어요.${s.n === 1 ? " 서버는 한 대 그대로인데도요." : " 서버를 한 대로 줄여도 빠지지 않아요."} 저장해 둔 주문을 몇 분마다 훑어 다시 보내는 방법도 있지만, 어느 것을 보냈고 어느 것이 끝났는지 직접 챙겨야 해요. 큐는 그 일을 맡아 줘요.`];
          return s.how === "drop" ? ["no", `서버 ${s.n}대로는 ${r.lost}장이 빠졌어요`, `가장 몰린 1분에 72건이 와요. ${s.n}대가 그 1분에 만드는 것은 ${s.n * PER}장이에요.${s.n === MAX ? " 예산을 다 써도 모자라요." : ""}`]
            : ["no", `다시 보내도 ${r.lost}장이 빠졌어요`, "1분 뒤에도 여전히 몰려 있어서, 이 요청들은 두 번 다 거절됐어요. 될 때까지 다시 보내려면, 못 보낸 것을 <b>어딘가 쌓아 두고</b> 차례로 꺼내야 해요."];
        },
        board: (s, { busy }) => { const o = { m: 3, how: s.how, n: s.n }, r = run(o); return `<div class="set"><p>카드 서버가 바쁠 때</p>${pick("how", HOW, s.how, busy)}${step(s, busy)}${go("내일 저녁 돌려 보기", busy)}</div>` + road(r, s, o) + chart(r, now(s), { line: s.how === "queue" }) + count(r, s, s.how); },
        hint: ["서버를 여섯 대로 늘려도 1분에 36장이에요. 못 받은 요청이 남아 있을 곳이 필요해요.", "‘사이에 큐 두기’를 고르고 ‘내일 저녁 돌려 보기’를 누르세요."],
        next: "배송 차 시간에 맞는지 보기"
      },
      {
        id: "scale", nav: "늦은 답", title: "빠지지는 않는데 늦어요",
        ctx: "웹 서버와 카드 서버 사이에 큐를 두었어요",
        text: s => says("수아", "주문 담당", "안 빠지는 건 정말 좋아요. 그런데 카드 서버가 한 대면 8시 40분에야 다 나와요. 배송 차는 8시 30분에 떠나니까, 늦게 나온 60장은 또 하루 늦게 가요.") +
          "<p>여섯 대를 늘 켜 두면 안 몰리는 날에도 돈이 나가요. 방송 날만 손으로 켜 둘 수도 있지만, 예고 없이 몰리는 날에는 늦어요. 밀릴 때만 늘리도록 <b>무엇을 보고 늘릴지</b> 정해 보세요.</p>" +
          word("Auto Scaling 그룹", "정해 둔 숫자를 보고 서버를 늘리고 줄여 주는 기능이에요. 새 서버는 켜지는 데 3분이 걸려요.") +
          word("CPU 사용률", "서버가 계산하느라 바쁜 정도예요. 카드 서버는 인쇄소의 답을 기다리는 시간이 대부분이라 10%쯤이에요."),
        init: () => ({ t: 0, ran: false, by: null, goal: 200 }),
        act: {
          by: (s, k) => { if (s.by === k) return false; s.by = k; still(s); },
          goal: (s, v) => { if (s.goal === v) return false; s.goal = v; still(s); },
          run: s => { if (!s.by) return false; still(s); return { play: ["tick", 0, LEN, 3600] }; }
        },
        goals: s => [["차가 떠나는 8시 30분까지 카드가 모두 나온다", s.ran && !run(plan(s)).late]],
        tell: s => {
          if (!s.ran) return null;
          const r = run(plan(s));
          if (s.by === "cpu") return ["no", "서버가 한 대도 안 늘었어요", "밀린 주문이 가장 많을 때도 카드 서버의 CPU는 10%였어요. 인쇄소를 기다리는 일이라 <b>CPU만 보면 한가해 보여요</b>."];
          return r.late ? ["no", `카드 ${r.late}장이 배송 차를 놓쳤어요`, `한 대당 ${s.goal}건까지는 그냥 두기로 해서 서버가 ${r.top > 1 ? `${r.top}대까지만 늘었어요` : "한 대도 안 늘었어요"}. 마지막 카드는 8시 ${r.end}분에야 나왔고, 차는 8시 30분에 떠났어요. <b>더 일찍, 더 많이</b> 켜지려면 이 숫자를 어느 쪽으로 옮겨야 할까요?`]
            : ["ok", `8시 ${r.end}분까지 카드가 모두 나왔어요`, `밀리자 ${r.top}대까지 늘었다가, 줄어든 만큼 다시 꺼졌어요. 한 대가 ${s.goal}건을 만드는 데는 ${Math.round(s.goal / PER)}분쯤 걸려요. 켜지는 데 3분이 걸리고, 줄어들면 서버도 먼저 꺼지니 남은 시간보다 <b>넉넉히 작게</b> 잡아요. 너무 작게 잡으면 서버를 더 많이 켜서 돈이 더 들고요.`];
        },
        board: (s, { busy }) => { const r = run(plan(s)); return `<div class="set tight"><p>서버를 늘리는 기준</p>${pick("by", [["cpu", "CPU 사용률", "평균 50%를 넘으면 늘려요"], ["line", "서버 한 대당 밀린 주문", "정한 수를 넘으면 늘려요"]], s.by, busy)}${s.by === "line" ? `<label class="dial"><span>한 대당 <b>${s.goal}건</b>까지는 그대로 두기</span><input type="range" min="10" max="200" step="10" value="${s.goal}" data-act="goal" aria-label="서버 한 대당 밀려도 되는 주문 수" aria-valuetext="${s.goal}건" ${busy ? "disabled" : ""}></label>` : ""}${go(s.by ? "내일 저녁 돌려 보기" : "먼저 기준을 골라 주세요", busy || !s.by)}</div>` + road(r, s, { how: "queue", n: 1, cpu: true }) + chart(r, now(s), { line: true, srv: true }) + count(r, s, "queue"); },
        hint: ["밀린 주문이 늘 때 함께 커지는 숫자는 어느 쪽인가요?", "‘서버 한 대당 밀린 주문’을 고르고 막대를 60건으로 낮춰 돌려 보세요."],
        next: "방송이 끝나고, 도윤 님의 제안"
      },
      {
        id: "apart", drag: true, nav: "전부 큐로?", title: "다른 일도 모두 큐에 넣을까요?",
        ctx: "방송 날, 카드는 한 장도 빠지지 않았어요",
        text: says("도윤", "함께 일하는 개발자", "큐가 이렇게 좋을 줄 몰랐어요. 웹 서버가 다른 서버에 부탁하는 일이 셋 더 있는데, 그것도 모두 큐로 바꿔 봤어요. 그랬더니 시험해 보는 화면에서 결제 단추가 안 켜져요.") +
          "<p>큐에 넣으면 웹 서버는 <b>넣었다는 답</b>만 바로 받아요. 일의 결과는 나중에 나오고, 웹 서버에 저절로 돌아오지 않아요. 일마다 맞는 쪽으로 옮겨 보세요.</p>",
        init: () => ({ area: "queue", left: "queue", mail: "queue", moved: null }),
        act: { drop: (s, [k, where]) => { if (!JOB[k] || s[k] === where) return false; s[k] = where; s.moved = k; } },
        goals: s => [["결제 단추가 켜진다", s.area === "call" && s.left === "call"], ["결제한 손님이 메일 때문에 기다리지 않는다", s.mail === "queue"]],
        tell: s => !s.moved ? null : right(s) ? ["ok", "손님이 기다리는 일만 바로 불러요", "주소와 남은 수는 답이 있어야 손님이 다음으로 가요. 메일은 조금 늦게 가도 괜찮으니 큐에 넣고 손님을 먼저 보내요."]
          : s.mail === "call" && s.area === "call" && s.left === "call" ? ["no", "손님이 메일 때문에 30초를 기다려요", "메일 서버가 답할 때까지 웹 서버도 손님도 멈춰 있어요. 메일이 나갔는지는 손님이 지금 알 필요가 없어요."]
          : ["no", "아직 결제 단추가 안 켜져요", "손님 화면에서 ‘답을 기다리는 중’인 것이 남아 있어요. 그 답이 있어야 결제로 넘어가요." + (s.mail === "call" ? " 메일을 바로 부르기로 옮긴 것도 결제한 뒤에 손님을 기다리게 해요." : "")],
        board: s => `<div class="sort">${screen(s)}<div class="bins"><section data-drop="call"><h3>바로 부르기</h3><p>답이 올 때까지 기다려요</p>${jobs(s, "call")}</section><section data-drop="queue"><h3>큐에 넣기</h3><p>넣고 바로 다음으로 가요</p>${jobs(s, "queue")}</section></div></div>`,
        hint: ["손님 화면에서 무엇이 답을 기다리고 있는지 보세요.", "‘배송되는 주소인지 확인’과 ‘남은 꽃다발 수 확인’을 ‘바로 부르기’로 옮기세요."],
        next: "수아 님의 질문"
      },
      {
        id: "say", nav: "내 말로", title: "큐는 없어도 되지 않을까요?",
        ctx: "방송이 끝난 다음 날, 다음 방송이 한 달 뒤로 잡혔어요",
        text: says("수아", "주문 담당", "예산으로 카드 서버를 여섯 대까지 켤 수 있다면서요. 다음 방송 날에는 저녁 내내 여섯 대를 켜 두면, 큐는 없어도 되지 않아요?"),
        say: {
          ask: "방송 날에 본 것을 떠올려서 수아 님에게 답해 보세요.",
          checks: ["여섯 대보다 더 몰리면 그 순간의 요청은 거절돼요", "큐는 못 받은 요청을 남겨 두었다가 차례로 줘요", "서버 수는 <b>얼마나 빨리</b> 끝나는지를 바꿔요"],
          answer: "“여섯 대가 1분에 만드는 것은 36장이에요. 그보다 많이 오면 넘친 요청은 거절되고, 또 손으로 찾아야 해요. 큐가 있으면 넘친 요청이 남아 있다가 차례로 처리돼요. 그래서 안 빠지게 하는 건 큐고, 서버 수는 얼마나 빨리 끝나는지를 정해요.”"
        },
        init: () => ({ t: 0, ran: false, how: "drop", n: 6, m: 2 }),
        act: { ...knobs, m: (s, v) => { if (s.m === v) return false; s.m = v; still(s); }, run: s => { still(s); return { play: ["tick", 0, LEN, 3000] }; } },
        board: (s, { busy }) => { const o = { m: s.m, how: s.how, n: s.n }, r = run(o); return `<p class="free">몰리는 정도까지 바꿔 보며 내 답을 확인해 보세요.</p><div class="set"><label class="dial"><span>방송 날 몰리는 정도 <b>첫날의 ${s.m}배</b></span><input type="range" min="1" max="3" value="${s.m}" data-act="m" aria-label="몰리는 정도" aria-valuetext="${s.m}배" ${busy ? "disabled" : ""}></label>${pick("how", HOW, s.how, busy)}${step(s, busy)}${go("돌려 보기", busy)}</div>` + road(r, s, o) + chart(r, now(s), { line: s.how === "queue" }) + count(r, s, s.how); }
      }
    ]
  });
  function plan(s) { return { m: 3, how: "queue", n: 1, goal: s.by === "line" ? s.goal : 0 }; }
})();
