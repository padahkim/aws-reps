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
  const off = o.hit === key, g = o.guess && o.guess[key], tag = o.can ? 'button' : 'div';
  return `<${tag} class="rack${off ? ' off' : ''}${g ? ' g' : ''}" ${o.can ? `type="button" data-do="${o.can}" data-v="${key}" data-fk="r-${key}" aria-pressed="${!!(off || g)}" aria-label="랙 ${no}, 서버 ${filled}대${off ? ', 전원이 나감' : ''}"` : ''}><small>${o.thin ? no : '랙 ' + no}</small>${Array.from({ length: slots }, (_, i) => `<i class="${i < filled ? 'on' : ''}">${i < filled ? (o.mark || '') : ''}</i>`).join('')}${o.ban ? '<b class="ban">✕</b>' : ''}</${tag}>`;
};
function map(s) {
  const p = place(s.st, s.n, s.az), opt = { hit: s.hit, guess: s.guess, can: s.can };
  const azBox = (i, inner) => `<div class="az"><div class="ph"><b>가용 영역 ${Z[i]}</b>${s.st === 'spread' ? `<small>${p.az[i]}대 / 한도 ${LIMIT}대</small>` : ''}</div>${inner}</div>`;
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
  db: s => [['30대가 모두 뜬다', place(s.st, s.n, s.az).left === 0], ['랙 하나가 고장 나도 피해가 한 묶음 안에서 끝난다', s.st !== 'cluster']],
  ml: s => [['8대가 모두 뜬다', place(s.st, s.n, s.az).left === 0], ['서버끼리 지연이 가장 낮다', s.st === 'cluster']],
  pay: s => [['3대가 모두 뜬다', true], ['한 대씩 서로 다른 랙에 놓는다는 약속이 있다', s.st === 'spread']]
};
const WHY = {
  db: s => s.st === 'spread' ? `한 대씩 떼어 놓지만 가용 영역 ${s.az}개에 ${7 * s.az}대가 끝이에요.` : s.st === 'cluster' ? '30대가 다 떴어요. 그런데 가깝게 모으는 방식이라, 떼어 놓는다는 약속이 없어요.' : '10대씩 세 묶음이 됐어요. 묶음끼리는 랙을 함께 쓰지 않아요.',
  ml: s => s.st === 'cluster' ? '가용 영역 하나 안에 가깝게 모여 지연이 가장 낮아요.' : s.st === 'spread' && s.az === 1 ? '7대에서 멈췄고, 떨어뜨려 놓는 방식이라 지연도 낮지 않아요.' : '떨어뜨려 놓는 방식이에요. 다 떴지만 지연이 더 높아요.',
  pay: s => s.st === 'spread' ? '세 대가 저마다 다른 랙에 놓였어요. 랙 하나가 꺼져도 두 대는 살아요.' : s.st === 'part' ? '파티션 번호를 직접 정해 주지 않으면 고르게 나뉜다는 보장이 없어요. 그림은 한 파티션에 두 대가 놓인 경우예요.' : '가깝게 모으는 방식이라, 떼어 놓는다는 약속이 없어요.'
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
  A: { st: 'spread', title: '분산 배치 그룹 · 9대', zones: { a: '가용 영역 a', b: '가용 영역 b' }, rule: '가용 영역마다 7대까지다', ok: w => ['a', 'b'].every(z => w.filter(x => x === z).length <= LIMIT), no: '가용 영역 a에 7대가 넘어요.', yes: '두 가용 영역에 나뉘어 모두 떠요.' },
  B: { st: 'cluster', title: '클러스터 배치 그룹 · 8대', zones: { a: '가용 영역 a', b: '가용 영역 b' }, rule: '가용 영역 하나 안에만 만든다', ok: w => new Set(w).size === 1, no: '두 가용 영역에 걸쳐 있어요.', yes: '한 가용 영역에 모두 모였어요.' },
  C: { st: 'part', title: '파티션 배치 그룹 · 6대', zones: { r1: '랙 1', r2: '랙 2', r3: '랙 3', r4: '랙 4' }, rule: '파티션끼리 랙을 함께 쓰지 않는다', ok: w => ['r1', 'r2', 'r3', 'r4'].every(z => new Set(w.map((x, i) => x === z ? i < 3 : null).filter(x => x !== null)).size < 2), no: '파티션 1과 2가 한 랙을 함께 써요.', yes: '파티션마다 자기 랙만 써요.' }
};
const SHEET0 = { A: Array(9).fill('a'), B: ['a', 'a', 'a', 'a', 'a', 'b', 'b', 'b'], C: ['r1', 'r1', 'r2', 'r2', 'r3', 'r3'] };
const fixed = (s, k) => SHEET[k].ok(s.sh[k]);
const allFixed = s => Object.keys(SHEET).every(k => fixed(s, k));
const sheets = s => `<div class="shs">${Object.entries(SHEET).map(([k, S]) => { const ok = fixed(s, k); return `<div class="box sh"><h3>${S.title}</h3><div class="zs ${k}">${Object.entries(S.zones).map(([z, name]) => `<div class="zone" data-zone="${k}-${z}" role="button" tabindex="0" aria-label="${S.title}, ${name}"><small>${name}</small><div>${s.sh[k].map((x, i) => x === z ? `<button type="button" class="tok t${k === 'C' && i > 2 ? ' two' : ''}" data-tok="${k}-${i}" data-fk="t-${k}${i}" aria-pressed="false" aria-label="${k === 'C' ? `파티션 ${i < 3 ? 1 : 2}의 ` : ''}서버 ${i + 1}">${k === 'C' ? i < 3 ? 1 : 2 : ''}</button>` : '').join('')}</div></div>`).join('')}</div>${k === 'C' ? '<small>숫자는 파티션 번호예요.</small>' : ''}${cond(ok, S.rule)}<p class="${ok ? 'grn' : 'red'} st">${ok ? S.yes : S.no}</p></div>`; }).join('')}</div>`;

