/* 실습 ② 어느 약정을 살까. 요금은 가상 값: 약정 요금 1시간 60원, 온디맨드 100원. 최대 할인율(72%, 66%)은 공식 값이다. */
const P = {
  ec2sp: { name: 'EC2 Instance Savings Plans', max: 72, line: 'm5 패밀리를 서울에서 쓰면 깎아 준다' },
  csp: { name: 'Compute Savings Plans', max: 66, line: '어떤 서버든, 어디서든 쓰면 깎아 준다' },
  ri: { name: '표준 예약 인스턴스', max: 72, line: 'm5 · 서울 · Linux 서버를 쓰면 깎아 준다' }
};
const BASE = { reg: '서울', fam: 'm5', size: 'xlarge 1대', os: 'Linux' }, ALT = { reg: '도쿄', fam: 'c5', size: 'large 2대', os: 'Windows' };
const CELL = { reg: '리전', fam: '패밀리', size: '크기', os: '운영 체제(OS)' };
/** 약정마다 묶여 있는 칸. 여기가 달라지면 할인이 떨어진다. */
const BOUND = { ec2sp: ['reg', 'fam'], csp: [], ri: ['reg', 'fam', 'os'] };
const fits = (paper, tag) => paper === 'csp' || (!tag.fargate && BOUND[paper].every(k => tag[k] === BASE[k]));
const tagName = t => t.fargate ? 'Fargate' : `${t.fam} · ${t.reg} · ${t.size} · ${t.os}`;

const TEAM = {
  A: { name: 'A팀 · 수강 페이지', need: 'm5와 서울은 3년 그대로. 운영 체제는 내년에 Windows로 바꿀 수도 있어요.', turn: '운영 체제를 바꿈', from: '운영 체제를 바꾼', after: { ...BASE, os: ALT.os }, keep: 'OS를 바꿔도 할인이 이어진다' },
  A2: { name: 'A팀 · 수강 페이지', need: '조건이 바뀌었어요. 내년에 도쿄 리전으로 옮길 수도 있어요.', turn: '도쿄로 옮김', from: '도쿄로 옮긴', after: { ...BASE, reg: ALT.reg }, keep: '도쿄로 옮겨도 할인이 이어진다' },
  B: { name: 'B팀 · 강의 추천', need: '내년에 서버를 없애고 Fargate로 옮길 수도 있어요.', turn: 'Fargate로 옮김', from: 'Fargate로 옮긴', after: { ...BASE, fargate: true }, keep: 'Fargate로 옮겨도 할인이 이어진다' },
  C: { name: 'C팀 · 시범 서비스', need: 'm5 · 서울 · Linux 그대로. 1년 뒤 접을 수도 있고, 그때 남은 약정을 되팔아야 해요.', turn: '서비스를 접음', after: null }
};
function judge(t, p) {
  if (t === 'C') return p === 'ri' ? { c: [['남은 약정을 되팔 수 있다', true]], ok: true, say: '접은 달에 마켓플레이스에 내놓아 남은 2년을 넘겼어요.', bar: 'sold' } : { c: [['남은 약정을 되팔 수 있다', false]], ok: false, say: '서버가 없는 2년 동안 약정 요금이 계속 나왔어요. Savings Plans는 되팔 수 없어요.', bar: 'waste' };
  const T = TEAM[t], k = fits(p, T.after), best = P[p].max === Math.max(...Object.keys(P).filter(x => fits(x, T.after)).map(x => P[x].max));
  const say = !k ? `${T.from} 달부터 덮개가 떨어져 청구서가 두 줄이 됐어요.` : best ? '바꾼 뒤에도 덮개가 붙어 있고, 이어지는 약정 가운데 할인도 가장 커요.' : '할인은 이어졌어요. 그런데 더 크게 깎아 주면서 이어지는 약정이 있었어요.';
  return { c: [[T.keep, k], ['이어지는 약정 가운데 할인이 가장 크다', k ? best : null]], ok: k && best, say, bar: k ? 'on' : 'off' };
}
/** 팀의 서버 이름표: 첫해에는 모두 같고, 1년 뒤에 바뀐다 */
const chip = (t, m) => { const a = TEAM[t].after; if (m < 12) return '<span>m5</span><span>서울</span><span>Linux</span>'; if (!a) return '<span class="x">서버 없음</span>'; return a.fargate ? '<span class="x">Fargate</span>' : ['fam', 'reg', 'os'].map(k => `<span class="${a[k] === BASE[k] ? '' : 'x'}">${a[k]}</span>`).join(''); };
/** 지금 3년이 흐르는 팀은 s.cur, 나머지는 이미 3년이 지났다 */
const month = (s, t) => !s.put[t] ? 0 : s.cur === t ? s.m : 36;
const fine = (s, t) => !!s.put[t] && s.cur !== t && judge(t, s.put[t]).ok;
const teamsOf = s => s.flip ? ['A2', 'B', 'C'] : ['A', 'B', 'C'];
const allFit = s => teamsOf(s).every(t => fine(s, t));

