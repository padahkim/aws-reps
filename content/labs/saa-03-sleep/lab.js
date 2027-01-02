/* 실습 ⑤ 밤에 끄기. 시각은 밤 10시부터 지난 분(分). 요금은 가상 값: 서버 1시간 100원, 디스크 1시간 5원. 60일은 공식 한도다.
   꺼지는 데 10분, 다시 켜지는 데 0분으로 그린 것은 이 모형의 단순화다. */
const END = 690, NINE = 660, READY = 680, OFF = 10;
/** 막대의 눈금: 꺼지는 10분과 아침 30분은 넓게 펴서 그린다 (꺼지는 중과 20분을 기다리는 것이 보이게) */
const UMAX = 94, U = m => m <= OFF ? m * 1.6 : m <= NINE ? 16 + (m - OFF) * .08 : 68 + (m - NINE) * 26 / 30, M = u => u <= 16 ? Math.round(u / 1.6) : u <= 68 ? Math.round((u - 16) / .8) * 10 + OFF : NINE + Math.round((u - 68) * 30 / 26);
const HOW = { on: '켜 두기', stop: '중지', hib: '최대 절전' };
const clock = m => { const h = (22 + Math.floor(m / 60)) % 24, mm = String(m % 60).padStart(2, '0'); return `${h >= 22 ? '밤 ' + (h - 12) : h === 0 ? '밤 12' : h < 6 ? '새벽 ' + h : '아침 ' + h}시${mm === '00' ? '' : ' ' + mm + '분'}`; };

/** 두 줄의 시간 막대: [시작, 끝, 글, 종류] */
const AWS = { on: [[0, END, '실행 중', 'run']], stop: [[0, NINE, '중지됨', 'off'], [NINE, END, '실행 중', 'run']], hib: [[0, OFF, '꺼지는 중', 'ing'], [OFF, NINE, '중지됨 (최대 절전)', 'off'], [NINE, END, '실행 중', 'run']] };
const TEAM = { on: [[0, NINE, '안 씀', 'off'], [NINE, END, '바로 씀', 'run']], stop: [[0, NINE, '안 씀', 'off'], [NINE, READY, '20분 기다림', 'bad'], [READY, END, '씀', 'run']], hib: [[0, NINE, '안 씀', 'off'], [NINE, END, '바로 씀', 'run']] };
/** 그 시각의 서버 속. mem: full 가득 / empty 비었음 / load 다시 올리는 중 */
function inside(how, m) {
  if (how === 'on' || m === 0) return { mem: 'full', save: false, on: true };
  if (m < NINE) return { mem: how === 'hib' && m < OFF ? 'full' : 'empty', save: how === 'hib', on: false };
  return how === 'hib' ? { mem: 'full', save: true, on: true } : { mem: m < READY ? 'load' : 'full', save: false, on: true };
}
const nightBill = (how, m) => { const n = Math.min(m, NINE); return { srv: how === 'on' ? n / 60 * 100 : how === 'hib' ? Math.min(n, OFF) / 60 * 100 : 0, disk: n / 60 * 5 }; };

