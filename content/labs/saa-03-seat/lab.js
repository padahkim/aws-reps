/* 실습 ③ 할인과 자리. 요금은 가상 값: 서버 1대 1시간에 온디맨드 100원, 1년 약정 60원, 빈 용량 예약 100원(온디맨드와 같은 값).
   행사 날 a 에 남는 자리가 없다는 것은 이 실습의 가정이다. */
const AZ = { a: '가용 영역 a', b: '가용 영역 b' };
const COMMIT = { none: '약정 없음', reg: '리전 RI', zone: '영역 RI' };
/** 숫자처럼 생긴 열쇠는 작은 수부터 늘어서므로 앞에 d 를 붙인다. */
const DAYS = { d30: '30일 전', d7: '7일 전', d1: '하루 전', d0: '행사 날' };
/** 행사까지 남은 날에 따라 다른 고객이 쓰는 칸 수 (가용 영역마다 20칸, 평소 우리 서버 4대는 a 에 있다) */
const busy = (z, left) => z === 'a' ? (left >= 5 ? 10 : left >= 1 ? 14 : 16) : left >= 5 ? 12 : 13;
const BUDGET = 200000;

/** 칸 20개. parts = [[종류, 개수], …], 남는 칸은 빈칸. pick 이 있으면 빈칸을 짚을 수 있다. */
function zone(z, parts, o = {}) {
  const list = parts.flatMap(([k, n]) => Array(Math.max(0, n)).fill(k)); while (list.length < 20) list.push('free');
  const T = { us: '우리', oth: '남', res: '예약', free: '' };
  return `<div class="az" data-live="az-${z}"><div class="ph"><b>${AZ[z]}</b><small>${o.note || ''}</small></div><div class="seats">${list.map((k, i) => o.pick && k === 'free' ? `<button type="button" data-do="pick" data-v="${i}" data-fk="s${i}" class="free" aria-label="빈칸 ${i - 13}" aria-pressed="${!!o.pick[i]}">${o.pick[i] ? '우리 몫?' : ''}</button>` : `<i class="${k}${o.was && o.was[i] ? ' was' : ''}">${T[k.split(' ')[0]]}</i>`).join('')}</div>
    ${o.idle ? `<p class="idle">${o.idle}</p>` : ''}${o.wait ? `<p class="wait"><span>${'<i></i>'.repeat(o.wait)}</span><b>${o.wait}대가 못 떴어요</b></p>` : ''}</div>`;
}
const legend = '<p class="leg"><i class="us"></i>우리 서버 <i class="res"></i>우리가 예약한 빈자리 <i class="oth"></i>다른 고객 <i class="free"></i>빈칸</p>';
const paper = (t, s, on) => `<div class="pp ${on ? '' : 'off'}"><b>${t}</b><small>${s}</small></div>`;

/* ── hold: 예약을 거는 날과 가용 영역 ── */
function hold(s) {
  const can = 20 - busy(s.az, +s.r) - (s.az === 'a' ? 4 : 0) >= 6, left = s.left, held = can && (s.going || s.run), gone = s.r - left;
  const waste = held ? 6 * 24 * 100 * gone : 0, up = s.run && held && s.az === 'a';
  return { can, held, left, waste, up, seat: s.run ? up : null, cheap: s.run ? waste <= BUDGET : null };
}
/* ── both, flip, say: 약정과 용량 예약을 맞추고 무슨 일이 생기는지 본다.
   year 와 three 는 시간을 흘려 보고(play.case), any 는 6대가 뜬 곳을 손으로 a 와 b 로 옮겨 본다 ── */