const BOARD = {
  eight: s => `<div class="box ctl">${pickN(s)}${pickAz(s, 3)}</div><div data-live="map" class="mapw">${map(s)}</div>`,
  part: s => `<div class="box ctl">${pickSt(s)}${s.st === 'spread' ? pickAz(s, 3) : ''}</div><div class="mapw">${map({ ...s, can: s.st === 'part' ? s.fired ? 'hit' : 'guess' : null, copies: s.st === 'part' })}</div>${s.st === 'part' ? lamps(s) : ''}${judge(s)}`,
  close: s => `<div class="box ctl">${pickSt(s)}${pickAz(s, 2)}</div><div class="mapw">${map(s)}</div><div class="box">${gauge(s)}</div>${judge(s)}`,
  few: s => `<div class="box ctl">${pickSt(s)}<small>${s.st === 'cluster' ? '' : '서버가 있는 랙을 누르면 전원이 나가요.'}</small></div><div class="mapw">${map({ ...s, can: s.st === 'cluster' ? null : 'hit' })}</div>${judge(s)}${s.hit ? `<p class="alive ${alive(s) > 1 ? 'grn' : 'red'}" role="status">결제 서버 3대 가운데 ${alive(s)}대가 살아 있어요.</p>` : ''}`,
  fix: s => s.free ? `<div class="box ctl">${pickSt(s)}${pickN(s)}${pickAz(s, 3)}</div><div data-live="map" class="mapw">${map({ ...s, can: s.st === 'cluster' ? null : 'hit' })}</div><div class="box">${gauge(s)}</div>` : sheets(s)
};
const note = (s, a, b, c, k) => ({ ...s, log: [...s.log, [a, b, c, k]] });
const ran = s => { const p = place(s.st, s.n, s.az); return note(s, `${s.n}대 · ${s.az}곳`, ST[s.st], p.left ? `${s.n - p.left}대만 뜨고 ${p.left}대는 안 뜸` : `${s.n}대가 모두 뜸`, p.left ? 'bad' : 'good'); };
const saw = s => s.saw ? { ...s, saw: { eight: s.saw.eight || (s.az === 1 && s.n > 7), all: s.saw.all || (s.az === 3 && s.n === 30) } } : s;

