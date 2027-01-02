/* 실습 ④ 배치 그룹. 대수 한도(분산은 가용 영역마다 7대)와 가용 영역 범위는 공식 값이다.
   파티션 3개, 파티션마다 랙 2개, 랙마다 5대, 가용 영역마다 랙 8개는 그림을 위한 가정이다. */
const ST = { spread: '분산', part: '파티션', cluster: '클러스터' }, FULL = { spread: '분산 배치 그룹', part: '파티션 배치 그룹', cluster: '클러스터 배치 그룹' };
const Z = ['a', 'b', 'c'], PARTS = 3, LIMIT = 7;

/** 전략, 대수, 가용 영역 수 → 어디에 몇 대가 놓였나. 놓는 일은 AWS가 한다. */
function place(st, n, az) {
  if (st === 'cluster') return { az: [n], left: 0 };
  if (st === 'spread') { const on = Math.min(n, LIMIT * az); return { az: Z.slice(0, az).map((_, i) => Math.floor(on / az) + (i < on % az ? 1 : 0)), left: n - on }; }
  // 세 대뿐일 때는 "파티션을 직접 지정하지 않으면 고르게 나뉜다는 보장이 없다"를 보이려고 한 파티션에 두 대가 놓인 경우를 그린다
  const parts = n === 3 ? [2, 1, 0] : [0, 1, 2].map(i => Math.floor(n / PARTS) + (i < n % PARTS ? 1 : 0));
  return { parts, home: [0, 1, 2].map(i => i % az), left: 0 };
}
const rackBox = (key, no, slots, filled, o = {}) => {
  const off = o.hit === key, tag = o.can ? 'button' : 'div';
  return `<${tag} class="rack${off ? ' off' : ''}" ${o.can ? `type="button" data-do="${o.can}" data-v="${key}" data-fk="r-${key}" aria-pressed="${off}" aria-label="랙 ${no}, 서버 ${filled}대${off ? ', 고장' : ''}"` : ''}><small>${o.thin ? no : '랙 ' + no}</small>${Array.from({ length: slots }, (_, i) => `<i class="${i < filled ? 'on' : ''}">${i < filled ? (o.mark || '') : ''}</i>`).join('')}${o.ban ? '<b class="ban">✕</b>' : ''}</${tag}>`;
};
function map(s) {
  const p = place(s.st, s.n, s.az), opt = { hit: s.hit, can: s.can };
  const azBox = (i, inner) => `<div class="az"><div class="ph"><b>가용 영역 ${Z[i]}</b>${s.st === 'spread' ? `<small>${p.az[i]}대${s.saw && !s.saw.eight && !p.left ? '' : ` / 한도 ${LIMIT}대`}</small>` : ''}</div>${inner}</div>`;
  let h;
  if (s.st === 'cluster') h = azBox(0, `<div class="near"><div>${'<i class="on"></i>'.repeat(s.n)}</div><small>가까운 곳에 모아 놓아요 · <b>서로 다른 랙에 떼어 놓는다는 약속은 없어요</b></small></div>`);
  else if (s.st === 'spread') h = p.az.map((n, i) => azBox(i, `<div class="racks thin">${Array.from({ length: 8 }, (_, r) => rackBox(Z[i] + r, i * 8 + r + 1, 1, r < n ? 1 : 0, { ...opt, can: r < n ? opt.can : null, thin: s.az > 1, ban: r === n && p.left > 0 })).join('')}</div>`)).join('');
  else h = Z.slice(0, s.az).map((_, i) => azBox(i, `<div class="parts">${p.parts.map((n, k) => p.home[k] !== i ? '' : `<div class="pt"><b>파티션 ${k + 1}</b><div class="racks">${[0, 1].map(r => { const f = Math.max(0, Math.min(5, n - r * 5)); return rackBox('p' + k + r, k * 2 + r + 1, 5, f, { ...opt, can: f ? opt.can : null, mark: s.copies ? 'AB'[r] : '' }); }).join('')}</div></div>`).join('')}</div>`)).join('');
  return `<div class="azs n${s.st === 'cluster' ? 1 : s.az}">${h}</div>${p.left ? `<p class="wait"><span>${'<i></i>'.repeat(Math.min(p.left, 23))}</span><b>${p.left}대가 안 떴어요</b> <small>가용 영역마다 ${LIMIT}대까지라는 규칙이에요. 랙이 남아 있어도 안 떠요.</small></p>` : ''}`;
}
const LV = s => s.st === 'cluster' ? [18, '가장 낮음'] : s.az > 1 ? [92, '가장 높음'] : [62, '더 높음'];
/** 두 서버가 자료를 주고받는 길: 가까울수록 짧고, 공이 빨리 오간다 */
const gauge = s => { const [w, t] = LV(s); return `<div class="gz"><small>서버끼리 주고받는 지연</small><div class="pp" style="--w:${w}%;--s:${w / 60}s;--c:${w < 30 ? 'var(--ok)' : '#c2770c'}" aria-hidden="true"><b>서버</b><span><i></i></span><b>서버</b></div><b>${t}</b></div>`; };
/** 데이터 조각 A 는 파티션마다 첫 랙에, B 는 둘째 랙에 사본이 하나씩 있다 */
const lamps = s => `<div class="lamps">${['A', 'B'].map((c, r) => { const dead = s.hit && s.hit[0] === 'p' && +s.hit[2] === r ? +s.hit[1] : -1; return `<span>기록 조각 ${c} ${[0, 1, 2].map(k => `<i class="${k === dead ? 'x' : ''}" role="img" aria-label="파티션 ${k + 1}의 사본 ${k === dead ? '꺼짐' : '켜짐'}"></i>`).join('')} <b>사본 ${dead < 0 ? 3 : 2}개가 살아 있음</b></span>`; }).join('')}</div>`;