const paper = (p, o = {}) => `<div class="paper" style="--h:${P[p].max}"><div class="ph"><b>${o.plain ? '3년 약정서' : P[p].name}</b><small>3년 동안 꼭 내기로 함</small></div><p class="pl">${o.hide ? '“m5 패밀리를 <span class="veil">아직 안 읽은 줄</span> 쓰면 깎아 준다”' : `“${P[p].line}”`}</p>
  ${o.know ? `<div class="bd">${Object.keys(CELL).map(k => { const v = o.know[k]; return `<span class="${v === undefined ? 'q' : v ? 'free' : 'tie'}">${CELL[k]} <b>${v === undefined ? '?' : v ? '바꿔도 됨' : BASE[k] + '만'}</b></span>`; }).join('')}</div>` : ''}
  ${o.gauge ? `<div class="gz"><small>최대 할인</small><i style="--w:${P[p].max}%"></i><b>${P[p].max}%</b></div>` : ''}</div>`;
const KNOW = p => Object.fromEntries(Object.keys(CELL).map(k => [k, !BOUND[p].includes(k)]));
function nameTag(s, mode) {
  const t = s.tag;
  return `<div class="ntag${t.fargate ? ' fg' : ''}"><div class="ph"><b>${t.fargate ? 'Fargate로 옮긴 서비스' : '지금 쓰는 서버의 이름표'}</b><small>${t.fargate ? '서버를 직접 두지 않고 컨테이너를 돌려요' : mode === 'guess' ? '떨어질 것 같은 칸을 짚어 보세요' : '칸을 누르면 값이 바뀌어요'}</small></div>
  <div class="cells">${Object.keys(CELL).map(k => { const ch = t[k] !== BASE[k], off = t.fargate || (s.only && !s.only.includes(k)); return `<button type="button" data-do="${mode === 'guess' ? 'pick' : 'turn'}" data-v="${k}" data-fk="c-${k}" aria-pressed="${mode === 'guess' ? !!s.pick[k] : ch}" class="${mode === 'guess' ? 'g' : ''}" ${off ? 'disabled' : ''}><small>${CELL[k]}</small><b>${t.fargate ? '—' : t[k]}</b></button>`; }).join('')}</div></div>`;
}
const cover = on => `<div class="cover ${on ? 'on' : 'off'}" role="status"><b>${on ? '할인 덮개가 붙었어요' : '할인 덮개가 떨어졌어요'}</b><small>${on ? '약정에 적힌 사용이에요' : '약정에 적힌 사용이 아니에요'}</small></div>`;
const bill = (s, on) => `<div class="box bill"><h3>1시간 청구서 <small>가상 요금</small></h3>${line('약정 요금 (무조건 냄)', 60, 160, '#5733a6')}${line(on ? '온디맨드 요금' : '약정이 못 덮은 서버의 온디맨드 요금', on ? 0 : 100, 160, '#b3261e', !on)}<div class="sum"><span>합계</span><b class="${on ? 'grn' : 'red'}">${won(on ? 60 : 160)}</b></div></div>`;