function server(s, o = {}) {
  const x = inside(s.how, s.m), box = (k, name, sub, body, cls) => { const g = o.guess; return `<${g ? 'button type="button" data-do="guess" data-v="' + k + '" data-fk="g-' + k + '" aria-pressed="' + !!s.guess[k] + '"' : 'div'} class="in ${cls}"><span class="ph"><b>${name}</b><small>${sub}</small></span><span class="has">${body}</span>${g ? `<em>${s.guess[k] ? '남아 있을 것 같아요' : '사라질 것 같아요'}</em>` : ''}</${g ? 'button' : 'div'}>`; };
  const mem = { full: '<u>펼쳐 둔 어제 분석</u>', empty: '<u class="no">비어 있음</u>', load: '<u class="ld">다시 펼치는 중…</u>' }[x.mem];
  return `<div class="srv" data-live="srv"><div class="ph"><b>분석 서버</b><small class="${x.on ? 'grn' : ''}">${x.on ? '켜져 있음' : s.how === 'hib' && s.m < OFF ? '메모리 내용을 디스크에 적는 중' : '꺼져 있음'}</small></div><div class="ins">${box('mem', '메모리', '일할 때 펼쳐 두는 책상', mem, x.mem)}<span class="arr" aria-hidden="true">${s.how === 'hib' && !o.guess ? x.on && s.m >= NINE ? '←' : x.save ? '→' : '⇄' : ''}</span>${box('disk', '디스크 (EBS)', '파일을 넣어 두는 서랍', `<u>프로그램과 파일</u>${x.save ? '<u class="sv">메모리 내용 저장본</u>' : ''}`, 'disk')}</div></div>`;
}
const bar = (name, list, m) => `<div class="bar"><small>${name}</small><div>${list.map(([a, b, t, k]) => `<u class="${k}" style="left:${U(a) / UMAX * 100}%;width:${(U(b) - U(a)) / UMAX * 100}%">${t}</u>`).join('')}<i style="left:${U(m) / UMAX * 100}%"></i></div></div>`;
const night = (s, lock) => `<div class="box tm"><div data-live="bars">${bar('AWS가 말하는 상태', AWS[s.how], s.m)}${bar('분석팀이 겪는 상태', TEAM[s.how], s.m)}</div>
  <div class="bar sl"><small data-live="now"><b>${clock(s.m)}</b></small><input type="range" min="0" max="${UMAX}" step="1" value="${Math.round(U(s.m))}" data-slide="m" data-fk="m" aria-label="시각. 밤 10시부터 아침 9시 30분까지" ${lock ? 'disabled' : ''}></div>
  <div class="tick"><span>밤 10시</span><span class="nine">아침 9시</span><span>9시 30분</span></div></div>`;
const nBill = s => { const b = nightBill(s.how, s.m); return `<div class="box bill" data-live="bill"><h3>밤 10시부터 아침 9시까지 <small>가상 요금</small></h3>${line('서버 요금', b.srv, 1100, 'var(--blue)', b.srv > 100)}${line('디스크 요금', b.disk, 1100, 'var(--vio)')}</div>`; };
const nConds = how => [['아침 9시에 바로 이어 쓴다', how !== 'stop'], ['밤사이 서버 요금이 멈춘다', how !== 'on']];
/** 고르는 단추이자 지금까지 보낸 결과표 */
const tried = (s, f, t) => `<div class="tr" role="group" aria-label="${t}">${Object.entries(HOW).map(([k, n]) => `<button type="button" class="box" data-do="how" data-v="${k}" data-fk="how-${k}" aria-pressed="${s.how === k}"><b>${n}</b>${f(k).map(c => cond(s.did[k] ? c[1] : null, c[0])).join('')}</button>`).join('')}</div>`;
const ro = h => h === 'hib' ? '으로' : '로';
const how = (s, t) => `<div class="box ctl"><small>${t}</small>${seg(['how', t], HOW, s.how)}</div>`;

const qConds = h => [['석 달 동안 중간에 챙길 일이 없다', h !== 'hib'], ['석 달 동안 서버 요금이 멈춘다', h !== 'on']];
const quarter = s => { const d = s.d, over = s.how === 'hib' && d > 60, seen = s.did.hib || over; return `<div class="box tm"><div data-live="q"><div class="bar"><small>서버 상태</small><div>${s.how === 'on' ? '<u class="run" style="left:0;width:100%">실행 중</u>' : s.how === 'stop' ? '<u class="off" style="left:0;width:100%">중지됨</u>' : !seen ? '<u class="off" style="left:0;width:100%">중지됨 (최대 절전)</u>' : '<u class="off" style="left:0;width:66.7%">중지됨 (최대 절전)</u><u class="bad" style="left:66.7%;width:33.3%">지원하지 않음</u>'}<i style="left:${d / 90 * 100}%"></i></div></div></div>
  <div class="bar sl"><small data-live="qd"><b>${d ? d + '일째' : '오늘'}</b></small><input type="range" min="0" max="90" step="5" value="${d}" data-slide="d" data-fk="d" aria-label="꺼 둔 날수"></div><div class="tick q"><span>오늘</span>${seen ? '<span class="lim">60일</span>' : ''}<span>90일</span></div>
  <p class="over" data-live="qo">${over ? '지원하는 60일을 넘겼어요. 그 전에 켜고, 중지하고, 다시 켰어야 해요.' : s.how === 'hib' ? '메모리 내용을 디스크에 적어 두고 꺼져 있어요.' : s.how === 'on' ? '쓰지 않는 서버가 계속 돌고 있어요.' : '메모리는 비었지만 남길 것이 없고, 맞춰 둔 프로그램은 디스크에 있어요.'}</p></div>
  <div class="box bill" data-live="qb"><h3>${d}일 동안 <small>가상 요금</small></h3>${line('서버 요금', s.how === 'on' ? d * 2400 : 0, 216000, 'var(--blue)', s.how === 'on' && d > 0)}${line('디스크 요금', d * 120, 216000, 'var(--vio)')}</div>`; };