const NEED = {
  db: s => [['30대가 모두 뜬다', place(s.st, s.n, s.az).left === 0], ['랙 하나가 고장 나도 같은 기록의 사본이 남는다', s.st !== 'cluster']],
  ml: s => [['8대가 모두 뜬다', place(s.st, s.n, s.az).left === 0], ['서버끼리 지연이 가장 낮다', s.st === 'cluster']],
  pay: s => [['3대가 모두 뜬다', true], ['따로 챙기지 않아도 한 대씩 다른 랙에 놓인다', s.st === 'spread']]
};
const WHY = {
  db: s => s.st === 'spread' ? `한 대씩 떼어 놓지만 가용 영역 ${s.az}개에 ${7 * s.az}대가 끝이에요.` : s.st === 'cluster' ? '30대가 다 떴어요. 그런데 가깝게 모으는 방식이라, 사본이 한 랙에 몰릴 수 있어요.' : '10대씩 세 묶음이 됐어요. 묶음끼리는 랙을 함께 쓰지 않아요.',
  ml: s => s.st === 'cluster' ? '가용 영역 하나 안에 가깝게 모여 지연이 가장 낮아요.' : s.st === 'spread' && s.az === 1 ? '7대에서 멈췄고, 떨어뜨려 놓는 방식이라 지연도 낮지 않아요.' : '떨어뜨려 놓는 방식이에요. 다 떴지만 지연이 더 높아요.',
  pay: s => s.st === 'spread' ? '세 대가 저마다 다른 랙에 놓였어요. 랙 하나가 꺼져도 두 대는 살아요.' : s.st === 'part' ? 'AWS가 고르게 나누려고 하지만, 한 대씩 떨어진다는 약속은 아니에요. 그림은 한 파티션에 두 대가 놓인 경우예요.' : '가깝게 모으는 방식이라, 떼어 놓는다는 약속이 없어요.'
};
const passed = s => NEED[s.need](s).every(x => x[1]);
const judge = s => `<div class="box cs"><div>${NEED[s.need](s).map(c => cond(c[1], c[0])).join('')}</div><p class="why ${passed(s) ? 'grn' : 'red'}">${WHY[s.need](s)}</p></div>`;
const pickSt = s => `<div><small>배치 방식</small>${seg(['st', '배치 방식'], ST, s.st)}</div>`;
const pickAz = (s, max) => `<div><small>가용 영역</small>${seg(['az', '가용 영역 개수'], Object.fromEntries(Array.from({ length: max }, (_, i) => ['n' + (i + 1), `${i + 1}개`])), 'n' + s.az)}</div>`;
const pickN = s => `<div class="nn"><small>서버 <b data-live="n">${s.n}대</b></small><input type="range" min="1" max="30" value="${s.n}" data-slide="n" data-fk="n" aria-label="서버 대수"></div>`;
/** 뜬 서버와, 그 가운데 살아 있는 서버 */
const up = s => s.n - place(s.st, s.n, s.az).left;
const alive = s => { if (!s.hit) return up(s); const p = place(s.st, s.n, s.az); if (s.st === 'spread') return up(s) - 1; const k = +s.hit[1], r = +s.hit[2]; return s.n - Math.max(0, Math.min(5, p.parts[k] - r * 5)); };