Lab({
  key: 'saa-03-rack.v1',
  steps: [{ id: 'eight', name: '안 뜨는 여덟 번째' }, { id: 'part', name: '묶음으로 떼어 놓기' }, { id: 'close', name: '가깝게 모으기' }, { id: 'few', name: '결제 서버 3대' }, { id: 'fix', name: '배치도 고치기' }],
  start: id => ({
    eight: { st: 'spread', n: 1, az: 1, saw: {}, log: [] },
    part: { need: 'db', st: 'spread', n: 30, az: 3, guess: {}, fired: false, hit: null, log: [] },
    close: { need: 'ml', st: 'part', n: 8, az: 1, refused: false, log: [] },
    few: { need: 'pay', st: 'cluster', n: 3, az: 1, hit: null, log: [] },
    fix: { sh: SHEET0, free: false, st: 'part', n: 30, az: 3, hit: null, log: [] }
  }[id]),
  reached: (id, s) => ({ eight: () => s.saw.eight && s.saw.all, part: () => s.st === 'part' && s.fired, close: () => passed(s) && s.refused, few: () => passed(s) && !!s.hit, fix: () => s.free || allFixed(s) }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    st(s, st) {
      if (st === s.st) return null;
      const n = { ...s, st, hit: null, az: st === 'cluster' || (s.need === 'db' && st === 'part') ? 1 : s.az }; if ('guess' in s) { n.guess = {}; n.fired = false; }
      return s.need ? note(n, '방식 바꿈', ST[st], WHY[s.need](n), passed(n) ? 'good' : 'bad') : ran(n);
    },
    az(s, v) {
      const az = +v.slice(1); if (az === s.az) return null;
      if (s.st === 'cluster') return note({ ...s, refused: true }, '가용 영역 추가', '클러스터', '켜지지 않음 · 클러스터 배치 그룹은 가용 영역 하나 안에만 만들 수 있음', 'bad');
      return saw(ran({ ...s, az, hit: null }));
    },
    guess: (s, k) => ({ ...s, guess: { ...s.guess, [k]: !s.guess[k] } }),
    fire: s => note({ ...s, fired: true, hit: 'p10', right: Object.keys(s.guess).filter(k => s.guess[k]).join() === 'p10' }, '새벽 3시', '랙 3', '전원이 나가 파티션 2의 서버 5대가 꺼짐', 'bad'),
    hit: (s, k) => { const n = { ...s, hit: s.hit === k ? null : k, guess: {} }; return n.hit ? note(n, '랙 고장', ST[s.st], `떠 있던 ${up(n)}대 가운데 ${alive(n)}대가 살아 있음`, '') : n; },
    free: s => ({ ...s, free: true })
  },
  slide: { n: (s, n) => ({ ...s, n, hit: null }) },
  slideEnd: { n: (s, n) => n === s.n ? null : saw(ran({ ...s, n, hit: null })) },
  drop(s, tok, zone) {
    const [k, i] = tok.split('-'), [k2, z] = zone.split('-'); if (k !== k2 || s.sh[k][i] === z) return null;
    const w = s.sh[k].map((x, j) => j === +i ? z : x), n = { ...s, sh: { ...s.sh, [k]: w } };
    return note(n, '서버 옮김', ST[SHEET[k].st], `${SHEET[k].zones[z]}로 옮김 · ${fixed(n, k) ? SHEET[k].yes : SHEET[k].no}`, fixed(n, k) ? 'good' : '');
  },
  play: {},
  view: (id, s) => ({
    eight() {
      const a = s.saw.eight, b = s.saw.all, ok = a && b;
      return { ctx: '온라인 강의 회사 · 수강 기록 DB', title: ok ? '가용 영역을 다 켜도 21대예요' : a ? '여덟 번째에서 멈췄어요' : '여덟 번째 서버부터 안 떠요',
        text: ok ? coach('<b>분산 배치 그룹</b>은 서버를 한 대씩 서로 다른 랙에 놓아요. 그 대신 가용 영역마다 <b>7대까지</b>예요. 가용 영역이 셋이면 21대라서 30대는 들어가지 않아요.', 'good') : a ? coach('랙이 남아 있어도 안 떠요. 분산 방식은 가용 영역마다 7대까지라는 규칙이 있어요. 가용 영역을 더 켜고 30대까지 늘려 보세요.') : quote('“수강 기록 DB를 서버 30대에 나눠 담으려고요. 한꺼번에 고장 나면 안 되니 ‘분산’으로 띄웠는데, 여덟 번째부터 안 떠요.”') + coach('<b>랙</b>은 서버를 꽂는 선반 한 줄이에요. 전원과 네트워크를 함께 써서, 랙이 고장 나면 꽂힌 서버가 함께 꺼져요. <b>분산</b>은 서버를 한 대씩 서로 다른 랙에 놓아 달라는 설정이에요. 대수 손잡이를 끌어 보세요.', 'sunk'),
        goals: [['가용 영역 1개에서 7대를 넘겨 보기', a], ['가용 영역 3개에서 30대로 늘려 보기', b]], hint: '놓을 랙은 AWS가 골라요. 우리는 방식과 대수를 정해요.', tips: ['대수 손잡이를 오른쪽 끝까지 끌어 보세요. 손잡이를 누른 뒤 방향키로도 움직여요.', '가용 영역을 3개로 바꾸고 대수를 30대로 두세요.'] };
    },
    part() {
      if (s.st !== 'part') return { ctx: '분산으로는 30대를 다 띄울 수 없었어요.', title: '30대를 다른 방식으로 놓아 봐요', text: coach('서버를 어떻게 놓을지 정하는 설정을 <b>배치 그룹</b>이라고 해요. 방식은 셋이에요. 두 조건이 모두 ✓가 되는 방식을 찾아보세요.'), goals: [['30대를 다 띄우면서 고장이 번지는 범위 좁히기', false], ['랙 하나의 전원이 나가면 어떻게 되는지 보기', false]], hint: '방식을 바꾸면 서버가 다시 놓여요.', tips: ['셋 다 눌러 보고 두 줄을 견줘 보세요.', '“파티션”을 눌러 보세요.'] };
      const hit = Object.keys(s.guess).filter(k => s.guess[k]);
      if (!s.fired) return { ctx: '30대가 세 묶음으로 나뉘었어요.', title: '랙 3의 전원이 나가면?', text: coach('<b>파티션</b>은 서버 묶음이에요. 파티션마다 자기 랙을 따로 써요. DB는 같은 기록을 파티션마다 한 벌씩, 모두 세 벌(사본) 갖고 있어요.') + coach('함께 꺼질 서버가 있는 랙을 그림에서 <b>모두</b> 짚어 보세요. 한 번 틀려 봐도 좋아요.', 'sunk'), cta: [hit.length ? `랙 ${hit.length}개라고 예상하고 전원 끄기` : '먼저 꺼질 랙을 짚어 보세요', hit.length ? 'fire' : ''], hint: '서버 안의 A, B는 그 서버가 담은 기록 조각이에요.' };
      return { title: '꺼진 서버가 모두 한 묶음 안에 있어요', text: fb(s.right, s.right ? '예상이 맞았어요.' : '예상과 달랐어요 — 괜찮아요!') + coach('랙 3에 꽂힌 5대만 꺼졌고, 모두 파티션 2의 서버예요. 다른 파티션은 다른 랙을 쓰니까 멀쩡하고, 같은 기록의 사본이 두 벌 남았어요.', 'good') + coach('다른 랙도 눌러서 꺼 보세요. 어느 랙이 꺼져도 사본 둘은 살아 있어요.') + coach('파티션 셋에 랙이 둘씩이라는 것은 이 그림의 가정이에요. 파티션은 가용 영역마다 7개까지 만들 수 있어요.', 'sunk') };
    },
    close() {
      const ok = passed(s) && s.refused;
      return { ctx: 'DB 30대는 묶음으로 떼어 놓았어요.', title: ok ? '가까이 두려면 한 가용 영역 안에' : passed(s) ? '지연이 가장 낮아졌어요' : '이번에는 서로 바짝 붙어야 해요',
        text: ok ? coach('<b>클러스터 배치 그룹</b>은 서버를 가용 영역 하나 안에 가깝게 모아요. 그래서 가용 영역을 더 켤 수 없어요.', 'good') + coach('떼어 놓는다는 약속은 없어요. 고장에 대비하는 방식이 아니라 <b>빠르게 주고받는</b> 방식이에요.', 'sunk') : passed(s) ? coach('이 상태에서 가용 영역을 하나 더 켜 보세요.') : quote('“추천 모델을 학습시키는 서버 8대예요. 서로 쉴 새 없이 자료를 주고받아요. 지연이 가장 낮아야 해요.”') + coach('<b>지연</b>은 보낸 자료가 도착할 때까지 걸리는 시간이에요. 방식을 바꿔 가며 두 서버 사이를 오가는 공을 보세요. 길이 짧을수록 빨리 오가요.', 'sunk'),
        goals: [['지연이 가장 낮은 방식 찾기', passed(s)], ['그 방식에서 가용 영역 하나 더 켜 보기', s.refused]], hint: '떨어뜨릴수록 고장에는 강하고, 주고받는 길은 멀어져요.', tips: ['세 방식을 모두 눌러 보고 공의 빠르기를 견줘 보세요.', '“클러스터”를 고른 뒤 가용 영역 “2개”를 눌러 보세요.'] };
    },
    few() {
      const ok = passed(s) && s.hit;
      return { ctx: '대수가 많으면 파티션, 가까워야 하면 클러스터였어요.', title: ok ? '30대에는 틀렸던 답이 여기서는 맞아요' : '결제 서버는 3대뿐이에요',
        text: ok ? coach('<b>분산</b>은 한 대마다 다른 랙에 놓는다고 약속해요. 7대 한도도 3대에는 문제가 안 돼요.', 'good') + coach('시험에서는 “지연이 가장 낮게”는 클러스터, “분산 DB를 랙 묶음으로 분리”는 파티션, “소수의 중요한 서버를 하나씩 분리”는 분산이에요.', 'exam') : quote('“결제 서버 3대예요. 한 대가 꺼져도 나머지 둘은 꼭 살아 있어야 해요.”') + coach('방식을 고르고, 서버가 있는 랙을 눌러 전원을 꺼 보세요.'),
        goals: [['한 대씩 떼어 놓는 방식 찾기', passed(s)], ['그 방식에서 랙 하나 꺼 보기', !!ok]], hint: '30대일 때와 조건이 어떻게 다른지 보세요.', tips: ['파티션은 묶음끼리만 떼어 놓아요. 한 묶음 안의 서버는 같은 랙에 놓일 수 있어요.', '“분산”을 고르고 서버가 있는 랙을 누르세요.'] };
    },
    fix() {
      const n = Object.keys(SHEET).filter(k => fixed(s, k)).length;
      if (s.free) return { title: '마음껏 놓아 보세요', text: coach('방식, 대수, 가용 영역을 바꿔 보고 랙도 꺼 보세요.') + coach('다음 실습은 <b>“아침마다 20분을 기다리는 서버”</b>예요. 휴대폰으로도 할 수 있어요.', 'sunk'), hint: '클러스터에서는 가용 영역이 하나로 돌아가요.' };
      return { title: n === 3 ? '석 장 모두 고쳤어요' : '동료의 배치도를 고쳐 주세요', text: n === 3 ? coach('분산은 <b>가용 영역마다 7대</b>, 클러스터는 <b>가용 영역 하나</b>, 파티션은 <b>묶음마다 자기 랙</b>. 셋의 약속이 서로 달라요.', 'good') : coach('석 장 모두 한 군데씩 틀렸어요. 서버를 끌어서 맞는 곳으로 옮겨 주세요. 서버를 누른 뒤 놓을 곳을 눌러도 돼요.'),
        goals: Object.entries(SHEET).map(([k, S]) => [S.title, fixed(s, k)]), cta: n === 3 ? ['마음대로 놓아 보기', 'free'] : undefined, wait: `배치도를 고쳐 보세요 (${n}/3)`, hint: '실제로는 놓을 랙을 우리가 고르지 못해요. 여기서는 그림을 고치는 연습이에요.', tips: ['그림마다 아래에 적힌 약속을 읽고, 어긴 서버를 찾으세요.', '분산은 2대를 b로, 클러스터는 한쪽으로 모두, 파티션은 랙 2에 있는 서버 하나를 랙 4로 옮기세요.'] };
    }
  }[id]()),
  notes: [
    { t: '랙', b: '서버를 꽂는 선반 한 줄이에요. 전원과 네트워크를 함께 써서 랙이 고장 나면 그 안의 서버가 함께 꺼져요.' },
    { t: '분산 배치 그룹', on: 'eight', b: '한 대마다 다른 랙에 놓아요. 가용 영역마다 실행 중인 서버 7대까지이고, 여러 가용 영역에 걸칠 수 있어요.' },
    { t: '파티션 배치 그룹', on: 'part', b: '서버를 묶음(파티션)으로 나누고, 묶음끼리 랙을 함께 쓰지 않아요. 가용 영역마다 파티션 7개까지이고, 서버 수는 계정 한도까지예요.' },
    { t: '클러스터 배치 그룹', on: 'close', b: '가용 영역 하나 안에 가깝게 모아서 지연을 낮춰요. 여러 가용 영역에 걸칠 수 없어요.' },
    { t: '몇 대를 얼마나 떼어 놓나', on: 'few', b: '소수를 한 대씩 확실히 → 분산. 많은 서버를 묶음으로 → 파티션. 떼지 말고 가깝게 → 클러스터.' },
    { t: '이 모형의 단순화', b: '가용 영역마다 랙 8개, 파티션 3개에 랙 2개씩, 랙마다 5대는 그림의 가정이에요. 두 서버 사이의 길과 공의 빠르기는 재어 본 값이 아니라 크고 작음만 보여 줘요. 배치 그룹은 요금을 따로 받지 않아요.' }
  ]
});
