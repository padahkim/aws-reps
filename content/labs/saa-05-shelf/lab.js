/* 섹션 5 · 실습 2 — 보관 등급(스토리지 클래스) 고르기.
   값은 가상이다: 서울 리전 공개 요금(USD, 1 TB)에 1,000을 곱해 '원'으로 불렀다. 그래서 크고 작은 순서와 비율이 실제와 같다.
   근거: https://aws.amazon.com/s3/pricing/ · S3 사용 설명서 storage-class-intro · restoring-objects-retrieval-options · intelligent-tiering-overview */
(() => {
  "use strict";
  const { OK, NO, says, word } = Lab;
  const won = n => Math.round(n).toLocaleString() + "원";

  /* wait: 가장 늦게 열릴 때까지 걸리는 시간 */
  const SHELF = {
    std: { name: "Standard", keep: 25000, get: 0, min: 0, wait: 0, open: "바로", use: "자주 읽는 것" },
    sia: { name: "Standard-IA", keep: 13800, get: 10000, min: 30, wait: 0, open: "바로", use: "한 달에 한 번쯤, 하나뿐인 원본" },
    zia: { name: "One Zone-IA", keep: 11000, get: 10000, min: 30, wait: 0, open: "바로", one: true, use: "한 달에 한 번쯤, 다시 만들 수 있는 것" },
    gir: { name: "Glacier Instant Retrieval", keep: 5000, get: 30000, min: 90, wait: 0, open: "바로", use: "석 달에 한 번쯤, 바로 봐야 하는 것" },
    gfr: { name: "Glacier Flexible Retrieval", keep: 4500, get: 11000, min: 90, wait: 5, open: "3~5시간", use: "한 해에 한 번쯤, 몇 시간 기다려도 되는 것" },
    gda: { name: "Glacier Deep Archive", keep: 2000, get: 22000, min: 180, wait: 12, open: "12시간 안", use: "한 해에 한 번도 안 읽을 것" }
  };
  const KEYS = Object.keys(SHELF);
  const monthly = (k, reads) => SHELF[k].keep + SHELF[k].get * reads;
  const fits = (k, f) => SHELF[k].wait <= f.wait && !(f.only && SHELF[k].one);
  const cheapest = f => KEYS.filter(k => fits(k, f)).sort((a, b) => monthly(a, f.reads) - monthly(b, f.reads))[0];

  const FILES = {
    poster: { name: "이번 주 포스터", ico: "포", reads: 30, often: "날마다 읽어요", wait: 0, open: "바로 열려야 해요", only: false, safe: "원본이 따로 있어요" },
    photo: { name: "공연 원본 사진", ico: "사", reads: 1, often: "한 달에 한 번 읽어요", wait: 0, open: "바로 열려야 해요", only: true, safe: "하나뿐인 원본이에요" },
    sheet: { name: "지난 분기 정산표", ico: "정", reads: 1 / 3, often: "석 달에 한 번 읽어요", wait: 0, open: "회의 중에 바로 열어요", only: true, safe: "하나뿐인 원본이에요" },
    deal: { name: "10년 보관할 계약서", ico: "계", reads: 1 / 12, often: "한 해에 한 번도 잘 안 읽어요", wait: 12, open: "12시간 기다려도 돼요", only: true, safe: "하나뿐인 원본이에요" }
  };
  const FLIPPED = {
    photo: { ...FILES.photo, name: "공연 사진 축소판", ico: "축", only: false, safe: "잃어도 다시 만들 수 있어요", turned: "safe" },
    deal: { ...FILES.deal, wait: 6, open: "6시간 안에는 열려야 해요", turned: "open" }
  };
  /** 한 달에 한 번도 안 읽는 파일은 한 번 꺼내는 값을 달수로 나눠 적는다 — 표의 값과 다른 까닭이 보이게 */
  const pull = (f, c) => f.reads < 1 ? `꺼내는 값의 한 달 몫 ${won(c.get * f.reads)}(한 번에 ${won(c.get)}을 ${Math.round(1 / f.reads)}달로 나눔)` : `꺼내는 값 ${won(c.get * f.reads)}`;
  const good = (f, k) => !!k && fits(k, f) && cheapest(f) === k;

  /** 보관료가 비싼 칸에 뒀을 때의 말. 정답 칸이 무엇을 내주고 싸졌는지 말한다. */
  const better = (f, c, b) => b.wait > c.wait && b.get <= c.get ? "보관료도 꺼내는 값도 더 싼 칸이 있어요. 여는 데 더 걸리지만, 이 파일은 그만큼 <b>기다릴 수 있어요</b>."
    : b.one && !c.one ? "보관료가 더 싼 칸이 있어요. 가용 영역 한 곳에만 두지만, 이 파일은 <b>다시 만들 수 있어요</b>."
    : "<b>보관료</b>가 큰 몫이에요. 이만큼만 읽는다면, 꺼내는 값을 더 내더라도 보관료가 싼 칸이 합계는 적어요.";
  function verdict(f, k) {
    const c = SHELF[k], cost = monthly(k, f.reads), best = cheapest(f);
    if (c.wait > f.wait) return ["no", `${f.name}: 아직 복원 중이에요`, `${c.name}에 둔 파일은 꺼내 달라고 한 뒤 <b>${k === "gda" ? "길게는 12시간까지" : c.open}</b> 기다려야 해요. 그래서 필요한 때에 못 열었어요.`];
    if (f.only && c.one) return ["no", `${f.name}: 가용 영역이 무너진 날 잃었어요`, "이 칸은 <b>가용 영역 한 곳</b>에만 둬요. 그곳이 무너지면 잃을 수 있어요. 하나뿐인 원본은 다시 만들 수 없어요."];
    if (k !== best) return ["no", `${f.name}: 한 달 ${won(cost)}, 더 싼 칸이 있어요`, c.get * f.reads > c.keep ? `보관료 ${won(c.keep)}에 ${pull(f, c)}이 붙어요. 읽는 횟수에 비해 꺼내는 값이 비싼 칸이에요.` : better(f, c, SHELF[best])];
    return ["ok", `${f.name}: 한 달 ${won(cost)}, 조건을 지키는 칸 가운데 가장 싸요`, c.get ? `보관료 ${won(c.keep)}에 ${pull(f, c)}을 더했어요.` : "꺼내는 값이 없어서 날마다 읽어도 보관료만 내요."];
  }

  /* ── 그리기 ── */
  const token = (id, f, k) => `<button type="button" class="box ${k ? good(f, k) ? "yes" : "nope" : ""}" data-k="b${id}" data-drag="${id}"><i>${f.ico}</i>${f.name}</button>`;
  function shelves(files, at, o = {}) {
    return `<div class="shelves ${o.cls || ""}"><div class="row head"><span>보관 등급</span><span></span><span>보관료<small>1 TB, 한 달</small></span><span>꺼내는 값<small>1 TB, 한 번</small></span><span>여는 데</span><span>두는 곳</span></div>` +
      KEYS.map(k => { const c = SHELF[k]; return `<div class="row s-${k} ${o.mark === k ? "best" : ""}" data-k="${k}" ${o.drop ? `data-drop="${k}" aria-label="${c.name} 칸"` : ""}><b>${o.name ? o.name(k) : c.name}</b><div class="on">${o.mid ? o.mid(k) : Object.keys(files).filter(f => at[f] === k).map(f => token(f, files[f], k)).join("")}</div><span>${won(c.keep)}</span><span>${c.get ? won(c.get) : "없음"}</span><span>${o.open ? o.open(k) : c.open}</span><span class="${c.one ? "one" : ""}">${c.one ? "가용 영역 1곳" : "3곳 이상"}</span></div>`; }).join("") + "</div>";
  }
  function cards(files, at, fixed = []) {
    const line = (t, ok, turned) => `<li class="${ok === null ? "" : ok ? "ok" : "no"} ${turned ? "turned" : ""}">${ok === null ? "<i></i>" : ok ? OK : NO}<span>${t}</span></li>`;
    return `<div class="cards">${Object.entries(files).map(([id, f]) => { const k = at[id], lag = k && SHELF[k].wait > f.wait, lost = k && f.only && SHELF[k].one;
      return `<section class="want ${k ? good(f, k) ? "yes" : "nope" : ""}" data-k="c${id}">${k ? `<h3>${f.name}</h3>` : token(id, f)}<ul class="rules">${line(f.open, k ? !lag : null, f.turned === "open")}${line(f.safe, k ? !lost : null, f.turned === "safe")}${line(f.often + " · 가장 싸게", k ? k === cheapest(f) : null)}</ul></section>`; }).join("")}</div>`;
  }
  const placing = files => ({
    act: { drop: (s, [id, k]) => { if (!files[id] || s.at[id] === k) return false; s.at[id] = k; s.last = id; } },
    goals: s => Object.entries(files).map(([id, f]) => [`${f.name}${josa(f.name, "을", "를")} 알맞은 칸에 둔다`, good(f, s.at[id])]),
    tell: s => s.last ? verdict(files[s.last], s.at[s.last]) : null,
    board: s => `<div class="stack">${cards(files, s.at)}${shelves(files, s.at, { drop: true })}</div>`
  });
  const josa = (w, a, b) => (w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b;
  const receipt = (title, lines, total, o = {}) => `<section class="receipt ${o.cls || ""}"><h3>${title}</h3><dl>${lines.map(([t, sub, v, x]) => { const inner = `<dt>${t}${sub ? `<small>${sub}</small>` : ""}</dt><dd>${v}</dd>`; return x ? `<button type="button" class="ln" data-act="guess" data-arg="${x.id}" aria-pressed="${x.on}" ${x.off ? "disabled" : ""}>${inner}</button>` : `<div class="ln">${inner}</div>`; }).join("")}</dl><p class="sum"><span>합계</span><b>${total}</b></p>${o.foot || ""}</section>`;

  /* ── 옮기는 날(rule), 모를 때(guess) — 한 사진의 180일 ── */
  const ALBUM = `날수는 칸마다 달라요. One Zone-IA도 30일, Glacier Instant와 Flexible은 90일, Deep Archive는 <b>180일</b>이에요. 사진첩은 Deep Archive에서 30일 만에 뺐으니, 남은 150일 치(2,000원 ÷ 30 × 150) ${won(2000 / 30 * 150)}이 붙었어요.`;
  const LIFE = 180;
  const ruleCost = (n, reads) => { const times = reads.filter(d => d >= n).length, get = times * 10000; const keep = (n * 25000 + (LIFE - n) * 13800) / 30; return { keep, get, all: keep + get, keepHow: [[n, "약 833"], [LIFE - n, 460]].filter(([d]) => d).map(([d, v]) => `${d}일 × ${v}원`).join(" + "), getHow: `${times}번 × 10,000원` }; };
  const KNOWN = [...Array(30).keys(), 60, 90, 120, 150]; // 30일 뒤로는 한 달에 한 번 → Standard-IA 가 Glacier Instant 보다 싸다
  function tiers(reads) { // Intelligent-Tiering: 30일 안 읽으면 한 단계, 90일이면 또 한 단계 내려가고 읽으면 맨 위로
    const R = new Set(reads); let last = 0; const out = [];
    for (let d = 0; d < LIFE; d++) { if (R.has(d)) last = d; out.push(d - last < 30 ? "a" : d - last < 90 ? "b" : "c"); }
    return out;
  }
  const smartCost = reads => { const keep = tiers(reads).reduce((n, t) => n + { a: 25000, b: 13800, c: 5000 }[t] / 30, 0); return { keep, get: 0, all: keep, keepHow: "단계마다 하루 값 × 날수", getHow: "" }; };
  const band = days => { let h = "", i = 0; while (i < LIFE) { let j = i; while (j < LIFE && days[j] === days[i]) j++; h += `<i class="t-${days[i]}" style="flex:${j - i}"></i>`; i = j; } return h; };
  const dots = reads => `<div class="dots">${reads.map(d => `<i style="left:${(d + .5) / LIFE * 100}%"></i>`).join("")}</div>`;
  const AXIS = `<div class="axis">${[0, 30, 60, 90, 120, 150, 180].map(d => `<span style="left:${d / LIFE * 100}%">${d ? d + "일" : "올린 날"}</span>`).join("")}</div>`;
  const expand = blocks => Object.keys(blocks).filter(b => blocks[b]).flatMap(b => [0, 1, 2, 3, 4].map(i => +b * 5 + i));

  Lab.start({
    key: "saa-05-shelf.v1",
    title: "싼 곳으로 옮겼는데 요금이 늘었다",
    label: "요금은 서울 리전의 비율을 본뜬 가상 값 · 파일은 모두 1 TB이고, 읽을 때마다 전부 꺼내요",
    bye: "<b>여기까지 했어요.</b> 어디에 둘지 정했으니, 이제 누구에게 보여 줄지 정할 차례예요.",
    after: [["saa-05-door", "다음 실습: 영수증 한 장만 보여 주기"]],
    notes: [
      { on: "bill", t: "보관 등급(스토리지 클래스)", b: "객체마다 고르는 보관 방식이에요. 덜 꺼내는 등급일수록 보관료는 싸지고 꺼내는 값이나 기다림이 붙어요. Glacier Flexible과 Deep Archive는 읽기 전에 꺼내 놓는 일(복원)이 필요해요." },
      { on: "early", t: "최소 보관 기간", b: "일찍 지우거나 옮겨도 이만큼은 내요. Standard-IA와 One Zone-IA는 30일, Glacier Instant와 Flexible은 90일, Deep Archive는 180일이에요. Standard에는 없어요." },
      { on: "place", t: "등급을 고르는 순서", b: "먼저 제때 열리는지, 다음에 잃어도 되는지 봐요. 남은 것 가운데 읽는 횟수로 계산해 가장 싼 것을 골라요." },
      { on: "flip", t: "One Zone-IA", b: "가용 영역 한 곳에만 두는 대신 더 싸요. 그곳이 파괴되면 잃을 수 있어서, 다시 만들 수 있는 파일에 써요." },
      { on: "rule", t: "수명 주기 규칙", b: "‘며칠이 지나면 이 등급으로 옮기고, 며칠이 지나면 지우기’를 S3에 맡기는 규칙이에요. 읽히는지는 보지 않고 날짜만 세요." },
      { on: "guess", t: "Intelligent-Tiering", b: "읽는지를 지켜보다가 30일, 90일 동안 안 읽으면 더 싼 단계로 내려요. 읽으면 다시 올리고, 꺼내는 값은 없어요. 대신 객체마다 지켜보는 값을 조금 내요." },
      { on: "guess", t: "이 비교에서 뺀 것", b: "규칙에는 ‘90일 뒤 Glacier Instant Retrieval로’처럼 한 단계를 더 적을 수 있어요. 여기서는 한 단계만 그렸어요. 그래서 오래 안 읽힌 사진은 Intelligent-Tiering이 더 싸게 나오기도 해요." },
      { on: "bill", t: "이 모형의 단순화", b: "파일은 모두 1 TB이고, 한 번 읽을 때 전부 꺼내요. 요청 비용, 복원한 사본을 잠시 두는 값, 객체마다 지켜보는 값은 뺐어요. Glacier Flexible과 Deep Archive는 표준 복원으로 셌어요." }
    ],
    scenes: [
      {
        id: "bill", nav: "늘어난 청구서", title: "제일 싼 칸에 뒀는데 왜 더 나왔을까요?",
        ctx: "공연 예매 회사 이야기예요. 사진 담당 서연 님이 S3(AWS의 파일 보관 서비스)에 둔 사진의 보관료를 줄여 보려 했대요",
        text: s => says("서연", "사진 담당", "지난번에 사진 용량을 줄이다가 원본을 잃은 적이 있거든요. 이번에는 사진은 그대로 두고, 보관 등급만 전부 제일 싼 칸으로 바꿨어요. 그런데 요금이 더 나왔고, 앱에서는 지난 공연 사진첩이 안 열려요.") +
          (s.day < 30 ? "<p>청구서에서 <b>늘었을 것 같은 줄</b>을 눌러 보세요. 그다음 한 달을 돌려 봐요.</p>" : "<p>그럼 이 칸은 <b>한 달에 몇 번 읽는 파일</b>이면 지난달보다 쌀까요? 달력 아래 막대로 횟수를 바꿔 보세요.</p>") +
          word("Glacier Deep Archive", "S3의 보관 등급 가운데 보관료가 가장 싼 칸이에요. 등급은 파일마다 골라요.") + word("Standard", "따로 고르지 않으면 쓰는 칸이에요. 보관료가 비싼 대신 꺼내는 값이 없어요."),
        init: () => ({ guess: null, day: 0, n: 3 }),
        act: {
          guess: (s, g) => { s.guess = g; },
          run: s => { if (!s.guess) return false; return { play: ["tick", 0, 30, 2600] }; },
          tick: (s, v) => { s.day = v; },
          n: (s, v) => { if (s.day < 30) return false; s.n = v; s.tried = true; }
        },
        goals: s => [["늘어난 줄을 짚고 한 달을 돌려 본다", s.day >= 30], ["이 칸이 더 싸지는 횟수를 찾는다", s.day >= 30 && s.n < 2]],
        tell: s => {
          if (s.day < 30) return s.guess ? ["", "그 줄을 짚었네요", "이제 한 달을 돌려서 무엇이 쌓이는지 보세요."] : null;
          const n = s.n, t = 2000 + n * 22000;
          if (s.tried) return n < 2 ? ["ok", `${n ? "한 달에 한 번이면" : "안 읽으면"} ${won(t)}, 지난달보다 싸요`, "이 칸은 <b>거의 안 꺼내는 파일</b>일 때만 싸요. 지난 공연 사진첩은 한 달에 세 번 읽고 바로 열려야 하니 맞지 않아요. 그래서 Standard로 되돌렸고, 앱에서 사진이 다시 열려요."] : ["no", `한 달에 ${n}번이면 ${won(t)}이에요`, `지난달 ${won(25000)}보다 비싸요. 보관료는 그대로 ${won(2000)}인데 읽을 때마다 ${won(22000)}이 붙어요.`];
          return [s.guess === "get" ? "ok" : "", s.guess === "get" ? "예상대로 꺼내는 값이 늘었어요" : "예상과 달랐어요 — 괜찮아요!", `보관료는 줄었어요. 그런데 세 번 꺼냈고, 한 번에 ${won(22000)}씩 붙었어요. 꺼낼 때마다 복원을 기다리느라 앱에서도 사진이 안 열렸고요.`];
        },
        board: (s, { busy }) => {
          const R = Array.from({ length: s.n }, (_, i) => Math.floor((i + .5) * 30 / s.n)), n = R.filter(d => d < s.day).length, ran = s.day >= 30, on = s.day > 0, today = Math.floor(s.day);
          const row = (id, t, sub, was, now) => [t, sub, `<s>${won(was)}</s>${on ? won(now) : "?"}`, { id, on: s.guess === id, off: on }];
          return `<div class="two"><div class="month"><h3>${s.tried ? `한 달에 ${s.n}번 읽는 파일 1 TB` : "지난 공연 사진첩 1 TB, 이번 달"}</h3><ol>${Array.from({ length: 30 }, (_, d) => `<li class="${R.includes(d) ? "read" : ""} ${on && !ran && d === today ? "now" : ""} ${on && d < s.day ? "past" : ""}">${d + 1}${R.includes(d) ? "<b>읽음</b>" : ""}</li>`).join("")}</ol>
            ${s.tried ? "" : `<div class="app ${n ? "stuck" : ""}"><b>예매 앱의 지난 공연 사진첩</b><span>${!on ? "사진을 불러오는 중…" : n ? `이번 달에 ${n}번 열려고 했고, 그때마다 읽을 수 있게 꺼내 놓기(복원)를 길게는 <b>12시간까지</b> 기다렸어요` : "아직 아무도 열지 않았어요"}</span></div>`}
            ${ran ? `<label class="times"><b>한 달에 ${s.n}번 읽는다면</b><input type="range" min="0" max="6" value="${s.n}" data-act="n" aria-label="한 달에 읽는 횟수" aria-valuetext="${s.n}번"></label>` : ""}
            ${ran ? "" : `<button type="button" class="do main" data-act="run" ${s.guess && !busy ? "" : "disabled"}>한 달 돌려 보기</button>`}</div>
            ${receipt("S3 청구서", [row("keep", "보관료", "맡겨 둔 값", 25000, 2000), row("get", "꺼내는 값", "읽을 때마다", 0, n * 22000), row("early", "일찍 뺀 값", "최소 보관 기간을 못 채웠을 때", 0, 0)], on ? won(2000 + n * 22000) : won(68000), { foot: `<p class="was">지난달 합계 ${won(25000)} <small>(Standard에 두고 세 번 읽음)</small></p>` })}</div>`;
        },
        hint: s => s.day < 30 ? ["한 줄을 고르면 ‘한 달 돌려 보기’가 켜져요.", "청구서의 아무 줄이나 누르고, 달력 아래 버튼을 누르세요."] : ["한 번 읽을 때마다 22,000원이 붙어요.", "달력 아래 막대를 한 번까지 줄여 보세요."],
        next: "일찍 지우면 어떨까?"
      },
      {
        id: "early", nav: "열흘 쓴 포스터", title: "열흘 만에 지우면 며칠 치를 낼까요?",
        ctx: "사진첩을 Standard로 되돌렸더니 청구서의 셋째 줄, ‘일찍 뺀 값’이 붙었어요. 곧 지울 포스터 파일로 까닭을 알아봐요",
        text: s => "<p>인쇄소에 넘긴 포스터 인쇄용 파일 묶음(1 TB)이에요. 다시 찍을 일이 생길까 봐 <b>처음부터</b> Standard-IA에 올려 뒀어요. 한 번도 안 열었고, 행사가 끝난 열흘째에 지우려고 해요.</p>" +
          (s.cut ? "<p>지우는 날을 끌어 보세요. 두 칸의 요금이 <b>언제 뒤집히나요?</b></p>" : "<p>며칠 치 보관료를 낼 것 같은가요? 아래에서 하나를 골라 보세요.</p>") + word("Standard-IA", "가끔 읽는 파일을 두는 칸이에요. 보관료가 Standard의 절반쯤이고, 꺼낼 때 값이 붙어요."),
        init: () => ({ guess: null, cut: false, d: 10 }),
        act: { days: (s, g) => { s.guess = +g; s.cut = true; }, day: (s, d) => { if (!s.cut) return false; s.d = d; } },
        goals: s => [["며칠 치를 낼지 고르고 지워 본다", s.cut], ["Standard-IA가 더 싸지는 날을 찾는다", s.cut && s.d >= 17]],
        tell: s => !s.cut ? null : s.d >= 17 ? ["ok", `${s.d}일째에 지우면 Standard-IA가 더 싸요`, s.d < 30 ? "30일 치 13,800원은 처음부터 정해져 있고, Standard는 하루 약 833원(25,000원 ÷ 30)씩 늘어요. 13,800 ÷ 833은 16.6이니 <b>17일째부터</b> Standard-IA가 싸요. " + ALBUM : "30일을 채웠으니 둔 날만큼만 내요. " + ALBUM]
          : s.d === 10 ? [s.guess === 30 ? "ok" : "", s.guess === 30 ? "예상대로 30일 치를 내요" : "예상과 달랐어요 — 30일 치를 내요", "Standard-IA에는 <b>최소 보관 기간</b> 30일이 있어요. 일찍 지워도 30일 치를 내고, 30일을 넘기면 둔 날만큼 내요. 열흘만 둘 거라면 Standard가 더 싸요."]
          : ["no", `${s.d}일째, 아직 Standard가 더 싸요`, "Standard-IA 요금은 30일 치에서 움직이지 않아요. Standard는 둔 날만큼만 내요."],
        board: s => {
          const a = 25000 / 30 * s.d, b = 13800 / 30 * Math.max(30, s.d), M = 50000, pc = v => v / M * 100;
          const bar = (n, v, c, low, real) => `<div class="race ${low ? "low" : ""}"><b>${n}</b><div><i class="${c}" style="width:${s.cut ? pc(v) : 0}%"></i>${real < 30 && c === "sia" && s.cut ? `<u style="left:${pc(13800 / 30 * real)}%;width:${pc(13800 / 30 * (30 - real))}%"></u>` : ""}</div><span>${s.cut ? won(v) : "?"}</span></div>`;
          return `<div class="early"><h3>${s.cut ? `<em>${s.d}일째</em>에 지움` : "열흘째에 지움"}</h3>
            <div class="days"><div class="held" style="width:${s.d / 60 * 100}%">둔 날</div><div class="floor" style="width:50%">${s.cut ? "적어도 내는 30일" : ""}</div>${s.cut ? `<input type="range" min="1" max="60" value="${s.d}" data-act="day" aria-label="지우는 날">` : ""}<div class="scale"><span>올린 날</span><span>30일</span><span>60일</span></div></div>
            ${s.cut ? "" : `<div class="opts three" role="group" aria-label="며칠 치를 낼까요"><button type="button" data-act="days" data-arg="0">지웠으니 안 낸다</button><button type="button" data-act="days" data-arg="10">둔 만큼 10일 치</button><button type="button" data-act="days" data-arg="30">안 둔 날까지 30일 치</button></div>`}
            <div class="races">${bar("Standard에 뒀다면", a, "std", s.cut && a < b, s.d)}${bar("Standard-IA에 두면", b, "sia", s.cut && b <= a, s.d)}</div>${s.cut ? '<p class="fine">빗금은 지운 뒤인데도 내는 몫이에요. 하루 값은 한 달 보관료를 30으로 나눈 값이에요.</p>' : ""}</div>`;
        },
        hint: s => s.cut ? ["더 오래 두면 Standard 요금이 계속 늘어요.", "막대를 17일이나 그 뒤로 끌어 보세요."] : ["맞히지 않아도 괜찮아요. 하나를 골라 보세요.", "막대 아래 세 칸 가운데 하나를 누르세요."],
        next: "파일마다 알맞은 칸 찾기"
      },
      {
        id: "place", drag: true, nav: "네 개의 상자", title: "파일마다 알맞은 칸은 어디일까요?",
        ctx: "한 칸에 몰아넣은 것이 탈이었으니, 회사의 다른 파일 네 상자는 하나씩 자리를 정해요",
        text: "<p>상자를 칸에 놓으면 세 조건을 지키는지와 한 달 요금이 나와요. <b>모두 ✓</b>가 되는 칸을 찾으세요. 최소 보관 기간은 모두 채운다고 쳐요.</p><p><b>한 달 요금 = 보관료 + 꺼내는 값 × 한 달에 읽는 횟수</b>예요. 석 달에 한 번 읽으면 꺼내는 값을 3으로 나눠 더해요.</p>" + word("가용 영역", "한 리전(서울처럼 AWS 건물이 모여 있는 지역) 안에서 서로 떨어진 건물 묶음이에요. 대부분의 칸은 세 곳 이상에 나눠 둬요."),
        init: () => ({ at: {} }),
        ...placing(FILES),
        hint: ["먼저 여는 시간과 두는 곳으로 안 되는 칸을 지워요. 남은 칸에서 보관료 + 꺼내는 값 × 읽는 횟수를 견줘요.", "날마다 읽으면 꺼내는 값이 없는 칸, 석 달에 한 번이면 바로 열리는 칸 가운데 보관료가 가장 싼 칸이에요."],
        next: "조건이 바뀌면?"
      },
      {
        id: "flip", drag: true, nav: "달라진 조건", title: "조건 하나만 달라도 자리가 바뀔까요?",
        ctx: "계약서는 조금 전 그 자리에 있고, 새 상자가 하나 생겼어요",
        text: says("서연", "사진 담당", "원본 사진으로 작은 축소판을 만들어서 원본과 같은 칸에 뒀어요. 잃어버리면 다시 만들면 돼요.") + "<p>축소판도 원본처럼 한 달에 한 번 읽어요. 도윤 님의 계약서도 조건이 달라졌어요. 법무팀이 찾으면 <b>6시간 안에</b> 열려야 한대요. 표의 ‘3~5시간’은 늦으면 5시간이라는 뜻이에요.</p><p>두 상자를 옮겨야 할까요? 한 번만 내는 ‘일찍 뺀 값’은 빼고 견줘요.</p>",
        init: () => ({ at: { photo: "sia", deal: "gda" } }),
        ...placing(FLIPPED),
        hint: ["노란 줄이 달라진 조건이에요. 이제 쓸 수 있게 된 칸과, 못 쓰게 된 칸이 하나씩 있어요.", "사진은 가용 영역 한 곳에 두는 칸, 계약서는 3~5시간 만에 열리는 칸을 보세요."],
        next: "날마다 수천 장이 들어온다면?"
      },
      {
        id: "rule", nav: "옮기는 날", title: "며칠째에 옮기면 가장 쌀까요?",
        ctx: "사진은 날마다 새로 들어와요. 손으로 옮길 수는 없어요",
        text: "<p>새 사진은 <b>30일 동안 날마다</b> 읽히고, 그 뒤로는 <b>한 달에 한 번쯤</b> 읽혀요. 하나뿐인 원본이고, 읽을 때는 바로 열려야 해요.</p><p>막대를 끌어 Standard에서 Standard-IA로 옮길 날을 정하세요.</p>" + word("수명 주기 규칙", "날짜가 되면 S3가 알아서 옮기거나 지워요. 실습 1에서는 옛 버전을 지우는 데 썼어요."),
        init: () => ({ n: 50, moved: false }),
        act: { n: (s, v) => { s.n = v; s.moved = true; } },
        goals: s => [["사진 한 묶음의 180일 요금을 가장 싸게 만든다", s.n === 30]],
        tell: s => !s.moved ? null : s.n === 30 ? ["ok", "30일, 여기가 가장 싸요", "날마다 읽는 동안에는 꺼내는 값이 없는 칸에 두고, 한 달에 한 번으로 줄어드는 날 내려보냈어요. 이제 새 사진도 날짜가 되면 저절로 내려가요."]
          : s.n < 30 ? ["no", `${s.n ? `${s.n}일째는` : "올린 날은"} 너무 일러요`, `옮긴 뒤에도 날마다 읽어서 꺼내는 값이 ${won(ruleCost(s.n, KNOWN).get)} 쌓였어요.`]
          : ["no", `${s.n}일째는 늦어요`, `한 달에 한 번만 읽는 ${s.n - 30}일 동안에도 비싼 칸에 있었어요. 보관료가 그만큼 더 나와요.`],
        board: s => {
          const c = ruleCost(s.n, KNOWN);
          const cells = (a, b) => Array.from({ length: Math.max(0, b - a) / 5 }, (_, i) => `<i data-k="p${a + i * 5}" title="${a + i * 5}일 된 사진"></i>`).join("");
          return `<div class="life"><div class="track"><h3>사진 한 묶음(1 TB)의 180일</h3>${dots(KNOWN)}<div class="band">${band([...Array(LIFE).keys()].map(d => d < s.n ? "a" : "b"))}</div>${AXIS}<input type="range" min="0" max="60" step="5" value="${s.n}" data-act="n" aria-label="Standard-IA로 옮길 날" style="width:calc(33.333% + 18px)"><p class="key"><i class="dot"></i>읽은 날 <i class="t-a"></i>Standard <i class="t-b"></i>Standard-IA</p></div>
            <div class="two slim"><div class="fall"><div><b>Standard</b><small>${s.n ? `올린 지 ${s.n}일이 안 된 사진` : "비어 있어요"}</small><p>${cells(0, s.n)}</p></div><div class="low"><b>Standard-IA</b><small>${s.n}일이 지난 사진</small><p>${cells(s.n, 180)}</p></div></div>
            ${receipt("180일 청구서", [["보관료", c.keepHow, won(c.keep)], ["꺼내는 값", c.getHow, won(c.get)]], won(c.all))}</div></div>`;
        },
        hint: ["점이 빽빽한 곳은 날마다 읽은 날이에요. 그 구간에서 꺼내는 값을 안 내려면요?", "점이 드물어지는 30일에 막대를 맞춰 보세요."],
        next: "언제 읽을지 모르는 사진이라면?"
      },
      {
        id: "guess", nav: "알 수 없는 사진", title: "언제 읽힐지 모르는 사진이에요",
        ctx: "방금은 읽는 때를 알아서 날짜로 정할 수 있었어요",
        text: s => says("서연", "사진 담당", "신인 배우들 사진이 수천 장이에요. 어느 것이 묻히고 어느 것이 석 달 뒤에 화제가 될지 아무도 몰라요. 한 장씩 지켜볼 수도 없고요.") +
          (s.who ? "<p>이제 <b>읽힌 때를 마음대로</b> 찍어 보세요. 한 칸은 날마다 읽힌 닷새예요.</p>" : "<p>둘 가운데 어느 쪽에 맡길까요?</p>") + word("Intelligent-Tiering", "읽는지를 S3가 지켜보다가, 안 읽으면 싼 단계로 내리고 읽으면 다시 올리는 등급이에요. 내려간 사진도 바로 열려요."),
        init: () => ({ who: null, on: {} }),
        act: { who: (s, w) => { if (s.who === w) return false; s.who = w; }, paint: (s, b) => { if (!s.who) return false; s.on[b] = !s.on[b]; }, burst: s => { [19, 20, 21, 22].forEach(b => { s.on[b] = true; }); } },
        goals: s => { const late = Object.keys(s.on).filter(b => s.on[b] && +b >= 6).length; return [["맡길 쪽을 고르고, 30일 뒤에 두 칸 이상 읽어 본다", !!s.who && late >= 2], ["갑자기 읽혀도 꺼내는 값이 쌓이지 않는다", s.who === "smart" && late >= 2]]; },
        tell: s => {
          if (!s.who) return null;
          const R = expand(s.on), r = ruleCost(30, R), a = smartCost(R), late = R.filter(d => d >= 30).length;
          if (late < 6) return ["", s.who === "rule" ? "30일이 지나면 무조건 내려보내요" : "30일, 90일 동안 안 읽으면 한 단계씩 내려가요", `${s.who === "rule" ? "" : "날수는 <b>마지막으로 읽은 날</b>부터 세요. "}위 칸을 눌러 사진을 읽혀 보세요. 30일이 지난 뒤에 읽히면 어떻게 되나요?`];
          return s.who === "rule" ? ["no", `꺼내는 값만 ${won(r.get)}이에요`, "규칙은 <b>날짜만</b> 세요. 다시 읽혀도 올려 보내지 않아서, 읽을 때마다 꺼내는 값을 내요."]
            : ["ok", `꺼내는 값 없이 ${won(a.all)}이에요`, `읽히자 자주 읽는 단계로 올라갔어요. 날짜 규칙이었다면 ${won(r.all)}, 계속 Standard였다면 150,000원이었어요.</p><p>앞 장면의 사진은 달라요. 달마다 읽혀서 내려갈 틈이 없어요. 여기 맡기면 ${won(smartCost(KNOWN).all)}에 지켜보는 값까지 붙는데, 규칙은 ${won(ruleCost(30, KNOWN).all)}이었죠. <b>날짜를 안다면</b> 규칙, <b>모른다면</b> 이쪽이에요.`];
        },
        board: s => {
          const R = expand(s.on), c = s.who === "smart" ? smartCost(R) : ruleCost(30, R);
          const days = s.who === "smart" ? tiers(R) : [...Array(LIFE).keys()].map(d => d < 30 ? "a" : "b");
          return `<div class="life"><div class="opts pair" role="group" aria-label="사진을 맡길 쪽"><button type="button" data-act="who" data-arg="rule" aria-pressed="${s.who === "rule"}"><b>수명 주기 규칙</b><small>30일이 지나면 Standard-IA로</small></button><button type="button" data-act="who" data-arg="smart" aria-pressed="${s.who === "smart"}"><b>Intelligent-Tiering</b><small>읽는지를 보고 오르내림</small></button></div>
            <div class="track ${s.who ? "" : "off"}"><h3>읽힌 때 <button type="button" class="do small" data-act="burst" ${s.who ? "" : "disabled"}>95일째에 화제가 됐다</button></h3><div class="paint">${Array.from({ length: 36 }, (_, b) => `<button type="button" data-act="paint" data-arg="${b}" aria-pressed="${!!s.on[b]}" aria-label="${b * 5 + 1}일째부터 닷새" ${s.who ? "" : "disabled"}></button>`).join("")}</div><div class="band tall">${s.who ? band(days) : ""}</div>${AXIS}
            <p class="key"><i class="dot"></i>날마다 읽은 닷새 ${s.who === "smart" ? '<i class="t-a"></i>자주 읽는 단계(한 달 25,000원) <i class="t-b"></i>30일 동안 안 읽음(13,800원) <i class="t-c"></i>90일 동안 안 읽음(5,000원)' : '<i class="t-a"></i>Standard <i class="t-b"></i>Standard-IA'}</p></div>
            ${s.who ? receipt("180일 청구서", [["보관료", c.keepHow, won(c.keep)], ["꺼내는 값", c.getHow, c.get ? won(c.get) : "없음"]], won(c.all), { cls: "flat" }) : ""}</div>`;
        },
        hint: s => s.who ? ["30일이 지난 뒤의 칸을 두 개 이상 눌러 보세요.", "‘95일째에 화제가 됐다’를 누르고, 두 방법을 바꿔 가며 꺼내는 값을 보세요. 꺼내는 값이 없는 쪽이 있어요."] : ["어느 쪽이든 먼저 골라서 겪어 보세요.", "위의 두 칸 가운데 하나를 누르세요."],
        next: "표를 가리고 떠올려 보기"
      },
      {
        id: "say", nav: "가린 표", title: "가려진 세 칸을 떠올려 보세요",
        ctx: "직접 고르는 여섯 칸을 써 봤어요. 알아서 오르내리는 Intelligent-Tiering은 표에서 뺐어요",
        text: s => "<p>가린 칸에 들어갈 말을 <b>먼저 떠올린 뒤</b> 눌러서 확인하세요.</p>" + (!["name", "use", "open"].every(k => s.seen[k]) ? "" : s.pick === "std" ? "<p>아래 막대로 조건을 바꿔 보세요. 조건을 지키는 칸 가운데 가장 싼 칸에 표시가 켜져요.</p>" : "<p>이번에는 표에 없는 경우예요. <b>한 달에 두 번</b> 읽고, 바로 열려야 하는 하나뿐인 원본이 있어요. 한 달 요금을 셈해 보고, 아래에서 가장 싼 칸을 고르세요.</p>"),
        init: () => ({ seen: {}, pick: null, r: 4, wait: 0, only: true }),
        act: { peek: (s, k) => { s.seen[k] = true; }, pick: (s, k) => { if (s.pick === k) return false; s.pick = k; }, r: (s, v) => { s.r = v; }, wait: (s, v) => { s.wait = +v; }, only: s => { s.only = !s.only; } },
        goals: s => [["등급 이름을 떠올린다", !!s.seen.name], ["얼마나 읽는 파일용인지 떠올린다", !!s.seen.use], ["여는 데 걸리는 시간을 떠올린다", !!s.seen.open], ["한 달에 두 번 읽는 파일의 칸을 셈해서 고른다", s.pick === "std"]],
        tell: s => { const c = SHELF[s.pick]; return !c ? null : s.pick === "std" ? ["ok", "두 번만 읽어도 Standard가 가장 싸요", `Standard는 읽어도 ${won(25000)} 그대로예요. Standard-IA는 13,800 + 10,000 × 2 = ${won(33800)}, Glacier Instant는 5,000 + 30,000 × 2 = ${won(65000)}이에요.`] : ["no", `${c.name}: 한 달 ${won(monthly(s.pick, 2))}, 더 싼 칸이 있어요`, `보관료 ${won(c.keep)}에 꺼내는 값 ${won(c.get)}이 <b>두 번</b> 붙어요. 나머지 칸도 같은 법으로 셈해 보세요.`]; },
        board: s => {
          const open = ["name", "use", "open"].every(k => s.seen[k]), all = open && s.pick === "std", RD = [0, 1 / 12, 1 / 3, 1, 2, 4, 30], f = { reads: RD[s.r], wait: s.wait, only: s.only };
          const hide = (k, t) => s.seen[k] ? `<mark>${t}</mark>` : `<button type="button" class="peek" data-act="peek" data-arg="${k}">떠올린 뒤 열기</button>`;
          return `<div class="stack">${shelves({}, {}, { cls: "say", mark: all ? cheapest(f) : null, name: k => k === "gir" ? hide("name", SHELF[k].name) : SHELF[k].name, mid: k => `<span class="use">${k === "sia" ? hide("use", SHELF[k].use) : SHELF[k].use}</span>${all ? `<em>${won(monthly(k, f.reads))}${fits(k, f) ? "" : " · 조건에 안 맞음"}</em>` : ""}`, open: k => k === "gda" ? hide("open", SHELF[k].open) : SHELF[k].open })}
            ${all ? `<div class="try"><label>얼마나 읽나요 <b>${["안 읽음", "한 해에 한 번", "석 달에 한 번", "한 달에 한 번", "한 달에 두 번", "한 주에 한 번", "날마다"][s.r]}</b><input type="range" min="0" max="6" value="${s.r}" data-act="r"></label><div class="opts three" role="group" aria-label="얼마나 기다릴 수 있나요">${[[0, "바로"], [6, "6시간"], [12, "12시간"]].map(([v, t]) => `<button type="button" data-act="wait" data-arg="${v}" aria-pressed="${s.wait === v}">${v ? t + " 기다림" : "바로 열림"}</button>`).join("")}</div><button type="button" class="sw" role="switch" aria-checked="${s.only}" data-act="only"><i></i>하나뿐인 원본</button></div>` : open ? `<div class="opts three" role="group" aria-label="한 달에 두 번 읽는 원본을 둘 칸">${["std", "sia", "gir"].map(k => `<button type="button" data-act="pick" data-arg="${k}" aria-pressed="${s.pick === k}">${SHELF[k].name}</button>`).join("")}</div>` : ""}</div>`;
        },
        hint: s => ["name", "use", "open"].every(k => s.seen[k]) ? ["한 달 요금은 보관료 + 꺼내는 값 × 2예요. 세 칸을 차례로 셈해 보세요.", "꺼내는 값이 없는 칸은 몇 번을 읽어도 보관료만 내요. ‘Standard’를 누르세요."] : ["맞았는지보다 떠올려 보는 것이 중요해요.", "‘떠올린 뒤 열기’ 세 곳을 누르세요."],
        next: ""
      }
    ]
  });
})();