const STEP = ['최대 절전을 건다', '메모리 내용을 디스크에 적는다', '서버가 꺼지고 서버 요금이 멈춘다', '아침에 서버를 다시 켠다', '메모리 내용이 돌아와 하던 일을 잇는다'], MIX = [3, 1, 4, 0, 2];
const right = s => s.slot.every((t, i) => t === i);
const order = s => { const full = s.slot.every(t => t !== null), rest = MIX.filter(i => !s.slot.includes(i)); return `<div class="ord"><div class="tray">${rest.length ? rest.map(i => `<button type="button" class="tok" data-tok="${i}" data-fk="o-${i}" aria-pressed="false">${STEP[i]}</button>`).join('') : '<small>카드를 모두 놓았어요.</small>'}</div>
  <ol>${s.slot.map((t, i) => `<li><b>${i + 1}</b><div class="zone" data-zone="${i}" role="button" tabindex="0" aria-label="${i + 1}번째 칸. ${t === null ? '비어 있음' : STEP[t]}">${t === null ? '<span class="mut">여기에 놓기</span>' : `<button type="button" class="tok" data-tok="${t}" data-fk="o-${t}" aria-pressed="false">${STEP[t]}</button>`}</div>${full ? mk(t === i) : mk(null)}</li>`).join('')}</ol></div>`; };
const sw = (k, t, on, sub) => `<button type="button" class="sw" role="switch" aria-checked="${on}" data-do="${k}" data-fk="${k}"><i></i><span><b>${t}</b><small>${sub}</small></span></button>`;

const BOARD = {
  wait: s => server(s, { guess: !s.locked }) + night(s, !s.locked) + nBill(s),
  save: s => tried(s, nConds, '밤 10시에 할 일') + server(s) + night(s) + nBill(s),
  late: s => `<div class="two"><div class="box old"><h3>지금 쓰는 분석 서버</h3><small>최대 절전을 켜지 않고 만들었어요.</small>${sw('old', '최대 절전', false, '꺼져 있음')}${s.old ? '<p class="msg red" role="status">켤 수 없어요. 최대 절전은 <b>서버를 처음 만들 때만</b> 켤 수 있어요. 중지해 두어도 마찬가지예요.</p>' : ''}</div>
    <div class="box new"><h3>새 분석 서버 만들기</h3><small>스위치를 정하고 만들기를 누르세요.</small>${sw('nh', '최대 절전', s.nh, '밤에 메모리 내용을 남긴다')}${sw('ne', '루트 디스크 암호화', s.ne, '디스크에 적힌 내용을 암호로 잠근다')}<button type="button" class="btn go" data-do="make" data-fk="make">서버 만들기</button>${s.res ? `<p class="msg ${s.res === 'ok' ? 'grn' : 'red'}" role="status">${RES[s.res]}</p>` : ''}</div></div>`,
  flip: s => tried(s, qConds, '석 달 동안 할 일') + quarter(s),
  order: s => s.free ? how(s, '밤 10시에 할 일') + server(s) + night(s) + nBill(s) : order(s)
};
const RES = {
  ok: '만들었어요. 이제 밤마다 최대 절전할 수 있어요.',
  enc: '서버가 만들어지기 전에 거부됐어요. 최대 절전은 메모리 내용을 루트 디스크에 적기 때문에, 그 디스크가 암호화돼 있어야 해요.',
  no: '서버는 만들어졌어요. 하지만 최대 절전을 켜지 않아서 밤에 중지만 할 수 있어요. 나중에 켤 수도 없어요.'
};
const note = (s, a, b, c, k) => ({ ...s, log: [...s.log, [a, b, c, k]] });
const morning = s => {
  const n = { ...s, m: END, woke: true }; if (n.did) n.did = { ...s.did, [s.how]: true };
  const b = nightBill(s.how, END), L = { on: [['밤사이', '청구서', `서버 요금 ${won(b.srv)}`, 'bad'], ['아침 9시', '분석팀', '바로 이어서 씀', 'good']], stop: [['밤 10시', 'EC2', '중지 · 메모리는 지워지고 디스크는 남음'], ['아침 9시', '분석팀', '어제 분석을 다시 펼치느라 20분 기다림', 'bad']], hib: [['밤 10시', 'EC2', '메모리 내용을 디스크에 적고 꺼짐'], ['아침 9시', '분석팀', '메모리 내용이 돌아와 바로 이어서 씀', 'good']] }[s.how];
  return { ...n, log: [...s.log, ...L] };
};
const spring = s => note({ ...s, d: 90, did: { ...s.did, [s.how]: true } }, '석 달 뒤', HOW[s.how], { on: '서버 요금 216,000원', stop: '서버 요금 없이 석 달을 보냄', hib: '60일을 넘겨 지원하지 않는 상태가 됨' }[s.how], s.how === 'stop' ? 'good' : 'bad');
const nightAt = t => M(Math.round(UMAX * t));