const CASE = {
  year: {
    name: '1년 내내 a에서', n: 10,
    conds: (c, r) => [['1년 내내 할인이 붙는다', c !== 'none'], ['다시 켜는 날에도 a에 자리가 있다', r || c === 'zone'], ['빈자리에 내는 돈이 없다', true]],
    bill: (c, r) => [['약정 요금', c === 'none' ? 0 : 600, 'v'], ['온디맨드 요금', c === 'none' ? 1000 : 0, 'b'], ['쓰지 않은 예약', 0, 'r']], unit: '10대의 1시간 청구서', max: 1000,
    why: (c, r) => c === 'none' ? r ? '자리는 잡혔어요. 그런데 용량 예약에는 할인이 없어서 1년 내내 온디맨드 값을 내요.' : '할인도 자리도 없어요.' : c === 'reg' ? r ? '리전 RI가 요금을 깎고, 용량 예약이 a의 자리를 잡았어요. 예약한 자리에 서버가 들어가 있어서 빈자리 요금도 없어요.' : '요금은 깎였지만, 점검하고 다시 켜는 날 6대가 못 떴어요.' : '영역 RI 하나가 요금도 깎고 a의 자리도 잡았어요.'
  },
  three: {
    name: '사흘만 a에서', n: 6,
    conds: (c, r) => [['행사 사흘 동안 a에 자리가 꼭 있다', r || c === 'zone'], ['행사 뒤에 남는 요금이 없다', c === 'none']],
    bill: (c, r) => [['행사 사흘의 요금', c !== 'none' ? 25920 : r ? 43200 : 0, 'b'], ['그 뒤 362일의 약정 요금', c === 'none' ? 0 : 3127680, 'r']], unit: '6대의 1년 청구서', max: 3200000,
    why: (c, r) => c === 'none' ? r ? '사흘 동안 자리를 잡고, 끝난 뒤 예약을 취소했어요. 용량 예약에는 1년 약정이 없어요.' : '약정은 없지만 행사 날 6대가 못 떴어요.' : (r || c === 'zone' ? '자리는 잡혔어요. 하지만' : '행사 날 6대가 못 떴어요. 게다가') + ' 행사가 끝난 뒤에도 362일 동안 약정 요금이 나와요.'
  },
  any: {
    name: '어디서든, 할인만', n: 6, hand: true,
    // 본 날까지만 판단한다: 한 날이라도 어기면 ✕, 두 날을 다 보고 지켰으면 ✓
    conds(c, r, s) { const seen = ['a', 'b'].filter(d => s.days[d]), all = f => seen.some(d => !f(d)) ? false : seen.length > 1 ? true : null; return [['a에서 뜬 날도 b에서 뜬 날도 할인이 붙는다', all(d => cut(c, d))], ['쓰지 않는 것에 내는 돈이 없다', all(d => !spare(c, r, d))]]; },
    bill: (c, r, s) => [['약정 요금', c === 'none' ? 0 : 360, 'v'], ['온디맨드 요금', cut(c, s.at) ? 0 : 600, c === 'zone' ? 'r' : 'b'], ['쓰지 않은 예약 (a의 빈자리)', r && s.at === 'b' ? 600 : 0, 'r']], unit: '6대의 1시간 청구서', max: 1200,
    why(c, r, s) {
      if (!s.days.b) return c === 'none' ? '할인이 없어서 온디맨드 값을 그대로 내요. b에서 뜬 날도 보세요.' : 'a에서 뜬 날은 할인이 붙었어요. 6대를 b로 옮겨 보세요.';
      return c === 'zone' ? '영역 RI는 a에서만 깎아 줘요. b에서 뜬 날은 약정 요금도 내고 온디맨드 요금도 냈어요.' : c === 'reg' ? r ? 'b에서 뜬 날, 할인은 돌고 있는 서버에 먼저 붙었어요. a의 빈 예약은 온디맨드 값을 그대로 냈어요.' : s.days.a ? '리전 RI는 a에서도 b에서도 깎아 줘요. 자리를 잡지 않으니 빈자리 요금도 없어요.' : 'b에서 뜬 날도 할인이 붙었어요. a에서 뜬 날도 보세요.' : r ? '할인은 없고, b에서 뜬 날 a의 빈 예약 요금까지 냈어요.' : '빈자리 요금은 없지만 1년 내내 온디맨드 값을 내요.';
    }
  }
};
/** any: 그날 할인이 붙나, 쓰지 않는 것에 돈이 나가나 */
const cut = (c, day) => c === 'reg' || (c === 'zone' && day === 'a');
const spare = (c, r, day) => day === 'b' && (r || c === 'zone');
const ran = s => s.run || CASE[s.need].hand;
const conds = s => ran(s) ? CASE[s.need].conds(s.c, s.cr, s) : CASE[s.need].conds(s.c, s.cr, s).map(x => [x[0], null]);
const pass = s => conds(s).every(x => x[1] === true);
const failed = s => conds(s).some(x => x[1] === false);
const step = (n, t, on, ok, say) => `<li class="${!on ? '' : ok ? 'y' : 'n'}"><b>${n}</b><span>${t}${on ? `<small>${say}</small>` : ''}</span></li>`;
/** 그 순간의 그림. t 는 0(시작 전)~1(끝) */
function caseMap(s) {
  const seat = s.cr || s.c === 'zone', off = s.c !== 'none', us = off ? 'us dc' : 'us', t = s.run ? 1 : s.t || 0;
  if (s.need === 'any') {
    const a = s.at === 'a', mine = cut(s.c, s.at) ? 'us dc' : 'us';
    return zone('a', [['us', 4], [a ? mine + ' new' : 'res', a || seat ? 6 : 0], ['oth', 10]], { note: a ? '오늘은 6대가 여기에 떴어요' : '오늘은 여기에 안 떴어요', idle: a ? '' : s.c === 'zone' ? '영역 RI가 여기 묶여 있는데 깎아 줄 서버가 없어요' : seat ? '예약한 6자리가 빈 채로 요금이 나가요' : '' }) +
      zone('b', [[mine + ' new', a ? 0 : 6], ['oth', 12]], { note: a ? '' : '오늘은 6대가 여기에 떴어요', idle: !a && off && !cut(s.c, 'b') ? '할인이 떨어졌어요. 온디맨드 값이 나가요' : '' });
  }
  const come = Math.round(6 * Math.max(0, Math.min(1, (t - .38) / .28)));
  if (s.need === 'year') {
    const stop = t >= .2, back = t >= .78, fail = back && !seat;
    return zone('a', !stop || (back && seat) ? [[us, 10], ['oth', 10]] : [[us, 4], ['res', seat ? 6 : 0], ['oth', seat ? 10 : 10 + come]], { note: !stop ? '10대가 여기서 돌아요' : back ? '다시 켜는 날' : '점검하느라 6대를 껐어요', wait: fail ? 6 : 0 }) +
      `<ol class="az evs" data-live="ev">${step(1, '점검하느라 6대를 꺼요', stop, true, seat ? '나온 6자리는 우리 몫으로 남아 있어요' : '나온 6자리는 그냥 빈칸이 돼요')}${step(2, '다른 고객이 서버를 띄우러 와요', t >= .38, seat, seat ? '우리 몫의 자리에는 못 들어와요' : '빈칸 6개에 들어왔어요')}${step(3, '점검이 끝나 6대를 다시 켜요', back, seat, seat ? '모두 켜져서 다시 10대예요' : '자리가 없어서 6대가 못 떴어요')}</ol>`;
  }
  const day = t >= .3, over = t >= .5, full = day && !seat, n = Math.round(6 * Math.min(1, t / .25));
  const rest = Math.max(0, (t - .5) / .5), d = Math.round(362 * rest);
  return zone('a', full || !day ? [['us', 4], ['res', seat ? 6 : 0], ['oth', seat ? 10 : 10 + n]] : over ? [['us', 4], ['oth', 10]] : [['us', 4], [us, 6], ['oth', 10]], { note: !day ? '행사를 앞두고 있어요' : over ? '행사가 끝난 뒤' : '행사 사흘', wait: full ? 6 : 0, idle: over && off ? '약정 6대분이 남았는데 깎아 줄 서버가 없어요' : '' }) +
    `<div class="az" data-live="ev"><ol class="evs">${step(1, '행사 날, a에 6대를 더 띄워요', day, seat, seat ? '잡아 둔 자리에 떴어요' : '자리가 없어서 못 떴어요')}${step(2, '사흘이 지나 행사가 끝나요', over, true, seat ? s.cr ? '6대를 끄고 용량 예약도 취소했어요' : '6대를 껐어요' : '띄운 서버가 없었어요')}${step(3, '그 뒤 362일이 흘러요', rest > 0, !off, off ? `${d}일째 · 쓰는 서버 없이 약정 요금` : `${d}일째 · 내는 돈 없음`)}</ol>
    <div class="yb" role="img" aria-label="1년 가운데 행사는 사흘"><i style="width:${Math.min(1, Math.max(0, (t - .3) / .2)) * 4}%"></i><u class="${off ? 'w' : ''}" style="width:${rest * 96}%"></u></div></div>`;
}
/** three 의 청구서는 날이 지나는 만큼 쌓인다 */
const grow = (s, i) => s.run || s.need !== 'three' ? 1 : i ? Math.max(0, (s.t - .5) / .5) : Math.max(0, Math.min(1, (s.t - .3) / .2));
const SEND = { year: '점검하고 다시 켜기', three: '행사 치르고 1년 보내기' };
function caseBoard(s) {
  const C = CASE[s.need], col = { v: 'var(--vio)', b: 'var(--blue)', r: '#b3261e' }, on = ran(s) || (s.go && s.need === 'three'), why = ran(s) && (pass(s) || failed(s) || C.hand);
  return `<div class="box ctl">${s.all ? `<div><small>상황</small>${seg(['need', '상황'], { year: '1년 내내 a에서', three: '사흘만', any: '어디서든' }, s.need)}</div>` : ''}<div><small>할인 약정 (1년)</small>${seg(['commit', '할인 약정'], COMMIT, s.c)}</div><div><small>용량 예약 (a에 ${C.n}대)</small>${seg(['cr', '용량 예약'], { off: '끔', on: '켬' }, s.cr ? 'on' : 'off', s.c === 'zone')}</div>${C.hand ? `<div class="hand"><small>오늘 6대가 뜬 곳</small>${seg(['at', '오늘 6대가 뜬 곳'], { a: 'a', b: 'b' }, s.at)}</div>` : `<button type="button" class="btn go" data-play="case" data-fk="case">${SEND[s.need]}</button>`}</div>
    ${s.c === 'zone' ? '<p class="lock">영역 RI에는 a의 자리가 이미 들어 있어서 용량 예약 스위치를 잠갔어요. 영역 RI의 할인은 용량 예약에는 적용되지 않아요.</p>' : ''}
    <div class="azs">${caseMap(s)}</div><p class="leg"><i class="us dc"></i>약정 할인이 붙은 서버 ${legend.slice(legend.indexOf('<i'))}
    <div class="two"><div class="box cs"><h3>조건</h3>${conds(s).map(x => cond(x[1], x[0])).join('')}<p class="why ${!why ? 'mut' : pass(s) ? 'grn' : failed(s) ? 'red' : ''}">${why ? C.why(s.c, s.cr, s) : s.go ? '지켜보세요…' : '스위치를 맞추고 보내 보면 결과가 나와요.'}</p></div>
    <div class="box bill" data-live="cb"><h3>${C.hand ? `${s.at}에서 뜬 날, ` : ''}${C.unit} <small>가상 요금</small></h3>${C.bill(s.c, s.cr, s).map((b, i) => on ? line(b[0], b[1] * grow(s, i), C.max, col[b[2]], b[2] === 'r' && b[1] * grow(s, i) > 0) : `<div class="ln mut"><span>${b[0]}</span><b>?</b><i></i></div>`).join('')}</div></div>`;
}
const tell = s => { const ok = pass(s); return { ...s, seen: ok ? { ...s.seen, [s.need + '-' + s.c]: true } : s.seen, log: [...s.log, [CASE[s.need].name, COMMIT[s.c] + (s.cr ? ' + 예약' : ''), CASE[s.need].why(s.c, s.cr, s), ok ? 'good' : failed(s) ? 'bad' : '']] }; };
/** 스위치를 바꾸면 처음으로 돌아간다. any 는 지금 보고 있는 날부터 다시 본다. */
const reset = (s, o) => { const n = { ...s, run: false, go: false, t: 0, ...o }; n.days = { [n.at]: true }; return CASE[n.need].hand ? tell(n) : n; };

