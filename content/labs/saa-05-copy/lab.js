/* 섹션 5 · 실습 4 — 복제로 막는 사고와 못 막는 사고.
   서울에 쌓인 것만 기록하고, 도쿄는 '도착할 때가 된 것'을 얹어 그때그때 계산한다(시간을 끌어도 어긋나지 않게).
   근거: S3 사용 설명서 replication · replication-requirements · replication-what-is-isnot-replicated · s3-batch-replication-batch */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;
  const LAG = 12; // 사본이 도착하는 데 걸리는 분(가상 값)
  const KIND = { ok: "멀쩡함", bad: "망가짐", mark: "삭제 마커" };
  const NAME = { seat: "좌석표", poster: "포스터", map: "공연장 지도", terms: "이용 약관", logo: "로고", next: "내일 좌석표" };
  const OLD = ["seat", "poster", "map", "terms", "logo"];

  /* ── 상태 ── */
  const start = o => ({ sv: true, tv: true, link: true, down: false, t: 0, n: 0, seoul: {}, tokyo: {}, way: [], ...o });
  const fresh = names => Object.fromEntries(names.map(f => [f, ["ok"]]));
  const arrived = s => { const T = structuredClone(s.tokyo); s.way.filter(w => w.at + LAG <= s.t).forEach(w => { (T[w.f] ||= []).unshift(w.k); }); return T; };
  function put(s, f, k) {
    s.seoul[f] = s.sv ? [k, ...(s.seoul[f] || [])] : [k];
    if (s.link && k !== "mark") s.way.push({ f, k, at: s.t, id: s.n++ });
  }
  const topOf = (B, f) => B[f] && B[f][0];

  /* ── 그리기 ── */
  const seats = k => `<svg class="seats" viewBox="0 0 52 36" aria-hidden="true"><rect width="52" height="36" rx="4" fill="${k === "bad" ? "#f6d9d5" : "#fff"}" stroke="${k === "bad" ? "#b3261e" : "#9a8a94"}"/><path d="M16 5h20" stroke="#6d5b67" stroke-width="3"/>${[0, 1, 2].flatMap(r => [0, 1, 2, 3, 4, 5].map(c => { const j = k === "bad" ? [(r * 7 + c * 5) % 9 - 4, (r * 5 + c * 11) % 7 - 3] : [0, 0]; return `<rect x="${7 + c * 6.8 + j[0]}" y="${12 + r * 7 + j[1]}" width="4.4" height="4.4" rx="1" fill="${k === "bad" ? "#b3261e" : "#14713f"}"/>`; })).join("")}</svg>`;
  const sheet = "<svg class=\"seats\" viewBox=\"0 0 52 36\" aria-hidden=\"true\"><rect x=\"12\" y=\"1\" width=\"28\" height=\"34\" rx=\"3\" fill=\"#fff\" stroke=\"#9a8a94\"/><path d=\"M18 10h16M18 17h16M18 24h10\" stroke=\"#b9a8b2\" stroke-width=\"2.4\"/></svg>";
  const tomb = '<span class="tomb" aria-hidden="true">삭제</span>';
  const pic = (f, k) => k === "mark" ? tomb : f === "seat" || f === "next" ? seats(k) : sheet;
  const layer = (f, k, i, side, o) => { const inner = `${pic(f, k)}<span><b>${KIND[k]}</b><small>${i ? o.mid ? "이전" : "이전 버전" : "맨 위"}</small></span>`;
    return o.find ? `<button type="button" class="ver v-${k} ${o.found === side + i ? "got" : ""}" data-act="find" data-arg="${side}${i}:${k}">${inner}</button>` : `<div class="ver v-${k}">${inner}</div>`; };
  function bucket(s, side, o = {}) {
    const B = side === "s" ? s.seoul : arrived(s), ver = side === "s" ? s.sv : s.tv, off = side === "s" && s.down;
    const names = Object.keys(NAME).filter(f => B[f] || (o.rows && o.rows.includes(f)));
    return `<section class="region ${off ? "off" : ""}" ${side === "s" && o.up ? 'data-drop="seoul" aria-label="서울 버킷"' : side === "t" && o.plug ? 'data-drop="tokyo" aria-label="도쿄 버킷"' : ""}><header><b>${side === "s" ? "서울 리전의 버킷" : "도쿄 리전의 버킷"}</b>${o.sw ? `<button type="button" class="sw" role="switch" aria-checked="${ver}" data-act="${side}v" ${ver && s.link ? "disabled" : ""}><i></i>버전 관리</button>` : ver ? '<span class="on">버전 관리 켜짐</span>' : ""}</header>
      ${off ? '<p class="dead"><b>응답 없음</b>서울 리전이 멈췄어요</p>' : side === "t" && o.lid ? '<button type="button" class="lid" data-act="lid">도쿄의 좌석표 열어 보기</button>' : `<ul class="${o.big ? "big" : o.mid ? "mid" : ""}">${names.map(f => { const row = `<b>${NAME[f]}</b><div>${B[f] ? B[f].slice(0, o.mid ? 4 : 3).map((k, i) => layer(f, k, i, side, o)).join("") : '<em class="miss">없음</em>'}</div>`; return side === "s" && o.guess ? `<li data-k="${f}"><button type="button" class="file pick" data-act="guess" data-arg="${f}" aria-pressed="${!!o.guess[f]}">${row}<i class="tick">${o.guess[f] ? OK : ""}</i></button></li>` : `<li data-k="${f}"><div class="file ${side === "t" && s.way.some(w => w.f === f && w.at + LAG <= s.t) ? "came" : ""}">${row}</div></li>`; }).join("") || '<li class="empty">비어 있어요</li>'}</ul>`}</section>`;
  }
  const road = (s, o = {}) => `<div class="road ${s.link ? "on" : ""} ${s.refuse ? "refuse" : ""}"><span>${s.link ? "복제 규칙 켜짐" : s.refuse ? "안 이어져요" : "이어지지 않음"}</span><div class="wire">${s.link ? s.way.filter(w => w.at + LAG > s.t).map(w => `<i data-k="w${w.id}" style="left:${Math.max(4, (s.t - w.at) / LAG * 92)}%" title="${NAME[w.f]}"></i>`).join("") : ""}</div>${o.plug && !s.link ? '<button type="button" class="plug" data-drag="plug">복제 규칙<small>도쿄로 끌기</small></button>' : ""}${s.link && s.way.some(w => w.at + LAG > s.t) ? "<small>가는 중</small>" : ""}</div>`;
  const pair = (s, o = {}) => `<div class="pair">${bucket(s, "s", o)}${road(s, o)}${bucket(s, "t", o)}</div>`;
  const time = (s, max = 60) => `<div class="time"><label><b>${s.t}분 뒤</b><input type="range" min="0" max="${max}" value="${s.t}" data-act="t" aria-label="시간 흘려 보내기"></label></div>`;
  const t = (s, v) => { const last = Math.max(0, ...s.way.map(w => w.at)); s.t = Math.max(v, last); };

  /* ── 사고 세 건 ── */
  const TOOL = { tokyo: ["도쿄 사본 읽기", "도쿄에 있는 맨 위 것을 쓴다"], prev: ["이전 버전 되살리기", "서울의 옛 버전을 복사해 맨 위에 올린다"], batch: ["Batch Replication 돌리기", "이미 있던 파일을 도쿄로 보낸다"] };
  const CASE = {
    down: { name: "서울 리전이 멈췄다", want: "손님에게 지금 좌석표를 보여 줘야 해요", ok: "tokyo", s: () => start({ seoul: { seat: ["ok"] }, tokyo: { seat: ["ok"] }, down: true }) },
    wrong: { name: "좌석표를 잘못 덮어썼다", want: "서울 앱에 멀쩡한 좌석표가 보여야 해요", ok: "prev", s: () => start({ seoul: { seat: ["bad", "ok"] }, tokyo: { seat: ["bad", "ok"] } }) },
    miss: { name: "도쿄에 약관이 없다", want: "복제를 켜기 전에 올린 약관이 도쿄에도 있어야 해요", ok: "batch", s: () => start({ seoul: { seat: ["ok"], terms: ["ok"] }, tokyo: { seat: ["ok"] } }) }
  };
  const SAID = {
    down: { tokyo: ["ok", "도쿄 사본으로 좌석표가 떴어요", "리전 하나가 통째로 멈추면 <b>다른 리전에 있는 사본</b>이 필요해요. 복제는 이런 사고를 위해 해 두는 거예요."], prev: ["no", "서울 버킷이 답하지 않아요", "이전 버전도 서울 안에 있어요. 리전이 멈추면 맨 위 것도, 옛것도 꺼낼 수 없어요."], batch: ["no", "보낼 수가 없어요", "멈춘 서울에서는 파일을 읽어 올 수 없어요. 좌석표 사본은 이미 도쿄에 있고요."] },
    wrong: { tokyo: ["no", "도쿄의 맨 위도 똑같이 망가졌어요", "복제는 덮어쓴 내용도 그대로 옮겨요. 도쿄의 맨 위를 가져와도 좌석표는 여전히 망가져 있어요."], prev: ["ok", "멀쩡한 좌석표가 맨 위로 왔어요", "되돌린 것은 복제가 아니라 <b>버전 관리</b>예요. 되살린 것도 새 버전이라서 도쿄로도 이어서 가요."], batch: ["no", "망가진 것은 그대로예요", "이 작업은 파일을 도쿄로 보낼 뿐이에요. 서울 맨 위의 망가진 좌석표를 고치지 않아요."] },
    miss: { tokyo: ["no", "도쿄에는 읽을 약관이 없어요", "복제 규칙은 켠 뒤에 올린 파일만 보내요. 약관은 그전에 올렸어요."], prev: ["no", "되살릴 이전 버전이 없어요", "서울의 약관은 멀쩡해요. 한 번도 덮어쓰지 않아서 옛 버전도 없고요. 모자란 것은 도쿄의 사본이에요."], batch: ["ok", "약관이 도쿄에 도착했어요", "복제 규칙보다 먼저 있던 파일은 Batch Replication으로 따로 보내요."] }
  };
  const caseState = s => { const c = CASE[s.at], x = c.s(), did = s.did[s.at]; if (did === c.ok) { if (s.at === "wrong") { x.seoul.seat.unshift("ok"); x.tokyo.seat.unshift("ok"); } if (s.at === "miss") x.tokyo.terms = ["ok"]; } return x; };

  Lab.start({
    key: "saa-05-copy.v1",
    title: "옆 리전에도 망가진 파일이 있다",
    label: "두 리전의 버킷을 나란히 놓은 그림 · 걸리는 시간은 가상 값",
    bye: "<b>여기까지 했어요.</b> 그림에서 올리고, 덮어쓰고, 지우고, 서울을 꺼 봐도 돼요. 섹션 5의 실습은 이것으로 끝이에요. 다음은 ‘S3 카드’와 ‘출퇴근 복습’이에요.",
    notes: [
      { on: "same", t: "복제는 덮어쓴 것도 옮긴다", b: "서울에서 덮어쓰면 도쿄의 맨 위도 바뀌어요. 그래도 버전 관리가 켜져 있으니 이전 버전은 양쪽에 남아요." },
      { on: "link", t: "복제(Replication)", b: "새로 올린 객체를 다른 버킷으로 자동으로 복사하는 설정이에요. 조금 뒤에 도착해요. 양쪽 버킷의 버전 관리가 켜져 있어야 해요." },
      { on: "link", t: "CRR과 SRR", b: "다른 리전으로 보내면 CRR(Cross-Region Replication), 같은 리전 안에서 보내면 SRR(Same-Region Replication)이에요." },
      { on: "old", t: "Batch Replication", b: "복제 규칙을 켜기 전부터 있던 객체를 한꺼번에 보내는 작업이에요. 규칙과 따로 돌려요." },
      { on: "cases", t: "삭제 마커는 안 간다", b: "기본 설정에서는 서울에서 지워도 삭제 마커가 도쿄로 가지 않아요. 마커도 보내도록 켤 수 있어요. 버전을 콕 집어 지운 것은 복제하지 않아요." },
      { on: "same", t: "이 모형의 단순화", b: "사본이 12분 뒤 도착한다고 셌어요. 실제로는 더 빠를 때가 많고, 큰 객체는 몇 시간이 걸리기도 해요. 복제에 필요한 역할(Role)과 요금은 뺐어요." }
    ],
    scenes: [
      {
        id: "same", nav: "도쿄를 열어 보니", title: "도쿄에 사본이 있으니 괜찮을까요?",
        ctx: "공연 세 시간 전이에요",
        text: s => says("지안", "좌석 담당", "좌석표를 잘못 덮어썼어요. 그래도 괜찮아요. 도쿄 리전에도 복제해 뒀으니까요.") + (s.open ? "<p>그럼 멀쩡한 좌석표는 어디에 있을까요? 그림에서 <b>눌러</b> 보세요.</p>" : "<p>도쿄 버킷을 열어서 사본을 확인해 주세요.</p>") + word("복제", "한 버킷에 올린 파일을 다른 버킷으로 자동으로 복사하는 설정이에요."),
        init: () => ({ ...start({ seoul: { seat: ["bad", "ok"] }, tokyo: { seat: ["bad", "ok"] } }), open: false }),
        act: { lid: s => { s.open = true; }, find: (s, a) => { if (!s.open) return false; const [w, k] = a.split(":"); s.found = w; s.kind = k; } },
        goals: s => [["도쿄의 사본을 열어 본다", s.open], ["멀쩡한 좌석표를 찾아 누른다", s.kind === "ok"]],
        tell: s => s.kind === "ok" ? ["ok", "옛 버전이 양쪽에 남아 있어요", "되돌릴 길은 있어요. 그런데 그 길을 열어 둔 것은 복제가 아니라 <b>버전 관리</b>예요. 그럼 복제는 왜 했을까요?"]
          : s.kind ? ["no", "이건 망가진 좌석표예요", "맨 위는 서울도 도쿄도 망가졌어요. 그 아래도 살펴보세요."]
          : s.open ? ["no", "도쿄의 맨 위도 똑같이 망가졌어요", "잘못 덮어쓴 내용도 복제됐어요. 복제는 내용이 맞는지 따지지 않아요."] : null,
        board: s => pair(s, { big: true, lid: !s.open, find: s.open, found: s.found }),
        hint: s => s.open ? ["맨 위 것만 있는 게 아니에요.", "어느 쪽이든 ‘이전 버전’이라고 적힌 좌석표를 누르세요."] : ["도쿄 버킷이 아직 닫혀 있어요.", "‘도쿄의 좌석표 열어 보기’를 누르세요."],
        next: "복제를 처음부터 이어 보기"
      },
      {
        id: "link", nav: "복제 잇기", title: "복제를 켜면 무엇이 도쿄로 갈까요?",
        ctx: "복제를 켜기 전으로 돌아왔어요",
        text: s => s.link ? s.up ? "<p>아래 막대를 끌어 시간을 보내 보세요. 무엇이 도쿄에 도착하나요?</p>" : "<p>이제 <b>새 파일</b>을 서울 버킷으로 끌어 올려 보세요.</p>"
          : s.set ? "<p>가운데의 ‘복제 규칙’을 도쿄 버킷으로 끌어 이어 보세요. 안 이어지면 까닭을 찾아보세요.</p>" : "<p>서울에는 파일이 다섯 개 있고, 도쿄는 비어 있어요. 복제를 켜는 순간 <b>도쿄로 갈 파일을 모두</b> 눌러 보세요.</p>",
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
          if (!s.up) return [n ? "" : "ok", n ? "예상과 달랐어요 — 하나도 안 갔어요" : "예상대로 하나도 안 갔어요", "복제 규칙은 <b>켠 뒤에 올린 것</b>만 보내요. 먼저 있던 다섯 개는 서울에만 있어요."];
          return arrived(s).next ? ["ok", "새 파일만 도착했어요", "올리자마자가 아니라 <b>조금 뒤에</b> 도착해요. 이렇게 다른 리전으로 보내는 복제를 CRR이라고 불러요."] : ["", "서울에는 바로 올라갔어요", "도쿄로는 아직 가는 중이에요. 시간을 더 보내 보세요."];
        },
        board: s => pair(s, { sw: true, plug: s.set, up: s.link && !s.up, guess: s.set ? null : s.guess }) + `<div class="dock">${!s.set ? `<button type="button" class="do" data-act="set" data-arg="0">하나도 안 간다</button><button type="button" class="do main" data-act="set" data-arg="1" ${Object.values(s.guess).some(Boolean) ? "" : "disabled"}>이 파일들이 간다</button>` : s.link && !s.up ? `<button type="button" class="ver new" data-drag="new">${seats("ok")}<span><b>내일 좌석표</b><small>서울로 끌어 올리기</small></span></button>` : s.up ? time(s, 30) : ""}</div>`,
        hint: s => !s.set ? ["맞히지 않아도 괜찮아요.", "파일을 누르고 ‘이 파일들이 간다’를 누르거나, ‘하나도 안 간다’를 누르세요."] : !s.link ? ["도쿄 버킷의 스위치를 보세요.", "도쿄의 버전 관리를 켜고, ‘복제 규칙’을 도쿄로 끄세요. 눌러서 집고 도쿄를 눌러도 돼요."] : ["새 파일을 올려야 복제가 일을 해요.", "‘내일 좌석표’를 서울로 끌고, 시간 막대를 12분 뒤로 끄세요."],
        next: "먼저 있던 다섯 개는?"
      },
      {
        id: "old", nav: "빠진 다섯 개", title: "먼저 있던 파일도 도쿄로 보내 주세요",
        ctx: "새 파일만 도쿄에 있어요",
        text: says("지안", "좌석 담당", "서울이 멈추면 포스터도 지도도 도쿄에서 꺼내야 해요. 다섯 개도 보내 주세요.") + "<p>아래 방법을 하나씩 써 보세요.</p>",
        init: () => ({ ...start({ seoul: fresh([...OLD, "next"]), tokyo: { next: ["ok"] } }), did: null }),
        act: {
          wait: s => { s.did = "wait"; s.t = 1440; }, again: s => { s.did = "again"; },
          batch: s => { if (s.did === "batch") return false; s.did = "batch"; s.t = 0; s.way = OLD.map((f, i) => ({ f, k: "ok", at: i * 3, id: i })); return { play: ["run", 0, 30, 2200] }; }, run: (s, v) => { s.t = v; }
        },
        goals: s => [["여섯 개가 모두 도쿄에도 있다", OLD.every(f => arrived(s)[f])]],
        tell: s => ({ wait: ["no", "하루가 지나도 오지 않았어요", "늦게 오는 것이 아니에요. 복제 규칙은 켜기 전에 올린 파일을 <b>처음부터 보내지 않아요</b>."], again: ["no", "껐다 켜도 그대로예요", "다시 켜도 그 뒤에 올린 파일만 보내요. 먼저 있던 것은 따로 보내야 해요."], batch: ["ok", "다섯 개가 모두 건너갔어요", "<b>Batch Replication</b>은 이미 있던 객체를 한꺼번에 보내는 작업이에요. 복제 규칙을 둔 채로 따로 돌려요."] })[s.did] || null,
        board: s => pair(s, { rows: [...OLD, "next"] }) + `<div class="dock"><button type="button" class="do" data-act="wait" ${s.did === "batch" ? "disabled" : ""}>하루 기다리기</button><button type="button" class="do" data-act="again" ${s.did === "batch" ? "disabled" : ""}>복제 규칙 껐다 켜기</button><button type="button" class="do" data-act="batch">Batch Replication 돌리기</button></div>`,
        hint: ["규칙은 켠 뒤의 새 파일만 봐요. 규칙 말고 다른 작업이 필요해요.", "‘Batch Replication 돌리기’를 눌러 보세요."],
        next: "사고 세 건이 들어왔어요"
      },
      {
        id: "cases", nav: "사고 세 건", title: "사고마다 무엇을 써야 할까요?",
        ctx: "이제 도구가 셋이에요",
        text: s => `<p>사고를 고르고, 도구 하나를 <b>두 버킷 위로</b> 끌어다 써 보세요. 같은 도구가 어떤 사고에는 맞고 어떤 사고에는 안 맞아요.</p>` + says("지안", "좌석 담당", CASE[s.at].want + "."),
        init: () => ({ at: "down", did: {}, won: {} }),
        act: { at: (s, k) => { if (s.at === k) return false; s.at = k; }, drop: (s, [w, z]) => { if (!TOOL[w] || z !== "both") return false; s.did[s.at] = w; } },
        goals: s => Object.entries(CASE).map(([k, c]) => [c.name, s.did[k] === c.ok]),
        tell: s => s.did[s.at] ? SAID[s.at][s.did[s.at]] : null,
        board: s => { const x = caseState(s), did = s.did[s.at];
          const app = !did ? "" : `<p class="app ${did === CASE[s.at].ok ? "ok" : "no"}">${did === CASE[s.at].ok ? OK : NO}<b>${s.at === "miss" ? "도쿄의 약관" : "손님 앱의 좌석표"}</b> ${{ down: did === "tokyo" ? "도쿄에서 읽어 왔어요" : "안 열려요", wrong: did === "prev" ? "멀쩡해요" : "여전히 망가졌어요", miss: did === "batch" ? "있어요" : "없어요" }[s.at]}</p>`;
          return `<div class="tabs" role="group" aria-label="사고 고르기">${Object.entries(CASE).map(([k, c]) => `<button type="button" data-act="at" data-arg="${k}" aria-pressed="${s.at === k}">${s.did[k] === c.ok ? OK : ""}${c.name}</button>`).join("")}</div>
            <div class="both" data-drop="both" aria-label="두 버킷에 쓰기">${pair(x, { mid: true, rows: s.at === "miss" ? ["seat", "terms"] : ["seat"] })}${app}</div>
            <div class="tools3">${Object.entries(TOOL).map(([k, [n, d]]) => `<button type="button" class="tool" data-drag="${k}" ${did === k ? 'data-used="1"' : ""}><b>${n}</b><small>${d}</small></button>`).join("")}</div>`; },
        hint: s => [{ down: "서울이 아예 답하지 않아요. 서울 밖에 있는 것은?", wrong: "도쿄의 맨 위도 같이 망가졌어요. 멀쩡한 것은 몇 번째에 있나요?", miss: "복제를 켜기 전에 올린 파일이에요. 조금 전 장면을 떠올려 보세요." }[s.at], { down: "‘도쿄 사본 읽기’를 두 버킷 위로 끄세요.", wrong: "‘이전 버전 되살리기’를 두 버킷 위로 끄세요.", miss: "‘Batch Replication 돌리기’를 두 버킷 위로 끄세요." }[s.at]],
        next: "배운 것을 내 말로 정리하기"
      },
      {
        id: "say", nav: "내 말로", title: "백업은 이제 됐다는 동료에게",
        ctx: "회의에서 나온 말이에요",
        text: says("지안", "좌석 담당", "도쿄로 복제를 켰으니까, 이제 백업은 됐죠?"),
        say: {
          ask: "복제가 막아 주는 사고와 못 막는 사고를 나눠서 답해 보세요.",
          checks: ["잘못 <b>덮어쓴 것도</b> 도쿄로 가요", "복제를 <b>켜기 전</b> 파일은 저절로 가지 않아요", "되돌리는 일은 <b>이전 버전</b>으로 해요"],
          answer: "“서울이 통째로 멈췄을 때는 도움이 돼요. 그런데 잘못 덮어쓰면 그 내용도 도쿄로 가요. 그때는 옆 리전이 아니라, 남아 있는 옛것을 꺼내서 되돌려야 해요. 그리고 복제를 켜기 전에 있던 파일은 따로 보내 줘야 도쿄에도 있어요.”"
        },
        init: () => ({ ...start({ seoul: fresh(["seat", "poster"]), tokyo: {}, link: false }), log: "서울에 파일 두 개가 있어요. 복제는 아직 꺼져 있어요." }),
        act: {
          t, rule: s => { s.link = !s.link; s.log = s.link ? "복제 규칙을 켰어요. 지금부터 올리는 것만 가요." : "복제 규칙을 껐어요."; },
          bad: s => { put(s, "seat", "bad"); s.log = `서울의 좌석표를 잘못 덮어썼어요.${s.link ? " 도쿄로도 가는 중이에요." : ""}`; },
          good: s => { put(s, "seat", "ok"); s.log = `서울에 멀쩡한 좌석표를 올렸어요.${s.link ? " 도쿄로도 가는 중이에요." : ""}`; },
          del: s => { put(s, "seat", "mark"); s.log = "서울의 좌석표를 지웠어요. 삭제 마커는 기본 설정에서 도쿄로 가지 않아요."; },
          bulk: s => { if (!s.link) { s.log = "Batch Replication은 복제 규칙이 있어야 돌릴 수 있어요."; return; } const T = arrived(s); let n = 0; Object.keys(s.seoul).forEach(f => { if (!T[f] && !s.way.some(w => w.f === f) && s.seoul[f][0] !== "mark") { [...s.seoul[f]].reverse().filter(k => k !== "mark").forEach(k => s.way.push({ f, k, at: s.t, id: s.n++ })); n++; } }); s.log = n ? "먼저 있던 파일을 도쿄로 보내는 중이에요." : "새로 보낼 파일이 없어요."; },
          down: s => { s.down = !s.down; s.log = s.down ? "서울 리전이 멈췄어요. 도쿄에 도착한 것만 쓸 수 있어요." : "서울 리전이 돌아왔어요."; }
        },
        board: s => pair(s, { mid: true }) + `<p class="log">${s.log}</p><div class="dock free"><button type="button" class="do" data-act="rule">${s.link ? "복제 끄기" : "복제 켜기"}</button>${[["good", "좌석표 올리기"], ["bad", "잘못 덮어쓰기"], ["del", "지우기"], ["bulk", "Batch Replication"]].map(([a, n]) => `<button type="button" class="do" data-act="${a}" ${s.down ? "disabled" : ""}>${n}</button>`).join("")}<button type="button" class="do" data-act="down">${s.down ? "서울 켜기" : "서울 멈추기"}</button></div>${time(s)}`
      }
    ]
  });
})();
