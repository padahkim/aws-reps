/* 섹션 5 · 실습 4 — 복제로 막는 사고와 못 막는 사고.
   서울에 쌓인 것만 기록하고, 도쿄는 '도착할 때가 된 것'을 얹어 그때그때 계산한다(시간을 끌어도 어긋나지 않게).
   근거: S3 사용 설명서 replication · replication-requirements · replication-what-is-isnot-replicated · s3-batch-replication-batch */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;
  const LAG = 12; // 사본이 도착하는 데 걸리는 분(가상 값)
  const KIND = { ok: "멀쩡함", bad: "망가짐", mark: "삭제 마커" };
  const NAME = { seat: "좌석표", terms: "환불 안내", poster: "포스터", map: "공연장 지도", photo: "공연 사진", video: "예고 영상", cast: "출연자 소개", next: "새 포스터" };
  /** 공연 자료 버킷에 먼저 있던 것. 파일이 수천 개라 종류마다 묶어 한 줄로 그린다. */
  const COUNT = { poster: 1200, map: 300, photo: 5000, video: 240, cast: 600, next: 1 };
  const OLD = ["poster", "map", "photo", "video", "cast"], ALL = OLD.reduce((n, f) => n + COUNT[f], 0).toLocaleString();

  /* ── 상태 ──
     버전 하나 = { k: 내용, v: 번호 }. 번호가 클수록 나중에 올린 것이고, 사본도 같은 번호를 쓴다.
     그래서 옛 버전이 늦게 도착해도 도쿄에서 제자리(아래)에 쌓인다. */
  const files = o => Object.fromEntries(Object.entries(o).map(([f, l]) => [f, l.map((k, i) => ({ k, v: l.length - i }))]));
  const start = o => ({ sv: true, tv: true, link: true, down: false, t: 0, n: 0, way: [], ...o, seoul: files(o.seoul || {}), tokyo: files(o.tokyo || {}) });
  const fresh = names => Object.fromEntries(names.map(f => [f, ["ok"]]));
  const arrived = s => { const T = structuredClone(s.tokyo); s.way.filter(w => w.at + LAG <= s.t).forEach(w => { const l = T[w.f] ||= []; if (!l.some(x => x.v === w.v)) { l.push({ k: w.k, v: w.v }); l.sort((a, b) => b.v - a.v); } }); return T; };
  const send = (s, f, x, at = s.t) => s.way.push({ f, k: x.k, v: x.v, at, id: s.n++ });
  function put(s, f, k) {
    const l = s.seoul[f] || [], x = { k, v: (l[0] ? l[0].v : 0) + 1 };
    s.seoul[f] = s.sv ? [x, ...l] : [x];
    if (s.link && k !== "mark") send(s, f, x);
  }
  /** 도착한 것을 굳히고 시계를 0으로 — 막대를 다시 처음부터 쓰게 */
  const rebase = s => { s.tokyo = arrived(s); s.way = []; s.t = 0; };
  /** Batch Replication: 고른 파일에서 아직 도쿄에 없는 버전을 모두 보낸다(삭제 마커는 기본 설정대로 뺀다). 보낸 수를 돌려준다. */
  function batch(s, names) {
    const T = arrived(s); let n = 0;
    names.forEach(f => [...(s.seoul[f] || [])].reverse().forEach(x => { if (x.k === "mark" || (T[f] || []).some(y => y.v === x.v) || s.way.some(w => w.f === f && w.v === x.v)) return; send(s, f, x); n++; }));
    return n;
  }
  const good = (B, f) => !!B[f] && B[f][0].k === "ok";

  /* ── 그리기 ── */
  const seats = k => `<svg class="seats" viewBox="0 0 52 36" aria-hidden="true"><rect width="52" height="36" rx="4" fill="${k === "bad" ? "#f6d9d5" : "#fff"}" stroke="${k === "bad" ? "#b3261e" : "#9a8a94"}"/><path d="M16 5h20" stroke="#6d5b67" stroke-width="3"/>${[0, 1, 2].flatMap(r => [0, 1, 2, 3, 4, 5].map(c => { const j = k === "bad" ? [(r * 7 + c * 5) % 9 - 4, (r * 5 + c * 11) % 7 - 3] : [0, 0]; return `<rect x="${7 + c * 6.8 + j[0]}" y="${12 + r * 7 + j[1]}" width="4.4" height="4.4" rx="1" fill="${k === "bad" ? "#b3261e" : "#14713f"}"/>`; })).join("")}</svg>`;
  const sheet = "<svg class=\"seats\" viewBox=\"0 0 52 36\" aria-hidden=\"true\"><rect x=\"12\" y=\"1\" width=\"28\" height=\"34\" rx=\"3\" fill=\"#fff\" stroke=\"#9a8a94\"/><path d=\"M18 10h16M18 17h16M18 24h10\" stroke=\"#b9a8b2\" stroke-width=\"2.4\"/></svg>";
  const tomb = '<span class="tomb" aria-hidden="true">삭제</span>';
  const pic = (f, k) => k === "mark" ? tomb : f === "seat" ? seats(k) : sheet;
  const layer = (f, { k, v }, i, side, o) => { const inner = `${pic(f, k)}<span><b>${KIND[k]}</b><small>${i ? o.mid ? "이전" : "이전 버전" : "맨 위"}</small></span>`;
    return o.find ? `<button type="button" class="ver v-${k} ${o.found === side + i ? "got" : ""}" data-act="find" data-arg="${side}${i}:${k}">${inner}</button>` : o.lift && i ? `<button type="button" class="ver v-${k}" data-drag="${side}:${f}:${v}">${inner}</button>` : `<div class="ver v-${k}">${inner}</div>`; };
  function bucket(s, side, o = {}) {
    const B = side === "s" ? s.seoul : arrived(s), ver = side === "s" ? s.sv : s.tv, off = side === "s" && s.down;
    const names = Object.keys(NAME).filter(f => B[f] || (o.rows && o.rows.includes(f)));
    const slot = o.lift && !off ? `<div class="slot" data-drop="${side}" aria-label="${side === "s" ? "서울" : "도쿄"} 버킷의 맨 위">옛 버전을 여기 놓으면 맨 위에 복사</div>` : "";
    return `<section class="region ${off ? "off" : ""}" ${side === "s" && o.up ? 'data-drop="seoul" aria-label="서울 버킷"' : side === "t" && o.plug ? 'data-drop="tokyo" aria-label="도쿄 버킷"' : ""}><header><b>${side === "s" ? "서울 리전의 버킷" : "도쿄 리전의 버킷"}</b>${o.sw ? `<button type="button" class="sw" role="switch" aria-checked="${ver}" data-act="${side}v" ${ver && s.link ? "disabled" : ""}><i></i>버전 관리</button>` : ver ? '<span class="on">버전 관리 켜짐</span>' : ""}</header>
      ${off ? '<p class="dead"><b>응답 없음</b>서울 리전이 멈췄어요. 안에 있는 옛 버전도 못 꺼내요</p>' : side === "t" && o.lid ? '<button type="button" class="lid" data-act="lid">도쿄의 좌석표 열어 보기</button>' : `${slot}<ul class="${o.big ? "big" : o.mid ? "mid" : ""}">${names.map(f => { const row = `<b>${NAME[f]}${o.count ? `<small>${COUNT[f].toLocaleString()}개</small>` : ""}</b><div>${B[f] ? B[f].slice(0, o.lid ? 1 : o.mid ? 4 : 3).map((k, i) => layer(f, k, i, side, o)).join("") : '<em class="miss">없음</em>'}</div>`; return side === "s" && o.guess && !(o.skip || []).includes(f) ? `<li data-k="${f}"><button type="button" class="file pick" data-act="guess" data-arg="${f}" aria-pressed="${!!o.guess[f]}">${row}<i class="tick">${o.guess[f] ? OK : ""}</i></button></li>` : `<li data-k="${f}"><div class="file ${side === "t" && s.way.some(w => w.f === f && w.at + LAG <= s.t) ? "came" : ""}">${row}</div></li>`; }).join("") || '<li class="empty">비어 있어요</li>'}</ul>`}</section>`;
  }
  const road = (s, o = {}) => `<div class="road ${s.link ? "on" : ""} ${s.refuse ? "refuse" : ""}"><span>${s.link ? "복제 규칙 켜짐" : s.refuse ? "안 이어져요" : "이어지지 않음"}</span><div class="wire" ${o.job ? 'data-drop="road" aria-label="서울에서 도쿄로 가는 길"' : ""}>${s.link ? s.way.filter(w => w.at + LAG > s.t).map(w => `<i data-k="w${w.id}" style="left:${Math.max(4, (s.t - w.at) / LAG * 92)}%" title="${NAME[w.f]}"></i>`).join("") : ""}</div>${o.plug && !s.link ? '<button type="button" class="plug" data-drag="plug">복제 규칙<small>도쿄로 끌기</small></button>' : ""}${s.link && s.way.some(w => w.at + LAG > s.t) ? "<small>가는 중</small>" : ""}</div>`;
  const pair = (s, o = {}) => `<div class="pair">${bucket(s, "s", o)}${road(s, o)}${bucket(s, "t", o)}</div>`;
  // 늦게 올린 파일도 도착할 때까지 밀 수 있게 막대 끝을 늘린다
  const time = (s, max = Math.max(60, ...s.way.map(w => w.at + LAG))) => `<div class="time"><label><b>${s.t}분 뒤</b><input type="range" min="0" max="${max}" value="${s.t}" data-act="t" aria-label="시간 흘려 보내기"></label></div>`;
  const t = (s, v) => { const last = Math.max(0, ...s.way.map(w => w.at)); s.t = Math.max(v, last); };

  /* ── 사고 세 건 ──
     사고마다 버킷 한 벌(s.x[사고])이 따로 있다. read 는 손님 앱이 읽는 리전이다. */
  const CASE = {
    down: { name: "서울 리전이 멈췄다", cause: "서울 리전이 멈췄다고 치기", f: "seat", want: "서울이 멈춰도 손님에게 지금 좌석표를 보여 줘야 해요", goal: "서울이 멈춰도 앱에 좌석표가 뜬다", s: () => start({ seoul: { seat: ["ok"] }, tokyo: { seat: ["ok"] } }) },
    wrong: { name: "좌석표를 잘못 덮어썼다", cause: "망가진 좌석표 올리기", f: "seat", want: "서울 버킷의 맨 위가 다시 멀쩡해야 해요", goal: "서울의 맨 위 좌석표가 다시 멀쩡하다", s: () => start({ seoul: { seat: ["ok"] }, tokyo: { seat: ["ok"] } }) },
    miss: { name: "도쿄에 환불 안내가 없다", cause: "앱을 도쿄로 돌려 환불 안내 열기", f: "terms", want: "좌석표 버킷에는 환불 안내도 있어요. 복제를 켜기 전에 올린 건데, 도쿄에서도 열려야 해요", goal: "도쿄에서도 환불 안내가 열린다", s: () => start({ seoul: { seat: ["ok"], terms: ["ok"] }, tokyo: { seat: ["ok"] } }) }
  };
  const appSees = (x, f) => x.read === "s" ? x.down ? null : (x.seoul[f] || [])[0] : (arrived(x)[f] || [])[0];
  const solved = (at, x) => !!x && x.hit && ({ down: () => x.read === "t" && good(arrived(x), "seat"), wrong: () => good(x.seoul, "seat"), miss: () => !!arrived(x).terms }[at])();
  function caseSays(at, x) {
    if (!x.hit) return null;
    const won = solved(at, x), going = x.way.some(w => w.at + LAG > x.t);
    if (at === "down") {
      if (won) return ["ok", "도쿄 사본으로 좌석표가 떴어요", "리전 하나가 통째로 멈추면 <b>다른 리전에 있는 사본</b>이 필요해요. 복제는 이런 사고를 위해 해 두는 거예요."];
      return x.did === "batch" ? ["no", "멈춘 서울에서는 보낼 수가 없어요", "서울의 파일을 읽어 오지 못하니까요. 좌석표 사본은 이미 도쿄에 있고요."] : ["no", "연습용 앱이 안 열려요", "앱은 아직 멈춘 서울을 보고 있어요. 맨 위 것도, 옛 버전도 서울 안에 있으면 못 꺼내요."];
    }
    if (at === "wrong") {
      if (won) return ["ok", "멀쩡한 좌석표가 맨 위로 왔어요", "되돌린 것은 복제가 아니라 <b>버전 관리</b>예요. 되살린 것도 새 버전이라서 도쿄로도 이어서 가요."];
      if (x.did !== "batch" && !going && good(arrived(x), "seat")) return ["no", "도쿄만 고쳤어요", "도쿄에서 고친 것은 서울로 오지 않아요. 이 복제는 서울에서 도쿄로 한 방향이에요."];
      if (x.did === "batch") return ["no", "서울의 좌석표는 그대로 망가져 있어요", "Batch Replication은 파일을 도쿄로 보낼 뿐이에요. 서울 맨 위의 망가진 좌석표를 고치지 않아요."];
      if (x.did === "read" && x.read === "t") return ["no", "도쿄의 맨 위도 똑같이 망가졌어요", "복제는 덮어쓴 내용도 그대로 옮겨요. 읽는 곳을 바꿔도 좌석표는 여전히 망가져 있어요."];
      return ["no", "연습용 앱에 망가진 좌석표가 떠요", "조금 뒤 도쿄에도 똑같이 도착했어요. 멀쩡한 것은 어디에 남아 있나요?"];
    }
    if (won) return ["ok", "환불 안내가 도쿄에 도착했어요", "복제 규칙보다 먼저 있던 파일은 Batch Replication으로 따로 보내요. 훈련에서 찾았으니 진짜 버킷에서도 똑같이 보내 두었어요."];
    if (going) return ["", "환불 안내가 도쿄로 가는 중이에요", "조금만 기다려 보세요."];
    return x.read === "s" ? ["no", "서울에서는 열리지만 도쿄에는 아직 없어요", "지금은 괜찮아 보여도, 서울이 멈추면 환불 안내를 보여 줄 수 없어요."] : ["no", "도쿄에는 읽을 환불 안내가 없어요", "복제 규칙은 켠 뒤에 올린 파일만 보내요. 환불 안내는 그전에 올렸어요."];
  }

  Lab.start({
    key: "saa-05-copy.v1",
    title: "옆 리전에도 망가진 파일이 있다",
    label: "두 리전의 버킷을 나란히 놓은 그림 · 걸리는 시간은 가상 값",
    bye: "<b>여기까지 했어요.</b> 섹션 5의 실습은 이것으로 끝이에요. 실습에서 안 다룬 것은 카드로 보고, 출퇴근길에는 복습 문제로 떠올려 보세요.",
    after: [["saa-05-cards", "다음: S3 카드"]],
    notes: [
      { on: "same", t: "복제는 덮어쓴 것도 옮긴다", b: "서울에서 덮어쓰면 도쿄의 맨 위도 바뀌어요. 그래도 버전 관리가 켜져 있으니 이전 버전은 양쪽에 남아요." },
      { on: "link", t: "복제(Replication)", b: "새로 올린 객체를 다른 버킷으로 자동으로 복사하는 설정이에요. 조금 뒤에 도착해요. 양쪽 버킷의 버전 관리가 켜져 있어야 해요." },
      { on: "link", t: "CRR과 SRR", b: "다른 리전으로 보내면 CRR(Cross-Region Replication), 같은 리전 안에서 보내면 SRR(Same-Region Replication)이에요." },
      { on: "old", t: "Batch Replication", b: "복제 규칙을 켜기 전부터 있던 객체를 한꺼번에 보내는 작업이에요. 옛 버전도 함께 가요. 복제 규칙이 걸려 있어야 돌릴 수 있어요." },
      { on: "cases", t: "삭제 마커는 안 간다", b: "기본 설정에서는 서울에서 지워도 삭제 마커가 도쿄로 가지 않아요. 마커도 보내도록 켤 수 있어요. 버전을 콕 집어 지운 것은 복제하지 않아요." },
      { on: "same", t: "이 모형의 단순화", b: "사본이 12분 뒤 도착한다고 셌어요. 실제로는 더 빠를 때가 많고, 큰 객체는 몇 시간이 걸리기도 해요. 복제에 필요한 역할(Role)과 요금은 뺐어요." }
    ],
    scenes: [
      {
        id: "same", nav: "도쿄를 열어 보니", title: "도쿄에 사본이 있으니 괜찮을까요?",
        ctx: "공연 예매 회사의 파일이 모두 AWS 서울 리전에만 있어서, 가장 중요한 좌석표부터 도쿄 리전에도 복제해 뒀어요. 한 달 뒤, 공연 세 시간 전에 일이 났어요",
        text: s => says("지안", "좌석 담당", "제가 좌석표 파일을 잘못 덮어썼어요. 손님이 앱에서 보는 좌석 그림이에요. 공연 전에 다시 만들 시간은 없지만 괜찮아요. 도쿄 리전에도 복제해 뒀으니까요.") + (s.saved ? "" : s.kind === "ok" ? "<p>찾았어요. 그림 아래 버튼으로 서울의 맨 위에 <b>되살려</b> 주세요.</p>" : s.open ? "<p>그럼 멀쩡한 좌석표는 어디에 있을까요? 그림에서 <b>눌러</b> 보세요.</p>" : "<p>도쿄 버킷을 열어서 사본을 확인해 주세요.</p>") + word("버킷", "S3(AWS의 파일 보관 서비스)에서 파일을 담는 통이에요.") + word("복제", "한 버킷에 올린 파일을 다른 버킷으로 자동으로 복사하는 설정이에요.") + word("리전", "서울, 도쿄처럼 AWS 건물이 모여 있는 지역이에요. 리전끼리는 멀리 떨어져 있어요."),
        init: () => ({ ...start({ seoul: { seat: ["bad", "ok"] }, tokyo: { seat: ["bad", "ok"] } }), open: false }),
        act: { lid: s => { s.open = true; }, find: (s, a) => { if (!s.open) return false; const [w, k] = a.split(":"); s.found = w; s.kind = k; }, save: s => { if (s.kind !== "ok" || s.saved) return false; put(s, "seat", "ok"); s.saved = true; return { play: ["t", 0, 15, 1400] }; }, t },
        goals: s => [["도쿄의 사본을 열어 본다", s.open], ["멀쩡한 좌석표를 찾아 누른다", s.kind === "ok"], ["좌석표를 되살린다", !!s.saved]],
        tell: s => s.saved ? ["ok", "좌석표를 되살렸고, 공연은 제시간에 시작했어요", "살려 낸 것은 복제가 아니라 <b>버전 관리</b>(덮어써도 옛것이 남는 설정)예요. 되살린 좌석표도 새 버전이라 도쿄까지 갔고요. 그럼 복제는 무엇을 위해 켜 둔 걸까요?"]
          : s.kind === "ok" ? ["", "옛 버전이 양쪽에 남아 있어요", "덮어쓰기 전의 좌석표예요. 이제 이것을 서울의 맨 위로 복사하면 손님이 다시 멀쩡한 좌석표를 봐요."]
          : s.kind ? ["no", "이건 망가진 좌석표예요", "맨 위는 서울도 도쿄도 망가졌어요. 그 아래도 살펴보세요."]
          : s.open ? ["no", "도쿄의 맨 위도 똑같이 망가졌어요", "잘못 덮어쓴 내용도 복제됐어요. 복제는 내용이 맞는지 따지지 않아요."] : null,
        board: s => pair(s, { big: true, lid: !s.open, find: s.open && !s.saved, found: s.found }) + (s.kind === "ok" && !s.saved ? '<div class="dock"><button type="button" class="do main" data-act="save">이 좌석표를 서울의 맨 위로 복사</button></div>' : ""),
        hint: s => s.kind === "ok" ? ["찾은 것을 맨 위로 올려야 손님에게 보여요.", "그림 아래의 ‘이 좌석표를 서울의 맨 위로 복사’를 누르세요."] : s.open ? ["맨 위 것만 있는 게 아니에요.", "어느 쪽이든 ‘이전 버전’이라고 적힌 좌석표를 누르세요."] : ["도쿄 버킷이 아직 닫혀 있어요.", "‘도쿄의 좌석표 열어 보기’를 누르세요."],
        next: "그럼 복제는 왜 할까?"
      },
      {
        id: "link", drag: s => s.set && !s.up, nav: "복제 잇기", title: "복제를 켜면 무엇이 도쿄로 갈까요?",
        ctx: "지안 님이 이번에는 공연 자료 버킷을 보여 줬어요. 여기는 아직 복제를 안 켰어요",
        text: s => s.link ? s.up ? "<p>아래 막대를 끌어 시간을 보내 보세요. 무엇이 도쿄에 도착하나요?</p>" : "<p>이제 <b>새 파일</b>을 서울 버킷으로 끌어 올려 보세요.</p>"
          : s.set ? "<p>가운데의 ‘복제 규칙’을 도쿄 버킷으로 끌어 이어 보세요. 안 이어지면 까닭을 찾아보세요.</p>" + word("버전 관리", "켜 두면 덮어써도 옛것이 남는 버킷 설정이에요.") : says("지안", "좌석 담당", "복제는 서울 리전이 통째로 멈추는 날을 위해 켜 둔 거예요. 그날에는 포스터도 떠야 하니, 이 버킷도 도쿄로 복제해 주세요.") + `<p>서울에는 파일이 ${ALL}개 있고, 도쿄는 비어 있어요. 그림에는 종류별로 한 묶음씩 그렸어요. 복제를 켜는 순간 <b>도쿄로 갈 묶음을 모두</b> 눌러 보세요.</p>`,
        init: () => ({ ...start({ seoul: fresh(OLD), sv: true, tv: false, link: false }), guess: {}, set: false }),
        act: {
          guess: (s, f) => { if (s.set) return false; s.guess[f] = !s.guess[f]; },
          set: (s, v) => { if (v === "0") s.guess = {}; s.set = true; },
          sv: s => { s.sv = !s.sv; s.refuse = false; }, tv: s => { s.tv = !s.tv; s.refuse = false; }, t,
          drop: (s, [what, z]) => { if (what === "plug" && z === "tokyo") { if (s.sv && s.tv) { s.link = true; s.refuse = false; } else s.refuse = true; return; } if (what === "new" && z === "seoul" && s.link && !s.up) { put(s, "next", "ok"); s.up = true; return; } return false; }
        },
        goals: s => [["예상하고 복제 규칙을 잇는다", s.link], ["새 파일이 도쿄에 도착하는 것을 본다", !!s.up && !!arrived(s).next]],
        tell: s => {
          if (s.refuse) return ["no", "버전 관리가 꺼진 쪽이 있어서 이을 수 없어요", "복제하려면 <b>양쪽 버킷 모두</b> 버전 관리가 켜져 있어야 해요. 스위치를 켜고 다시 이어 보세요."];
          if (!s.link) return null;
          const n = Object.values(s.guess).filter(Boolean).length;
          if (!s.up) return [n ? "" : "ok", n ? "예상과 달랐어요 — 하나도 안 갔어요" : "예상대로 하나도 안 갔어요", "복제 규칙은 <b>켠 뒤에 올린 것</b>만 보내요. 먼저 있던 다섯 묶음은 서울에만 있어요."];
          return arrived(s).next ? ["ok", "새 파일만 도착했어요", "올리자마자가 아니라 <b>조금 뒤에</b> 도착해요. 이렇게 다른 리전으로 보내는 복제를 CRR(Cross-Region Replication)이라고 불러요."] : ["", "서울에는 바로 올라갔어요", "도쿄로는 아직 가는 중이에요. 시간을 더 보내 보세요."];
        },
        board: s => pair(s, { count: true, sw: true, plug: s.set, up: s.link && !s.up, guess: s.set ? null : s.guess }) + `<div class="dock">${!s.set ? `<button type="button" class="do" data-act="set" data-arg="0">하나도 안 간다</button><button type="button" class="do main" data-act="set" data-arg="1" ${Object.values(s.guess).some(Boolean) ? "" : "disabled"}>고른 것이 간다</button>` : s.link && !s.up ? `<button type="button" class="ver new" data-drag="new">${sheet}<span><b>새 포스터</b><small>서울로 끌어 올리기</small></span></button>` : s.up ? time(s, 30) : ""}</div>`,
        hint: s => !s.set ? ["맞히지 않아도 괜찮아요.", "묶음을 누르고 ‘고른 것이 간다’를 누르거나, ‘하나도 안 간다’를 누르세요."] : !s.link ? ["도쿄 버킷의 스위치를 보세요.", "도쿄의 버전 관리를 켜고, ‘복제 규칙’을 도쿄에 놓으세요."] : ["새 파일을 올려야 복제가 일을 해요.", "‘새 포스터’를 서울로 끌고, 시간 막대를 12분 뒤로 끄세요."],
        next: "먼저 있던 파일은?"
      },
      {
        id: "old", nav: "빠진 파일들", title: "먼저 있던 파일도 도쿄로 보내 주세요",
        ctx: "도쿄에는 방금 올린 포스터 한 장만 있어요",
        text: says("지안", "좌석 담당", `먼저 있던 ${ALL}개도 도쿄에 있어야 해요. 서울에 다시 올리면 새로 올린 셈이라, 서울에도 똑같은 것이 한 벌씩 더 쌓여 보관료가 두 배가 되잖아요. 그건 피하고 싶어요.`) + "<p>시간을 보내고, 규칙을 껐다 켜고, 묶음을 골라 보내 보세요. <b>순서는 마음대로</b>예요.</p>" + word("Batch Replication", "고른 파일을 지금 한 번 복제하는 작업이에요."),
        init: () => ({ ...start({ seoul: fresh([...OLD, "next"]), tokyo: { next: ["ok"] } }), pick: {}, did: null }),
        act: {
          t: (s, v) => { t(s, v); if (!s.way.length) s.did = "wait"; },
          rule: s => { s.link = !s.link; s.did = s.link ? "again" : "off"; },
          guess: (s, f) => { s.pick[f] = !s.pick[f]; }, all: s => { const on = OLD.every(f => s.pick[f]); OLD.forEach(f => { s.pick[f] = !on; }); },
          up: s => { const l = OLD.filter(f => s.pick[f]); if (!l.length) return false; rebase(s); l.forEach(f => put(s, f, "ok")); s.pick = {}; s.did = "up"; s.sent = l.length; return s.link ? { play: ["t", 0, 20, 1500] } : undefined; },
          batch: s => { const l = OLD.filter(f => s.pick[f]); if (!l.length) return false; if (!s.link) { s.did = "norule"; return; } rebase(s); batch(s, l); s.sent = new Set(s.way.map(w => w.f)).size; s.way.forEach((w, i) => { w.at = i * 3; }); s.pick = {}; s.did = s.sent ? "batch" : "none"; return s.sent ? { play: ["t", 0, 30, 2000] } : undefined; }
        },
        goals: s => { const T = arrived(s); return [["먼저 있던 다섯 묶음이 도쿄에도 있다", OLD.every(f => T[f])], ["서울에 버전을 더 쌓지 않는다", OLD.every(f => T[f]) && OLD.every(f => s.seoul[f].length === 1)]]; },
        tell: s => {
          const T = arrived(s), rest = OLD.filter(f => !T[f]).length, more = OLD.some(f => s.seoul[f].length > 1);
          if (s.did === "up" || (more && !rest)) return s.link || !rest ? ["no", "새로 올린 셈이라 서울에 버전이 늘었어요", "켠 뒤에 올린 파일이니 도쿄로는 가요. 대신 똑같은 파일이 서울에 한 벌 더 쌓여 보관료를 두 배로 내요. 나중에 옛 버전을 지워도 그때까지는 내요. ‘한 번 전으로’를 누르고 다른 방법을 써 보세요."] : ["no", "서울에 버전만 늘었어요", "규칙이 꺼져 있어서 도쿄로는 가지도 않았어요. ‘한 번 전으로’를 누르세요."];
          if (!rest) return ["ok", `${ALL}개가 모두 건너갔어요`, "<b>Batch Replication</b>은 이미 있던 파일을 한꺼번에 보내는 작업이에요. 서울에 새 버전도 안 생겼어요. 도쿄로 직접 복사하거나 다시 올리면 날짜가 새로 찍혀서, ‘며칠 지나면 지우기’ 같은 규칙이 처음부터 다시 세요. 이 작업은 올린 날짜와 옛 버전까지 그대로 보내요."];
          return { wait: s.t >= 40 ? ["no", `${s.t}분이 지나도 오지 않아요`, "하루를 기다려도 같아요. 늦게 오는 것이 아니라, 복제 규칙은 켜기 전에 올린 파일을 <b>처음부터 보내지 않아요</b>."] : ["", `${s.t}분이 지났어요`, "새 파일은 12분이면 왔죠. 시간을 더 보내 볼까요?"],
            off: ["", "복제 규칙을 껐어요", "이제 새 파일도 안 가요. 다시 켜면 먼저 있던 것도 갈까요?"], again: ["no", "껐다 켜도 그대로예요", "다시 켜도 그 뒤에 올린 파일만 보내요. 먼저 있던 것은 따로 보내야 해요."],
            norule: ["no", "복제 규칙이 꺼져 있어서 못 돌려요", "Batch Replication은 서울 버킷에 걸린 복제 규칙을 보고 어디로 보낼지 알아요. 규칙을 먼저 켜세요."],
            none: ["", "고른 묶음은 이미 도쿄에 있어요", "도쿄에 ‘없음’이라고 적힌 묶음을 골라 보세요."],
            batch: ["", `${s.sent}묶음이 건너갔고, ${rest}묶음이 남았어요`, "고른 것만 보내요. 나머지도 골라서 한 번 더 돌려 보세요."] }[s.did] || null;
        },
        board: s => { const n = OLD.filter(f => s.pick[f]).length;
          return pair(s, { count: true, rows: [...OLD, "next"], guess: s.pick, skip: ["next"] }) + `<div class="dock work"><button type="button" class="sw" role="switch" aria-checked="${s.link}" data-act="rule"><i></i>복제 규칙</button>${time(s)}</div><div class="dock"><button type="button" class="do" data-act="all">${n === OLD.length ? "고르기 취소" : "다섯 묶음 모두 고르기"}</button><span class="arrow">고른 ${n}묶음으로</span><button type="button" class="do" data-act="up" ${n ? "" : "disabled"}>서울에 다시 올리기</button><button type="button" class="do" data-act="batch" ${n ? "" : "disabled"}>Batch Replication 돌리기</button></div>`; },
        hint: ["규칙은 켠 뒤의 새 파일만 봐요. 서울에 새로 올리지 않고 보내는 작업이 필요해요.", "규칙을 켠 채로 ‘다섯 묶음 모두 고르기’를 누르고, ‘Batch Replication 돌리기’를 누르세요."],
        next: "정말 막아 줄까? 사고 훈련하기"
      },
      {
        id: "cases", drag: s => s.x[s.at].hit, nav: "사고 훈련", title: "일부러 사고를 내고, 수습해 보세요",
        ctx: "진짜 사고가 나기 전에, 좌석표 버킷과 똑같이 만든 연습용 버킷에서 훈련해요",
        text: s => says("지안", "좌석 담당", CASE[s.at].want + ".") + (s.x[s.at].hit ? "<p>쓸 수 있는 방법은 셋이에요. 앱이 <b>읽는 곳</b>을 바꾸거나, <b>옛 버전</b>을 맨 위로 옮기거나, <b>Batch Replication</b>을 두 버킷 사이 선에 놓아 보세요.</p>" : "<p>위에서 훈련할 사고를 고르고, 먼저 <b>사고를 일으켜</b> 무엇이 달라지는지 보세요.</p>"),
        init: () => ({ at: "down", x: Object.fromEntries(Object.entries(CASE).map(([k, c]) => [k, { ...c.s(), hit: false, read: "s", did: null }])) }),
        act: {
          at: (s, k) => { if (s.at === k) return false; s.at = k; },
          hit: s => { const x = s.x[s.at]; if (x.hit) return false; x.hit = true; if (s.at === "down") x.down = true; if (s.at === "miss") x.read = "t"; if (s.at === "wrong") { put(x, "seat", "bad"); return { play: ["tick", 0, 15, 1400] }; } },
          read: (s, w) => { const x = s.x[s.at]; if (x.read === w) return false; x.read = w; x.did = "read"; },
          tick: (s, v) => { s.x[s.at].t = v; },
          drop: (s, [w, z]) => {
            const x = s.x[s.at]; if (!x.hit) return false;
            if (w === "batch") { if (z !== "road") return false; x.did = "batch"; if (x.down) return; rebase(x); return batch(x, Object.keys(x.seoul)) ? { play: ["tick", 0, 15, 1400] } : undefined; }
            const [side, f, v] = w.split(":"); if (side !== z) return false;
            if (side === "s") { const o = x.seoul[f].find(y => y.v === +v); rebase(x); put(x, f, o.k); x.did = "liftS"; return { play: ["tick", 0, 15, 1400] }; }
            rebase(x); const l = x.tokyo[f], o = l.find(y => y.v === +v); l.unshift({ k: o.k, v: l[0].v + .5 }); x.did = "liftT";
          }
        },
        goals: s => Object.entries(CASE).map(([k, c]) => [c.goal, solved(k, s.x[k])]),
        tell: s => caseSays(s.at, s.x[s.at]),
        board: s => { const c = CASE[s.at], x = s.x[s.at], see = appSees(x, c.f), fine = see && see.k === "ok";
          return `<div class="tabs" role="group" aria-label="사고 고르기">${Object.entries(CASE).map(([k, y]) => `<button type="button" data-act="at" data-arg="${k}" aria-pressed="${s.at === k}">${solved(k, s.x[k]) ? OK : ""}${y.name}</button>`).join("")}</div>
            ${pair(x, { mid: true, rows: s.at === "miss" ? ["seat", "terms"] : ["seat"], lift: x.hit && s.at === "wrong", job: x.hit })}
            <div class="client ${fine ? "ok" : "no"}"><b>연습용 앱</b><div class="opts" role="group" aria-label="연습용 앱이 읽는 곳"><button type="button" data-act="read" data-arg="s" aria-pressed="${x.read === "s"}" ${x.hit ? "" : "disabled"}>서울에서 읽기</button><button type="button" data-act="read" data-arg="t" aria-pressed="${x.read === "t"}" ${x.hit ? "" : "disabled"}>도쿄에서 읽기</button></div><span>${see ? pic(c.f, see.k) : ""}${fine ? OK : NO}${NAME[c.f]} ${!see ? "안 열려요" : fine ? "멀쩡해요" : "망가졌어요"}</span></div>
            <div class="dock">${x.hit ? `<button type="button" class="tool" data-drag="batch"><b>Batch Replication</b><small>이미 있던 파일을 도쿄로 보낸다</small></button>` : `<button type="button" class="do main" data-act="hit">${c.cause}</button>`}</div>`; },
        hint: s => !s.x[s.at].hit ? ["사고가 나기 전에는 고칠 것이 없어요.", `아래의 ‘${CASE[s.at].cause}’를 누르세요.`] : [{ down: "서울이 아예 답하지 않아요. 서울 밖에 있는 것은?", wrong: "도쿄의 맨 위도 같이 망가졌어요. 멀쩡한 것은 몇 번째에 있나요?", miss: "복제를 켜기 전에 올린 파일이에요. 공연 자료는 어떻게 도쿄로 보냈나요?" }[s.at], { down: "연습용 앱 줄에서 ‘도쿄에서 읽기’를 누르세요.", wrong: "서울 버킷에서 ‘이전’이라고 적힌 멀쩡한 좌석표를 위쪽 점선 칸으로 끄세요.", miss: "‘Batch Replication’을 두 버킷 사이의 선에 놓으세요." }[s.at]],
        next: "배운 것을 내 말로 정리하기"
      },
      {
        id: "say", nav: "내 말로", title: "백업은 이제 됐다는 동료에게",
        ctx: "훈련 이야기를 들은 공연 기획팀에서 물어 왔어요",
        text: says("민서", "공연 기획팀", "포스터도 도쿄로 복제해 뒀다면서요. 그럼 이제 백업은 된 거죠?"),
        say: {
          ask: "복제가 막아 주는 사고와 못 막는 사고를 나눠서 답해 보세요.",
          checks: ["잘못 <b>덮어쓴 것도</b> 도쿄로 가요", "복제를 <b>켜기 전</b> 파일은 저절로 가지 않아요", "되돌리는 일은 <b>이전 버전</b>으로 해요"],
          answer: "“서울이 통째로 멈췄을 때는 도움이 돼요. 그런데 잘못 덮어쓰면 그 내용도 도쿄로 가요. 그때는 옆 리전이 아니라, 남아 있는 옛것을 꺼내서 되돌려야 해요. 그리고 복제를 켜기 전에 있던 파일은 따로 보내 줘야 도쿄에도 있어요.”"
        },
        init: () => ({ ...start({ seoul: fresh(["seat", "poster"]), tokyo: {}, link: false }), log: "새로 만든 연습용 버킷이에요. 서울에 파일 두 개가 있고, 복제는 아직 꺼져 있어요." }),
        act: {
          t, rule: s => { s.link = !s.link; s.log = s.link ? "복제 규칙을 켰어요. 지금부터 올리는 것만 가요." : "복제 규칙을 껐어요."; },
          bad: s => { put(s, "seat", "bad"); s.log = `서울의 좌석표를 잘못 덮어썼어요.${s.link ? " 도쿄로도 가는 중이에요." : ""}`; },
          good: s => { put(s, "seat", "ok"); s.log = `서울에 멀쩡한 좌석표를 올렸어요.${s.link ? " 도쿄로도 가는 중이에요." : ""}`; },
          del: s => { put(s, "seat", "mark"); s.log = "서울의 좌석표를 지웠어요. 맨 위에 ‘지웠다’는 표시(삭제 마커)만 얹혀요. 기본 설정에서 이 표시는 도쿄로 가지 않아요."; },
          bulk: s => { if (!s.link) { s.log = "Batch Replication은 복제 규칙이 있어야 돌릴 수 있어요."; return; } const n = batch(s, Object.keys(s.seoul)); s.log = n ? `아직 안 간 버전 ${n}개를 도쿄로 보내는 중이에요. 옛 버전도 함께 가요.` : "도쿄에 없는 버전이 없어요."; },
          down: s => { s.down = !s.down; s.log = s.down ? "서울 리전이 멈췄어요. 도쿄에 도착한 것만 쓸 수 있어요." : "서울 리전이 돌아왔어요."; }
        },
        board: s => pair(s, { mid: true }) + `<p class="log">${s.log}</p><div class="dock free"><button type="button" class="do" data-act="rule">${s.link ? "복제 끄기" : "복제 켜기"}</button>${[["good", "좌석표 올리기"], ["bad", "잘못 덮어쓰기"], ["del", "지우기"], ["bulk", "Batch Replication"]].map(([a, n]) => `<button type="button" class="do" data-act="${a}" ${s.down ? "disabled" : ""}>${n}</button>`).join("")}<button type="button" class="do" data-act="down">${s.down ? "서울 켜기" : "서울 멈추기"}</button></div>${time(s)}`
      }
    ]
  });
})();
