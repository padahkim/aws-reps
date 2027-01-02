/* 섹션 10 · 실습 3 — 나눠 할 일은 큐 하나, 각자 다 할 일은 주제 뒤에 큐 하나씩.
   이야기: 포인트 서버가 카드 큐에서 주문을 꺼내기 시작하자 카드가 안 나온 주문이 생겼다.
   길 = { mid, card, point, (5장면만) ship }. mid 는 웹 서버 바로 뒤(null · queue · topic), card·point 는 각 서버 앞(null · queue).
   동작의 근거: SNS 안내서 welcome(팬아웃) · sns-message-delivery-retries, SQS 안내서 welcome */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;
  const ORDERS = [2401, 2402, 2403, 2404, 2405, 2406], N = ORDERS.length, TEAM = { card: "카드", point: "포인트", ship: "배송" };
  const arms = r => Object.keys(TEAM).filter(k => k in r);
  /* 큐 하나를 둘이 꺼낼 때 누가 가져갔나. 실제 비율은 그때그때 다르다. */
  const TAKER = [0, 0, 1, 0, 1, 2];

  /* ── 모형 ── 주문마다 { card, point } : yes · late(나중에 받음) · no */
  const broken = r => r.mid === "queue" && arms(r).some(k => r[k]);
  function send(r, off) {
    return ORDERS.map((_, i) => {
      const one = k => {
        if (r.mid === "queue") {
          const share = arms(r).filter(x => !r[x] && x !== off);
          return share[TAKER[i] % share.length] === k ? "yes" : "no";
        }
        return k === off ? (r[k] === "queue" ? "late" : "no") : "yes";
      };
      return Object.fromEntries(arms(r).map(k => [k, one(k)]));
    });
  }
  const all = (rows, k) => rows.every(x => x[k] !== "no");
  const r0 = s => s.r.card;
  const still = s => { s.n = 0; s.sent = false; };
  /** 끌어 놓기: 조각 → 빈칸, 빈칸의 조각 → 다른 빈칸이나 조각 통(빼기) */
  function put(s, [what, where]) {
    const r = s.r, from = what.startsWith("at:") ? what.slice(3) : null, kind = from ? r[from] : what;
    s.oops = null;
    if (where === "tray") { if (!from) return false; r[from] = null; return still(s); }
    if (from === where || r[where] === kind) return false;
    if (kind === "topic" && where !== "mid") { s.oops = "topic"; return; }
    if (from) r[from] = null;
    r[where] = kind; still(s);
  }

  /* ── 그리기 ── */
  const PIECE = { topic: ["SNS 주제", "받은 것을 구독한 곳 모두에게 보내요"], queue: ["SQS 큐", "쌓아 두고 꺼내 갈 때까지 기다려요"] };
  const piece = (k, id) => `<button type="button" class="piece ${k}" data-k="p${id}" data-drag="${id}"><b>${PIECE[k][0]}</b><small>${PIECE[k][1]}</small></button>`;
  const slot = (r, k, fix) => fix ? r[k] ? `<div class="piece ${r[k]}"><b>${PIECE[r[k]][0]}</b><small>${PIECE[r[k]][1]}</small></div>` : '<div class="slot bare">사이에 아무것도 없음</div>'
    : `<div class="slot ${r[k] ? "full" : ""}" data-drop="${k}">${r[k] ? piece(r[k], "at:" + k) : "빈칸"}</div>`;
  const server = (name, sub, off) => `<div class="server ${off ? "off" : ""}"><b>${name}</b><small>${off ? "이틀 동안 꺼져 있어요" : sub}</small></div>`;
  const HOST = { card: ["카드 서버", "카드를 만들어요"], point: ["포인트 서버", "포인트를 쌓아요"], ship: ["배송 서버 2대", "차에 자리를 잡아요"] };
  const road = (r, { fix, off } = {}) => `<div class="road n${arms(r).length}"><div class="server web"><b>웹 서버</b><small>${r.mid ? "주문을 한 곳에만 보내요" : "주문을 팀마다 따로 보내요"}</small></div>
    ${slot(r, "mid", fix)}<div class="fork" aria-hidden="true"></div>
    <div class="arms">${arms(r).map(k => `<div>${slot(r, k, fix)}${server(...HOST[k], k === off)}</div>`).join("")}</div></div>`;
  const mark = x => x === "yes" ? `<i class="y">${OK}</i>` : x === "late" ? `<i class="y">${OK}</i><small>켜진 뒤</small>` : `<i class="n">${NO}</i>`;
  const table = (rows, n, base = 0) => `<table><thead><tr><th>주문</th>${Object.keys(rows[0]).map(k => `<th>${TEAM[k]}</th>`).join("")}</tr></thead><tbody>${ORDERS.map((o, i) => `<tr><th>${o + base}번</th>${Object.keys(rows[0]).map(k => `<td>${i < n ? mark(rows[i][k]) : '<span class="dot">·</span>'}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const tray = '<div class="tray" data-drop="tray"><span>놓을 조각 <small>빼려면 여기로 옮겨요</small></span><div>' + piece("topic", "topic") + piece("queue", "queue") + "</div></div>";
  const go = (t, off) => `<button type="button" class="do main go" data-act="send" ${off ? "disabled" : ""}>${t}</button>`;
  const play = s => { s.n = 0; s.sent = false; return { play: ["tick", 0, N, 1500] }; };
  const at = s => Math.floor(s.n || 0);
  const pick = (act, list, on, busy) => `<div class="pick">${list.map(([k, t, d]) => `<button type="button" class="do" data-act="${act}" data-arg="${k}" aria-pressed="${on === k}" ${busy ? "disabled" : ""}>${t}<small>${d}</small></button>`).join("")}</div>`;
  const offSwitch = (s, busy, name = "포인트") => `<button type="button" class="sw" role="switch" aria-checked="${s.off}" data-act="off" ${busy ? "disabled" : ""}><i></i>${name} 서버를 이틀 동안 끄기</button>`;
  const oops = ["no", "주제는 길이 갈라지기 전에 놓아요", "서버 하나 앞에서는 보낼 곳이 하나뿐이라 조각을 되돌려 놓았어요. 주제는 하나를 받아 여러 곳에 보내는 조각이에요."];
  const stuck = ["no", "큐 뒤에 둔 큐에는 아무것도 안 들어와요", "큐는 쌓아 두기만 하고 다음으로 보내 주지 않아요. 누군가 꺼내 가야 해요."];

  Lab.start({
    key: "saa-10-fan.v1",
    title: "축하 카드가 빠진 주문",
    label: "주문 하나가 서버들로 가는 길",
    bye: "<b>여기까지 했어요.</b> 팀이 늘어도 주문이 빠지지 않아요. 그런데 이번에는 취소한 주문의 꽃이 배달됐다는 전화가 와요.",
    after: [["saa-10-order", "다음 실습: 취소했는데 꽃이 왔어요"]],
    notes: [
      { on: "share", t: "큐 하나를 여럿이 꺼내면", b: "메시지 하나는 꺼낸 서버 한 대가 처리하고 지워요. 같은 일을 나눠 할 때 알맞아요. 누가 몇 건을 가져갈지는 정해져 있지 않아요. 다른 일을 하는 팀끼리는 큐를 따로 둬요." },
      { on: "topic", t: "Amazon SNS", b: "주제(Topic)에 한 번 보내면 구독한 곳 모두에게 똑같이 보내 주는 서비스예요. 구독은 ‘이 주제에 온 것을 여기로도 보내 달라’는 등록이에요." },
      { on: "topic", t: "팬아웃", b: "주제 하나 뒤에 팀마다 큐를 하나씩 두는 모양이에요. 팀이 늘면 큐를 하나 더 구독시키면 되고, 보내는 쪽은 고치지 않아요." },
      { on: "down", t: "SNS가 못 전하면", b: "서버 주소를 바로 구독시키면 SNS는 몇 번 다시 보내다가 그만둬요. 기본은 세 번이고, 늘려도 한 시간까지예요. 그 뒤에는 버려요. 구독에 DLQ를 붙이면 못 전한 것을 남길 수 있어요." },
      { on: "down", t: "큐에 남아 있는 기간", b: "큐의 메시지는 4일 동안 남아요. 14일까지 늘릴 수 있어요. 그보다 오래 꺼 두면 큐에 있어도 사라져요." },
      { on: "topic", t: "필요한 것만 받기", b: "구독마다 조건을 걸 수 있어요. 이를테면 ‘10만 원이 넘는 주문만’ 받게 해요. 조건이 없으면 모두 받아요." },
      { on: "share", t: "이 모형의 단순화", b: "주문 번호와 누가 가져갔는지는 보기로 정한 값이에요. SNS가 큐에 메시지를 넣으려면 큐의 권한 설정도 필요한데 그림에서는 뺐어요." }
    ],
    act: {
      tick: (s, v) => { s.n = v; if (v >= N) s.sent = true; },
      off: s => { s.off = !s.off; s.oops = null; still(s); },
      drop: put, send: play
    },
    scenes: [
      {
        id: "share", nav: "같은 큐", title: "축하 카드가 빠진 주문이 왜 생겼을까요?",
        ctx: "웹 서버가 주문을 큐에 넣으면 카드 서버가 꺼내 카드를 인쇄해요. 한 달째 잘 돌아갔어요",
        text: s => says("수아", "주문 담당", "어제부터 세 건 가운데 한 건꼴로 꽃다발에 꽂을 축하 카드가 인쇄되지 않아요. 가게가 방송에 나와 주문이 몰린 것도 아니고, 카드 서버도 멀쩡해요. 빠진 카드는 제가 따로 인쇄를 맡겼는데, 오늘 들어온 주문도 또 빠져요.") +
          says("지호", "포인트 팀", "어제부터 포인트 서버도 그 큐에서 주문을 꺼내요. 주문마다 포인트를 쌓아야 하거든요. 주문을 꺼내 포인트를 쌓고, 다 쌓으면 그 주문을 큐에서 지웠을 뿐인데요.") +
          (s.sent ? "" : "<p>주문 여섯 건을 큐에 넣으면 두 서버는 무엇을 받을까요?</p>" + `<div class="opts">${[["both", "두 서버가 여섯 건을 다 받는다"], ["split", "여섯 건을 나눠 가진다"], ["first", "카드 서버가 다 만든 뒤 포인트 서버가 받는다"]].map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`),
        init: () => ({ n: 0, sent: false, guess: null }),
        act: { guess: (s, k) => { if (s.guess === k) return false; s.guess = k; }, send: s => s.guess ? play(s) : false },
        goals: s => [["예상을 고르고 주문 여섯 건을 보낸다", s.sent]],
        tell: s => s.sent ? [s.guess === "split" ? "ok" : "", s.guess === "split" ? "예상대로 여섯 건을 나눠 가졌어요" : "예상과 달랐어요 — 여섯 건을 나눠 가졌어요", "큐의 주문 하나는 <b>꺼낸 서버 한 대</b>가 처리하고 지워요. 포인트 서버가 먼저 꺼낸 주문은 카드 서버가 볼 수 없어요. 포인트를 쌓은 주문은 카드가 없고, 카드가 나온 주문은 포인트가 없어요. 지우지 않고 두면 다시 보이기는 하지만, 둘 가운데 누가 마지막에 지울지 정할 수 없어서 같은 일을 되풀이하게 돼요."] : null,
        board: (s, { busy }) => { const r = { mid: "queue", card: null, point: null }; return `<div class="desk">${road(r, { fix: true })}<div>${go(s.guess ? "주문 여섯 건 보내기" : "먼저 예상을 골라 주세요", !s.guess || busy)}${table(send(r), at(s))}</div></div>`; },
        hint: ["맞히지 않아도 괜찮아요. 하나를 고르면 단추가 켜져요.", "예상을 하나 고르고 ‘주문 여섯 건 보내기’를 누르세요."],
        next: "둘 다 받게 하려면?"
      },
      {
        id: "topic", drag: true, nav: "둘 다 받게", title: "두 서버가 모두 여섯 건을 받게 해 주세요",
        ctx: "카드 서버와 포인트 서버는 서로 다른 일을 해요. 둘 다 모든 주문이 필요해요",
        text: says("지호", "포인트 팀", "그동안 포인트가 안 쌓인 주문은 목록을 보고 채웠어요. 이제는 저희도 카드 서버도 모든 주문을 받으면 좋겠어요. 그리고 다음 달에는 배송 팀도 주문을 받고 싶대요. 주문을 보내는 것은 웹 서버라서, 받을 팀이 늘 때마다 보낼 곳을 더해 달라고 하기는 미안하네요.") +
          "<p>조각을 빈칸으로 옮겨 주문이 두 서버까지 가는 길을 만들고, 주문을 보내 확인하세요. 큐가 없던 때 가게가 방송에 나오자, 웹 서버가 직접 보낸 부탁을 바쁜 카드 서버가 거절했어요. 그렇게 몰리는 날에도 주문을 잃지 않아야 해요.</p>" +
          word("SNS 주제(Topic)", "Amazon SNS(Simple Notification Service)는 소식 하나를 여러 곳에 보내 주는 AWS 서비스예요. 소셜 미디어와는 다른 말이에요. 주제는 소식을 받아 나눠 주는 곳이에요. 여기서는 주문 한 건이 소식 하나이고, 한 번 보내면 <b>구독</b>을 등록한 곳 모두에게 똑같이 가요."),
        init: () => ({ r: { mid: "queue", card: null, point: null }, n: 0, sent: false }),
        goals: s => { const rows = send(s.r), fine = s.sent && !broken(s.r); return [["두 서버가 모든 주문을 받는다", fine && all(rows, "card") && all(rows, "point")], ["받는 팀이 늘어도 웹 서버는 그대로 둔다", fine && s.r.mid === "topic"], ["방송 날처럼 몰려도 카드 요청이 거절되지 않는다", fine && (s.r.card === "queue" || s.r.mid === "queue")]]; },
        tell: s => {
          if (s.oops) return oops;
          if (!s.sent) return null;
          const r = s.r;
          if (broken(r)) return stuck;
          if (r.mid === "queue") return ["no", "이번에도 여섯 건을 나눠 가졌어요", "두 서버가 큐 하나를 함께 쓰고 있어요. 하나를 받아 <b>둘에게 똑같이</b> 보내 주는 조각이 필요해요."];
          if (!r.mid) return ["no", "둘 다 받지만 웹 서버가 두 번 보내요", `되는 방법이에요. 대신 배송 팀이 오면 웹 서버를 또 고쳐야 하고, 하나만 보내고 웹 서버가 멈추면 한쪽만 받아요.${r.card ? "" : " 카드 서버 앞의 큐도 없어져서 몰리면 다시 거절돼요."}`];
          return r.card ? ["ok", "두 서버가 여섯 건을 모두 받았어요", "웹 서버는 주제에 한 번만 보내요. 배송 팀이 오면 그 주제를 구독하기만 하면 되고요. 카드 큐가 있으니 몰려도 쌓아 둘 수 있어요."]
            : ["no", "둘 다 받았지만 카드 큐가 없어졌어요", "주제는 쌓아 두지 않고 바로 보내요. 방송 날처럼 몰리면 카드 서버가 다시 거절해요. 그때 거절을 막으려고 사이에 무엇을 두었나요?"];
        },
        board: (s, { busy }) => `<div class="desk">${road(s.r)}<div>${tray}${go("주문 여섯 건 보내기", busy)}${table(send(s.r), at(s))}</div></div>`,
        hint: ["웹 서버 바로 아래 칸에서 길이 둘로 갈라져요. 거기에 둘 다에게 보내는 조각이 있어야 해요.", "웹 서버 아래에 ‘SNS 주제’를, 카드 서버 앞에 ‘SQS 큐’를 놓고 주문을 보내세요."],
        next: "포인트 팀이 큐 없이 받겠다고 해요"
      },
      {
        id: "down", drag: true, nav: "이틀 꺼 두기", title: "포인트 서버를 이틀 동안 꺼야 해요",
        ctx: "주제 뒤에 카드 큐를 두었어요. 포인트 팀은 큐 없이 받기로 했어요",
        text: says("지호", "포인트 팀", "큐를 하나 더 두면 지켜볼 것이 늘잖아요. 그래서 주제가 큐를 거치지 않고 포인트 서버에 주문을 바로 보내게 해 뒀어요. 평소에는 잘 돼요. 그런데 이번 주말에 데이터베이스를 옮기느라 이틀 동안 서버를 꺼요. 주말 주문의 포인트도 쌓이겠죠?") +
          "<p>포인트 서버를 끄고 주문을 보내 보세요. 포인트가 안 쌓인 주문이 있으면 길을 고쳐 주세요.</p>",
        init: () => ({ r: { mid: "topic", card: "queue", point: null }, n: 0, sent: false, off: false }),
        goals: s => { const rows = send(s.r, s.off && "point"), fine = s.sent && s.off && !broken(s.r); return [["이틀 꺼 두어도 주말 주문의 포인트가 모두 쌓인다", fine && all(rows, "point")], ["카드 팀은 큐를 그대로 두고 카드도 모두 나온다", fine && all(rows, "card") && r0(s) === "queue"]]; },
        tell: s => {
          if (s.oops) return oops;
          if (!s.sent) return null;
          const r = s.r;
          if (broken(r)) return stuck;
          if (!s.off) return r.mid === "queue" ? ["no", "다시 나눠 가졌어요", "큐 하나를 함께 쓰면 한쪽만 받아요."] : ["", "켜져 있을 때는 둘 다 잘 받아요", "‘포인트 서버를 이틀 동안 끄기’를 켜고 다시 보내 보세요."];
          if (r.mid === "queue") return ["no", "포인트 서버가 켜졌을 때는 큐가 비어 있어요", "카드 서버가 모두 꺼내 지웠어요. 포인트 서버 몫은 따로 남지 않았어요."];
          if (r.point && !r.card) return ["no", "포인트는 쌓았지만 카드 큐가 없어졌어요", "카드 서버 앞의 큐를 옮겼네요. 방송 날처럼 몰리면 카드 요청이 다시 거절돼요. 포인트 서버 앞에는 <b>새 큐</b>를 놓아 주세요."];
          return r.point ? ["ok", "켜진 뒤에 밀린 포인트를 모두 쌓았어요", "주문이 포인트 팀의 큐에서 이틀을 기다렸어요. 큐는 <b>4일 동안</b> 메시지를 남겨 둬요. 카드 팀은 그사이에도 그대로 일했고요."]
            : ["no", "주말 주문의 포인트가 하나도 없어요", `${r.mid ? "SNS는 꺼진 서버에 몇 번 다시 보내다가 그만두고 버려요. 다시 보내는 기간은 늘려도 한 시간까지예요. 주문 목록과 견줘 손으로 채울 수는 있지만 서버를 끌 때마다 할 일은 아니에요." : "웹 서버가 꺼진 서버를 불러서 거절됐어요."} 꺼져 있는 동안 <b>쌓아 둘 곳</b>이 필요해요.`];
        },
        board: (s, { busy }) => `<div class="desk">${road(s.r, { off: s.off && "point" })}<div>${tray}${offSwitch(s, busy)}${go("주말 주문 보내기", busy)}${table(send(s.r, s.off && "point"), at(s), 80)}</div></div>`,
        hint: s => s.off ? ["카드 서버 앞에는 있고 포인트 서버 앞에는 없는 것이 있어요.", "포인트 서버 앞의 빈칸에 ‘SQS 큐’를 놓고 다시 보내세요."] : ["먼저 포인트 서버를 꺼 보세요.", "스위치를 켜고 ‘주말 주문 보내기’를 누르세요."],
        next: "도윤 님의 생각"
      },
      {
        id: "each", nav: "서버마다 큐?", title: "카드 서버가 세 대면 큐도 하나씩 줄까요?",
        ctx: "팀마다 자기 큐를 갖게 됐어요",
        text: says("도윤", "함께 일하는 개발자", "팀마다 큐를 주니 주문을 못 받는 팀이 없네요. 주문이 몰리는 날에는 카드 서버를 세 대로 늘려 쓰잖아요. 그 세 대에도 큐를 하나씩 주고 모두 주제를 구독하게 하면 어떨까요?") +
          "<p>주문을 보내 보고 주문마다 축하 카드가 몇 장 인쇄되는지 확인하세요. 한 주문에 한 장만 인쇄돼야 해요.</p>",
        init: () => ({ how: "each", n: 0, sent: false, saw: false }),
        act: { how: (s, k) => { if (s.how === k) return false; s.how = k; still(s); }, tick: (s, v) => { s.n = v; if (v >= N) { s.sent = true; if (s.how === "each") s.saw = true; } } },
        goals: s => [["주문마다 카드가 한 장씩만 인쇄된다", s.sent && s.how === "one"]],
        tell: s => !s.sent ? null : s.how === "each" ? ["no", "주문마다 카드가 세 장씩 인쇄됐어요", "주제는 구독한 큐 셋 모두에 같은 주문을 보내요. 세 서버가 <b>같은 카드</b>를 한 장씩 인쇄했어요. 꽃다발은 묶기 전에 주문 번호를 확인하니 하나지만, 카드 두 장은 버려요. 서버가 늘고 줄 때마다 큐도 만들고 지워야 하고요."]
          : ["ok", "세 대가 나눠서 한 장씩 인쇄했어요", "세 대는 같은 일을 나눠 하는 사이라 큐 하나면 돼요. 큐를 하나씩 주면 같은 카드가 세 장 인쇄돼요. <b>다른 일</b>을 하는 팀끼리는 큐를 따로 두고, <b>같은 일</b>을 하는 서버끼리는 큐 하나를 함께 써요."],
        board: (s, { busy }) => { const each = s.how === "each", n = at(s), who = [0, 1, 2, 1, 0, 2]; return `<div class="set">${pick("how", [["each", "서버마다 큐 하나씩", "큐 셋이 주제를 구독해요"], ["one", "세 대가 큐 하나를 함께", "큐 하나가 주제를 구독해요"]], s.how, busy)}${go("주문 여섯 건 보내기", busy)}</div>
          <div class="tree"><div class="piece topic"><b>SNS 주제</b><small>구독한 큐에 모두 보내요</small></div><div class="qs">${each ? [0, 1, 2].map(() => '<div class="piece queue"><b>SQS 큐</b></div>').join("") : '<div class="piece queue wide"><b>SQS 큐</b></div>'}</div>
          <div class="qs">${[0, 1, 2].map(k => `<div class="server"><b>카드 서버 ${"ABC"[k]}</b><p>${ORDERS.slice(0, n).filter((_, i) => each || who[i] === k).map(o => `<i>${o + 100}</i>`).join("")}</p></div>`).join("")}</div></div>
          <ul class="gifts">${ORDERS.map((o, i) => `<li class="${i < n ? each ? "no" : "ok" : ""}"><b>${o + 100}번</b><span>${i < n ? `카드 ${each ? 3 : 1}장` : "기다리는 중"}</span></li>`).join("")}</ul>`; },
        hint: s => s.saw ? ["세 대는 서로 다른 일을 하나요, 같은 일을 하나요?", "‘세 대가 큐 하나를 함께’를 고르고 주문을 보내세요."] : ["먼저 도윤 님의 생각대로 보내 보세요.", "‘서버마다 큐 하나씩’인 채로 ‘주문 여섯 건 보내기’를 누르세요."],
        next: "배송 팀이 왔어요"
      },
      {
        id: "say", nav: "내 말로", title: "배송 팀에는 무엇을 만들어 줄까요?",
        ctx: "다음 달이 되어 배송 팀도 주문을 받기로 했어요",
        text: says("나래", "배송 팀", "저희는 서버가 두 대예요. 주문이 들어오면 배송 차에 실을 자리를 잡아야 해요. 지금 웹 서버는 주문을 주제에 한 번만 보낸다면서요. 저희는 무엇을 만들면 되고, 웹 서버도 고쳐야 하나요?"),
        say: {
          ask: "무엇을 몇 개 만들고 어디에 이으면 되는지 답해 보세요.",
          checks: ["배송 팀의 큐를 <b>하나</b> 만들어요", "그 큐가 주문 <b>주제를 구독</b>하게 해요", "두 대는 그 큐에서 나눠 꺼내고, 웹 서버는 고치지 않아요"],
          answer: "“배송 팀 큐를 하나 만들고, 주문 주제를 구독하게 하면 돼요. 그러면 카드 팀, 포인트 팀과 똑같은 주문이 그 큐에도 들어와요. 서버 두 대는 같은 일을 하니까 큐 하나에서 나눠 꺼내세요. 웹 서버는 주제에 한 번 보내던 그대로라 고칠 것이 없어요.”"
        },
        drag: true,
        init: () => ({ r: { mid: "topic", card: "queue", point: "queue", ship: null }, n: 0, sent: false, off: false }),
        board: (s, { busy }) => `<p class="free">배송 서버 앞은 아직 비어 있어요. 조각을 끌거나, 한 번 눌러 집고 놓을 곳을 눌러서 옮겨요. 서버도 꺼 보며 내 답을 확인해 보세요.${s.oops ? " 주제는 웹 서버 바로 아래에만 놓을 수 있어요." : ""}</p><div class="desk">${road(s.r, { off: s.off && "ship" })}<div>${tray}${offSwitch(s, busy, "배송")}${go("주문 여섯 건 보내기", busy)}${table(send(s.r, s.off && "ship"), at(s), 200)}</div></div>`
      }
    ]
  });
})();
