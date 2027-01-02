/* 실습 ③ 할인과 자리. 요금은 가상 값: 서버 1대 1시간에 온디맨드 100원, 1년 약정 60원, 빈 용량 예약 100원(온디맨드와 같은 값).
   수강 신청 날과 행사 날 a 에 남는 자리가 없다는 것은 이 실습의 가정이다.
   서버 이야기는 모두 "만들어 두고 꺼 둔 서버를 다시 켠다"로 맞췄다. 꺼 둔 서버는 만들어진 가용 영역에서만 켜지므로 b 로 피할 수 없다. */
const AZ = { a: '가용 영역 a', b: '가용 영역 b' };
const COMMIT = { none: '약정 없음', reg: '리전 RI', zone: '영역 RI' };
/** 숫자처럼 생긴 열쇠는 작은 수부터 늘어서므로 앞에 d 를 붙인다. */
const DAYS = { d30: '30일 전', d7: '7일 전', d1: '하루 전', d0: '행사 날' };
/** 행사까지 남은 날에 따라 다른 고객이 쓰는 칸 수 (가용 영역마다 20칸, 늘 도는 신청 서버 10대는 그리지 않는다) */
const busy = (z, left) => z === 'a' ? (left >= 5 ? 12 : left >= 1 ? 17 : 20) : left >= 5 ? 12 : 13;
const BUDGET = 200000;

/** 칸 20개. parts = [[종류, 개수], …], 남는 칸은 빈칸. pick 이 있으면 빈칸을 짚을 수 있다. */
function zone(z, parts, o = {}) {
  const list = parts.flatMap(([k, n]) => Array(Math.max(0, n)).fill(k)); while (list.length < 20) list.push('free');
  const T = { us: '우리', oth: '남', res: '예약', free: '' };
  return `<div class="az" data-live="az-${z}"><div class="ph"><b>${AZ[z]}</b><small>${o.note || ''}</small></div><div class="seats">${list.map((k, i) => o.pick && k === 'free' ? `<button type="button" data-do="pick" data-v="${i}" data-fk="s${i}" class="free" aria-label="빈칸 ${i - 13}" aria-pressed="${!!o.pick[i]}">${o.pick[i] ? '우리 몫?' : ''}</button>` : `<i class="${k}${o.was && o.was[i] ? ' was' : ''}">${T[k.split(' ')[0]]}</i>`).join('')}</div>
    ${o.idle ? `<p class="idle">${o.idle}</p>` : ''}${o.wait ? `<p class="wait"><span>${'<i></i>'.repeat(o.wait)}</span><b>${o.wait}대가 못 켜졌어요</b></p>` : ''}</div>`;
}
const legend = '<p class="leg"><i class="us"></i>우리 서버 <i class="res"></i>우리가 예약한 빈자리 <i class="oth"></i>다른 고객 <i class="free"></i>빈칸</p>';
const paper = (t, s, on) => `<div class="pp ${on ? '' : 'off'}"><b>${t}</b><small>${s}</small></div>`;

/* ── hold: 예약을 거는 날과 가용 영역 ── */
function hold(s) {
  const can = !!s.az && s.r !== null && 20 - busy(s.az, +s.r) >= 6, left = s.left, held = can && (s.going || s.run), gone = s.r - left;
  const waste = held ? 6 * 24 * 100 * gone : 0, up = s.run && held && s.az === 'a';
  return { can, held, left, waste, up, seat: s.run ? up : null, cheap: s.run ? waste <= BUDGET : null };
}
/* ── both, flip, say: 약정과 용량 예약을 맞추고 무슨 일이 생기는지 본다.
   year 와 three 는 시간을 흘려 보고(play.case), any 는 새벽에 6대가 뜬 곳이 a 인 날과 b 인 날을 견줘 본다 ── */
