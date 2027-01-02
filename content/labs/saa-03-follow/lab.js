/* 실습 ② 어느 약정을 살까. 요금은 가상 값: 1시간에 온디맨드 100원, EC2 Instance 와 표준 RI 3년 약정 50원, Compute 3년 약정 60원(1년으로 사면 60원과 70원. 앞 실습의 1년 약정은 60원). 최대 할인율(72%, 66%)은 공식 값이다. */
const P = {
  ec2sp: { name: 'EC2 Instance Savings Plans', max: 72, fee: 50, line: b => `${b.fam} 패밀리를 서울에서 쓰면 깎아 준다` },
  csp: { name: 'Compute Savings Plans', max: 66, fee: 60, line: () => '어떤 서버든, 어디서든 쓰면 깎아 준다' },
  ri: { name: '표준 예약 인스턴스', max: 72, fee: 50, line: b => `${b.fam} · 서울 · Linux 서버를 쓰면 깎아 준다` }
};
const BASE = { reg: '서울', fam: 'm5', size: 'xlarge 1대', os: 'Linux' }, ALT = { reg: '도쿄', fam: 'c5', size: 'large 2대', os: 'Windows' };
/** 추천팀의 새 서버. 이 서버에 맞춰 약정을 살 때는 c5 가 처음 값이다. */
const C5 = { ...BASE, fam: 'c5' }, alt = (b, k) => k === 'fam' && b.fam === 'c5' ? 'r5' : ALT[k];
const CELL = { reg: '리전', fam: '패밀리', size: '크기', os: '운영 체제(OS)' };
/** 약정마다 묶여 있는 칸. 여기가 달라지면 할인이 떨어진다. */
const BOUND = { ec2sp: ['reg', 'fam'], csp: [], ri: ['reg', 'fam', 'os'] };
const fits = (paper, tag, base = BASE) => paper === 'csp' || (!tag.fargate && BOUND[paper].every(k => tag[k] === base[k]));
const tagName = t => t.fargate ? 'Fargate' : `${t.fam} · ${t.reg} · ${t.size} · ${t.os}`;

const TEAM = {
  A: { name: 'A팀 · 강의 게시판', need: 'm5와 서울은 그대로예요. 운영 체제는 내년에 Windows로 바꿀 수도 있어요.', turn: '운영 체제를 바꿈', from: '운영 체제를 바꾼', after: { ...BASE, os: ALT.os }, keep: 'OS를 바꿔도 할인이 이어진다' },
  A2: { name: 'A팀 · 강의 게시판', need: '운영 체제는 그대로 두기로 했어요. 대신 내년에 도쿄 리전으로 옮길 수도 있어요.', turn: '도쿄로 옮김', from: '도쿄로 옮긴', after: { ...BASE, reg: ALT.reg }, keep: '도쿄로 옮겨도 할인이 이어진다' },
  B: { name: 'B팀 · 강의 자막', need: '내년에 서버를 없애고 Fargate로 옮길 수도 있어요.', turn: 'Fargate로 옮김', from: 'Fargate로 옮긴', after: { ...BASE, fargate: true }, keep: 'Fargate로 옮겨도 할인이 이어진다' },
  C: { name: 'C팀 · 학교 사이트', need: 'm5 · 서울 · Linux 그대로예요. 학교가 1년 만에 그만두면, 남은 약정값을 그냥 내고 싶지 않아요.', turn: '학교가 그만둠', after: null }
};
function judge(t, p) {
  if (t === 'C') return p === 'ri' ? { c: [['그만둬도 남은 약정을 넘길 수 있다', true]], ok: true, say: '마켓플레이스에 내놓아 남은 2년을 다른 회사에 넘겼어요.', bar: 'sold' } : { c: [['그만둬도 남은 약정을 넘길 수 있다', false]], ok: false, say: '서버가 없는 2년 동안 약정 요금이 계속 나왔어요. Savings Plans는 되팔 수 없어요.', bar: 'waste' };
  const T = TEAM[t], k = fits(p, T.after), best = P[p].max === Math.max(...Object.keys(P).filter(x => fits(x, T.after)).map(x => P[x].max));
  const say = !k ? `${T.from} 달부터 할인이 사라져 청구서가 두 줄이 됐어요.` : best ? '바꾼 뒤에도 할인이 이어지고, 이어지는 약정 가운데 할인도 가장 커요.' : '할인은 이어졌어요. 그런데 더 크게 깎아 주면서 이어지는 약정이 있었어요.';
  return { c: [[T.keep, k], ['이어지는 약정 가운데 할인이 가장 크다', k ? best : null]], ok: k && best, say, bar: k ? 'on' : 'off' };
}
/** 팀의 서버 사양: 첫해에는 모두 같고, 1년 뒤에 바뀐다 */
const chip = (t, m) => { const a = TEAM[t].after; if (m < 12) return '<span>m5</span><span>서울</span><span>Linux</span>'; if (!a) return '<span class="x">서버 없음</span>'; return a.fargate ? '<span class="x">Fargate</span>' : ['fam', 'reg', 'os'].map(k => `<span class="${a[k] === BASE[k] ? '' : 'x'}">${a[k]}</span>`).join(''); };
/** 지금 3년이 흐르는 팀은 s.cur, 나머지는 이미 3년이 지났다 */
const month = (s, t) => !s.put[t] ? 0 : s.cur === t ? s.m : 36;
const fine = (s, t) => !!s.put[t] && s.cur !== t && judge(t, s.put[t]).ok;
const teamsOf = s => s.flip ? ['A2', 'B', 'C'] : ['A', 'B', 'C'];
const allFit = s => teamsOf(s).every(t => fine(s, t));

