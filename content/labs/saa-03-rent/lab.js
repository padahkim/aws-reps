/* 실습 ① 요금 방식 고르기. 요금은 가상 값: 온디맨드 1시간 100원, 스팟 30원(70% 할인), 1년 약정 60원(40% 할인, 켜지 않은 시간에도 낸다).
   공식 최대 할인율(스팟 90%, 약정 72%)보다 작게 잡아서 어긋나지 않는다. */
const RATE = { od: 100, spot: 30, year: 60 }, PLAN = { od: '온디맨드', spot: '스팟', year: '1년 약정' }, COL = { od: '#2f56d9', spot: '#c2770c', year: '#6b46c1' };
const HOURS = 24 * 365;
/** 서버마다: 1년에 켜 두는 시간, 끊겨도 되나, 1년 가운데 쓰는 주 */
const SRV = {
  pay: { name: '결제 서버', need: ['1년 내내 24시간', '끊기면 결제가 멈춰요'], hours: HOURS, stop: false, weeks: 52 },
  conv: { name: '영상 변환 서버', need: ['매일 밤 6시간', '끊겨도 저장한 데서 이어 해요'], hours: 6 * 365, stop: true, weeks: 52 },
  test: { name: '테스트 서버', need: ['새 수강 페이지 테스트, 딱 2주', '끊기면 처음부터 다시 · 여는 날은 못 미뤄요'], hours: 24 * 14, stop: false, weeks: 2 },
  live: { name: '생방송 서버', was: '새로 띄우는 서버', need: ['일주일에 두 번, 저녁 3시간', '끊기면 방송이 멈춰요'], hours: 3 * 2 * 52, stop: false, weeks: 52 },
  real: { name: '수강 페이지 서버', was: '테스트를 마치고 문을 여는 서버', need: ['1년 내내 24시간', '끊기면 학생이 못 들어와요'], hours: HOURS, stop: false, weeks: 52 }
};
/** 테스트 서버를 스팟으로 돌리면 도중에 회수돼 처음부터 다시 하느라 2주가 3주가 된다 */
const again = (k, p) => k === 'test' && p === 'spot' ? 1.5 : 1, weeks = (k, p) => SRV[k].weeks * again(k, p);
const cost = (k, p) => p === 'year' ? HOURS * RATE.year : SRV[k].hours * again(k, p) * RATE[p];
const keeps = (k, p) => p !== 'spot' || SRV[k].stop;
const cheapest = k => Math.min(...Object.keys(PLAN).filter(p => keeps(k, p)).map(p => cost(k, p)));
const good = (k, p) => keeps(k, p) && cost(k, p) === cheapest(k);
const STORY = {
  'pay-od': '끊기지는 않았어요. 그런데 1년 내내 할인 없이 냈어요.',
  'pay-spot': '서버가 회수된 순간 결제 오류가 쌓였어요.',
  'pay-year': '끊기지 않았고, 어차피 1년 내내 쓸 서버라 약정 할인을 다 누렸어요.',
  'conv-od': '잘 끝냈어요. 하지만 끊겨도 되는 일인데 더 비싸게 냈어요.',
  'conv-spot': '회수됐지만 새 서버가 이어서 끝냈고, 가장 적게 냈어요.',
  'conv-year': '하루 6시간만 쓰는데, 꺼 둔 18시간에도 약정 요금을 냈어요.',
  'test-od': '2주 쓰고 껐더니 요금도 거기서 멈췄어요.',
  'test-spot': '1주 만에 회수돼 2주짜리 일을 처음부터 다시 했어요. 모두 3주가 걸려서 여는 날을 놓쳤어요.',
  'test-year': '서버는 2주 뒤에 없어졌는데, 남은 50주 동안 약정 요금을 냈어요.',
  'live-od': '방송하는 시간에만 냈고, 끊긴 적도 없어요.',
  'live-spot': '생방송 도중에 서버가 회수돼 화면이 멈췄어요.',
  'live-year': '일주일에 6시간 쓰는데, 나머지 시간에도 약정 요금을 냈어요.',
  'real-od': '끊기지는 않았어요. 그런데 1년 내내 할인 없이 냈어요.',
  'real-spot': '학생이 쓰는 도중에 서버가 회수됐어요.',
  'real-year': '이제 1년 내내 쓸 서버라 약정 할인을 다 누렸어요.'
};
const hh = h => { const m = Math.round(((22 + h) % 24) * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const ROWS = { three: ['pay', 'conv', 'test'], flip: ['pay', 'live', 'real'] };
const REC = [['온디맨드', ['없음. 언제든 켜고 꺼요', '안 끊겨요', '짧거나 들쭉날쭉하고, 끊기면 안 되는 일']], ['스팟', ['없음', 'AWS가 필요하면 회수해요. 2분 전에 알려요', '끊겨도 이어서 할 수 있는 일']], ['1년 약정', ['있음. 안 써도 내요', '안 끊겨요', '1년 내내 꾸준히 켜 두는 일']]];
const GUESS = { wait: '변환이 끝날 때까지 기다려 준다', two: '2분 전에 알리고 가져간다', none: '알림 없이 바로 꺼진다' };
/** 밤마다 회수되는 때(밤 10시부터 지난 시간). 6을 넘으면 그날은 회수되지 않는다. 언제인지는 우리가 정하지 못하므로 돌릴 때마다 다음 값을 쓴다. */
const FLAGS = [3, 1.5, 5, 99], again2 = s => s.t ? { ...s, n: s.n + 1, flag: FLAGS[(s.n + 1) % FLAGS.length] } : s;

/** 밤 한 번: 회수 깃발에서 꺼지고 30분 뒤 새 서버에서 이어 한다. 깃발이 6시간 뒤면 회수 전에 끝난다. */
function night(s, t) {
  const spot = s.plan === 'spot', f = spot && s.flag < 6 ? s.flag : 99, r = [];
  r.push([0, Math.min(t, f, 6)]); if (t > f + .5) r.push([f + .5, Math.min(t, 6.5)]);
  const work = Math.min(6, r.reduce((a, x) => a + x[1] - x[0], 0));
  return { runs: r, work, gone: t >= f, back: t >= f + .5, f, end: f < 6 ? 6.5 : 6 };
}

const runPlans = s => ({ ...s, ran: true, go: false, w: 52, log: [...s.log, ...ROWS[s.step].map(k => ['1년 동안', SRV[k].name, `${PLAN[s.p[k]]}: ${STORY[k + '-' + s.p[k]]}`, good(k, s.p[k]) ? 'good' : 'bad'])] });

const track = (runs, color, extra) => `<div class="day"><div class="hrs" aria-hidden="true"><i>밤 10시</i><i>새벽 4시</i><i>아침 10시</i><i>오후 4시</i><i>밤 10시</i></div><div class="bar">${runs.map(r => `<u style="left:${r[0] / 24 * 100}%;width:${(r[1] - r[0]) / 24 * 100}%;background:${color}"></u>`).join('')}${extra || ''}</div></div>`;

const PLACE = `<div class="place box" role="img" aria-label="서울 리전 안의 가용 영역 a, 그 안의 서브넷에 변환 서버가 있다"><small>이 서버가 있는 곳</small><div class="p1"><b>서울 리전</b> <small>AWS가 서버를 둔 지역</small><div class="p2"><b>가용 영역 a</b> <small>그 안의 떨어진 시설 묶음</small><div class="p3"><b>서브넷</b> <small>내 네트워크 한 칸</small><div class="p4">변환 서버</div></div></div></div></div>`;

const BOARD = {
  bill(s) {
    const h = s.on, over = Math.max(0, h - 6);
    return `<div class="two"><div class="box grow"><h3>영상 변환 서버의 하루</h3><small>올라온 강의 영상을 밤마다 휴대폰용 크기로 바꿔요. 일은 밤 10시부터 6시간이면 끝나요.</small>
      <div data-live="bar">${track([[0, h]], over ? 'repeating-linear-gradient(90deg,#9fb4ef 0 8px,#b7c7f5 8px 16px)' : '#2f56d9', `<u style="left:0;width:${Math.min(h, 6) / 24 * 100}%;background:#2f56d9"></u><em class="lab" style="left:0;width:25%">일하는 중</em>${over > 3 ? `<em class="lab d" style="left:25%;width:${over / 24 * 100}%">할 일 없이 켜져 있음</em>` : ''}`)}</div>
      <input type="range" min="1" max="24" step="1" value="${h}" data-slide="on" data-fk="on" aria-label="서버를 끄는 시각">
      <p class="mut" data-live="cap">${hh(h)}에 꺼요 · 하루 <b>${h}시간</b> 켜 둠${h < 6 ? ' · <b class="red">변환이 덜 끝났어요</b>' : ''}</p></div>${PLACE}</div>
      <div class="box bill" data-live="bill"><h3>이번 달 청구서 <small>온디맨드(켠 만큼 내기) · 1시간 100원(가상)</small></h3>${line(`서버를 켜 둔 시간 ${h}시간 × 30일`, h * 30 * 100, 72000)}${line('이 가운데 일하지 않은 시간의 요금', over * 30 * 100, 72000, '#b3261e', over > 0)}</div>`;
  },
  spot(s) {
    const t = s.t, n = night(s, t), spot = s.plan === 'spot', c = COL[s.plan];
    const mark = spot && n.gone ? `<span class="flag" style="left:${s.flag / 24 * 100}%" aria-hidden="true">AWS가 회수</span>` : '';
    return `<div class="box"><div class="srvh"><div><h3>요금 방식 이름표를 서버에 붙이기</h3><small>끌어다 놓거나, 이름표를 누른 뒤 오른쪽 칸을 누르세요.</small></div><div class="toks">${['od', 'spot'].map(p => `<button type="button" class="tok" data-tok="${p}" data-fk="t-${p}" aria-pressed="false">${PLAN[p]} <small>1시간 ${RATE[p]}원</small></button>`).join('')}</div>
      <b class="to">영상 변환 서버 →</b><div class="zone slot" data-zone="conv" role="button" tabindex="0" aria-label="변환 서버의 요금 방식. 지금 ${PLAN[s.plan]}"><span class="stick" style="--c:${c}">${PLAN[s.plan]}</span></div></div></div>
      <div class="box"><div class="nt" data-live="night">${track(n.runs, c, mark + (n.gone ? `<span class="gap" style="left:${n.f / 24 * 100}%;width:${.5 / 24 * 100}%"></span>` : '') + (n.back ? `<em class="lab in" style="left:27.5%">저장한 데서 이어 함</em>` : ''))}</div>
      <p class="mut say1">${!spot ? '온디맨드 서버는 AWS가 도로 가져가지 않아요.' : s.ranSpot ? '다시 돌리면 회수되는 때가 달라져요. 실제로도 언제 회수될지 우리는 몰라요.' : 'AWS가 언제 가져갈지는 미리 알 수 없어요.'}</p>
      <div class="nights" data-live="stat"><div><small>지금</small><b>${t ? hh(t) : '밤 10시 전'}</b></div><div class="${n.gone && !n.back ? 'hot' : ''}"><small>서버</small><b>${!t ? '꺼져 있음' : n.gone && !n.back ? '회수됨 · 새 서버 찾는 중' : t >= n.end ? '일을 마치고 꺼짐' : n.back ? '새 스팟 서버가 이어서 변환 중' : '변환 중'}</b></div><div><small>변환한 영상</small><b>${Math.round(n.work / 6 * 100)}%</b><i style="--w:${n.work / 6 * 100}%"></i></div></div>
      <div class="toks"><button type="button" class="btn go" data-play="night" data-fk="night" ${s.guess || !spot ? '' : 'disabled'}>${spot && s.ranSpot ? '다른 밤도 돌려 보기' : '밤 돌려 보기'}</button>${s.guess || !spot ? '' : '<span class="mut">왼쪽에서 예상을 먼저 골라 주세요.</span>'}</div></div>
      <div class="box bill" data-live="bill"><h3>이 방식으로 한 달을 내면</h3><div class="two">${line('온디맨드', 6 * 30 * 100, 18000, COL.od)}${s.ranSpot ? line('스팟', 6 * 30 * 30, 18000, COL.spot) : '<p class="mut">스팟은 밤을 한 번 돌려 보면 나와요.</p>'}</div></div>`;
  },
  three: s => rows(s), flip: s => rows(s),
  recall(s) {
    const H = ['약정이 있나요?', '도중에 끊길 수 있나요?', '어떤 일에 어울리나요?'], h = s.h, y = h * 365;
    const c = { od: y * 100, spot: y * 30, year: HOURS * +s.rate.slice(1) }, m = HOURS * 100;
    return `<div class="box"><table class="recall"><thead><tr><th></th>${H.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${REC.map((r, i) => `<tr><th scope="row">${r[0]}</th>${r[1].map((x, j) => { const k = i + '-' + j, o = s.seen[k]; return `<td><button type="button" class="cell${o ? ' open' : ''}" data-do="see" data-v="${k}" data-fk="c${k}" aria-label="${r[0]}, ${H[j]} ${o ? x : '가려져 있음'}">${o ? x : '떠올린 뒤 열기'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      ${Object.keys(s.seen).length < 9 ? '<div class="box shut">아홉 칸을 모두 열면 여기에 <b>마음대로 바꿔 보기</b>가 나와요.</div>' : `<div class="box"><h3>마음대로 바꿔 보기 <small>서버 한 대를 1년 쓸 때</small></h3><div class="free"><div><label class="mut"><span data-live="fh">하루에 켜 두는 시간: <b>${h}시간</b></span><input type="range" min="1" max="24" step="1" value="${h}" data-slide="h" data-fk="h" aria-label="하루에 켜 두는 시간"></label>${seg(['stop', '끊겨도 되나'], { no: '끊기면 안 됨', yes: '끊겨도 이어 함' }, s.stop)}${seg(['rate', '1년 약정의 1시간 값'], { r60: '약정 60원', r45: '약정 45원' }, s.rate)}</div>
      <div class="bill" data-live="fb">${['od', 'spot', 'year'].map(p => { const use = p !== 'spot' || s.stop === 'yes', best = use && c[p] === Math.min(c.od, c.year, s.stop === 'yes' ? c.spot : 1e12); return line(PLAN[p] + (use ? best ? ' · <b class="grn">조건에 맞고 가장 적음</b>' : '' : ' · 끊길 수 있어서 못 써요'), c[p], m, use ? COL[p] : '#c9c6ba'); }).join('')}</div></div></div>`}`;
  }
};
/* ── 1년 돌려 보기: 주마다 흐르다가, 일이 생기는 주에서 잠깐 멈춘다 ── */
const WEEK = 50, HOLD = 1300;
/** 스팟이 회수되는 주. 테스트 서버는 2주만 쓰므로 첫 주로 잡았다. */
const cutWeek = (s, k) => s.p[k] !== 'spot' ? null : k === 'test' ? 1 : 18;
const stops = s => [...new Set(ROWS[s.step].flatMap(k => [cutWeek(s, k), k === 'test' && s.p[k] === 'year' ? 2 : null]).filter(w => w !== null))].sort((a, b) => a - b);
function weekAt(s, t) {
  const S = stops(s); let u = t * (WEEK * 52 + HOLD * S.length), at = 0;
  for (const h of S) { const d = (h - at) * WEEK; if (u < d) break; u -= d; at = h; if (u < HOLD) return { w: h, stop: true }; u -= HOLD; }
  return { w: Math.min(52, at + u / WEEK), stop: false };
}
const SCREEN = { pay: ['결제 완료', '결제 오류'], conv: ['영상 변환 중', '새 서버가 이어 함'], test: ['테스트 중', '처음부터 다시'], live: ['생방송 중', '방송 화면 멈춤'], real: ['페이지 열림', '페이지가 안 열림'] };
/** 한 서버의 1년: 서버, 52주 띠, 그 서버를 쓰는 사람이 보는 화면. 1년이 끝나면 회수된 순간을 남겨 둔다. */
function stage(s, k) {
  const v = SRV[k], p = s.p[k], w = s.ran ? 52 : s.w, cut = cutWeek(s, k), hit = cut !== null && (s.ran || (s.stop && w === cut)), past = cut !== null && w >= cut && (s.go || s.ran);
  const wk = weeks(k, p), over = wk < 52 && w >= wk && !hit, idle = !s.go && !s.ran, duty = Math.round(v.hours / v.weeks / 168 * 100), pay = p === 'year';
  const fill = duty > 99 ? '#1f7a58' : `repeating-linear-gradient(90deg,#1f7a58 0 ${Math.max(2, duty * .12)}px,${pay ? '#e39a94' : '#dfe9e3'} ${Math.max(2, duty * .12)}px 12px)`;
  const srv = idle ? ['', '서버'] : hit ? ['cut', 'AWS가 회수'] : over ? ['off', '서버 없앰'] : ['on', past ? '새 서버' : '서버 켜짐'];
  const scr = idle ? ['', '돌리기 전'] : hit ? [v.stop ? 'am' : 'no', (v.stop ? '↻ ' : '✕ ') + SCREEN[k][1]] : over ? pay ? ['no', '✕ 안 쓰는데 요금'] : ['', '테스트 끝'] : ['ok', '✓ ' + SCREEN[k][0]];
  return `<div class="stg" data-live="st-${k}"><span class="sv ${srv[0]}">${srv[1]}</span><div class="yr" role="img" aria-label="1년 52주 가운데 ${wk}주 사용${past ? ', 도중에 회수됨' : ''}"><u style="width:${Math.min(w, wk) / 52 * 100}%;background:${fill}"></u>${pay && w > wk ? `<u class="ws" style="left:${wk / 52 * 100}%;width:${(w - wk) / 52 * 100}%"></u>` : ''}${past ? `<em class="${v.stop ? 'am' : ''}" style="left:${cut / 52 * 100}%">회수</em>` : ''}${s.go ? `<s style="left:${w / 52 * 100}%"></s>` : ''}</div><span class="scr ${scr[0]}">${scr[1]}</span></div>`;
}
/** w 주까지 쌓인 요금 */
const sofar = (s, k) => s.ran ? cost(k, s.p[k]) : s.p[k] === 'year' ? cost(k, 'year') * s.w / 52 : cost(k, s.p[k]) * Math.min(s.w, weeks(k, s.p[k])) / weeks(k, s.p[k]);
function rows(s) {
  const list = ROWS[s.step], all = list.every(k => s.p[k]), on = s.ran || s.go;
  return `<div class="wide"><div class="rt"><div class="box tk"><div class="toks">${Object.keys(PLAN).map(p => `<button type="button" class="tok" data-tok="${p}" data-fk="t-${p}" aria-pressed="false">${PLAN[p]}</button>`).join('')}</div><small>서버의 빈칸에 끌어다 붙이세요.</small><button type="button" class="btn go" data-play="year" data-fk="year" ${all && !s.ran ? '' : 'disabled'}>1년 돌려 보기</button></div>
    <div class="box bill" data-live="yb"><h3>${s.go ? `${Math.min(12, Math.floor(s.w / 52 * 12) + 1)}월까지의 청구서` : '1년 청구서'}</h3>${list.map(k => on && s.p[k] ? line(SRV[k].name, sofar(s, k), HOURS * 100, COL[s.p[k]]) : `<div class="ln mut"><span>${SRV[k].name}</span><b>?</b><i></i></div>`).join('')}<div class="sum"><span>합계</span><b>${on ? won(list.reduce((a, k) => a + sofar(s, k), 0)) : '?'}</b></div><small>1시간 요금(가상): 온디맨드 100원, 스팟 30원, 1년 약정 60원. 약정은 켜지 않은 시간에도 내요.</small></div></div><div class="srvs">${list.map(k => { const v = SRV[k], p = s.p[k], r = s.ran && p; return `<div class="box srv${v.was ? ' turned' : ''}"><div class="srvh"><div><b>${v.name}</b>${v.was ? ` <small>${v.was}</small>` : ''}<p>${v.need[0]} · ${v.need[1]}</p></div><div class="zone slot" data-zone="${k}" role="button" tabindex="0" aria-label="${v.name}의 요금 방식. ${p ? '지금 ' + PLAN[p] : '비어 있음'}">${p ? `<span class="stick" style="--c:${COL[p]}">${PLAN[p]}</span>` : '<span class="mut">여기에</span>'}</div></div>
      ${stage(s, k)}
      <div class="res">${cond(r ? keeps(k, p) : null, v.stop ? '끊겨도 일을 끝냈다' : '끊기지 않았다')}${cond(r ? cost(k, p) <= cheapest(k) : null, '할 수 있는 만큼 싸게 냈다')}<p class="${r ? good(k, p) ? 'grn' : 'red' : 'mut'}">${r ? STORY[k + '-' + p] : s.go ? '지켜보세요…' : '1년을 돌리면 결과가 나와요.'}</p></div></div>`; }).join('')}</div></div>`;
}

const allGood = s => s.ran && ROWS[s.step].every(k => good(k, s.p[k]));
Lab({
  key: 'saa-03-rent.v2',
  steps: [{ id: 'bill', name: '청구서 들여다보기' }, { id: 'spot', name: '더 싼 방식' }, { id: 'three', name: '서버 셋' }, { id: 'flip', name: '조건이 바뀌면' }, { id: 'recall', name: '떠올려 정리하기' }],
  start: id => ({
    bill: { on: 24, log: [['지난달', '청구서', '변환 서버 하루 24시간 × 30일 = 72,000원', 'bad']] },
    spot: { plan: 'od', guess: null, n: 0, flag: FLAGS[0], t: 0, ranSpot: false, log: [['지난밤', '변환 서버', '온디맨드로 6시간 · 600원']] },
    three: { step: 'three', p: { pay: null, conv: 'spot', test: null }, ran: false, w: 0, log: [['방금', '영상 변환 서버', '스팟으로 정함 · 끊겨도 이어서 할 수 있음']] },
    flip: { step: 'flip', p: { pay: 'year', live: 'spot', real: 'od' }, ran: false, w: 0, log: [['반년 뒤', '온라인 강의 회사', '강의를 생방송으로도 내보내기로 함'], ['반년 뒤', '테스트 서버', '새 수강 페이지 테스트를 마치고 없앰 · 이제 정식으로 엶']] },
    recall: { seen: {}, h: 6, stop: 'no', rate: 'r60', log: [] }
  }[id]),
  reached: (id, s) => ({ bill: () => s.on === 6, spot: () => s.ranSpot, three: () => allGood(s), flip: () => allGood(s), recall: () => Object.keys(s.seen).length === 9 }[id]()),
  board: (id, s) => BOARD[id](s),
  act: {
    guess: (s, v) => ({ ...s, guess: v }),
    see: (s, v) => ({ ...s, seen: { ...s.seen, [v]: true } }),
    stop: (s, v) => ({ ...s, stop: v }), rate: (s, v) => ({ ...s, rate: v })
  },
  slide: { on: (s, v) => ({ ...s, on: v }), h: (s, v) => ({ ...s, h: v }) },
  slideEnd: { on: (s, v) => ({ ...s, on: v, log: [...s.log, ['이번 달', 'EC2', v < 6 ? `하루 ${v}시간만 켬 · 영상이 남음` : `하루 ${v}시간 켬 · 켜져 있던 시간만 초 단위로 셈 · ${won(v * 3000)}`, v === 6 ? 'good' : v < 6 ? 'bad' : '']] }) },
  drop(s, tok, zone) {
    if ('plan' in s) return s.plan === tok ? null : { ...s, plan: tok, t: 0 };
    return s.p[zone] === tok ? null : { ...s, p: { ...s.p, [zone]: tok }, ran: false, w: 0 };
  },
  play: {
    year: { ms: s => WEEK * 52 + HOLD * stops(s).length, at: (s, t) => ({ ...s, go: true, ...weekAt(s, t) }), end: runPlans },
    night: {
      ms: 3600, at(s0, p) { const s = again2(s0); return { ...s, t: p * night(s, 99).end }; },
      end(s0) {
        const s = again2(s0);
        const n = night(s, 99), L = s.plan === 'od' ? [['04:00', '변환 서버', '온디맨드로 끝까지 변환 · 600원']]
          : s.flag >= 6 ? [['04:00', '변환 서버', '이날은 회수되지 않고 변환을 마침 · 180원', 'good']]
            : [[hh(s.flag - 1 / 30), 'AWS', '이 스팟 서버를 2분 뒤에 회수한다고 알림'], [hh(s.flag), '변환 서버', '하던 데까지 저장하고 꺼짐', 'bad'], [hh(s.flag + .5), '새 스팟 서버', '저장한 데서 이어 변환 시작'], [hh(6.5), '새 스팟 서버', '변환 완료 · 180원', 'good']];
        return { ...s, t: n.end, ranSpot: s.ranSpot || (s.plan === 'spot' && s.flag < 6), log: [...s.log, ...L] };
      }
    }
  },
  view: (id, s) => ({
    bill() {
      const ok = s.on === 6;
      return ok ? { title: '꺼 두기만 해도 4분의 1이 됐어요', text: coach('지금 쓰는 요금 방식은 <b>온디맨드</b>예요. 약속 없이 빌리고, <b>켜져 있던 시간만</b> 내요. 초 단위로 세고, 한 번 켜면 적어도 60초 값은 내요.') + coach('약속이 없으니 2주만 쓰고 그만둬도 되고, 내가 끌 때까지 계속 쓸 수 있어요.', 'sunk'), goals: [['변환을 다 끝내기', true], ['일이 없을 때는 꺼 두기', true]], hint: '막대를 더 줄이면 어떻게 되는지도 볼 수 있어요.' }
        : { ctx: '온라인 강의 회사 · 여러분은 서버 담당이에요', title: s.on < 6 ? '너무 일찍 껐어요' : '밤에만 일하는데 왜 이렇게 많이 나왔죠?', text: quote('회계팀: “서버 요금이 너무 많이 나와요. 영상 변환, 결제, 테스트 서버 셋을 하나씩 봐 주세요. 영상 변환은 밤에만 일하는데 제일 이상해요.”') + (s.on < 6 ? coach('요금은 줄었지만 변환할 영상이 남았어요. 일이 끝나는 시각까지는 켜 두어야 해요.', 'warn') : coach('<b>EC2</b>는 AWS에서 서버를 빌려 쓰는 서비스예요. 빌린 서버 한 대를 <b>인스턴스</b>라고 해요.') + coach('하루 막대의 손잡이를 끌어, 실제로 일하는 시간에만 켜 두세요.', 'sunk')),
          goals: [['변환을 다 끝내기', s.on >= 6], ['일이 없을 때는 꺼 두기', s.on <= 6]], hint: '둥근 손잡이를 왼쪽으로 끌어 보세요.', tips: ['일은 밤 10시에 시작해서 6시간 걸려요.', '손잡이를 새벽 4시 자리(6시간)까지 끌어 보세요.'] };
    },
    spot() {
      if (s.ranSpot) {
        const same = s.guess === 'two', g = { wait: '끝날 때까지 기다려 주지는 않았어요. 2분 전에 알리고 회수했어요.', none: '갑자기 꺼지지는 않았어요. 2분 전에 알림이 왔어요.' }[s.guess];
        return { title: s.flag > 6 ? '이날은 회수되지 않고 끝났어요' : '도중에 회수됐는데도 아침 전에 끝났어요', text: fb(same || s.guess === 'skip', same ? '예상대로예요. 2분 전에 알리고 회수했어요.' : s.guess === 'skip' ? '2분 전에 알리고 회수했어요.' : '예상과 달랐어요 — 괜찮아요! ' + g) + coach('변환 프로그램은 알림을 받으면 하던 데까지 저장하게 만들어 뒀어요. 회수되면 새 스팟 서버를 다시 요청하게도 해 뒀고요. 이렇게 준비해 둘 수 있으면 <b>끊겨도 괜찮은 일</b>이에요.', 'good') + coach('AWS가 회수하는 까닭은 주로 <b>그 자리를 다시 써야 해서</b>예요. 남는 자리를 빌려주는 거라 최대 90%까지 싸요. 여기서는 70% 싼 것으로 잡았어요.', 'sunk'), hint: '다른 밤도 돌려 보세요. 회수되는 때가 밤마다 달라요.' };
      }
      const on = s.plan === 'spot';
      return { ctx: '꺼 두기만 해도 줄었어요. 더 싼 방식도 있어요.', title: on ? '일하는 도중에 AWS가 가져가면 어떻게 될까요?' : '남는 서버를 싸게 빌려 볼까요?', text: on ? coach('AWS가 빌려준 스팟 서버를 도로 가져가는 것을 <b>회수</b>라고 해요. 변환하던 서버는 그때 어떻게 될까요? 먼저 골라 보세요.') : coach('<b>스팟</b>은 AWS에 남는 서버를 싸게 빌리고, <b>AWS가 필요하면 도로 내주는</b> 방식이에요. 변환 서버에 스팟이라는 요금 방식 이름표를 붙여 보세요.'),
        picks: on ? [...Object.entries(GUESS).map(([k, t]) => ['guess', k, t, s.guess === k]), ['guess', 'skip', '예상 없이 보기', s.guess === 'skip']] : null, cta: on && s.guess ? ['밤 돌려 보기', 'play:night'] : null, wait: on ? '예상을 하나 골라 주세요' : '스팟 이름표를 붙여 보세요', hint: on ? '예상은 틀려도 괜찮아요.' : '이름표를 끌거나, 누른 뒤 서버의 칸을 누르세요.', tips: on ? ['예상은 틀려도 괜찮아요. 하나 고른 뒤 “밤 돌려 보기”를 누르세요.'] : ['“스팟” 이름표를 누른 다음, “영상 변환 서버” 옆 칸을 누르세요.'] };
    },
    three() {
      const ok = allGood(s), n = ROWS.three.filter(k => s.ran && good(k, s.p[k])).length;
      return { ctx: '영상 변환 서버는 스팟으로 정했어요. 회계팀이 부탁한 서버가 둘 남았어요.', title: s.go ? '1년이 흘러요. 서버마다 지켜보세요' : ok ? '셋 다 제자리를 찾았어요' : s.ran ? (n ? `${n}대는 맞았고, ${3 - n}대는 다시 봐야 해요` : '세 대 모두 다시 봐야 해요') : '결제와 테스트에는 어떤 이름표가 어울릴까요?',
        text: ok ? coach('갈림길은 둘이었어요. <b>끊겨도 되는가</b>, 그리고 <b>얼마나 오래 꾸준히 쓰는가</b>.', 'good') : s.ran ? coach('✕가 켜진 줄이 놓친 조건이에요. 이름표를 바꿔 붙이고 다시 돌려 보세요.', 'warn') : coach('새 이름표 <b>1년 약정</b>은 “1년 동안 쓸게요”라고 약속하고 할인받는 방식이에요. 약속한 만큼은 <b>안 써도</b> 내요. 약정에도 종류가 있는데, 그건 다음 실습에서 골라요.') + coach('둘을 붙이고 1년을 돌려 보세요. 정말 1년을 보내는 것이 아니라, 이대로 두면 어떻게 될지 미리 그려 보는 거예요.', 'sunk'),
        goals: ROWS.three.map(k => [`${SRV[k].name}: 끊기지 않게, 가장 싸게`.replace('끊기지 않게', SRV[k].stop ? '일을 끝내고' : '끊기지 않게'), s.ran && !!s.p[k] && good(k, s.p[k])]), hint: '틀려도 괜찮아요. 1년을 돌려 보면 무슨 일이 생기는지 나와요.', wait: '세 서버의 조건을 모두 지켜 보세요', tips: ['결제와 테스트는 둘 다 끊기면 안 돼요. 그럼 쓰는 기간을 비교해 보세요.', '끊겨도 되는 것은 변환 서버뿐이에요. 1년 내내 쓰는 서버와 2주만 쓰는 서버는 서로 다른 이름표예요.'] };
    },
    flip() {
      const ok = allGood(s), keep = s.p.live === 'spot' && s.p.real === 'od';
      return { ctx: '반년 뒤, 회사에 새 일이 둘 생겼어요.', title: s.go ? '1년이 흘러요. 서버마다 지켜보세요' : ok ? '일이 달라지니 답도 달라졌어요' : s.ran ? keep ? '회계팀 말대로 했더니 ✕가 켜졌어요' : '아직 ✕가 남아 있어요' : keep ? '회계팀 말대로 붙여도 될까요?' : '바꿔 붙이고 1년을 돌려 보세요',
        text: ok ? coach('똑같이 영상을 다뤄도 생방송은 <b>끊기면 안 돼요</b>. 테스트 때 맞던 답도 <b>1년 내내 쓰게 되면</b> 달라지고요. 갈림길은 이번에도 그 둘이었어요.', 'good') + coach('시험에서는 “중단되면 안 된다”, “1년 이상 꾸준히” 같은 말이 이 조건을 알려 줘요.', 'exam') : quote('회계팀: “강의를 생방송으로도 내보내요. 영상 일은 스팟이 제일 쌌으니 생방송 서버도 스팟으로 하죠. 수강 페이지는 테스트 때처럼 온디맨드로 두고요.”') + coach(s.ran ? '✕가 켜진 줄을 보고 이름표를 바꿔 붙이세요.' : keep ? '일단 회계팀 말대로 붙여 뒀어요. 서버마다 적힌 조건을 읽고, 바꿀 것이 있으면 바꾼 뒤 1년을 돌려 보세요.' : '다 붙였으면 1년을 돌려 보세요.', s.ran ? 'warn' : ''),
        goals: [['생방송 서버의 두 줄 지키기', s.ran && good('live', s.p.live)], ['수강 페이지 서버의 두 줄 지키기', s.ran && good('real', s.p.real)], ['결제 서버는 그대로 지키기', s.ran && good('pay', s.p.pay)]], wait: s.ran ? '✕를 모두 없애 보세요' : '그림에서 1년을 돌려 보세요', hint: '결제 서버는 바뀐 것이 없어요.', tips: ['생방송은 일주일에 6시간뿐이지만 끊기면 안 돼요.', '끊기면 안 되고 짧게 쓰면 온디맨드, 끊기면 안 되고 1년 내내 쓰면 1년 약정이에요.'] };
    },
    recall() {
      const n = Object.keys(s.seen).length, ok = n === 9;
      return { title: ok ? '요금 방식 셋을 모두 떠올렸어요' : '안 보고 떠올려 볼까요?', text: ok ? coach('<b>1년 약정</b>은 켜지 않은 시간에도 내요. 여기서는 온디맨드 값의 60%(100원에 60원)를 24시간 내내 내니까, 하루의 60%인 24 × 0.6 = <b>14.4시간</b>보다 오래 켜야 온디맨드보다 싸요.', 'good') + coach('약정이 <b>1시간에 45원</b>이라면 하루 몇 시간부터 이득일까요? 먼저 셈해 보고, 그림의 <b>마음대로 바꿔 보기</b>에서 확인해 보세요.') + coach('1년 내내 켜 두는 서버에는 약정이 맞았죠. 그런데 약정을 산 강의 추천팀이 “서버를 바꿨더니 할인이 사라졌다”고 해요. 무슨 일인지 들어 봐요.') : coach('칸마다 먼저 속으로 답해 보고, 눌러서 맞는지 확인하세요. 말이 똑같지 않아도 돼요.'), goals: ok ? null : [[`칸 9개 열어 보기 (${n}/9)`, ok]], after: [['saa-03-follow', '다음 실습: 서버를 바꿨더니 할인이 사라졌다']], hint: ok ? '손잡이를 끌면 세 요금이 함께 바뀌어요.' : '아홉 칸을 다 열면 마음대로 바꿔 볼 수 있어요.' };
    }
  }[id]()),
  notes: [
    { t: '리전 · 가용 영역 · 서브넷', b: '리전은 AWS가 서버를 둔 지역, 가용 영역은 그 안에서 서로 떨어진 시설 묶음, 서브넷은 가용 영역 하나 안에 있는 내 네트워크 한 칸이에요. 서버는 서브넷 안에서 떠요.' },
    { t: '온디맨드', on: 'bill', b: '약정 없이 빌리고, 켜져 있던 시간만 초 단위로 내요(한 번 켜면 최소 60초).' },
    { t: '스팟 인스턴스', on: 'spot', b: 'AWS에 남는 서버를 싸게(최대 90% 할인) 빌려요. AWS가 그 자리를 다시 써야 하면 2분 전에 알리고 가져가요. 이것을 회수라고 해요. 회수되면 새 스팟 서버를 다시 요청하도록 미리 정해 둘 수 있어요.' },
    { t: '1년 약정', on: 'three', b: '오래 쓰겠다고 약속하고 할인받아요. 약속한 만큼은 쓰지 않아도 내요. 그래서 약정 값이 온디맨드의 몇 %인지 보고, 하루의 그만큼보다 오래 켤 서버에만 이득이에요. 1년과 3년이 있고, 종류는 다음 실습에서 골라요.' },
    { t: '이 모형의 단순화', b: '요금은 가상 값이고, 서버 요금만 셌어요. 디스크 요금은 실습 5에서 봐요. 회수된 뒤 새 스팟 서버가 30분 만에 떴지만, 실제로는 남는 자리가 없으면 더 기다릴 수 있어요. 회수된 스팟은 종료되는 것으로만 그렸어요. 1년을 돌릴 때는 서버마다 한 번씩만 회수된다고 했어요. 변환 프로그램이 하던 데까지 저장하도록 만들어져 있다고 가정했어요.' }
  ]
});
