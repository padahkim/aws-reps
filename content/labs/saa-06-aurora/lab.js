/* 섹션 6 · 실습 4 — Aurora 에서 앱에 어느 주소를 적고, 읽기용 DB 를 왜 남기나.
   주소 하나가 어느 DB 로 이어지는지는 to() 한 곳에서 정하고, 그림과 판정이 모두 그것을 본다.
   근거: Aurora 사용 설명서 Concepts.AuroraHighAvailability · Aurora.Endpoints.Cluster · Aurora.Endpoints.Reader · Aurora.Overview.StorageReliability,
   re:Post aurora-mysql-db-cluser-read-only-error. 시각과 부하는 가상 값이다. */
(() => {
  "use strict";
  const { says, word, OK, NO } = Lab;
  const AZ = { 1: "a", 2: "b", 3: "c", 4: "a" }; // DB 번호마다 놓인 AZ
  const SAVE = 30, READ = 240; // 대회 날 오후의 부하(가상 값)
  const DB = "M2.5 4c0-1.1 2.5-2 5.5-2s5.500.9 5.500 2v8c0 1.100-2.500 2-5.500 2s-5.500-.9-5.500-2zM2.500 4c0 1.100 2.500 2 5.500 2s5.500-.9 5.500-2";
  const ic = `<svg class="ic" viewBox="0 0 16 16" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DB}"/></svg>`;
  const opts = (list, s) => `<p class="free">맞히지 않아도 괜찮아요. 먼저 예상해 보세요.</p><div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`;
  const guess = (s, k) => { if (s.guess === k) return false; s.guess = k; };

  /* ── 상태 ── w: 지금 원본의 번호. dbs: 있는 DB. off: 멈춘 DB. save, read: 앱에 적힌 주소("c" 클러스터, "r" 리더, 숫자는 DB 한 대) */
  const begin = o => ({ w: 1, dbs: [1, 2, 3], off: [], save: "1", read: "3", ...o });
  const live = s => s.dbs.filter(n => !s.off.includes(n));
  const readers = s => live(s).filter(n => n !== s.w);
  const to = (s, a) => a === "c" ? [s.w] : a === "r" ? readers(s).length ? readers(s) : [s.w] : [+a];
  const saves = s => !s.off.includes(s.w) && to(s, s.save)[0] === s.w && s.save !== "r";
  const NAME = { c: "클러스터 주소", r: "리더 주소" }, CODE = { c: "race.cluster", r: "race.cluster-ro" };
  const code = a => CODE[a] || `race-${a}`, name = a => NAME[a] || `race-${a}의 주소`;
  const load = (s, n) => (to(s, s.save).includes(n) && n === s.w ? SAVE : 0) + (to(s, s.read).includes(n) ? READ / to(s, s.read).length : 0);

  /* ── 그리기 ── */
  const line = (s, kind, label, text, ok, o) => `<div class="use ${ok ? "ok" : "no"}"><b>${label}</b><div class="slot" ${o.drop === kind ? `data-drop="${kind}" aria-label="${label} 주소 칸"` : ""}><code>${code(s[kind])}</code><small>${name(s[kind])}</small></div><p>${text}</p></div>`;
  const app = (s, a, b, o = {}) => `<div class="app"><header>대회 사이트에 적힌 DB 주소</header>${line(s, "save", "저장할 때", a[0], a[1], o)}${line(s, "read", "조회할 때", b[0], b[1], o)}</div>`;
  const inst = (s, n, o) => {
    const off = s.off.includes(n), main = n === s.w, v = o.load ? load(s, n) : 0;
    return `<div class="db ${off ? "off" : main ? "main" : "sub2"}" data-k="db${n}">${ic}<b>race-${n}</b><small>${off ? "멈춤" : main ? "원본" : "읽기용 DB"}</small>${o.load ? `<div class="meter ${v > 100 ? "hot" : ""}"><i><u style="width:${Math.min(100, v / 2.4)}%"></u></i><b>${Math.round(v)}%</b></div>` : ""}${o.trim && !main && !s.down ? `<button type="button" class="do" data-act="cut" data-arg="${n}" aria-label="race-${n} 빼기">빼기</button>` : ""}</div>`;
  };
  const gone = (s, n) => `<div class="db gone" data-k="db${n}">${ic}<b>race-${n}</b><small>뺐어요</small>${s.down ? "" : `<button type="button" class="do" data-act="add" data-arg="${n}" aria-label="race-${n} 되돌리기">되돌리기</button>`}</div>`;
  const cluster = (s, o = {}) => `<div class="clu"><div class="azs">${["a", "b", "c"].map(z => { const down = o.down === z, ns = s.dbs.filter(n => AZ[n] === z); return `<section class="az ${down ? "off" : ""}" data-k="az${z}"><header><b>AZ ${z}</b>${down ? "<span>멈춤</span>" : ""}</header><div class="in">${(ns.map(n => inst(s, n, o)).join("") + (o.trim ? [2, 3, 4].filter(n => AZ[n] === z && !s.dbs.includes(n)).map(n => gone(s, n)).join("") : "")) || '<p class="empty">DB 없음</p>'}</div></section>`; }).join("")}</div>
    <div class="store"><p><b>함께 쓰는 저장소</b> 데이터는 모두 여기에 있어요. 한 AZ가 멈춰도 남아요</p><div>${["a", "b", "c"].map(z => `<span class="${o.down === z ? "off" : ""}"><i></i><i></i>${o.down === z ? "AZ " + z + " 멈춤" : "AZ " + z + "에 두 벌"}</span>`).join("")}</div></div></div>`;

  /* ── 훈련 기록 훑기(split) ── */
  const STEP = ["훈련 시작 전", "멈춘 때", "28초 뒤", "1분 뒤", "20분 뒤"];
  const at = i => begin(i === 0 ? {} : i === 1 ? { off: [1] } : i === 2 ? { w: 2, off: [1] } : { w: 2 });
  const WHAT = ["race-1이 원본이에요", "훈련으로 race-1을 멈췄어요", "장애 조치 끝. race-2가 새 원본이에요", "race-1이 다시 켜졌어요. 이제 읽기용이에요", "그대로예요"];
  const split = s => {
    const c = at(s.t), ok = saves(c);
    const log = ok ? "오류 없음" : s.t < 3 ? "ERROR 2003 … Can't connect to MySQL server on 'race-1'" : "ERROR 1290 … running with the --read-only option";
    return app(c, [ok ? "저장됨" : s.t < 3 ? "race-1이 답하지 않아요" : "race-1이 저장을 거절해요", ok], ["잘 열려요", true]) + `<div class="logs ${ok ? "" : "no"}"><span>사이트 서버의 오류 기록</span><code>${log}</code></div>` + cluster(c) +
      `<div class="slide"><p><b>${STEP[s.t]}</b> ${WHAT[s.t]}</p><input type="range" min="0" max="4" step="1" value="${s.t}" data-act="t" ${s.guess ? "" : "disabled"} aria-label="훈련 기록 훑기" aria-valuetext="${STEP[s.t]}"></div>`;
  };
  const WHY = { late: "race-2가 아직 원본이 되지 못했다", dead: "race-1이 아직 멈춰 있다", role: "race-1은 켜졌지만 저장을 받지 않는다" };

  /* ── 주소 고르기(addr, read) ── */
  const where = (s, a) => to(s, a).map(n => `race-${n}`).join(", ");
  const chips = (s, kind) => `<div class="tray"><p>콘솔에 나온 주소와 지금 이어지는 DB</p>${["c", "r", ...s.dbs.map(String)].map(a => `<button type="button" class="chip" data-k="ad${a}" data-drag="${a}" ${s[kind] === a ? "disabled" : ""}><b>${name(a)}</b><small>지금은 ${where(s, a)}</small></button>`).join("")}</div>`;
  const addr = s => app(s, [saves(s) ? "저장됨" : `저장 거절. ${to(s, s.save).length > 1 ? "읽기용 DB로 이어졌어요" : `race-${to(s, s.save)[0]} DB는 읽기용이에요`}`, saves(s)], ["잘 열려요", true], { drop: "save" }) + chips(s, "save") +
    `<div class="below"><button type="button" class="do" data-act="over">그림에서 훈련 한 번 더 하기 (race-${s.w} 멈춤)</button></div>` + cluster(s);
  const over = s => s.dbs.every(n => load(s, n) <= 100);
  const read = s => app(s, [load(s, s.w) > 100 ? "밀리고 있어요" : "저장됨", load(s, s.w) <= 100], [over(s) ? "잘 열려요" : "늦게 열려요", over(s)], { drop: "read" }) + chips(s, "read") +
    `<div class="below"><button type="button" class="do" data-act="more" ${s.dbs.includes(4) ? "disabled" : ""}>${s.dbs.includes(4) ? "race-4를 만들었어요" : "읽기용 DB 한 대 더 만들기"}</button></div><p class="legend">부하는 DB가 하는 일의 양이고, 숫자는 모두 가상이에요. DB 한 대는 100%까지 견뎌요.</p>` + cluster(s, { load: true });

  /* ── 읽기용을 뺀 채 AZ 멈추기(none) ── */
  const none = s => {
    const ok = saves(s);
    return app(s, [ok ? s.down ? "잠깐 끊겼다가 다시 저장됨" : "저장됨" : "저장 실패. 이어질 DB가 없어요", ok], [ok ? readers(s).length ? "잘 열려요" : "잘 열려요. 읽기용이 없어서 원본이 답해요" : "안 열려요", ok]) + cluster(s, { trim: true, down: s.down ? "a" : "" }) +
      `<div class="below"><button type="button" class="do main" data-act="down">${s.down ? "훈련 전으로 되돌리기" : "AZ a 멈춰 보기 (훈련)"}</button></div>`;
  };

  /* ── 가린 표(say) ── */
  const CELL = { a1: "지금 원본", a2: "새 원본으로 따라간다", b1: "읽기용 DB 가운데 하나", b2: "남은 읽기용 DB로 이어진다", c1: "언제나 그 한 대", c2: "그 한 대가 읽기용이 되면 저장이 거절된다" };
  const cell = (s, k) => `<td><button type="button" class="veil ${s.open[k] ? "seen" : ""}" data-act="lift" data-arg="${k}" aria-label="${s.open[k] ? CELL[k] : "가린 칸 열기"}">${s.open[k] ? CELL[k] : "눌러서 확인"}</button></td>`;
  const sheet = s => `<div class="sheet"><b>칸을 떠올린 다음 눌러서 확인해 보세요</b><table><thead><tr><th>앱에 적은 주소</th><th>이어지는 곳</th><th>장애 조치 뒤</th></tr></thead><tbody>${[["클러스터 주소", "a"], ["리더 주소", "b"], ["DB 한 대의 주소", "c"]].map(([t, k]) => `<tr><th>${t}</th>${cell(s, k + 1)}${cell(s, k + 2)}</tr>`).join("")}</tbody></table></div>`;

  Lab.start({
    key: "saa-06-aurora.v1",
    title: "장애 훈련은 28초 만에 끝났는데 왜 저장이 안 돼요?",
    label: "사이트와 Aurora를 그린 그림 · AZ 하나가 따로 떨어진 데이터센터 묶음",
    bye: "<b>섹션 6의 실습을 모두 했어요.</b> 짧은 문제로 다시 떠올려 보거나, 정리 페이지에서 나머지 기능까지 한 번에 볼 수 있어요.",
    after: [["saa-06-commute", "문제로 떠올리기", ""], ["saa-06-overview", "RDS와 Aurora 한눈에", ""]],
    notes: [
      { on: "split", t: "Aurora", b: "MySQL, PostgreSQL과 호환되는 AWS의 관계형 DB예요. 데이터를 DB 밖의 저장소에 두고, 세 AZ에 모두 여섯 벌을 둬요. DB는 그 저장소를 함께 써요." },
      { on: "split", t: "Aurora 복제본(읽기용 DB)", b: "한 클러스터에 15대까지 둘 수 있어요. 평소에는 조회를 받고, 원본이 멈추면 그 가운데 한 대가 원본이 돼요. 보통 60초 안에, 흔히 30초 안에 끝나요." },
      { on: "split", t: "RDS 때와 달라진 것", b: "작년의 대기본은 평소에 조회를 받지 못했고, 읽기 전용 복제본은 사람이 승격해야 했어요. Aurora의 읽기용 DB는 두 가지를 모두 해요." },
      { on: "addr", t: "클러스터 엔드포인트와 인스턴스 엔드포인트", b: "클러스터 주소의 정식 이름이 클러스터 엔드포인트예요. DB 한 대의 주소는 인스턴스 엔드포인트라고 해요. 앱은 끊긴 연결을 같은 주소로 다시 맺어야 하고, 전에 찾은 주소를 너무 오래 기억해 두면 안 돼요." },
      { on: "read", t: "리더 엔드포인트", b: "리더 주소의 정식 이름이에요. 쿼리마다 나누는 것이 아니라 <b>연결을 맺을 때마다</b> 읽기용 DB 하나를 골라 줘요. 읽기용 DB가 하나도 없으면 원본으로 이어져요." },
      { on: "read", t: "방금 고친 것을 읽을 때", b: "저장소는 함께 쓰지만, 메모리에 담아 둔 것은 DB마다 따로 있어요. 이것을 맞추는 데 아주 짧은 시간이 걸려서, Aurora의 읽기용 DB도 조금 늦을 수 있어요. 고친 바로 뒤에 꼭 새것이 보여야 하면 클러스터 주소에 물어요." },
      { on: "none", t: "읽기용 DB가 없을 때", b: "원본만 고장 나면 Aurora가 같은 AZ에서 되살려요. 보통 10분이 안 걸려요. AZ 전체가 멈추면 사람이 다른 AZ에 DB를 새로 만들어야 해요. 어느 쪽이든 데이터는 저장소에 남아 있어요." },
      { on: "split", t: "이 모형의 단순화", b: "시각과 부하는 가상 값이고, 주소는 뒷부분을 줄여서 적었어요. 오류 글은 MySQL과 호환되는 Aurora의 것이에요. 조회는 똑같이 나뉜다고 봤는데, 실제로는 새로 맺는 연결부터 나뉘어 조금씩 달라요. 장애 조치의 우선순위는 race-1과 race-2를 race-3보다 앞에 뒀다고 봤어요." }
    ],
    act: { guess },
    scenes: [
      {
        id: "split", nav: "훈련 20분 뒤", title: "훈련은 끝났는데 신청이 저장되지 않아요",
        ctx: "이듬해 봄, 마라톤 3주 전이에요. 지난달에 DB를 Aurora로 옮겼어요. DB 한 대가 멈추면 다른 DB가 더 빨리 이어받아요",
        text: s => (s.t > 3 ? `<p>한결 님에게는 <b>DB는 멀쩡하고, 사이트에 적어 둔 주소가 문제</b>라고 답했어요. DB를 만들 때 race-1의 주소를 그대로 적어 뒀거든요.</p><p>이제 그 주소를 바꿔서 신청이 저장되게 해야 해요.</p>`
          : says("한결", "대회 운영 담당", "DB를 일부러 멈춰 보는 장애 훈련이 28초 만에 끝났다고 하셨잖아요. 그런데 20분째 참가 신청을 누르면 ‘저장할 수 없어요’가 떠요. 코스 안내나 신청 내역은 잘 열리는데요.") +
            word("Aurora", "AWS가 만든 관계형 DB예요. 작년에 쓰던 RDS에서는 DB마다 데이터를 따로 가졌는데, Aurora는 DB 밖의 <b>저장소</b> 하나를 DB들이 함께 써요. 기다리기만 하는 예비 DB(대기본)는 없어요. 저장을 받는 원본이 멈추면 조회를 받던 읽기용 DB 한 대가 저절로 원본이 돼요(장애 조치).") +
            "<p>훈련 전까지 사이트는 race-1이라는 DB에 저장해 왔어요. 왜 저장만 안 될까요?</p>" + opts(WHY, s) + (s.guess ? "<p>막대를 끌어 훈련 때 무슨 일이 있었는지 끝까지 훑어보세요.</p>" : "")),
        init: () => ({ guess: null, t: 0 }),
        act: { t: (s, v) => { if (!s.guess) return false; s.t = v; } },
        goals: s => [["예상을 고르고, 훈련 20분 뒤까지 훑어본다", s.t === 4]],
        tell: s => !s.guess || !s.t ? null : s.t === 1 ? ["", "원본이 멈춰서 저장이 끊겼어요", "여기까지는 훈련대로예요."]
          : s.t === 2 ? ["", "race-2가 새 원본이 됐어요", "읽기용이 여럿이면 DB마다 정해 둔 우선순위의 숫자가 작은 쪽이, 같으면 더 큰 DB가 나서요. 여기서는 race-2가 race-3보다 작은 숫자예요. 같은 저장소를 쓰고 있어서 데이터를 옮길 일이 없어 빨라요. 그런데 사이트는 아직 race-1에 저장하려고 해요."]
          : s.t === 3 ? ["", "race-1이 돌아왔어요. 읽기용으로요", "원본은 이미 race-2예요. race-1은 이제 저장을 거절해요."]
          : [s.guess === "role" ? "ok" : "", s.guess === "role" ? "예상대로 race-1이 저장을 받지 않아요" : "예상과 달랐어요 — race-1은 켜졌지만 저장을 받지 않아요", "race-2는 28초 만에 이미 새 원본이 됐어요. 예전의 대기본은 원본의 주소를 물려받았지만, Aurora의 DB는 저마다 자기 주소를 그대로 갖고 있어요. 그래서 사이트만 옛 원본의 주소를 쓰고 있어요."],
        board: split,
        hint: ["보기에서 하나를 고르면 막대를 끌 수 있어요.", "예상을 고르고 막대를 오른쪽 끝까지 끄세요."],
        next: "적어 둔 주소 바꾸기"
      },
      {
        id: "addr", drag: true, nav: "저장할 주소", title: "다음에 또 멈춰도 저장되게 해 주세요",
        ctx: "사이트에는 race-1의 주소가 적혀 있고, 지금 원본은 race-2예요",
        text: says("한결", "대회 운영 담당", "신청은 지금 바로 되게 해 주세요. 그리고 대회 날 또 멈추면, 그때는 아무도 주소를 고치고 있을 틈이 없어요.") +
          "<p>‘저장할 때’ 칸에 적을 주소를 골라 옮긴 다음, 그림에서 훈련을 한 번 더 해서 정말 이어지는지 확인해 보세요. 조회는 지금 잘 열리니 그대로 둘게요.</p>" + word("클러스터", "저장소 하나를 함께 쓰는 DB들의 묶음이에요. 지금은 race-1, race-2, race-3이 한 묶음이에요. 묶음에 주소가 둘(클러스터 주소, 리더 주소) 있고, DB마다 하나씩 더 있어요. AWS는 이런 접속 주소를 <b>엔드포인트</b>라고 불러요. 리더는 ‘읽는 쪽(reader)’이라는 뜻이에요."),
        init: () => begin({ w: 2, kept: false, last: null }),
        act: {
          drop: (s, [a]) => { if (s.save === a) return false; s.save = a; s.kept = false; s.last = "set"; },
          over: s => { const was = saves(s); s.w = s.w === 2 ? 1 : 2; s.kept = was && saves(s); s.last = was ? "broke" : "back"; }
        },
        goals: s => [["신청이 지금 저장된다", saves(s)], ["훈련을 한 번 더 해도 주소를 고치지 않고 저장된다", s.kept]],
        tell: s => !s.last ? null : s.kept ? ["ok", "주소를 그대로 뒀는데 새 원본에 저장돼요", "클러스터 주소는 언제나 <b>지금 원본</b>으로 이어져요. 앱이 DB 세 대를 돌아다니며 원본을 찾게 만들 수도 있지만, 이 주소가 이미 그 일을 해 줘요."]
          : s.save === "r" ? ["no", s.last === "set" ? "저장이 거절돼요" : `원본이 race-${s.w}로 바뀌었는데, 저장은 여전히 거절돼요`, "읽기용 DB가 있으면 리더 주소는 그쪽으로 이어져요. 저장은 원본만 받아요."]
          : s.last === "set" && saves(s) ? ["", "지금은 저장돼요", s.save === "c" ? "다음 훈련에도 이어질까요? 훈련을 한 번 더 해 보세요." : `지금 원본인 race-${s.w}의 주소를 적었어요. 원본이 또 바뀌어도 이어질까요? 훈련을 한 번 더 해 보세요.`]
          : s.last === "back" && saves(s) ? ["", `원본이 다시 바뀌어서, 지금은 저장돼요`, "훈련을 한 번 더 해서, 사이트에 적힌 DB가 다시 원본이 됐어요. 급할 때는 일부러 이렇게 할 수도 있어요. 그런데 다음에 또 바뀌면 어떻게 될까요?"]
          : s.last === "broke" ? ["no", "원본이 바뀌자 또 저장이 안 돼요", `race-${s.save}의 주소는 언제나 그 한 대로만 이어져요. 원본이 바뀔 때마다 사람이 고쳐야 해요.`]
          : ["no", s.last === "set" ? "이 DB는 지금 읽기용이에요" : `원본이 race-${s.w}로 바뀌었는데, 적은 DB는 여전히 읽기용이에요`, `사이트에 적힌 race-${s.save} DB는 저장을 거절해요. 지금 원본은 race-${s.w} DB예요.`],
        board: addr,
        hint: ["주소마다 ‘지금 이어지는 DB’가 적혀 있어요. 훈련을 하면 어느 주소의 것이 따라 바뀌나요?", "‘클러스터 주소’를 ‘저장할 때’ 칸에 옮기고 훈련을 한 번 더 하세요."],
        next: "3주 뒤, 대회 날"
      },
      {
        id: "read", drag: true, nav: "조회할 주소", title: "읽기용 DB 한 대는 왜 놀고 있어요?",
        ctx: "대회 날 오후예요. 올해는 참가자가 크게 늘었어요. 순위표는 캐시가 맡고, 저마다 다른 ‘내 기록’ 조회가 DB로 와요",
        text: says("도윤", "같은 팀 개발자", "기록이 늦게 열린다고 해서 보니 읽기용 DB가 두 대인데 race-3만 넘치고 race-2는 놀고 있어요. 한 대 더 만들면 될까요?") +
          "<p>봄 훈련을 마치면서 원본을 race-1로 돌려놨어요. 그때 저장할 주소만 고치고 ‘조회할 때’ 칸에는 race-3의 주소를 그대로 뒀어요. 주소를 바꾸거나 DB를 더 만들어서, 기록이 잘 열리게 해 주세요.</p>",
        init: () => begin({ w: 1, save: "c", last: null }),
        act: {
          drop: (s, [a]) => { if (s.read === a) return false; s.read = a; s.last = "set"; },
          more: s => { if (s.dbs.includes(4)) return false; s.dbs.push(4); s.last = "more"; }
        },
        goals: s => [["어느 DB도 100%를 넘지 않는다", over(s)]],
        tell: s => !s.last ? null : over(s) ? ["ok", "세 대가 조회를 나눠 받아요", "리더 주소는 사이트가 연결을 맺을 때마다 읽기용 DB 하나를 골라 줘요. 도윤 님 말대로 한 대가 더 필요했지만, 주소부터 바꿔야 새 DB에도 일이 가요. 원본이 바뀌어도 리더 주소는 그때 읽기용인 DB로 이어져요. 다만 저장소를 함께 써도 읽기용 DB가 아주 조금 늦을 수 있어서, <b>방금 고친 것</b>을 바로 보여 줄 화면은 여전히 클러스터 주소에 물어요."]
          : to(s, s.read).includes(s.w) ? ["no", "원본이 조회까지 떠안았어요", `${s.read === "c" ? "클러스터 주소는 언제나 원본으로 이어져요." : "race-1은 지금 원본이에요."} 기록 저장이 밀리고, 읽기용 DB는 모두 놀아요.`]
          : s.read === "r" ? ["", "이제 읽기용 DB가 모두 일해요", "조회를 두 대가 나눠 받아서 120%씩이에요. 아직 조금 넘쳐요."]
          : s.last === "more" ? ["no", "새로 만든 race-4도 놀고 있어요", `사이트는 여전히 race-${s.read}에만 물어요. 몇 대를 더 만들어도 같아요.`]
          : ["no", "넘치는 DB만 바뀌었어요", "한 대의 주소를 적으면 언제나 그 한 대만 바빠요."],
        board: read,
        hint: ["읽기용 DB 여러 대로 이어지는 주소가 있어요.", "‘리더 주소’를 ‘조회할 때’ 칸에 옮기고, 읽기용 DB를 한 대 더 만드세요."],
        next: "대회가 끝난 뒤의 부탁"
      },
      {
        id: "none", nav: "다 빼도 될까", title: "조회가 없으니 읽기용은 다 빼도 되죠?",
        ctx: "대회가 끝나고 두 달 뒤예요. 가을 대회 신청을 선착순으로 받고 있어요",
        text: says("한결", "대회 운영 담당", "요즘은 조회가 거의 없는데 DB 네 대 값이 그대로 나가요. 데이터는 세 AZ에 다 있다면서요? 그럼 읽기용은 다 빼도 되죠? 신청은 선착순이라 도중에 멈추면 안 돼요.") +
          "<p>DB를 빼 보고, 원본이 있는 AZ a를 멈춰서 신청이 이어지는지 확인해 보세요. 실제 DB는 그대로 두고 그림에서만 해 봐요.</p>",
        init: () => begin({ w: 1, dbs: [1, 2, 3, 4], save: "c", read: "r", down: false, moved: false, kept: 0 }),
        act: {
          cut: (s, n) => { if (s.down) return false; s.dbs = s.dbs.filter(x => x !== +n); s.moved = true; s.kept = 0; },
          add: (s, n) => { if (s.down || s.dbs.includes(+n)) return false; s.dbs = [...s.dbs, +n].sort(); s.kept = 0; },
          down: s => {
            s.down = !s.down; s.moved = true;
            s.off = s.down ? s.dbs.filter(n => AZ[n] === "a") : []; s.w = 1;
            if (s.down) { const next = live(s)[0]; if (next) { s.w = next; s.kept = next; } }
          }
        },
        goals: s => [["DB를 네 대에서 두 대 이하로 줄인다", s.dbs.length <= 2], ["AZ a가 멈춰도 신청이 이어진다", s.kept > 0]],
        tell: s => !s.moved ? null
          : !s.down && s.kept ? s.dbs.length > 2 ? ["", "신청이 이어지는 것은 확인했어요", "이제 읽기용 DB를 더 빼 보고, AZ a를 다시 멈춰 보세요."] : ["ok", "읽기용을 한 대만 남겨도 신청이 이어졌어요", `훈련 때 race-${s.kept} 한 대가 원본을 대신했어요.`]
          : !s.down ? ["", s.dbs.length > 1 ? `읽기용 DB가 ${s.dbs.length - 1}대 있어요` : "읽기용 DB가 하나도 없어요", "이대로 AZ a가 멈추면 신청이 이어질까요? 멈춰 보세요."]
          : !saves(s) ? s.dbs.length > 1 ? ["no", "두 대가 함께 멈췄어요", "남긴 race-4도 원본과 같은 AZ a에 있어요. 대신할 DB는 다른 AZ에 있어야 해요."]
            : ["no", "데이터는 그대로인데 저장을 받을 DB가 없어요", "저장소는 세 AZ에 있지만 DB는 한 대뿐이었어요. AZ 전체가 멈췄으니 사람이 다른 AZ에 DB를 새로 만들 때까지 신청을 못 받아요."]
          : s.dbs.length > 2 ? ["", "신청은 이어져요. 그런데 더 줄일 수 있어요", `race-${s.w} 한 대가 원본을 대신했어요. 훈련 전으로 되돌리고 더 빼 보세요.`]
          : ["ok", "읽기용을 한 대만 남겨도 신청이 이어져요", `남은 race-${s.w} DB가 원본을 대신했어요. 한결 님에게는 <b>다른 AZ에 한 대는 남기자</b>고 답했어요. 그 한 대는 평소에 얼마 안 되는 조회도 받아 줘요.`],
        board: none,
        hint: ["저장소가 살아 있어도 저장을 받아 줄 DB가 한 대는 있어야 해요. 어느 AZ에 있어야 할까요?", "race-4와 race-3을 빼고 race-2를 남긴 다음 AZ a를 멈추세요."],
        next: "도윤 님의 질문에 답하기"
      },
      {
        id: "say", nav: "내 말로", title: "“훈련 때 왜 저장만 안 됐던 거예요?”",
        ctx: "가을 대회를 준비하며 도윤 님이 설정을 넘겨받아요",
        text: says("도윤", "같은 팀 개발자", "대회 날 조회할 주소를 바꾼 건 저도 봤어요. 그런데 봄 훈련은 28초 만에 끝났는데도 20분이나 저장이 안 됐다면서요. 그때 뭐가 잘못됐고, 왜 저장과 조회에 다른 주소를 적어요?") + "<p>그림의 표에서 가린 칸을 떠올려 본 다음 답해도 좋아요.</p>",
        say: {
          ask: "도윤 님에게 답해 주세요.",
          checks: ["그때는 DB 한 대의 주소를 적어 뒀고, 그 DB가 읽기용이 됐다", "저장은 언제나 지금 원본으로 이어지는 클러스터 주소에 한다", "조회는 읽기용 DB에 나눠 주는 리더 주소에 하고, 방금 고친 것만 클러스터 주소에 묻는다"],
          answer: "race-2가 28초 만에 새 원본이 된 건 맞아요. 그런데 사이트에는 옛 원본인 race-1의 주소가 적혀 있었고, race-1은 읽기용으로 돌아와서 저장을 거절했어요. 그래서 저장은 지금 원본을 따라가는 클러스터 주소로, 조회는 읽기용 DB에 나눠 주는 리더 주소로 바꿨어요. 방금 고친 것을 바로 읽을 때만 클러스터 주소에 물어요. 이제 원본이 바뀌거나 DB를 더 만들어도 주소를 고칠 일이 없어요."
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
