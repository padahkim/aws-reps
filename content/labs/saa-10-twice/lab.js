/* 섹션 10 · 실습 2 — 꺼낸 메시지를 언제 지우고, 얼마나 숨기고, 늘 실패하는 것은 어디로 보내나.
   이야기: 카드에 긴 글을 쓴 주문만 꽃다발이 두 개 갔다. 50초 걸리는 일이 기본 30초를 넘겨 큐에 다시 보였다.
   시간은 초다. 늦게 끝난 서버가 보낸 삭제도 먹는 것으로 그렸다(실제로는 안 먹을 수도 있다 — 개념 노트에 적음).
   동작의 근거: SQS 개발자 안내서 visibility-timeout · dead-letter-queues · dead-letter-queue-redrive, API DeleteMessage */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;

  /* ── 모형 ── 주문 하나가 큐에서 나가고 돌아오는 일을 센다. kill: 서버 A가 꺼지는 때. early: 꺼내자마자 지운다. */
  const LONG = 50, VAN = 1200;
  const DIAL = [[10, "10초"], [30, "30초"], [60, "1분"], [120, "2분"], [300, "5분"], [600, "10분"], [1200, "20분"], [3600, "1시간"], [43200, "12시간"]];
  function run({ vis, early, work = LONG, kill = null }) {
    const takes = [], free = { A: 0, B: 0 };
    let gone = Infinity;
    for (let at = 0; at < gone && takes.length < 6;) {
      const who = ["A", "B"].find(k => free[k] <= at && !(k === "A" && kill !== null && at >= kill));
      if (!who) { at = Math.min(...Object.values(free).filter(x => x > at)); continue; }
      const dead = who === "A" && kill !== null && kill < at + work, to = dead ? kill : at + work;
      takes.push({ who, from: at, to, done: !dead });
      free[who] = dead ? Infinity : to;
      if (early) gone = at; else if (!dead) gone = Math.min(gone, to);
      at += vis;
    }
    return { takes, gone, vis, early, kill, sets: takes.filter(x => x.done).length, first: Math.min(...takes.filter(x => x.done).map(x => x.to)) };
  }

  /* ── 그리기 ── */
  const sec = t => t >= 60 && t % 60 === 0 ? `${t / 60}분` : `${t}초`;
  /** 큐와 서버를 한 줄씩. span 은 가로 끝의 시각, t 는 지금(뒤는 아직 안 그린다). */
  function lanes(r, { span, t = span, marks, van, names = ["A", "B"] }) {
    const pc = x => (Math.min(x, span) / span * 100).toFixed(2), seg = (from, to, cls, text) => from >= t ? "" : `<i class="${cls}" style="left:${pc(from)}%;width:${(pc(Math.min(to, t)) - pc(from)).toFixed(2)}%">${Math.min(to, t) - from > span * .2 ? `<span>${text}</span>` : ""}</i>`;
    const q = [];
    if (r.early) q.push(seg(0, span, "gone", "지웠어요"));
    else {
      r.takes.forEach((x, i) => { const end = Math.min(r.gone, x.from + r.vis); q.push(seg(x.from, i < r.takes.length - 1 ? r.takes[i + 1].from : end, "hide", "숨겨짐")); if (i) q.push(`<b class="back" ${x.from > t ? "hidden" : ""} style="left:${pc(x.from)}%"></b>`); });
      if (r.gone < span) q.push(seg(r.gone, span, "gone", "지웠어요"));
    }
    const lane = (name, body, cls = "") => `<div class="lane ${cls}"><b>${name}</b><div>${body}</div></div>`;
    return `<div class="lanes">${lane("큐의 1207번", q.join(""), "q")}${names.map(k => lane(`카드 서버 ${k}`, r.takes.filter(x => x.who === k).map(x => seg(x.from, x.to, x.done ? "work" : "work dead", "만드는 중") + (x.done ? t >= x.to ? `<em class="set ${x.to > span * .8 ? "flip" : ""}" style="left:${pc(x.to)}%">카드 한 벌</em>` : "" : t >= x.to ? `<em class="off" style="left:${pc(x.to)}%">${NO}꺼짐</em>` : "")).join(""))).join("")}
      <div class="lane axis"><b></b><div>${marks.map(m => `<span style="left:${pc(m)}%">${sec(m)}</span>`).join("")}${van ? '<span class="van">배송 차 출발</span>' : ""}</div></div>${t < span ? `<div class="lane now"><b></b><div><u style="left:${pc(t)}%"></u></div></div>` : ""}</div>${r.takes.length > 1 && r.takes[1].from <= t ? '<p class="tip"><i></i>큐에 다시 보인 순간</p>' : ""}`;
  }
  const gift = n => `<p class="gift ${n === 1 ? "ok" : "no"}"><span aria-hidden="true">${n ? '<svg viewBox="0 0 24 30" width="26" height="32"><path d="M7 15h10l-3 14h-4Z" fill="#e7d9c0" stroke="#a98d5c"/><circle cx="7" cy="9" r="4.5" fill="#d9607f"/><circle cx="17" cy="9" r="4.5" fill="#e9a13b"/><circle cx="12" cy="6" r="4.5" fill="#b03a5b"/></svg>'.repeat(n) : ""}</span><b>손님이 받은 꽃다발 ${n}개</b></p>`;
  const pick = (act, list, on) => `<div class="pick">${list.map(([k, t, d]) => `<button type="button" class="do" data-act="${act}" data-arg="${k}" aria-pressed="${on === k}">${t}${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>`;
  const ask = (list, on) => `<div class="opts">${list.map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${on === k}">${t}</button>`).join("")}</div>`;
  const dial = s => `<label class="dial"><span>꺼낸 주문을 <b>${DIAL[s.v][1]}</b> 동안 숨기기${s.v === 1 ? " (처음 값)" : ""}</span><input type="range" min="0" max="${DIAL.length - 1}" value="${s.v}" data-act="v" aria-label="꺼낸 주문을 숨기는 시간" aria-valuetext="${DIAL[s.v][1]}"></label>`;
  const clock = t => { const m = 10 + Math.floor(t / 60), x = t % 60; return `8시 ${m}분${x ? ` ${x}초` : ""}`; };
  const night = (title, body) => `<section class="night"><h3>${title}</h3>${body}</section>`;

  /* ── 4·5장면: 늘 실패하는 주문 ── */
  const TRY = { 1311: ["1311번", "글에 이모지가 있어요", 99], 1320: ["1320번", "첫 서버가 밤에 꺼졌어요", 1], 1325: ["1325번", "보통 글이에요", 0] };
  const path = (id, max) => { const [, , bad] = TRY[id], n = max || Infinity; return { fails: Math.min(bad, n, 12), to: bad >= n ? "dlq" : bad > 12 ? "loop" : "card" }; };
  const tries = max => `<ul class="tries">${Object.entries(TRY).map(([id, [name, why]]) => { const { fails, to } = path(id, max); return `<li class="${to}" data-k="t${id}"><p><b>${name}</b><small>${why}</small></p><div>${`<i class="bad">${NO}</i>`.repeat(fails)}${to === "card" ? `<i class="good">${OK}</i>` : ""}</div><em>${to === "card" ? "카드가 나왔어요" : to === "dlq" ? "DLQ로 옮겨졌어요" : "끝없이 다시 꺼내요"}</em></li>`; }).join("")}</ul>`;

  Lab.start({
    key: "saa-10-twice.v1",
    title: "꽃다발이 두 개 왔어요",
    label: "주문 하나가 큐와 서버에서 지낸 시간",
    bye: "<b>여기까지 했어요.</b> 카드 큐가 조용히 잘 돌아가요. 그 소문을 듣고 포인트 팀도 이 큐를 쓰기 시작해요.",
    after: [["saa-10-fan", "다음 실습: 축하 카드가 빠진 주문"]],
    notes: [
      { on: "log", t: "가시성 타임아웃", b: "꺼낸 메시지를 다른 서버에게 숨겨 두는 시간이에요. 정하지 않으면 30초, 길게는 12시간까지예요. 그 안에 지우지 않으면 다시 보여요." },
      { on: "early", t: "처리가 끝난 뒤에 지우기", b: "SQS는 서버가 일을 끝냈는지 몰라요. 서버가 지우라고 알려야 끝난 것으로 봐요. 그래서 일을 마친 뒤에 지워요." },
      { on: "vis", t: "얼마나 숨길까", b: "가장 오래 걸리는 일보다 길게 잡아요. 서버가 꺼지면 숨기는 시간이 지난 뒤에 처음부터 다시 만들어요. 그래서 숨기는 시간과 만드는 시간을 더해도 기다려도 되는 시간을 넘지 않게 해요. 걸리는 시간이 들쭉날쭉하면, 일하는 동안 서버가 숨기는 시간을 늘려 달라고 SQS에 알릴 수도 있어요." },
      { on: "dlq", t: "배달 못한 편지 대기열(DLQ)", b: "정한 횟수만큼 꺼내도 지워지지 않은 메시지를 옮겨 두는 다른 큐예요. DLQ는 Dead-Letter Queue의 줄임말이고, 횟수의 이름은 maxReceiveCount예요." },
      { on: "redrive", t: "큐에 남아 있는 기간", b: "메시지는 지우지 않아도 4일이 지나면 사라져요. 14일까지 늘릴 수 있어요. 표준 큐의 메시지는 DLQ로 옮겨도 처음 넣은 날부터 세니, DLQ의 기간을 원래 큐보다 길게 잡아요." },
      { on: "log", t: "이 모형의 단순화", b: "숨기는 시간이 지난 뒤에 끝난 서버도 메시지를 지울 수 있다고 그렸어요. 실제로는 그 삭제가 안 먹을 때가 있어서 더 여러 번 처리될 수 있어요. 주문 번호와 걸린 시간은 가상 값이에요." }
    ],
    scenes: [
      {
        id: "log", nav: "두 번 인쇄한 카드", title: "왜 긴 글을 쓴 주문만 꽃다발이 두 개씩 갔을까요?",
        ctx: "큐를 쓴 지 일주일이 됐어요. 한 대가 고장 나도 괜찮게, 평소에도 카드 서버를 두 대 켜 둬요",
        text: s => says("수아", "주문 담당", "꽃다발을 두 개 받았다는 전화가 이번 주에 세 통 왔어요. 다들 하나만 주문했고 결제도 한 번이에요. 두 번째 꽃값은 우리가 떠안았어요. 이상하게 세 분 모두 카드에 적을 글을 길게 쓰셨더라고요.") +
          "<p>큐에 넣은 주문 하나를 <b>메시지</b>라고 해요. 그중 <b>1207번</b>이 언제 큐에 있었고 언제 카드 서버에 있었는지 시간 순서로 적었어요. 글이 길어서 꽃다발에 꽂을 축하 카드가 다섯 장이에요. 이 다섯 장을 <b>한 벌</b>이라고 할게요. 한 벌을 인쇄하는 데 50초가 걸리고, 한 벌이 인쇄될 때마다 꽃다발을 하나 묶어요.</p>" +
          (s.t ? "" : "<p>서버 A가 1207번을 큐에서 꺼냈어요. 그다음 큐의 1207번은 어떻게 될까요?</p>") + (s.t ? "" : ask([["gone", "꺼냈으니 큐에서 사라진다"], ["hide", "잠깐 안 보이다가 다시 보인다"], ["stay", "그대로 보인다"]], s.guess)),
        init: () => ({ t: 0, guess: null, max: 0 }),
        act: { guess: (s, k) => { if (s.guess === k) return false; s.guess = k; }, t: (s, v) => { if (!s.guess || s.t === v) return false; s.t = v; s.max = Math.max(s.max, v); } },
        goals: s => [["예상을 고르고 80초까지 지켜본다", s.max >= 80]],
        tell: s => s.t >= 80 ? [s.guess === "hide" ? "ok" : "", s.guess === "hide" ? "예상대로 숨겨졌다가 다시 보였어요" : "예상과 달랐어요 — 숨겨졌다가 다시 보였어요", "SQS는 꺼낸 메시지를 지우지 않고 <b>30초 동안 숨기기만</b> 해요. 서버 A가 아직 만들고 있는데 30초가 지났고, 서버 B도 같은 주문을 꺼내 카드를 만들었어요. 이 시간을 <b>가시성 타임아웃</b>이라고 해요."]
          : s.t >= 30 ? ["", "30초에 1207번이 큐에 다시 보였어요", "서버 A는 아직 만들고 있어요. 놀고 있던 서버 B가 꺼내 갔어요. 끝까지 지켜보세요."]
          : s.t ? ["", "서버 A가 카드를 만들고 있어요", "큐의 1207번은 다른 서버에게 안 보여요."] : null,
        board: s => { const r = run({ vis: 30 }); return `<label class="dial"><span>${s.guess ? "" : "예상을 고르면 움직일 수 있어요 · "}꺼낸 뒤 <b>${s.t}초</b></span><input type="range" min="0" max="80" step="5" value="${s.t}" data-act="t" aria-label="지난 시간" aria-valuetext="${s.t}초" ${s.guess ? "" : "disabled"}></label>` + lanes(r, { span: 105, t: s.t, marks: [0, 30, 60] }) + gift(r.takes.filter(x => x.to <= s.t).length); },
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 시간 막대가 켜져요.", "예상을 하나 고르고 시간 막대를 오른쪽 끝까지 끌어 보세요."],
        next: "다시 안 보이게 하려면?"
      },
      {
        id: "early", nav: "꺼내자마자 지우기", title: "꺼내자마자 지우면 되지 않을까요?",
        ctx: "인쇄하는 도중에 주문이 큐에 다시 보여서, 다른 서버가 또 꺼내 인쇄했어요. 그래서 꽃다발이 두 개 갔어요",
        text: says("도윤", "함께 일하는 개발자", "지금은 카드를 다 만든 뒤에 그 주문을 큐에서 지우죠? 꺼내자마자 지우게 바꾸면 다시 보일 일이 없잖아요. 코드 한 줄만 옮기면 돼요.") +
          "<p>바꾸기 전에 평소 저녁과 서버가 꺼진 저녁, 두 경우로 시험해 보세요. 밀린 주문이 줄면 Auto Scaling 그룹이 서버를 끄는데, 그 서버가 <b>카드를 만들던 중</b>일 수도 있어요. 고장으로 갑자기 꺼지기도 하고요.</p>",
        init: () => ({ early: "no", eve: "calm", seen: {} }),
        act: {
          early: (s, k) => { if (s.early === k) return false; s.early = k; if (k === "yes") s.seen[s.eve] = true; },
          eve: (s, k) => { if (s.eve === k) return false; s.eve = k; if (s.early === "yes") s.seen[k] = true; }
        },
        goals: s => [["꺼내자마자 지우기를 평소 저녁에 해 본다", !!s.seen.calm], ["꺼내자마자 지우기를 서버가 꺼진 저녁에 해 본다", !!s.seen.off]],
        tell: s => s.early === "no" ? s.eve === "off" ? ["", "서버 A가 꺼졌지만 꽃은 갔어요", "지우지 않은 주문이라 30초 뒤에 다시 보였고, B가 이어받아 만들었어요. 다시 보이는 것이 <b>이럴 때는 도움</b>이 돼요."] : null
          : s.eve === "calm" ? s.seen.off ? ["", "평소에는 하나, 꺼진 저녁에는 0개예요", "평소 저녁만 보면 좋아 보이지만, 서버가 도중에 꺼지면 카드 요청이 사라져요. <b>다 만든 뒤에 지우는</b> 지금 방식은 그대로 두는 편이 나아요."] : ["", "평소에는 꽃다발이 하나만 가요", "그럴듯해 보여요. 서버가 도중에 꺼진 저녁도 확인해 보세요."]
          : ["", "1207번의 카드 요청이 사라졌어요", "큐에서는 이미 지웠고, 만들던 서버 A는 꺼졌어요. 저장된 주문은 있지만 카드가 안 나온 것을 아무도 몰라서, 첫날처럼 사람이 찾아 다시 보내야 해요. 그래서 <b>다 만든 뒤에 지우는</b> 지금 방식은 그대로 두는 편이 나아요."],
        board: s => { const r = run({ vis: 30, early: s.early === "yes", kill: s.eve === "off" ? 20 : null }); return `<div class="set"><p>큐에서 지우는 때</p>${pick("early", [["no", "다 만든 뒤에"], ["yes", "꺼내자마자"]], s.early)}<p>시험할 저녁</p>${pick("eve", [["calm", "평소 저녁"], ["off", "서버 A가 꺼진 저녁"]], s.eve)}</div>` + lanes(r, { span: 105, marks: [0, 30, 60] }) + gift(r.sets); },
        hint: ["지우는 때를 바꾼 채로 두 저녁을 모두 눌러 보세요.", "‘꺼내자마자’를 고르고 ‘서버 A가 꺼진 저녁’을 누르세요."],
        next: "지우는 때는 그대로 두고"
      },
      {
        id: "vis", nav: "숨기는 시간", title: "얼마 동안 숨겨 두면 될까요?",
        ctx: "다 만든 뒤에 지우기로 했어요. 바꿀 것은 꺼낸 주문을 다른 서버에게 숨겨 두는 시간이에요",
        text: says("수아", "주문 담당", "꽃다발이 두 개 가지 않게만 해 주세요. 그리고 서버가 꺼지는 날에도 8시 30분 배송 차는 놓치면 안 돼요. 하루 늦게 가니까요.") +
          "<p>긴 글을 쓴 주문이 8시 10분에 들어왔어요. 만들던 서버가 꺼지면, 숨기는 시간이 끝나야 다른 서버가 그 주문을 꺼내 처음부터 다시 인쇄해요. 시간을 바꾸면 평소 저녁과 서버가 꺼진 저녁의 결과가 함께 바뀌어요. <b>두 저녁 모두</b> 괜찮은 시간을 찾아보세요. 꽃다발을 묶기 직전에 주문 번호로 이미 묶었는지 확인하는 방법도 있어요. 꽃다발은 하나가 되지만, 카드 두 벌을 찍는 일은 못 막아요. 그래서 먼저 숨기는 시간을 맞춰요.</p>" +
          word("가시성 타임아웃", "꺼낸 메시지를 다른 서버에게 숨겨 두는 시간이에요. 큐에 정해 둬요."),
        init: () => ({ v: 1, did: false }),
        act: { v: (s, v) => { if (s.v === v) return false; s.v = v; s.did = true; } },
        goals: s => { const vis = DIAL[s.v][0]; return [["글이 길어도 꽃다발이 하나만 간다", run({ vis }).sets === 1], ["서버 A가 꺼져도 배송 차에 싣는다", s.did && run({ vis, kill: 20 }).first <= VAN]]; },
        tell: s => {
          if (!s.did) return null;
          const vis = DIAL[s.v][0], a = run({ vis }), b = run({ vis, kill: 20 });
          return a.sets > 1 ? ["no", `긴 글을 쓴 주문의 꽃다발이 ${a.sets}개예요`, "만드는 데 50초가 걸리는데 그보다 먼저 다시 보여요. 숨기는 시간은 <b>가장 오래 걸리는 일보다</b> 길어야 해요."]
            : b.first > VAN ? ["no", "꺼진 서버의 주문이 배송 차를 놓쳤어요", `서버 A는 꺼졌는데 큐는 그 사실을 몰라요. ${DIAL[s.v][1]}이 다 지나야 다른 서버가 꺼낼 수 있어요.`]
            : ["ok", "두 저녁 모두 꽃다발이 하나예요", `50초짜리 일이 끝난 뒤에 다시 보이고, 서버가 꺼져도 ${DIAL[s.v][1]} 뒤에는 다른 서버가 꺼내요. 처음부터 다시 만드니, <b>숨기는 시간에 만드는 시간을 더해도</b> 차가 떠나기 전이어야 해요.`];
        },
        board: s => { const vis = DIAL[s.v][0], a = run({ vis }), b = run({ vis, kill: 20 }); return dial(s) + night("평소 저녁", lanes(a, { span: 105, marks: [0, 30, 60] }) + gift(a.sets)) + night("서버 A가 20초 만에 꺼진 저녁", lanes(b, { span: 1290, marks: [0, 300, 600, 900], van: true }) + `<p class="gift ${b.first <= VAN ? "ok" : "no"}"><b>${b.first <= VAN ? `${clock(b.first)}에 카드가 나와 차에 실었어요` : "8시 30분까지 카드가 안 나왔어요"}</b></p>`); },
        hint: ["글이 긴 주문은 인쇄에 50초가 걸려요. 꺼진 서버의 주문은 숨기는 시간이 다 지나야 다시 보여요.", "숨기는 시간을 2분에 맞춰 보세요."],
        next: "며칠 뒤, 카드 서버가 자꾸 멈춰요"
      },
      {
        id: "dlq", nav: "늘 실패하는 주문", title: "이 주문만 꺼내면 서버가 멈춰요",
        ctx: "팀에서 숨기는 시간을 2분으로 정했어요. 그 뒤로 꽃다발이 두 개씩 가는 일은 없어졌어요",
        text: says("도윤", "함께 일하는 개발자", "1311번 글에 우리 프로그램이 못 그리는 이모지가 있어요. 그걸 꺼낸 서버는 멈췄다가 다시 켜지고, 2분 뒤에는 다른 서버가 또 꺼내서 멈춰요. 그사이 다른 주문이 밀려요.") +
          "<p>숨기는 시간을 늘려도 끝나면 1311번이 큐에 다시 보여요. 이 이모지는 그리도록 프로그램을 고치면 되지만, 다음에는 무엇 때문에 멈출지 미리 다 알 수 없어요. SQS에는 <b>몇 번 꺼내도 안 지워지면</b> 다른 큐로 옮기는 설정이 있어요. 몇 번으로 할지 정해 보세요.</p>" +
          word("DLQ(Dead-Letter Queue)", "처리하지 못한 메시지를 따로 옮겨 두는 큐예요. 우리말로는 ‘배달 못한 편지 대기열’이라고 하고, 대기열은 큐와 같은 말이에요."),
        init: () => ({ on: false, n: 1 }),
        act: { on: s => { s.on = !s.on; }, n: (s, v) => { if (s.n === v) return false; s.n = v; } },
        goals: s => [["1311번이 카드 큐에서 빠진다", s.on], ["다시 하면 되는 주문은 카드 큐에 남는다", s.on && s.n > 1]],
        tell: s => !s.on ? null : s.n === 1 ? ["no", "1320번도 함께 빠졌어요", "1320번은 글에는 문제가 없어요. 꺼낸 서버가 마침 꺼졌을 뿐이라 한 번만 더 꺼내면 카드가 나와요. <b>다시 해 볼 기회</b>를 남겨 주세요."]
          : ["ok", "늘 실패하는 주문만 빠졌어요", `1311번은 ${s.n}번 멈추게 한 뒤에 DLQ로 갔어요. 1320번은 두 번째에 카드가 나왔고요.${s.n > 5 ? " 다만 횟수가 크면 서버도 그만큼 여러 번 멈춰요." : ""} 잠깐의 실패를 견딜 만큼은 여러 번, 서버를 오래 붙잡지는 않을 만큼 정해요.`],
        board: s => `<div class="set"><button type="button" class="sw" role="switch" aria-checked="${s.on}" data-act="on"><i></i>여러 번 실패한 주문은 DLQ로 옮기기</button>${s.on ? `<label class="dial"><span><b>${s.n}번</b> 꺼내도 안 지워지면 옮기기</span><input type="range" min="1" max="10" value="${s.n}" data-act="n" aria-label="옮기기 전에 꺼내 보는 횟수" aria-valuetext="${s.n}번"></label>` : ""}</div><p class="cap"><b>주문마다 꺼내 본 기록</b><span class="key">${NO}만들다 멈춤</span><span class="key good">${OK}카드가 나옴</span></p>` + tries(s.on ? s.n : 0),
        hint: s => s.on ? ["1320번은 몇 번째에 성공하나요?", "막대를 3번으로 옮겨 보세요."] : ["1311번을 다른 곳으로 옮기는 설정이 아직 꺼져 있어요.", "‘여러 번 실패한 주문은 DLQ로 옮기기’를 켜세요."],
        next: "빠진 주문의 손님은요?"
      },
      {
        id: "redrive", nav: "되돌리기", title: "DLQ로 옮긴 주문의 꽃도 보내야 해요",
        ctx: "팀에서 세 번 꺼내도 못 끝낸 주문은 DLQ로 옮기기로 정했어요",
        text: says("수아", "주문 담당", "1311번 주문의 꽃을 아직 못 보냈어요. 주문한 손님께 이모지를 지워도 되는지 여쭤보니 꼭 넣어 달라고 하세요. 언제 보낼 수 있을까요?") +
          "<p>도윤 님이 이모지를 그리도록 고친 프로그램을 가져왔어요. 아직 카드 서버에 올리지는 않았어요. DLQ의 메시지는 원래 큐로 되돌릴 수 있어요. 1311번 카드가 인쇄되게 해 보세요.</p>",
        init: () => ({ fixed: false, at: "dlq", fails: 3, back: false }),
        act: {
          fix: s => { if (s.fixed) return false; s.fixed = true; s.back = false; },
          back: s => { if (s.at !== "dlq") return false; s.back = true; if (s.fixed) s.at = "card"; else s.fails += 3; }
        },
        goals: s => [["1311번의 카드가 나온다", s.at === "card"]],
        tell: s => s.at === "card" ? ["ok", "1311번 카드가 나왔어요", "오늘 저녁 차로 보낼 수 있어요. DLQ에 남아 있었으니, 빠진 주문을 목록에서 찾아 다시 보내지 않아도 됐어요. <b>원인을 고친 다음</b> 되돌리면 돼요."]
          : s.back ? ["no", "세 번 더 멈추고 DLQ로 돌아왔어요", "되돌리기는 메시지를 옮기기만 해요. 카드 서버의 프로그램이 그대로라 똑같이 멈춰요."]
          : s.fixed ? ["", "이제 이모지도 그릴 수 있어요", "1311번은 아직 DLQ에 있어요. DLQ의 메시지는 카드 서버가 꺼내지 않아요."] : null,
        board: s => `<div class="flow"><div class="bx"><b>카드 큐</b><small>${s.at === "card" ? "1311번을 꺼내 갔어요" : "비어 있어요"}</small></div><div class="bx srv ${s.fixed ? "new" : ""}"><b>카드 서버</b><small>${s.fixed ? "고친 프로그램" : "이모지에서 멈추는 프로그램"}</small></div><div class="bx ${s.at === "card" ? "good" : ""}"><b>1311번 카드</b><small>${s.at === "card" ? "나왔어요" : "아직 없어요"}</small></div></div>
          <div class="bx dlq"><b>DLQ</b>${s.at === "dlq" ? `<span class="slip">1311번 · ${s.fails}번 멈춤</span>` : "<small>비어 있어요</small>"}</div>
          <div class="below"><button type="button" class="do" data-act="back" ${s.at === "dlq" ? "" : "disabled"}>카드 큐로 되돌리기</button><button type="button" class="do" data-act="fix" ${s.fixed ? "disabled" : ""}>고친 프로그램 올리기</button></div>`,
        hint: ["1311번이 DLQ로 간 까닭이 아직 남아 있나요?", "‘고친 프로그램 올리기’를 누른 다음 ‘카드 큐로 되돌리기’를 누르세요."],
        next: "수아 님의 질문"
      },
      {
        id: "say", nav: "내 말로", title: "이제 절대 두 번 안 가나요?",
        ctx: "한 달 동안 꽃다발이 두 개 간 일이 없었어요",
        text: says("수아", "주문 담당", "이제 꽃다발이 두 개 가는 일은 <b>절대</b> 없다고 손님들께 말씀드려도 되죠?") +
          "<p>큐에는 두 종류가 있고, 우리가 쓰는 것은 <b>표준 큐</b>예요. 다른 하나는 뒤의 실습에서 만나요. 표준 큐는 메시지를 한 번 이상 꼭 전해 주는 대신, 아주 드물게 같은 메시지를 두 번 줄 수 있어요.</p>",
        say: {
          ask: "꽃다발이 언제 다시 두 개 갈 수 있는지, 그때 숨기는 시간 말고 무엇으로 막을지 답해 보세요.",
          checks: ["만드는 시간이 숨기는 시간보다 길어지면 또 겹쳐요", "표준 큐는 드물게 같은 주문을 두 번 줘요", "꽃다발을 묶기 전에 그 <b>주문 번호</b>로 이미 묶었는지 확인하면 막을 수 있어요"],
          answer: "“거의 없지만 절대는 아니에요. 글이 아주 길어서 2분을 넘기면 또 겹치고, 표준 큐는 드물게 같은 주문을 두 번 주기도 해요. 그래서 꽃다발을 묶기 직전에 그 주문 번호로 이미 묶었는지 확인하게 해 둘게요. 그러면 카드가 두 벌 나와도 꽃다발은 하나예요.”"
        },
        init: () => ({ v: 3, work: 5, eve: "calm", once: false }),
        act: { once: s => { s.once = !s.once; }, v: (s, v) => { if (s.v === v) return false; s.v = v; }, work: (s, v) => { if (s.work === v) return false; s.work = v; }, eve: (s, k) => { if (s.eve === k) return false; s.eve = k; } },
        board: s => { const r = run({ vis: DIAL[s.v][0], work: s.work * 10, kill: s.eve === "off" ? 20 : null }); return `<p class="free">카드 장수까지 바꿔 보며 내 답을 확인해 보세요.</p>` + dial(s) + `<label class="dial"><span>카드 <b>${s.work}장</b> · 만드는 데 ${sec(s.work * 10)}</span><input type="range" min="1" max="18" value="${s.work}" data-act="work" aria-label="한 벌의 카드 장수" aria-valuetext="${s.work}장"></label>` + pick("eve", [["calm", "평소 저녁"], ["off", "서버 A가 꺼진 저녁"]], s.eve) + lanes(r, { span: 420, marks: [0, 60, 120, 180, 240, 300]}) + `<button type="button" class="sw" role="switch" aria-checked="${s.once}" data-act="once"><i></i>꽃다발을 묶기 전에 주문 번호 확인하기</button>` + gift(s.once ? Math.min(1, r.sets) : r.sets); }
      }
    ]
  });
})();