const match = (s, o) => { const on = fits(s.paper, s.tag); return `<div class="match"><div class="lay">${nameTag(s, o.mode)}${o.mode === 'guess' ? '' : cover(on)}${paper(s.paper, o)}</div>${bill(s, on)}</div>`; };
const tabs = (s, list, where) => `<div class="box ctl"><small>약정서</small>${seg(['paper', '약정서'], Object.fromEntries(list.map(k => [k, P[k].name])), s.paper)}${where ? `<small>도는 곳</small>${seg(['where', '서비스가 도는 곳'], { ec2: 'EC2 서버', fargate: 'Fargate' }, s.tag.fargate ? 'fargate' : 'ec2')}` : ''}</div>`;

const BOARD = {
  gone: s => match(s, { plain: true, hide: true }),
  four: s => match(s, { mode: s.locked ? '' : 'guess', know: s.know, hide: !('reg' in s.know) }),
  wide: s => tabs(s, ['ec2sp', 'csp'], true) + match(s, { know: KNOW(s.paper), gauge: true }),
  quit(s) {
    const e = s.end, left = 36 - e, ri = s.paper === 'ri', waste = s.sold ? 0 : left;
    return tabs(s, ['ec2sp', 'csp', 'ri']) + `<div class="box"><h3>약정 3년 <small>${P[s.paper].name}</small></h3>
      <div class="term" data-live="term"><div class="tb"><u class="use" style="width:${e / 36 * 100}%">${e > 5 ? '서비스가 쓰는 중' : ''}</u><u class="${s.sold ? 'sold' : 'waste'}" style="width:${left / 36 * 100}%">${left > 8 ? s.sold ? '다른 회사가 이어받음' : '서버는 없는데 약정 요금' : ''}</u></div><div class="yrs"><span>시작</span><span>1년</span><span>2년</span><span>3년</span></div></div>
      <input type="range" min="6" max="36" step="1" value="${e}" data-slide="end" data-fk="end" aria-label="서비스를 접는 달">
      <p class="mut" data-live="endt">서비스를 접는 때: <b>${e === 36 ? '접지 않음' : e % 12 ? `${e}개월 뒤` : `${e / 12}년 뒤`}</b></p>
      <div class="ctl">${ri ? `<button type="button" class="btn${s.sold ? '' : ' go'}" data-do="sell" data-fk="sell" ${left && !s.sold ? '' : 'disabled'}>${s.sold ? '되팔았어요' : '남은 기간 되팔기'}</button><small>예약 인스턴스 마켓플레이스라는 장터에 내놓아요.</small>` : `<button type="button" class="btn" data-do="cancel" data-fk="cancel" ${left ? '' : 'disabled'}>남은 기간 취소하기</button><small>약정서 아래쪽의 취소 단추예요.</small>`}</div></div>
      <div class="box bill" data-live="qb"><h3>서비스를 접은 뒤에 내는 돈 <small>가상 요금</small></h3>${line(s.sold ? '남은 약정 요금 (이어받은 회사가 냄)' : `남은 ${left}개월의 약정 요금`, waste * 730 * 60, 30 * 730 * 60, '#b3261e', waste > 0)}</div>`;
  },
  teams(s) {
    const BAR = { on: ['use', '할인 이어짐'], off: ['waste', '할인 떨어짐'], waste: ['waste', '서버 없이 요금만'], sold: ['sold', '되팖'] }, SAY = { on: '할인이 붙어 있어요', off: '떨어졌어요 · 온디맨드 값도 냄', waste: '붙을 서버가 없어요 · 요금은 나감', sold: '다른 회사가 이어받았어요' };
    return `<div class="box ctl tks">${Object.keys(P).map(p => `<button type="button" class="tok" data-tok="${p}" data-fk="t-${p}" aria-pressed="false">${P[p].name}<small>최대 ${P[p].max}% · ${P[p].line}</small></button>`).join('')}<small class="how">팀의 칸에 끌어다 놓거나, 누른 뒤 칸을 누르세요.</small></div>
      <div class="tms">${teamsOf(s).map(t => { const T = TEAM[t], p = s.put[t], m = month(s, t), turned = m >= 12, r = p && judge(t, p), j = s.cur === t ? null : r, st = !p ? '' : turned ? r.bar : 'on'; return `<div class="box tm${t === 'A2' ? ' turned' : ''}"><h3>${T.name}</h3><p>${T.need}</p><div class="zone slot" data-zone="${t}" role="button" tabindex="0" aria-label="${T.name}의 약정서. ${p ? '지금 ' + P[p].name : '비어 있음'}">${p ? `<span class="cv ${st}" data-live="cv-${t}"><b>${P[p].name}</b><small data-live="cs-${t}">${SAY[st]}</small></span>` : '<span class="mut">약정서를 여기에</span>'}<div class="chips${turned && !T.after ? ' dead' : ''}" data-live="ch-${t}" aria-label="팀의 서버">${chip(t, m)}</div></div>
        <div class="tb sm"><u class="use" style="width:33.3%">첫해</u><u data-live="tb-${t}" class="${turned ? BAR[st][0] : 'none'}" style="width:66.7%">${turned ? BAR[st][1] : '?'}</u>${s.cur === t ? `<s data-live="mk-${t}" style="left:${m / 36 * 100}%"></s>` : ''}</div><small>1년 뒤: ${T.turn}</small>
        ${(j ? j.c : t === 'C' ? [['남은 약정을 되팔 수 있다', null]] : [[T.keep, null], ['이어지는 약정 가운데 할인이 가장 크다', null]]).map(c => cond(c[1], c[0])).join('')}<p class="${j ? j.ok ? 'grn' : 'red' : 'mut'} st">${j ? j.say : p ? '3년이 지나가는 중이에요…' : '놓으면 3년이 지나가요.'}</p></div>`; }).join('')}</div>`;
  },
  fix: s => tabs(s, Object.keys(P), true) + match(s, { know: KNOW(s.paper), gauge: true })
};
const logFit = (s, what) => { const on = fits(s.paper, s.tag); return [...s.log, [what, '청구서', on ? `${tagName(s.tag)} → 할인 적용 · 한 줄` : `${tagName(s.tag)} → 할인 안 됨 · 두 줄`, on ? 'good' : 'bad']]; };
const after = (s, what) => { const on = fits(s.paper, s.tag), n = { ...s, log: logFit(s, what) }; if (n.saw) n.saw = { ...n.saw, [(on ? 'on-' : 'off-') + s.paper + '-' + (s.tag.fargate ? 'fargate' : s.tag.fam + s.tag.reg)]: true }; return n; };