const paper = (p, o = {}) => `<div class="paper" style="--h:${P[p].max}"><div class="ph"><b>${o.plain ? '3년 약정서' : P[p].name}</b><small>3년 동안 꼭 내기로 함</small></div><p class="pl">“${P[p].line(o.base || BASE)}”</p>
  ${o.know ? `<div class="bd">${Object.keys(CELL).map(k => { const v = o.know[k]; return `<span class="${v === undefined ? 'q' : v ? 'free' : 'tie'}">${CELL[k]} <b>${v === undefined ? '?' : v ? '바꿔도 됨' : (o.base || BASE)[k] + '만'}</b></span>`; }).join('')}</div>` : ''}
  ${o.gauge ? `<div class="gz"><small>최대 할인</small><i style="--w:${P[p].max}%"></i><b>${P[p].max}%</b></div>` : ''}</div>`;
const KNOW = p => Object.fromEntries(Object.keys(CELL).map(k => [k, !BOUND[p].includes(k)]));
/** mode: why 달라진 칸 짚기 / guess 떨어질 칸 짚기 / 없으면 눌러서 값 바꾸기 */
function nameTag(s, mode) {
  const t = s.tag, base = s.base || BASE, pick = mode === 'guess' || mode === 'why';
  return `<div class="ntag${t.fargate ? ' fg' : ''}"><div class="ph"><b>${t.fargate ? 'Fargate로 옮긴 서비스' : s.month ? s.month === 'now' ? '이번 달의 서버 사양' : '지난달의 서버 사양' : '서버 사양'}</b><small>${t.fargate ? '서버를 직접 두지 않고 컨테이너를 돌려요' : mode === 'why' ? '두 달 사이에 달라진 칸을 눌러 주세요' : mode === 'guess' ? '할인이 사라질 것 같은 칸을 짚어 보세요' : mode === 'look' ? '' : '칸을 누르면 값이 바뀌어요'}</small></div>
  <div class="cells">${Object.keys(CELL).map(k => { const ch = t[k] !== base[k], off = t.fargate || mode === 'look' || (mode === 'guess' && k in s.know); return `<button type="button" data-do="${mode === 'why' ? 'why' : mode === 'guess' ? 'pick' : 'turn'}" data-v="${k}" data-fk="c-${k}" aria-pressed="${pick ? !!s.pick[k] : mode === 'look' ? false : ch}" class="${pick ? 'g' : ''}" ${off ? 'disabled' : ''}><small>${CELL[k]}</small><b>${t.fargate ? '—' : t[k]}</b></button>`; }).join('')}</div></div>`;
}
const cover = on => `<div class="cover ${on ? 'on' : 'off'}" role="status"><b>${on ? '할인이 붙어 있어요' : '할인이 사라졌어요'}</b><small>${on ? '약정서에 적힌 사용이에요' : '약정서에 적힌 사용이 아니에요'}</small></div>`;
const bill = (s, on) => { const fee = P[s.paper].fee; return `<div class="box bill"><h3>${s.month ? s.month === 'now' ? '이번 달 청구서' : '지난달 청구서' : '청구서'} <small>1시간 값 · 가상</small></h3>${line('약정 요금 (무조건 냄)', fee, 160, '#5733a6')}${line(on ? '온디맨드 요금' : '약정에 없는 서버의 온디맨드 요금', on ? 0 : 100, 160, '#b3261e', !on)}<div class="sum"><span>합계</span><b class="${on ? 'grn' : 'red'}">${won(on ? fee : fee + 100)}</b></div></div>`; };