/* ── fix: 틀린 배치도 석 장 ── */
const SHEET = {
  A: { st: 'spread', who: '로그인 서버 9대', title: '분산 배치 그룹', zones: { a: '가용 영역 a', b: '가용 영역 b' }, rule: '가용 영역마다 7대까지다', ok: w => ['a', 'b'].every(z => w.filter(x => x === z).length <= LIMIT), no: '한 가용 영역에 아직 7대가 넘게 있어요.', yes: '두 가용 영역에 나뉘어 모두 떠요.' },
  B: { st: 'cluster', who: '추천팀 학습 서버 8대', title: '클러스터 배치 그룹', zones: { a: '가용 영역 a', b: '가용 영역 b' }, rule: '가용 영역 하나 안에만 만든다', ok: w => new Set(w).size === 1, no: '두 가용 영역에 걸쳐 있어요.', yes: '한 가용 영역에 모두 모였어요.' },
  C: { st: 'part', who: '퀴즈 DB 서버 6대', title: '파티션 배치 그룹', zones: { p1: '파티션 1', p2: '파티션 2', p3: '파티션 3' }, rule: '같은 조각의 사본은 서로 다른 파티션에 둔다', ok: w => [0, 3].every(i => new Set(w.slice(i, i + 3)).size === 3), no: '같은 조각의 사본이 한 파티션에 모여 있어요.', yes: '파티션 하나가 통째로 꺼져도 사본이 둘씩 남아요.' }
};
const SHEET0 = { A: Array(9).fill('a'), B: ['a', 'a', 'a', 'a', 'a', 'b', 'b', 'b'], C: ['p1', 'p1', 'p3', 'p1', 'p2', 'p3'] };
const fixed = (s, k) => SHEET[k].ok(s.sh[k]);
const allFixed = s => Object.keys(SHEET).every(k => fixed(s, k));
const sheets = s => `<div class="shs">${Object.entries(SHEET).map(([k, S]) => { const ok = fixed(s, k), t = s.sh[k] !== SHEET0[k]; return `<div class="box sh"><h3>${S.who} <small>${S.title}</small></h3><div class="zs ${k}">${Object.entries(S.zones).map(([z, name]) => `<div class="zone" data-zone="${k}-${z}" role="button" tabindex="0" aria-label="${S.who}, ${name}"><small>${name}</small><div>${s.sh[k].map((x, i) => x === z ? `<button type="button" class="tok t${k === 'C' && i > 2 ? ' two' : ''}" data-tok="${k}-${i}" data-fk="t-${k}${i}" aria-pressed="false" aria-label="${k === 'C' ? `기록 조각 ${i < 3 ? 'A' : 'B'}를 담은 ` : ''}서버 ${i + 1}">${k === 'C' ? i < 3 ? 'A' : 'B' : ''}</button>` : '').join('')}</div></div>`).join('')}</div>${k === 'C' ? '<small>A, B는 기록 조각이에요. 작은 DB라 서버 한 대가 조각 하나의 사본 한 벌을 담아요.</small>' : ''}${t ? `${cond(ok, S.rule)}<p class="${ok ? 'grn' : 'red'} st">${ok ? S.yes : S.no}</p>` : '<p class="st mut">옮겨 보면 지켜야 할 것이 나와요.</p>'}</div>`; }).join('')}</div>`;

