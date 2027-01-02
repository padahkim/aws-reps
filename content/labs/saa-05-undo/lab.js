/* 섹션 5 · 실습 1 — 덮어쓰고 지운 파일 되살리기.
   더미(pile)는 맨 위가 0번이다. 종이 { id, p(포스터), from? } 또는 삭제 마커 { id, mark }.
   동작의 근거: S3 사용 설명서의 versioning-workflows · RestoringPreviousVersions · intro-lifecycle-rules */
(() => {
  "use strict";
  const { esc, OK, NO, says, word, rule } = Lab;

  /* ── 포스터 그림 ── [날짜, 설명, 바탕, 달, 공연 이름]
     사고: 봄 공연 포스터를 열어 여름 것을 만들다가 그대로 저장했다. 편집 화면이 버킷에 바로 저장해서 다른 사본이 없다. */
  const POSTER = {
    good: ["4월 12일", "다시 만든 봄 공연", "#1f3d73", "#ffd76a", "봄밤 콘서트"],
    summer: ["7월 4일", "잘못 저장한 여름 공연", "#8d2f4f", "#ffc9b0", "여름밤 콘서트"],
    hot: ["4월 12일", "‘매진 임박’을 붙임", "#0f5f59", "#ffe08a", "봄밤 콘서트"],
    more: ["4월 19일", "내일 알릴 연장 공연", "#5a3a8c", "#f7c6e0", "봄밤 콘서트"]
  };
  const art = k => { const [, , bg, moon] = POSTER[k]; return `<svg class="art" viewBox="0 0 60 80" aria-hidden="true"><rect width="60" height="80" fill="${bg}"/><circle cx="42" cy="20" r="10" fill="${moon}"/><path d="M0 62 Q14 44 30 58 T60 50 V80 H0Z" fill="${moon}" opacity=".32"/><path d="M0 70 Q20 56 38 68 T60 64 V80 H0Z" fill="${moon}" opacity=".5"/><path d="M14 38v14m0-14 9-2v13" stroke="${moon}" stroke-width="2" fill="none"/><circle cx="11.5" cy="53" r="3" fill="${moon}"/><circle cx="20.5" cy="50" r="3" fill="${moon}"/></svg>`; };

  /* ── 더미 ── */
  const pile = (...ps) => ({ ver: true, n: ps.length, pile: ps.map((p, i) => p === "mark" ? { id: i, mark: true } : { id: i, p }) });
  const put = (s, p, from) => { const x = { id: s.n++, p, from }; s.pile = s.ver ? [x, ...s.pile] : [x]; };
  const erase = s => { s.pile = s.ver ? [{ id: s.n++, mark: true }, ...s.pile] : []; };
  const seen = s => s.pile[0] && s.pile[0].p;
  const has = (s, p) => s.pile.some(x => x.p === p);
  /** 끌어 놓기: 종이 → 맨 위(복사) 또는 휴지통(그 버전만 영영 지우기), 새 포스터 → 버킷 */
  function move(s, [what, where]) {
    if (what.startsWith("new:")) { if (where !== "top") return false; put(s, what.slice(4)); s.last = { did: "put" }; return; }
    const x = s.pile.find(y => y.id === +what);
    if (!x) return false;
    if (where === "bin") { s.pile = s.pile.filter(y => y !== x); s.last = { did: x.mark ? "peel" : "kill", p: x.p }; return; }
    if (x.mark) return false;
    put(s, x.p, true); s.last = { did: "copy", p: x.p };
  }

  /* ── 그리기 ── */
  const phone = s => { const p = seen(s); return `<figure class="phone ${p ? "" : "gone"}"><figcaption>손님이 보는 사이트</figcaption><div>${p ? art(p) + `<b>${POSTER[p][4]}</b><span>${POSTER[p][0]}</span>` : `<i>404</i><span>${s.pile.length || s.emptied ? "파일을 찾을 수 없어요" : "아직 비어 있어요"}</span>`}</div></figure>`; };
  function sheets(s, { drag } = {}) {
    return s.pile.map((x, i) => {
      const [date, sub] = x.mark ? ["삭제 마커", "‘지웠다’는 표시예요. 포스터가 아니에요"] : POSTER[x.p];
      const body = `${x.mark ? '<span class="tomb" aria-hidden="true">삭제</span>' : art(x.p)}<span class="what"><b>${date}</b><small>${sub}${x.from ? " · 복사한 것" : ""}</small></span><em>${i ? "이전 버전" : "맨 위 · 손님이 봄"}</em>`;
      const cls = `sheet ${x.mark ? "mark" : ""} ${i ? "" : "first"}`;
      if (drag) return `<li data-k="s${x.id}"><button type="button" class="${cls}" data-drag="${x.id}">${body}</button></li>`;
      return `<li data-k="s${x.id}"><div class="${cls}">${body}</div></li>`;
    }).join("");
  }
  const bucket = (s, o = {}) => `<div class="bucket" ${o.tray ? 'data-drop="top"' : ""}>
      <div class="lid"><b>버킷</b><code>poster.png</code>${o.sw || (s.ver ? '<span class="on">버전 관리 켜짐</span>' : "")}</div>
      ${o.slot ? `<div class="slot" data-drop="top">옛 종이를 여기 놓으면 맨 위에 <b>복사</b>돼요</div>` : ""}
      <ol class="pile">${o.closed ? `<li><button type="button" class="closed" data-act="find">poster.png 열어서 어제 것 찾기</button></li>` : sheets(s, o) || '<li class="none">아무것도 없어요</li>'}</ol>
      ${o.slot ? `<div class="bin" data-drop="bin">여기 놓으면 그 한 장만 <b>영영</b> 지워요</div>` : ""}
    </div>`;
  const cost = s => { const n = s.pile.filter(x => x.p).length; return `<div class="cost"><span>보관료</span><i aria-hidden="true">${"<u></u>".repeat(n)}</i><b>${n}장 값</b></div>`; };
  const scene = (s, o) => `<div class="desk"><div class="left">${phone(s)}${o.noCost ? "" : cost(s)}</div>${bucket(s, o)}</div>${o.below || ""}`;
  const tray = (list, label) => `<div class="tray"><span>${label}</span><div>${list.map(p => `<button type="button" class="card" data-k="n${p}" data-drag="new:${p}">${art(p)}<span class="what"><b>${POSTER[p][0]}</b><small>${POSTER[p][1]}</small></span></button>`).join("")}</div></div>`;
  const AFTER = { none: "석 장 다 사라진다", top: "맨 위 한 장만 사라진다", all: "석 장 다 그대로 남는다" };
  const MAP = `<div class="map" role="img" aria-label="서울 리전 안에 S3 버킷과 VPC가 나란히 있다. 버킷은 VPC 밖에 있다."><b>서울 리전</b><span class="here">S3 버킷<small>지금 보는 곳</small></span><span>VPC<small>섹션 1에서 본 내 네트워크</small></span></div>`;

  /* ── 옛 버전 남기기(bill) ──
     가로축은 '이전 버전이 된 지 며칠'이다. cut 을 넘긴 종이는 규칙이 지운다. back 은 꺼내 보려는 종이의 나이. */
  const ALL = Infinity;
  const JOB = {
    poster: { name: "포스터 버킷", edit: "백 일 동안 날마다 한 번 덮어썼어요", every: 1, span: 100, need: 14, cap: 3500, max: 101, cut: v => v > 100 ? ALL : v, back: v => v, ago: v => `${v}일 전`, marks: [[14, "2주"], [30, "30일"], [60, "60일"], [100, "100일"]] },
    deal: { name: "계약서 버킷", edit: "26개월 동안 한 달에 한 번 덮어썼어요", every: 30, span: 780, need: 720, cap: 0, max: 26, cut: v => v > 25 ? ALL : v === 24 ? 730 : v * 30, back: v => v * 30, ago: v => v % 12 ? `${v}개월 전` : `${v / 12}년 전`, marks: [[180, "6개월"], [360, "1년"], [720, "2년"]] }
  };
  const left = (j, cut) => 1 + Math.floor(Math.min(j.span, cut) / j.every);
  const inCap = (j, cut) => !j.cap || left(j, cut) * 100 <= j.cap;
  const state = (id, s) => { const j = JOB[id], r = s[id], cut = j.cut(r.cut), back = j.back(r.back), n = left(j, cut); return { j, r, cut, back, n, got: back <= cut, cap: inCap(j, cut) }; };
  const billOk = (id, s) => { const x = state(id, s); return x.got && x.cap && x.back >= x.j.need && x.cut >= x.j.need; };
  const cutName = (id, v) => { const c = JOB[id].cut(v); return c === ALL ? "지우지 않기" : `${c}일 뒤 지우기`; };
  function job(id, s) {
    const { j, r, cut, back, n, got, cap } = state(id, s), N = Math.floor(j.span / j.every), pc = d => (d / j.span * 100).toFixed(2) + "%";
    const top = id === "poster" ? 101 : 26, top2 = id === "poster" ? 100 : 26;
    return `<section class="job" data-k="${id}"><header><b>${j.name}</b><span>${j.edit}</span></header>
      <div class="ages"><div class="strip" role="img" aria-label="종이 ${n}장이 남고 ${N + 1 - n}장은 지워져요">${Array.from({ length: N }, (_, i) => `<i class="${(i + 1) * j.every <= cut ? "" : "cut"}"></i>`).join("")}<u class="${got ? "ok" : "no"}" style="left:${pc(back)}"><span class="${back / j.span > .6 ? "l" : ""}">${got ? OK : NO}${j.ago(r.back)} 종이 ${got ? "있어요" : "지워졌어요"}</span></u></div>
      <div class="marks2"><span>지금</span>${j.marks.map(([d, t]) => `<span style="left:${pc(d)}">${t}</span>`).join("")}</div></div>
      <div class="dials"><label><span>옛 버전이 된 지 <b>${cutName(id, r.cut)}</b></span><input type="range" min="1" max="${top}" value="${r.cut}" data-act="${id}Cut" aria-label="${j.name}: 옛 버전을 지울 날" aria-valuetext="${cutName(id, r.cut)}"></label>
      <label><span>꺼내 볼 종이 <b>${j.ago(r.back)}</b></span><input type="range" min="1" max="${top2}" value="${r.back}" data-act="${id}Back" aria-label="${j.name}: 꺼내 볼 종이" aria-valuetext="${j.ago(r.back)}"></label>
      <p class="pay ${cap ? "" : "no"}"><b>종이 ${n}장 · 한 달 ${(n * 100).toLocaleString()}원</b><small>${j.cap ? `${cap ? "한도" : "한도를 넘었어요."} ${j.cap.toLocaleString()}원` : "정해 둔 한도 없음"}</small></p></div></section>`;
  }

  Lab.start({
    key: "saa-05-undo.v1",
    title: "어제 포스터를 돌려주세요",
    label: "버킷 안을 그린 그림 · 종이 한 장이 파일의 버전 하나",
    bye: "<b>여기까지 했어요.</b> 그림은 그대로 마음대로 써 봐도 돼요. 다음은 실습 ‘싼 곳으로 옮겼는데 요금이 늘었다’예요. 큰 화면에서 열려요. 휴대폰이라면 ‘영수증 한 장만 보여 주기’로 가세요.",
    notes: [
      { on: "lost", t: "S3 버킷과 객체", b: "S3는 파일을 맡기는 AWS 서비스예요. 버킷은 파일을 담는 통이고, 담긴 파일 하나를 객체라고 불러요. 객체는 이름(키)으로 찾아요. 버킷은 리전 하나에 속하고 VPC 밖에 있어요." },
      { on: "lost", t: "버전 관리(Versioning)", b: "켜 두면 같은 이름으로 덮어써도 이전 것이 남아요. 처음에는 꺼져 있고, 켜기 전에 덮어쓴 것은 돌아오지 않아요." },
      { on: "stack", t: "삭제 마커", b: "버전 관리를 켠 버킷에서 이름만 대고 지우면 얹히는 ‘지웠다’는 표시예요. 아래 버전은 그대로 남아요." },
      { on: "back", t: "되살리는 두 길", b: "맨 위에 있는 것(삭제 마커나 새 버전)을 지우거나, 옛 버전을 복사해 맨 위에 올려요. 복사하면 사라지는 버전이 없어요." },
      { on: "bill", t: "이전 버전을 지우는 규칙", b: "수명 주기 규칙으로 ‘이전 버전이 된 지 며칠이 지나면 지우기’를 걸어요. 버전마다 파일 전체 값을 내기 때문에 필요해요. 규칙이 지운 버전은 되살릴 수 없어요." },
      { on: "lost", t: "이 모형의 단순화", b: "버전 관리는 한 번 켜면 끄는 대신 ‘일시 중지’만 할 수 있어요. 모형에서는 뺐어요. 요금은 가상 값이고, 삭제 마커의 아주 작은 보관료와 요청 비용도 뺐어요." }
    ],
    act: { drop: move },
    scenes: [
      {
        id: "lost", nav: "사라진 어제 것", title: "어제 포스터를 돌려주세요",
        ctx: "예매 회사의 파일 담당이 된 첫날이에요",
        text: says("민서", "공연 기획팀", "여름 공연 포스터를 만들려고 봄 공연 것을 열어 고쳤는데, 그대로 [저장]을 눌렀어요. 봄 공연은 아직 표를 파는 중이에요. 어제 것으로 돌려주세요!") +
          `<p>포스터는 사이트의 편집 화면에서 만들어요. 저장하면 <b>S3 버킷</b>의 <code>poster.png</code>로 바로 들어가서, 따로 받아 둔 사본이 없대요.</p>` +
          word("S3", "파일을 맡기는 AWS 서비스예요.") + word("버킷", "파일을 담는 통이에요. 이름으로 파일을 찾아요."),
        init: () => ({ ...pile("summer"), ver: false, open: false }),
        act: { find: s => { s.open = true; }, ver: s => { if (s.ver) return false; s.ver = true; } },
        goals: s => [["버킷에서 어제 것을 찾아본다", s.open], ["버전 관리를 켜고 버킷을 다시 본다", s.open && s.ver]],
        tell: s => s.open && s.ver ? ["no", "켰지만 어제 것은 돌아오지 않아요", "버전 관리는 <b>켠 뒤에</b> 바뀌는 것부터 남겨요. 지금 있는 한 장부터 쌓이기 시작해요."]
          : s.open ? ["no", "한 장뿐이에요", "같은 이름으로 저장하면 덮어써요. 봄 공연 포스터는 그때 사라졌어요. 옛것을 남기는 설정인 <b>버전 관리</b>가 꺼져 있었거든요."]
          : s.ver ? ["", "버전 관리를 켰어요", "켜 두면 덮어써도 옛것이 남는 설정이에요. 이제 버킷을 열어 어제 것이 있는지 보세요."] : null,
        board: s => MAP + scene(s, { closed: !s.open, noCost: true, sw: `<button type="button" class="sw" role="switch" aria-checked="${s.ver}" data-act="ver"><i></i>버전 관리</button>` }),
        hint: ["먼저 버킷 안을 열어 보세요.", "‘poster.png 열어서 어제 것 찾기’를 누르고, 그다음 ‘버전 관리’ 스위치를 켜세요."],
        next: "이번에는 켜 두고 덮어써 보기"
      },
      {
        id: "stack", drag: s => s.pile.length < 3, nav: "쌓이는 종이", title: "켜 둔 버킷에서 지우면 무엇이 남을까요?",
        ctx: "버전 관리를 켰어요. 봄 공연 포스터는 민서 님이 처음부터 다시 만들었어요",
        text: s => s.done ? "<p>왼쪽 손님 화면과 오른쪽 버킷을 견줘 보세요. 포스터는 <b>석 장 다</b> 그대로 있어요.</p>" : s.pile.length < 3
          ? "<p>봄 공연 포스터 두 장을 <b>한 장씩 차례로</b> 버킷에 저장해 보세요. 이름은 모두 <code>poster.png</code>예요.</p><p>손님이 사이트를 열면 버킷은 <b>맨 위 한 장만</b> 보여 줘요.</p>"
          : says("민서", "공연 기획팀", "안 쓰는 파일을 정리하고 있어요. poster.png도 지워 주세요.") + `<p>파일 이름 <code>poster.png</code>로 지우면, 버킷에 있던 석 장은 어떻게 될까요?</p><div class="opts">${Object.entries(AFTER).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`,
        init: () => ({ ...pile("summer"), guess: null, done: false }),
        act: {
          guess: (s, k) => { if (s.guess === k) return false; s.guess = k; },
          cut: s => { if (!s.guess) return false; erase(s); s.done = true; }
        },
        goals: s => [["포스터를 두 번 덮어쓴다", s.pile.length >= 3], ["어떻게 될지 예상하고 poster.png를 지운다", s.done]],
        tell: s => s.done ? [s.guess === "all" ? "ok" : "", s.guess === "all" ? "예상대로 석 장 다 남았어요" : "예상과 달랐어요 — 석 장 다 남았어요", "이름으로 지우면 포스터를 없애지 않아요. 맨 위에 ‘지웠다’는 표시인 <b>삭제 마커</b>를 한 장 얹을 뿐이에요. 손님은 맨 위만 보는데 거기에 포스터가 없으니 404가 나와요."]
          : s.pile.length === 2 ? ["", `${s.pile.length}장이 됐어요`, `손님은 맨 위 것만 봐요. 보관료는 <b>버전마다</b> 내요. 바뀐 부분이 아니라 파일 전체 값이에요.`] : null,
        board: s => scene(s, {
          tray: s.pile.length < 3,
          below: s.done ? "" : s.pile.length < 3 ? tray(["good", "hot"].filter(p => !has(s, p)).slice(0, 1), has(s, "good") ? "이어서 올릴 포스터" : "올릴 포스터")
            : `<div class="below"><button type="button" class="do main" data-act="cut" ${s.guess ? "" : "disabled"}>${s.guess ? "poster.png 지우기" : "먼저 예상을 골라 주세요"}</button></div>`
        }),
        hint: s => s.pile.length < 3 ? ["아래의 포스터를 버킷 위로 가져가세요.", "포스터를 한 번 누르고 버킷을 누르세요. 두 장 모두 올리면 돼요."] : ["맞히지 않아도 괜찮아요. 하나를 고르면 지우기 버튼이 켜져요.", "예상을 하나 고르고 ‘poster.png 지우기’를 누르세요."],
        next: "지운 포스터 되살리기"
      },
      {
        id: "back", drag: true, nav: "되살리기", title: "지운 포스터를 다시 보여 주세요",
        ctx: "방금 지워서 손님 화면이 비었어요",
        text: says("민서", "공연 기획팀", "앗, 지금 쓰는 포스터였어요! 표를 파는 중이라 급해요. 지우기 직전 것이 다시 나오게 해 주세요.") + "<p>지우는 방법은 둘이에요. 조금 전에는 첫째 방법으로 지웠어요.</p>" +
          word("파일 이름으로 지우기", "포스터는 다 남고, 맨 위에 삭제 마커가 얹혀요.") + word("한 장을 골라 지우기", "고른 한 장만 영영 사라져요. 삭제 마커도 한 장으로 쳐요.") +
          "<p>손님은 <b>맨 위 한 장만</b> 봐요. 어떻게 하면 ‘매진 임박’이 맨 위에 올까요?</p>",
        init: () => pile("mark", "hot", "good", "summer"),
        goals: s => [["손님에게 ‘매진 임박’ 포스터가 보인다", seen(s) === "hot"]],
        tell: s => !s.last ? null : seen(s) === "hot" ? ["ok", s.last.did === "peel" ? "마커를 떼니 바로 아래 것이 보여요" : "복사한 종이가 마커 위로 올라갔어요", s.last.did === "peel" ? "‘지웠다’는 표시를 없앴으니 지우기가 <b>취소된</b> 셈이에요. ‘매진 임박’을 맨 위에 복사해도 돼요. 둘 다 맞는 방법이에요." : "손님은 맨 위 것을 봐요. 삭제 마커만 떼어 내도 돼요. 둘 다 맞는 방법이에요."]
          : !has(s, "hot") ? ["no", "‘매진 임박’ 포스터가 영영 사라졌어요", "버전을 콕 집어 지우면 마커도 남지 않아요. 실제로는 되돌릴 수 없어요. 여기서는 ‘한 번 전으로’를 누르세요."]
          : seen(s) ? ["no", "포스터는 나오는데 직전 것이 아니에요", `지금은 ${POSTER[seen(s)][0]} 포스터(${POSTER[seen(s)][1]})가 보여요. 지우기 직전에는 ‘매진 임박’이 맨 위였어요.`]
          : ["no", `${POSTER[s.last.p][0]}(${POSTER[s.last.p][1]}) 포스터 한 장만 사라졌어요`, `맨 위에 있던 것이 아니라서 손님 화면은 그대로예요. 맨 위에는 아직 <b>삭제 마커</b>가 있어서 손님은 404를 봐요. 손님 화면을 바꾸려면 <b>맨 위</b>를 바꿔야 해요.`],
        board: s => scene(s, { slot: true, drag: true }),
        hint: ["맨 위를 막고 있는 것이 무엇인가요? 그것도 골라 지울 수 있어요.", "맨 위의 삭제 마커를 아래쪽 ‘영영 지워요’ 칸으로 끌어 보세요."],
        next: "지운 게 아니라 덮어썼다면?"
      },
      {
        id: "swap", drag: true, nav: "둘 다 필요할 때", title: "옛것을 보여 주고, 새것도 지켜 주세요",
        ctx: "이번에는 지운 것이 아니라 덮어썼어요",
        text: says("민서", "공연 기획팀", "내일 알릴 연장 공연 포스터를 하루 일찍 저장해 버렸어요. 오늘은 전 포스터를 보여 주세요. 연장 공연 것도 여기에만 있고, 내일 쓸 거예요.") + "<p>조금 전에는 맨 위의 것을 떼어 냈죠. 이번에도 그러면 될까요?</p>",
        init: () => pile("more", "hot", "good"),
        goals: s => [["오늘은 ‘매진 임박’ 포스터가 보인다", seen(s) === "hot"], ["연장 공연 포스터도 버킷에 남아 있다", !!s.last && has(s, "more")]],
        tell: s => !s.last ? null : !has(s, "more") ? ["no", "내일 쓸 포스터가 사라졌어요", "전 포스터는 보이지만 새것을 <b>영영</b> 지웠어요. 내일 올릴 것이 없어요. ‘한 번 전으로’를 누르고 다른 방법을 써 보세요."]
          : seen(s) === "hot" ? ["ok", "전 포스터가 보이고, 새것도 바로 아래에 있어요", "옛 버전을 복사해 올리면 <b>아무것도 사라지지 않아요</b>. 대신 종이가 한 장 늘어서 보관료도 한 장 값이 늘어요."]
          : ["no", "아직 전 포스터가 아니에요", `손님에게는 ${POSTER[seen(s)][0]} 포스터(${POSTER[seen(s)][1]})가 보여요. 오늘 보여 줄 것은 ‘매진 임박’이에요.`],
        board: s => scene(s, { slot: true, drag: true }),
        hint: ["맨 위를 지우면 새것이 사라져요. 지우지 않고 맨 위를 바꾸려면요?", "‘매진 임박’ 종이를 위쪽 ‘복사돼요’ 칸으로 끌어 보세요."],
        next: "계속 쌓이면 요금은?"
      },
      {
        id: "bill", nav: "언제까지 남길까", title: "옛 버전을 며칠이나 남길까요?",
        ctx: "덮어쓸 때마다 종이가 늘었어요",
        text: s => (s.two
          ? says("도윤", "계약 담당", "계약서는 2년 안에 쓰던 것이면 어느 버전이든 내놓아야 해요.") + "<p>계약서 버킷에도 포스터처럼 30일을 걸어 뒀어요. 그대로 두어도 될까요?</p>"
          : says("민서", "공연 기획팀", "잘못 저장한 건 2주 안에만 되돌릴 수 있으면 돼요. 옛것까지 해서 한 달 3,500원은 넘기지 말고요.") + "<p>첫째 막대로 <b>며칠이 지나면 지울지</b> 정하고, 둘째 막대로 <b>옛 종이를 꺼내</b> 보세요.</p>") +
          word("수명 주기 규칙", "날짜가 되면 S3가 알아서 옮기거나 지우는 규칙이에요. 여기서는 이전 버전이 된 날부터 세요."),
        init: () => ({ poster: { cut: 101, back: 3 }, deal: { cut: 1, back: 1 }, two: false }),
        act: Object.fromEntries(["poster", "deal"].flatMap(id => ["cut", "back"].map(k => [id + (k === "cut" ? "Cut" : "Back"), (s, v) => { s[id][k] = v; s.on = id; if (billOk("poster", s)) s.two = true; }]))),
        goals: s => [["포스터: 2주 전 것을 꺼내고, 한도 안에서 낸다", billOk("poster", s)], ["계약서: 2년 전 것을 꺼낸다", billOk("deal", s)]],
        tell: s => {
          if (!s.on) return null;
          const { j, r, cut, back, n, got, cap } = state(s.on, s), d = cut === ALL ? "" : `${cut}일`;
          if (s.on === "poster") {
            if (!cap) return ["no", `되돌릴 수는 있지만 ${n}장 값을 내요`, "필요한 것은 2주치예요. 그보다 오래된 종이에도 <b>버전마다</b> 파일 전체 값을 내고 있어요."];
            if (!got) return cut < 14 ? ["no", `${back}일 전 종이가 이미 지워졌어요`, `규칙이 ${d}이 지난 것을 지웠어요. 규칙이 지운 버전은 되살릴 수 없어요. 2주 안에는 되돌려야 했죠.`] : ["", "2주보다 오래된 종이예요", "이건 없어도 괜찮아요. ‘꺼내 볼 종이’를 2주에 맞춰 보세요."];
            if (back < 14) return ["", `값은 한도 안이고, ${back}일 전 것은 있어요`, "2주 전 것도 있을까요? ‘꺼내 볼 종이’를 더 끌어 보세요."];
            return ["ok", "2주 전 것이 있고, 더는 늘지 않아요", `${d}이 지난 종이부터 차례로 사라져서 ${n}장에서 멈춰요. 남아 있는 동안은 <b>버전마다</b> 값을 내요.`];
          }
          if (!got && cut >= 720) return ["", "2년보다 오래된 계약서예요", "이건 없어도 괜찮아요. ‘꺼내 볼 종이’를 2년에 맞춰 보세요."];
          if (!got) return ["no", `${j.ago(r.back)} 계약서가 없어요`, `${d}이 지난 것은 이미 지워졌어요. 포스터에 맞던 날수라도, <b>2년 동안</b> 필요하다는 조건에서는 모자라요.`];
          if (back < 720) return ["", `${j.ago(r.back)} 계약서는 있어요`, "2년 전 것을 달라고 할 수도 있어요. ‘꺼내 볼 종이’를 2년까지 끌어 보세요."];
          return ["ok", "2년 전 계약서를 내놓았어요", cut === ALL ? "이번에는 오래된 것도 필요해서 지우지 않아도 돼요. 2년이 지난 것을 지우고 싶다면 날수를 그보다 길게 적으면 돼요." : "2년 치를 남겨서 모두 찾을 수 있어요. 아예 지우지 않아도 조건은 지켜요."];
        },
        board: s => `<div class="jobs">${job("poster", s)}${s.two ? job("deal", s) : ""}<p class="fine">요금은 가상 값이에요. 종이 한 장을 한 달 두면 100원으로 셌어요.</p></div>`,
        hint: s => s.two ? ["계약서는 2년 안의 것이 모두 필요해요. 30일로는 모자라요.", "계약서 버킷의 두 막대를 모두 오른쪽 끝으로 끌어 보세요."] : ["2주보다 짧으면 못 찾고, 너무 길면 한도를 넘어요.", "첫째 막대를 30일쯤에, 둘째 막대를 14일 전에 맞춰 보세요."],
        next: "배운 것을 내 말로 정리하기"
      },
      {
        id: "say", nav: "내 말로", title: "동료의 말을 고쳐 주세요",
        ctx: "새로 온 동료가 말을 걸었어요",
        text: says("하준", "새 동료", "버전 관리를 켰으니 이제 어떤 파일이든 되돌릴 수 있죠?"),
        say: {
          ask: "되돌릴 수 없는 경우를 떠올려서 답해 보세요.",
          checks: ["켜기 <b>전에</b> 덮어쓴 것은 없어요", "날수가 지나 규칙이 지운 옛것은 없어요", "버전을 콕 집어 지운 것은 없어요"],
          answer: "“거의 그렇지만 다는 아니에요. 켜기 전에 덮어쓴 건 남아 있지 않아요. 오래된 것을 지우는 규칙을 걸었다면 그 날수가 지난 것도 없고요. 맨 위만 지운 거면 표시를 떼면 되는데, 옛것 하나를 골라 지웠다면 그건 정말 사라져요.”"
        },
        init: () => ({ ...pile("good"), ver: false }),
        act: { ver: s => { if (s.ver) return false; s.ver = true; }, wipe: s => { if (!s.pile.length) return false; erase(s); s.emptied = true; } },
        board: s => `<p class="free">마음대로 올리고, 지우고, 되살려 보세요.</p>` + scene(s, {
          slot: true, drag: true, sw: `<button type="button" class="sw" role="switch" aria-checked="${s.ver}" data-act="ver"><i></i>버전 관리</button>`,
          below: tray(["good", "summer", "hot", "more"], "올릴 포스터") + `<div class="below"><button type="button" class="do" data-act="wipe" ${s.pile.length ? "" : "disabled"}>poster.png 지우기</button></div>`
        })
      }
    ]
  });
})();