const match = (s, o) => { const on = fits(s.paper, s.tag, s.base); return `<div class="match"><div class="lay">${nameTag(s, o.mode)}${o.mode === 'guess' ? '' : cover(on)}${paper(s.paper, { ...o, base: s.base })}</div>${bill(s, on)}</div>`; };
const tabs = (s, list, where) => `<div class="box ctl"><small>${where ? '살 약정' : '이 약정을 샀다면'}</small>${seg(['paper', '약정'], Object.fromEntries(list.map(k => [k, P[k].name])), s.paper)}${where ? `<small>도는 곳</small>${seg(['where', '서비스가 도는 곳'], { ec2: 'EC2 서버', fargate: 'Fargate' }, s.tag.fargate ? 'fargate' : 'ec2')}` : ''}</div>`;

const BOARD = {
  gone: s => `<div class="box ctl"><small>강의 추천팀의 청구서</small>${seg(['month', '청구서'], { last: '지난달', now: '이번 달' }, s.month)}</div>` + match(s, { plain: true, mode: s.seen.last && s.seen.now && !s.pick.fam ? 'why' : 'look' }),
  four: s => match(s, { plain: Object.keys(s.know).length < 4, mode: s.locked ? '' : 'guess', know: s.know }),
  wide: s => tabs(s, ['ec2sp', 'csp'], true) + match(s, { know: KNOW(s.paper), gauge: true }),
  quit(s) {
    const e = 12, left = 36 - e, ri = s.paper === 'ri', waste = s.sold ? 0 : left;
    return tabs(s, ['ec2sp', 'csp', 'ri']) + `<div class="box"><h3>3년 약정을 샀는데 1년 뒤에 학교가 그만두면 <small>${P[s.paper].name}</small></h3>
      <div class="term" data-live="term"><div class="tb"><u class="use" style="width:${e / 36 * 100}%">사이트가 쓰는 중</u><u class="${s.sold ? 'sold' : 'waste'}" style="width:${left / 36 * 100}%">${s.sold ? '다른 회사가 이어받음' : '서버는 없는데 약정 요금'}</u></div><div class="yrs"><span>시작</span><span>1년</span><span>2년</span><span>3년</span></div></div>
      <div class="ctl">${ri ? `<button type="button" class="btn${s.sold ? '' : ' go'}" data-do="sell" data-fk="sell" ${s.sold ? 'disabled' : ''}>${s.sold ? '되팔았어요' : '남은 2년 되팔기'}</button><small>예약 인스턴스 마켓플레이스라는 장터에 내놓아요.</small>` : `<button type="button" class="btn" data-do="cancel" data-fk="cancel">남은 2년 취소하기</button>${s.tried ? '<small class="red" role="status">취소할 수 없어요. 기간이 끝날 때까지 요금이 나와요.</small>' : ''}`}</div></div>
      <div class="box bill" data-live="qb"><h3>학교가 그만둔 뒤에 내는 돈 <small>가상 요금</small></h3>${line(s.sold ? '남은 약정 요금 (이어받은 회사가 냄)' : `남은 ${left}개월의 약정 요금`, waste * 730 * P[s.paper].fee, 30 * 730 * 60, '#b3261e', waste > 0)}</div>`;
  },
  teams(s) {
    const BAR = { on: ['use', '할인 이어짐'], off: ['waste', '할인 사라짐'], waste: ['waste', '서버 없이 요금만'], sold: ['sold', '되팖'] }, SAY = { on: '할인이 붙어 있어요', off: '할인이 사라졌어요 · 온디맨드 값도 냄', waste: '붙을 서버가 없어요 · 요금은 나감', sold: '다른 회사가 이어받았어요' };
    return `<div class="box ctl tks">${Object.keys(P).map(p => `<button type="button" class="tok" data-tok="${p}" data-fk="t-${p}" aria-pressed="false">${P[p].name}<small>최대 ${P[p].max}% · ${P[p].line(BASE)}</small></button>`).join('')}<small class="how">팀의 칸에 끌어다 놓거나, 누른 뒤 칸을 누르세요.</small></div>
      <div class="tms">${teamsOf(s).map(t => { const T = TEAM[t], p = s.put[t], m = month(s, t), turned = m >= 12, r = p && judge(t, p), j = s.cur === t ? null : r, st = !p ? '' : turned ? r.bar : 'on'; return `<div class="box tm${t === 'A2' ? ' turned' : ''}"><h3>${T.name}</h3><p>${T.need}</p><div class="zone slot" data-zone="${t}" role="button" tabindex="0" aria-label="${T.name}의 약정서. ${p ? '지금 ' + P[p].name : '비어 있음'}">${p ? `<span class="cv ${st}" data-live="cv-${t}"><b>${P[p].name}</b><small data-live="cs-${t}">${SAY[st]}</small></span>` : '<span class="mut">약정서를 여기에</span>'}<div class="chips${turned && !T.after ? ' dead' : ''}" data-live="ch-${t}" aria-label="팀의 서버">${chip(t, m)}</div></div>
        <div class="tb sm"><u class="use" style="width:33.3%">첫해</u><u data-live="tb-${t}" class="${turned ? BAR[st][0] : 'none'}" style="width:66.7%">${turned ? BAR[st][1] : '?'}</u>${s.cur === t ? `<s data-live="mk-${t}" style="left:${m / 36 * 100}%"></s>` : ''}</div><small>1년 뒤: ${T.turn}</small>
        ${(j ? j.c : t === 'C' ? [['그만둬도 남은 약정을 넘길 수 있다', null]] : [[T.keep, null], ['이어지는 약정 가운데 할인이 가장 크다', null]]).map(c => cond(c[1], c[0])).join('')}<p class="${j ? j.ok ? 'grn' : 'red' : 'mut'} st">${j ? j.say : p ? '3년이 지나가는 중이에요…' : '약정서를 놓으면 3년을 미리 그려 봐요.'}</p></div>`; }).join('')}</div>`;
  },
  fix: s => tabs(s, Object.keys(P), true) + match(s, { know: KNOW(s.paper), gauge: true })
};
const logFit = (s, what) => { const on = fits(s.paper, s.tag, s.base); return [...s.log, [what, '청구서', on ? `${tagName(s.tag)} → 할인 적용 · 한 줄` : `${tagName(s.tag)} → 할인 안 됨 · 두 줄`, on ? 'good' : 'bad']]; };
const after = (s, what) => { const on = fits(s.paper, s.tag, s.base), n = { ...s, log: logFit(s, what) }; if (n.saw && on) n.saw = { ...n.saw, [s.paper + '-' + (s.tag.fargate ? 'fargate' : Object.keys(CELL).find(k => s.tag[k] !== s.base[k]) || 'same')]: true }; return n; };