Lab({
  key: 'saa-03-sleep.v2',
  steps: [{ id: 'wait', name: '기다리는 20분' }, { id: 'save', name: '세 가지 밤' }, { id: 'late', name: '지금 서버와 새 서버' }, { id: 'flip', name: '석 달 꺼 둘 서버' }, { id: 'order', name: '안내문 만들기' }],
  start: id => ({
    wait: { how: 'stop', m: 0, guess: {}, locked: false, log: [['어제', '분석팀', '아침에 켜고 어제 하던 분석을 다시 펼치는 데 20분 걸림']] },
    save: { how: 'stop', m: END, did: { stop: true }, log: [['어젯밤', '중지', '서버 요금은 멈췄지만 아침에 20분을 기다림', 'bad']] },
    late: { old: false, nh: false, ne: false, res: null, log: [] },
    flip: { how: 'hib', d: 0, did: {}, log: [['오늘', '정산팀', '“분석팀처럼 최대 절전으로 해 주세요”']] },
    order: { slot: [null, null, null, null, null], free: false, how: 'hib', m: 0, log: [] }
  }[id]),
  reached: (id, s) => ({ wait: () => !!s.woke, save: () => !!s.did.hib, late: () => s.old && s.res === 'ok', flip: () => s.how === 'stop' && !!s.did.stop, order: () => s.free || right(s) }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    guess: (s, k) => ({ ...s, guess: { ...s.guess, [k]: !s.guess[k] } }),
    how: (s, h) => h === s.how ? null : 'd' in s ? { ...s, how: h, d: 0 } : { ...s, how: h, m: 0 },
    old: s => s.old ? null : note({ ...s, old: true }, '오늘', '지금 서버', '최대 절전을 켤 수 없음 · 만들 때만 정할 수 있음', 'bad'),
    nh: s => ({ ...s, nh: !s.nh, res: null }), ne: s => ({ ...s, ne: !s.ne, res: null }),
    make(s) { const res = !s.nh ? 'no' : s.ne ? 'ok' : 'enc'; return note({ ...s, res }, '오늘', '새 서버', { ok: '최대 절전을 켜고 암호화한 서버를 만듦', enc: '만들기 전에 거부 · 루트 디스크가 암호화되지 않음', no: '최대 절전 없이 만들어짐' }[res], res === 'ok' ? 'good' : 'bad'); },
    free: s => ({ ...s, free: true })
  },
  slide: { m: (s, u) => ({ ...s, m: M(u) }), d: (s, d) => ({ ...s, d }) },
  slideEnd: { m(s, u) { const m = M(u); return m === s.m ? null : m === END ? morning(s) : { ...s, m }; }, d: (s, d) => d === s.d ? null : d === 90 ? spring(s) : { ...s, d } },
  drop(s, tok, zone) {
    const t = +tok, z = +zone, from = s.slot.indexOf(t); if (from === z) return null;
    const slot = [...s.slot]; if (from >= 0) slot[from] = slot[z]; slot[z] = t;
    return { ...s, slot };
  },
  play: {
    first: { ms: 3200, at: (s, t) => ({ ...s, locked: true, m: nightAt(t) }), end: s => morning({ ...s, locked: true }) },
    night: { ms: 2800, at: (s, t) => ({ ...s, m: nightAt(t) }), end: morning },
    months: { ms: 2000, at: (s, t) => ({ ...s, d: Math.round(90 * t / 5) * 5 }), end: spring }
  },
  view: (id, s) => ({
    wait() {
      const ok = s.locked && s.m === END, g = !!s.guess.disk && !s.guess.mem;
      if (!s.locked) return { ctx: '온라인 강의 회사 · 분석팀', title: '아침마다 20분을 기다려요', text: quote('분석팀: “요금을 아끼려고 분석 서버를 밤 10시에 끄기 시작했어요. 그랬더니 아침마다 어제 하던 분석을 20분씩 다시 펼쳐요. 분석 도구에 저장 기능이 없어서 사람이 화면을 보며 다시 불러와야 해요. 서버만 일찍 켜 둬도 소용없고요.”') + coach('지금은 밤 10시에 서버를 <b>중지</b>하고 있어요. 아침에 내용이 남아 있을 칸은 어디일까요? 그림의 <b>메모리</b>와 <b>디스크</b>를 눌러 정하세요.') + coach('그림의 <b>EBS</b>는 EC2 서버에 붙여 쓰는 디스크 서비스예요.', 'sunk'), cta: ['이렇게 예상하고 밤 보내기', 'play:first'], hint: '칸을 누르면 “남는다”와 “사라진다”가 바뀌어요. 틀려도 괜찮아요.' };
      return ok ? { title: '디스크는 남고 메모리는 비었어요', text: fb(g, g ? '예상이 맞았어요.' : '예상과 달랐어요 — 괜찮아요!') + coach('<b>중지</b>하면 메모리는 지워져요. 그래서 펼쳐 둔 분석이 사라지고 20분을 기다렸어요. 디스크(EBS)에 있는 프로그램과 파일은 그대로예요.', 'good') + coach('요금도 보세요. 서버 요금은 멈췄지만 <b>디스크 요금은 밤새</b> 나왔어요.', 'sunk'), hint: '시간 손잡이를 끌어 밤사이를 다시 볼 수 있어요.' }
        : { title: clock(s.m), text: coach('손잡이를 오른쪽 끝까지 끌면 아침이 와요.'), hint: '' };
    },
    save() {
      const ok = s.did.hib, all = ok && s.did.on;
      return { ctx: '중지하면 메모리가 비워졌어요.', title: ok ? '최대 절전만 둘 다 지켰어요' : '아침에 바로 쓰면서 요금도 아낄 수 있을까요?',
        text: ok ? coach('<b>최대 절전</b>은 메모리 내용을 루트 디스크(서버가 켜질 때 쓰는 디스크)에 적어 두고 꺼요. 아침에 켜면 그 내용을 다시 메모리로 올려서 하던 일을 이어요.', 'good') + coach(`꺼지는 잠깐은 서버 요금이 나오고, 꺼진 뒤에는 멈춰요. 디스크 요금은 이번에도 나와요.${all ? '' : ' 켜 두는 밤도 보내서 견줘 볼 수 있어요.'}`, 'sunk') : quote('분석팀: “밤사이 서버 요금은 지금처럼 아끼고 싶어요. 그런데 아침 9시에는 어제 하던 데서 바로 이어 쓰고 싶어요.”') + coach('끄는 방법에는 중지 말고 <b>최대 절전</b>도 있어요. 둘 다 되는 연습용 서버로 확인해 봐요. <b>중지</b>한 밤은 방금 본 대로 채워 뒀어요. 그림 맨 위에서 다른 방법을 골라 밤을 보내 보세요.'),
        goals: [['두 조건을 모두 지키는 밤 찾기', ok]], cta: s.m === END ? undefined : [`“${HOW[s.how]}”${ro(s.how)} 아침까지 보내기`, 'play:night'], wait: '밤 10시에 할 일을 바꿔 보세요', hint: '보낸 밤의 결과가 맨 위 칸에 남아요.', tips: ['남은 두 방법으로 밤을 보내 보세요.', '“최대 절전”을 고르고 아침까지 보내 보세요.'] };
    },
    late() {
      const ok = s.old && s.res === 'ok';
      return { ctx: '연습용 서버에서는 최대 절전이 잘 됐어요.', title: ok ? '처음 만들 때 정해야 해요' : s.old ? '그럼 새로 만들어야겠네요' : '지금 쓰는 서버에도 최대 절전을 켤 수 있을까요?',
        text: ok ? coach('최대 절전은 <b>서버를 처음 만들 때만</b> 켤 수 있고, 루트 디스크는 <b>암호화</b>돼 있어야 해요. 메모리에 있던 비밀번호 같은 것도 디스크에 적히기 때문이에요.', 'good') : s.old ? coach('쓰던 서버를 통째로 본뜬 <b>AMI</b>로 새 서버를 만들면, 깔아 둔 프로그램과 파일이 그대로 옮겨 가요.') + coach('새 서버에서 밤마다 최대 절전하려면 무엇을 켜야 할까요? 정하고 만들어 보세요.') : quote('분석팀: “좋은데요! 그럼 지금 쓰는 분석 서버에서도 최대 절전을 쓸 수 있게 켜 주세요.”') + coach('분석팀 서버의 최대 절전 스위치를 눌러 보세요.'),
        goals: [['지금 쓰는 서버에 최대 절전 켜 보기', s.old], ...(s.old ? [['최대 절전이 되는 새 서버 만들기', s.res === 'ok']] : [])], wait: s.old ? '새 서버를 만들어 보세요' : '스위치를 눌러 보세요', hint: s.old ? '안 되면 까닭이 단추 아래에 나와요.' : '', tips: s.old ? ['최대 절전을 켜고 만들어 보세요. 안 되면 단추 아래의 까닭을 읽어 보세요.', '새 서버의 스위치 둘을 모두 켜고 “서버 만들기”를 누르세요.'] : ['그림 왼쪽의 “최대 절전” 스위치를 누르세요.'] };
    },
    flip() {
      const ok = s.how === 'stop' && !!s.did.stop, h = s.did.hib && s.how === 'hib', on = s.did.on && s.how === 'on';
      return { ctx: '분석팀 이야기를 듣고 정산팀도 부탁해 왔어요.', title: ok ? '이번에는 중지가 답이에요' : h ? '60일을 넘겼어요' : on ? '석 달 내내 서버 요금이 나왔어요' : '석 달에 한 번 켜는 서버예요',
        text: ok ? coach('최대 절전은 <b>60일까지만</b> 지원해요. 메모리에 남길 것이 없고 오래 꺼 둔다면 <b>중지</b>로 충분해요.', 'good') + coach('서버를 통째로 본뜬 AMI를 남겨 두면, 서버를 지웠다가 다시 만들어도 프로그램이 그대로예요. 대신 AMI를 보관하는 요금이 나오고, 켤 때마다 서버를 새로 만들어야 해요.', 'sunk') + coach('시험에서는 “준비가 오래 걸리는 서버를 껐다가 빨리 이어 쓴다”가 최대 절전을 가리켜요. 꺼 둘 기간이 60일을 넘는지도 함께 보세요.', 'exam') : h ? coach('AWS는 최대 절전 상태로 60일 넘게 두는 것을 지원하지 않아요. 석 달을 꺼 두려면 중간에 켰다가, 중지하고, 다시 켠 다음 또 최대 절전을 걸어야 해요. 다른 방법으로 다시 보내 보세요.', 'warn') : on ? coach('아무도 쓰지 않는 서버가 계속 돌았어요. 다른 방법으로 다시 보내 보세요.', 'warn') : quote('정산팀: “분기 정산 서버는 석 달에 한 번 켜요. 켤 때마다 계산을 처음부터 새로 시작하고요. 공들여 맞춰 둔 프로그램이 있어서 서버는 지우지 않고 그대로 둘 거예요. 만들 때 최대 절전도 켜 뒀으니, 분석팀처럼 최대 절전으로 해 주세요.”') + coach(s.did.hib || s.did.on || s.did.stop ? '고른 방법으로 석 달을 보내 보세요.' : '부탁받은 대로 골라 뒀어요. 바꿀 것이 있으면 바꾼 뒤 석 달을 보내 보세요.'),
        goals: [['두 조건을 모두 지키는 방법 찾기', ok]], cta: s.d === 90 ? undefined : [`“${HOW[s.how]}”${ro(s.how)} 석 달 보내기`, 'play:months'], wait: '다른 방법을 골라 보세요', hint: '분석 서버와 무엇이 다른지 보세요.', tips: ['켤 때마다 새로 시작한다면, 메모리에 남길 것이 있을까요?', '“중지”를 고르고 석 달을 보내 보세요.'] };
    },
    order() {
      const full = s.slot.every(t => t !== null), n = s.slot.filter((t, i) => t === i).length, after = [['saa-03-cards', '다음: EC2 카드 보기']], end = coach('섹션 3의 실습은 여기까지예요. 실습에서 못 다룬 이름과 쓰임은 <b>카드</b>에서 만나요.');
      if (s.free) return { title: '마음껏 밤을 보내 보세요', text: coach('세 방법을 바꿔 가며 시간 손잡이를 끌어 보세요.') + end, after, hint: '' };
      return { ctx: '분석팀이 이제 직접 해 보겠대요.', title: right(s) ? '안내문이 완성됐어요' : full ? `${n}장이 제자리예요` : '분석팀에 줄 안내문을 만들어요', text: right(s) ? coach('끄기 <b>전에</b> 적고, 켠 <b>뒤에</b> 되살려요. 메모리에 있던 비밀번호 같은 것도 적히니 디스크가 암호화돼 있어야 하고, 디스크 요금은 계속 나와요.', 'good') + end : full ? coach('✕가 켜진 칸의 카드를 서로 바꿔 보세요.', 'warn') : quote('분석팀: “밤마다 우리가 직접 할게요. 최대 절전을 걸면 무슨 일이 일어나는지 순서대로 적어 주세요.”') + coach('카드 다섯 장을 일어나는 순서대로 놓아 보세요. 카드를 누른 뒤 칸을 눌러도 돼요.'),
        goals: right(s) ? null : [[`다섯 장을 순서대로 놓기 (${s.slot.filter(t => t !== null).length}/5)`, right(s)]], cta: right(s) ? ['마음대로 밤 보내 보기', 'free'] : undefined, after, hint: '놓은 카드도 다시 옮길 수 있어요.', tips: ['메모리 내용은 서버가 꺼지기 전에 적어야 남아요.', '건다 → 적는다 → 꺼진다 → 켠다 → 돌아온다 순서예요.'] };
    }
  }[id]()),
  notes: [
    { t: '메모리와 디스크', b: '메모리는 일할 때 펼쳐 두는 책상, 디스크는 파일을 넣어 두는 서랍이에요. EC2 서버의 디스크로는 보통 EBS를 써요. 자세한 것은 섹션 9에서 봐요.' },
    { t: '중지', on: 'wait', b: '서버 요금이 멈춰요. 메모리는 지워지고 EBS 디스크는 남아요. 디스크 요금은 계속 나와요. ‘밤에만 일하는 서버의 청구서’ 실습에서는 디스크 요금을 빼고 셌어요.' },
    { t: '최대 절전', on: 'save', b: '메모리 내용을 루트 디스크에 적고 꺼요. 다시 켜면 하던 일을 이어요. 꺼진 동안 서버 요금은 멈추고 디스크 요금은 나와요. 중지와 마찬가지로, 다시 켤 때 그 가용 영역에 자리가 있어야 해요.' },
    { t: '최대 절전의 조건', on: 'late', b: '처음 만들 때만 켤 수 있어요. 루트 디스크는 암호화된 EBS여야 하고, 메모리 내용을 담을 만큼 커야 해요.' },
    { t: 'Auto Scaling 그룹의 서버', on: 'late', b: '서버 수를 알아서 맞추는 묶음(섹션 4)에 든 서버는 직접 최대 절전시키지 마세요. 그룹이 고장으로 보고 새 서버로 바꿀 수 있어요.' },
    { t: '60일까지', on: 'flip', b: '최대 절전 상태로 60일 넘게 두는 것은 지원하지 않아요. 더 오래 두려면 켰다가 중지하고 다시 켜야 해요. 넘기면 무슨 일이 생기는지는 공식 문서에 나와 있지 않아요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이에요. 시간 막대는 꺼지는 10분과 아침 9시부터를 넓게 그렸어요. 꺼지는 데 10분이 걸리고 다시 켜지는 것은 곧바로라고 그렸지만, 실제 시간은 메모리 크기와 프로그램에 따라 달라요. 최대 절전을 쓸 수 있는 서버 종류와 운영 체제도 정해져 있어요.' }
  ]
});
