/* 섹션 6 · 실습 3 — 잘못 바뀐 데이터를 자동 백업에서 되찾기(시점 복구).
   근거: RDS 사용 설명서 USER_PIT · USER_WorkingWithAutomatedBackups(.BackupRetention), RDS API RestoreDBInstanceToPointInTime(기본 단일 AZ).
   시각, 건수, 걸린 분은 가상 값이다. 시각은 13:40 부터 센 분으로 다룬다. */
(() => {
  "use strict";
  const { says, word, OK, NO } = Lab;
  const BAD = 27, LAST = 35; // 13:40 부터: 잘못된 UPDATE 직전의 분(14:07), 가장 늦게 복원할 수 있는 분(14:15)
  const clock = m => `${13 + Math.floor((40 + m) / 60)}:${String((40 + m) % 60).padStart(2, "0")}`;
  const lost = m => (BAD - m) * 4; // 그 시각 뒤, 사고 전까지 참가자가 고친 주소 수
  const DB = "M2.5 4c0-1.1 2.5-2 5.5-2s5.5.9 5.5 2v8c0 1.1-2.5 2-5.5 2s-5.5-.9-5.5-2zM2.5 4c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2";
  const ic = '<svg class="ic" viewBox="0 0 16 16" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + DB + '"/></svg>';
  const opts = (list, s) => `<p class="free">맞히지 않아도 괜찮아요. 먼저 예상해 보세요.</p><div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`;
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };

  /* ── 주소표 ── was: 오늘 고치기 전, now: 사고 직전의 주소, at: 고친 분(없으면 오늘은 안 고침) */
  const SAME = "은하로 3";
  const RUN = [{ no: "1276번", now: "강변로 88" }, { no: "4408번", was: "숲길 5", now: "바다로 21", at: 12 }, { no: "5031번", was: "언덕로 40", now: "들꽃로 9", at: 26 }];
  const addr = (r, m) => m > BAD ? SAME : r.at !== undefined && m < r.at ? r.was : r.now;
  const rows = f => `<table><tbody>${RUN.map(r => { const a = f(r); return `<tr class="${a === SAME ? "no" : a === r.now ? "ok" : "old"}"><th>${r.no}</th><td>${a}</td></tr>`; }).join("")}</tbody></table>`;
  const sql = '<div class="sql"><span>14:07:20 도윤 님이 실행한 것</span><code>UPDATE runners SET address = \'은하로 3\';</code><small>30,000건 바뀜 · 바로 커밋됨</small></div>';

  /* ── 세 대(spread) ── */
  const one = (name, note, body) => `<section class="db"><header>${ic}<div><b>${name}</b><small>${note}</small></div></header>${body}</section>`;
  const spread = s => `${sql}<div class="dbs">${one("원본", "사이트가 쓰는 DB", rows(() => SAME))}
    ${one("읽기 전용 복제본", "조회를 나눠 받는 사본", s.rep ? rows(() => SAME) : `<button type="button" class="do" data-act="rep" ${s.guess ? "" : "disabled"}>주소를 조회해 보기</button>`)}
    ${one("대기본", "원본이 멈추면 대신하는 사본", s.fail ? rows(() => SAME) : `<button type="button" class="do" data-act="fail" ${s.guess ? "" : "disabled"}>그림에서만 들여다보기</button><small class="tip">실제로는 대기본에 물어볼 수 없어요. 원본 자리를 대기본에 넘겨야(장애 조치) 보이고, 그동안 1, 2분 끊겨요.</small>`)}</div>`;
  const WHERE = { wait: "대기본에는 남아 있다", read: "읽기 전용 복제본에는 남아 있다", none: "두 곳 모두 이미 바뀌었다" };

  /* ── 시각 고르기(when) ── */
  const pc = m => (m / LAST * 100).toFixed(1) + "%";
  const line = s => `<div class="when"><p class="span"><b>자동 백업 7일치 가운데 오늘 오후</b></p><p class="ends"><span>${clock(0)}</span><span>${clock(LAST)} 고를 수 있는 가장 최근 시각</span></p>
    <div class="track"><u class="good" style="width:${pc(BAD + .33)}"></u>${Array.from({ length: 9 }, (_, i) => `<i style="left:${pc(i * 3 + 1)}"></i>`).join("")}<em style="left:${pc(BAD + .33)}"><span>14:07:20<br>잘못된 UPDATE</span></em></div>
    <p class="key"><i></i>점은 참가자들이 주소를 고친 때예요. 이 시간에는 1분에 4건쯤 들어왔어요.</p>
    <label><b>${clock(s.m)}</b><input type="range" min="0" max="${LAST}" step="1" value="${s.m}" data-act="m" aria-label="복원할 시각" aria-valuetext="${clock(s.m)}"></label>
    <div class="below"><button type="button" class="do main" data-act="set">${clock(s.m)}의 모습으로 정하기</button></div></div>
    ${s.pick === null ? "" : `<div class="then"><b>${clock(s.pick)}으로 복원하면 나올 주소</b>${rows(r => addr(r, s.pick))}</div>`}`;

  /* ── DB 둘(new, back) ── */
  const phone = (a, ok) => `<div class="phone ${ok ? "ok" : "no"}"><span>참가자 5031번의 화면</span><b>티셔츠 받을 주소</b><p>${a}</p></div>`;
  const BACK = { back: "지금 DB가 14시 7분 모습으로 되돌아간다", fresh: "14시 7분 모습의 DB가 하나 더 생긴다", file: "14시 7분의 백업 파일을 내려받는다" };
  const made = (s, o) => `<div class="dbs two">${one("race-db", "사이트가 쓰는 DB", rows(() => SAME) + '<p class="stat">가을 대회 신청 <b>계속 받는 중</b></p>')}
    ${s.p >= 100 ? one("race-db-1407", "방금 생긴 새 DB. 접속 주소가 달라요", rows(r => r.now) + '<p class="stat">14시 7분에 <b>멈춘 모습</b></p>') : `<section class="db blank">${s.p ? `<p>새 DB를 만드는 중 <b>${Math.round(s.p / 100 * 22)}분째</b></p><div class="bar2"><u style="width:${s.p}%"></u></div>` : "<p>복원하면 여기에 무엇이 나타날까요?</p>"}</section>`}</div>
    ${s.p ? "" : `<div class="below"><button type="button" class="do main" data-act="go" ${s.guess ? "" : "disabled"}>${s.guess ? "14:07의 모습으로 복원하기" : "먼저 예상을 골라 주세요"}</button></div>`}`;
  const site = s => `<button type="button" class="chip site" data-k="site" data-drag="site">사이트의 접속</button>`;
  function back(s) {
    const good = s.site === "new" || s.copied, apps = s.site === "new" ? "1,618" : "1,832";
    const piece = (t, n, c, drag) => drag ? `<button type="button" class="piece ${c}" data-drag="addr"><b>${t}</b><small>${n}</small></button>` : `<div class="piece ${c}"><b>${t}</b><small>${n}</small></div>`;
    return `<div class="see">${phone(good ? "들꽃로 9" : SAME, good)}<div class="phone ${s.site === "new" ? "no" : "ok"}"><span>한결 님의 화면</span><b>가을 대회 신청</b><p>${apps}건</p></div></div>
      <div class="dbs two"><section class="db" data-drop="old" aria-label="원래 DB race-db"><header>${ic}<div><b>race-db</b><small>원래 DB. 대기본과 복제본이 있어요</small></div></header>${s.site === "old" ? site(s) : ""}${piece("주소 30,000건", s.copied ? "되찾은 주소" : `모두 ‘${SAME}’`, s.copied ? "ok" : "no")}${piece("가을 대회 신청 1,832건", "14시 7분 뒤에 들어온 214건까지", "ok")}</section>
      <section class="db" data-drop="new" aria-label="복원한 DB race-db-1407"><header>${ic}<div><b>race-db-1407</b><small>복원한 DB. 이 한 대뿐이에요</small></div></header>${s.site === "new" ? site(s) : ""}${piece("주소 30,000건", "사고 직전 주소", "ok", !s.copied)}${piece("가을 대회 신청 1,618건", "14시 7분까지 들어온 것", "old")}</section></div>`;
  }

  /* ── 보존 일수(keep) ── */
  const AGO = 20;
  const keep = s => `<div class="when days"><p class="span"><b>오늘부터 거꾸로 센 날</b><span>보존 기간은 길어도 35일</span></p><div class="strip" role="img" aria-label="최근 ${s.d}일치 백업이 남아 있어요">${Array.from({ length: 35 }, (_, i) => `<i class="${35 - i <= s.d ? "on" : ""} ${35 - i === AGO ? "hit" : ""}"></i>`).join("")}</div>
    <p class="marks3"><span style="left:${((35 - AGO + .5) / 35 * 100).toFixed(1)}%">${AGO}일 전<br>사고</span><span class="end">오늘<br>알아챔</span></p>
    <label><b>${s.d}일</b><input type="range" min="1" max="35" step="1" value="${s.d}" data-act="d" aria-label="자동 백업 보존 기간" aria-valuetext="${s.d}일"></label></div>`;

  /* ── 가린 표(say) ── */
  const CELL = { a1: "저절로 대신한다", a2: "못 돕는다", a3: "똑같이 바뀐다", b1: "사람이 승격한다", b2: "나눠 받는다", b3: "똑같이 바뀐다", c1: "새 DB를 만들 때까지 기다린다", c2: "못 돕는다", c3: "지난 시각의 새 DB를 만든다" };
  const cell = (s, k) => `<td><button type="button" class="veil ${s.open[k] ? "seen" : ""}" data-act="lift" data-arg="${k}" aria-label="${s.open[k] ? CELL[k] : "가린 칸 열기"}">${s.open[k] ? CELL[k] : "눌러 보기"}</button></td>`;
  const sheet = s => `<div class="sheet"><b>칸을 떠올린 다음 눌러서 확인해 보세요</b><table><thead><tr><th></th><th>대기본</th><th>읽기 전용 복제본</th><th>자동 백업</th></tr></thead><tbody>${[["원본이 멈췄다", 1], ["조회가 몰린다", 2], ["잘못 바꿨다", 3]].map(([t, i]) => `<tr><th>${t}</th>${cell(s, "a" + i)}${cell(s, "b" + i)}${cell(s, "c" + i)}</tr>`).join("")}</tbody></table></div>`;

  Lab.start({
    key: "saa-06-restore.v1",
    title: "3만 명의 집 주소가 똑같아졌어요",
    label: "DB 안의 주소를 들여다본 그림 · 참가자 3만 명 가운데 세 명만 보여요",
    bye: "<b>여기까지 했어요.</b> 티셔츠는 모두 맞는 주소로 떠났어요. 이듬해, DB를 Aurora로 옮기고 장애 훈련을 했는데 이상한 일이 생겼어요.",
    after: [["saa-06-aurora", "다음 실습: 장애 훈련은 28초 만에 끝났는데 왜 저장이 안 돼요?", ""]],
    notes: [
      { on: "spread", t: "사본과 백업", b: "따로 설정하지 않으면 대기본과 읽기 전용 복제본은 지금 모습을 따라가요. 그래서 잘못 바꾼 것도 똑같이 따라가고, 지난 모습은 백업에서 찾아요. MySQL은 복제본이 일부러 늦게 따라오게 해 둘 수도 있어요." },
      { on: "when", t: "자동 백업", b: "날마다 DB 전체를 한 번 찍어 두고(스냅샷), 그 뒤에 바뀐 내용을 5분마다 S3에 모아요. 원본과 대기본을 모두 못 쓰게 되면 모아 둔 데까지만 되살려서, 보통 5분 치 안쪽을 잃어요. 보존 기간은 1일에서 35일까지 정하고, 0으로 하면 꺼져요. 읽기 전용 복제본이 있는 원본은 0으로 못 해요." },
      { on: "new", t: "시점 복구(point-in-time recovery)", b: "보존 기간 안에서 시각을 초까지 골라, 그때 모습의 새 DB를 만드는 일이에요. 지금 DB는 그대로 두고 새 주소의 DB가 생겨요. 가장 늦은 시각은 보통 5분 안쪽이에요." },
      { on: "back", t: "복원한 DB의 설정", b: "따로 정하지 않으면 대기본이 없는 한 대로 생겨요. 보안 그룹과 파라미터 그룹(DB 설정 묶음)도 기본값일 수 있어서, 이 DB를 계속 쓰려면 원래 DB와 맞춰야 해요." },
      { on: "keep", t: "35일보다 오래 남기려면", b: "직접 찍는 수동 스냅샷은 지울 때까지 남아요. 대신 찍은 그 순간의 모습만 남아요. 정리 페이지에서 다시 봐요." },
      { on: "spread", t: "이 모형의 단순화", b: "시각, 건수, 걸린 시간은 가상 값이에요. 실제 복원 시간은 DB 크기와 바뀐 양에 따라 달라요. 이 실습에서는 시각을 분 단위로 골라요." }
    ],
    act: { guess },
    scenes: [
      {
        id: "spread", nav: "세 대의 주소", title: "3만 명의 집 주소가 모두 ‘은하로 3’이에요",
        ctx: "마라톤 다음 날 오후 2시 10분이에요. 가을 대회 신청도 받기 시작했어요",
        text: s => says("도윤", "같은 팀 개발자", "큰일 났어요. 참가자 한 분의 티셔츠 받을 주소를 고치다가 WHERE를 빠뜨렸어요. 3만 명 주소가 다 똑같아졌어요! 바로 알아채서 30초 만에 참가자가 주소를 못 고치게 막았고, 접속 로그를 보니 그사이에 저장한 분은 없어요.") +
          "<p>바로 커밋돼서 ROLLBACK으로는 못 되돌려요. 주소는 참가자가 사이트에 직접 적은 것이라 이 DB에만 있어요. 저녁 6시에는 이 주소로 티셔츠를 보내야 해요.</p><p>그래도 DB는 원본과 사본 둘, 모두 세 대예요. 예전 주소가 어딘가 남아 있을까요?</p>" + opts(WHERE, s),
        init: () => ({ guess: null, rep: false, fail: false, last: null }),
        act: { rep: s => { if (!s.guess) return false; s.rep = true; s.last = "rep"; }, fail: s => { if (!s.guess) return false; s.fail = true; s.last = "fail"; } },
        goals: s => [["예상을 고르고, 나머지 두 대를 확인한다", s.rep && s.fail]],
        tell: s => s.rep && s.fail ? [s.guess === "none" ? "ok" : "", s.guess === "none" ? "예상대로 두 곳 모두 바뀌어 있어요" : "예상과 달랐어요 — 두 곳 모두 바뀌어 있어요", "대기본은 원본이 ‘저장됨’이라고 답하기 전에, 복제본은 몇 초 뒤에 똑같이 받아 적어요. 두 사본은 그것이 <b>실수인지 모르고</b> 따라 적었어요."]
          : s.last === "rep" ? ["", "복제본의 주소도 모두 ‘은하로 3’이에요", "몇 초 늦게 따라 적을 뿐이라, 이미 잘못된 주소를 받았어요."]
          : s.last === "fail" ? ["", "대기본의 주소도 모두 ‘은하로 3’이에요", "여기로 넘겨도 사이트에는 같은 주소가 나와요. 원본이 멈췄을 때는 이 방법이 통했지만, 지금은 원본이 고장 난 것이 아니에요."] : null,
        board: spread,
        hint: ["보기에서 하나를 고르면 두 대를 확인할 수 있어요.", "예상을 고르고, 복제본과 대기본에 있는 버튼을 차례로 누르세요."],
        next: "지난 모습이 남은 곳 찾기"
      },
      {
        id: "when", nav: "언제로 되돌릴까", title: "몇 시 몇 분의 모습이 필요할까요?",
        ctx: "세 대는 모두 지금 모습만 갖고 있었어요. 오후 2시 18분이에요",
        text: "<p>필요한 것은 <b>지난 모습</b>이에요. DB를 돌봐 주는 AWS의 RDS가 그것을 따로 남겨 두고 있었어요.</p>" + word("자동 백업", "날마다 DB 전체를 한 번 찍어 두고, 그 뒤에 <b>무엇이 몇 시 몇 초에 바뀌었는지</b> 적은 변경 로그를 5분마다 모아 둬요. 찍어 둔 모습에 그 로그를 원하는 시각까지만 다시 적용하면 그때 모습이 돼요. 아직 안 모은 마지막 몇 분은 고를 수 없어요. 이 DB는 7일치를 남겨요.") +
          "<p>오늘도 많은 분이 주소를 고쳤어요. 잘못된 주소는 하나도 없고, 오늘 고친 주소가 모두 들어 있는 시각을 골라 주세요. 실제로는 복원해야 그때 주소를 볼 수 있지만, 여기서는 어떤 주소가 나올지 미리 보여 줄게요.</p>",
        init: () => ({ m: 0, pick: null }),
        act: { m: (s, v) => { s.m = v; }, set: s => { if (s.pick === s.m) return false; s.pick = s.m; } },
        goals: s => [["잘못된 ‘은하로 3’이 섞이지 않는다", s.pick !== null && s.pick <= BAD], ["오늘 고친 주소가 빠지지 않는다", s.pick === BAD]],
        tell: s => s.pick === null ? null : s.pick === BAD ? ["ok", "사고가 나기 바로 전 모습이에요", "오늘 고친 주소까지 모두 들어 있어요. 14시 7분이 되고 사고까지 20초 동안 저장한 분은 없었어요. 있었다면 시각을 초까지 적으면 돼요."]
          : s.pick > BAD ? ["no", "이미 모두 똑같아진 뒤예요", "변경 로그에 적힌 잘못된 UPDATE까지 다시 적용돼요. 그보다 앞이어야 해요."]
          : ["no", `오늘 고친 주소 가운데 ${lost(s.pick)}건이 없어요`, `${clock(s.pick)} 뒤에 고친 분들은 옛 주소로 돌아가요. 사고 전이기만 하면 되는 것이 아니라, 사고에 가장 가까워야 해요.`],
        board: line,
        hint: ["잘못된 UPDATE는 14시 7분 20초에 실행됐어요. 그 바로 전은 몇 분일까요?", "막대를 14:07에 맞추고 정하세요."],
        next: "복원 버튼을 누르기 전에"
      },
      {
        id: "new", nav: "복원하면", title: "복원하면 지금 DB는 어떻게 될까요?",
        ctx: "14시 7분으로 정했어요",
        text: s => s.p >= 100 ? "<p>지금 쓰는 <code>race-db</code>는 그대로 있고, 14시 7분 모습의 <code>race-db-1407</code>이 따로 생겼어요. 22분이 걸렸고, 접속 주소도 달라요.</p><p>사이트는 아직 원래 DB에 접속해서, 참가자 화면에는 여전히 ‘은하로 3’이 나와요. 이제 이 새 DB로 무엇을 할지 정해야 해요.</p>"
          : "<p>누르기 전에 한 가지가 걸려요. 사이트는 지금도 가을 대회 신청을 받고 있어요. 복원하면 지금 DB에는 무슨 일이 생길까요?</p>" + opts(BACK, s),
        init: () => ({ guess: null, p: 0 }),
        act: { p: (s, v) => { s.p = v; }, go: s => { if (!s.guess) return false; s.p = 1; return { play: ["p", 1, 100, 2600] }; } },
        goals: s => [["예상을 고르고 복원한다", s.p >= 100]],
        tell: s => s.p >= 100 ? [s.guess === "fresh" ? "ok" : "", s.guess === "fresh" ? "예상대로 DB가 하나 더 생겼어요" : "예상과 달랐어요 — DB가 하나 더 생겼어요", s.guess === "back" ? "지금 DB는 되감기지 않아요. 그 덕분에 그사이 들어온 신청이 지워지지 않았어요." : s.guess === "file" ? "파일을 받아서 올릴 일은 없어요. 바로 접속할 수 있는 DB로 만들어 줘요." : "지금 DB는 건드리지 않아요. 그사이 들어온 신청도 그대로 있어요."] : null,
        board: made,
        hint: ["보기에서 하나를 고르면 복원할 수 있어요.", "예상을 고르고 ‘14:07의 모습으로 복원하기’를 누르세요."],
        next: "되찾은 주소를 사이트에"
      },
      {
        id: "back", drag: true, nav: "주소 되찾기", title: "참가자마다 원래 주소가 나오게 해 주세요",
        ctx: "새 DB가 준비됐어요. 오후 2시 40분이에요",
        text: says("한결", "대회 운영 담당", "가을 대회 신청은 계속 들어오고 있죠? 오늘이 첫날이라 한 분도 빠지면 안 돼요. 티셔츠 주소도 6시 전에는 꼭 맞아야 하고요.") + "<p>할 수 있는 일이 둘 있어요.</p>" + word("사이트의 접속 옮기기", "사이트가 접속할 DB를 새 DB로 바꿔요.") + word("주소만 옮기기", "새 DB에서 참가 번호와 주소만 꺼내, 원래 DB에서 번호가 같은 줄의 주소만 바꿔요. 가을 대회 신청은 다른 표에 있어서 건드리지 않아요.") + "<p>원하는 조각을 옮겨 보세요.</p>",
        init: () => ({ site: "old", copied: false, last: null }),
        act: { drop: (s, [what, to]) => { if (what === "site") { if (s.site === to) return false; s.site = to; s.last = "site"; } else { if (to !== "old" || s.copied) return false; s.copied = true; s.last = "addr"; } } },
        goals: s => [["참가자에게 원래 주소가 보인다", s.site === "new" || s.copied], ["가을 대회 신청이 한 건도 빠지지 않는다", !!s.last && s.site === "old"]],
        tell: s => !s.last ? null : s.site === "new" ? ["no", "주소는 돌아왔는데 신청 214건이 사라졌어요", "새 DB는 14시 7분에 멈춘 모습이라 그 뒤에 들어온 신청이 없어요. 신청을 이쪽으로 옮겨 올 수도 있지만, 이 DB는 대기본도 읽기 전용 복제본도 없는 한 대라 그것까지 새로 붙여야 해요."]
          : s.copied ? ["ok", "주소는 제자리로, 신청도 그대로예요", "원래 DB에 쓴 주소는 대기본과 복제본에도 따라 적혀요. 이제 참가자가 주소를 다시 고칠 수 있게 열고, 다 쓴 새 DB는 지우면 돼요. 그사이 들어온 것이 하나도 없었다면 새 DB에 원래 이름을 붙여 접속을 통째로 옮기는 방법도 있어요."]
          : ["", "사이트가 다시 원래 DB를 봐요", "신청은 그대로인데 주소는 아직 잘못됐어요."],
        board: back,
        hint: ["두 DB에서 저마다 맞는 것이 무엇인지 보세요. 틀린 것만 바꾸면 돼요.", "race-db-1407의 ‘주소 30,000건’을 race-db로 옮기세요."],
        next: "저녁 회의에서 나온 질문"
      },
      {
        id: "keep", nav: "늦게 알았다면", title: "20일 뒤에 알았어도 되찾을 수 있나요?",
        ctx: "티셔츠는 모두 맞는 주소로 떠났어요",
        text: says("한결", "대회 운영 담당", "이번에는 도윤 님이 바로 알아챘잖아요. 작년에는 제가 명단을 잘못 올려서 주소가 바뀌었는데, 티셔츠가 반송되고서야 알았어요. 20일이나 걸렸어요. 그런 일이 또 생기면 그때도 되찾을 수 있을까요?") + "<p>자동 백업을 남겨 두는 기간을 <b>보존 기간</b>이라고 해요. 지금은 7일이에요. 20일 뒤에 알아채도 사고 전 모습으로 복원하려면 <b>미리</b> 며칠로 해 둬야 할까요?</p>",
        init: () => ({ d: 7, moved: false }),
        act: { d: (s, v) => { s.d = v; s.moved = true; } },
        goals: s => [["20일 뒤에 알아채도 사고 전으로 복원할 수 있다", s.d > AGO]],
        tell: s => !s.moved ? null : s.d > AGO ? ["ok", `${s.d}일이면 사고 전 모습이 남아 있어요`, `${s.d === 35 ? "35일이 가장 길어요. " : ""}길게 남길수록 백업을 보관하는 값이 늘 수 있어요. 그리고 사고가 난 <b>뒤에</b> 늘리면 이미 지워진 날은 돌아오지 않아요.`]
          : s.d === AGO ? ["no", "사고가 난 그 무렵에서 딱 끊겨요", "20일 전 이맘때부터만 남아 있어요. 사고가 그날 아침이었다면 사고 전 모습은 이미 지워졌어요. 하루는 넉넉히 둬야 해요."]
          : ["no", `${s.d}일이면 사고 전 모습이 이미 지워졌어요`, "보존 기간이 지난 백업은 저절로 지워져요. 이 설정이었다면 한결 님의 작년 일도 되찾을 수 없었어요."],
        board: keep,
        hint: ["사고는 20일 전이에요. 그보다 앞의 모습이 남아 있어야 해요.", "막대를 21일이 넘게 옮기세요."],
        next: "도윤 님의 질문에 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "“DB가 세 대나 있는데 백업이 왜 또 필요해요?”",
        ctx: "보존 기간도 늘려 뒀어요. 도윤 님이 퇴근하기 전에 물어요",
        text: says("도윤", "같은 팀 개발자", "오늘 정말 고마웠어요. 그런데 아직도 헷갈려요. 대기본도 있고 복제본도 있었는데, 왜 거기서는 못 찾은 거예요?") + "<p>그림의 표에서 가린 칸을 떠올려 본 다음 답해도 좋아요.</p>",
        say: {
          ask: "도윤 님에게 답해 주세요.",
          checks: ["두 사본은 지금 모습을 따라가서, 잘못 바꾼 것도 똑같이 적는다", "지난 모습은 백업에 있고, 사고 바로 전 시각을 골라 복원한다", "복원하면 새 DB가 생기고 지금 DB는 그대로라서, 필요한 것만 옮겨 온다"],
          answer: "두 대는 원본이 하는 일을 그대로 따라 적는 사본이에요. 그래서 실수로 바꾼 것도 몇 초 안에 똑같이 적혔어요. 원본이 고장 났을 때는 그게 도움이 되지만, 실수했을 때는 지난 모습이 필요해요. 지난 모습은 날마다 찍어 둔 것과 그 뒤의 변경 기록에 남아 있어요. 사고 바로 전 시각을 고르면 그때 모습의 DB가 따로 하나 생기고, 거기서 주소만 꺼내 왔어요."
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
