/* 섹션 6 · 실습 1 — 몰린 조회를 대기본, 읽기 전용 복제본, 캐시 가운데 어디로 보낼까.
   카드 하나가 앱이 보내는 요청 한 가지이고, 카드가 놓인 상자가 앱이 묻는 곳이다. 부하는 카드에서 그때그때 계산한다.
   근거: RDS 사용 설명서 Concepts.MultiAZSingleStandby · USER_ReadRepl · USER_ReadRepl.Create, ElastiCache 사용 설명서 Strategies */
(() => {
  "use strict";
  const { says, word, OK, NO } = Lab;
  const LAG = 3; // 저장한 것이 복제본에 닿는 데 걸리는 초(가상 값)
  const ASK = 2; // 담당자가 고친 뒤 참가자가 내 정보를 여는 때(초)
  const REQ = {
    save: { n: "기록 저장", d: "결승선 장비가 보내요", icon: "M3 13V3h7l3 3v7zM5.5 13V9h5v4M6 3v3h3" },
    mine: { n: "내 기록 보기", d: "저마다 자기 것을 열어요", icon: "M8 8a2.6 2.6 0 1 0 0-5.2A2.6 2.6 0 0 0 8 8zM3 13.5c.4-2.6 2.3-4 5-4s4.6 1.4 5 4" },
    rank: { n: "순위표 보기", d: "모두 같은 화면을 열어요", icon: "M2.5 13.500V9h3.500v4.500M6 13.500V3.500h4v10M10 13.500V7h3.500v6.5" },
    check: { n: "내 정보 보기", d: "참가자가 받을 주소를 확인해요", icon: "M3 8.5 6.5 12 13 4.5" }
  };
  const COST = { save: 30, mine: 50, rank: 40, check: 5 };
  const svg = d => `<svg class="ic" viewBox="0 0 16 16" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  /* ── 상태 ── at: 카드마다 놓인 상자. n: 복제본 수. big: 원본을 두 배로 키웠나. late: 대회 막바지(순위표 조회가 는다). */
  const begin = o => ({ at: { save: "src", mine: "src", rank: "src" }, n: 0, big: false, cache: false, late: false, last: null, ...o });
  const weight = (s, id, peak) => id === "rank" && s.late ? peak ? 300 : 90 : COST[id];
  const put = (s, where) => Object.keys(s.at).filter(id => s.at[id] === where);
  const refused = (s, id) => id === "save" && s.at.save !== "src";
  function load(s, peak) {
    const sum = where => put(s, where).filter(id => !refused(s, id)).reduce((a, id) => a + weight(s, id, peak), 0);
    // 캐시: 순위표는 10초에 한 번만 DB에 묻는다. 저마다 다른 조회는 캐시에 없어서 거의 그대로 복제본으로 간다.
    const miss = put(s, "cache").reduce((a, id) => a + (id === "save" ? 0 : id === "rank" ? 1 : COST[id]), 0);
    return { src: sum("src") / (s.big ? 2 : 1), rep: s.n ? (sum("rep") + miss) / s.n : 0 };
  }
  const fits = (s, peak) => { const l = load(s, peak); return l.src <= 100 && l.rep <= 100; };
  const readsOut = s => put(s, "src").every(id => id === "save" || id === "check");
  function drop(s, [id, where]) {
    if (s.at[id] === where) return false;
    if (where !== "spare") s.at[id] = where;
    s.last = { id, where };
  }

  /* ── 그리기 ── */
  const card = (s, id, o) => `<button type="button" class="req r-${id} ${refused(s, id) ? "bad" : ""}" data-k="q${id}" data-drag="${id}" ${o.lock ? "disabled" : ""}>${svg(REQ[id].icon)}<span><b>${REQ[id].n}</b><small>${refused(s, id) ? "저장이 거절돼요" : REQ[id].d}</small></span><em>${s.at[id] !== "cache" || id === "save" ? `부하 ${weight(s, id)}` : id === "rank" ? "DB에는 10초에 한 번" : "거의 다 DB에 물어요"}</em></button>`;
  const meter = (v, label) => `<div class="meter ${v > 100 ? "hot" : ""}"><span>${label}</span><i><u style="width:${Math.min(100, v / 1.5)}%"></u></i><b>${Math.round(v)}%</b></div>`;
  function box(s, where, o) {
    const l = load(s), p = load(s, true), ids = put(s, where), cards = ids.map(id => card(s, id, o)).join("");
    const top = { src: [s.big ? "원본(두 배로 키움)" : "원본", readsOut(s) ? "저장은 여기서만 받아요" : "저장과 조회를 모두 받아요"], spare: ["대기본", "장애에 대비해 켜 둔 한 대"], rep: [s.n > 1 ? `읽기 전용 복제본 ${s.n}대` : "읽기 전용 복제본", s.n > 1 ? `앱이 주소 ${s.n}개로 나눠 보내요` : s.big ? "조회만 받아요. 크기는 원본의 처음 크기예요" : "조회만 받아요"], cache: ["캐시", "답을 10초 동안 적어 둬요"] }[where];
    const body = where === "spare" ? `<p class="none">${o.bounced ? `<b>${NO}접속할 주소가 없어요</b>원본이 저장한 것을 똑같이 받아 적고 있어요` : "받은 요청 0건"}</p>`
      : `${where === "cache" ? "" : meter(l[where], s.late ? "지금" : "부하")}${s.late && where !== "cache" ? meter(p[where], "오후 3시") : ""}<div class="cards">${cards || `<p class="none">${where === "cache" ? "아직 맡은 조회가 없어요" : "받은 요청 0건"}</p>`}</div>`;
    return `<section class="db b-${where}" data-k="${where}" ${o.lock ? "" : `data-drop="${where}" aria-label="${top[0]}"`}><header><b>${top[0]}</b><small>${top[1]}</small></header>${body}</section>`;
  }
  const boxes = (s, o = {}) => `<div class="dbs">${box(s, "src", o)}${o.spare === false ? "" : box(s, "spare", o)}${s.n ? box(s, "rep", o) : ""}${s.cache ? box(s, "cache", o) : ""}</div>`;
  const LEGEND = "부하는 DB가 하는 일의 양이고, 숫자는 모두 가상이에요. DB 한 대는 100%까지 견디고, 넘치면 요청이 밀려요.";
  const legend = `<p class="legend">${LEGEND}</p>`, legend2 = `<p class="legend">${LEGEND} 대기본은 그대로 있지만 여기서는 뺐어요.</p>`;
  const opts = (list, s) => `<p class="free">맞히지 않아도 괜찮아요. 먼저 예상해 보세요.</p><div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`;
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };
  const SPARE = ["no", "대기본에는 조회를 보낼 수 없어요", "접속할 주소가 없어요. 대기본은 원본이 멈출 때 대신하려고 켜 둔 한 대예요."];
  const SAVE = { rep: ["no", "결승선 기록이 저장되지 않아요", "읽기 전용 복제본은 이름대로 <b>읽기만</b> 받아요. 저장은 거절돼요. 저장은 원본으로 보내야 해요."], cache: ["no", "결승선 기록이 DB에 남지 않아요", "캐시는 DB의 답을 잠깐 적어 두는 곳이에요. 기록은 원본에 저장해야 해요."] };

  /* ── 접속 기록 ── */
  const LOG = [["rank"], ["mine", "1042번"], ["rank"], ["rank"], ["mine", "7318번"], ["rank"], ["rank"], ["mine", "2950번"]];
  const log = s => `<div class="log" role="img" aria-label="복제본이 방금 받은 조회 가운데 일부. ${s.at.rank === "rep" ? "순위표는 같은 줄이 되풀이되고, " : ""}내 기록은 줄마다 번호가 다르다."><b>복제본이 방금 받은 조회 가운데 일부</b><ol>${LOG.filter(([id]) => s.at[id] === "rep").map(([id, no]) => `<li class="r-${id}">${svg(REQ[id].icon)}${id === "rank" ? "순위표 전체" : `내 기록 <i>${no}</i>`}</li>`).join("")}</ol></div>`;

  /* ── 초 단위로 훑기(stale) ── */
  const OLD = "해솔로 12", NEW = "별빛로 7";
  function second(s) {
    const cell = (name, fresh) => `<div class="val ${!s.guess ? "" : fresh ? "new" : ""}"><span>${name}</span>${s.guess ? `<b>${fresh ? NEW : OLD}</b><small>${fresh ? "고친 주소" : "고치기 전 주소"}</small>` : "<b>?</b><small>예상을 고르면 보여요</small>"}</div>`;
    // 물을 곳을 바꾸면 같은 일을 다시 했을 때의 화면을 보여 준다
    const from = s.at.check, good = from === "src", shown = s.t >= ASK || s.seen;
    return `<div class="secs"><div class="phone"><span>참가자 휴대폰 · 내 정보</span><b>티셔츠 받을 주소</b><p class="${!shown ? "" : good ? "good" : "bad"}">${!shown ? "내 정보를 여는 중…" : good ? NEW : OLD}</p><small>${shown ? `${ASK}초 뒤에 ${good ? "원본이" : "복제본이"} 준 답이에요` : ""}</small></div>
      <div class="vals">${cell("원본", true)}${cell("읽기 전용 복제본", s.t >= LAG)}</div>
      <label class="slide"><b>${s.t.toFixed(1)}초</b><input type="range" min="0" max="10" step="1" value="${s.t * 2}" data-act="t" aria-label="주소를 고친 뒤 흐른 시간" aria-valuetext="${s.t.toFixed(1)}초"></label><p class="ticks"><span>0초<br>소라 님이 저장</span><span style="left:40%">2초<br>참가자가 열어 봄</span><span>5초</span></p></div>`;
  }
  const WHERE = { both: "원본과 복제본 둘 다", src: "원본에만", none: "아직 아무 데도 없다" };
  const FIRST = { share: "대기본이 조회를 나눠 받는다", old: "대기본이 옛 순위표를 준다", no: "대기본에 접속하지 못한다" };

  Lab.start({
    key: "saa-06-read.v1",
    title: "DB가 두 대인데 왜 한 대만 바빠요?",
    label: "앱이 DB에 보내는 요청을 그린 그림 · 카드가 놓인 곳이 앱이 묻는 곳",
    bye: "<b>여기까지 했어요.</b> 순위표는 잘 열려요. 그런데 오후 3시 40분, 이번에는 원본이 멈췄어요.",
    after: [["saa-06-failover", "다음 실습: 대회 중에 멈춘 DB", ""]],
    notes: [
      { on: "idle", t: "RDS", b: "MySQL, PostgreSQL 같은 관계형 DB를 대신 돌봐 주는 AWS 서비스예요. 백업, 고장 난 DB 바꾸기 같은 일을 AWS가 맡아요." },
      { on: "idle", t: "다중 AZ와 대기본", b: "다중 AZ(Multi-AZ)를 켜면 다른 가용 영역에 대기본 한 대가 생겨요. 원본이 멈출 때 대신하려고 똑같이 받아 적기만 하고, 조회는 받지 않아요." },
      { on: "copy", t: "읽기 전용 복제본(Read Replica)", b: "조회만 받는 사본이에요. 자기 주소가 따로 있어서, 앱이 조회를 보낼 주소를 이쪽으로 바꿔야 부하가 나뉘어요. 저장은 거절해요." },
      { on: "stale", t: "복제 지연(replica lag)", b: "원본은 복제본이 받았는지 기다리지 않고 ‘저장했어요’라고 답해요(비동기 복제). 그래서 복제본은 조금 늦고, 방금 고친 것을 물으면 옛것을 줄 수 있어요. 늦는 시간은 정해져 있지 않아요." },
      { on: "same", t: "캐시와 ElastiCache", b: "한 번 계산한 답을 메모리에 적어 두고 다시 물으면 그대로 줘요. AWS에서는 ElastiCache가 이 일을 해요. 앱이 DB보다 캐시에 먼저 묻도록 코드를 고쳐야 하고, 적어 둔 동안에는 옛 답이 나올 수 있어요." },
      { on: "idle", t: "이 모형의 단순화", b: "부하와 시간은 모두 가상 값이고, 복제본이 원본을 따라 적는 일의 부하와, 적어 둔 답의 시간이 끝난 순간 한꺼번에 몰리는 질문은 뺐어요. 실제로는 복제본이 여러 대면 주소도 여러 개라서 앱이 나눠 보내야 해요. 대기본이 조회를 받는 다른 구성(다중 AZ DB 클러스터)은 정리 페이지에서 봐요." }
    ],
    act: { drop, guess },
    scenes: [
      {
        id: "idle", nav: "노는 한 대", title: "한 대는 놀고 있으니 조회를 보내 주세요",
        ctx: "마라톤 대회 사이트를 맡은 개발자예요. 오늘이 대회 날이에요",
        drag: s => !!s.guess && !s.last,
        text: s => s.last ? `<p>한결 님에게는 <b>그 한 대로는 보낼 수 없다</b>고 답했어요.</p><p>그래도 부탁은 그대로 남아 있어요. 원본은 120%라서 기록이 늦게 열리고, 결승선의 기록 저장도 밀리고 있어요.</p>`
          : says("한결", "대회 운영 담당", "사이트에서 완주 기록이 너무 늦게 열린대요. 결승선에서 기록을 재는 장비가 그 기록을 저장하는 것도 밀리고요. 그런데 DB가 두 대잖아요. 한 대는 아무 일도 안 하던데, 조회를 그쪽으로 좀 보내 주세요.") +
            word("원본", "기록이 저장되는 DB예요. AWS의 관계형 DB 서비스 <b>RDS</b>로 만들었어요.") + word("대기본", "지난달에 장애에 대비하려고 ‘다중 AZ’를 켰더니 생긴 한 대예요. 다른 데이터센터 묶음(가용 영역, Availability Zone, 줄여서 AZ)에 있어요.") +
            "<p>순위표 보기를 대기본으로 보내면 어떻게 될까요?</p>" + opts(FIRST, s),
        init: () => begin({ guess: null }),
        act: { drop: (s, a) => { if (!s.guess || a[1] !== "spare" || s.last) return false; return drop(s, a); } },
        goals: s => [["예상을 고르고, 요청 하나를 대기본으로 보내 본다", !!s.last]],
        tell: s => s.last ? [s.guess === "no" ? "ok" : "", s.guess === "no" ? "예상대로 접속할 주소가 없어요" : "예상과 달랐어요 — 접속할 주소가 없어요", "AWS를 관리하는 웹 화면(콘솔)을 봐도 DB 주소는 하나뿐이고, 그 주소는 원본으로 가요. 대기본은 원본이 멈추면 대신하려고 <b>받아 적기만</b> 해요. 평소에는 조회도 저장도 받지 않아요."] : null,
        board: s => boxes(s, { bounced: !!s.last, lock: !s.guess || !!s.last }) + legend,
        hint: s => s.guess ? ["원본에 있는 조회 카드 하나를 옮겨 보세요.", "‘순위표 보기’를 누르고 대기본을 누르세요."] : ["보기에서 하나를 고르면 카드를 옮길 수 있어요.", "예상을 고른 다음 ‘순위표 보기’를 대기본으로 옮기세요."],
        next: "밀린 요청을 풀 방법 찾기"
      },
      {
        id: "copy", nav: "조회를 받을 한 대", title: "기록 저장이 밀리지 않게 해 주세요",
        ctx: s => s.n ? "읽기 전용 복제본이 생겼어요" : s.big ? "원본을 두 배 큰 DB로 바꿨어요" : "대기본은 조회를 받지 못했어요",
        drag: s => s.n > 0,
        text: s => s.n ? `<p>${s.last && s.last.id !== "n" ? "" : `그런데 원본은 여전히 <b>${Math.round(load(s).src)}%</b>예요. 앱이 아직 모든 요청을 원본 주소로 보내고 있거든요. `}요청마다 어느 DB에 물을지는 <b>앱이</b> 정해요. 카드를 옮기면 앱이 쓰는 주소를 바꾼 셈이에요.</p>`
          : says("한결", "대회 운영 담당", "지금은 10km 주자들이고, 하프와 풀코스 주자는 아직 오지도 않았어요. 보는 사람은 갈수록 늘 거예요. 다른 건 몰라도 <b>결승선 기록 저장</b>은 밀리면 안 돼요.") +
            "<p>느린 쿼리는 지난주에 고쳤고 인덱스도 걸어 뒀어요. 오늘은 요청 수가 평소의 수십 배예요. 해 볼 수 있는 방법이 둘 있어요. 하나씩 해 봐도 돼요.</p>" + word("원본 키우기", "원본을 두 배 큰 DB로 바꿔요. 대기본도 함께 커져서 두 대의 값이 올라요. 바꾸는 동안 1~2분 연결이 끊기지만, 결승선 장비는 그동안의 기록을 쥐고 있다가 다시 보내요.") + word("읽기 전용 복제본", "원본을 따라 적는 사본을 새로 만들어요. 대기본과 달리 <b>자기 주소</b>가 있어서 앱이 조회하러 접속할 수 있어요. 한 대의 값이 더 들어요."),
        init: () => begin(),
        act: {
          make: s => { if (s.n) return false; s.n = 1; s.last = { id: "n" }; },
          grow: s => { if (s.big) return false; s.big = true; s.last = { id: "big" }; }
        },
        goals: s => [["기록 저장도 되고, 요청을 받는 DB가 100%를 넘지 않는다", fits(s) && !refused(s, "save")], ["조회하는 사람이 더 늘어도 기록 저장이 밀리지 않는다", s.at.save === "src" && readsOut(s)]],
        tell: s => !s.last ? null : s.last.where === "spare" ? SPARE : refused(s, "save") ? SAVE.rep
          : readsOut(s) ? ["ok", "원본에는 저장만 남았어요", `원본은 ${Math.round(load(s).src)}%, 복제본은 90%예요. 이제 조회가 몰려서 밀리더라도 조회끼리만 밀려요. 결승선의 기록 저장은 그대로 받아요.${s.big ? " 원본은 키우지 않아도 됐네요. 다음 장면은 원본이 처음 크기인 것으로 이어 갈게요." : ""}`]
          : s.last.id === "big" ? ["", "지금은 60%로 줄었어요", "그런데 저장과 조회가 아직 <b>한 대를 나눠 써요</b>. 순위표를 보는 사람이 네 배가 되면 120%라서 기록 저장이 또 밀려요."]
          : s.last.id === "n" ? ["", "만들었는데 원본은 그대로예요", "복제본은 요청을 0건 받았어요. 사본을 만들어도 앱이 그 주소로 묻지 않으면 놀고만 있어요. 어떤 요청을 옮길까요?"]
          : put(s, "rep").length ? ["", "원본의 부하가 줄었어요", `그런데 ‘${s.at.mine === "src" ? REQ.mine.n : REQ.rank.n}’는 아직 원본에 물어요. 이 조회가 더 몰리면 기록 저장이 또 밀려요.`]
          : ["no", "모두 원본으로 돌아왔어요", "저장과 조회가 다시 한 대를 나눠 써요."],
        board: s => boxes(s, { lock: !s.n }) + `<div class="below"><button type="button" class="do" data-act="grow" ${s.big ? "disabled" : ""}>${s.big ? "원본을 키웠어요" : "원본 키우기"}</button><button type="button" class="do" data-act="make" ${s.n ? "disabled" : ""}>${s.n ? "복제본을 만들었어요" : "읽기 전용 복제본 만들기"}</button></div>` + legend,
        hint: s => s.n ? ["기록을 저장하는 것과 읽기만 하는 것을 나눠 보세요.", "‘내 기록 보기’와 ‘순위표 보기’를 읽기 전용 복제본으로 옮기세요."] : ["저장과 조회가 서로 밀어내지 않으려면 따로 떨어져 있어야 해요.", "‘읽기 전용 복제본 만들기’를 누르세요."],
        next: "잠시 뒤 들어온 문의 보기"
      },
      {
        id: "stale", nav: "방금 고친 주소", title: "고쳐 드렸는데 옛 주소가 보인대요",
        ctx: "조회는 이제 복제본이 맡아요. 완주한 분들이 ‘내 정보’에서 티셔츠 받을 주소를 확인하기 시작했어요",
        drag: s => s.seen,
        text: s => s.seen ? `<p>원본은 복제본이 따라 적기를 기다리지 않고 ‘저장했어요’라고 답해요. 그래서 <b>방금 고친 것</b>을 복제본에 물으면 옛것이 나올 수 있어요.</p>` + word("복제 지연", "원본에 저장된 것이 복제본에 닿기까지 걸리는 시간이에요. 바쁘면 더 길어져요.") + "<p>몇 초 뒤에 열어 보라고 부탁할 수도 있어요. 하지만 늦는 시간이 정해져 있지 않아서, 몇 초라고 말해 줄 수가 없어요.</p><p>요청마다 몇 초 늦어도 되는지 생각해 보고, 앱이 어느 DB에 물을지 정해 주세요.</p>"
          : says("소라", "참가자 문의 담당", "사이트에서 고치기 어려운 분들은 전화로 부탁하세요. 제가 티셔츠 받을 주소를 고쳐 드리는데, ‘고쳤어요’ 하면 바로 휴대폰으로 열어 보시고는 옛 주소 그대로라고 하세요. 오늘만 수십 통이에요. 기록은 몇 초 늦게 떠도 괜찮다고들 하시는데, 주소는 바로 안 보이면 불안해하시거든요. 저장이 안 되는 건가요?") + `<p>방금 통화한 분의 주소는 <b>${OLD}</b>에서 <b>${NEW}</b>로 바뀌었어요. 소라 님이 저장하고 <b>2초 뒤</b>에 참가자가 ‘내 정보’를 열었어요.</p><p>그때 새 주소는 어디에 있었을까요?</p>` + opts(WHERE, s) + (s.guess ? "<p>막대를 끌어 2초와 그 뒤를 살펴보세요.</p>" : ""),
        init: () => begin({ at: { save: "src", mine: "rep", rank: "rep", check: "rep" }, n: 1, t: 0, guess: null, one: false, seen: false }),
        act: { t: (s, v) => { if (!s.guess) return false; s.t = v / 2; if (s.t >= ASK) s.one = true; if (s.t >= LAG) s.seen = true; } },
        goals: s => [["고친 주소가 언제 복제본에 닿는지 찾는다", s.seen], ["소라 님이 고치자마자 참가자에게 새 주소가 보인다", s.seen && s.at.check === "src"], ["나머지 조회는 복제본이 맡는다", s.seen && s.at.mine === "rep" && s.at.rank === "rep" && s.at.save === "src"]].slice(0, s.seen ? 3 : 1),
        tell: s => !s.seen ? s.one ? ["", "2초에는 원본에만 새 주소가 있어요", "저장은 잘 됐어요. 그런데 ‘내 정보’는 복제본에 물었어요. 복제본에는 언제 닿을까요? 막대를 더 끌어 보세요."] : null
          : !s.last ? [s.guess === "src" ? "ok" : "", s.guess === "src" ? "예상대로 2초에는 원본에만 있었어요" : "예상과 달랐어요 — 2초에는 원본에만 있었어요", `복제본에는 ${LAG}초에 닿았어요. 저장이 안 된 것이 아니라, 아직 못 받은 쪽에 물어본 거예요. 소라 님에게 <b>저장은 됐다</b>고 답했어요.`]
          : s.last.where === "spare" ? SPARE : refused(s, "save") ? SAVE.rep
          : s.at.check !== "src" ? ["no", "‘내 정보’에는 아직 옛 주소가 나와요", "참가자는 소라 님이 고친 바로 뒤에 열어 봐요. 그때 새 주소가 있는 곳에 물어야 해요."]
          : !readsOut(s) ? ["no", "새 주소는 보이는데 원본이 바빠졌어요", "늦어도 괜찮은 조회까지 원본이 맡고 있어요. 조회가 몰리면 기록 저장이 다시 밀려요."]
          : ["ok", "이제 새 주소가 바로 보여요", "방금 쓴 것을 곧바로 읽어야 하는 조회만 원본에 물어요. 부하는 5%만 늘었어요."],
        board: s => s.seen ? second(s) + boxes(s, { spare: false }) + legend2 : second(s),
        hint: s => s.seen ? ["고친 바로 뒤에 열리는 화면은 어느 것인가요?", "‘내 정보 보기’를 원본으로 옮기세요."] : ["예상을 고르면 막대를 끌 수 있어요.", "막대를 3초까지 끌어 보세요."],
        next: "오후 1시, 복제본에 조회가 몰려요"
      },
      {
        id: "same", nav: "되풀이되는 조회", title: "이번에는 복제본에 조회가 너무 몰려요",
        drag: true,
        ctx: "고친 주소는 바로 보여요. 오후 1시가 되자 순위표를 보는 사람이 두 배 넘게 늘었어요",
        text: s => says("한결", "대회 운영 담당", "가족들까지 순위표를 계속 새로고침해요. 풀코스 주자가 들어오는 오후 3시에는 지금의 세 배가 넘게 볼 거예요. 작년에도 그랬어요. 순위가 10초쯤 늦게 바뀌는 건 괜찮아요.") +
          "<p>주자가 들어오는 속도는 하루 내내 비슷해서, 늘어나는 것은 순위표뿐이에요. 그림 위쪽에서 복제본이 어떤 조회를 받고 있는지 보세요. 복제본을 늘릴 수도 있고, 캐시를 둘 수도 있어요. 복제본을 두 배 큰 DB로 바꾸는 것만으로는 오후 3시에 175%라 넘쳐요.</p>" + word("캐시", "한 번 계산한 답을 메모리에 적어 두는 곳이에요. AWS에서는 <b>ElastiCache</b>로 만들어요. 앱이 캐시에 먼저 묻고, 없을 때만 DB에 물어서 그 답을 10초 동안 적어 둬요. 적어 둔 시간만큼은 늦은 답이 나올 수 있어요. 사이트 서버가 여러 대라서, 서버마다 따로 적지 않고 함께 쓰는 한 곳에 둬요. 캐시 서버의 값도 따로 들어요."),
        init: () => begin({ at: { save: "src", mine: "rep", rank: "rep", check: "src" }, n: 1, late: true }),
        act: {
          more: s => { if (s.n > 3) return false; s.n++; s.last = { id: "n" }; },
          less: s => { if (s.n < 2) return false; s.n--; s.last = { id: "n" }; },
          cache: s => { if (s.cache) return false; s.cache = true; s.last = { id: "cache" }; }
        },
        goals: s => [["오후 3시에도 DB가 넘치지 않는다", fits(s, true) && s.at.save === "src"], ["보는 사람이 더 늘어도 기록 저장이 밀리지 않고, DB를 더 만들 필요가 없다", s.at.rank === "cache" && s.at.mine !== "src"], ["소라 님이 고친 주소는 여전히 바로 보인다", s.at.check === "src"]],
        tell: s => !s.last ? null : s.last.where === "spare" ? SPARE : refused(s, "save") ? SAVE[s.at.save]
          : s.at.check !== "src" ? ["no", "‘내 정보’에 다시 옛 주소가 나와요", s.at.check === "rep" ? "고친 바로 뒤에는 복제본에 새 주소가 없을 수 있어요." : "캐시에 적어 둔 옛 답이 나올 수 있고, 없으면 복제본에 물어요. 방금 고친 것은 원본에 물어야 해요."]
          : s.at.rank === "src" ? ["no", "순위표가 원본으로 돌아왔어요", "이제 순위표를 보는 사람이 늘수록 결승선의 기록 저장이 밀려요."]
          : s.at.mine === "src" ? ["no", "‘내 기록’이 원본으로 돌아왔어요", "조회가 몰리면 기록 저장이 밀려요. 몇 초 늦어도 되는 조회는 복제본이 맡으면 돼요."]
          : s.at.mine === "cache" && s.at.rank !== "cache" ? ["no", "‘내 기록’은 적어 둔 답을 다시 쓸 일이 드물어요", "저마다 다른 것을 묻고, 오늘은 한두 번 보고 말아요. 캐시에 없으니 결국 복제본에 물어서 부하가 거의 그대로예요. 여러 번 다시 쓸 답은 어느 쪽일까요?"]
          : s.at.rank === "cache" ? ["ok", "순위표를 몇 명이 보든 DB는 10초에 한 번쯤만 계산해요", `복제본은 ${Math.round(load(s).rep)}%로 줄었고, 오후 3시에도 그대로예요. ${s.n > 1 ? "더 만든 복제본은 이제 필요 없어요. 다음 장면에서는 한 대만 남겨 둘게요." : s.at.mine === "cache" ? "‘내 기록’은 저마다 달라서 캐시에서 찾는 일이 드물고, 거의 복제본이 답해요." : "대신 순위표는 적어 둔 시간만큼, 10초 남짓 늦게 바뀔 수 있어요. 30초로 늘리면 DB는 더 한가해지고, 순위는 그만큼 더 늦어져요."}`]
          : s.last.id === "cache" ? ["", "캐시가 생겼어요. 아직 아무도 안 물어요", "복제본 때와 같아요. 앱이 먼저 물을 곳을 캐시로 바꿔야 해요. 어떤 조회를 옮길까요?"]
          : s.n > 3 ? ["", "네 대면 버티지만, 같은 순위표를 네 대가 계속 다시 계산해요", "오후 3시에 88%예요. 오늘만 쓰고 지울 수도 있지만, 예상보다 조금만 더 몰리면 또 넘쳐요. 모두가 보는 순위표는 똑같은데요."]
          : s.n > 1 ? ["no", `복제본 ${s.n}대로 지금은 버텨요`, `오후 3시에는 한 대마다 ${Math.round(load(s, true).rep)}%라서 다시 넘쳐요. 보는 사람이 느는 만큼 DB도 계속 늘려야 해요.`]
          : ["no", "복제본 한 대로는 넘쳐요", "지금 140%이고 오후 3시에는 350%가 돼요."],
        board: s => log(s) + boxes(s, { spare: false }) + `<div class="below"><button type="button" class="do" data-act="more" ${s.n > 3 ? "disabled" : ""}>복제본 한 대 더</button>${s.n > 1 ? '<button type="button" class="do" data-act="less">복제본 한 대 빼기</button>' : ""}<button type="button" class="do" data-act="cache" ${s.cache ? "disabled" : ""}>${s.cache ? "캐시를 만들었어요" : "캐시 만들기"}</button></div>` + legend2,
        hint: ["복제본이 받은 조회 목록에서 글자까지 똑같은 줄을 찾아보세요. 그 답은 한 번만 계산해도 돼요.", "‘캐시 만들기’를 누르고 ‘순위표 보기’를 캐시로 옮기세요."],
        next: "한결 님의 질문에 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "“왜 DB마다 하는 일이 달라요?”",
        drag: true,
        ctx: "순위표까지 잘 열려요. 한결 님에게 다시 연락이 왔어요",
        text: says("한결", "대회 운영 담당", "이제 잘 열려요! 다른 운영진이 왜 DB마다 하는 일이 다르냐고 물어서, 제가 대신 설명해야 해요. 왜 이렇게 나눴는지 한 번에 말해 주실래요?") + "<p>그림에서는 모든 카드와 버튼을 마음대로 써 볼 수 있어요.</p>",
        say: {
          ask: "한결 님에게 답해 주세요.",
          checks: ["대기본은 원본이 멈출 때 대신하려고 받아 적기만 한다", "조회를 받을 사본은 따로 만들고, 앱이 그 주소로 물어야 한다", "그 사본은 조금 늦어서, 방금 고친 것은 원본에 묻는다", "모두가 똑같은 것을 물으면 답을 적어 두고 다시 쓴다"],
          answer: "놀고 있는 것처럼 보이던 대기본은 원본이 멈추면 바로 대신하려고 똑같이 받아 적기만 해서, 물어볼 주소가 없어요. 조회는 따로 만든 사본이 받아요. 다만 조금 늦게 따라와서 방금 고친 주소는 원본에 물어요. 순위표는 모두가 같은 것을 보니까 한 번 계산한 답을 적어 두고 나눠 줘요. 사람마다 다른 기록은 적어 둬도 다시 쓸 일이 드물어요."
        },
        init: () => begin({ at: { save: "src", mine: "rep", rank: "cache", check: "src" }, n: 1, late: true, cache: true }),
        act: { more: s => { if (s.n > 3) return false; s.n++; }, less: s => { if (s.n < 2) return false; s.n--; } },
        goals: () => [],
        tell: () => null,
        board: s => boxes(s, { bounced: !!s.last && s.last.where === "spare" }) + `<div class="below"><button type="button" class="do" data-act="more" ${s.n > 3 ? "disabled" : ""}>복제본 한 대 더</button><button type="button" class="do" data-act="less" ${s.n < 2 ? "disabled" : ""}>복제본 한 대 빼기</button></div>` + legend
      }
    ]
  });
})();