const BOARD = {
  eight: s => `<div class="box ctl">${pickN(s)}${pickAz(s, 3)}</div><div data-live="map" class="mapw">${map(s)}</div>`,
  part: s => `<div class="box ctl">${pickSt(s)}</div><div class="mapw">${map({ ...s, can: s.st === 'part' && s.fired ? 'hit' : null, copies: s.st === 'part' })}</div>${s.st === 'part' ? lamps(s) : ''}${judge(s)}`,
  close: s => `<div class="box ctl">${pickSt(s)}${s.st === 'cluster' ? pickAz(s, 2) : ''}</div><div class="mapw">${map(s)}</div><div class="box">${gauge(s)}</div>${judge(s)}`,
  few: s => `<div class="box ctl">${pickSt(s)}<small>${s.st === 'cluster' ? '' : '서버가 있는 랙을 누르면 고장 나요.'}</small></div><div class="mapw">${map({ ...s, can: s.st === 'cluster' ? null : 'hit' })}</div>${judge(s)}${s.hit ? `<p class="alive ${alive(s) > 1 ? 'grn' : 'red'}" role="status">결제 서버 3대 가운데 ${alive(s)}대가 살아 있어요.</p>` : ''}`,
  fix: s => s.free ? `<div class="box ctl">${pickSt(s)}${pickN(s)}${pickAz(s, 3)}</div><div data-live="map" class="mapw">${map({ ...s, can: s.st === 'cluster' ? null : 'hit' })}</div><div class="box">${gauge(s)}</div>` : sheets(s)
};
const note = (s, a, b, c, k) => ({ ...s, log: [...s.log, [a, b, c, k]] });
const ran = s => { const p = place(s.st, s.n, s.az); return note(s, `${s.n}대 · ${s.az}곳`, ST[s.st], p.left ? `${s.n - p.left}대만 뜨고 ${p.left}대는 안 뜸` : `${s.n}대가 모두 뜸`, p.left ? 'bad' : 'good'); };
const saw = s => s.saw ? { ...s, saw: { eight: s.saw.eight || (s.az === 1 && s.n > 7), all: s.saw.all || (s.az === 3 && s.n === 30) } } : s;