const BOARD = {
  full(s) {
    const t = s.t, oth = 10 + Math.round(6 * t), done = s.run;
    return `<div class="pps">${paper('1년 할인 약정 · 리전 RI', 'm5.xlarge 10대분, 서울 리전', true)}${paper('수강 신청 날', done ? '지금 오전 9시. 모두가 서버를 늘리는 중' : s.going ? '다른 고객도 서버를 늘리는 중…' : '곧 오전 9시. 4대가 돌고 있어요', true)}</div>
      <div class="azs">${zone('a', [['us', 4], ['oth', oth]], { note: '수강 DB가 여기 있어요', pick: !done && !s.going ? s.pick : null, was: s.pick, wait: done ? 6 : 0 })}${zone('b', [['oth', 12 + Math.round(t)]], { note: '우리 서버는 DB 곁인 a에 떠야 해요' })}</div>${legend}
      ${done ? `<div class="err" role="status"><code>InsufficientInstanceCapacity</code><span>지금 이 가용 영역에 빌려줄 서버가 모자라다는 오류예요.</span></div>` : ''}
      <div class="box cs in">${cond(done ? true : null, '할인: 뜬 서버의 요금이 깎인다')}${cond(done ? false : null, '자리: 필요한 10대가 모두 뜬다')}</div>`;
  },
  hold(s) {
    const h = hold(s), idle = !s.going && !s.run, res = h.held ? 6 : 0;
    const a = [['us', h.up ? 10 : 4], ['res', s.az === 'a' && !h.up ? res : 0], ['oth', Math.min(busy('a', h.left), s.az === 'a' ? 16 - res : 16)]];
    return `<div class="box ctl"><div><small>예약을 거는 날</small>${seg(['day', '예약을 거는 날'], DAYS, 'd' + s.r)}</div><div><small>6대를 예약할 가용 영역</small>${seg(['az', '예약할 가용 영역'], { a: 'a', b: 'b' }, s.az)}</div><button type="button" class="btn go" data-play="go" data-fk="go">${s.run ? '다시 보내 보기' : '행사 날까지 보내기'}</button></div>
      <div class="cal" data-live="cal" style="--n:31">${Array.from({ length: 31 }, (_, i) => { const d = 30 - i; return `<i class="${d === 0 ? 'ev' : ''}${h.held && d <= +s.r && d > h.left ? ' w' : ''}${d === Math.round(h.left) && !idle ? ' now' : ''}${d === +s.r ? ' st' : ''}"></i>`; }).join('')}<span>30일 전</span><b>${s.run || h.left === 0 ? '행사 날' : `행사 ${Math.ceil(h.left)}일 전`}</b></div>
      <div class="azs">${zone('a', a, { note: '10대가 여기에 떠야 해요', wait: s.run && !h.up ? 6 : 0 })}${zone('b', [['res', s.az === 'b' ? res : 0], ['oth', busy('b', h.left)]], { note: s.az === 'b' && s.run ? '예약한 6자리가 비어 있어요' : '' })}</div>${legend}
      <div class="two"><div class="box cs"><h3>조건</h3>${cond(h.seat, '행사 날 a에서 10대가 모두 뜬다')}${cond(h.cheap, '빈자리에 낸 돈이 20만 원을 넘지 않는다')}${s.run ? `<p class="why ${h.seat && h.cheap ? 'grn' : 'red'}">${holdSay(s)}</p>` : ''}</div>
      <div class="box bill" data-live="hb"><h3>기다리는 동안의 청구서 <small>가상 요금</small></h3>${line('쓰지 않은 예약 (빈 6자리)', h.waste, 432000, '#b3261e', h.waste > 0)}<small>6대 × 24시간 × 100원 × 비어 있던 날수. 온디맨드와 같은 값이에요.</small></div></div>`;
  },
  both: caseBoard, flip: caseBoard, say: caseBoard
};
function holdSay(s) {
  const h = hold(s);
  if (!h.can) return s.r === '0' ? '행사 날에는 이미 자리가 없어서 예약부터 실패했어요.' : 'a에 2자리밖에 안 남아서 6자리 예약을 만들지 못했어요.';
  if (s.az === 'b') return '예약은 b의 자리만 잡았어요. a에서는 여전히 못 떴' + (h.waste ? '고, b의 빈자리에는 요금이 나왔어요.' : '어요.');
  return h.cheap ? '잡아 둔 6자리에 그대로 떴어요. 기다린 7일의 빈자리 요금은 냈어요.' : '떴어요. 그런데 한 달 내내 빈자리 요금을 냈어요.';
}
const CASE_START = (need, c, cr, o) => ({ need, c, cr, run: false, go: false, t: 0, at: 'a', days: { a: true }, seen: {}, log: [], ...o });

