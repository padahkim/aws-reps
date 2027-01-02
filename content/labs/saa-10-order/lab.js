/* 섹션 10 · 실습 4 — 표준 큐와 FIFO 큐, 무엇끼리 줄을 세우나.
   이야기: 취소하고 환불까지 받은 손님에게 꽃이 갔다. 긴 카드를 만드는 사이에 다른 서버가 취소를 먼저 끝냈다.
   시간은 초다. 배송 차가 떠나기 2분 전(8시 28분)에 메시지 여덟 개가 남아 있다.
   동작의 근거: SQS 개발자 안내서 FIFO-queues-understanding-logic · standard-queues · quotas-messages */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;
  const LEFT = 120;

  /* ── 모형 ── [주문 번호, 종류, 걸리는 초] 큐에 들어온 순서 */
  const MSG = [[2730, "make", 50], [2730, "cancel", 5], [2731, "make", 10], [2732, "make", 40], [2732, "edit", 10], [2733, "make", 20], [2734, "make", 10], [2735, "make", 20]];
  const KIND = { make: "주문", cancel: "취소", edit: "글 고침" };
  /** line: 줄을 세우는 기준. none(표준 큐) · all(전부 한 줄) · order(주문 번호마다) · each(메시지마다) */
  function run(line, n) {
    const key = (m, i) => line === "all" ? "all" : line === "order" ? m[0] : i, rest = MSG.map((m, i) => ({ m, i })), free = Array(n).fill(0), busy = {}, out = [];
    for (let t = 0; rest.length;) {
      for (let k = 0; k < n; k++) {
        if (free[k] > t) continue;
        // FIFO 는 같은 줄의 앞 메시지가 끝나기 전에는 뒤 메시지를 내주지 않는다
        const at = rest.findIndex(x => !(busy[key(x.m, x.i)] > t));
        if (at < 0) continue;
        const [x] = rest.splice(at, 1);
        out.push({ ...x, k, from: t, to: t + x.m[2] });
        free[k] = busy[key(x.m, x.i)] = t + x.m[2];
      }
      const next = [...free, ...Object.values(busy)].filter(v => v > t);
      if (next.length) t = Math.min(...next);
    }
    const end = i => out.find(x => x.i === i).to;
    return { out, end: Math.max(...out.map(x => x.to)), cancel: end(1) > end(0), edit: end(4) > end(3) };
  }

  /* ── 그리기 ── */
  const pc = (t, span) => (t / span * 100).toFixed(2);
  const ticks = (list, span, van) => `<div class="lane axis"><b></b><div>${list.map(([t, name]) => `<span style="left:${pc(t, span)}%">${name}</span>`).join("")}</div></div>${van ? `<div class="lane van"><b></b><div><u style="left:${pc(van, span)}%"></u></div></div>` : ""}`;
  function gantt(r, n, span = 180) {
    return `<div class="lanes">${Array.from({ length: n }, (_, k) => `<div class="lane"><b>카드 서버 ${"ABC"[k]}</b><div>${r.out.filter(x => x.k === k).map(x => `<i class="${x.m[1]}${x.to - x.from < 15 ? " tiny" : x.to - x.from < 30 ? " mini" : ""}" style="left:${pc(x.from, span)}%;width:${pc(x.to - x.from, span)}%"><span>${x.to - x.from >= 20 ? `${x.m[0]} ${KIND[x.m[1]]}` : x.to - x.from >= 10 ? x.m[1] === "edit" ? "고침" : x.m[0] : ""}</span></i>`).join("")}</div></div>`).join("")}<p class="legend"><i class="make"></i>주문<i class="cancel"></i>취소<i class="edit"></i>글 고침</p>${ticks([[0, "8시 28분"], [60, "29분"], [120, "30분 배송 차"]], span, LEFT)}</div>`;
  }
  const verdict = r => `<ul class="ends"><li class="${r.cancel ? "ok" : "no"}">${r.cancel ? OK : NO}<span><b>2730번</b> ${r.cancel ? "카드가 나온 뒤에 취소를 처리해서 꽃을 뺐어요" : "취소를 먼저 처리해서 꽃이 그대로 나가요"}</span></li><li class="${r.edit ? "ok" : "no"}">${r.edit ? OK : NO}<span><b>2732번</b> ${r.edit ? "고친 글이 나중에 나와서 새 카드를 써요" : "옛 글이 나중에 나와서 옛 카드를 써요"}</span></li><li class="${r.end <= LEFT ? "ok" : "no"}">${r.end <= LEFT ? OK : NO}<span><b>마지막 카드</b> ${r.end <= LEFT ? `8시 ${28 + Math.floor(r.end / 60)}분${r.end % 60 ? ` ${r.end % 60}초` : ""}에 끝나 차에 실어요` : `차가 떠난 뒤 ${r.end - LEFT}초가 지나서 끝나요`}</span></li></ul>`;
  const slips = `<ol class="slips" aria-label="큐에 남은 메시지">${MSG.map(([o, k, t]) => `<li class="${k}"><b>${o}</b>${KIND[k]} ${t}초</li>`).join("")}</ol>`;
  const pick = (act, list, on) => `<div class="pick p${list.length}">${list.map(([k, t, d]) => `<button type="button" class="do" data-act="${act}" data-arg="${k}" aria-pressed="${on === k}">${t}${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>`;
  const step = s => `<div class="step"><span>카드 서버</span><button type="button" class="do" data-act="less" aria-label="서버 한 대 줄이기" ${s.n < 2 ? "disabled" : ""}>−</button><b>${s.n}대</b><button type="button" class="do" data-act="more" aria-label="서버 한 대 늘리기" ${s.n > 2 ? "disabled" : ""}>+</button></div>`;
  const LINE = [["all", "전부 한 줄로", "모두 같은 이름"], ["order", "주문 번호마다", "번호가 줄의 이름"], ["each", "메시지마다 따로", "저마다 다른 이름"]];
  const lineOf = s => s.q === "std" ? "none" : s.by;
  const setBoard = s => { const r = s.q === "fifo" && !s.by ? null : run(lineOf(s), s.n); return `<div class="set"><p>큐의 종류</p>${pick("q", [["std", "표준 큐", "꺼낼 수 있는 것을 바로 줘요"], ["fifo", "FIFO 큐", "같은 줄에서는 앞이 끝나야 다음을 줘요"]], s.q)}${s.q === "fifo" ? `<p>무엇끼리 한 줄에 세울까요?</p>${pick("by", LINE, s.by)}` : ""}${step(s)}</div><p class="cap"><b>큐에 남은 메시지</b><span>왼쪽이 먼저 들어왔어요</span></p>${slips}` + (r ? gantt(r, s.n) + verdict(r) : '<p class="wait">줄을 세우는 기준을 고르면 결과가 보여요</p>'); };
  const knobs = {
    q: (s, k) => { if (s.q === k) return false; s.q = k; s.did = true; },
    by: (s, k) => { if (s.by === k) return false; s.by = k; s.did = true; },
    more: s => { if (s.n > 2) return false; s.n++; s.did = true; },
    less: s => { if (s.n < 2) return false; s.n--; s.did = true; }
  };

  /* ── 3장면: 줄이 필요한 일 ── [이름, 사정, 메시지, 표준 큐에서 섞인 순서, 결과] */
  const WORK = {
    price: ["꽃다발 가격 바꾸기", "큐를 거쳐 홈페이지에 반영돼요. 잘못 적으면 몇 초 만에 또 바꿔요", ["3만 원", "2만 원", "2만 5천 원"], [1, 2, 0], list => `홈페이지 가격은 <b>${list[2]}</b>`],
    click: ["눌러 본 횟수 세기", "방송 날에는 1초에 5,000건", ["장미", "튤립", "장미"], [2, 0, 1], () => "장미 <b>2번</b>, 튤립 <b>1번</b>"],
    photo: ["꽃 사진 작게 만들기", "새 꽃이 들어올 때마다", ["1번 사진", "2번 사진", "3번 사진"], [2, 1, 0], () => "작은 사진 <b>3장</b>"]
  };
  /** 그 큐에서 생긴 일: [괜찮나, 한마디] */
  const after = (k, q) => k === "price" ? q === "fifo" ? [true, "마지막에 정한 값이에요"] : [false, "2만 5천 원이어야 해요"]
    : k === "click" ? q === "fifo" ? [false, "1초에 2,000건은 못 받아요"] : [true, "섞여도 같아요"] : [true, q === "fifo" ? "앞 사진을 기다렸다 만들어요" : "섞여도 같아요"];
  const works = s => `<ul class="works">${Object.entries(WORK).map(([k, [name, note, msg, mix, res]]) => { const now = s[k] === "std" ? mix.map(i => msg[i]) : msg, [good, word2] = after(k, s[k]), set = !!s[k]; return `<li><div class="w"><b>${name}</b><small>${note}</small></div><div><small class="cap2">${set ? "처리한 순서" : "들어온 순서"}</small><ol>${now.map(x => `<li>${x}</li>`).join("")}</ol></div>${set ? `<p class="${good ? "" : "no"}">${res(now)}<small>${good ? OK : NO}${word2}</small></p>` : `<p class="yet">큐를 고르면 결과가 보여요</p>`}<div class="two">${[["std", "표준"], ["fifo", "FIFO"]].map(([q, t]) => `<button type="button" class="do" data-act="set" data-arg="${k}:${q}" aria-pressed="${s[k] === q}" aria-label="${name}: ${t} 큐">${t}</button>`).join("")}</div></li>`; }).join("")}</ul>`;

  /* ── 1장면의 기록 ── */
  function log(t) {
    const span = 90, seg = (from, to, cls, text) => from >= t ? "" : `<i class="${cls}" style="left:${pc(from, span)}%;width:${pc(Math.min(to, t) - from, span)}%"><span>${text}</span></i>`;
    return `<div class="lanes"><div class="lane"><b>큐</b><div class="q">${`<em style="left:0">2690 주문</em>`}${t >= 10 ? `<em style="left:${pc(10, span)}%" class="late">2690 취소</em>` : ""}</div></div>
      <div class="lane"><b>카드 서버 A</b><div>${seg(0, 50, "make o2690", t >= 30 ? "긴 카드 만드는 중" : "")}${t >= 50 ? `<em class="done" style="left:${pc(50, span)}%">카드 나옴</em>` : ""}</div></div>
      <div class="lane"><b>카드 서버 B</b><div>${seg(10, 15, "cancel", "")}${t >= 15 ? `<em class="none" style="left:${pc(15, span)}%">뺄 카드가 아직 없어서 끝</em>` : ""}</div></div>
      ${ticks([[0, "0초"], [30, "30초"], [60, "1분"]], span)}<div class="lane now"><b></b><div><u style="left:${pc(t, span)}%"></u></div></div></div>`;
  }

  Lab.start({
    key: "saa-10-order.v1",
    title: "취소했는데 꽃이 왔어요",
    label: "카드 서버들이 메시지를 처리한 시간",
    bye: "<b>섹션 10의 실습을 모두 마쳤어요.</b> 네 번에 걸쳐 고친 것을 한눈에 다시 보고, 실습에서 못 다룬 서비스도 만나 보세요.",
    after: [["saa-10-overview", "SQS와 SNS 한눈에"]],
    notes: [
      { on: "log", t: "서버가 여럿이면 끝나는 순서가 달라요", b: "큐가 차례로 내줘도, 오래 걸리는 일은 뒤에 꺼낸 짧은 일보다 늦게 끝나요. 표준 큐는 내주는 순서도 되도록 지킬 뿐 가끔 바뀌어요." },
      { on: "line", t: "FIFO 큐", b: "먼저 들어온 것이 먼저 나가는 큐예요. 메시지를 넣을 때 줄의 이름인 <b>메시지 그룹 ID</b>를 꼭 붙여요. 같은 그룹에서는 앞의 것이 처리되기 전에 다음 것을 주지 않아요." },
      { on: "line", t: "같은 메시지를 다시 보내면", b: "FIFO 큐는 5분 안에 다시 들어온 같은 메시지를 걸러 줘요. 꺼낸 뒤 지우지 않은 메시지는 FIFO에서도 다시 보여요." },
      { on: "line", t: "FIFO 큐에 DLQ를 달면", b: "주문이 여러 번 실패해 DLQ로 빠지면, 그다음 취소가 먼저 처리돼요. 순서가 꼭 필요하면 DLQ를 달기 전에 이 점을 따져요." },
      { on: "line", t: "큐를 FIFO로 바꾸기", b: "이미 만든 표준 큐를 FIFO로 바꿀 수는 없어서 새로 만들어요. 앞에 주제가 있으면 주제도 FIFO로 만들어야 순서가 이어져요." },
      { on: "mix", t: "FIFO 큐의 처리량", b: "기본은 1초에 300번, 열 개씩 묶어 보내면 3,000건이에요. 더 높이는 설정도 있어요. 표준 큐는 거의 한도가 없어요." },
      { on: "log", t: "이 모형의 단순화", b: "서버가 메시지를 한 건씩만 꺼낸다고 그렸어요. 걸리는 시간과 주문 번호는 가상 값이에요." }
    ],
    scenes: [
      {
        id: "log", nav: "취소한 주문", title: "취소했는데 왜 꽃이 갔을까요?",
        ctx: "카드 서버가 세 대로 늘어난 뒤의 일이에요",
        text: s => says("수아", "주문 담당", "취소하고 환불까지 받은 손님께 꽃이 배달됐어요. 주문하고 10초 만에 취소하셨대요. 꽃값은 돌려드렸는데 꽃은 나갔으니 저희만 손해예요.") +
          "<p>웹 서버가 주제에 보낸 <b>주문</b>과 <b>취소</b>는 카드 큐에도 들어와요. 카드 서버는 주문을 꺼내면 꽃다발에 꽂을 축하 카드를 인쇄하고, 취소를 꺼내면 이미 인쇄한 카드를 찾아서 빼요. 카드가 없는 꽃다발은 보내지 않으니, 카드를 빼면 배송도 멈춰요. 취소한 2690번 주문은 카드에 적을 글이 길어서 인쇄에 50초가 걸렸어요.</p>" +
          (s.t ? "" : `<p>2690번 주문은 서버 A가 꺼내 인쇄하고 있었고, 10초 뒤에 온 취소는 서버 B가 꺼냈어요. B는 무엇을 했을까요?</p><div class="opts">${[["stop", "서버 A에게 멈추라고 했다"], ["pull", "인쇄한 카드를 찾아서 뺐다"], ["none", "뺄 카드가 아직 없어서 그냥 끝냈다"]].map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`),
        init: () => ({ t: 0, guess: null, max: 0 }),
        act: { guess: (s, k) => { if (s.guess === k) return false; s.guess = k; }, t: (s, v) => { if (!s.guess || s.t === v) return false; s.t = v; s.max = Math.max(s.max, v); } },
        goals: s => [["예상을 고르고 카드가 나올 때까지 지켜본다", s.max >= 50]],
        tell: s => s.t >= 50 ? [s.guess === "none" ? "ok" : "", s.guess === "none" ? "예상대로 취소가 먼저 끝나 버렸어요" : "예상과 달랐어요 — 취소가 먼저 끝나 버렸어요", "취소는 15초에 끝났는데 카드는 50초에야 나왔어요. 뺄 일이 이미 끝난 뒤라 꽃이 그대로 나갔어요. 취소를 남겨 두었다가 다시 꺼내거나 차에 싣기 직전에 확인해도 되지만, 글 고침까지 생기면 확인할 것이 계속 늘어요. <b>주문이 끝난 다음에 취소를 준다면</b> 그럴 필요가 없어요."]
          : s.t >= 15 ? ["", "서버 B는 15초에 취소를 끝냈어요", "그때는 인쇄한 카드가 없어서 뺄 것도 없었어요. 서버 A는 아직 만들고 있어요."] : s.t ? ["", "서버 A가 카드를 만들고 있어요", s.t >= 10 ? "10초에 취소가 들어왔고, 놀던 서버 B가 바로 꺼냈어요." : "아직 취소는 들어오지 않았어요."] : null,
        board: s => `<label class="dial"><span>${s.guess ? "" : "예상을 고르면 움직일 수 있어요 · "}주문을 꺼낸 뒤 <b>${s.t}초</b></span><input type="range" min="0" max="60" step="5" value="${s.t}" data-act="t" aria-label="지난 시간" aria-valuetext="${s.t}초" ${s.guess ? "" : "disabled"}></label>` + log(s.t),
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 시간 막대가 켜져요.", "예상을 하나 고르고 시간 막대를 50초 뒤로 끌어 보세요."],
        next: "차례를 지키게 하려면?"
      },
      {
        id: "line", nav: "줄 세우기", title: "순서도 지키고, 차도 놓치지 마세요",
        ctx: "카드를 다 인쇄한 다음에 카드 서버가 취소를 받아야 해요",
        text: says("수아", "주문 담당", "주문한 뒤 카드에 적을 글을 고쳤는데, 고치기 전 글이 적힌 카드를 받은 분도 계세요. 주문, 수정, 취소를 들어온 순서대로만 처리하면 돼요. 그렇다고 느려져서 8시 30분 배송 차를 놓치면 그것도 큰일이에요.") +
          "<p>어제 <b>8시 28분</b>, 배송 차가 떠나기 2분 전에 큐에 남아 있던 메시지(주문, 수정, 취소) 여덟 개로 시험해 볼게요. 큐 설정을 바꾸면 어느 서버가 언제 무엇을 하는지 그림에 바로 나와요. 서버는 세 대 그대로 두어도 돼요.</p>" +
          word("FIFO 큐", "지금까지 쓴 <b>표준 큐</b>는 순서를 꼭 지키지는 않아요. FIFO(First-In-First-Out) 큐는 먼저 들어온 것을 먼저 줘요. 큐 하나 안에서 메시지를 여러 줄로 나눌 수도 있어요. 넣을 때 <b>줄의 이름</b>(메시지 그룹 ID)을 붙이면, 이름이 같은 메시지는 <b>앞의 것을 다 처리해 지울 때까지</b> 다음 것을 어느 서버에도 안 줘요. 이름이 다르면 서로 기다리지 않아요."),
        init: () => ({ q: "std", by: null, n: 3, did: false }),
        act: knobs,
        goals: s => { const r = s.q === "fifo" && !s.by ? null : run(lineOf(s), s.n), sure = s.q === "fifo" && s.by !== "each"; return [["취소와 고침이 언제나 주문 다음에 처리된다", !!r && sure && r.cancel && r.edit], ["8시 30분까지 모두 끝난다", !!r && s.did && r.end <= LEFT]]; },
        tell: s => {
          if (!s.did || (s.q === "fifo" && !s.by)) return null;
          const r = run(lineOf(s), s.n), good = r.cancel && r.edit, quick = r.end <= LEFT;
          if (s.q === "std") return s.n === 1 ? ["no", "차례는 맞았는데 차를 놓쳐요", "한 대가 하나씩 처리하니 165초가 걸려요. 게다가 표준 큐는 <b>가끔 순서를 바꿔서</b> 주기도 해서, 늘 맞는다고 믿을 수도 없어요."]
            : ["no", "짧은 취소가 긴 주문보다 먼저 끝나요", "표준 큐는 앞의 일이 끝났는지 보지 않고 다음 것을 내줘요."];
          if (s.by === "each" && good) return ["no", "한 대라서 이번에만 맞았어요", "주문과 취소가 <b>서로 다른 줄</b>에 서서, 큐는 차례를 약속하지 않아요. 서버를 늘리면 바로 섞여요."];
          if (s.by === "each") return ["no", "FIFO인데도 순서가 안 지켜져요", "2730번의 주문과 취소가 <b>서로 다른 줄</b>에 섰어요. 차례는 같은 줄 안에서만 지켜요."];
          if (good && quick) return ["ok", "같은 주문끼리만 차례를 기다려요", `2730번 취소는 2730번 주문이 끝난 뒤에 나왔어요. 다른 번호는 기다리지 않으니 서버 ${s.n}대가 함께 일해요. 이미 만든 표준 큐는 FIFO로 못 바꿔서, FIFO 큐와 그 앞의 FIFO 주제를 새로 만들어 옮겨요.`];
          return s.by === "all" ? ["no", "차례는 맞았는데 차를 놓쳐요", `모두 한 줄이라 앞의 하나가 끝나야 다음을 줘요.${s.n > 1 ? ` 서버가 ${s.n}대여도 한 대만 일하고 나머지는 놀아요.` : ""} 2731번이 2730번을 기다릴 까닭이 있을까요?`]
            : ["no", "차례는 맞았는데 차를 놓쳐요", "서버가 한 대뿐이라 하나씩 처리해요. 줄이 나뉘어 있으니 서버를 늘리면 함께 일할 수 있어요."];
        },
        board: setBoard,
        hint: s => s.q === "std" ? ["앞의 일이 끝나기를 기다려 주는 큐가 필요해요.", "‘FIFO 큐’를 고르고 줄을 세우는 기준을 바꿔 보세요."] : ["서로 차례를 지켜야 하는 것은 어느 메시지끼리인가요?", "‘주문 번호마다’를 고르고 서버를 세 대로 두세요."],
        next: "도윤 님의 제안"
      },
      {
        id: "mix", nav: "전부 FIFO?", title: "다른 큐도 모두 FIFO로 만들까요?",
        ctx: "취소한 꽃이 가는 일이 없어졌어요",
        text: says("도윤", "함께 일하는 개발자", "FIFO가 순서도 지켜 주고 좋네요. 아래 세 가지 일에도 큐를 하나씩 만들 건데, 그것도 모두 FIFO로 하면 되겠죠?") +
          "<p>FIFO 큐는 기본으로 넣는 요청을 1초에 300번까지 받아요. 한 번에 메시지를 10건씩 묶어 넣으면 <b>3,000건</b>까지예요. 표준 큐는 거의 한도가 없는 대신 순서가 바뀔 수 있어요. 일마다 큐를 골라 결과를 보세요.</p>",
        init: () => ({ price: null, click: null, photo: null, did: false }),
        act: { set: (s, a) => { const [k, q] = a.split(":"); if (s[k] === q) return false; s[k] = q; s.did = true; } },
        goals: s => [["홈페이지에 마지막에 정한 가격이 남는다", s.price === "fifo"], ["방송 날에도 눌러 본 기록을 모두 받는다", s.click === "std"], ["큐 셋의 종류를 모두 고른다", !!(s.price && s.click && s.photo)]],
        tell: s => !s.did ? null : s.price === "std" ? ["no", "가격이 옛 값으로 돌아갈 수 있어요", "표준 큐에서는 2만 5천 원보다 3만 원이 늦게 처리될 수 있어요. 그러면 손님에게 옛 가격이 보여요."]
          : s.click === "fifo" ? ["no", "방송 날 눌러 본 기록이 넘쳐요", "순서가 바뀌어도 횟수는 같아요. 그런데도 줄을 세우느라 받을 수 있는 수가 줄었어요."]
          : !(s.price && s.click && s.photo) ? ["", "여기까지는 괜찮아요", "남은 일의 큐도 골라 보세요. 순서가 바뀌면 결과가 달라지는지 생각해 보면 돼요."]
          : ["ok", "순서가 바뀌면 틀리는 일은 가격뿐이에요", `횟수와 사진은 순서가 달라도 결과가 같아요.${s.photo === "fifo" ? " 사진도 줄을 세울 까닭은 없으니 표준으로 두면 더 빨라요." : ""} 표준 큐는 드물게 한 건을 두 번 세지만, 인기 있는 꽃을 보는 데는 괜찮아요. FIFO의 한도를 더 높이는 설정도 있지만 여기서는 필요가 없어요.`],
        board: works,
        hint: ["순서가 바뀌면 결과가 달라지는 일은 어느 것인가요?", "‘꽃다발 가격 바꾸기’는 FIFO, ‘눌러 본 횟수 세기’와 ‘꽃 사진 작게 만들기’는 표준으로 고르세요."],
        next: "수아 님의 질문"
      },
      {
        id: "say", nav: "내 말로", title: "그럼 이제 한 줄로 처리하나요?",
        ctx: "가게가 또 방송에 나와요. 그날은 주문이 몰려요",
        text: says("수아", "주문 담당", "카드 큐를 FIFO로 바꿨다면서요. 먼저 온 것부터 하나씩 처리하면, 방송 날에는 카드 다섯 장짜리 긴 글을 쓴 앞 손님 때문에 뒤 손님이 다 기다리는 것 아니에요?"),
        say: {
          ask: "누가 누구를 기다리는지 수아 님에게 설명해 보세요.",
          checks: ["차례는 <b>같은 주문 번호끼리만</b> 지켜요", "다른 번호의 주문은 여러 서버가 함께 처리해요", "전부 한 줄로 세웠다면 정말 다 기다렸을 거예요"],
          answer: "“줄을 주문 번호마다 따로 세웠어요. 그래서 2730번의 취소는 2730번 카드가 나올 때까지 기다리지만, 2731번은 기다리지 않아요. 다른 번호끼리는 서버 여러 대가 함께 만들어요. 모두 한 줄로 세웠다면 걱정하신 대로 됐을 거예요.”"
        },
        init: () => ({ q: "fifo", by: "all", n: 3, did: false }),
        act: knobs,
        board: s => `<p class="free">줄을 세우는 기준을 바꿔 보며 내 답을 확인해 보세요.</p>` + setBoard(s)
      }
    ]
  });
})();
