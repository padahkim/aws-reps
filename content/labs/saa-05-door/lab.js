/* 섹션 5 · 실습 3 — 누구에게, 얼마 동안, 무엇까지 열까.
   열림(opens)은 상태에서만 계산한다: 공개 = 정책이 붙어 있고 차단이 꺼짐. 링크 = 가진 사람, 그 파일, 만료 전.
   근거: S3 사용 설명서 access-control-block-public-access(“The meaning of public” — Principal 이 * 이면 파일 하나만 적어도 공개) · using-presigned-url, CloudFront private-content-restricting-access-to-s3 */
(() => {
  "use strict";
  const { OK, NO, says, word, rule } = Lab;
  const HOURS = [1, 10, 24, 72, 168], HN = { 1: "1시간", 10: "10시간", 24: "하루", 72: "3일", 168: "7일" };
  const PEOPLE = { a: ["A", "고객 A"], b: ["B", "고객 B"], x: ["?", "모르는 사람"] };
  const base = { block: true, pol: false, link: null, has: {}, t: 0, h: 168 };

  const isPublic = s => s.pol && !s.block;
  const alive = s => !!s.link && s.t < s.link;
  const opens = (s, who, file) => isPublic(s) || (file === "a" && !!s.has[who] && alive(s));
  const clock = t => { const h = (14 + t) % 24, d = Math.floor((14 + t) / 24); return `${["오늘", "내일", "모레"][d] || d + "일 뒤"} ${h < 6 ? "새벽" : h < 12 ? "오전" : h < 18 ? "오후" : "밤"} ${h % 12 || 12}시`; };

  /* ── 조작 ── */
  const act = {
    block: s => { s.block = !s.block; s.did = "block"; s.reject = false; },
    unpol: s => { s.pol = false; s.did = "unpol"; },
    drop: (s, [what, where]) => {
      if (what === "pol" && where === "wall") { s.tried = true; if (s.block) { s.reject = true; s.did = "reject"; } else { s.pol = true; s.reject = false; s.opened = true; s.did = "pol"; } return; }
      if (what === "link" && PEOPLE[where]) { if (s.has[where]) return false; s.has[where] = true; s.did = "give"; s.to = where; if (where !== "a") s.stray = where; return; }
      return false;
    },
    h: (s, i) => { if (s.link) return false; s.h = HOURS[i]; },
    make: s => { s.link = s.h; s.has = {}; s.t = 0; s.did = "make"; },
    remake: s => { s.link = null; s.stray = null; s.has = {}; s.t = 0; s.did = "remake"; },
    t: (s, v) => { s.t = v; s.did = "t"; if (v >= 19) s.morning = true; }
  };

  /* ── 그리기 ── */
  const face = (k, [i]) => `<i class="face f-${k}">${i}</i>`;
  const slip = (l, c) => `<svg class="slip" viewBox="0 0 40 46" aria-hidden="true"><path d="M3 1h34v42l-4.3-3-4.2 3-4.3-3-4.2 3-4.3-3-4.2 3-4.3-3L3 43Z" fill="#fff" stroke="${c}" stroke-width="2"/><path d="M10 11h20M10 18h20M10 25h12" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/><text x="29" y="33" font-size="12" font-weight="800" text-anchor="middle" fill="${c}">${l}</text></svg>`;
  const cell = (ok, why) => ok === null ? '<span class="cell wait">?</span>' : `<span class="cell ${ok ? "open" : "shut"}">${ok ? OK : NO}<b>${ok ? "열림" : "막힘"}</b>${why ? `<small>${why}</small>` : ""}</span>`;
  const ticket = h => `<button type="button" class="ticket" data-k="tk" data-drag="link"><b>A 영수증 링크</b><small>${HN[h]} 뒤 만료</small></button>`;
  function people(s, o = {}) {
    const who = o.who || PEOPLE;
    return `<div class="people"><div class="pr head"><span></span><span>${slip("A", "#2d49b8")}A의 영수증</span><span>${slip("B", "#8a5a12")}B의 영수증</span></div>${Object.entries(who).map(([k, p]) => {
      const seen = !o.peek || s.peek[k], stale = s.has[k] && !alive(s) && !isPublic(s);
      const name = `${face(k, p)}<span><b>${p[1]}</b>${s.has[k] ? '<small class="holds">링크 가짐</small>' : o.peek && !seen ? "<small>눌러서 열어 보기</small>" : ""}</span>`;
      return `<div class="pr ${s.has[k] ? "has" : ""}" ${o.give ? `data-drop="${k}" aria-label="${p[1]}에게 주기"` : ""} data-k="p${k}">${o.peek ? `<button type="button" class="who" data-act="peek" data-arg="${k}">${name}</button>` : `<div class="who">${name}</div>`}${cell(seen ? opens(s, k, "a") : null, seen ? (stale ? "만료됨" : "") : "")}${cell(seen ? opens(s, k, "b") : null)}</div>`; }).join("")}</div>`;
  }
  const ONE = "정책에 <b>A의 파일 하나만</b> 적으면 될까요? 그래도 ‘누가’ 자리가 *(누구나)라서, 그 영수증이 모두에게 계속 열려요. 차단도 그런 정책은 거부해요. 다른 방법이 필요해요.";
  const PAPER = `<b>누구나 읽기</b><code>Effect: Allow<br>Principal: *<br>Action: s3:GetObject<br>Resource: 버킷/*</code>`;
  /** lock: 정책을 한 번 붙여 보기 전에는 차단 스위치를 잠근다 — 예상한 일을 먼저 보게 */
  function doors(s, live, lock) {
    return `<div class="doors"><div class="door ${s.block ? "down" : "up"}"><div class="art"><i class="slat"></i><span>${s.block ? "공개 금지" : "차단 꺼짐"}</span></div><button type="button" class="sw" role="switch" aria-checked="${s.block}" data-act="block" ${live && !lock ? "" : "disabled"}><i></i>퍼블릭 액세스 차단</button></div>
      <div class="door wall ${s.pol ? "posted" : ""}"><div class="art" ${live && !s.pol ? 'data-drop="wall" aria-label="버킷 문에 정책 붙이기"' : ""}>${s.pol ? `<div class="paper">${PAPER}</div>` : s.reject ? '<span class="bad">저장이 거부됐어요<small>AccessDenied</small></span>' : "<span>붙은 정책이 없어요</span>"}</div><div class="cap"><b>버킷 정책</b>${s.pol && live ? '<button type="button" class="do small" data-act="unpol">떼어 내기</button>' : ""}</div></div>
      ${live && !s.pol ? `<div class="loose"><button type="button" class="paper" data-drag="pol">${PAPER}</button><small>문으로 끌어 붙이기</small></div>` : live ? '<div class="loose none"><span>종이를 문에 붙였어요</span></div>' : ""}</div>`;
  }
  const maker = s => s.link ? `<div class="maker made">${ticket(s.link)}<p>사람에게 끌어다 주세요.</p><button type="button" class="do small" data-act="remake">처음으로 돌아가 다시 만들기</button></div>`
    : `<div class="maker"><label><span>A의 영수증을 여는 링크, 지금부터 <b>${HN[s.h]}</b> 동안</span><input type="range" min="0" max="4" step="1" value="${HOURS.indexOf(s.h)}" data-act="h" aria-label="링크의 유효 시간" aria-valuetext="${HN[s.h]}"></label><div class="stops">${HOURS.map(h => `<span>${HN[h]}</span>`).join("")}</div><button type="button" class="do main" data-act="make">서명된 링크 만들기</button></div>`;
  const day = s => `<div class="clock"><p><b>${clock(s.t)}</b> ${s.link ? alive(s) ? "링크가 살아 있어요" : "링크가 만료됐어요" : ""}</p><div class="line"><i style="width:${Math.min(s.link || 0, 48) / 48 * 100}%"></i><u style="left:${7 / 48 * 100}%"></u><u style="left:${19 / 48 * 100}%"></u></div><input type="range" min="0" max="48" value="${s.t}" data-act="t" aria-label="시계 돌리기" aria-valuetext="${clock(s.t)}"><div class="marks2"><span>지금</span><span style="left:${7 / 48 * 100}%">밤 9시</span><span style="left:${19 / 48 * 100}%">내일 오전 9시</span><span>모레</span></div></div>`;

  /* ── 모두에게 계속(world) ──
     path: 사이트가 포스터를 받는 길(null 버킷 주소 · sign 서명된 링크 · cf CloudFront), pol: 버킷에 붙인 허락(null · all 누구나 · oac 그 창구만) */
  const PART = {
    sign: ["서명된 링크", "길어야 7일짜리 주소", "path"],
    cf: ["CloudFront 창구", "세계 곳곳에서 파일을 대신 보여 준다", "path"],
    all: ["‘누구나 읽기’ 정책", "모두가 버킷을 읽는다", "rule"],
    oac: ["‘이 창구만’ 정책 + OAC", "내 CloudFront만 버킷을 읽는다", "rule"]
  };
  const ZONE = { path: "사이트가 포스터를 받는 길", rule: "버킷에 붙인 허락" };
  const direct = s => s.rule === "all" && !s.block;
  const shows = (s, d) => s.path === "cf" ? s.rule === "oac" || direct(s) : s.path === "sign" ? d < 7 : direct(s);

  Lab.start({
    key: "saa-05-door.v1",
    title: "영수증 한 장만 보여 주기",
    label: "영수증이 든 버킷의 앞문",
    bye: "<b>여기까지 했어요.</b> 그런데 이 파일들이 모두 서울 리전에만 있어요. 서울에 일이 생기면 어떻게 될까요?",
    after: [["saa-05-copy", "다음 실습: 옆 리전에도 망가진 파일이 있다", "big"], ["saa-05-cards", "다음: S3 카드", "small"]],
    notes: [
      { on: "shut", t: "기본은 비공개", b: "새 버킷은 아무에게나 열리지 않아요. 계정이 허락하지 않은 사람이 열면 403(권한 없음)이 나와요." },
      { on: "open", t: "버킷 정책", b: "버킷에 붙이는 허락 문서예요. 누가(Principal), 무엇을(Action), 어느 파일에(Resource) 할 수 있는지 적어요. Principal이 *이면 누구나예요." },
      { on: "open", t: "퍼블릭 액세스 차단", b: "실수로 모두에게 여는 것을 막는 안전장치예요. 새 버킷에는 켜져 있어요. 켜져 있으면 모두에게 여는 정책은 저장부터 거부돼요." },
      { on: "sign", t: "미리 서명된 URL", b: "만든 쪽의 권한을 빌려 파일 하나를 정한 시간 동안만 여는 주소예요. 받은 사람에게 AWS 계정이 없어도 돼요. 올리기용으로도 만들 수 있어요." },
      { on: "sign", t: "7일이 끝", b: "유효 시간은 길어야 7일이에요. 잠깐 쓰는 임시 자격 증명으로 만들었다면 그 자격 증명이 끝날 때 링크도 먼저 끝나요. 10시간짜리 링크라면 그보다 오래가는 자격 증명으로 만들어야 해요." },
      { on: "world", t: "CloudFront와 OAC", b: "CloudFront는 세계 곳곳에서 파일을 대신 보여 주는 창구예요. OAC(Origin Access Control)는 내 CloudFront만 버킷을 읽게 하는 설정이에요. 자세한 것은 섹션 7에서 배워요." },
      { on: "shut", t: "이 모형의 단순화", b: "사람 셋은 AWS 계정이 없는 손님이에요. 모형에서는 링크를 새로 만들면 옛 링크가 사라지지만, 실제로는 먼저 보낸 링크도 만료될 때까지 살아 있어요." }
    ],
    scenes: [
      {
        id: "shut", nav: "닫힌 문", title: "고객에게 영수증이 안 열린대요",
        ctx: "공연 예매 회사의 고객 응대팀이 찾아왔어요. 회사는 예매 영수증을 S3 버킷에 모아 둬요",
        text: says("수아", "고객 응대팀", "오늘부터 예매한 분께 영수증 주소를 문자로 보내요. 회원이 아닌 분도 많아서 로그인 화면 없이 파일 주소를 바로 넣었는데, 누르면 ‘권한이 없다’고 나온대요. 벌써 삼천 명이 받았어요. 급한데, 그냥 버킷을 전부 공개하면 안 될까요?") +
          "<p>먼저 지금 누구에게 무엇이 열리는지 볼게요. <b>사람을 눌러</b> 영수증 두 장을 열어 보세요.</p>" + word("버킷", "S3에서 파일을 담는 통이에요. S3는 AWS의 파일 보관 서비스예요."),
        init: () => ({ ...base, has: {}, peek: {} }),
        act: { peek: (s, k) => { if (s.peek[k]) return false; s.peek[k] = true; } },
        goals: s => [["세 사람으로 모두 열어 본다", ["a", "b", "x"].every(k => s.peek[k])]],
        tell: s => { const n = Object.keys(s.peek).length; return n === 3 ? ["ok", "주인인 고객 A에게도 안 열려요", "고장이 아니에요. 새 버킷은 <b>원래 아무에게도</b> 열리지 않아요. S3는 주소를 누른 사람이 누구인지 몰라서, 영수증 주인도 구별하지 못해요."] : n ? ["", "403, 권한이 없대요", "나머지 사람도 눌러 보세요."] : null; },
        board: s => people(s, { peek: true }),
        hint: ["표의 왼쪽에 있는 사람을 누르세요.", "고객 A, 고객 B, 모르는 사람을 한 번씩 누르면 돼요."],
        next: "그럼 공개하면 될까?"
      },
      {
        id: "open", nav: "전부 공개", title: "급하니까 전부 공개해 볼까요?",
        ctx: "진짜 영수증으로 해 볼 수는 없으니, 가짜 영수증을 넣은 연습용 버킷에서 먼저 공개해 봐요",
        text: s => s.g ? s.opened ? "<p>표를 보세요. 열려야 할 칸만 열렸나요? 아니라면 <b>다시 닫아</b> 주세요.</p>" : "<p>이제 ‘누구나 읽기’ 종이를 버킷 문에 붙여 보세요. " + (s.tried ? "무엇이 막고 있나요?" : "예상대로 되나요?") + "</p><p class=\"how\">끌어서 옮겨요. 한 번 눌러 집고, 놓을 곳을 눌러도 돼요.</p>"
          : `<p>버킷을 열려면 ‘누구나 읽기’라고 적은 <b>버킷 정책</b>을 붙여요. 지금은 <b>퍼블릭 액세스 차단</b>이 켜져 있어요.</p><p>이대로 정책을 저장하면 어떻게 될까요?</p><div class="opts"><button type="button" data-act="g" data-arg="1">저장되고, 모두에게 열린다</button><button type="button" data-act="g" data-arg="2">저장은 되지만 안 열린다</button><button type="button" data-act="g" data-arg="3">저장부터 안 된다</button></div>` +
            word("버킷 정책", "누가(Principal) 무엇을(Action) 어느 파일에(Resource) 할 수 있는지 적어 버킷에 붙이는 문서예요.") + word("퍼블릭 액세스 차단", "실수로 모두에게 여는 것을 막는 스위치예요."),
        init: () => ({ ...base, has: {}, g: null }),
        act: { ...act, g: (s, v) => { s.g = v; } },
        goals: s => [["예상하고 정책을 붙여 본다", !!s.tried], ["차단을 끄고 다시 붙여 본다", !!s.opened], ["남의 영수증이 안 열리게 되돌린다", !!s.opened && !isPublic(s)]],
        tell: s => {
          if (isPublic(s)) return ["no", "모르는 사람에게 B의 영수증까지 열렸어요", "고객 A는 열렸어요. 그런데 ‘누구나, 버킷의 모든 파일’이라고 적었으니 <b>모두에게 전부</b> 열려요. 한 장만 보여 주려던 거였죠."];
          if (s.opened && s.did === "reject") return ["ok", "차단이 켜져 있어서 저장이 거부됐어요", "그래서 버킷은 닫힌 그대로예요. 정책에 <b>A의 파일 하나만</b> 적으면 될까요? 그래도 ‘누가’ 자리가 *(누구나)라서, 그 영수증이 모두에게 계속 열려요. 차단도 그런 정책은 거부해요. 다른 방법이 필요해요."];
          if (s.opened) return ["ok", s.did === "unpol" ? "정책을 떼니 다시 닫혔어요" : s.block ? "차단을 켜니 다시 닫혔어요" : "차단을 꺼도 닫혀 있어요", s.pol ? "정책이 붙어 있어도 차단이 켜져 있으면 모두에게는 안 열려요. " + ONE : "붙은 정책이 없으니 아무에게도 안 열려요. 남의 영수증은 지켰지만 고객 A도 막혔어요. " + ONE];
          if (s.did === "reject") return [s.g === "3" ? "ok" : "", s.g === "3" ? "예상대로 저장부터 안 돼요" : "예상과 달랐어요 — 저장부터 안 돼요", "차단이 켜져 있으면 모두에게 여는 정책은 <b>저장이 거부</b>돼요. 차단을 끄고 다시 붙이면 어떻게 되는지도 보세요."];
          if (s.did === "block" && !s.block) return ["", "차단을 껐는데도 아직 안 열려요", "차단은 막는 장치일 뿐이에요. 여는 것은 정책이 해요."];
          return null;
        },
        board: s => doors(s, !!s.g, !s.tried) + people(s),
        hint: s => !s.g ? ["맞히지 않아도 괜찮아요. 하나를 고르세요.", "세 문장 가운데 하나를 누르면 종이와 스위치를 만질 수 있어요."] : s.opened ? ["모두에게 열린 까닭은 둘이에요. 차단이 꺼졌고, 정책이 붙었어요.", "‘떼어 내기’를 누르거나 차단을 다시 켜세요."] : !s.tried ? ["차단이 켜진 채로 먼저 붙여 보세요.", "종이를 한 번 누르고, 가운데 문을 누르세요."] : ["왼쪽 스위치를 보세요.", "‘퍼블릭 액세스 차단’을 끄고 종이를 다시 붙이세요."],
        next: "한 장만 여는 방법"
      },
      {
        id: "sign", drag: true, nav: "한 장짜리 링크", title: "고객 A에게 한 장만, 오늘만 보여 주세요",
        ctx: "공개는 안 되겠어요. 진짜 영수증 버킷은 닫아 둔 채로, 문자에 넣을 주소를 바꿔 봐요",
        text: s => says("수아", "고객 응대팀", "퇴근하고 밤 9시쯤 문자를 여는 분이 많아요. 그런데 영수증에 이름과 전화번호가 있고 문자는 휴대폰에 계속 남으니, 내일 아침에는 안 열렸으면 해요. 더 필요한 분께는 새로 보내면 돼요.") +
          (s.link && s.has.a && !s.pass && !s.stray ? `<p>그런데 고객 A가 이 문자를 친구에게 그대로 보냈대요. <b>친구도 열 수 있을까요?</b></p><div class="opts"><button type="button" data-act="pass" data-arg="yes">친구도 열린다</button><button type="button" data-act="pass" data-arg="no">고객 A가 아니라서 막힌다</button></div>`
            : s.stray ? "<p>잘못 보낸 링크가 아직 살아 있어요. 되돌리거나, 처음부터 다시 만들어 <b>고객 A에게만</b> 주세요.</p>"
            : s.link && s.has.a ? "<p>이제 시계를 <b>밤 9시</b>, <b>내일 오전 9시</b>로 돌려 보세요. 링크가 맞게 열리고 닫히나요?</p>"
            : "<p>먼저 고객 A 한 분으로 맞는 시간을 찾아요. 시간을 정해 링크를 만들고, 고객 A에게 주세요. 그다음 시계를 돌려 봐요.</p>") + word("미리 서명된 URL", "파일 하나를 정한 시간 동안만 여는 주소예요. 버킷을 읽을 권한이 있는 프로그램이 ‘이 파일을 이때까지 열어도 된다’고 자기 자격 증명(AWS에 누구인지 알리는 열쇠)으로 서명해서 만들어요. 받는 사람은 AWS 계정이 없어도 돼요."),
        init: () => ({ ...base, has: {}, pass: null }),
        act: { ...act, pass: (s, v) => { s.pass = v; s.has.x = true; s.did = "pass"; s.t = 0; } },
        goals: s => [["고객 A가 밤 9시에 영수증을 연다", !!s.has.a && !s.stray && s.link > 7 && s.t >= 7], ["고객 A에게만 준 링크가 내일 오전 9시에는 닫힌다", !!s.has.a && !s.stray && s.link > 7 && s.link <= 19 && s.t >= 19], ["친구에게 넘어가면 어떻게 될지 예상해 본다", !!s.pass]],
        tell: s => {
          if (!s.link) return s.did === "remake" ? ["", "시계를 오후 2시로 되돌렸어요", "연습이라서 먼저 준 링크는 없던 일로 했어요. 실제로는 새로 만들어도 <b>먼저 준 링크는 만료될 때까지 열려요</b>."] : null;
          if (s.stray) return ["no", `${s.stray === "b" ? "고객 B" : "다른 사람"}에게 A의 영수증이 ${alive(s) ? "열려요" : "열렸었어요"}`, `링크를 <b>가진 사람</b>이면 열려요. ${s.has.a ? "고객 A에게 줘도 잘못 보낸 링크는 그대로 남아요. " : ""}실제로는 만료될 때까지 거두기 어려워요. 여기서는 ‘한 번 전으로’를 누르거나, ‘처음으로 돌아가 다시 만들기’로 다시 시작하세요.`];
          if (!s.has.a) return ["", "링크를 만들었어요", "아직 아무도 안 가졌어요. 고객 A에게 끌어다 주세요."];
          if (s.did === "pass") return [s.pass === "yes" ? "ok" : "", s.pass === "yes" ? "예상대로 친구에게도 열려요" : "예상과 달랐어요 — 친구에게도 열려요", "S3는 누가 눌렀는지 보지 않아요. 링크를 가졌고 만료 전이면 열어요. 그래서 <b>짧게</b> 만드는 것이 중요해요. 그래도 B의 영수증은 안 열려요. 본인인지도 확인해야 한다면, 프로그램이 예매 번호를 먼저 묻고 맞을 때만 링크를 만들어 주면 돼요."];
          if (s.t >= 19) return s.link > 19 ? ["no", "내일 아침인데 아직 열려요", `${HN[s.link]}짜리 링크라서 그때까지 살아 있어요. 오늘만 열려야 했죠. 처음으로 돌아가 더 짧게 만들어 보세요.`] : s.link < 7 ? ["no", "고객 A가 밤 9시에 못 열었어요", "한 시간 만에 끝난 링크예요. 너무 짧아도 안 돼요."] : ["ok", "밤 9시에는 열렸고, 아침에는 닫혔어요", "따로 거두지 않아도 시간이 되면 닫혀요. 버킷도 내내 비공개였어요. 이제 문자를 보내는 프로그램이 고객마다 링크를 따로 만들고, 먼저 받은 삼천 명에게도 다시 보내요. 유효 시간은 보내는 때에 맞춰 ‘오늘 밤까지’로 잡고요."];
          if (s.t >= 7) return alive(s) ? ["", `${clock(s.t)}, 고객 A가 영수증을 열었어요`, "내일 오전 9시까지 더 돌려 보세요."] : ["no", s.link < 7 ? "고객 A가 밤 9시에 못 열었어요" : "링크가 만료됐어요", s.link < 7 ? "한 시간 만에 끝난 링크예요. 더 길게 만들어야 해요." : "이제 누가 눌러도 안 열려요. 내일 오전 9시까지 더 돌려 보세요."];
          return ["", "고객 A에게 A의 영수증만 열렸어요", "버킷은 비공개 그대로예요. 링크는 <b>만든 쪽의 권한</b>을 빌려 그 파일 하나만 열어요."];
        },
        board: s => maker(s) + people(s, { give: !!s.link, who: { a: PEOPLE.a, b: PEOPLE.b, x: ["친", "A의 친구"] } }) + day(s),
        hint: s => !s.link ? ["지금은 오후 2시예요. 밤 9시까지 몇 시간, 내일 오전 9시까지 몇 시간인가요?", "7시간보다 길고 19시간보다 짧은 ‘10시간’에 맞추고 만드세요."] : s.stray ? ["잘못 보낸 링크가 남아 있으면 통과할 수 없어요.", "‘처음으로 돌아가 다시 만들기’를 누르고, 10시간짜리를 고객 A에게만 주세요."] : !s.has.a ? ["파란 링크 표를 고객 A 줄로 가져가세요.", "링크 표를 누르고, 고객 A 줄을 누르세요."] : !s.pass ? ["친구에 대한 물음에 먼저 답해 보세요.", "왼쪽(휴대폰은 위쪽)의 두 문장 가운데 하나를 누르세요."] : ["시계를 내일 오전 9시까지 돌려 보세요. 아직 열린다면 링크가 너무 길어요.", "‘처음으로 돌아가 다시 만들기’를 누르고 10시간으로 만들어 고객 A에게 주세요. 그다음 시계를 끝까지 끄세요."],
        next: "이번에는 모두에게 보여 줄 포스터"
      },
      {
        id: "world", drag: true, nav: "모두에게, 계속", title: "포스터는 모두에게 계속 보여 주세요",
        ctx: "한 사람에게 잠깐 보여 주는 일은 끝났어요. 이번에는 공연 기획팀이에요",
        text: says("민서", "공연 기획팀", "봄밤 콘서트 포스터를 세계 어디서나 계속 볼 수 있게 해 주세요. 다른 예매 사이트와 기사에도 주소를 거니까 주소가 바뀌면 안 돼요.") + "<p>누구나 봐도 되는 포스터예요. 그래도 영수증 일을 겪고 나서, 실수로 여는 일이 없게 <b>모든 버킷을 비공개로</b> 두는 것을 회사 규칙으로 정했어요.</p><p>네 조각을 <b>두 칸</b>에 마음대로 놓고, 스위치와 날짜도 바꿔 보세요. 한 조각으로 안 되면 둘을 짝지어 보세요.</p>" + word("CloudFront", "세계 곳곳에서 파일을 대신 보여 주는 AWS 서비스예요.") + word("OAC", "Origin Access Control. 내 CloudFront만 버킷을 읽게 하는 설정이에요. 여기서 Origin은 파일의 원본이 있는 곳, 곧 버킷이에요."),
        init: () => ({ path: null, rule: null, block: true, d: 0 }),
        act: {
          drop: (s, [w, z]) => { const p = PART[w]; if (!p || p[2] !== z || s[z] === w) return false; s.reject = w === "all" && s.block; if (!s.reject) s[z] = w; if (z === "path") s.d = 0; s.did = w; },
          off: (s, z) => { s[z] = null; s.reject = false; s.did = "off"; },
          block: s => { s.block = !s.block; s.reject = false; s.did = "block"; },
          d: (s, v) => { s.d = v; }
        },
        goals: s => [["서울에서도 상파울루에서도 보인다", shows(s, s.d)], ["열흘 뒤에도 보인다", s.d >= 10 && shows(s, s.d)], ["버킷 주소로 바로는 못 연다", shows(s, s.d) && !direct(s)]],
        tell: s => {
          if (s.reject) return ["no", "정책 저장이 거부됐어요", "퍼블릭 액세스 차단이 켜져 있어서 모두에게 여는 정책은 못 붙여요."];
          if (direct(s)) return ["no", s.path === "sign" && s.d >= 7 ? "링크는 만료됐고, 버킷은 열렸어요" : "포스터는 보이지만 버킷도 열렸어요", "누구나 버킷 주소로 바로 파일을 열 수 있어요. 버킷은 <b>비공개로 둔다</b>는 규칙을 어겼어요."];
          if (s.path === "sign") return s.d >= 7 ? ["no", `${s.d}일 뒤, 세계 곳곳에서 포스터가 안 보여요`, "조금 전에는 시간이 지나면 닫히는 것이 좋았죠. 이번에는 같은 주소로 <b>계속</b> 보여야 하는데, 링크는 길어야 7일이에요."] : ["", "지금은 모두에게 보여요", "열흘 뒤에도 보일까요? 아래 날짜 막대를 끌어 보세요."];
          if (s.path === "cf") return s.rule !== "oac" ? ["no", "창구도 버킷을 못 읽어요", "CloudFront를 세웠지만 버킷은 아직 아무에게도 안 열려요. 창구도 403을 받아요. 버킷이 <b>이 창구를 허락</b>해야 해요."]
            : s.d < 10 ? ["", "버킷은 닫혀 있는데 두 곳에서 다 보여요", "열흘 뒤에도 그대로일까요? 아래 날짜 막대를 끌어 보세요."]
            : ["ok", "버킷은 닫힌 채로 모두가 보고 있어요", "손님은 CloudFront라는 창구에서 포스터를 받아요. 버킷은 OAC로 허락한 <b>그 창구에만</b> 열려 있어요. 모두에게 여는 정책이 아니라서 차단이 켜져 있어도 저장돼요. 자세한 것은 섹션 7에서 배워요."];
          if (s.rule === "oac") return ["", "허락은 적었는데 창구가 없어요", "이 정책은 CloudFront만 들여보내요. 손님이 버킷 주소로 바로 오면 그대로 막혀요."];
          return s.did === "block" && !s.block ? ["", "차단을 꺼도 아직 아무에게도 안 보여요", "차단은 막는 장치예요. 여는 것은 버킷에 붙인 허락이 해요."] : s.did ? ["", "아직 아무에게도 안 보여요", "사이트가 버킷 주소로 바로 가는데, 버킷은 비공개예요."] : null;
        },
        board: s => {
          const zone = z => `<div class="front ${s[z] ? "set" : ""} ${z === "rule" && s.reject ? "bad" : ""}" data-drop="${z}" aria-label="${ZONE[z]}"><small>${ZONE[z]}</small>${s[z] ? `<b>${PART[s[z]][0]}</b><button type="button" class="off" data-act="off" data-arg="${z}">빼기</button>` : `<span>${z === "path" ? "버킷 주소 그대로" : s.reject ? "저장이 거부됐어요" : "없음"}</span>`}</div>`;
          return `<div class="ways">${Object.entries(PART).map(([k, [t, b, z]]) => `<button type="button" class="way" data-drag="${k}" ${s[z] === k ? 'data-used="1"' : ""}><b>${t}</b><small>${b}</small></button>`).join("")}</div>
          <div class="street">${zone("path")}<i class="arrow ${shows(s, s.d) ? "go" : ""}" aria-hidden="true"></i><div class="vault ${direct(s) ? "ajar" : ""}"><b>포스터 버킷 · ${direct(s) ? "모두에게 공개" : "비공개"}</b><button type="button" class="sw" role="switch" aria-checked="${s.block}" data-act="block"><i></i>퍼블릭 액세스 차단</button></div>${zone("rule")}</div>
          <label class="when"><b>${s.d ? `${s.d}일 뒤` : "오늘"}</b><input type="range" min="0" max="10" value="${s.d}" data-act="d" aria-label="날짜 보내기" aria-valuetext="${s.d}일 뒤"><span>열흘 뒤</span></label>
          <div class="people"><div class="pr head"><span></span><span>사이트에서 포스터 보기</span><span>버킷 주소로 바로 열기</span></div>${[["a", "서", "서울 손님"], ["b", "상", "상파울루 손님"]].map(([k, i, n]) => `<div class="pr" data-k="w${k}"><div class="who">${face(k, [i])}<span><b>${n}</b></span></div>${cell(shows(s, s.d), s.path === "sign" && s.d >= 7 ? "만료됨" : "")}${cell(direct(s))}</div>`).join("")}</div>`;
        },
        hint: ["‘계속’과 ‘버킷은 비공개’, 두 조건을 함께 보세요. 시간이 지나면 닫히는 것과 모두에게 여는 것은 빼요.", "왼쪽 칸에는 ‘CloudFront 창구’, 오른쪽 칸에는 ‘이 창구만’ 정책을 놓고, 날짜를 열흘 뒤로 끄세요."],
        next: "배운 것을 내 말로 정리하기"
      },
      {
        id: "say", nav: "내 말로", title: "동료가 마음을 놓고 있어요",
        ctx: "이제 고객마다 따로 만든 서명된 링크(미리 서명된 URL)가 문자로 나가요",
        text: says("수아", "고객 응대팀", "서명된 링크로 보냈으니까, 이 영수증은 그 고객님만 열 수 있는 거죠?"),
        say: {
          ask: "맞는지, 아니라면 어디까지 안전한지 답해 보세요.",
          checks: ["링크를 <b>받은 사람이면 누구나</b> 열 수 있어요", "<b>만든 쪽의 권한</b>으로 그 파일만 열려요", "<b>만료될 때까지</b>만 열려요"],
          answer: "“아니에요. 주소를 가진 사람이면 누구나 열려요. 고객님이 다른 사람에게 보내면 그 사람도 볼 수 있어요. 대신 링크를 만든 쪽이 읽을 수 있는 그 파일 하나만, 정한 시간까지만 열려요. 그래서 꼭 필요한 만큼만 짧게 만들어야 해요.”"
        },
        init: () => ({ ...base, h: 1, has: {} }), act,
        board: s => '<p class="free">마음대로 공개하고, 막고, 링크를 만들어 보세요.</p><div class="play"><div>' + doors(s, true) + maker(s) + "</div><div>" + people(s, { give: !!s.link }) + day(s) + "</div></div>"
      }
    ]
  });
})();
