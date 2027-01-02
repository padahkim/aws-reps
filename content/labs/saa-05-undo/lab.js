/* 섹션 5 · 실습 1 — 덮어쓰고 지운 파일 되살리기.
   이야기: 보관료를 아끼려고 돌린 프로그램이 관객이 올린 좌석 사진을 덮어썼다. 회사에는 원본이 없어 못 돌린다.
   다시 받은 사진은 신고 때문에 내리고(이름으로 지우기), 되살리고, 덮어쓴 것을 되돌리고, 옛 버전을 며칠 남길지 정한다.
   더미(pile)는 맨 위가 0번이다. 사진 { id, p, from? } 또는 삭제 마커 { id, mark }.
   동작의 근거: S3 사용 설명서의 versioning-workflows · RestoringPreviousVersions · intro-lifecycle-rules */
(() => {
  "use strict";
  const { esc, OK, NO, says, word, rule } = Lab;

  /* ── 사진 ── A구역 12번 자리에서 본 무대. [이름, 누가 언제] */
  const FILE = "A12.jpg";
  const PHOTO = {
    blur: ["뭉개진 사진", "프로그램이 덮어씀"],
    shut: ["막이 닫힌 무대", "첫째 관객이 보냄"],
    open: ["막이 열린 무대", "둘째 관객이 보냄"],
    face: ["얼굴 찍힌 사진", "셋째 관객이 보냄"]
  };
  const SEATS = `<path d="M0 80V66q5-6 10 0 5-6 10 0 5-6 10 0 5-6 10 0 5-6 10 0 5-6 10 0v14Z" fill="#15121c"/>`;
  const HALL = `<rect width="60" height="80" fill="#2b2536"/><path d="M0 0h60v10H0Z" fill="#3b3349"/><rect x="5" y="14" width="50" height="36" fill="#b98a3c"/>`;
  const STAGE = `<rect x="8" y="17" width="44" height="33" fill="#ffdf9a"/><circle cx="36" cy="26" r="5" fill="#fff6dc"/><path d="M8 50V40q10-8 20 0t24-3v13Z" fill="#4f8a7a"/><path d="M8 17h8q0 18-8 33ZM52 17h-8q0 18 8 33Z" fill="#b3283a"/><path d="M4 50h52l4 6H0Z" fill="#8a5a2c"/>`;
  const MOSAIC = ["#4a4156", "#5b4f66", "#54495f", "#463d52", "#8f6a4a", "#a8674f", "#b07a52", "#85604a", "#9a5a50", "#c08a5c", "#a5604f", "#7d5548", "#6e5a4c", "#7f6650", "#75604e", "#5f5048", "#2f2938", "#3a3344", "#332d3d", "#2a2533"];
  const DRAW = {
    blur: () => MOSAIC.map((c, i) => `<rect x="${i % 4 * 15}" y="${Math.floor(i / 4) * 16}" width="15.3" height="16.3" fill="${c}"/>`).join(""),
    shut: () => HALL + `<rect x="8" y="17" width="44" height="33" fill="#b3283a"/><path d="M14 17v33M20 17v33M26 17v33M34 17v33M40 17v33M46 17v33" stroke="#84182a" stroke-width="1.6"/><path d="M30 17v33" stroke="#5e0f1d" stroke-width="2"/><path d="M4 50h52l4 6H0Z" fill="#8a5a2c"/>` + SEATS,
    open: () => HALL + STAGE + SEATS,
    face: () => HALL + STAGE + SEATS + `<path d="M12 80c0-9 8-13 20-13s20 4 20 13Z" fill="#3f6fb5"/><ellipse cx="32" cy="50" rx="15" ry="18" fill="#f0c19c"/><path d="M16 50c-2-16 6-23 16-23s18 7 16 23c-3-4-4-9-6-12-7 3-15 3-20 0-2 3-3 8-6 12Z" fill="#3a2620"/><circle cx="26" cy="50" r="1.9" fill="#2a1c18"/><circle cx="38" cy="50" r="1.9" fill="#2a1c18"/><path d="M26 59q6 5 12 0" stroke="#8c3b32" stroke-width="2" fill="none" stroke-linecap="round"/>`
  };
  const art = k => `<svg class="art" viewBox="0 0 60 80" aria-hidden="true">${DRAW[k]()}</svg>`;

  /* ── 더미 ── */
  const pile = (...ps) => ({ ver: true, n: ps.length, pile: ps.map((p, i) => p === "mark" ? { id: i, mark: true } : { id: i, p }) });
  const put = (s, p, from) => { const x = { id: s.n++, p, from }; s.pile = s.ver ? [x, ...s.pile] : [x]; };
  const erase = s => { s.pile = s.ver ? [{ id: s.n++, mark: true }, ...s.pile] : []; };
  const seen = s => s.pile[0] && s.pile[0].p;
  const has = (s, p) => s.pile.some(x => x.p === p);
  /** 끌어 놓기: 사진 → 맨 위(복사) 또는 휴지통(그 버전만 영영 지우기), 새 사진 → 버킷 */
  function move(s, [what, where]) {
    if (what.startsWith("new:")) { if (where !== "top") return false; put(s, what.slice(4)); s.last = { did: "put" }; return; }
    const x = s.pile.find(y => y.id === +what);
    if (!x) return false;
    if (where === "bin") { s.pile = s.pile.filter(y => y !== x); s.last = { did: x.mark ? "peel" : "kill", p: x.p }; return; }
    if (x.mark) return false;
    put(s, x.p, true); s.last = { did: "copy", p: x.p };
  }

  /* ── 그리기 ── */
  const phone = s => { const p = seen(s); return `<figure class="phone ${p ? "" : "gone"}" ${p ? `aria-label="손님이 보는 사이트: ${PHOTO[p][0]}"` : ""}><figcaption>손님이 보는 사이트</figcaption><div>${p ? art(p) + "<b>A구역 12번</b><span>여기서 본 무대</span>" : `<i>404</i><span>${s.pile.length || s.emptied ? "파일을 찾을 수 없어요" : "아직 비어 있어요"}</span>`}</div></figure>`; };
  function sheets(s, { drag } = {}) {
    return s.pile.map((x, i) => {
      const [name, sub] = x.mark ? ["삭제 마커", "‘지웠다’는 표시예요. 사진이 아니에요"] : PHOTO[x.p];
      const body = `${x.mark ? '<span class="tomb" aria-hidden="true">삭제</span>' : art(x.p)}<span class="what"><b>${name}</b><small>${sub}${x.from ? " · 복사한 것" : ""}</small></span><em>${i ? "이전 버전" : "맨 위 · 손님이 봄"}</em>`;
      const cls = `sheet ${x.mark ? "mark" : ""} ${i ? "" : "first"}`;
      if (drag) return `<li data-k="s${x.id}"><button type="button" class="${cls}" data-drag="${x.id}">${body}</button></li>`;
      return `<li data-k="s${x.id}"><div class="${cls}">${body}</div></li>`;
    }).join("");
  }
  const bucket = (s, o = {}) => `<div class="bucket" ${o.tray ? 'data-drop="top"' : ""}>
      <div class="lid"><b>버킷</b><code>${FILE}</code>${o.sw || (s.ver ? '<span class="on">버전 관리 켜짐</span>' : "")}</div>
      ${o.slot ? `<div class="slot" data-drop="top">옛 사진을 여기 놓으면 맨 위에 <b>복사</b>돼요</div>` : ""}
      <ol class="pile">${o.closed ? `<li><button type="button" class="closed" data-act="find">${FILE} 열어서 어제 것 찾기</button></li>` : sheets(s, o) || '<li class="none">아무것도 없어요</li>'}</ol>
      ${o.slot ? `<div class="bin" data-drop="bin">여기 놓으면 그 한 장만 <b>영영</b> 지워요</div>` : ""}
    </div>`;
  const cost = s => { const n = s.pile.filter(x => x.p).length; return `<div class="cost"><span>보관료</span><i aria-hidden="true">${"<u></u>".repeat(n)}</i><b>${n}장 값</b></div>`; };
  const scene = (s, o) => `<div class="desk"><div class="left">${phone(s)}${o.noCost ? "" : cost(s)}</div>${bucket(s, o)}</div>${o.below || ""}`;
  const tray = (list, label) => `<div class="tray"><span>${label}</span><div>${list.map(p => `<button type="button" class="card" data-k="n${p}" data-drag="new:${p}">${art(p)}<span class="what"><b>${PHOTO[p][0]}</b><small>${PHOTO[p][1]}</small></span></button>`).join("")}</div></div>`;
  const BACK = { yes: "어제 사진이 나타난다", no: "달라지는 것이 없다", gone: "뭉개진 사진도 사라진다" };
  const opts = (list, s) => `<div class="opts">${Object.entries(list).map(([k, t]) => `<button type="button" data-act="guess" data-arg="${k}" aria-pressed="${s.guess === k}">${t}</button>`).join("")}</div>`;
  const AFTER = { none: "석 장 다 사라진다", top: "맨 위 한 장만 사라진다", all: "석 장 다 그대로 남는다" };
  const MAP = `<div class="map" role="img" aria-label="서울 리전 안에 S3 버킷과 VPC가 나란히 있다. 버킷은 VPC 밖에 있다."><b>서울 리전</b><span class="here">S3 버킷<small>지금 보는 곳</small></span><span>VPC<small>섹션 1에서 본 내 네트워크</small></span></div>`;

  /* ── 옛 버전 남기기(bill) ──
     가로축은 '이전 버전이 된 지 며칠'이다. cut 을 넘긴 버전은 규칙이 지운다. back 은 꺼내 보려는 버전의 나이. */
  const ALL = Infinity;
  const JOB = {
    photo: { name: "좌석 사진 A12.jpg", edit: "날마다 새 사진이 한 장씩 온다면, 백 일 뒤의 모습", every: 1, span: 100, need: 14, cap: 3500, max: 101, cut: v => v > 100 ? ALL : v, back: v => v, ago: v => `${v}일 전`, marks: [[14, "2주"], [30, "30일"], [60, "60일"], [100, "100일"]] },
    deal: { name: "공연장 계약서", edit: "한 달에 한 번 고친다면, 26개월 뒤의 모습", every: 30, span: 780, need: 720, cap: 0, max: 26, cut: v => v > 25 ? ALL : v === 24 ? 730 : v * 30, back: v => v * 30, ago: v => v % 12 ? `${v}개월 전` : `${v / 12}년 전`, marks: [[180, "6개월"], [360, "1년"], [720, "2년"]] }
  };
  const left = (j, cut) => 1 + Math.floor(Math.min(j.span, cut) / j.every);
  const inCap = (j, cut) => !j.cap || left(j, cut) * 100 <= j.cap;
  const state = (id, s) => { const j = JOB[id], r = s[id], cut = j.cut(r.cut), back = j.back(r.back), n = left(j, cut); return { j, r, cut, back, n, got: back <= cut, cap: inCap(j, cut) }; };
  const billOk = (id, s) => { const x = state(id, s); return x.got && x.cap && x.back >= x.j.need && x.cut >= x.j.need; };
  const cutName = (id, v) => { const c = JOB[id].cut(v); return c === ALL ? "지우지 않기" : `${c}일 뒤 지우기`; };
  function job(id, s) {
    const { j, r, cut, back, n, got, cap } = state(id, s), N = Math.floor(j.span / j.every), pc = d => (d / j.span * 100).toFixed(2) + "%";
    const top = id === "photo" ? 101 : 26, top2 = id === "photo" ? 100 : 26;
    return `<section class="job" data-k="${id}"><header><b>${j.name}</b><span>${j.edit}</span></header>
      <div class="ages"><div class="strip" role="img" aria-label="버전 ${n}개가 남고 ${N + 1 - n}개는 지워져요">${Array.from({ length: N }, (_, i) => `<i class="${(i + 1) * j.every <= cut ? "" : "cut"}"></i>`).join("")}<u class="${got ? "ok" : "no"}" style="left:${pc(back)}"><span class="${back / j.span > .6 ? "l" : ""}">${got ? OK : NO}${j.ago(r.back)} 것 ${got ? "있어요" : "지워졌어요"}</span></u></div>
      <div class="marks2"><span>지금</span>${j.marks.map(([d, t]) => `<span style="left:${pc(d)}">${t}</span>`).join("")}</div></div>
      <div class="dials"><label><span>옛 버전이 된 지 <b>${cutName(id, r.cut)}</b></span><input type="range" min="1" max="${top}" value="${r.cut}" data-act="${id}Cut" aria-label="${j.name}: 옛 버전을 지울 날" aria-valuetext="${cutName(id, r.cut)}"></label>
      <label><span>꺼내 볼 버전 <b>${j.ago(r.back)}</b></span><input type="range" min="1" max="${top2}" value="${r.back}" data-act="${id}Back" aria-label="${j.name}: 꺼내 볼 버전" aria-valuetext="${j.ago(r.back)}"></label>
      <p class="pay ${cap ? "" : "no"}"><b>버전 ${n}개 · 한 달 ${(n * 100).toLocaleString()}원</b><small>${j.cap ? `${cap ? "한도" : "한도를 넘었어요."} ${j.cap.toLocaleString()}원` : "정해 둔 한도 없음"}</small></p></div></section>`;
  }

  Lab.start({
    key: "saa-05-undo.v3",
    title: "어제 사진을 돌려주세요",
    label: "버킷 안을 그린 그림 · 사진 한 장이 파일의 버전 하나",
    bye: "<b>여기까지 했어요.</b> 그림은 그대로 마음대로 써 봐도 돼요. 옛 사진의 보관료는 줄였어요. 그런데 서연 님은 지금 보이는 사진의 보관료도 아끼고 싶대요. 다음은 실습 ‘싼 곳으로 옮겼는데 요금이 늘었다’예요. 큰 화면에서 열려요. 휴대폰이라면 ‘영수증 한 장만 보여 주기’로 가세요.",
    notes: [
      { on: "lost", t: "S3 버킷과 객체", b: "S3는 파일을 맡기는 AWS 서비스예요. 버킷은 파일을 담는 통이고, 담긴 파일 하나를 객체라고 불러요. 객체는 이름(키)으로 찾아요. 버킷은 리전 하나에 속하고 VPC 밖에 있어요." },
      { on: "lost", t: "버전 관리(Versioning)", b: "켜 두면 같은 이름으로 덮어써도 이전 것이 남아요. 새 버킷은 꺼진 채로 만들어지고, 켜기 전에 덮어쓴 것은 돌아오지 않아요." },
      { on: "stack", t: "삭제 마커", b: "버전 관리를 켠 버킷에서 이름만 대고 지우면 얹히는 ‘지웠다’는 표시예요. 아래 버전은 그대로 남아요." },
      { on: "back", t: "되살리는 두 길", b: "맨 위에 있는 것(삭제 마커나 새 버전)을 지우거나, 옛 버전을 복사해 맨 위에 올려요. 복사하면 사라지는 버전이 없어요." },
      { on: "bill", t: "이전 버전을 지우는 규칙", b: "수명 주기 규칙으로 ‘이전 버전이 된 지 며칠이 지나면 지우기’를 걸어요. 버전마다 파일 전체 값을 내기 때문에 필요해요. 규칙은 버킷 전체에도, 이름이 같은 말(접두사)로 시작하는 파일에만도 걸 수 있어요. 규칙이 지운 버전은 되살릴 수 없어요." },
      { on: "lost", t: "이 모형의 단순화", b: "버전 관리는 한 번 켜면 끄는 대신 ‘일시 중지’만 할 수 있어요. 모형에서는 뺐어요. 요금은 가상 값이고, 삭제 마커의 아주 작은 보관료와 요청 비용도 뺐어요." }
    ],
    act: { drop: move },
    scenes: [
      {
        id: "lost", nav: "사라진 어제 것", title: "어제 사진을 돌려주세요",
        ctx: "공연 예매 회사의 파일 담당이 된 첫날이에요",
        text: s => !s.open
          ? says("서연", "사진 담당", "어젯밤에 보관료를 아끼려고 사진 용량을 줄이는 프로그램을 돌렸는데, 좌석 사진 수천 장이 뭉개진 채로 저장됐어요. 관객이 올려 준 사진이라 회사에는 원본이 없어요. 어제 사진으로 되돌릴 수 있을까요?") +
            `<p>예매할 때 자리를 누르면 그 자리에서 본 무대 사진이 나와요. 사진은 <b>S3 버킷</b>에 있고, 자리 번호가 파일 이름이에요. 먼저 A구역 12번 자리의 <code>${FILE}</code>를 열어 어제 것이 있는지 볼게요.</p>` +
            word("S3", "파일을 맡기는 AWS 서비스예요.") + word("버킷", "파일을 담는 통이에요. 이름으로 파일을 찾아요.")
          : !s.ver
          ? "<p>뭉개진 <b>한 장뿐</b>이에요. 프로그램이 같은 이름으로 저장해서 관객의 사진을 덮어썼어요. 왜 어제 것이 안 남았을까요? 버킷 설정을 보니 <b>버전 관리</b>가 꺼져 있어요.</p>" +
            word("버전 관리", "켜 두면 같은 이름으로 덮어써도 옛것이 남는 설정이에요. 새 버킷은 꺼진 채로 만들어져요.") +
            "<p>지금이라도 켜면 어제 사진이 돌아올까요? 예상을 고르고 스위치를 켜 보세요.</p>" + opts(BACK, s)
          : "<p>켜도 어제 사진은 없어요. 서연 님에게는 <b>되돌릴 수 없다</b>고 알려야 해요. 버전 관리는 켜 둔 채로 둘게요. 같은 일이 또 생기면 그때는 되돌릴 수 있게요.</p>",
        init: () => ({ ...pile("blur"), ver: false, open: false, guess: null }),
        act: {
          find: s => { s.open = true; },
          guess: (s, k) => { if (s.guess === k) return false; s.guess = k; },
          ver: s => { if (s.ver || !s.guess) return false; s.ver = true; }
        },
        goals: s => [["버킷을 열어 어제 사진을 찾아본다", s.open], ["버전 관리를 켜면 어제 사진이 돌아오는지 확인한다", s.ver]].slice(0, s.open ? 2 : 1),
        tell: s => s.ver ? [s.guess === "no" ? "ok" : "", s.guess === "no" ? "예상대로 어제 사진은 돌아오지 않아요" : "예상과 달랐어요 — 달라지는 것이 없어요", "버전 관리는 <b>켠 뒤에</b> 덮어쓰는 것부터 남겨요. 어젯밤에는 꺼져 있었으니 어제 사진은 버킷에 없어요. 지금 있는 한 장부터 쌓이기 시작해요."] : null,
        board: s => MAP + scene(s, { closed: !s.open, noCost: true, below: s.open && !s.guess ? '<p class="free">물음에 예상을 고르면 스위치를 켤 수 있어요.</p>' : "", sw: s.open ? `<button type="button" class="sw" role="switch" aria-checked="${s.ver}" data-act="ver" ${s.guess ? "" : "disabled"}><i></i>버전 관리</button>` : " " }),
        hint: s => s.open ? ["맞히지 않아도 괜찮아요. 하나를 고르면 스위치를 켤 수 있어요.", "예상을 하나 고르고 버킷 오른쪽 위의 ‘버전 관리’ 스위치를 켜세요."] : ["먼저 버킷 안을 열어 보세요.", "‘A12.jpg 열어서 어제 것 찾기’를 누르세요."],
        next: "서연 님에게 알리기"
      },
      {
        id: "stack", drag: s => s.pile.length < 3, nav: "쌓이는 사진", title: "이번에는 옛것이 남을까요?",
        ctx: s => s.pile.length < 3 ? "어제 사진은 되돌릴 수 없다고 알렸어요. 며칠이 지났어요" : "A12에 석 장이 쌓였어요",
        text: s => s.pile.length === 2 ? says("서연", "사진 담당", "같은 자리에 앉았던 다른 관객도 사진을 보내 주셨어요. 무대가 더 잘 보이니 이걸로 바꿔 주세요.") + `<p>같은 이름 <code>${FILE}</code>로 한 번 더 올려 보세요.</p>`
          : s.done ? "<p>왼쪽 손님 화면과 오른쪽 버킷을 견줘 보세요. 사진은 <b>석 장 다</b> 그대로 있어요.</p>" : s.pile.length < 3
          ? says("서연", "사진 담당", "어쩔 수 없죠. 프로그램은 껐고, 관객들께 사진을 다시 부탁했어요. 원본을 아직 갖고 계신 분은 많지 않았지만, A12에는 한 장이 왔어요.") + `<p>버킷에 올려 보세요. 이름은 이번에도 <code>${FILE}</code>예요. 손님이 자리를 누르면 <b>맨 위 한 장만</b> 보여요.</p>`
          : says("서연", "사진 담당", "지금 보이는 A12 사진이 공연 중에 몰래 찍은 것 같다는 신고가 왔어요. 확인이 끝날 때까지 이 자리는 사진 없이 비워 주세요. 그런데 지우면 이번에도 영영 없어지나요?") + `<p>파일 이름 <code>${FILE}</code>로 지우면, 버킷에 있던 석 장은 어떻게 될까요?</p>` + opts(AFTER, s),
        init: () => ({ ...pile("blur"), guess: null, done: false }),
        act: {
          guess: (s, k) => { if (s.guess === k) return false; s.guess = k; },
          cut: s => { if (!s.guess) return false; erase(s); s.done = true; }
        },
        goals: s => [["관객이 보낸 사진을 차례로 올린다", s.pile.length >= 3], ["어떻게 될지 예상하고 A12.jpg를 지운다", s.done]].slice(0, s.pile.length < 3 ? 1 : 2),
        tell: s => s.done ? [s.guess === "all" ? "ok" : "", s.guess === "all" ? "예상대로 석 장 다 남았어요" : "예상과 달랐어요 — 석 장 다 남았어요", "이름으로 지우면 사진을 없애지 않아요. 맨 위에 ‘지웠다’는 표시인 <b>삭제 마커</b>를 한 장 얹을 뿐이에요. 손님은 맨 위만 보는데 거기에 사진이 없으니 404가 나와요."]
          : s.pile.length === 2 ? ["ok", "첫째 관객 사진으로 덮어썼는데 두 장이 됐어요", "뭉개진 사진이 아래에 남았어요. 그날 밤에도 켜져 있었다면 관객의 사진이 이렇게 남았을 거예요. 대신 보관료는 <b>버전마다</b> 파일 전체 값을 내요."] : null,
        board: s => scene(s, {
          tray: s.pile.length < 3,
          below: s.done ? "" : s.pile.length < 3 ? tray(["shut", "open"].filter(p => !has(s, p)).slice(0, 1), has(s, "shut") ? "이어서 올릴 사진" : "올릴 사진")
            : `<div class="below"><button type="button" class="do main" data-act="cut" ${s.guess ? "" : "disabled"}>${s.guess ? `${FILE} 지우기` : "먼저 예상을 골라 주세요"}</button></div>`
        }),
        hint: s => s.pile.length < 3 ? ["아래의 사진을 버킷 위로 가져가세요.", "사진을 한 번 누르고 버킷을 누르세요."] : ["맞히지 않아도 괜찮아요. 하나를 고르면 지우기 버튼이 켜져요.", "예상을 하나 고르고 ‘A12.jpg 지우기’를 누르세요."],
        next: "신고를 확인한 결과 듣기"
      },
      {
        id: "back", drag: true, nav: "되살리기", title: "내렸던 사진을 다시 보여 주세요",
        ctx: "A12 사진을 내려 둔 사이에 서연 님이 신고를 확인했어요",
        text: says("서연", "사진 담당", "몰래 찍은 게 아니었어요. 공연이 끝나고 촬영해도 되는 시간에 찍으셨대요. 내리기 전에 보이던 사진을 다시 보여 주세요.") + "<p>지우는 방법은 둘이에요. 조금 전에는 첫째 방법으로 지웠어요.</p>" +
          word("파일 이름으로 지우기", "사진은 다 남고, 맨 위에 삭제 마커가 얹혀요.") + word("한 장을 골라 지우기", "고른 한 장만 영영 사라져요. 삭제 마커도 이렇게 골라 지울 수 있어요.") +
          "<p>손님은 <b>맨 위 한 장만</b> 봐요. 어떻게 하면 ‘막이 열린 무대’가 맨 위에 올까요?</p>",
        init: () => pile("mark", "open", "shut", "blur"),
        goals: s => [["손님에게 ‘막이 열린 무대’ 사진이 보인다", seen(s) === "open"]],
        tell: s => !s.last ? null : seen(s) === "open" ? ["ok", s.last.did === "peel" ? "마커를 떼니 바로 아래 것이 보여요" : "복사한 사진이 마커 위로 올라갔어요", s.last.did === "peel" ? "‘지웠다’는 표시를 없앴으니 지우기가 <b>취소된</b> 셈이에요. ‘막이 열린 무대’를 맨 위에 복사해도 돼요. 둘 다 맞는 방법이에요." : "손님은 맨 위 것을 봐요. 삭제 마커만 떼어 내도 돼요. 둘 다 맞는 방법이에요. 아래에 남은 마커는 나중에 치워 둘게요."]
          : !has(s, "open") ? ["no", "‘막이 열린 무대’ 사진이 영영 사라졌어요", "한 장을 골라 지우면 마커도 남지 않아요. 실제로는 되돌릴 수 없어요. 여기서는 ‘한 번 전으로’를 누르세요."]
          : seen(s) ? ["no", "사진은 나오는데 내리기 전 것이 아니에요", `지금은 ‘${PHOTO[seen(s)][0]}’${seen(s) === "blur" ? "이" : "가"} 보여요. 내리기 전에는 ‘막이 열린 무대’가 맨 위였어요.`]
          : ["no", `‘${PHOTO[s.last.p][0]}’ 한 장만 사라졌어요`, `맨 위에 있던 것이 아니라서 손님 화면은 그대로예요. 맨 위에는 아직 <b>삭제 마커</b>가 있어서 손님은 404를 봐요. 손님 화면을 바꾸려면 <b>맨 위</b>를 바꿔야 해요.`],
        board: s => scene(s, { slot: true, drag: true }),
        hint: ["맨 위를 막고 있는 것이 무엇인가요? 그것도 골라 지울 수 있어요.", "맨 위의 삭제 마커를 아래쪽 ‘영영 지워요’ 칸으로 끌어 보세요."],
        next: "며칠 뒤, 새 사진이 올라왔어요"
      },
      {
        id: "swap", drag: true, nav: "둘 다 필요할 때", title: "바로 전 사진을 보여 주고, 새 사진도 지켜 주세요",
        ctx: "A12 사진을 다시 보여 주고 며칠이 지났어요. 그사이 새 사진이 올라왔어요",
        text: says("서연", "사진 담당", "새 사진에 옆 관객 얼굴이 크게 찍혔대요. 이번에는 화면을 비우지 말고 바로 전 사진을 보여 주세요. 새 사진은 편집 담당이 다음 주에 얼굴을 가려서 쓸 거라, 그때까지 버킷에 남아 있어야 해요.") + "<p>지난번에는 삭제 마커가 맨 위에 있었죠. 이번에는 <b>새 사진</b>이 맨 위에 있어요. 이번에도 맨 위의 한 장을 지우면 될까요?</p>",
        init: () => pile("face", "open", "shut", "blur"),
        goals: s => [["손님에게 ‘막이 열린 무대’ 사진이 보인다", seen(s) === "open"], ["얼굴이 찍힌 새 사진도 버킷에 남아 있다", !!s.last && has(s, "face")]],
        tell: s => !s.last ? null : !has(s, "face") ? ["no", "얼굴을 가려서 쓸 사진이 사라졌어요", "새 사진을 <b>영영</b> 지웠어요. 관객이 올린 것이라 회사에는 원본이 없어요. ‘한 번 전으로’를 누르고 다른 방법을 써 보세요."]
          : seen(s) === "open" ? ["ok", "바로 전 사진이 보이고, 새 사진도 그 아래에 있어요", "옛 버전을 복사해 올리면 <b>아무것도 사라지지 않아요</b>. 대신 사진이 한 장 늘어서 보관료도 한 장 값이 늘어요."]
          : ["no", "아직 바로 전 사진이 아니에요", `손님에게는 ‘${PHOTO[seen(s)][0]}’${/사진$/.test(PHOTO[seen(s)][0]) ? "이" : "가"} 보여요. 보여 줄 것은 ‘막이 열린 무대’예요.`],
        board: s => scene(s, { slot: true, drag: true }),
        hint: ["맨 위를 지우면 새 사진이 사라져요. 지우지 않고 맨 위를 바꾸려면요?", "‘막이 열린 무대’를 위쪽 ‘복사돼요’ 칸으로 끌어 보세요."],
        next: "이렇게 계속 쌓이면 요금은?"
      },
      {
        id: "bill", nav: "언제까지 남길까", title: "옛 버전을 며칠이나 남길까요?",
        ctx: s => s.two ? "규칙을 걸기 전에, 같은 버킷을 쓰는 계약 담당에게도 물어봤어요" : "새 사진이 올 때마다, 되돌릴 때마다 옛 버전이 늘어요",
        text: s => (s.two
          ? says("도윤", "계약 담당", "회사 파일을 한 버킷에 모아 둬서 공연장 계약서도 거기 있어요. 한 달에 한 번쯤 고치는데, 고치기 전 것도 2년 동안은 꺼낼 수 있어야 해요.") + `<p>조금 전 좌석 사진에 정한 ${s.rule}일을 버킷 전체에 걸면, 계약서의 옛 버전도 ${s.rule}일 뒤에 지워져요. 규칙은 <b>고른 파일에만</b> 걸 수도 있으니, 계약서의 날수를 따로 정해 보세요.</p>`
          : says("서연", "사진 담당", "사진을 보내는 관객이 늘고 있어요. 인기 있는 자리는 날마다 새 사진이 올 텐데, 옛 사진까지 다 두면 보관료가 걱정이에요. 신고는 2주 안에 들어오니 그때까지만 되돌릴 수 있으면 돼요. 자리 하나에 한 달 3,500원은 넘기지 말아 주세요.") + "<p>백 일 뒤를 미리 셈해 볼게요. 첫째 막대로 <b>며칠이 지나면 지울지</b> 정하고, 둘째 막대로 <b>옛 버전을 꺼내</b> 보세요.</p>") +
          word("수명 주기 규칙", "날짜가 되면 S3가 알아서 옮기거나 지우는 규칙이에요. 날수는 이전 버전이 된 날부터 셈해요."),
        init: () => ({ photo: { cut: 101, back: 3 }, deal: { cut: 1, back: 1 }, two: false }),
        act: Object.fromEntries(["photo", "deal"].flatMap(id => ["cut", "back"].map(k => [id + (k === "cut" ? "Cut" : "Back"), (s, v) => { s[id][k] = v; s.on = id; if (!s.two && billOk("photo", s)) { s.two = true; s.rule = s.photo.cut; } }]))),
        goals: s => [["좌석 사진: 2주 전 것을 꺼내고, 한도 안에서 낸다", billOk("photo", s)], ["계약서: 2년 전 것을 꺼낸다", billOk("deal", s)]].slice(0, s.two ? 2 : 1),
        tell: s => {
          if (!s.on) return null;
          const { j, r, cut, back, n, got, cap } = state(s.on, s), d = cut === ALL ? "" : `${cut}일`;
          if (s.on === "photo") {
            if (!cap) return ["no", `되돌릴 수는 있지만 ${n}장 값을 내요`, "필요한 것은 2주치예요. 그보다 오래된 것에도 <b>버전마다</b> 파일 전체 값을 내고 있어요."];
            if (!got) return cut < 14 ? ["no", `${back}일 전 사진이 이미 지워졌어요`, `규칙이 ${d}이 지난 것을 지웠어요. 규칙이 지운 버전은 되살릴 수 없어요. 신고는 2주 안에 들어온다고 했죠.`] : ["", "2주보다 오래된 사진이에요", "이건 없어도 괜찮아요. ‘꺼내 볼 버전’을 2주에 맞춰 보세요."];
            if (back < 14) return ["", `값은 한도 안이고, ${back}일 전 것은 있어요`, "2주 전 것도 있을까요? ‘꺼내 볼 버전’을 더 끌어 보세요."];
            return ["ok", "좌석 사진은 2주 전 것이 있고, 더는 늘지 않아요", `${d}이 지난 사진부터 차례로 사라져서 ${n}장에서 멈춰요. 남아 있는 동안은 <b>버전마다</b> 값을 내요.`];
          }
          if (!got && cut >= 720) return ["", "2년보다 오래된 계약서예요", "이건 없어도 괜찮아요. ‘꺼내 볼 버전’을 2년에 맞춰 보세요."];
          if (!got) return ["no", `${j.ago(r.back)} 계약서가 없어요`, `${d}이 지난 것은 이미 지워졌어요. 좌석 사진에 맞던 날수라도, <b>2년 동안</b> 필요하다는 조건에서는 모자라요.`];
          if (back < 720) return ["", `${j.ago(r.back)} 계약서는 있어요`, "2년 전 것을 달라고 할 수도 있어요. ‘꺼내 볼 버전’을 2년까지 끌어 보세요."];
          return ["ok", "2년 전 계약서도 꺼낼 수 있어요", cut === ALL ? "같은 버킷이라도 파일마다 남길 날수가 달라요. 계약서는 아예 지우지 않아도 돼요. 2년이 지난 것을 지우고 싶다면 날수를 그보다 길게 적으면 돼요." : "같은 버킷이라도 파일마다 남길 날수가 달라요. 계약서는 아예 지우지 않아도 조건은 지켜요."];
        },
        board: s => `<div class="jobs">${job("photo", s)}${s.two ? job("deal", s) : ""}<p class="fine">요금은 가상 값이에요. 버전 하나를 한 달 두면 100원으로 셌어요.</p></div>`,
        hint: s => s.two ? ["계약서는 2년 안의 것이 모두 필요해요. 30일로는 모자라요.", "계약서의 두 막대를 모두 오른쪽 끝으로 끌어 보세요."] : ["2주보다 짧으면 못 찾고, 너무 길면 한도를 넘어요.", "첫째 막대를 30일쯤에, 둘째 막대를 14일 전에 맞춰 보세요."],
        next: "서연 님이 팀에 알리려고 해요"
      },
      {
        id: "say", nav: "내 말로", title: "서연 님의 글을 고쳐 주세요",
        ctx: "규칙까지 걸었어요. 서연 님이 팀에 알릴 글을 쓰고 있어요",
        text: says("서연", "사진 담당", "팀에 이렇게 알리려고요. ‘버전 관리를 켰으니 이제 어떤 파일이든 되돌릴 수 있어요.’ 맞죠?"),
        say: {
          ask: "되돌릴 수 없는 경우를 떠올려서 답해 보세요.",
          checks: ["켜기 <b>전에</b> 덮어쓴 것은 없어요", "날수가 지나 규칙이 지운 옛것은 없어요", "한 장을 골라 지운 것은 없어요"],
          answer: "“거의 맞지만 다는 아니에요. 켜기 전에 덮어쓴 것은 남아 있지 않아요. 처음에 잃은 사진이 그랬죠. 옛 버전을 지우는 규칙을 걸었으니 그 날수가 지난 것도 없어요. 파일 이름으로 지운 것은 표시만 떼면 되지만, 한 장을 골라 지웠다면 그건 정말 사라져요.”"
        },
        init: () => ({ ...pile("shut"), ver: false }),
        act: { ver: s => { if (s.ver) return false; s.ver = true; }, wipe: s => { if (!s.pile.length) return false; erase(s); s.emptied = true; } },
        board: s => `<p class="free">새 연습용 버킷이에요. 버전 관리가 꺼진 채로 시작해요. 켜기 전과 켠 뒤에 각각 덮어쓰고 지워 보며 내 답을 확인해 보세요.</p>` + scene(s, {
          slot: true, drag: true, sw: `<button type="button" class="sw" role="switch" aria-checked="${s.ver}" data-act="ver"><i></i>버전 관리</button>`,
          below: tray(["shut", "open", "face", "blur"], "올릴 사진") + `<div class="below"><button type="button" class="do" data-act="wipe" ${s.pile.length ? "" : "disabled"}>${FILE} 지우기</button></div>`
        })
      }
    ]
  });
})();
