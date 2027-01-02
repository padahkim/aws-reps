/* 섹션 6 · 실습 2 — 원본이 멈췄을 때 대기본과 읽기 전용 복제본이 하는 일.
   근거: RDS 사용 설명서 Concepts.MultiAZSingleStandby · Concepts.MultiAZ.Failover · USER_ReadRepl · USER_ReadRepl.Promote · USER_ReadRepl.XRgn.
   시각, 기록 번호, 걸린 분은 가상 값이다. 90초는 문서의 '보통 60~120초' 안에서 골랐다. */
(() => {
  "use strict";
  const { says, word, NO, OK } = Lab;
  const DOWN = 20, BACK = 110; // 원본이 멈춘 초, 장애 조치가 끝난 초(15:40:00 부터)
  const svg = (d, c = "") => `<svg class="ic ${c}" viewBox="0 0 16 16" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const DB = "M2.5 4c0-1.1 2.5-2 5.5-2s5.5.9 5.5 2v8c0 1.1-2.5 2-5.5 2s-5.5-.9-5.5-2zM2.5 4c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2";
  const FLAG = "M3.5 14V2.5M3.5 3h8.5l-2 2.7 2 2.8H3.5";
  const opts = (list, s, name = "guess") => `<p class="free">맞히지 않아도 괜찮아요. 먼저 예상해 보세요.</p><div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="${name}" data-arg="${k}" aria-pressed="${s[name] === k}">${t}</button>`).join("")}</div>`;
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };
  const clock = t => `15:${40 + Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;

  /* ── 그림 조각 ── */
  const db = (role, o = {}) => `<div class="db ${o.cls || ""} ${o.off ? "off" : ""}">${svg(DB)}<b>${role}</b>${o.note ? `<small>${o.note}</small>` : ""}</div>`;
  const az = (name, inner, o = {}) => `<section class="az ${o.off ? "off" : ""} ${o.cls || ""}"><header><b>${name}</b>${o.off ? "<span>멈춤</span>" : ""}</header>${inner}</section>`;
  const tag = (addr, to, o = {}) => `<div class="tag ${o.bad ? "bad" : ""}"><code>${addr}</code><span>${to}</span></div>`;
  const device = (text, o = {}) => `<div class="dev ${o.bad ? "bad" : "ok"}">${svg(FLAG)}<div><b>결승선 기록 장비 12대</b><small>적힌 DB 주소 <code>${o.addr || "race-db"}</code></small></div><p>${text}</p></div>`;

  /* ── 90초 훑기(night) ── */
  function night(s) {
    const t = s.t, down = t >= DOWN, back = t >= BACK, q = down && !back ? Math.floor((t - DOWN) / 10) * 3 : 0;
    const aws = !down ? "원본과 대기본 모두 정상" : !back ? t === DOWN ? "아직 모름. 원본이 방금 멈춤" : t < 50 ? "원본이 답하지 않는 것을 알아챔" : "대기본을 원본으로 바꾸는 중" : "장애 조치 완료. 주소가 AZ b를 가리킴";
    return `${device(!down ? "저장됨" : !back ? q ? `저장 실패. 기록 ${q}건을 쥐고 다시 보내는 중` : "방금 원본이 멈췄어요. 이제부터 저장되지 않아요" : "쥐고 있던 기록까지 모두 저장됨", { bad: down && !back })}
      ${tag("race-db", !down ? "AZ a의 DB로 연결돼요" : !back ? "아직 AZ a로 연결하려고 해요" : "AZ b의 DB로 연결돼요", { bad: down && !back })}
      <div class="azs two ${back ? "right" : "left"} ${down && !back ? "cutoff" : ""}">${az("AZ a", db("원본"), { off: down })}${az("AZ b", db(back ? "새 원본" : "대기본", { cls: back ? "main" : "wait", note: back ? "조금 전까지 대기본" : down ? "이어받을 준비를 해요" : "원본을 똑같이 받아 적어요" }))}</div>
      <div class="slide"><p class="aws"><b>AWS가 하는 일</b>${aws}</p><label><b>${clock(t)}</b><input type="range" min="0" max="13" step="1" value="${t / 10}" data-act="t" ${s.guess ? "" : "disabled"} aria-label="사고가 난 시각 훑기" aria-valuetext="${clock(t)}"></label></div>`;
  }

  /* ── 마지막 기록과 저장 순서(last) ── */
  const ROWS = [["15:40:16", "4408번", "3:39:52"], ["15:40:18", "1276번", "3:39:54"], ["15:40:19", "5031번", "3:39:55"]];
  const table = (rows, lost = 0) => `<table><thead><tr><th>저장한 시각</th><th>참가 번호</th><th>완주 기록</th></tr></thead><tbody>${rows.map((r, i) => i >= rows.length - lost ? `<tr class="lost"><td>${r[0]}</td><td>${r[1]}</td><td>없음</td></tr>` : `<tr>${r.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const slot = (s, id, label) => `<li class="slot" data-drop="${id}" aria-label="${label}">${s.at === id ? '<button type="button" class="chip" data-k="chip" data-drag="ack">장비에 ‘저장됨’이라고 답한다</button>' : "<span>여기일까요?</span>"}</li>`;
  const order = s => `<div class="order"><b>원본이 기록 하나를 받았을 때</b><ol><li>원본이 적는다</li>${slot(s, "early", "원본이 적은 바로 뒤")}<li>대기본도 받아 적는다</li>${slot(s, "late", "대기본도 받아 적은 뒤")}</ol>${s.at ? "" : '<div class="tray"><button type="button" class="chip" data-k="chip" data-drag="ack">장비에 ‘저장됨’이라고 답한다</button></div>'}</div>`;

  /* ── 대기본 없이 겪기(cut) ── */
  const mins = s => 5 + s.wait * 10 + (s.up ? 10 : 0) + (s.moved ? 12 : 0);
  const works = s => s.up && s.moved, LEAST = 27; // 기다리지 않고 바로 움직였을 때 걸리는 분
  const cut = (s, more = "") => `${device(works(s) ? "새 주소로 저장돼요" : s.moved ? "저장 거절. 복제본은 읽기만 받아요" : "저장 실패. 기록을 쥐고 다시 보내는 중", { bad: !works(s), addr: s.moved ? "race-db-read" : "race-db" })}
    <div class="azs three">${az("AZ a", db("원본") + tag("race-db", "답이 없어요", { bad: true }), { off: true })}${az("AZ b", '<p class="empty">대기본을 뺐어요</p>', { cls: "ghosted" })}${az("AZ c", db(s.up ? "승격한 새 DB" : "읽기 전용 복제본", { cls: s.up ? "main" : "read", note: s.up ? "이제 저장도 받아요" : "조회만 받아요" }) + tag("race-db-read", s.up ? "저장도 받아요" : "조회만 받아요"))}</div>
    <p class="passed">멈춘 지 <b>${mins(s)}분</b>${s.up ? "" : " · 처음 5분은 저절로 돌아오는지 지켜봤어요"}</p>
    ${more}${s.up ? `<div class="list"><b>승격한 DB에 남은 마지막 기록</b>${table(ROWS, 2)}</div>` : ""}
    <div class="below"><button type="button" class="do" data-act="wait" ${works(s) || s.wait > 2 ? "disabled" : ""}>10분 더 기다리기</button><button type="button" class="do" data-act="up" ${s.up ? "disabled" : ""}>${s.up ? "복제본을 승격했어요" : "복제본 승격하기 (10분쯤)"}</button><button type="button" class="do" data-act="move" ${s.moved ? "disabled" : ""}>${s.moved ? "주소를 바꿨어요" : "장비 12대의 주소 바꾸기 (12분쯤)"}</button></div>`;
  const versus = `<div class="versus"><b>같은 사고, 다른 구성</b><table><thead><tr><th></th><th>대기본이 있을 때</th><th>복제본만 있을 때</th></tr></thead><tbody><tr><th>다시 저장될 때까지</th><td>1분 30초</td><td class="lost">WAIT분</td></tr><tr><th>사람이 한 일</th><td>없음</td><td class="lost">승격, 주소 바꾸기</td></tr><tr><th>‘저장됨’이라고 답했는데 없는 기록</th><td>0건</td><td class="lost">2건</td></tr></tbody></table></div>`;

  /* ── 서울이 통째로 멈추면(region) ── */
  const region = s => `<div class="map"><section class="reg ${s.down ? "off" : ""}"><header><b>서울 리전</b>${s.down ? "<span>리전 전체 멈춤</span>" : ""}</header><div class="azs three">${az("AZ a", db("대기본", { cls: "wait" }), { off: s.down })}${az("AZ b", db("원본"), { off: s.down })}${az("AZ c", db("읽기 전용 복제본", { cls: "read" }), { off: s.down })}</div></section>
      <section class="reg far" ${s.down ? "" : 'data-drop="tokyo" aria-label="도쿄 리전"'}><header><b>도쿄 리전</b></header>${s.far ? az("도쿄의 AZ", db(s.up ? "승격한 새 DB" : "읽기 전용 복제본", { cls: s.up ? "main" : "read", note: s.up ? "이제 저장도 받아요" : s.down ? "서울이 멈추기 전까지 받은 것이 있어요" : "서울의 원본을 따라 적어요" })) : `<p class="empty">${s.bounced ? `<b>${NO}대기본은 여기에 못 둬요</b>다중 AZ는 같은 리전 안의 AZ에만 대기본을 만들어요` : "아직 아무것도 없어요"}</p>`}</section></div>
    ${s.far || s.down ? "" : `<div class="tray wide"><span>도쿄에 둘 것</span><button type="button" class="chip" data-drag="wait">대기본</button><button type="button" class="chip" data-drag="read">읽기 전용 복제본</button></div>`}
    <div class="below"><button type="button" class="do" data-act="stop" ${s.down ? "disabled" : ""}>${s.down ? "서울 리전이 멈췄어요" : "서울 리전 멈추기"}</button>${s.down && s.far ? `<button type="button" class="do main" data-act="up" ${s.up ? "disabled" : ""}>${s.up ? "도쿄의 복제본을 승격했어요" : "도쿄의 복제본 승격하기"}</button>` : ""}</div>`;

  /* ── 가린 표(say) ── */
  const CELL = { a1: "안 받는다", a2: "답하기 전에 받아 적는다", a3: "저절로 대신한다. 주소는 그대로", b1: "받는다", b2: "답한 뒤에 따라 적는다", b3: "사람이 승격하고 주소를 바꾼다" };
  const cell = (s, k) => `<td><button type="button" class="veil ${s.open[k] ? "seen" : ""}" data-act="lift" data-arg="${k}" aria-label="${s.open[k] ? CELL[k] : "가린 칸 열기"}">${s.open[k] ? CELL[k] : "눌러서 확인"}</button></td>`;
  const sheet = s => `<div class="sheet"><b>칸을 떠올린 다음 눌러서 확인해 보세요</b><table><thead><tr><th></th><th>대기본</th><th>읽기 전용 복제본</th></tr></thead><tbody>${[["평소에 조회를 받나", "a1", "b1"], ["원본이 ‘저장됨’이라고 답할 때", "a2", "b2"], ["원본이 멈추면", "a3", "b3"]].map(([t, a, b]) => `<tr><th>${t}</th>${cell(s, a)}${cell(s, b)}</tr>`).join("")}</tbody></table></div>`;

  const ADDR = { same: "처음에 적어 둔 그 주소", push: "AWS가 장비에 보내 준 새 주소", read: "읽기 전용 복제본의 주소" };
  const LEFT = { yes: "세 건 다 남아 있다", no: "세 건 다 사라졌다", some: "앞의 두 건만 남고 마지막 한 건은 없다" };

  Lab.start({
    key: "saa-06-failover.v1",
    title: "대회 중에 멈춘 DB",
    label: "DB가 있는 곳을 그린 그림 · AZ 하나가 따로 떨어진 데이터센터 묶음",
    bye: "<b>여기까지 했어요.</b> AZ 하나가 멈추는 일에는 대비돼 있어요. 그런데 다음 날, DB는 멀쩡한데 참가자 3만 명의 집 주소가 모두 똑같아졌어요.",
    after: [["saa-06-restore", "다음 실습: 3만 명의 집 주소가 똑같아졌어요", ""]],
    notes: [
      { on: "night", t: "다중 AZ와 대기본", b: "다중 AZ(Multi-AZ)를 켜면 다른 가용 영역에 대기본 한 대가 생겨요. 원본을 똑같이 받아 적다가, 원본이 멈추면 그 자리를 이어받아요. 평소에는 조회를 받지 않아요." },
      { on: "night", t: "장애 조치(failover)", b: "원본이 멈추면 대기본이 원본이 되는 일이에요. 다중 AZ를 켜 두면 AWS가 알아서 하고, 보통 60~120초 걸려요. DB 주소(DNS 이름)는 그대로이고 가리키는 곳만 바뀌어요." },
      { on: "night", t: "끊긴 연결", b: "장애 조치 때 열려 있던 DB 연결은 끊겨요. 앱이 같은 주소로 다시 접속하게 만들어 둬야 이어져요. 그 주소가 가리키던 곳을 앱이 너무 오래 기억해 둬도 안 돼요. 이 실습의 장비는 저장에 실패하면 기록을 쥐고 다시 보내요. 그 90초 동안 사이트에서 주소를 고치던 참가자도 실패 화면을 봤고, 다시 눌러야 했어요." },
      { on: "last", t: "동기 복제와 비동기 복제", b: "대기본이 받아 적은 뒤에 ‘저장됨’이라고 답하면 동기 복제, 먼저 답하고 나중에 보내면 비동기 복제예요. 대기본은 동기라서 저장이 조금 느려질 수 있고, 읽기 전용 복제본은 비동기라서 늦게 따라와요." },
      { on: "cut", t: "승격(promote)", b: "읽기 전용 복제본을 저장도 받는 독립된 DB로 바꾸는 일이에요. 사람이 시작하고 몇 분 넘게 걸려요. 주소가 원본과 달라서 앱이 접속하는 곳도 바꿔야 해요. 이름 하나를 따로 만들어 그 이름이 가리킬 DB만 바꾸면(별칭 주소) 장비를 하나씩 고치지 않아도 돼요. 승격한 DB에 옛 원본의 이름을 붙이는 방법도 있지만 10분쯤 걸려요." },
      { on: "cut", t: "대기본이 조회까지 받는 구성", b: "다중 AZ DB 클러스터라는 구성에서는 대신할 DB 두 대가 평소에 조회도 받아서, 읽기용 DB라고 불러요. 쓸 수 있는 DB 종류와 크기가 정해져 있어요. 정리 페이지에서 견줘 봐요." },
      { on: "region", t: "다른 리전의 복제본", b: "읽기 전용 복제본은 다른 리전에도 만들 수 있어요. 리전이 통째로 멈추면 그것을 승격해 다시 시작해요. 얼마나 빨리 돌아와야 하는지에 따라 대비 방법을 고르는 이야기는 섹션 8에서 해요. 백업만 다른 리전에 복제해 두는 더 싼 방법도 있는데, 돌아오는 데 더 오래 걸려요." },
      { on: "night", t: "이 모형의 단순화", b: "기록과 시각, 걸린 분은 가상 값이에요. 실제 장애 조치 시간은 그때 DB가 하던 일에 따라 달라져요. 장애 조치가 끝나면 AWS가 대기본을 다시 갖춰 주지만 앞의 세 장면에서는 뺐어요. 대기본과 연결이 끊긴 동안에는 원본 혼자 저장을 받기도 해요." }
    ],
    act: { guess },
    scenes: [
      {
        id: "night", nav: "90초 동안", title: "저장 실패가 저절로 풀렸어요",
        ctx: "마라톤 날 오후 3시 45분이에요. 조회는 읽기 전용 복제본(조회만 받는 사본)과 캐시가 맡아요",
        text: s => s.end ? "<p>한결 님에게는 <b>DB가 바뀌었는데 주소는 그대로</b>라고 답했어요. 원본이 멈추면 대기본이 이어받도록 지난달에 켜 둔 다중 AZ가 한 일이에요.</p>" + word("장애 조치", "멈춘 원본의 자리를 대기본이 이어받는 일이에요. 보통 1, 2분 걸려요.") : says("한결", "대회 운영 담당", "3시 40분에 결승선에서 기록을 재는 장비마다 ‘저장 실패’가 떴어요. 놀라서 전화하려는데 1분 반쯤 뒤에 저절로 풀렸어요. 장비에는 DB 주소가 하나씩 적혀 있는데, 그 DB가 멈췄으면 저장이 안 돼야 하는 것 아니에요? 어떻게 된 거예요?") +
          "<p>알림을 보니 저장을 받던 DB(원본)가 있는 데이터센터 묶음, 곧 가용 영역(AZ) 하나가 멈췄어요. 지금 장비는 <b>어느 주소로</b> 저장하고 있을까요?</p>" + opts(ADDR, s) + (s.guess ? "<p>막대를 끌어 3시 40분부터 무슨 일이 있었는지 훑어보세요.</p>" : ""),
        init: () => ({ t: 0, guess: null, end: false }),
        act: { t: (s, v) => { if (!s.guess) return false; s.t = v * 10; if (s.t >= BACK) s.end = true; } },
        goals: s => [["예상을 고르고, 저장이 다시 되는 순간을 찾는다", s.end]],
        tell: s => s.end ? [s.guess === "same" ? "ok" : "", s.guess === "same" ? "예상대로 주소는 처음 그대로예요" : "예상과 달랐어요 — 주소는 처음 그대로예요", "바뀐 것은 주소가 <b>가리키는 곳</b>이에요. AWS가 대기본을 새 원본으로 바꾸고, <code>race-db</code>라는 이름이 AZ b를 가리키게 고쳤어요. 장비는 쥐고 있던 기록을 같은 주소로 다시 보내기만 하면 됐어요."]
          : s.t >= DOWN ? ["no", "원본이 있는 AZ가 멈췄어요", "장비는 같은 주소로 계속 다시 보내고 있어요. 막대를 더 끌어 보세요."] : null,
        board: night,
        hint: ["보기에서 하나를 고르면 막대를 끌 수 있어요.", "예상을 고르고 막대를 15:41:50까지 끌어 보세요."],
        next: "한결 님의 다음 걱정"
      },
      {
        id: "last", drag: s => s.open, nav: "멈추기 직전", title: "멈추기 바로 전에 들어온 기록은요?",
        ctx: "멈춘 동안의 기록은 장비가 다시 보내 줬어요",
        text: s => !s.open ? says("한결", "대회 운영 담당", "멈추기 1, 2초 전에 결승선을 넘은 분들도 있어요. 장비에 ‘저장됨’이라고 떠서 장비에서는 이미 지워졌어요. 그 기록은 남아 있을까요? 다시 뛰어 달라고 할 수는 없잖아요.") + "<p>원본은 15시 40분 20초에 멈췄어요. 그 직전 4초 동안 장비에 ‘저장됨’이 뜬 기록은 세 건이에요. 새 원본에 있을까요?</p>" + opts(LEFT, s)
          : "<p>한결 님에게는 <b>모두 남아 있다</b>고 답했어요.</p><p>운이 좋았던 걸까요? 원본이 <b>언제 멈춰도</b> ‘저장됨’을 본 기록이 하나도 사라지지 않으려면, 원본은 장비에 언제 답해야 할까요? ‘저장됨’이라고 답하는 조각을 알맞은 자리에 놓아 보세요.</p>",
        init: () => ({ guess: null, open: false, at: null }),
        act: { look: s => { if (!s.guess || s.open) return false; s.open = true; }, drop: (s, [, where]) => { if (!s.open || s.at === where) return false; s.at = where; } },
        goals: s => [["멈추기 직전의 기록이 남았는지 확인한다", s.open], ["언제 멈춰도 기록이 남는 순서를 만든다", s.at === "late"]].slice(0, s.open ? 2 : 1),
        tell: s => s.at === "late" ? ["ok", "운이 아니에요. 다중 AZ의 원본은 이 순서로 답해요", "‘저장됨’을 본 기록은 원본이 갑자기 멈춰도 이미 대기본에 있어요. 이렇게 기다렸다가 답하는 방식을 <b>동기 복제</b>라고 해요."]
          : s.at === "early" ? ["no", "이 순서라면 사라지는 기록이 생길 수 있어요", "답한 바로 뒤, 대기본이 받기 전에 원본이 멈추면 ‘저장됨’을 본 기록이 대기본에 없어요."]
          : s.open ? [s.guess === "yes" ? "ok" : "", s.guess === "yes" ? "예상대로 세 건 다 있어요" : "예상과 달랐어요 — 세 건 다 있어요", "새 원본에는 15시 40분 19초에 저장된 기록까지 있어요."] : null,
        // 기록을 본 뒤에는 순서 맞추기가 한 화면에 들어오게 DB 그림을 접는다
        board: s => `${s.open ? "" : `${tag("race-db", "AZ b의 DB로 연결돼요")}<div class="azs two right">${az("AZ a", db("원본"), { off: true })}${az("AZ b", db("새 원본", { cls: "main", note: "조금 전까지 대기본" }))}</div>`}
          <div class="list"><b>새 원본에서 마지막 기록 조회하기</b>${s.open ? table(ROWS) : `<button type="button" class="do main" data-act="look" ${s.guess ? "" : "disabled"}>${s.guess ? "마지막 기록 세 건 조회하기" : "먼저 예상을 골라 주세요"}</button>`}</div>${s.open ? order(s) : ""}`,
        hint: s => s.open ? ["원본이 답하고 나서 바로 멈췄다고 해 보세요. 그 기록은 대기본에 있을까요?", "‘저장됨’ 조각을 맨 아래 칸에 놓으세요."] : ["보기에서 하나를 고르면 기록을 조회할 수 있어요.", "예상을 고르고 ‘마지막 기록 세 건 조회하기’를 누르세요."],
        next: "대회가 끝나고, 비용 회의"
      },
      {
        id: "cut", nav: "대기본을 뺀다면", title: "대기본은 빼도 되지 않을까요?",
        ctx: "대회는 무사히 끝났어요. 저녁에 비용을 정리하는 회의를 해요",
        text: s => works(s) ? "<p>한결 님에게는 <b>대기본을 남기자</b>고 답했어요. 복제본만 있으면 30분 가까이 새 기록이 순위표에 하나도 안 뜨고, 장비에서 이미 지워진 기록 두 건이 새 DB에 없어요.</p>"
          : says("한결", "대회 운영 담당", "대기본은 조회도 못 받으면서 값은 원본만큼 나가네요. 읽기 전용 복제본도 있으니 대기본은 뺄까요? 또 멈추면 복제본을 쓰면 되잖아요.") + "<p>정말 그런지, 오늘 3시 40분 일을 <b>대기본 없이</b> 다시 겪어 봐요. 진짜 DB는 건드리지 않고 구성도만 펴 놓고 하는 훈련이에요.</p>" + word("승격", "읽기 전용 복제본을 저장도 받는 독립된 DB로 바꾸는 일이에요. 우리 복제본의 주소는 <code>race-db-read</code>예요.") + "<p>결승선 장비가 다시 저장할 수 있게 해 보세요.</p>",
        init: () => ({ wait: 0, up: false, moved: false, last: null }),
        act: { wait: s => { s.wait++; s.last = "wait"; }, up: s => { s.up = true; s.last = "up"; }, move: s => { s.moved = true; s.last = "move"; } },
        goals: s => [["대기본 없이, 결승선 기록이 다시 저장되게 한다", works(s)]],
        tell: s => !s.last ? null : works(s) ? ["ok", `저장은 되는데 ${s.wait ? `더 기다린 ${s.wait * 10}분을 빼도 ` : ""}${LEAST}분이 걸렸어요`, "지켜본 5분, 승격 10분, 주소 바꾸기 12분이에요. 복제본은 마지막 3초를 받기 전이라, ‘저장됨’이라고 답한 기록 두 건이 없어요. 승격하는 동안 주소를 함께 바꾸면 17분쯤으로 줄어요. 그래도 그 두 건은 승격한 DB에 없어요. 멈춘 원본이 돌아온 뒤에 사람이 찾아봐야 해요."]
          : s.last === "wait" && s.up ? ["no", "10분이 지났는데 장비는 아직 저장하지 못해요", "승격은 끝났어요. 그런데 장비는 아직 <code>race-db</code>로 보내고 있어요. 승격한 DB는 주소가 달라요."]
          : s.last === "wait" ? ["no", "10분이 지났는데 그대로예요", "복제본은 원본이 멈춰도 저절로 나서지 않아요. 조회는 계속 받지만, 저장을 받으려면 누군가 승격해야 해요."]
          : s.last === "up" ? ["", "복제본이 저장도 받는 DB가 됐어요", "그런데 장비는 아직 <code>race-db</code>로 보내고 있어요. AWS가 이 이름을 새 원본으로 옮겨 주는 것은 대기본이 있을 때예요. 승격한 DB는 주소가 달라요."]
          : ["no", "주소는 바꿨는데 저장이 거절돼요", "아직 읽기 전용이에요. 저장을 받게 하려면 먼저 해야 할 일이 있어요."],
        board: s => cut(s, works(s) ? versus.replace("WAIT", LEAST) : ""),
        hint: ["복제본이 저장을 받게 하는 일과, 장비가 그곳으로 보내게 하는 일이 모두 필요해요.", "‘복제본 승격하기’와 ‘장비 12대의 주소 바꾸기’를 누르세요."],
        next: "한결 님이 하나 더 물어요"
      },
      {
        id: "region", drag: s => !s.far && !s.down, nav: "리전이 멈추면", title: "서울이 통째로 멈추면요?",
        ctx: "대기본은 남기기로 했어요. 오늘 대기본이 이어받은(장애 조치) 뒤로 원본은 AZ b에 있고, AWS가 다시 살아난 AZ a에 대기본을 만들었어요",
        text: s => s.up ? "<p><b>1분 반으로는 안 된다</b>고 답했어요. 도쿄에 미리 둔 복제본을 사람이 승격하고 접속할 곳까지 바꿔야 하고, 마지막 몇 초는 없을 수 있어요.</p>" + says("한결", "대회 운영 담당", "그럼 서울 전체까지 대비하려면 도쿄에 한 대 값과 데이터를 보내는 값이 더 드네요. 올해는 AZ가 멈추는 것까지만 대비하고, 도쿄는 내년 예산 때 다시 이야기해요.")
          : says("한결", "대회 운영 담당", "좋아요, 대기본은 둬요. 그런데 오늘은 AZ 하나가 멈춘 거잖아요. 서울 리전이 통째로 멈추면, 그때도 1분 반이면 돌아와요?") + word("리전", "서울, 도쿄처럼 멀리 떨어진 지역이에요. 리전 하나 안에 AZ가 여러 개 있어요.") + "<p>구성도에서 서울을 멈춰 보고, 도쿄에 무엇을 미리 둬야 다시 시작할 수 있는지 찾아보세요.</p>",
        init: () => ({ far: false, down: false, up: false, bounced: false }),
        act: {
          drop: (s, [what]) => { if (s.far || s.down) return false; if (what === "wait") { s.bounced = true; return; } s.far = true; s.bounced = false; },
          stop: s => { if (s.down) return false; s.down = true; }, up: s => { if (!s.far || !s.down) return false; s.up = true; }
        },
        goals: s => [["서울이 멈춘 뒤에 다른 곳에서 저장을 다시 받는다", s.up]],
        tell: s => s.up ? ["ok", "도쿄에서 다시 시작할 수 있어요", "승격한 DB는 주소가 다르니 앱과 장비가 접속할 곳도 바꿔야 해요. 조금 전 훈련에서 본 것처럼 사람 손이 필요해요."]
          : s.down && s.far ? ["", "서울이 멈췄고, 도쿄의 복제본은 살아 있어요", "이번에도 저절로 나서지는 않아요."]
          : s.down ? ["no", "세 대가 함께 멈췄어요", "대기본도 서울 안에 있어요. 서울 밖에 미리 둔 것이 없으니 다시 시작할 DB가 없어요. ‘한 번 전으로’를 누르고 도쿄에 둘 것을 골라 보세요."]
          : s.far ? ["", "도쿄에 복제본을 만들었어요", "서울의 원본을 조금 늦게 따라 적어요. 이제 서울을 멈춰 보세요."]
          : s.bounced ? ["no", "대기본은 도쿄에 둘 수 없어요", "다중 AZ는 <b>같은 리전 안의</b> 다른 AZ에 대기본을 만드는 기능이에요. 서울 밖에는 다른 것을 둬야 해요."] : null,
        board: region,
        hint: s => s.down && !s.far ? ["서울이 멈추기 전에 준비해야 해요.", "‘한 번 전으로’를 누르고, 읽기 전용 복제본을 도쿄에 놓으세요."] : ["둘 가운데 다른 리전에 만들 수 있는 것이 있어요.", "‘읽기 전용 복제본’을 도쿄에 놓고, 서울을 멈춘 뒤 승격하세요."],
        next: "회의 내용 정리하기"
      },
      {
        id: "say", nav: "내 말로", title: "“복제본이 있는데 대기본 값을 왜 또 내요?”",
        ctx: "회의에서 정한 것을 보고해야 해요",
        text: says("한결", "대회 운영 담당", "보고서에 적어야 하는데, 복제본이 있는데도 대기본 값을 계속 내는 까닭을 한 번만 더 말해 주세요. 제가 그대로 옮겨 적을게요.") + "<p>그림의 표에서 가린 칸을 떠올려 본 다음 답해도 좋아요.</p>",
        say: {
          ask: "한결 님에게 답해 주세요.",
          checks: ["원본이 멈추면 대기본이 저절로 대신하고, 접속 주소는 그대로다", "복제본은 사람이 승격하고 주소를 바꿔야 한다", "‘저장됨’을 본 기록은 대기본에 다 있지만, 복제본에는 마지막 몇 초가 없을 수 있다"],
          answer: "원본이 멈추면 대기본은 1, 2분 안에 저절로 그 자리를 이어받아요. 주소가 그대로라서 장비도 손댈 것이 없어요. ‘저장됨’이라고 뜬 기록은 이미 대기본에도 적혀 있어서 사라지지 않아요. 복제본은 조금 늦게 따라 적기 때문에 마지막 몇 초가 빠질 수 있고, 사람이 깨어 있다가 바꿔 줘야 해요. 평소에 조회를 나눠 받는 일은 복제본이, 멈췄을 때 이어받는 일은 대기본이 해요."
        },
        init: () => ({ open: {} }),
        act: { lift: (s, k) => { s.open[k] = !s.open[k]; } },
        goals: () => [],
        tell: () => null,
        board: sheet
      }
    ]
  });
})();