Lab({
  key: 'saa-03-follow.v1',
  steps: [{ id: 'gone', name: '사라진 할인' }, { id: 'four', name: '떨어지는 칸 찾기' }, { id: 'wide', name: '더 넓은 약정' }, { id: 'quit', name: '일찍 접으면' }, { id: 'teams', name: '세 팀의 약정' }, { id: 'fix', name: '틀린 말 고치기' }],
  start: id => ({
    gone: { paper: 'ec2sp', tag: { ...BASE, fam: 'c5' }, only: ['fam'], saw: {}, log: [['석 달 전', '회사', 'm5 서버에 3년 약정을 걺'], ['지난주', 'EC2', '서버를 m5에서 c5로 바꿈'], ['이번 달', '청구서', '약정 요금과 온디맨드 요금이 함께 찍힘', 'bad']] },
    four: { paper: 'ec2sp', tag: { ...BASE }, pick: {}, locked: false, know: {}, log: [] },
    wide: { paper: 'ec2sp', tag: { ...BASE }, saw: {}, log: [] },
    quit: { paper: 'ec2sp', end: 36, sold: false, sawSp: false, log: [] },
    teams: { put: {}, flip: false, cur: null, m: 0, log: [] },
    fix: { paper: 'ec2sp', tag: { ...BASE }, text: '', open: false, marks: {}, log: [] }
  }[id]),
  reached: (id, s) => ({
    gone: () => s.saw['on-ec2sp-m5서울'] && s.saw['off-ec2sp-c5서울'], four: () => Object.keys(s.know).length === 4,
    wide: () => s.saw['on-csp-c5서울'] && s.saw['on-csp-m5도쿄'] && s.saw['on-csp-fargate'], quit: () => s.sawSp && s.sold && s.end === 12, teams: () => s.flip && allFit(s), fix: () => s.open
  }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    ...sayAct,
    pick: (s, k) => ({ ...s, pick: { ...s.pick, [k]: !s.pick[k] } }),
    lock: s => ({ ...s, locked: true }),
    turn(s, k) {
      const to = s.tag[k] === BASE[k] ? ALT[k] : BASE[k];
      // four 와 wide 는 한 번에 한 칸만 바꿔 본다: 다른 칸은 처음 값으로 돌려놓는다
      const n = { ...s, tag: { ...(s.know || s.saw ? BASE : s.tag), [k]: to } };
      if (s.know) n.know = { ...s.know, [k]: fits(s.paper, { ...BASE, [k]: ALT[k] }) };
      return after(n, CELL[k] + ' 바꿈');
    },
    paper: (s, p) => s.paper === p ? null : 'end' in s ? { ...s, paper: p, sold: false, log: [...s.log, ['약정서', '바꿔 끼움', P[p].name]] } : after({ ...s, paper: p }, '약정서 바꿈'),
    where: (s, v) => after({ ...s, tag: { ...BASE, fargate: v === 'fargate' } }, v === 'fargate' ? 'Fargate로' : 'EC2로'),
    sell: s => ({ ...s, sold: true, log: [...s.log, [`${s.end}개월 뒤`, '마켓플레이스', '남은 기간을 다른 회사가 이어받음', 'good']] }),
    cancel: s => ({ ...s, sawSp: true, tried: true, log: [...s.log, [`${s.end}개월 뒤`, 'Savings Plans', '기간 중에는 취소할 수 없음 · 약정 요금이 계속 나옴', 'bad']] }),
    flip: s => ({ ...s, then: 'years', cur: 'A2', flip: true, put: { A2: s.put.A, B: s.put.B, C: s.put.C }, log: [...s.log, ['오늘', 'A팀', '“내년에 도쿄로 옮길 수도 있어요”']] })
  },
  slide: { end: (s, v) => ({ ...s, end: v, sold: false }) },
  drop: (s, p, t) => s.put[t] === p ? null : { ...s, put: { ...s.put, [t]: p }, cur: t, then: 'years' },
  play: {
    // 약정서를 놓은 팀의 3년: 1년 뒤에 서버 이름표가 바뀌고, 맞지 않으면 덮개가 떨어진다
    years: { ms: 2800, at: (s, t) => ({ ...s, m: 36 * t }), end(s) { const t = s.cur, p = s.put[t], j = judge(t, p); return { ...s, cur: null, m: 36, log: [...s.log, ['3년 동안', TEAM[t].name.split(' ·')[0], `${P[p].name}: ${j.say}`, j.ok ? 'good' : 'bad']] }; } }
  },
  view: (id, s) => ({
    gone() {
      const on = fits(s.paper, s.tag), a = s.saw['on-ec2sp-m5서울'], b = s.saw['off-ec2sp-c5서울'], ok = a && b;
      return { ctx: '온라인 강의 회사 · 서버 담당', title: ok ? '할인은 서버가 아니라 “이런 사용”에 붙어요' : a ? '덮개가 다시 붙었어요' : '두 번 내는 것 같아요',
        text: ok ? coach('약정은 서버 한 대를 사 둔 것이 아니에요. <b>“이런 사용에는 깎아 줄게요”</b>라는 약속이에요. 약속에서 벗어난 서버에는 온디맨드 값이 따로 나와요.', 'good') : a ? coach('약정서에는 <code>m5</code>라고 적혀 있어요. 이름표와 맞으니 할인이 붙고 청구서가 한 줄이 됐어요. 다시 <code>c5</code>로 바꿔서 확인해 보세요.') :
          quote('“석 달 전에 3년 약정을 걸었어요. 지난주에 서버를 m5에서 c5로 바꿨는데, 청구서에 약정 요금도 있고 온디맨드 요금도 있어요.”') + coach('<code>m5</code>, <code>c5</code>는 서버 사양의 묶음 이름이에요. 이 묶음을 <b>패밀리</b>라고 해요. 이름표의 패밀리를 옛 값으로 돌려 보세요.', 'sunk'),
        goals: [['옛 패밀리로 돌려서 청구서 보기', a], ['다시 바꿔서 청구서 보기', b]], hint: on ? '덮개가 붙어 있어요.' : '이름표의 “패밀리” 칸을 누르세요.', tips: ['그림에서 “패밀리 c5”라고 적힌 칸을 누르면 값이 바뀌어요.'] };
    },
    four() {
      const n = Object.keys(s.know).length, ok = n === 4, hit = Object.keys(CELL).every(k => !!s.pick[k] === (k === 'reg' || k === 'fam'));
      if (!s.locked) return { ctx: '패밀리를 바꾸면 할인이 떨어졌어요.', title: '다른 칸을 바꾸면 어떻게 될까요?', text: coach('<b>리전</b>은 AWS가 서버를 둔 지역, <b>크기</b>는 같은 패밀리 안에서 서버 한 대의 크기예요. 바꾸면 할인이 <b>떨어질</b> 칸을 모두 짚어 보세요. 틀려도 괜찮아요.'), cta: [Object.values(s.pick).some(Boolean) ? '이대로 예상하고 확인하기' : '떨어질 칸이 없다고 예상하기', 'lock'], hint: '칸을 누르면 표시되고, 다시 누르면 지워져요.' };
      return { title: ok ? '묶인 것은 패밀리와 리전, 둘이에요' : '하나씩 바꿔서 확인해 보세요', text: ok ? fb(hit, hit ? '예상이 모두 맞았어요.' : '예상과 달랐어요 — 괜찮아요! 떨어진 칸은 패밀리와 리전이었어요.') + coach('이 약정의 이름은 <b>EC2 Instance Savings Plans</b>예요. 패밀리 하나, 리전 하나에 묶이는 대신, 크기와 운영 체제는 바꿔도 할인이 따라와요.', 'good') : coach('한 칸을 바꾸면 나머지는 처음 값으로 돌아가요. 약정서 아래의 <b>?</b>가 하나씩 채워져요.'), goals: [[`네 칸 모두 바꿔 보기 (${n}/4)`, ok]], hint: '같은 칸을 다시 누르면 처음 값으로 돌아가요.' };
    },
    wide() {
      const c = s.paper === 'csp', g = [['Compute로 끼우고 패밀리 바꾸기', s.saw['on-csp-c5서울']], ['Compute로 끼우고 리전 바꾸기', s.saw['on-csp-m5도쿄']], ['Compute로 끼우고 Fargate로 옮기기', s.saw['on-csp-fargate']]], ok = g.every(x => x[1]);
      return { ctx: '아까 약정은 패밀리와 리전에 묶여 있었어요.', title: ok ? '무엇을 바꿔도 따라와요. 대신…' : c ? '이번에는 마음껏 바꿔 보세요' : '더 넓게 따라오는 약정도 있어요',
        text: ok ? coach('<b>Compute Savings Plans</b>는 패밀리도 리전도 가리지 않고, 서버 없이 도는 Fargate와 Lambda에도 붙어요.', 'good') + coach('대신 <b>최대 할인</b> 눈금을 보세요. 72%에서 66%로 내려갔죠? 넓게 따라오는 만큼 조금 덜 깎아 줘요.', 'sunk') : coach('약정서를 <b>Compute Savings Plans</b>로 바꿔 끼우고, 패밀리와 리전을 바꿔 보세요. 서비스를 <b>Fargate</b>(서버를 직접 두지 않고 컨테이너를 돌리는 서비스)로도 옮겨 보세요.') + coach('이름에 든 <b>Savings Plans</b>는 “1년이나 3년 동안 시간당 이만큼은 쓸게요”라고 금액을 약속하는 할인이에요.', 'sunk'),
        goals: g, hint: '두 약정서를 번갈아 끼워 보면 차이가 보여요.', tips: ['그림 위쪽에서 Compute Savings Plans를 누르세요.', '패밀리 칸, 리전 칸, 위쪽의 “Fargate”를 차례로 누르세요.'] };
    },
    quit() {
      const g = [['종료 손잡이를 1년에 놓기', s.end === 12], ['Savings Plans를 취소해 보기', s.sawSp], ['남은 2년을 넘길 수 있는 약정 찾기', s.sold && s.end === 12]], ok = g.every(x => x[1]);
      return { ctx: '무엇이 바뀌어도 따라오는 약정까지 봤어요.', title: ok ? '되팔 수 있는 것은 하나뿐이었어요' : s.tried && s.paper !== 'ri' ? '취소가 안 돼요' : '“이 서비스, 1년 뒤에 접을 수도 있대요”',
        text: ok ? coach('<b>표준 예약 인스턴스</b>는 남은 기간을 마켓플레이스에서 다른 회사에 팔 수 있어요. 사려는 곳이 있어야 하고, 판매자 등록 같은 조건도 있어요.', 'good') + coach('<b>예약 인스턴스(RI)</b>는 이름과 달리 서버가 아니에요. 패밀리, 리전, 운영 체제까지 정해 두고 받는 할인이에요.', 'sunk') : s.tried && s.paper !== 'ri' ? coach('Savings Plans는 기간 중에 취소할 수 없어요. 서비스를 접어도 남은 기간의 요금이 나와요. 다른 약정서도 끼워 보세요.', 'warn') : coach('손잡이를 끌어 서비스를 <b>1년 뒤</b>에 접어 보세요. 그리고 약정서를 바꿔 가며 남은 2년을 처리해 보세요.'),
        goals: g, hint: '손잡이를 옮기거나 약정서를 바꾸면 되판 것은 처음으로 돌아가요.', tips: ['두 Savings Plans에서는 “취소하기”를, 다른 하나에서는 그 자리의 단추를 눌러 보세요.', '손잡이를 1년에 두고, 약정서를 표준 예약 인스턴스로 바꾼 뒤 “남은 기간 되팔기”를 누르세요.'] };
    },
    teams() {
      const ok = allFit(s), n = teamsOf(s).filter(t => fine(s, t)).length;
      if (ok && !s.flip) return { title: '세 팀 모두 잘 맞아요', text: coach('약정 셋이 저마다 다른 팀에 맞았어요. <b>앞으로 무엇이 바뀔 수 있는가</b>가 갈림길이었죠.', 'good') + coach('그런데 A팀에서 연락이 왔어요.'), cta: ['A팀 이야기 듣기', 'flip'] };
      return { ctx: s.flip ? 'B팀과 C팀은 그대로예요.' : '약정서 셋의 차이를 모두 봤어요.', title: ok ? '조건 하나에 답이 바뀌었어요' : s.flip ? 'A팀의 계획이 바뀌었어요' : '세 팀에 어떤 약정을 권할까요?',
        text: ok ? coach('바뀔 것이 운영 체제뿐일 때는 EC2 Instance, 리전까지 바뀔 수 있으면 Compute예요.', 'good') + coach('시험에서는 “리전이나 패밀리를 바꿀 수도 있다”, “Fargate도 쓴다”가 Compute Savings Plans를, “남으면 판다”가 표준 RI를 가리켜요.', 'exam') : s.flip ? quote('“내년에 도쿄 리전으로 옮길 수도 있어요.”') + coach('방금까지 맞던 약정서의 덮개가 그대로 붙어 있나요? 그림을 보고 다시 골라 주세요.') : coach('팀마다 <b>앞으로 바뀔 수 있는 것</b>이 달라요. 약정서를 놓으면 3년이 흘러요. 1년 뒤 서버 이름표가 바뀔 때 덮개가 붙어 있는지 보세요.'),
        goals: teamsOf(s).map(t => [TEAM[t].name.split(' ·')[0] + '의 조건 모두 지키기', fine(s, t)]), wait: s.flip ? 'A팀의 약정을 다시 골라 보세요' : `세 팀에 맞춰 보세요 (${n}/3)`, hint: '✕가 켜진 줄이 놓친 조건이에요.', tips: ['팀마다 바뀔 수 있는 칸을 찾고, 그 칸에 묶이지 않은 약정을 고르세요. 둘 이상이면 할인이 큰 쪽이에요.', '리전이나 Fargate가 나오면 Compute, 되팔아야 하면 표준 예약 인스턴스예요.'] };
    },
    fix() {
      const L = ['산 것은 서버가 아니라 <b>할인</b>이다', '쓰든 안 쓰든 <b>기간 내내</b> 내고, 취소할 수 없다', '무엇이 바뀌어도 따라오는지는 <b>종류마다</b> 다르다'];
      return s.open ? { title: '내 말에 들어 있었나요?', text: coach('들어 있던 줄을 눌러 표시해 보세요.', 'sunk'), more: sayMore(s, L) + coach('그림은 이제 모두 열려 있어요. 세 약정서를 마음껏 바꿔 끼워 보세요. 다음 실습은 <b>“약정은 있는데 서버가 안 뜬다”</b>예요. 휴대폰이라면 카드와 복습부터 해도 좋아요.'), cta: ['다시 써 보기', 'close'] }
        : { title: '동료의 말을 고쳐 주세요', text: quote('“Savings Plans는 서버를 미리 사 두는 거죠? 서버를 바꾸면 환불받으면 되고요.”') + coach('어디가 틀렸고 실제로는 어떤지, 내 말로 답해 보세요. 용어 없이 말해도 좋아요.'), more: sayMore(s, L), cta: ['확인할 줄 보기', 'open'], hint: '막히면 그림에서 바꿔 보며 떠올려 보세요.' };
    }
  }[id]()),
  notes: [
    { t: '패밀리와 크기', b: '<code>m5.xlarge</code>에서 점 앞의 <code>m5</code>가 패밀리, 점 뒤의 <code>xlarge</code>가 크기예요. 같은 패밀리 안에서는 크기만 달라요.' },
    { t: '약정은 할인이에요', on: 'gone', b: '서버를 사 두는 것이 아니라, 정해 둔 사용에 할인이 붙어요. 벗어난 서버는 온디맨드 값이 따로 나와요.' },
    { t: 'EC2 Instance Savings Plans', on: 'four', b: '최대 72%. 패밀리 하나와 리전 하나에 묶여요. 크기와 운영 체제는 바꿔도 돼요.' },
    { t: 'Compute Savings Plans', on: 'wide', b: '최대 66%. 패밀리, 리전, 크기, 운영 체제를 바꿔도 되고 Fargate와 Lambda에도 붙어요.' },
    { t: '표준 예약 인스턴스(RI)', on: 'quit', b: '최대 72%. 운영 체제가 바뀌면 할인이 저절로 따라오지 않아요. 남은 기간은 예약 인스턴스 마켓플레이스에서 팔 수 있어요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이고, 패밀리·리전·운영 체제가 달라도 서버 값이 같다고 했어요. 크기는 큰 서버 1대와 작은 서버 2대를 같은 양으로 봤어요. 실제로 되팔려면 판매자 등록, 미국 은행 계좌, 한 달 넘게 남은 기간 같은 조건이 있고, 팔린다는 보장은 없어요.' }
  ]
});