const CASE = {
  year: {
    name: '1년 내내 a에서', n: 10,
    conds: (c, r) => [['1년 내내 할인이 붙는다', c !== 'none'], ['점검 뒤 다시 켤 때 a에 자리가 있다', r || c === 'zone']],
    bill: (c, r) => [['약정 요금', c === 'none' ? 0 : 600, 'v'], ['온디맨드 요금', c === 'none' ? 1000 : 0, 'b']], unit: '10대의 1시간 청구서', max: 1000,
    why: (c, r) => c === 'none' ? r ? '자리는 잡혔어요. 그런데 용량 예약에는 할인이 없어서 1년 내내 온디맨드 값을 내요.' : '할인도 자리도 없어요.' : c === 'reg' ? r ? '리전 RI가 요금을 깎고, 용량 예약이 a의 자리를 잡았어요. 리전 RI가 10대분이라, 점검하느라 빈 6자리의 예약 요금도 깎아 줘요.' : '요금은 깎였지만 수강 신청 날과 똑같아요. 점검한 6대가 못 켜졌어요.' : '영역 RI 하나가 요금도 깎고 a의 자리도 잡았어요.'
  },
  three: {
    name: '사흘만 a에서', n: 6,
    conds: (c, r) => [['행사 사흘 동안 a에 자리가 꼭 있다', r || c === 'zone'], ['행사 뒤에 남는 요금이 없다', c === 'none']],
    bill: (c, r) => [['행사 사흘의 요금 (기다린 날은 빼고)', c !== 'none' ? 25920 : r ? 43200 : 0, 'b'], ['그 뒤 362일의 약정 요금', c === 'none' ? 0 : 3127680, 'r']], unit: '6대의 1년 청구서', max: 3200000,
    why: (c, r) => c === 'none' ? r ? '사흘 동안 자리를 잡고, 끝난 뒤 예약을 취소했어요. 용량 예약에는 1년 약정이 없어요.' : '남는 요금은 없어요. 하지만 행사 날 6대가 못 켜졌어요.' : (r || c === 'zone' ? '자리는 잡혔어요. 하지만' : '행사 날 6대가 못 켜졌어요. 게다가') + ' 행사가 끝난 뒤에도 362일 동안 약정 요금이 나와요.'
  },
  any: {
    name: '어디서든, 할인만', n: 6, hand: true,
    // 본 날까지만 판단한다: 한 날이라도 어기면 ✕, 두 날을 다 보고 지켰으면 ✓
    conds(c, r, s) { const seen = ['a', 'b'].filter(d => s.days[d]), all = f => seen.some(d => !f(d)) ? false : seen.length > 1 ? true : null; return [['a에서 뜬 날도 b에서 뜬 날도 할인이 붙는다', all(d => cut(c, d))], ['쓰지 않는 것에 내는 돈이 없다', all(d => !spare(c, r, d))]]; },
    bill: (c, r, s) => [['약정 요금', c === 'none' ? 0 : 360, 'v'], ['온디맨드 요금', cut(c, s.at) ? 0 : 600, c === 'zone' ? 'r' : 'b'], ['쓰지 않은 예약 (a의 빈자리)', r && s.at === 'b' ? 600 : 0, 'r']], unit: '6대의 1시간 청구서', max: 1200,
    why(c, r, s) {
      if (!s.days.b) return c === 'none' ? '할인이 없어서 온디맨드 값을 그대로 내요. b에서 뜬 날도 보세요.' : 'a에서 뜬 날은 할인이 붙었어요. b에서 뜬 날도 보세요.';
      return c === 'zone' ? '영역 RI는 a에서만 깎아 줘요. b에서 뜬 날은 약정 요금도 내고 온디맨드 요금도 냈어요.' : c === 'reg' ? r ? 'b에서 뜬 날, 할인 6대분은 돌고 있는 서버가 다 썼어요. 그래서 a의 빈 예약은 온디맨드 값을 그대로 냈어요.' : s.days.a ? '리전 RI는 a에서도 b에서도 깎아 줘요. 자리를 잡지 않으니 빈자리 요금도 없어요.' : 'b에서 뜬 날도 할인이 붙었어요. a에서 뜬 날도 보세요.' : r ? '할인은 없고, b에서 뜬 날 a의 빈 예약 요금까지 냈어요.' : '빈자리 요금은 없지만 1년 내내 온디맨드 값을 내요.';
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
    return zone('a', [[a ? mine + ' new' : 'res', a || seat ? 6 : 0], ['oth', 14]], { note: a ? '오늘은 6대가 여기에 떴어요' : '오늘은 여기에 안 떴어요', idle: a ? '' : s.c === 'zone' ? '영역 RI가 여기 묶여 있는데 깎아 줄 서버가 없어요' : seat ? '예약한 6자리가 빈 채로 요금이 나가요' : '' }) +
      zone('b', [[mine + ' new', a ? 0 : 6], ['oth', 12]], { note: a ? '' : '오늘은 6대가 여기에 떴어요', idle: !a && off && !cut(s.c, 'b') ? '할인이 사라졌어요. 온디맨드 값이 나가요' : '' });
  }
  const come = Math.round(6 * Math.max(0, Math.min(1, (t - .38) / .28)));
  if (s.need === 'year') {
    const stop = t >= .2, back = t >= .78, fail = back && !seat;
    return zone('a', !stop || (back && seat) ? [[us, 10], ['oth', 10]] : [[us, 4], ['res', seat ? 6 : 0], ['oth', seat ? 10 : 10 + come]], { note: !stop ? '10대가 여기서 돌아요' : back ? '다시 켜는 날' : '점검하느라 6대를 껐어요', wait: fail ? 6 : 0 }) +
      `<ol class="az evs" data-live="ev">${step(1, '점검하느라 6대를 꺼요', stop, true, seat ? '나온 6자리는 우리 몫으로 남아 있어요' : '나온 6자리는 그냥 빈칸이 돼요')}${step(2, '다른 고객이 서버를 띄우러 와요', t >= .38, seat, seat ? '우리 몫의 자리에는 못 들어와요' : '빈칸 6개에 들어왔어요')}${step(3, '점검이 끝나 6대를 다시 켜요', back, seat, seat ? '모두 켜져서 다시 10대예요' : '자리가 없어서 6대가 못 켜졌어요')}</ol>`;
  }
  const day = t >= .3, over = t >= .5, full = day && !seat, n = Math.round(6 * Math.min(1, t / .25));
  const rest = Math.max(0, (t - .5) / .5), d = Math.round(362 * rest);
  return zone('a', full || !day ? [['res', seat ? 6 : 0], ['oth', seat ? 14 : 14 + n]] : over ? [['oth', 14]] : [[us, 6], ['oth', 14]], { note: !day ? '행사를 앞두고 있어요' : over ? '행사가 끝난 뒤' : '행사 사흘', wait: full ? 6 : 0, idle: over && off ? '행사용 약정 6대분이 남았는데 깎아 줄 서버가 없어요' : '' }) +
    `<div class="az" data-live="ev"><ol class="evs">${step(1, '행사 날, a의 6대를 켜요', day, seat, seat ? '잡아 둔 자리에서 켜졌어요' : '자리가 없어서 못 켜졌어요')}${step(2, '사흘이 지나 행사가 끝나요', over, true, seat ? s.cr ? '6대를 끄고 용량 예약도 취소했어요' : '6대를 껐어요' : '켜진 서버가 없었어요')}${step(3, '그 뒤 362일이 흘러요', rest > 0, !off, off ? `${d}일째 · 쓰는 서버 없이 약정 요금` : `${d}일째 · 내는 돈 없음`)}</ol>
    <div class="yb" role="img" aria-label="1년 가운데 행사는 사흘"><i style="width:${Math.min(1, Math.max(0, (t - .3) / .2)) * 4}%"></i><u class="${off ? 'w' : ''}" style="width:${rest * 96}%"></u></div></div>`;
}
/** three 의 청구서는 날이 지나는 만큼 쌓인다 */
const grow = (s, i) => s.run || s.need !== 'three' ? 1 : i ? Math.max(0, (s.t - .5) / .5) : Math.max(0, Math.min(1, (s.t - .3) / .2));
const SEND = { year: '점검하고 다시 켜기', three: '행사 치르고 1년 보내기' };
function caseBoard(s) {
  const C = CASE[s.need], col = { v: 'var(--vio)', b: 'var(--blue)', r: '#b3261e' }, on = ran(s) || (s.go && s.need === 'three'), why = ran(s) && (pass(s) || failed(s) || C.hand);
  return `<div class="box ctl">${s.all ? `<div><small>상황</small>${seg(['need', '상황'], { year: '1년 내내 a에서', three: '사흘만', any: '어디서든' }, s.need)}</div>` : ''}<div><small>할인 약정 (1년)</small>${seg(['commit', '할인 약정'], COMMIT, s.c)}</div><div><small>용량 예약 (a에 ${C.n}대)</small>${seg(['cr', '용량 예약'], { off: '끔', on: '켬' }, s.cr ? 'on' : 'off', s.c === 'zone')}</div>${C.hand ? `<div class="hand"><small>새벽에 6대가 뜬 곳</small>${seg(['at', '새벽에 6대가 뜬 곳'], { a: 'a', b: 'b' }, s.at)}</div>` : `<button type="button" class="btn go" data-play="case" data-fk="case">${SEND[s.need]}</button>`}</div>
    ${s.c === 'zone' ? `<p class="lock">${s.need !== 'year' || s.run ? '영역 RI에는 a의 자리가 이미 들어 있어요. 그래서 용량 예약 스위치를 잠갔어요.' : '영역 RI를 고르면 용량 예약은 켤 수 없어요. 까닭은 점검해 보면 나와요.'}</p>` : ''}
    <div class="azs">${caseMap(s)}</div><p class="leg"><i class="us dc"></i>약정 할인이 붙은 서버 ${legend.slice(legend.indexOf('<i'))}
    <div class="two"><div class="box cs"><h3>조건</h3>${conds(s).map(x => cond(x[1], x[0])).join('')}<p class="why ${!why ? 'mut' : pass(s) ? 'grn' : failed(s) ? 'red' : ''}">${why ? C.why(s.c, s.cr, s) : s.go ? '지켜보세요…' : '스위치를 맞추고 아래 단추를 누르면 결과가 나와요.'}</p></div>
    <div class="box bill" data-live="cb"><h3>${C.hand ? `${s.at}에서 뜬 날, ` : ''}${C.unit} <small>가상 요금</small></h3>${C.bill(s.c, s.cr, s).map((b, i) => on ? line(b[0], b[1] * grow(s, i), C.max, col[b[2]], b[2] === 'r' && b[1] * grow(s, i) > 0) : `<div class="ln mut"><span>${b[0]}</span><b>?</b><i></i></div>`).join('')}</div></div>`;
}
const tell = s => { const ok = pass(s); return { ...s, seen: ok ? { ...s.seen, [s.need + '-' + s.c]: true } : s.seen, log: [...s.log, [CASE[s.need].name, COMMIT[s.c] + (s.cr ? ' + 예약' : ''), CASE[s.need].why(s.c, s.cr, s), ok ? 'good' : failed(s) ? 'bad' : '']] }; };
/** 스위치를 바꾸면 처음으로 돌아간다. any 는 지금 보고 있는 날부터 다시 본다. */
const reset = (s, o) => { const n = { ...s, run: false, go: false, t: 0, ...o }; n.days = { [n.at]: true }; return CASE[n.need].hand ? tell(n) : n; };

const BOARD = {
  full(s) {
    const t = s.t, oth = 10 + Math.round(6 * t), done = s.run;
    return `<div class="pps">${paper(done ? '1년 할인 약정 · 리전 RI' : '1년 할인 약정', 'm5.xlarge 10대분, 서울 리전', true)}${paper('수강 신청 날', done ? '지금 오전 9시. 모두가 서버를 늘리는 중' : s.going ? '다른 고객도 서버를 늘리는 중…' : '4대는 돌고, 어젯밤 끈 6대를 켤 차례', true)}</div>
      <div class="azs">${zone('a', [['us', 4], ['oth', oth]], { note: '신청 서버 10대를 여기에 만들었어요', pick: !done && !s.going ? s.pick : null, was: s.pick, wait: done ? 6 : 0 })}${zone('b', [['oth', 12 + Math.round(t)]], { note: '꺼 둔 서버는 만든 곳(a)에서만 다시 켜져요' })}</div>${legend.replace(/<i class="res">.*?(?=<i)/, '')}
      ${done ? `<div class="err" role="status"><code>InsufficientInstanceCapacity</code><span>지금 이 가용 영역에 빌려줄 서버가 모자라다는 오류예요.</span></div>` : ''}
      <div class="box cs in">${cond(done ? true : null, '할인: 켜진 서버의 요금이 깎인다')}${cond(done ? false : null, '자리: 10대가 모두 켜진다')}</div>`;
  },
  hold(s) {
    const h = hold(s), idle = !s.going && !s.run, res = h.held ? 6 : 0;
    const a = [['us', h.up ? 6 : 0], ['res', s.az === 'a' && !h.up ? res : 0], ['oth', Math.min(busy('a', h.left), s.az === 'a' ? 20 - res : 20)]];
    return `<div class="box ctl"><div><small>① 자리를 잡을 가용 영역</small>${seg(['az', '자리를 잡을 가용 영역'], { a: 'a', b: 'b' }, s.az)}</div><div><small>② 잡아 두기 시작할 날</small>${seg(['day', '잡아 두기 시작할 날'], DAYS, 'd' + s.r, !s.az)}</div><button type="button" class="btn go" data-play="go" data-fk="go" ${s.az && s.r ? '' : 'disabled'}>${s.run ? '다시 보내 보기' : '행사 날까지 보내기'}</button></div>
      <div class="cal" data-live="cal" style="--n:31">${Array.from({ length: 31 }, (_, i) => { const d = 30 - i; return `<i class="${d === 0 ? 'ev' : ''}${h.held && d <= +s.r && d > h.left ? ' w' : ''}${d === Math.round(h.left) && !idle ? ' now' : ''}${s.r !== null && d === +s.r ? ' st' : ''}"></i>`; }).join('')}<span>30일 전</span><b>${s.run || idle || h.left === 0 ? '행사 날' : `행사 ${Math.ceil(h.left)}일 전`}</b></div>
      <div class="azs">${zone('a', a, { note: '행사용 6대가 여기에서 켜져야 해요', wait: s.run && !h.up ? 6 : 0 })}${zone('b', [['res', s.az === 'b' ? res : 0], ['oth', busy('b', h.left)]], { note: s.az === 'b' && s.run ? '예약한 6자리가 비어 있어요' : '' })}</div>${legend}
      <div class="two"><div class="box cs"><h3>조건</h3>${cond(h.seat, '행사 날 a에서 6대가 모두 켜진다')}${cond(h.cheap, '빈자리에 낸 돈이 20만 원을 넘지 않는다')}${s.run ? `<p class="why ${h.seat && h.cheap ? 'grn' : 'red'}">${holdSay(s)}</p>` : ''}</div>
      <div class="box bill" data-live="hb"><h3>기다리는 동안의 청구서 <small>가상 요금</small></h3>${line('쓰지 않은 예약 (빈 6자리)', h.waste, 432000, '#b3261e', h.waste > 0)}<small>6대 × 24시간 × 100원 × 비어 있던 날수. 할인 없는 온디맨드와 같은 값이에요.</small></div></div>`;
  },
  both: caseBoard, flip: caseBoard, say: caseBoard
};
function holdSay(s) {
  const h = hold(s);
  if (!h.can) return s.r === '0' ? '행사 날에는 이미 자리가 없어서 예약부터 실패했어요.' : 'a에 3자리밖에 안 남아서 6자리 예약을 만들지 못했어요.';
  if (s.az === 'b') return '예약은 b의 자리만 잡았어요. 행사용 서버는 a에 있어서 못 켜졌' + (h.waste ? '고, b의 빈자리에는 요금이 나왔어요.' : '어요.');
  return h.cheap ? '잡아 둔 6자리에서 그대로 켜졌어요. 기다린 7일의 빈자리 요금은 냈어요.' : '켜졌어요. 그런데 한 달 내내 빈자리 요금을 냈어요.';
}
const CASE_START = (need, c, cr, o) => ({ need, c, cr, run: false, go: false, t: 0, at: 'a', days: { a: true }, seen: {}, log: [], ...o });

Lab({
  key: 'saa-03-seat.v2',
  steps: [{ id: 'full', name: '안 뜨는 6대' }, { id: 'hold', name: '자리 잡아 두기' }, { id: 'both', name: '할인도 자리도' }, { id: 'flip', name: '행사팀과 채점팀' }, { id: 'say', name: '내 말로 답하기' }],
  start: id => ({
    full: { pick: {}, t: 0, run: false, log: [['작년', '회사', 'm5.xlarge 10대분의 1년 할인 약정을 삼'], ['어젯밤', 'EC2', '점검하느라 a의 신청 서버 10대 가운데 6대를 끔']] },
    hold: { r: null, az: null, left: 30, run: false, going: false, log: [['수강 신청 날', 'EC2', '한 시간 뒤 a에 자리가 나서 6대를 켬']] },
    both: CASE_START('year', 'reg', false),
    flip: CASE_START('three', 'reg', true, { log: [['오늘', '회계팀', '행사용 6대에도 신청 서버처럼 약정과 예약을 걸자고 함']] }),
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
    az: (s, az) => az === s.az && !s.run ? null : { ...s, az, left: s.r === null ? 30 : +s.r, run: false },
    commit: (s, c) => c === s.c ? null : reset(s, { c, cr: c === 'zone' ? false : s.cr }),
    cr: (s, v) => (v === 'on') === s.cr ? null : reset(s, { cr: v === 'on' }),
    at: (s, at) => at === s.at ? null : tell({ ...s, at, days: { ...s.days, [at]: true } }),
    need: (s, need) => need === s.need ? null : reset(s, { need, at: 'a' }),
    turn: s => ({ ...s, need: 'any', c: 'none', cr: true, run: false, t: 0, at: 'a', days: { a: true }, log: [...s.log, ['오늘', '채점팀', '“a든 b든 자리 있는 곳에 뜨면 돼요. 요금만 줄여 주세요”']] })
  },
  slide: {}, drop: () => null,
  play: {
    case: { ms: s => s.need === 'three' ? 4200 : 3600, at: (s, t) => ({ ...s, run: false, go: true, t }), end: s => tell({ ...s, run: true, go: false, t: 1 }) },
    launch: {
      ms: 1700, at: (s, t) => ({ ...s, going: true, t }),
      end: s => ({ ...s, t: 1, run: true, log: [...s.log, ['오전 9시', '다른 고객', '가용 영역 a의 빈칸 6개에 서버를 띄움'], ['오전 9시', 'EC2', '꺼 둔 6대 켜기 실패 · InsufficientInstanceCapacity', 'bad'], ['오전 9시', '청구서', '돌고 있는 4대에는 약정 할인이 붙음', 'good']] })
    },
    go: {
      ms: 1900, at: (s, t) => ({ ...s, run: false, going: true, left: s.r * (1 - t) }),
      end(s) {
        const n = { ...s, run: true, going: false, left: 0 }, h = hold(n), z = AZ[s.az];
        return { ...n, log: [...s.log, [DAYS['d' + s.r], '용량 예약', h.can ? `${z}에 6자리를 잡음` : `${z}에 자리가 모자라 예약을 만들지 못함`, h.can ? '' : 'bad'], ...(h.waste ? [['기다린 ' + s.r + '일', '청구서', `쓰지 않은 예약 ${won(h.waste)}`, h.cheap ? '' : 'bad']] : []), ['행사 날', 'EC2', h.up ? 'a에서 행사용 6대가 모두 켜짐' : 'a에서 행사용 6대 켜기 실패', h.up ? 'good' : 'bad']] };
      }
    }
  },
  view: (id, s) => ({
    full() {
      const n = Object.values(s.pick).filter(Boolean).length;
      if (!s.run) return { ctx: '온라인 강의 회사 · 수강 신청 날 아침', title: '10대분 약정이 있으니 서버를 켤 자리도 있겠죠?', text: quote('팀장: “어젯밤에 점검하느라 수강 신청 서버 10대 가운데 6대를 껐어요. 이제 신청이 열리니 다시 켜 주세요. 작년에 10대분 1년 할인 약정을 샀으니 서버를 켤 자리도 있겠죠?”') + coach('<b>가용 영역</b>은 한 리전(서울 같은 지역) 안에서 서로 떨어져 있는 데이터 센터 묶음이에요. 그림의 칸 하나가 서버 한 대의 자리예요.') + coach('가용 영역 a의 빈칸 가운데 <b>우리 몫으로 잡혀 있을 칸</b>이 있다면 짚어 보세요. 없을 것 같으면 그대로 두세요.'), cta: ['이렇게 예상하고 6대 켜기', 'play:launch'], hint: '빈칸을 누르면 표시되고, 다시 누르면 지워져요.' };
      return { title: '할인은 있는데 자리가 없었어요', text: fb(!n, n ? `짚은 ${n}칸에 다른 고객이 들어왔어요 — 괜찮아요! 많이들 그렇게 생각해요.` : '예상이 맞았어요. 우리 몫으로 잡힌 칸은 없었어요.') + coach('이 약정은 예약 인스턴스(RI)예요. <b>리전 단위</b>로 산 것이라 <b>리전 RI</b>라고 해요. <b>요금만 깎아 줄 뿐, 자리를 잡아 두지 않아요.</b> 금액을 약속하고 할인받는 Savings Plans도 마찬가지예요.', 'good') + coach('어젯밤 서버를 끄는 순간, 쓰던 자리는 누구나 쓸 수 있는 빈칸이 됐어요. b에 새로 만들려면 프로그램을 까는 데만 두 시간이 걸려요.', 'sunk') };
    },
    hold() {
      const h = hold(s), ok = s.run && h.seat && h.cheap;
      return { ctx: '그날은 한 시간 뒤에야 자리가 나서 6대를 켰어요.', title: ok ? '자리를 잡았어요. 대신 빈자리에도 돈을 냈어요' : '봄 특강에는 자리를 미리 잡아 둬요',
        text: ok ? coach('<b>용량 예약</b>은 1년 약정이 없고, 필요 없으면 바로 취소할 수 있어요. 대신 비어 있어도 할인 없는 온디맨드와 <b>같은 요금</b>이 나와서, 너무 일찍 잡으면 헛돈이 쌓여요.', 'good') + coach('그럼 7일 전에 서버를 그냥 켜 두면 안 될까요? 내는 돈은 같아요. 하지만 행사팀은 서버를 껐다 켜며 손봐야 해요. 끄는 순간 자리를 잃을 수 있는데, 용량 예약은 그래도 자리가 남아요.', 'sunk') : quote('행사팀: “한 달 뒤 사흘 동안 봄 특강 신청을 받아요. 서버 6대는 행사 DB가 있는 a에 만들어 뒀고, 그날까지 여러 번 껐다 켜며 손볼 거예요. 그날은 꼭 켜져야 해요. 기다리는 동안 쓸 돈은 20만 원까지예요.”') + (s.run ? coach('✕가 켜진 줄을 보고, 곳이나 날을 바꿔서 다시 보내 보세요.', 'warn') : coach('<b>용량 예약</b>은 가용 영역 한 곳에 서버 자리를 미리 잡아 두는 기능이에요. 이름이 비슷한 예약 인스턴스(RI)는 <b>할인</b>이고, 용량 예약은 <b>자리</b>예요.') + coach(!s.az ? '먼저 어디에 잡을지 골라 주세요.' : !s.r ? '이제 언제부터 잡을지 골라 주세요. 다른 고객도 자리를 가져가요.' : '다 정했어요. 행사 날까지 보내 보세요.', 'sunk')),
        goals: [['행사 날 a에서 6대 켜기', s.run && h.seat], ['빈자리에 낸 돈을 20만 원 아래로', s.run && h.seat && h.cheap]], cta: s.az && s.r && !s.run ? ['행사 날까지 보내기', 'play:go'] : undefined, wait: !s.az ? '어디에 잡을지 골라 주세요' : !s.r ? '언제부터 잡을지 골라 주세요' : '곳이나 날을 바꿔 보세요', hint: '실제로는 남은 자리 수가 보이지 않아요. 예약이 만들어져야 내 자리예요.', tips: ['예약은 잡아 둔 가용 영역에서만 쓸 수 있어요. 행사용 서버는 a에 있어요.', '30일 전은 너무 비싸고, 하루 전에는 자리가 모자라요. a에 7일 전을 골라 보세요.'] };
    },
    both() {
      const a = s.seen['year-reg'], b = s.seen['year-zone'], ok = a && b;
      return { ctx: '봄 특강은 자리를 잡아 잘 치렀어요. 이제 1년 내내 도는 신청 서버 10대 차례예요.', title: ok ? '방법이 둘이에요. 둘 다 맞아요' : a || b ? pass(s) ? '통과! 회계팀이 하나 더 물어요' : '하나는 찾았어요. 다른 방법도 있어요' : failed(s) ? '아직 ✕가 켜진 줄이 있어요' : '다음 점검 때는 꼭 다시 켜져야 해요',
        text: ok ? coach('<b>리전 RI + 용량 예약</b>: 할인과 자리를 따로 챙겨요. 할인은 어느 가용 영역에서나 받아요. 리전 RI 대신 Savings Plans를 써도 돼요.<br><b>영역 RI 하나</b>: 챙길 것이 하나로 줄어요. 대신 그 가용 영역에서만 할인받아요.', 'good') + coach('회사는 할인이 a에만 묶이지 않는 쪽을 골랐어요. 이미 산 리전 RI를 그대로 두고 용량 예약을 더해요.', 'sunk') : a || b ? quote(a ? '회계팀: “용량 예약을 따로 챙기는 게 번거로워요. 약정 하나로 둘 다 할 수는 없나요?”' : '회계팀: “a에서만 할인받는 건 아쉬워요. 리전 RI를 그대로 두고 자리를 챙길 수는 없나요?”') + coach('스위치를 바꿔서 다시 점검해 보세요.', failed(s) ? 'warn' : '') :
          quote('팀장: “한 달에 한 번, 4대로 충분한 밤에 6대를 끄고 점검해요. 한 번에 한 대씩 꺼도, 그 자리는 남이 가져갈 수 있대요. 지난번처럼 못 켜지면 안 돼요. 할인도 그대로 받고요.”') + (failed(s) ? coach(`${CASE.year.why(s.c, s.cr)} 스위치를 바꾸고 다시 점검해 보세요.`, 'warn') : coach('지금은 수강 신청 날과 똑같이 <b>리전 RI</b>만 있어요. 무엇을 더하거나 바꿀지 정한 뒤, 점검하고 다시 켜 보세요.')) + coach('<b>영역 RI</b>는 RI를 리전이 아니라 가용 영역 하나에 맞춘 것이에요. 이미 산 리전 RI도 영역 RI로 바꿀 수 있어요.', 'sunk'),
        goals: [['두 조건을 모두 지키는 방법 찾기', a || b], ...(a || b ? [['회계팀이 물은 방법 찾기', ok]] : [])], wait: '스위치를 맞추고 점검해 보세요', hint: '스위치를 바꾸면 점검하기 전으로 돌아가요.', tips: a && !b ? ['할인과 자리가 함께 들어 있는 약정이 있어요.', '할인 약정을 영역 RI로 바꾸고 점검해 보세요.'] : ['지금 모자란 것은 자리예요. 자리는 무엇이 맡았죠?', '리전 RI는 그대로 두고 용량 예약을 켠 다음 점검해 보세요.'] };
    },
    flip() {
      const ok = pass(s);
      if (s.need === 'three') return { ctx: '신청 서버는 할인과 자리를 함께 챙겼어요.', title: ok ? '자리만 사흘, 깔끔하게' : failed(s) ? s.c === 'none' ? '행사 날에 서버가 못 켜졌어요' : '행사는 끝났는데 요금이 안 끝나요' : '여름 특강에도 1년 약정을 걸까요?', text: ok ? coach('사흘만 쓸 때는 용량 예약만 있으면 돼요. 끝나면 바로 취소해요. 1년 약정은 행사가 끝나도 1년을 채워야 해요.', 'good') + coach('RI는 되팔 수도 있지만, 산 지 30일이 지나야 하고 사려는 곳도 있어야 해요.', 'sunk') + coach('이번에는 채점팀에서 연락이 왔어요.') : quote('회계팀: “신청 서버는 약정에 용량 예약까지 더하니 든든했죠? 여름 특강 서버 6대에도 똑같이 걸어요.”') + coach('여름 특강도 사흘이에요. 끝나면 서버를 치워요. 회사의 다른 서버에는 이미 약정이 다 붙어 있어요.') + (failed(s) ? coach('✕가 켜진 줄을 보고 스위치를 다시 맞춰 보세요.', 'warn') : coach(s.c === 'reg' && s.cr ? '일단 회계팀 말대로 스위치를 맞춰 뒀어요. 바꿀 것이 있으면 바꾼 뒤 행사를 치러 보세요.' : '맞췄으면 행사를 치르고 1년을 보내 보세요.', 'sunk')), cta: ok ? ['채점팀 이야기 듣기', 'turn'] : s.run ? undefined : [SEND.three, 'play:case'], wait: '스위치를 바꿔 보세요', goals: ok ? null : [['여름 특강의 두 조건 지키기', false]], hint: '행사가 끝난 뒤 362일 동안 무엇이 남는지 보세요.', tips: ['약정은 1년 동안 무조건 내는 돈이에요. 사흘만 쓰는데 필요할까요?', '약정 없음에 용량 예약을 켜 보세요.'] };
      return { ctx: '특강에는 자리만 필요했어요.', title: ok ? '할인만 필요하면 자리는 안 잡아요' : '채점팀은 요금만 줄이고 싶대요', text: ok ? coach('<b>할인만</b> → 리전 RI나 Savings Plans<br><b>자리만</b> → 용량 예약<br><b>둘 다</b> → 둘을 합치거나 영역 RI', 'good') + coach('시험에서는 “특정 가용 영역에서 용량을 보장”이 나오면 자리, “비용 절감”만 나오면 할인이에요.', 'exam') : quote('채점팀: “특강이 끝난 뒤에 퀴즈 채점 서버 6대를 새로 만들었어요. 계산이 많아서 특강 서버와 다른 c5로 골랐고, 앞으로 1년 내내 돌아요. 날마다 새벽에 그날 문제를 담은 새 서버로 갈아 끼우는데, a에 자리가 없으면 b에 뜨면 돼요. AWS가 도로 가져갈 수 있는 스팟은 채점이 멈출 수 있어서 못 써요. 요금만 줄여 주세요.”') + coach('이미 산 약정은 m5에만 붙어서, c5에 맞는 약정을 새로 정해요. 스위치는 특강 때처럼 <b>약정 없이 용량 예약만</b> 켠 채로 시작해요. 둘을 맞추고, <b>a에 뜬 날</b>과 <b>b에 뜬 날</b>의 청구서를 모두 확인해 보세요.'), goals: [['채점팀의 두 조건 지키기', ok]], wait: '스위치를 맞추고 두 날을 확인하세요', hint: '스위치를 바꾸면 두 날을 다시 확인해요.', tips: ['이 팀은 자리가 필요 없어요. 그리고 b에서도 깎아 주는 약정이어야 해요.', '리전 RI로 두고 용량 예약을 끈 다음, a와 b를 모두 눌러 보세요.'] };
    },
    say() {
      const L = ['그 약정은 <b>요금만</b> 깎아 주고 자리는 잡지 않는다', '다음에는 <b>가용 영역을 정해서</b> 자리도 잡는다', '자리를 잡는 것은 <b>용량 예약</b>이나 <b>영역 RI</b>다'], after = [['saa-03-rack', '다음 실습: 여덟 번째 서버가 뜨지 않는다']];
      return s.open ? { title: '내 말에 들어 있었나요?', text: coach('들어 있던 줄을 눌러 표시해 보세요.', 'sunk'), more: sayMore(s, L) + coach('이제 자리까지 챙길 줄 알아요. 그런데 DB팀은 자리가 넉넉한데도 여덟 번째 서버가 안 뜬대요.'), cta: ['다시 써 보기', 'close'], after, hint: '그림은 모두 열려 있어요. 상황까지 바꿔 가며 보내 볼 수 있어요.' }
        : { ctx: '맡은 서버마다 할인과 자리를 정했어요.', title: '팀장이 다시 물어봐요', text: quote('팀장: “그래서 수강 신청 날, 할인 약정이 있는데 왜 서버가 안 켜졌던 거예요? 다음부터는 어떻게 하죠?”') + coach('지금까지 본 것을 내 말로 답해 보세요. 용어 없이 말해도 좋아요.'), more: sayMore(s, L), cta: ['확인할 줄 보기', 'open'], after, hint: '막히면 그림의 스위치를 바꿔 보며 떠올려 보세요.' };
    }
  }[id]()),
  notes: [
    { t: '리전과 가용 영역', b: '리전은 서울 같은 지역이에요. 그 안에 서로 떨어진 데이터 센터 묶음이 여럿 있고, 하나하나를 가용 영역이라고 해요. 만든 서버는 다른 가용 영역으로 옮길 수 없어요. 본떠서 새로 만들어야 해요.' },
    { t: '리전 RI는 할인만', on: 'full', b: '리전의 어느 가용 영역에서 떠도 깎아 줘요. 자리는 잡지 않아요. Savings Plans도 자리를 잡지 않아요.' },
    { t: '<code>InsufficientInstanceCapacity</code>', on: 'full', b: '그 가용 영역에 지금 빌려줄 온디맨드 서버가 모자랄 때 나오는 오류예요. 약정이 있어도 나올 수 있어요.' },
    { t: '용량 예약', on: 'hold', b: '가용 영역 한 곳의 자리를 잡아요. 약정이 없고 언제든 취소할 수 있어요. 비어 있어도 온디맨드와 같은 요금이 나와요.' },
    { t: '영역 RI', on: 'both', b: '가용 영역 하나에 맞춘 RI예요. 할인과 자리를 함께 줘요. 대신 그 가용 영역에서만 할인돼요. 이미 산 RI도 리전과 가용 영역 사이에서 바꿀 수 있어요.' },
    { t: '약정과 예약을 합치면', on: 'flip', b: '리전 RI와 Savings Plans의 할인은 돌고 있는 서버에 먼저 붙고, 남으면 비어 있는 용량 예약에도 붙어요. 영역 RI의 할인은 용량 예약에 붙지 않아요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이에요. 가용 영역마다 20칸만 그렸고, 행사 날과 점검하는 날에 a가 꽉 찬다고 정했어요. 행사팀과 채점팀의 그림과 청구서에는 신청 서버 10대를 넣지 않았어요. 실제로는 남은 자리 수를 볼 수 없어요.' }
  ]
});