Lab({
  key: 'saa-03-follow.v2',
  steps: [{ id: 'gone', name: '사라진 할인' }, { id: 'four', name: '할인이 사라지는 칸' }, { id: 'wide', name: '더 넓은 약정' }, { id: 'quit', name: '일찍 접으면' }, { id: 'teams', name: '세 팀의 약정' }, { id: 'fix', name: '틀린 말 고치기' }],
  start: id => ({
    gone: { paper: 'ec2sp', tag: C5, month: 'now', seen: { now: true }, pick: {}, miss: null, log: [['석 달 전', '추천팀', '서버에 3년 약정을 삼'], ['지난주', '추천팀', '계산이 밀려서 더 빠른 서버로 바꿈'], ['이번 달', '청구서', '약정 요금과 온디맨드 요금이 함께 찍힘', 'bad']] },
    four: { paper: 'ec2sp', tag: { ...BASE }, pick: {}, locked: false, know: { fam: false }, log: [['방금', '강의 검색 서버', '추천팀이 산 약정의 할인을 이어받음 · m5, 서울', 'good']] },
    wide: { paper: 'ec2sp', base: C5, tag: C5, saw: {}, log: [] },
    quit: { paper: 'ec2sp', sold: false, sawSp: false, log: [] },
    teams: { put: {}, flip: false, cur: null, m: 0, log: [] },
    fix: { paper: 'ec2sp', tag: { ...BASE }, text: '', open: false, marks: {}, log: [] }
  }[id]),
  reached: (id, s) => ({
    gone: () => !!s.pick.fam, four: () => Object.keys(s.know).length === 4,
    wide: () => s.saw['csp-fam'] && s.saw['csp-fargate'], quit: () => s.sawSp && s.sold, teams: () => s.flip && allFit(s), fix: () => s.open
  }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    ...sayAct,
    month(s, m) { if (m === s.month) return null; const n = { ...s, month: m, tag: m === 'now' ? C5 : BASE, seen: { ...s.seen, [m]: true }, miss: null }; return s.seen[m] ? n : { ...n, log: [...s.log, ['지난달', '청구서', 'm5 · 약정 요금 한 줄', 'good']] }; },
    why: (s, k) => k === 'fam' ? { ...s, pick: { fam: true }, miss: null, month: 'now', tag: C5, log: [...s.log, ['까닭', '약정서', 'm5만 적혀 있어서 c5에는 할인이 붙지 않음', 'bad']] } : { ...s, miss: k },
    pick: (s, k) => ({ ...s, pick: { ...s.pick, [k]: !s.pick[k] } }),
    lock: s => ({ ...s, locked: true }),
    turn(s, k) {
      const base = s.base || BASE, to = s.tag[k] === base[k] ? alt(base, k) : base[k];
      // four 와 wide 는 한 번에 한 칸만 바꿔 본다: 다른 칸은 처음 값으로 돌려놓는다
      const n = { ...s, tag: { ...(s.know || s.saw ? base : s.tag), [k]: to } };
      if (s.know) n.know = { ...s.know, [k]: fits(s.paper, { ...BASE, [k]: ALT[k] }) };
      return after(n, CELL[k] + ' 바꿈');
    },
    paper: (s, p) => s.paper === p ? null : 'sold' in s ? { ...s, paper: p, sold: false, tried: false } : after({ ...s, paper: p }, '살 약정 바꿈'),
    where: (s, v) => after({ ...s, tag: { ...(s.base || BASE), fargate: v === 'fargate' } }, v === 'fargate' ? 'Fargate로' : 'EC2로'),
    sell: s => ({ ...s, sold: true, log: [...s.log, ['1년 뒤', '마켓플레이스', '남은 2년을 다른 회사가 이어받음', 'good']] }),
    cancel: s => ({ ...s, sawSp: true, tried: true, log: [...s.log, ['1년 뒤', 'Savings Plans', '기간 중에는 취소할 수 없음 · 약정 요금이 계속 나옴', 'bad']] }),
    flip: s => ({ ...s, then: 'years', cur: 'A2', flip: true, put: { A2: s.put.A, B: s.put.B, C: s.put.C }, log: [...s.log, ['사기 직전', 'A팀', '“내년에 도쿄로 옮길 수도 있어요”']] })
  },
  slide: {},
  drop: (s, p, t) => s.put[t] === p ? null : { ...s, put: { ...s.put, [t]: p }, cur: t, then: 'years' },
  play: {
    // 약정서를 놓은 팀의 3년: 1년 뒤에 서버 사양이 바뀌고, 맞지 않으면 할인이 떨어진다
    years: { ms: 2800, at: (s, t) => ({ ...s, m: 36 * t }), end(s) { const t = s.cur, p = s.put[t], j = judge(t, p); return { ...s, cur: null, m: 36, log: [...s.log, ['3년 동안', TEAM[t].name.split(' ·')[0], `${P[p].name}: ${j.say}`, j.ok ? 'good' : 'bad']] }; } }
  },
  view: (id, s) => ({
    gone() {
      const both = s.seen.last && s.seen.now, ok = !!s.pick.fam;
      return { ctx: '약정을 먼저 산 강의 추천팀의 이야기를 들어요.', title: ok ? '약정서에 c5는 없었어요' : '서버를 바꿨더니 요금이 두 줄이 됐어요',
        text: ok ? coach('약정은 서버 한 대를 사 둔 것이 아니에요. <b>“3년 내내 1시간에 50원씩 낼게요”</b>라고 약속하고, 약정서에 적힌 사용을 할인받는 거예요. 약정서에는 <code>m5</code>만 있어서 <code>c5</code>에는 온디맨드 값이 따로 나왔어요.', 'good') + coach('추천팀에는 CPU가 더 빠른 c5가 필요했어요. m5는 크기를 키워도 CPU 수가 늘 뿐, 하나하나가 빨라지지는 않아요.', 'sunk') + coach('산 약정은 조건이 맞는 우리 회사의 다른 서버에 저절로 붙어요. 할인 없이 돌던 m5 서버인 <b>강의 검색 서버</b>가 이어받아서 약정 요금이 버려지지는 않아요.') :
          quote('추천팀: “석 달 전에 3년 약정을 사서 할인받고 있었어요. 지난주에 강의 추천 계산이 밀려서 더 빠른 서버로 바꿨더니, 약정 요금에 할인 없는 온디맨드 요금까지 나왔어요. 왜죠?”') + coach(both ? '두 달의 서버 사양에서 <b>달라진 칸</b>을 눌러 주세요.' : '지난달 청구서도 눌러서 이번 달과 견줘 보세요.') + coach('<code>m5</code>, <code>c5</code> 같은 서버 사양의 묶음을 <b>패밀리</b>라고 해요.', 'sunk') + (s.miss ? fb(false, `${{ reg: '리전은', size: '크기는', os: '운영 체제는' }[s.miss]} 두 달이 똑같아요.`) : ''),
        goals: [['지난달 청구서와 견줘 보기', both], ['달라진 칸 찾기', ok]], hint: '위쪽의 지난달과 이번 달을 번갈아 눌러 보세요.', wait: both ? '달라진 칸을 눌러 주세요' : '지난달 청구서를 눌러 보세요', tips: ['그림 위쪽의 “지난달”을 누르세요.', '지난달에는 m5, 이번 달에는 c5라고 적힌 칸을 누르세요.'] };
    },
    four() {
      const n = Object.keys(s.know).length, ok = n === 4, hit = !!s.pick.reg && !s.pick.size && !s.pick.os;
      if (!s.locked) return { ctx: '추천팀의 약정은 강의 검색 서버가 이어받았어요.', title: '무엇을 바꾸면 또 할인이 사라질까요?', text: quote('검색팀: “우리 서버는 m5예요. 앞으로 크기를 줄여 두 대로 나누거나, 운영 체제(OS)를 바꾸거나, 도쿄 리전으로 옮길 수도 있어요. 이러면 또 할인이 사라지나요?”') + coach('약정서에 적힌 말을 읽고, 할인이 <b>사라질</b> 칸을 모두 짚어 보세요. 패밀리는 방금 확인해서 빼 두었어요.') + coach('<b>리전</b>은 AWS가 서버를 둔 지역이에요.', 'sunk'), cta: [Object.values(s.pick).some(Boolean) ? '이렇게 예상하고 확인하기' : '사라질 것이 없다고 예상하기', 'lock'], hint: '칸을 누르면 표시되고, 다시 누르면 지워져요.' };
      return { title: ok ? '묶인 것은 패밀리와 리전, 둘이에요' : '하나씩 바꿔서 확인해 보세요', text: ok ? fb(hit, hit ? '예상이 맞았어요.' : '예상과 달랐어요 — 괜찮아요! 셋 가운데 할인이 사라지는 것은 리전뿐이었어요.') + coach('검색팀은 크기와 운영 체제는 바꿔도 돼요. 도쿄로 옮기면 할인이 사라져요.', 'good') + coach('이 약정의 이름은 <b>EC2 Instance Savings Plans</b>예요. 패밀리 하나, 리전 하나에 묶여요.', 'sunk') : coach('한 칸을 바꾸면 나머지는 처음 값으로 돌아가요. 약정서 아래의 <b>?</b>가 하나씩 채워져요.'), goals: [[`세 칸을 바꿔 보기 (${n - 1}/3)`, ok]], hint: '같은 칸을 다시 누르면 처음 값으로 돌아가요.' };
    },
    wide() {
      const c = s.paper === 'csp', g = [['패밀리를 바꿔도 할인이 이어지는 약정 찾기', s.saw['csp-fam']], ['Fargate로 옮겨도 할인이 이어지는 약정 찾기', s.saw['csp-fargate']]], ok = g.every(x => x[1]);
      return { ctx: '이제 약정이 없는 추천팀의 c5 서버 차례예요.', title: ok ? '무엇을 바꿔도 이어져요. 대신…' : '이번에는 할인이 안 사라지는 약정으로요',
        text: ok ? coach('추천팀에는 <b>Compute Savings Plans</b>가 맞아요. 패밀리도 리전도 가리지 않고, Fargate와 Lambda(코드만 올려 실행하는 서비스)에도 붙어요.', 'good') + coach('대신 <b>최대 할인</b>이 72%에서 66%로 내려갔죠? 넓게 이어지는 만큼 조금 덜 깎아 줘요. 그래서 청구서의 약정 요금도 50원이 아니라 60원이에요. 요금은 견주기 쉽게 정한 가상 값이에요.', 'sunk') : quote('추천팀: “c5에도 약정을 새로 사려고요. 계산이 더 늘면 패밀리를 또 바꿀 거고, 언젠가 Fargate로 옮길 수도 있어요. 이번에는 그래도 할인이 안 사라지면 좋겠어요.”') + coach('아직 사기 전이에요. 살 수 있는 약정 둘을 번갈아 놓고, 패밀리와 도는 곳을 바꿔 보세요.') + coach('<b>Fargate</b>는 서버를 직접 두지 않고 컨테이너(앱을 담은 꾸러미)를 돌리는 서비스예요.', 'sunk'),
        goals: g, wait: '할인이 이어지는 약정을 찾아보세요', hint: '살 약정은 그림 위쪽에서 바꿔요.', tips: [c ? '이 약정을 둔 채로 패밀리 칸을 눌러 보세요.' : '그림 위쪽에서 Compute Savings Plans를 눌러 보세요.', 'Compute Savings Plans를 둔 채로 패밀리 칸과 위쪽의 “Fargate”를 차례로 누르세요.'] };
    },
    quit() {
      const g = [['Savings Plans를 취소할 수 있는지 보기', s.sawSp], ['남은 2년을 넘길 수 있는 약정 찾기', s.sold]], ok = s.sawSp && s.sold;
      return { ctx: '이번에는 서버가 아예 없어지는 경우예요.', title: ok ? '되팔 수 있는 것은 하나뿐이었어요' : s.tried ? '취소가 안 돼요' : '학교가 일찍 그만두면 어쩌죠?',
        text: ok ? coach('학교팀에는 <b>표준 예약 인스턴스</b>가 맞아요. 남은 기간을 예약 인스턴스 마켓플레이스라는 장터에서 다른 회사에 팔 수 있어요. 사려는 곳이 있어야 하고, 판매자 등록 같은 조건도 있어요.', 'good') + coach('대신 패밀리, 리전에 운영 체제까지 정해 두고 받는 할인이라, 바뀌면 저절로 이어지지 않아요.', 'sunk') + coach('3년 대신 1년씩 사도 돼요. 1년 만에 끝나면 남는 약정이 없는 대신, 1시간에 50원이 아니라 앞 실습의 1년 약정처럼 60원을 내요.', 'sunk') : quote('학교팀: “학교 한 곳의 전용 사이트를 3년 동안 맡아요. 1년씩 사는 것보다 싼 3년 약정을 사고 싶은데, 1년 만에 끝날 수도 있대요. 다른 서버에는 이미 약정이 다 붙어 있어서, 남은 약정을 이어받을 서버가 없어요.”') + (s.tried ? coach('Savings Plans는 기간 중에 취소할 수 없어요. 다른 약정도 놓아 보세요.', 'warn') : coach('약정을 하나씩 놓고, 남은 2년을 어떻게 할 수 있는지 눌러 보세요. 아직 사기 전이에요.')) + coach('<b>표준 예약 인스턴스</b>는 서버 사양을 정해 1년이나 3년을 약속하는 할인이에요. 줄여서 RI라고 해요.', 'sunk'),
        goals: g, wait: '남은 2년을 처리해 보세요', hint: '약정을 바꾸면 되판 것은 처음으로 돌아가요.', tips: ['두 Savings Plans에서 “남은 2년 취소하기”를 눌러 보고, 다른 약정도 눌러 보세요.', '표준 예약 인스턴스를 고르고 “남은 2년 되팔기”를 누르세요.'] };
    },
    teams() {
      const ok = allFit(s), n = teamsOf(s).filter(t => fine(s, t)).length;
      if (ok && !s.flip) return { title: '세 팀 모두 잘 맞아요', text: coach('약정 셋이 저마다 다른 팀에 맞았어요. <b>앞으로 무엇이 바뀔 수 있는가</b>가 갈림길이었죠.', 'good') + coach('그런데 약정을 사기 직전에 A팀이 다시 왔어요.'), cta: ['A팀 이야기 듣기', 'flip'] };
      return { ctx: s.flip ? '아직 사기 전이에요. B팀과 C팀은 그대로예요.' : '추천팀 소문을 듣고, 약정을 살 세 팀이 물어보러 왔어요.', title: ok ? '조건 하나에 답이 바뀌었어요' : s.flip ? 'A팀의 계획이 바뀌었어요' : '세 팀에 어떤 약정을 권할까요?',
        text: ok ? coach('바뀔 것이 운영 체제뿐일 때는 EC2 Instance, 리전이 바뀔 수 있으면 Compute예요.', 'good') + coach('시험에서는 “리전이나 패밀리를 바꿀 수도 있다”, “Fargate도 쓴다”가 Compute Savings Plans를, “남으면 판다”가 표준 RI를 가리켜요.', 'exam') : s.flip ? quote('A팀: “운영 체제는 안 바꾸기로 했어요. 그런데 일본 학생이 많이 늘어서, 내년에 서버를 도쿄 리전으로 옮길 수도 있어요.”') + coach('방금 권한 약정서로는 어떻게 되는지 그림을 보고, 다시 골라 주세요.') : coach('셋 다 1년씩 사는 것보다 싼 3년 약정을 사고 싶대요. 같은 약정을 1년으로 사면 더 비싸요. Compute라면 1시간에 60원이 아니라 70원이에요. 팀마다 <b>앞으로 바뀔 수 있는 것</b>이 달라요.') + coach('약정서를 놓으면 앞으로 3년을 미리 그려 볼 수 있어요. 아직 산 것은 아니니 바꿔 놓아도 돼요.', 'sunk'),
        goals: teamsOf(s).map(t => [TEAM[t].name.split(' ·')[0] + '의 조건 모두 지키기', fine(s, t)]), wait: s.flip ? 'A팀의 약정을 다시 골라 보세요' : `세 팀에 맞춰 보세요 (${n}/3)`, hint: '✕가 켜진 줄이 놓친 조건이에요.', tips: ['팀마다 바뀔 수 있는 칸을 찾고, 그 칸에 묶이지 않은 약정을 고르세요. 둘 이상이면 할인이 큰 쪽이에요.', '리전이나 Fargate가 나오면 Compute, 남은 기간을 팔아야 하면 표준 예약 인스턴스예요.'] };
    },
    fix() {
      const L = ['산 것은 서버가 아니라 <b>할인</b>이다', '쓰든 안 쓰든 <b>기간 내내</b> 내고, 취소할 수 없다', '무엇이 바뀌어도 할인되는지는 <b>약정마다</b> 다르다'];
      return s.open ? { title: '내 말에 들어 있었나요?', text: coach('들어 있던 줄을 눌러 표시해 보세요.', 'sunk'), more: sayMore(s, L) + coach('약정 고르기는 끝났어요. <span class="only-big">이번에는 수강 신청 날 아침에 급한 연락이 왔어요.</span><span class="only-small">다음 두 실습은 큰 화면용이에요. 휴대폰에서는 분석팀의 아침 이야기로 이어 갈 수 있어요.</span>'), cta: ['다시 써 보기', 'close'], after: [['saa-03-seat', '다음 실습: 약정은 있는데 서버가 안 뜬다', 'only-big'], ['saa-03-sleep', '다음 실습: 아침마다 20분을 기다리는 서버', 'only-small']] }
        : { ctx: '약정을 사러 가기 전에, 새로 온 동료가 물어요.', title: '동료의 말을 고쳐 주세요', text: quote('“Savings Plans는 서버를 미리 사 두는 거죠? 서버를 바꾸면 환불받으면 되고요.”') + coach('어디가 틀렸고 실제로는 어떤지, 내 말로 답해 보세요. 용어 없이 말해도 좋아요.'), more: sayMore(s, L), cta: ['확인할 줄 보기', 'open'], after: [['saa-03-seat', '다음 실습: 약정은 있는데 서버가 안 뜬다', 'only-big'], ['saa-03-sleep', '다음 실습: 아침마다 20분을 기다리는 서버', 'only-small']], hint: '막히면 그림에서 바꿔 보며 떠올려 보세요.' };
    }
  }[id]()),
  notes: [
    { t: '패밀리와 크기', b: '<code>m5.xlarge</code>에서 점 앞의 <code>m5</code>가 패밀리, 점 뒤의 <code>xlarge</code>가 크기예요. 같은 패밀리 안에서는 크기만 달라요.' },
    { t: '약정은 할인이에요', on: 'gone', b: '서버를 사 두는 것이 아니라, 정해 둔 사용에 할인이 붙어요. 벗어난 서버는 온디맨드 값이 따로 나와요. 조건이 맞는 다른 서버가 있으면 그쪽에 저절로 붙어요.' },
    { t: 'Savings Plans', on: 'wide', b: '1년이나 3년 동안 “1시간에 이만큼은 쓸게요”라고 금액을 약속하는 할인이에요. 약속한 금액을 넘긴 만큼은 온디맨드 값이에요. 기간 중에 취소할 수 없어요. 잘못 샀을 때만, 산 지 7일 안이고 같은 달이면 돌려줄 수 있어요(1시간 100달러 이하 약정).' },
    { t: 'EC2 Instance Savings Plans', on: 'four', b: '최대 72%. 패밀리 하나와 리전 하나에 묶여요. 크기와 운영 체제는 바꿔도 돼요.' },
    { t: 'Compute Savings Plans', on: 'wide', b: '최대 66%. 패밀리, 리전, 크기, 운영 체제를 바꿔도 되고 Fargate와 Lambda에도 붙어요.' },
    { t: '표준 예약 인스턴스(RI)', on: 'quit', b: '최대 72%. 표준 말고 전환형도 있는데, 카드에서 견줘 봐요. 운영 체제가 바뀌면 할인이 저절로 따라오지 않아요. 남은 기간은 예약 인스턴스 마켓플레이스에서 팔 수 있어요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이고, 패밀리·리전·운영 체제가 달라도 서버의 온디맨드 값이 같다고 했어요. 크기는 큰 서버 1대와 작은 서버 2대를 같은 양으로 봤어요. 실제로 되팔려면 판매자 등록, 미국 은행 계좌, 한 달 넘게 남은 기간 같은 조건이 있고, 팔린다는 보장은 없어요.' }
  ]
});