Lab({
  key: 'saa-03-seat.v1',
  steps: [{ id: 'full', name: '안 뜨는 6대' }, { id: 'hold', name: '자리 잡아 두기' }, { id: 'both', name: '할인도 자리도' }, { id: 'flip', name: '바뀐 요구 둘' }, { id: 'say', name: '내 말로 답하기' }],
  start: id => ({
    full: { pick: {}, t: 0, run: false, log: [['작년', '회사', 'm5.xlarge 10대분의 1년 약정(리전 RI)을 삼'], ['평소', 'EC2', '가용 영역 a에서 4대가 돎']] },
    hold: { r: '30', az: 'b', left: 30, run: false, going: false, log: [] },
    both: CASE_START('year', 'none', false),
    flip: CASE_START('three', 'reg', true, { log: [['방금', '리전 RI + 예약', '“1년 내내, 자리도 할인도”를 통과한 상태']] }),
    say: CASE_START('year', 'reg', false, { all: true, text: '', open: false, marks: {} })
  }[id]),
  reached: (id, s) => ({
    full: () => s.run, hold: () => { const h = hold(s); return s.run && h.seat && h.cheap; },
    both: () => s.seen['year-reg'] && s.seen['year-zone'], flip: () => s.need === 'any' && pass(s), say: () => s.open
  }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    ...sayAct,
    pick: (s, i) => ({ ...s, pick: { ...s.pick, [i]: !s.pick[i] } }),
    day(s, d) { const r = d.slice(1); return r === s.r && !s.run ? null : { ...s, r, left: +r, run: false }; },
    az: (s, az) => az === s.az && !s.run ? null : { ...s, az, left: +s.r, run: false },
    commit: (s, c) => c === s.c ? null : reset(s, { c, cr: c === 'zone' ? false : s.cr }),
    cr: (s, v) => (v === 'on') === s.cr ? null : reset(s, { cr: v === 'on' }),
    at: (s, at) => at === s.at ? null : tell({ ...s, at, days: { ...s.days, [at]: true } }),
    need: (s, need) => need === s.need ? null : reset(s, { need, at: 'a' }),
    turn: s => ({ ...s, need: 'any', c: 'none', cr: true, run: false, t: 0, at: 'a', days: { a: true }, log: [...s.log, ['오늘', '변환팀', '“어디서 떠도 되고, 1년 내내 요금만 줄여 주세요”']] })
  },
  slide: {}, drop: () => null,
  play: {
    case: { ms: s => s.need === 'three' ? 4200 : 3600, at: (s, t) => ({ ...s, run: false, go: true, t }), end: s => tell({ ...s, run: true, go: false, t: 1 }) },
    launch: {
      ms: 1700, at: (s, t) => ({ ...s, going: true, t }),
      end: s => ({ ...s, t: 1, run: true, log: [...s.log, ['오전 9시', '다른 고객', '가용 영역 a의 빈칸 6개에 서버를 띄움'], ['오전 9시', 'EC2', '6대 더 띄우기 실패 · InsufficientInstanceCapacity', 'bad'], ['오전 9시', '청구서', '돌고 있는 4대에는 약정 할인이 붙음', 'good']] })
    },
    go: {
      ms: 1900, at: (s, t) => ({ ...s, run: false, going: true, left: s.r * (1 - t) }),
      end(s) {
        const n = { ...s, run: true, going: false, left: 0 }, h = hold(n), z = AZ[s.az];
        return { ...n, log: [...s.log, [DAYS['d' + s.r], '용량 예약', h.can ? `${z}에 6자리를 잡음` : `${z}에 자리가 모자라 예약을 만들지 못함`, h.can ? '' : 'bad'], ...(h.waste ? [['기다린 ' + s.r + '일', '청구서', `쓰지 않은 예약 ${won(h.waste)}`, h.cheap ? '' : 'bad']] : []), ['행사 날', 'EC2', h.up ? 'a에서 6대가 더 떠서 10대가 됨' : 'a에서 6대 더 띄우기 실패', h.up ? 'good' : 'bad']] };
      }
    }
  },
  view: (id, s) => ({
    full() {
      if (!s.run) { const n = Object.values(s.pick).filter(Boolean).length; return { ctx: '온라인 강의 회사 · 수강 신청 날 아침', title: '10대분 약정이 있으니 자리도 있겠죠?', text: quote('“오늘은 10대로 늘려야 해요. 10대분 1년 약정을 사 뒀으니 걱정 없죠?”') + coach('<b>가용 영역</b>은 한 리전 안에서 서로 떨어져 있는 데이터 센터 묶음이에요. 칸 하나가 서버 한 대의 자리예요. a의 빈칸 가운데 <b>우리 몫으로 잡혀 있을 칸</b>을 짚어 보세요.'), cta: [n ? `${n}칸이라고 예상하고 6대 더 띄우기` : '잡힌 칸은 없다고 예상하고 6대 더 띄우기', 'play:launch'], hint: '빈칸을 누르면 표시되고, 다시 누르면 지워져요.' }; }
      const n = Object.values(s.pick).filter(Boolean).length;
      return { title: '할인은 있는데 자리가 없었어요', text: fb(!n, n ? `짚은 ${n}칸에 다른 고객이 들어왔어요 — 괜찮아요! 많이들 그렇게 생각해요.` : '예상이 맞았어요. 우리 몫으로 잡힌 칸은 없었어요.') + coach('우리가 산 <b>리전 RI</b>는 리전 전체에서 쓰는 1년 할인이에요. <b>요금만 깎아 줄 뿐, 자리를 잡아 두지 않아요.</b> Savings Plans도 마찬가지예요.', 'good') + coach('이날 a에 남는 자리가 없었다는 것은 이 실습에서 정한 상황이에요.', 'sunk') };
    },
    hold() {
      const h = hold(s), ok = s.run && h.seat && h.cheap;
      return { ctx: '할인과 자리는 서로 다른 것이었어요.', title: ok ? '자리를 잡았어요. 대신 빈자리에도 돈을 냈어요' : '이번에는 자리를 미리 잡아 봐요',
        text: ok ? coach('<b>용량 예약</b>은 가용 영역 한 곳에 서버 자리를 잡아 두는 기능이에요. 1년 약정이 없고, 필요 없으면 바로 취소할 수 있어요.', 'good') + coach('비어 있어도 온디맨드와 <b>같은 요금</b>이 나와요. 그래서 너무 일찍 잡으면 헛돈이 쌓여요.', 'sunk') : s.run ? coach('✕가 켜진 줄을 보세요. 예약을 거는 <b>날</b>과 <b>곳</b>을 바꿔서 다시 보내 보세요.', 'warn') : coach('<b>용량 예약</b>은 가용 영역 한 곳에 서버 자리를 미리 잡아 두는 기능이에요. 언제, 어디에 걸지 정하고 행사 날까지 보내 보세요.') + coach('약정은 잠시 치워 두고 자리만 봐요. 행사가 가까울수록 다른 고객도 자리를 가져가요.', 'sunk'),
        goals: [['행사 날 a에서 10대 띄우기', s.run && h.seat], ['빈자리에 낸 돈을 20만 원 아래로', s.run && h.seat && h.cheap]], hint: '날과 곳을 바꾸면 달력이 처음으로 돌아가요.', tips: ['예약은 잡아 둔 가용 영역에서만 쓸 수 있어요. 서버는 a에 떠야 해요.', '30일 전은 너무 비싸고, 하루 전에는 자리가 모자라요. a에 7일 전을 골라 보세요.'] };
    },
    both() {
      const a = s.seen['year-reg'], b = s.seen['year-zone'], ok = a && b;
      return { ctx: '용량 예약은 자리를 잡지만 깎아 주지 않았어요.', title: ok ? '방법이 둘이에요. 둘 다 맞아요' : a || b ? pass(s) ? '통과! 그런데 방법이 하나 더 있어요' : '하나는 찾았어요. 다른 방법도 있어요' : failed(s) ? '아직 ✕가 켜진 줄이 있어요' : '이제 할인도 자리도 필요해요',
        text: !ok && failed(s) ? coach(`${CASE.year.why(s.c, s.cr)} 스위치를 바꾸고 다시 보내 보세요.`, 'warn') : ok ? coach('<b>리전 RI + 용량 예약</b>: 할인과 자리를 따로 마련해 합쳐요. 리전 RI 대신 Savings Plans를 써도 돼요.<br><b>영역 RI 하나</b>: 가용 영역을 정해서 사는 RI예요. 할인과 자리가 함께 들어 있어요.', 'good') : a || b ? coach(a ? '할인과 자리를 따로 마련해 합쳤어요. 이번에는 <b>하나로 둘 다</b> 되는 약정을 찾아보세요.' : '하나로 둘 다 됐어요. 이번에는 할인과 자리를 <b>따로 마련해 합쳐</b> 보세요.') : quote('“이 10대는 이제 1년 내내 a에서 돌아요. 점검하느라 껐다 켜는 날에도 자리가 없으면 안 돼요. 요금도 줄여 주세요.”') + coach('두 스위치를 맞추고 <b>점검하고 다시 켜기</b>를 눌러, 그사이 자리가 어떻게 되는지 보세요. <b>영역 RI</b>는 가용 영역까지 정해서 사는 1년 할인이에요.'),
        goals: [['세 조건을 모두 지키는 방법 찾기', a || b], ['다른 방법 하나 더 찾기', ok]], hint: '스위치를 바꾸면 점검하기 전으로 돌아가요.', tips: ['할인은 약정이, 자리는 용량 예약이 맡아요. 영역 RI는 혼자서 둘 다 맡아요.', '리전 RI에 용량 예약을 켜고 보내 본 다음, 영역 RI로 바꿔서 한 번 더 보내 보세요.'] };
    },
    flip() {
      const ok = pass(s);
      if (s.need === 'three') return { ctx: '1년 내내 쓸 때는 약정과 예약을 합쳤어요.', title: ok ? '자리만 사흘, 깔끔하게' : failed(s) ? s.c === 'none' ? '행사 날에 서버가 못 떴어요' : '행사는 끝났는데 요금이 안 끝나요' : '봄 행사팀의 부탁이에요', text: ok ? coach('용량 예약만 켜면 사흘 동안 자리를 잡고, 끝나면 바로 취소할 수 있어요. 약정은 행사가 끝나도 1년을 채워야 해요.', 'good') + coach('이번에는 변환팀에서 연락이 왔어요.') : quote('“행사 사흘만 a에서 6대를 더 써요. 자리는 꼭 있어야 하고, 1년 약정은 안 걸 거예요.”') + (failed(s) ? coach('✕가 켜진 줄을 보고 스위치를 다시 맞춰 보세요.', 'warn') : coach(s.c === 'reg' && s.cr ? '방금 통과한 설정이 그대로 켜져 있어요. 이대로 행사를 치르면 어떻게 될까요?' : '맞췄으면 행사를 치르고 1년을 보내 보세요.')), cta: ok ? ['변환팀 이야기 듣기', 'turn'] : s.run ? undefined : [s.c === 'reg' && s.cr ? '이 설정 그대로 보내 보기' : SEND.three, 'play:case'], wait: '스위치를 바꿔 보세요', goals: ok ? null : [['봄 행사팀의 조건 지키기', false], ['변환팀의 조건 지키기', false]], hint: '행사가 끝난 뒤 362일 동안 무엇이 남는지 보세요.', tips: ['약정은 1년 동안 무조건 내는 돈이에요. 사흘만 쓰는데 필요할까요?', '약정 없음에 용량 예약을 켜 보세요.'] };
      return { ctx: '행사팀에는 자리만 필요했어요.', title: ok ? '할인만 필요하면 자리는 안 잡아요' : '변환팀의 부탁이에요', text: ok ? coach('<b>할인만</b> → 리전 RI나 Savings Plans<br><b>자리만</b> → 용량 예약<br><b>둘 다</b> → 둘을 합치거나 영역 RI', 'good') + coach('시험에서는 “특정 가용 영역에서 용량을 보장”이 나오면 자리, “비용 절감”만 나오면 할인이에요.', 'exam') : quote('“강의 영상 변환 서버 6대는 1년 내내 돌아요. 날마다 a에서도 뜨고 b에서도 떠요. 늦게 떠도 괜찮으니 요금만 줄여 주세요.”') + coach('<b>오늘 6대가 뜬 곳</b>을 a와 b로 바꿔 보세요. 서버가 옮겨 가도 할인이 따라오는지, 빈자리에 돈이 나가는지 보면서 두 스위치를 맞춰요.'), goals: [['봄 행사팀의 조건 지키기', true], ['변환팀의 조건 지키기', ok]], hint: '스위치를 바꾸면 두 날을 다시 확인해요.', tips: ['이 팀은 자리가 필요 없어요. 그리고 b에서도 깎아 주는 약정이어야 해요.', '리전 RI로 두고 용량 예약을 끈 다음, a와 b를 모두 눌러 보세요.'] };
    },
    say() {
      const L = ['리전 단위 약정은 <b>요금만</b> 깎아 준다', '자리는 <b>가용 영역을 정해서</b> 따로 잡는다', '잡아 둔 자리는 <b>비어 있어도</b> 요금이 나온다'];
      return s.open ? { title: '내 말에 들어 있었나요?', text: coach('들어 있던 줄을 눌러 표시해 보세요.', 'sunk'), more: sayMore(s, L) + coach('그림은 모두 열려 있어요. 상황까지 바꿔 가며 마음껏 보내 보세요. 다음 실습은 <b>“여덟 번째 서버가 뜨지 않는다”</b>예요. 이번에는 자리가 아니라 서버를 놓는 방식 때문이에요.'), cta: ['다시 써 보기', 'close'] }
        : { title: '동료가 물어봐요', text: quote('“할인 약정이 있는데 왜 서버를 못 띄웠어요?”') + coach('지금까지 본 것을 내 말로 답해 보세요. 용어 없이 말해도 좋아요.'), more: sayMore(s, L), cta: ['확인할 줄 보기', 'open'], hint: '막히면 그림의 스위치를 바꿔 보며 떠올려 보세요.' };
    }
  }[id]()),
  notes: [
    { t: '리전과 가용 영역', b: '리전은 서울 같은 지역이에요. 그 안에 서로 떨어진 데이터 센터 묶음이 여럿 있고, 하나하나를 가용 영역이라고 해요.' },
    { t: '리전 RI는 할인만', on: 'full', b: '리전의 어느 가용 영역에서 떠도 깎아 줘요. 자리는 잡지 않아요. Savings Plans도 자리를 잡지 않아요.' },
    { t: '<code>InsufficientInstanceCapacity</code>', on: 'full', b: '그 가용 영역에 지금 빌려줄 온디맨드 서버가 모자랄 때 나오는 오류예요. 약정이 있어도 나올 수 있어요.' },
    { t: '용량 예약', on: 'hold', b: '가용 영역 한 곳의 자리를 잡아요. 약정이 없고 언제든 취소할 수 있어요. 비어 있어도 온디맨드와 같은 요금이 나와요.' },
    { t: '영역 RI', on: 'both', b: '가용 영역을 정해서 사는 RI예요. 할인과 자리를 함께 줘요. 대신 그 가용 영역에서만 할인돼요.' },
    { t: '약정과 예약을 합치면', on: 'flip', b: '리전 RI와 Savings Plans의 할인은 돌고 있는 서버에 먼저 붙고, 남으면 비어 있는 용량 예약에도 붙어요. 영역 RI의 할인은 용량 예약에 붙지 않아요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이에요. 가용 영역마다 20칸만 그렸고, 행사 날과 점검하는 날에 a가 꽉 찬다고 정했어요. 원래 돌던 4대의 요금은 행사팀과 변환팀의 청구서에 넣지 않았어요. 실제로는 남은 자리 수를 볼 수 없어요.' }
  ]
});