Lab({
  key: 'saa-03-rack.v2',
  steps: [{ id: 'eight', name: '안 뜨는 여덟 번째' }, { id: 'part', name: '묶음으로 떼어 놓기' }, { id: 'close', name: '가깝게 모으기' }, { id: 'few', name: '결제 서버 3대' }, { id: 'fix', name: '배치도 고치기' }],
  start: id => ({
    eight: { st: 'spread', n: 1, az: 1, saw: {}, log: [] },
    part: { need: 'db', st: 'spread', n: 30, az: 1, guess: null, fired: false, hit: null, log: [['어제', 'DB팀', '가용 영역 셋에 나눴더니 서로 맞추느라 느려짐', 'bad']] },
    close: { need: 'ml', st: 'part', n: 8, az: 1, refused: false, log: [['어제', '추천팀', 'DB팀을 따라 파티션으로 띄움 · 학습이 너무 느림', 'bad']] },
    few: { need: 'pay', st: 'cluster', n: 3, az: 1, hit: null, log: [] },
    fix: { sh: SHEET0, free: false, st: 'part', n: 30, az: 3, hit: null, log: [] }
  }[id]),
  reached: (id, s) => ({ eight: () => s.saw.eight && s.saw.all, part: () => s.st === 'part' && s.fired, close: () => passed(s) && s.refused, few: () => passed(s) && s.tried === s.st, fix: () => s.free || allFixed(s) }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    st(s, st) {
      if (st === s.st) return null;
      const n = { ...s, st, hit: null, az: st === 'cluster' || (s.need === 'db' && st === 'part') ? 1 : s.az }; if ('guess' in s) { n.guess = null; n.fired = false; }
      return s.need ? note(n, '방식 바꿈', ST[st], WHY[s.need](n), passed(n) ? 'good' : 'bad') : ran(n);
    },
    az(s, v) {
      const az = +v.slice(1); if (az === s.az) return null;
      if (s.st === 'cluster') return note({ ...s, refused: true }, '가용 영역 추가', '클러스터', '켜지지 않음 · 클러스터 배치 그룹은 가용 영역 하나 안에만 만들 수 있음', 'bad');
      return saw(ran({ ...s, az, hit: null }));
    },
    guess: (s, k) => ({ ...s, guess: k }),
    fire: s => note({ ...s, fired: true, hit: 'p10', right: s.guess === 'g2' }, '새벽 3시', '랙 3', '고장 나서 파티션 2의 서버 5대가 꺼짐', 'bad'),
    hit: (s, k) => { const n = { ...s, hit: s.hit === k ? null : k, tried: s.st }; return n.hit ? note(n, '랙 고장', ST[s.st], `떠 있던 ${up(n)}대 가운데 ${alive(n)}대가 살아 있음`, '') : n; },
    free: s => ({ ...s, free: true })
  },
  slide: { n: (s, n) => ({ ...s, n, hit: null }) },
  slideEnd: { n: (s, n) => n === s.n ? null : saw(ran({ ...s, n, hit: null })) },
  drop(s, tok, zone) {
    const [k, i] = tok.split('-'), [k2, z] = zone.split('-'); if (k !== k2 || s.sh[k][i] === z) return null;
    const w = s.sh[k].map((x, j) => j === +i ? z : x), n = { ...s, sh: { ...s.sh, [k]: w } };
    return note(n, '서버 옮김', ST[SHEET[k].st], `${SHEET[k].zones[z]} · ${fixed(n, k) ? SHEET[k].yes : SHEET[k].no}`, fixed(n, k) ? 'good' : '');
  },
  play: {},
  view: (id, s) => ({
    eight() {
      const a = s.saw.eight, b = s.saw.all, ok = a && b;
      return { ctx: '온라인 강의 회사 · 수강 기록 DB', title: ok ? '가용 영역을 다 켜도 21대예요' : a ? '여덟 번째에서 멈췄어요' : '여덟 번째 서버부터 안 떠요',
        text: ok ? coach('DB팀이 쓴 설정의 이름은 <b>분산 배치 그룹</b>이에요. 가용 영역마다 <b>7대까지</b>예요. 가용 영역이 셋이면 21대라서 30대는 들어가지 않아요.', 'good') + coach('분산 배치 그룹을 여러 개 만드는 방법도 있어요. 같은 기록의 사본을 담은 서버 세 대씩 한 그룹으로 묶으면 돼요. 대신 30대면 그룹 열 개를 만들고, 어느 기록이 어느 그룹인지 우리가 직접 챙겨야 해요.', 'sunk') : a ? coach('랙이 남아 있어도 안 떠요. 분산 방식은 가용 영역마다 7대까지라는 규칙이 있어요. 그럼 가용 영역을 더 쓰면 30대가 다 뜰까요?') : quote('DB팀: “수강 기록이 많아져서 DB를 서버 30대에 나눠 담아요. 기록마다 사본을 세 벌 두는데, 세 벌이 한꺼번에 꺼지면 안 돼요. 그래서 한 대씩 떼어 놓는 ‘분산’으로 띄웠더니 여덟 번째부터 안 떠요.”') + coach('<b>가용 영역</b>은 서로 떨어져 있는 데이터 센터 묶음이고, <b>랙</b>은 그 안에서 서버를 꽂는 선반 한 줄이에요. 전원과 네트워크를 함께 써서, 랙이 고장 나면 꽂힌 서버가 함께 꺼져요. <b>분산</b>은 한 대마다 다른 랙에 놓아 달라는 설정이에요.', 'sunk') + coach('대수 손잡이를 끌어서 DB팀처럼 늘려 보세요.'),
        goals: [['DB팀처럼 여덟 대 넘게 늘려 보기', a], ...(a ? [['가용 영역을 모두 켜고 30대 띄워 보기', b]] : [])], hint: '놓을 랙은 AWS가 골라요. 우리는 방식과 대수를 정해요.', tips: a ? ['가용 영역을 3개로 바꿔 보세요.', '가용 영역을 3개로 바꾸고 대수를 30대로 두세요.'] : ['대수 손잡이를 오른쪽으로 끌어 보세요. 손잡이를 누른 뒤 방향키로도 움직여요.', '대수를 8대 이상으로 맞추세요.'] };
    },
    part() {
      if (s.st !== 'part') return { ctx: '분산으로는 30대를 다 띄울 수 없었어요.', title: 'DB팀에 맞는 다른 방식을 찾아봐요', text: quote('DB팀: “가용 영역 셋에 나눠 보니 사본을 서로 맞추느라 느려졌어요. 30대를 가용 영역 한 곳에 둘게요. 대신 랙 하나가 고장 나도 같은 기록의 사본은 남아야 해요.”') + coach('서버를 어떻게 놓을지 정하는 설정을 <b>배치 그룹</b>이라고 해요. 방식은 셋이에요. 아래 두 줄이 모두 ✓가 되는 방식을 찾아보세요.'), goals: [['DB팀의 두 조건을 지키는 방식 찾기', false]], wait: '배치 방식을 바꿔 보세요', hint: '방식을 바꾸면 서버가 다시 놓여요.', tips: ['남은 두 방식을 눌러 보고 두 줄을 견줘 보세요.', '“파티션”을 눌러 보세요.'] };
      if (!s.fired) return { ctx: '30대가 세 묶음으로 나뉘었어요.', title: '정말 사본이 남는지 고장 내 봐요', text: coach('여기서 <b>파티션</b>은 서버 묶음이에요. DB를 나누는 파티션과는 다른 말이에요. 파티션마다 자기 랙을 따로 쓰고, DB는 같은 기록의 사본을 파티션마다 한 벌씩 둬요.') + coach('기록은 A와 B, 두 조각으로 나눠 담아요. A라고 적힌 <b>한 랙의 5대가 함께 조각 A의 사본 한 벌</b>을 담아요. <b>랙 3이 고장 나면 조각 A의 사본은 세 벌 가운데 몇 벌이 남을까요?</b>'), picks: [['g0', '한 벌도 안 남는다'], ['g1', '한 벌'], ['g2', '두 벌']].map(([k, t]) => ['guess', k, t, s.guess === k]), cta: s.guess ? ['랙 3 고장 내 보기', 'fire'] : null, wait: '예상을 하나 골라 주세요', hint: '예상은 틀려도 괜찮아요.' };
      return { title: '꺼진 서버가 모두 한 묶음 안에 있어요', text: fb(s.right, s.right ? '예상이 맞았어요. 두 벌이 남았어요.' : '예상과 달랐어요 — 괜찮아요! 두 벌이 남았어요.') + coach('랙 3에 꽂힌 5대는 모두 파티션 2의 서버예요. 다른 파티션은 다른 랙을 쓰니까 멀쩡하고, 사본도 거기 남아 있어요. 그래서 DB팀에는 <b>파티션 배치 그룹</b>이 맞아요.', 'good') + coach('다른 랙도 눌러서 고장 내 볼 수 있어요. 파티션 셋에 랙이 둘씩이라는 것은 이 그림의 가정이에요.', 'sunk') };
    },
    close() {
      const ok = passed(s) && s.refused;
      return { ctx: 'DB팀 소식을 듣고 강의 추천팀도 따라 했어요.', title: ok ? '가까이 두려면 한 가용 영역 안에' : passed(s) ? '가장 빨라졌어요. 추천팀이 하나 더 물어요' : '추천팀은 떼어 놓았더니 느려졌어요',
        text: ok ? coach('안 켜져요. <b>클러스터 배치 그룹</b>은 가용 영역 하나 안에 가깝게 모으는 방식이라, 두 곳에 나눠 둘 수 없어요.', 'good') + coach('고장에 대비하는 방식이 아니라 <b>빠르게 주고받는</b> 방식이에요. 추천팀은 학습이 멈추면 다시 돌리면 되니 이대로 쓰기로 했어요.', 'sunk') : passed(s) ? quote('추천팀: “빨라졌어요! 그래도 가용 영역이 통째로 고장 날 때를 대비해서, 반은 다른 가용 영역에 둘 수 있을까요?”') + coach('가용 영역을 2개로 바꿔서 확인해 주세요.') : quote('추천팀: “추천 모델을 서버 8대가 나눠서 학습해요. 쉴 새 없이 자료를 주고받고요. DB팀처럼 파티션으로 띄웠더니 서로 기다리느라 너무 느려요.”') + coach('보낸 자료가 도착할 때까지 걸리는 시간을 <b>지연</b>이라고 해요. 방식을 바꿔 가며 두 서버 사이를 오가는 공을 보세요. 길이 짧을수록 빨리 오가요.', 'sunk'),
        goals: [['지연이 가장 낮은 방식 찾기', passed(s)], ...(passed(s) ? [['두 가용 영역에 나눌 수 있는지 확인하기', s.refused]] : [])], wait: passed(s) ? '가용 영역을 2개로 바꿔 보세요' : '배치 방식을 바꿔 보세요', hint: '떨어뜨릴수록 고장에는 강하고, 주고받는 길은 멀어져요.', tips: passed(s) ? ['그림 위쪽의 가용 영역에서 “2개”를 눌러 보세요.'] : ['남은 두 방식을 눌러 보고 공의 빠르기를 견줘 보세요.', '“클러스터”를 눌러 보세요.'] };
    },
    few() {
      const ok = passed(s) && s.tried === s.st;
      return { ctx: '이번에는 결제팀이 물어보러 왔어요.', title: ok ? '30대에는 틀렸던 답이 여기서는 맞아요' : '결제 서버는 3대뿐이에요',
        text: ok ? coach('<b>분산</b>은 한 대마다 다른 랙에 놓는다고 약속해요. 7대 한도도 3대에는 문제가 안 돼요.', 'good') + coach('시험에서는 “지연이 가장 낮게”는 클러스터, “큰 DB를 랙 묶음으로 분리”는 파티션, “소수의 중요한 서버를 하나씩 분리”는 분산이에요.', 'exam') : quote('결제팀: “결제 서버를 3대로 늘렸어요. 카드사와 잇는 선이 가용 영역 a에만 있어서 셋 다 a에 둬야 해요. 랙 하나가 고장 나도 두 대는 꼭 살아 있어야 하고요. 서버를 자주 새로 띄우니, 매번 챙기지 않아도 저절로 서로 떨어져 놓이면 좋겠어요.”') + coach(s.st === 'part' ? '파티션 번호를 직접 정하면 떨어뜨릴 수 있어요. 대신 서버를 띄울 때마다 번호를 챙겨야 해요.' : '방식을 고르고, 서버가 있는 랙을 눌러 고장 내 보세요.'),
        goals: [['결제팀의 조건을 지키는 방식 찾기', passed(s)], ['그 방식에서 랙 하나 고장 내 보기', ok]], wait: '방식을 고르고 랙을 눌러 보세요', hint: '30대일 때와 조건이 어떻게 다른지 보세요.', tips: ['파티션은 묶음끼리만 떼어 놓아요. 한 묶음 안의 서버는 같은 랙에 놓일 수 있어요.', '“분산”을 고르고 서버가 있는 랙을 누르세요.'] };
    },
    fix() {
      const n = Object.keys(SHEET).filter(k => fixed(s, k)).length, after = [['saa-03-sleep', '다음 실습: 아침마다 20분을 기다리는 서버']], go = coach('서버를 어디에 둘지는 이제 정할 수 있어요. 이번에는 분석팀이 “아침마다 20분을 기다린다”며 찾아왔어요.');
      if (s.free) return { title: '마음껏 놓아 보세요', text: coach('방식, 대수, 가용 영역을 바꿔 보고 랙도 눌러 보세요.') + go, after, hint: '클러스터에서는 가용 영역이 하나로 돌아가요.' };
      return { ctx: '새로 온 동료가 세 팀의 배치도를 그려 왔어요.', title: n === 3 ? '석 장 모두 고쳤어요' : '동료의 배치도를 고쳐 주세요', text: n === 3 ? coach('분산은 <b>가용 영역마다 7대</b>, 클러스터는 <b>가용 영역 하나</b>, 파티션은 <b>사본을 묶음마다 나눠서</b>. 앞의 둘은 AWS가 정한 규칙이고, 사본을 나누는 것은 우리가 챙겨요.', 'good') + go : coach('석 장 모두 그 배치 방식에서 지켜야 할 것을 하나씩 어겨서 이대로는 못 써요. 무엇이 틀렸는지 찾아서, 서버를 끌어 맞는 곳으로 옮겨 주세요. 서버를 누른 뒤 놓을 곳을 눌러도 돼요.'),
        goals: n === 3 ? null : Object.entries(SHEET).map(([k, S]) => [S.who, fixed(s, k)]), cta: n === 3 ? ['마음대로 놓아 보기', 'free'] : undefined, after, wait: `배치도를 고쳐 보세요 (${n}/3)`, hint: '가용 영역과 파티션 번호는 우리가 정해요. 그 안의 어느 랙에 놓을지는 AWS가 골라요.', tips: ['방식마다 지켜야 할 것이 달라요. 분산은 대수, 클러스터는 가용 영역, 파티션은 사본을 보세요.', '분산은 2대를 b로, 클러스터는 한쪽으로 모두, 파티션은 파티션 1의 A 하나를 파티션 2로 옮기세요.'] };
    }
  }[id]()),
  notes: [
    { t: '가용 영역', b: '한 리전(서울 같은 지역) 안에서 서로 떨어져 있는 데이터 센터 묶음이에요.' },
    { t: '랙', b: '서버를 꽂는 선반 한 줄이에요. 전원과 네트워크를 함께 써서 랙이 고장 나면 그 안의 서버가 함께 꺼져요.' },
    { t: '분산 배치 그룹', on: 'eight', b: '한 대마다 다른 랙에 놓아요. 가용 영역마다 실행 중인 서버 7대까지이고, 여러 가용 영역에 걸칠 수 있어요. 한도는 그룹 하나에 대한 것이고, 그룹끼리는 떼어 놓는다는 약속이 없어요.' },
    { t: '파티션 배치 그룹', on: 'part', b: '서버를 묶음(파티션)으로 나누고, 묶음끼리 랙을 함께 쓰지 않아요. 가용 영역마다 파티션 7개까지이고, 서버 수는 계정 한도까지예요. 여러 가용 영역에 나눠 둘 수도 있고, 서버를 몇 번 파티션에 띄울지 정할 수도 있어요.' },
    { t: '클러스터 배치 그룹', on: 'close', b: '가용 영역 하나 안에 가깝게 모아서 지연을 낮춰요. 여러 가용 영역에 걸칠 수 없어요.' },
    { t: '배치 그룹을 안 쓰면', on: 'few', b: 'AWS가 서버를 되도록 여러 곳에 흩어 놓아요. 하지만 꼭 떨어진다는 약속은 아니에요.' },
    { t: '몇 대를 얼마나 떼어 놓나', on: 'few', b: '소수를 한 대씩 확실히 → 분산. 많은 서버를 묶음으로 → 파티션. 떼지 말고 가깝게 → 클러스터.' },
    { t: '이 모형의 단순화', b: '가용 영역마다 랙 8개, 파티션 3개에 랙 2개씩, 랙마다 5대는 그림의 가정이에요. 두 서버 사이의 길과 공의 빠르기는 재어 본 값이 아니라 크고 작음만 보여 줘요. 배치 그룹은 요금을 따로 받지 않아요.' }
  ]
});
