/* CloudFormation PoC 03 — 컨트롤러: 4영역 셸, 상단 파지네이션, 장면 뷰, 이벤트 재생, 진도 저장 */
(function () {
  'use strict';
  const Sim = window.Sim, Flow = window.Flow, D = window.Draw;
  const C = Flow.canon();
  C.d2alt = Sim.editFile(C.d1, { encrypted: true, updateReplace: 'Retain' });
  const KEY = 'saa03.progress.v1';
  const FAST = /[?&]fast=1/.test(location.search) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const STEP_MS = 800;
  const $ = s => document.querySelector(s);
  const esc = D.esc, hm = D.hm;

  // ── 진도 저장(저장 차단 시 메모리 폴백) ───────────────────────
  let memStore = null, storageOK = true;
  function loadSaved() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; }
    if (!raw && memStore) raw = memStore;
    return raw ? Flow.sanitize(raw) : null;
  }
  function save() {
    const j = JSON.stringify(P);
    memStore = j;
    try { localStorage.setItem(KEY, j); } catch (e) { storageOK = false; }
  }

  let P = loadSaved();
  const resumed = !!(P && (P.furthest > 0 || P.id !== '1' || P.mode !== 'main'));
  if (!P) P = Flow.fresh();
  const ui = { retry3: false, opt: null, pol: null, dpol: '없음', pend7: null, busy: false, token: 0, commit: null, play: null,
    lastKey: null, skipNote: false, ctaFn: null, subFns: [] };
  window.__saa03 = { get P() { return P; }, get storageOK() { return storageOK; }, get ui() { return ui; }, C: C };

  const reviewing = () => P.mode === 'review';
  const deep = () => P.mode === 'deep';
  function isDone(id) { return reviewing() ? true : deep() ? !!P.deepDone[id] : !!P.done[id]; }

  // ── 조각 ─────────────────────────────────────────────────────
  const cond = (t, c) => '<span class="cond ' + (c || '') + '">' + t + '</span>';
  const conds = a => '<div class="conds">' + a.join('') + '</div>';
  const coach = (t, c) => '<p class="coach ' + (c || '') + '">' + t + '</p>';
  const fb = (k, t) => '<p class="fb ' + k + '">' + t + '</p>';
  const retName = () => P.ret === '8a' ? '요약집' : '8장면 회상';
  const retLabel = () => P.ret === '8a' ? '요약집으로 돌아가기' : '8장면 회상으로 돌아가기';
  const clk = (pre, s) => (pre ? pre + ' ' : '') + hm(s.now);
  const CONDS = conds([cond('판매 서버 요금은 오늘 밤 멈춘다'), cond('환불 창구가 2주간 계속 조회한다')]);
  const nEv = s => s.events.length;
  const KEEP = 'keepFocus';

  function pickTerms(cur) {
    const T = [[1, 'tpl', '템플릿', '만들 것을 적은 설계도 파일'], [2, 'stk', '스택', '한 묶음으로 관리하는 단위'], [3, 'res', '실제 리소스', '돌아가는 서버와 DB']];
    return '<div class="pick">' + T.map(t => '<button type="button" class="p-' + t[1] + '" data-term="' + t[0] + '" data-fk="t' + t[0] + '" aria-pressed="' + (t[0] === cur) + '">' + D.IC[t[1]] +
      '<span><b>' + t[2] + '</b><small>' + t[3] + '</small></span><span class="seen">' + (t[0] !== cur && P.seenTerms.includes(t[0]) ? '확인함' : '') + '</span></button>').join('') + '</div>';
  }
  const optBtn = (attr, key, on, cls, title, small, res, dis) => '<button type="button" class="opt ' + cls + '" ' + attr + '="' + key + '" data-fk="' + attr + ':' + key + '" aria-pressed="' + on + '"' + (dis ? ' disabled' : '') + '><b>' + title + '</b>' +
    (on && small ? '<small>' + small + '</small>' : '') + (on && res ? '<span class="res">' + res + '</span>' : '') + '</button>';
  const seg = (attr, vals, cur, dis) => '<div class="seg' + (vals.length === 2 ? ' two' : '') + '">' + vals.map(x => '<button type="button" ' + attr + '="' + x + '" data-fk="' + attr + ':' + x + '" aria-pressed="' + (x === cur) + '"' + (dis ? ' disabled' : '') + '>' + x + '</button>').join('') + '</div>';

  // ── 장면 뷰 ──────────────────────────────────────────────────
  // 보드 상태 s·옵션 o, 이벤트 기록 logState·nowFrom, 시각 clock, 상태 태그 state, 상태 바 chip·hint,
  // CTA(cta: {label, off, fn}), 보조 버튼(subs), 재생(act: true)을 돌려준다.
  const V = {};

  V['1'] = function () {
    const s = C.s1;
    return { title: '함께 지워진 구매 내역',
      text: coach('공연이 끝난 밤, 요금을 줄이려고 공연용 서버와 DB를 묶어 둔 <b>스택</b>을 지웠어요. 아침이 되자 환불 창구에서 연락이 왔어요.'),
      after: '<blockquote class="quote">“어젯밤까지 되던 구매 조회가 안 돼요.”</blockquote><div class="facts wide"><div><strong>내 역할</strong><span>티켓 앱의 운영 담당 개발자</span></div><div><strong>할 일</strong><span>서버는 정리하고, 필요한 데이터는 지킬 방법 찾기</span></div><div><strong>CloudFormation</strong><span>AWS 구성을 파일에 적어 두면 그대로 만들고 지워 주는 서비스</span></div></div>',
      s: s, o: { hide: true }, logState: s, nowFrom: 99, clock: '다음 날 ' + hm(s.now), state: ['w', '환불 조회가 안 되는 상태'], chip: '읽기',
      hint: '스택과 함께 무엇이 없어졌는지 오른쪽에서 확인해 보세요.',
      cta: { label: '공연 전으로 돌아가 직접 만들어 보기', fn: () => doNext(false) } };
  };

  V['2a'] = function () {
    const done = isDone('2a'), a = C.s0, b = C.e2a, s = done ? b : a;
    return { ctx: done ? '' : '공연 전으로 돌아왔어요 · 10:00',
      title: done ? '서버와 DB가 만들어졌어요' : '파일 하나로 서버와 DB 만들기',
      text: done ? coach('파일에 적은 이름 그대로 두 리소스가 생겼어요. 기록의 한 줄마다 같은 이름의 카드가 하나씩 나타났어요.', 'tpl') + coach('판매 서버는 <b>EC2</b>(AWS의 가상 서버), 구매 내역 DB는 <b>RDS</b>(AWS가 대신 관리해 주는 DB 서비스)로 만들었어요.', 'sunk')
        : coach('왼쪽 종이가 <b>템플릿</b>이에요. 판매 서버 한 대와 구매 내역 DB 하나를 만들어 달라고 적혀 있어요. 이 파일로 <b>스택</b>을 만들어 보세요.', 'tpl'),
      s: s, o: { desk: false }, logState: s, nowFrom: 0, clock: clk('공연 날', s), state: done ? ['s', '스택 1개 · 리소스 2개'] : ['t', '템플릿만 있음'],
      chip: done ? '결과 확인' : '직접 해 보기', hint: done ? '기록 한 줄이 늘 때마다 같은 이름의 카드가 바뀌었어요.' : '왼쪽 버튼을 누르면 파일 하나로 서버와 DB가 만들어져요.',
      act: !done, play: { a: a, b: b },
      cta: done ? { label: '세 가지를 하나씩 구분하기', fn: () => doNext(false) } : { label: '이 템플릿으로 스택 만들기', fn: () => doAct() } };
  };

  const TERM_V = {
    1: { cls: 'tpl', st: ['t', '템플릿 v1'], ttl: '템플릿: 무엇을 만들지 적은 파일', hint: '보라색으로 켜진 종이가 템플릿이에요. 만들 것을 적은 파일이에요.',
      text: '<b>TicketDB</b>는 템플릿 안에서 부르는 이름이에요. 같은 이름을 스택의 목록에서도 찾아보세요.' },
    2: { cls: 'stk', st: ['s', '스택 1개 · 리소스 2개 관리'], ttl: '스택: 함께 만들고 함께 지우는 묶음', hint: '청록색 테두리가 스택이에요. 서버와 DB를 한 묶음으로 관리해요.',
      text: '스택은 템플릿의 이름과 <b>실제 리소스의 ID</b>를 짝지어 기억해요. 그래서 스택 하나만 지워도 안의 서버와 DB를 찾아 지울 수 있어요.' },
    3: { cls: 'res', st: ['r', '리소스 2개 실행 중'], ttl: '실제 리소스: 돌아가는 서버와 DB', hint: '초록색 카드가 실제 리소스예요. 데이터와 요금은 여기에 있어요.',
      text: '고객의 구매 내역은 템플릿도 스택도 아닌 <b>DB 안에</b> 있어요. 그래서 DB를 지우면 환불 창구가 조회할 곳도 없어져요.' }
  };
  V['2b'] = function () {
    const t = Flow.termOf(P), T = TERM_V[t], nt = (P.done['2b'] && !reviewing()) ? null : Flow.nextTerm(P), s = C.e2a;
    return { ctx: '스택을 만들었더니 서버와 DB가 생겼어요', title: T.ttl, text: coach(T.text, T.cls), after: pickTerms(t),
      s: s, o: { focus: T.cls, desk: 'idle', pol: false }, logState: s, nowFrom: 0, clock: clk('공연 날', s), state: T.st, chip: '용어 살펴보기', hint: T.hint,
      cta: nt ? { label: '다음 용어: ' + Flow.TERMS[nt - 1], fn: () => goTerm(nt) } : { label: '공연이 끝난 밤으로 가기', fn: () => doNext(false) } };
  };

  const PREDS = [['same', 'DB는 그대로 남는다'], ['snap', 'DB는 지워지고 사본만 남는다'], ['all', 'DB도 사본도 모두 사라진다']];
  V['3'] = function () {
    const done = isDone('3') && !ui.retry3, a = C.s3, b = C.e3;
    if (!done) {
      const ok = !!P.pred && P.pred !== 'skip';
      return { title: '이대로 스택을 지우면?',
        text: coach('공연이 끝나 판매 서버는 필요 없어요. 하지만 <b>환불 창구는 2주 동안 구매 내역을 조회</b>해야 해요. 템플릿에는 삭제할 때의 규칙을 적지 않았어요.'),
        after: '<div class="q">구매 내역 DB는 어떻게 될까요?</div><div class="preds">' + PREDS.map(p => '<button type="button" class="choice wide" data-pred="' + p[0] + '" data-fk="pred:' + p[0] + '" aria-pressed="' + (P.pred === p[0]) + '">' + p[1] + '</button>').join('') + '</div>',
        s: a, o: { desk: 'idle', goal: 'wait', pol: false }, logState: a, nowFrom: 99, clock: clk('공연 끝', a), state: ['s', '스택 정상 · 삭제 전'], chip: '예상하기',
        hint: ok ? '왼쪽 버튼을 누르면 스택이 지워지는 과정을 한 줄씩 볼 수 있어요.' : '템플릿에 삭제 정책이 없어요. 맞히지 않아도 괜찮아요.',
        act: true, play: { a: a, b: b },
        cta: { label: '스택 삭제하기', off: !ok, fn: () => doAct() },
        subs: [{ label: '예상 없이 보기', fn: () => { P.pred = 'skip'; save(); doAct(); } }] };
    }
    const snapOK = P.pred === 'snap';
    let f;
    if (P.pred === 'snap') f = fb('ok', '내 예상이 맞았어요! 이 RDS DB는 정책이 없으면 사본(스냅샷)을 만든 뒤 삭제돼요.');
    else if (P.pred === 'same') f = fb('no', '예상과 달랐어요 — 괜찮아요! 스택을 지우면 안의 리소스도 함께 지우는 것이 기본이라 DB도 삭제됐어요.');
    else if (P.pred === 'all') f = fb('no', '예상과 달랐어요 — 괜찮아요! EC2는 바로 사라지지만, 이 RDS DB는 기본값이 달라 사본(스냅샷)을 남긴 뒤 삭제돼요.');
    else f = fb('n', '예상 없이 실제 결과를 확인했어요. 아래 이벤트 기록의 TicketDB 줄이 근거예요.');
    return { title: 'DB는 지워지고 사본만 남았어요',
      text: f + coach('이 RDS DB는 정책을 안 적으면 <b>사본(스냅샷)을 만든 뒤 삭제</b>해요. 사본은 조회할 수 있는 DB가 아니라서 환불 창구는 답을 받지 못해요.') + coach('EC2 같은 대부분의 리소스는 사본 없이 바로 삭제돼요.', 'sunk'),
      s: b, o: { goal: 'judge' }, logState: b, nowFrom: nEv(a), clock: clk('공연 끝', b), state: ['w', '조건 1개 미충족'], chip: '결과 확인', hint: '실제 결과를 확인했어요. 이제 DB만 남길 방법을 고르러 갈게요.',
      cta: { label: '다음: DB만 지킬 방법 고르기', fn: () => doNext(false) },
      subs: reviewing() ? [] : [{ label: '예상부터 다시 해 보기', fn: () => { ui.retry3 = true; P.pred = null; save(); render(); } }] };
  };

  const OPT4 = {
    protect: { t: '스택에 종료 방지 켜기', d: '스택 삭제 요청 자체를 막는 설정이에요.', r: '삭제가 거부돼 DB는 지켰지만 판매 서버도 그대로예요.' },
    restore: { t: '지운 뒤 스냅샷으로 복원하기', d: '남은 사본으로 새 DB를 만들어 연결해요.', r: '복원이 끝날 때까지 환불 조회가 끊겨요.' },
    retain: { t: 'DB에만 보존 정책 적기', d: '템플릿의 TicketDB에 Retain(스택을 지워도 삭제하지 않고 그대로 남겨 둠)을 적어요. 정책은 리소스마다 적어요.', r: '' }
  };
  V['4'] = function () {
    const ro = reviewing(), sel = ro ? 'retain' : (ui.opt || (isDone('4') ? 'retain' : null));
    const lock = ro;
    const optsH = '<div class="opts">' + ['protect', 'restore', 'retain'].map(k => {
      const o = OPT4[k], on = sel === k;
      return optBtn('data-opt', k, on, on ? (k === 'retain' ? 'good' : 'bad') : '', o.t, o.d, o.r, lock);
    }).join('') + '</div>';
    const intro = coach('방법을 고르면 그 방법으로 스택을 지워 본 결과를 바로 보여 줘요. 틀려도 바로 다시 고를 수 있어요.');
    const base = { ctx: '방금 지웠더니 DB까지 사라졌어요 · 지우기 전(23:00)으로 되돌렸어요', title: '서버는 지우고 DB만 남기려면?', text: intro, after: CONDS + optsH, chip: '방법 고르기' };
    if (sel === 'protect') {
      const s = C.t4.protect.state;
      return Object.assign(base, { s: s, o: { goal: 'judge', pol: false }, logState: s, nowFrom: 99, api: '삭제 요청 거부됨 · 새 이벤트 없음', clock: clk('공연 끝', s),
        state: ['w', '삭제 거부됨 · 조건 1개 미충족'], chip: '결과 확인', hint: '종료 방지는 스택 전체를 지켜요. DB만 골라 남길 수는 없어요.',
        cta: { label: '위에서 다른 방법을 골라 주세요', off: true } });
    }
    if (sel === 'restore') {
      const s = C.e3;
      return Object.assign(base, { s: s, o: { goal: 'judge' }, logState: s, nowFrom: nEv(C.s3), clock: clk('공연 끝', s), state: ['w', '조건 1개 미충족'], chip: '결과 확인',
        hint: '서버는 정리됐지만 환불 창구가 연결할 DB가 없어요.', cta: { label: '위에서 다른 방법을 골라 주세요', off: true } });
    }
    const s = C.s3;
    const ok = sel === 'retain';
    return Object.assign(base, { s: s, o: { desk: 'idle', goal: 'wait', pol: false }, logState: s, nowFrom: 99, clock: clk('공연 끝', s), state: ['s', '스택 정상 · 삭제 전'],
      hint: ok ? '리소스마다 따로 적는 정책이라 DB만 골라 남길 수 있어요.' : '왼쪽에서 방법을 하나 골라 주세요.',
      cta: ok ? { label: '템플릿에 적으러 가기', fn: () => doNext(false) } : { label: '방법을 먼저 골라 주세요', off: true } });
  };

  const polDesc = (t, c) => '<p class="pol-desc ' + (c || '') + '">' + t + '</p>';
  const PD5 = {
    '없음': '<b>없음 (기본값)</b> — 정책을 안 적으면 이 RDS DB는 사본(스냅샷)을 만든 뒤 삭제돼요.',
    Snapshot: '<b>Snapshot (사본 남기고 삭제)</b> — 스택을 지울 때 DB 사본을 남기고 DB는 삭제해요. 바로 조회할 수 없어 이번 조건에는 안 맞아요.',
    Retain: '<b>Retain (남겨 두기)</b> — 스택을 지워도 이 DB를 삭제하지 않고 그대로 유지해요. 환불 창구가 같은 DB를 계속 조회할 수 있어요.'
  };
  const PD3 = {
    '없음': '<b>없음 (기본값)</b> — 새 DB로 교체될 때 옛 DB는 삭제돼요.',
    Retain: '<b>Retain (남겨 두기)</b> — 새 DB로 교체돼도 옛 DB를 지우지 않고 스택 밖에 남겨 둬요.'
  };
  V['5a'] = function () {
    const ro = reviewing(), p = ro ? 'Retain' : (ui.pol || (isDone('5a') ? 'Retain' : '없음')), none = p === '없음', good = p === 'Retain';
    const s = none ? C.s3 : Sim.editFile(C.s3, { deletion: { TicketDB: p }, metadata: 'refund' });
    return { title: none ? '템플릿에 삭제 규칙을 적어요' : '파일은 고쳤는데, 스택은 아직 v1',
      text: coach(none ? 'DB를 그대로 남기는 값을 골라 보세요. 값을 누르면 뜻이 나오고 왼쪽 종이에 바로 적혀요.' : good ? '<b>Retain</b>을 적었어요. 단, 스택은 마지막에 적용한 템플릿을 따르므로 <b>스택 업데이트</b>로 반영해야 적용돼요.' : '파일은 v2로 바뀌었지만 <b>Snapshot</b>은 DB를 지워서 환불 조회 조건을 지키지 못해요. DB를 그대로 남기는 값을 골라 주세요.', 'tpl') +
        (good ? coach('삭제 정책만 바꾸면 CloudFormation이 변경으로 보지 않아요. 그래서 메모(<code>Metadata</code>)를 한 줄 함께 적었어요.', 'sunk') : ''),
      after: '<div class="q">TicketDB의 DeletionPolicy</div>' + seg('data-pol', ['없음', 'Snapshot', 'Retain'], p, ro) + polDesc(PD5[p], good ? 'good' : p === 'Snapshot' ? 'warn' : ''),
      s: s, o: { desk: 'idle', goal: 'wait' }, logState: s, nowFrom: 99, clock: clk('공연 끝', s), state: none ? ['t', '템플릿과 스택 모두 v1'] : ['w', '스택에 아직 반영 전'], chip: '직접 해 보기',
      hint: none ? '값을 고르면 왼쪽 종이의 TicketDB 아래에 적혀요.' : '왼쪽 종이는 v2, 가운데 스택은 v1이에요. 지금 지우면 옛 규칙대로 지워져요.',
      cta: good ? { label: '스택 업데이트로 반영하기', fn: () => doNext(true) } : { label: '환불 조회를 지킬 값을 골라 주세요', off: true } };
  };

  V['5b'] = function () {
    const done = isDone('5b'), a = C.e5a, b = C.e5b, s = done ? b : a;
    return { title: done ? '스택에도 v2가 적용됐어요' : '스택에 새 템플릿을 반영할까요?',
      text: done ? coach('서버와 DB는 그대로이고, 스택이 기억하는 <b>TicketDB의 삭제 규칙</b>만 “남겨 두기”로 바뀌었어요. 판매 서버에는 정책이 없으니 함께 지워져요.', 'stk') + CONDS
        : coach('종이는 v2, 스택은 아직 v1이에요. 스택 업데이트를 실행하면 새 템플릿이 스택에 적용돼요.', 'tpl') + coach('<code>Metadata</code> 한 줄 덕분에 CloudFormation이 이번 수정을 변경으로 알아봐요.', 'sunk'),
      s: s, o: { desk: 'idle', goal: 'wait' }, logState: s, nowFrom: done ? nEv(a) : 99, clock: clk('공연 끝', s), state: done ? ['s', '템플릿 v2 적용됨'] : ['w', '스택에 아직 반영 전'],
      chip: done ? '결과 확인' : '직접 해 보기', hint: done ? '이제 스택의 TicketDB 규칙이 남겨 두기로 바뀌었어요.' : '왼쪽 버튼을 누르면 새 템플릿이 스택에 적용돼요.',
      act: !done, play: { a: a, b: b },
      cta: done ? { label: '스택 다시 삭제하기', fn: () => doNext(true) } : { label: '스택 업데이트로 반영하기', fn: () => doAct() } };
  };

  V['6'] = function () {
    const done = isDone('6'), a = C.e5b, b = C.e6, s = done ? b : a;
    return { title: done ? '스택은 사라지고 DB는 남았어요' : '이제 스택을 다시 지워 볼까요?',
      text: done ? fb('ok', '서버 요금은 멈추고 환불 조회는 이어져요.') + coach('TicketDB는 <b>DELETE_SKIPPED</b>, 지우지 않고 넘어갔다는 뜻이에요. 환불 창구는 같은 DB를 계속 조회해요.', 'res') + coach('이제 이 DB는 <b>어느 스택도 관리하지 않아요.</b> 요금도 계속 나오니, 환불 기간이 끝나면 직접 정리해야 해요.', 'sunk')
        : coach('스택이 알고 있는 규칙은 이제 <b>TicketDB: 남겨 두기</b>예요. 서버에는 정책이 없어 함께 지워질 거예요.', 'stk') + CONDS,
      s: s, o: { goal: done ? 'judge' : 'wait' }, logState: s, nowFrom: done ? nEv(a) : 99, clock: clk('공연 끝', s), state: done ? ['r', '두 조건 모두 충족'] : ['s', '템플릿 v2 적용됨'],
      chip: done ? '결과 확인' : '직접 해 보기', hint: done ? '스택은 사라졌지만 DB는 같은 자리에서 계속 실행 중이에요.' : '왼쪽 버튼을 누르면 스택이 지워지는 과정을 한 줄씩 볼 수 있어요.',
      act: !done, play: { a: a, b: b },
      cta: done ? { label: '조건이 바뀌면? 시험 연습으로', fn: () => doNext(false) } : { label: '스택 다시 삭제하기', fn: () => doAct() } };
  };

  const OPT7 = [
    ['Retain', 'Retain', 'DB가 계속 켜져 있어요. 조회할 앱이 없는데 요금만 나와요.'],
    ['Snapshot', 'Snapshot', 'DB는 지워 요금을 멈추고, 필요할 때 사본으로 새 DB를 만들어요. 스냅샷 보관 요금은 남아요.'],
    ['Delete', 'Delete', '요금은 멈추지만 되살릴 사본이 없어요.']
  ];
  V['7'] = function () {
    const ro = reviewing(), k = ro ? 'Snapshot' : (ui.pend7 ? null : P.sel7), t = k ? C.t7[k] : null, good = k === 'Snapshot', base = C.s7;
    const optsH = '<div class="opts">' + OPT7.map(o => {
      const on = o[0] === k || o[0] === ui.pend7;
      return optBtn('data-t7', o[0], on, on && k ? (good ? 'good' : 'bad') : '', o[1], '', o[2], ro);
    }).join('') + '</div>';
    const s = t ? t.state : base;
    return { title: '부산 공연은 환불까지 끝났어요',
      text: coach('이번에는 다른 스택이에요. 부산 공연의 구매 내역을 조회하는 앱은 이제 없어요. 5년 보관 의무가 있어 <b>필요하면 되살릴 수만 있으면</b> 돼요. DB 요금은 멈춰야 해요.') + (good ? coach('시험 문장에서 “계속 사용”은 Retain, “나중에 복원”은 Snapshot을 가리키는 단서예요.', 'sunk') : ''),
      after: '<div class="q">TicketDB의 DeletionPolicy로 알맞은 것은?</div>' + optsH,
      s: s, o: { desk: false, goal: t ? 'judge' : 'wait' }, logState: s, nowFrom: t ? nEv(t.before) : 99, clock: t ? clk('환불 마감', s) : '환불 마감 18:00',
      state: t ? (good ? ['r', '두 조건 모두 충족'] : ['w', '조건 1개 미충족']) : ['s', '스택 정상 · 삭제 전'], chip: '시험 연습',
      hint: t ? (good ? '정답이에요. 요약집으로 넘어갈 수 있어요.' : '다시 고르거나 ‹ › 로 다른 장면을 둘러봐도 돼요.') : '왼쪽에서 정책을 하나 고르면 그 정책으로 스택을 지워 보여 줘요.',
      cta: good ? { label: '요약집으로 정리하기', fn: () => doNext(false) } : { label: t ? '위에서 다시 골라 주세요' : '답을 골라 주세요', off: true } };
  };

  // 요약집 -------------------------------------------------------
  const SUM = [
    { sit: '템플릿 / 스택 / 실제 리소스', body: '만들 것을 적은 파일 / 한 묶음으로 관리하는 단위 / 돌아가며 요금이 나오는 서버와 DB', rev: '2b', lab: '장면 2' },
    { sit: '스택을 지우면 안의 리소스는?', body: '정책이 없으면 함께 삭제. 단, 클러스터(DB 여러 대를 묶은 것)에 속하지 않은 RDS DB는 스냅샷을 만든 뒤 삭제', rev: '3', lab: '장면 3' },
    { sit: '스택은 지우고 DB는 <b>계속 써야</b> 한다', q: '스택은 지우고 DB는 계속 써야 한다면?', term: 'DeletionPolicy: Retain', body: '그 리소스에 <code>DeletionPolicy: Retain</code>. 스택 밖에 남고 요금도 계속 나와요.', rev: '6', lab: '장면 6', key: 'rRetain' },
    { sit: 'DB는 필요 없고 <b>되살릴 사본</b>만 있으면 된다', q: '필요 없지만 되살릴 사본은 있어야 한다면?', term: 'DeletionPolicy: Snapshot', body: '<code>DeletionPolicy: Snapshot</code> (지원하는 리소스만)', rev: '7', lab: '장면 7', key: 'rSnap' },
    { sit: '스택 <b>전체</b>를 실수로 못 지우게 하고 싶다', body: '종료 방지(Termination protection)', rev: '4', lab: '장면 4' },
    { sit: '템플릿 파일을 고쳤는데 동작이 그대로다', q: '템플릿 파일을 고쳤는데 동작이 그대로라면?', term: '스택 업데이트', body: '스택 업데이트로 반영해야 적용된다', rev: '5a', lab: '장면 5', key: 'rUpdate' }
  ];
  const MORE = [
    ['업데이트 전에 무엇이 바뀔지 보고 싶다', '변경 세트. 실행하기 전에는 스택이 바뀌지 않는다'],
    ['업데이트로 DB가 새것으로 <b>교체</b>될 때 옛 DB를 남기고 싶다', '<code>UpdateReplacePolicy</code>. <code>DeletionPolicy</code>는 이때 적용되지 않는다'],
    ['누군가 콘솔에서 손으로 설정을 바꿨는지 알고 싶다', '드리프트 감지. 찾아서 보여 줄 뿐, 감지만으로 되돌리지는 않는다'],
    ['스택을 만들다 중간에 실패했다', '기본값은 자동 롤백. 이미 만든 리소스를 지운다'],
    ['공통 구성을 여러 템플릿에서 다시 쓰고 싶다', '중첩 스택'],
    ['같은 구성을 <b>여러 계정·리전</b>에 한 번에 배포한다', 'StackSets'],
    ['파일이 든 S3 버킷이 스택에 있다', '비어 있지 않으면 삭제에 실패한다(<code>DELETE_FAILED</code>). 비우거나 <code>Retain</code>을 적는다']
  ];
  const RKEYS = ['rRetain', 'rSnap', 'rUpdate'];
  const recallDone = () => RKEYS.every(k => P.recall[k] === 'ok' || P.recall[k] === 'again');
  function moreTable(open, collapsible) {
    const rows = '<table class="sum more"><tr><th>상황</th><th>답 (읽기만 해요)</th></tr>' + MORE.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>';
    if (collapsible) return '<details class="morebox"' + (open ? ' open' : '') + '><summary class="more-h">더 알아 둘 것 · 읽기만 해요</summary>' + rows + '</details>';
    return '<div class="more-h"><span>더 알아 둘 것 · 읽기만 해요</span></div>' + rows;
  }
  /** mode: 'plain'(8a) · 'recall'(8b) · 'modal'(읽기 전용) */
  function summaryTable(mode) {
    const rc = mode === 'recall';
    let h = '<table class="sum' + (rc ? ' recall' : mode === 'modal' ? ' modal-sum' : '') + '"><tr><th>' + (rc ? '상황 · 질문' : '상황') + '</th><th>답</th><th>' + (rc ? '확인' : '다시 보기') + '</th></tr>';
    SUM.forEach(r => {
      const st = rc && r.key ? P.recall[r.key] : null, hide = rc && r.key && !st;
      let cell = r.body, btn = '';
      if (rc && r.key) {
        if (!st) { cell = '가려졌어요 — 먼저 머릿속으로 답해 보세요'; btn = '<button type="button" class="rbtn go" data-recall-open="' + r.key + '" data-fk="ro:' + r.key + '">열어 보기</button>'; }
        else if (st === 'open') { btn = '<div class="rbtns"><button type="button" class="rbtn good" data-recall-grade="' + r.key + ':ok" data-fk="rg:' + r.key + ':ok">알았어요</button><button type="button" class="rbtn again" data-recall-grade="' + r.key + ':again" data-fk="rg:' + r.key + ':again">다시 볼래요</button></div>'; }
        else btn = st === 'ok' ? '<span class="okmark">✓ 알았어요</span>' : '<button type="button" class="rbtn again" data-review="' + r.rev + '" data-fk="rv:' + r.key + '">' + r.lab + ' 복습</button>';
      } else if (mode === 'plain') btn = '<button type="button" class="rbtn go" data-review="' + r.rev + '" data-fk="rv:' + r.rev + '">' + r.lab + ' 복습</button>';
      const left = rc && r.q ? '<span class="qq">' + r.q + '</span>' : r.sit + (r.key && mode !== 'recall' ? ' <span class="star" title="장면 8 회상에 쓰는 칸">★</span>' : '');
      h += '<tr class="' + (hide ? 'hide' : '') + '"><td>' + left + '</td><td>' + cell + '</td><td>' + btn + '</td></tr>';
    });
    return h + '</table>';
  }
  V['8a'] = function () {
    const s = C.e6;
    return { title: '1쪽 시험 요약집',
      text: coach('오늘 배운 여섯 가지를 한 장에 모았어요. 헷갈리는 줄은 <b>복습</b>으로 해당 장면을 다시 보고 돌아올 수 있고, 복습은 진도를 바꾸지 않아요.'),
      after: conds([cond('복습해도 진도는 그대로')]), sheet: summaryTable('plain') + moreTable(true, false), s: s, logState: s, nowFrom: 99, clock: null, state: null, chip: '읽기',
      hint: '아래쪽 “더 알아 둘 것”은 읽기만 해요. 헷갈리는 줄은 복습 버튼으로 다시 볼 수 있어요.',
      cta: { label: '중요한 세 칸 회상하기', fn: () => doNext(false) } };
  };
  V['8b'] = function () {
    const s = C.e6, ok = recallDone();
    const opened = RKEYS.filter(k => !!P.recall[k]).length, graded = RKEYS.filter(k => P.recall[k] === 'ok' || P.recall[k] === 'again').length;
    const guide = ok ? '세 칸 확인 완료 · 마치기를 눌러요' : opened < 3 ? '세 칸을 모두 열어 확인해요 (' + opened + '/3 열림)' : '각 칸에서 ‘알았어요’ 또는 ‘다시 볼래요’를 골라요 (평가 ' + graded + '/3)';
    const subs = ok && !reviewing() ? [{ label: '선택 심화 · DB가 교체되는 경우', cls: 'deep', fn: () => { P = Flow.enterDeep(P); ui.dpol = '없음'; save(); render(); } }] : [];
    return { title: '중요한 세 칸을 떠올려 볼까요?',
      text: coach('가려진 세 칸은 질문에 먼저 머릿속으로 답한 뒤 열어 보고, 알았는지 스스로 평가해요. “다시 볼래요”를 누르면 해당 장면으로 복습하러 갈 수 있어요.'),
      after: '<p class="progress">열림 ' + opened + '/3 · 평가 ' + graded + '/3</p>', sheet: summaryTable('recall') + moreTable(false, true), s: s, logState: s, nowFrom: 99, clock: null, state: null,
      chip: '떠올리기', hint: guide,
      cta: { label: ok ? '마치기' : opened < 3 ? '세 칸을 모두 열어 확인해 주세요' : '각 칸을 평가해 주세요 (' + graded + '/3)', off: !ok, ok: ok, fn: () => { P = Flow.markDone(P, '8b'); P.finished = true; save(); openFinish(); } }, subs: subs };
  };

  // 심화 ----------------------------------------------------------
  V['d1'] = function () {
    const s = C.d2;
    return { ctx: '선택 심화 · 장면 6에서 스택을 지우기 직전 상태로 되돌렸어요', title: '“DB 저장을 암호화해 주세요”',
      text: coach('보안 담당자의 요청이에요. 템플릿의 TicketDB에 <code>StorageEncrypted: true</code> 한 줄을 적었어요. 종이는 v3, 스택은 아직 v2예요. 본 진도(' + retName() + ')는 바뀌지 않아요.', 'tpl'),
      after: conds([cond('선택 심화 · 본 진도와 별개')]), s: s, o: { desk: 'idle' }, logState: s, nowFrom: 99, clock: clk('', s), state: ['w', '스택에 아직 반영 전'], chip: '심화',
      hint: '선택 심화예요. 왼쪽 종이에 새 줄이 생겼지만 스택은 그대로예요.',
      cta: { label: '변경 세트 만들어 보기', fn: () => doNext(false) }, subs: [{ label: '심화 나가기 · ' + retName() + '으로', cls: 'deep', fn: exitDeepFn }] };
  };
  V['d2'] = function () {
    const done = isDone('d2'), s = C.d2;
    return { title: done ? '교체(Replacement: True)가 예정돼 있어요' : '업데이트하면 무엇이 바뀔까요?',
      text: done ? coach('<code>StorageEncrypted</code>를 바꾸면 DB를 고쳐 쓰는 것이 아니라 <b>새 DB로 교체</b>해요. 아직 아무것도 바뀌지 않았어요.', 'tpl') + coach('이때는 지울 때의 규칙인 <code>DeletionPolicy</code>가 적용되지 않아요. 다음 화면에서 옛 DB를 어떻게 할지 골라 확인해요.', 'sunk')
        : coach('스택 업데이트를 바로 실행하기 전에 <b>변경 세트</b>를 만들면 바뀔 내용을 미리 볼 수 있어요. 만들기만 하면 스택은 바뀌지 않아요.', 'tpl'),
      s: s, o: { desk: 'idle', cs: done }, logState: s, nowFrom: 99, clock: clk('', s), state: done ? ['w', '미리보기 · 변경 전'] : ['w', '스택에 아직 반영 전'], chip: '심화',
      hint: done ? '아래쪽 카드가 변경 세트예요. 스택과 DB는 그대로예요.' : '왼쪽 버튼을 누르면 변경 세트가 만들어져요.',
      cta: done ? { label: '실행하기 전에 정책 고르기', fn: () => doNext(false) } : { label: '변경 세트 만들기', fn: () => { P = Flow.markDone(P, 'd2'); save(); render(); } },
      subs: [{ label: '심화 나가기 · ' + retName() + '으로', cls: 'deep', fn: exitDeepFn }] };
  };
  V['d3'] = function () {
    const done = isDone('d3'), p = ui.dpol, keep = p === 'Retain';
    const a = keep ? C.d2alt : C.d2, b = keep ? C.d3alt : C.d3, s = done ? b : a;
    const sg = seg('data-dpol', ['없음', 'Retain'], p, false);
    let title, text;
    if (!done) { title = 'UpdateReplacePolicy를 어떻게 할까요?'; text = coach('업데이트로 DB가 교체될 때 <b>옛 DB</b>를 어떻게 할지 정하는 값이에요. 값을 고르고 변경 세트를 실행해 보세요.', 'tpl'); }
    else if (!keep) { title = '새 DB는 비어 있고, 옛 DB는 삭제됐어요'; text = coach('정책을 안 적으면 교체된 옛 DB는 <b>삭제</b>돼요. 이미 <code>DeletionPolicy: Retain</code>을 적어 뒀지만 교체에는 적용되지 않았어요.', 'tpl') + coach('데이터는 새 DB로 저절로 옮겨 가지 않고, 스택 밖 앱의 <b>접속 주소</b>도 직접 바꿔야 해요. 실무에서는 먼저 스냅샷을 만들고 복원 계획을 세워요.', 'sunk'); }
    else { title = '새 DB는 비어 있고, 옛 DB는 스택 밖에 남았어요'; text = coach('<code>UpdateReplacePolicy: Retain</code> 덕분에 옛 DB가 지워지지 않고 <b>스택 밖</b>에 남았어요. 요금은 계속 나와요.', 'tpl') + coach('데이터는 새 DB로 저절로 옮겨 가지 않고, 스택 밖 앱의 <b>접속 주소</b>도 직접 바꿔야 해요. 실무에서는 먼저 스냅샷을 만들고 복원 계획을 세워요.', 'sunk'); }
    return { title: title, text: text, after: '<div class="q">TicketDB의 UpdateReplacePolicy</div>' + sg + (done ? '' : polDesc(PD3[p], keep ? 'good' : '')), s: s, o: {}, logState: s, nowFrom: done ? nEv(a) : 99, clock: clk('', s),
      state: done ? ['w', '새 DB는 비어 있음'] : ['w', '실행 전'], chip: '심화', hint: done ? (keep ? '환불 창구는 옛 DB의 주소를 그대로 써서 아직 조회할 수 있어요.' : '환불 창구가 쓰던 옛 DB의 주소에는 이제 연결할 DB가 없어요.') : '값을 고르면 왼쪽 종이에 적혀요. 실행하기 전에는 스택이 바뀌지 않아요.',
      act: !done, play: { a: a, b: b },
      cta: done ? { label: '두 정책 비교하기', fn: () => doNext(false) } : { label: '변경 세트 실행하기', fn: () => doAct() },
      subs: (done ? [{ label: '다른 값으로 다시 보기', fn: () => { ui.dpol = keep ? '없음' : 'Retain'; render({ keepFocus: true }); doAct(); } }] : []).concat([{ label: '심화 나가기 · ' + retName() + '으로', cls: 'deep', fn: exitDeepFn }]) };
  };
  V['d4'] = function () {
    const s = C.d3;
    const col = (cls, t, lines) => '<div class="cc ' + cls + '"><h4>' + t + '</h4>' + lines.map(l => '<p>' + l + '</p>').join('') + '</div>';
    const sheet = '<div class="cmp two">' +
      col('l1', 'DeletionPolicy', ['<b>언제</b>: 스택을 <b>지울 때</b>, 템플릿에서 리소스를 <b>뺄 때</b>', '<b>안 적으면</b>: 대부분 함께 삭제(클러스터로 묶지 않은 RDS DB는 스냅샷 뒤 삭제)', '<b>이 수업</b>: 장면 6 — 스택을 지웠는데 DB가 남았어요']) +
      '<div class="vs">VS</div>' +
      col('l2', 'UpdateReplacePolicy', ['<b>언제</b>: 업데이트로 리소스가 <b>새것으로 교체될 때</b>', '<b>안 적으면</b>: 옛 리소스는 삭제돼요. 교체에는 <code>DeletionPolicy</code>가 적용되지 않아요', '<b>이 수업</b>: 심화 — 암호화를 켜자 DB가 교체됐어요']) + '</div>';
    return { title: '지울 때와 교체될 때는 정책이 달라요',
      text: coach('스택을 <b>지우거나</b> 템플릿에서 리소스를 <b>뺄 때</b>는 <code>DeletionPolicy</code>, 업데이트로 <b>교체될 때</b>는 <code>UpdateReplacePolicy</code>예요. 둘 다 따로 적어야 해요.', 'tpl'),
      after: conds([cond('선택 심화 · 안 읽어도 본 진도는 그대로')]), sheet: sheet, s: s, logState: s, nowFrom: 99, clock: null, state: null, chip: '심화', hint: '선택 심화예요. 안 읽어도 본 진도에는 영향이 없어요.',
      cta: { label: retLabel(), fn: exitDeepFn } };
  };
  function exitDeepFn() { cancelAll(); P = Flow.exitDeep(P); navigateReset(); save(); render(); }

  // ── 파지네이션 ───────────────────────────────────────────────
  let pagerKey = '';
  function renderPager() {
    const t = Flow.targets(P), dp = deep();
    const nm = { prevChapter: '이전 챕터', prevStep: '이전 단계', nextStep: '다음 단계', nextChapter: '다음 챕터' };
    $('#pager').classList.toggle('deep', dp);
    let bars = '', label;
    if (dp) {
      const di = Flow.didx(P.id);
      $('#wR').hidden = true; $('#wN').textContent = '심화 ' + (di + 1) + '/' + Flow.DEEP.length; $('#wT').textContent = Flow.DEEP[di].name;
      $('#dots').innerHTML = ''; pagerKey = 'deep';
      bars = Flow.DEEP.map((d, k) => '<i class="' + (k === di ? 'cur' : P.deepDone[d.id] ? 'done' : '') + '"></i>').join('');
      label = '심화 ' + Flow.DEEP.length + '단계 중 ' + (di + 1) + '번째';
    } else {
      const i = Flow.nodeIdx(P), node = Flow.NODES[i], sc = node.scene, rv = reviewing();
      $('#wR').hidden = !rv; $('#wN').textContent = sc + '/8'; $('#wT').textContent = Flow.SCENES[sc - 1];
      const subs = Flow.NODES.map((n, k) => [n, k]).filter(x => x[0].scene === sc), key = 'main' + sc;
      if (pagerKey !== key) { $('#dots').innerHTML = subs.length < 2 ? '' : subs.map(x => '<button type="button" data-node="' + x[1] + '" aria-label="' + esc(x[0].name) + '" title="' + esc(x[0].name) + '"></button>').join(''); pagerKey = key; }
      $('#dots').querySelectorAll('button').forEach(b => {
        const n = Flow.NODES[+b.dataset.node];
        b.classList.toggle('done', rv || (n.term ? P.seenTerms.includes(n.term) : !!P.done[n.id]));
        if (+b.dataset.node === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      bars = Flow.SCENES.map((_, k) => '<i class="' + (k + 1 === sc ? 'cur' : rv ? 'done' : Flow.sceneState(P, k + 1)) + '"></i>').join('');
      label = '8개 챕터 중 ' + sc + '번째';
    }
    $('#bars').innerHTML = bars; $('#bars').setAttribute('aria-label', label);
    document.querySelectorAll('.pg').forEach(b => {
      const k = t[b.dataset.go], chap = /Chapter/.test(b.dataset.go);
      const lab = nm[b.dataset.go] + (k === null ? '' : ': ' + (dp ? Flow.DEEP[k].name : chap ? Flow.NODES[k].scene + '/8 ' + Flow.SCENES[Flow.NODES[k].scene - 1] : Flow.NODES[k].scene + '/8 ' + Flow.NODES[k].name));
      b.setAttribute('aria-disabled', k === null ? 'true' : 'false'); b.setAttribute('aria-label', lab); b.title = lab;
    });
  }
  function navigateReset() { ui.retry3 = false; ui.opt = ui.pol = null; ui.pend7 = null; ui.dpol = '없음'; }
  function navigate(move) {
    flush();
    const p = move(P); if (p === P) return;
    P = p; navigateReset();
    ui.skipNote = P.mode === 'main' && Flow.skipped(P).length > 0;
    save(); render({ keepFocus: true, nav: true });
  }

  // ── 렌더 ─────────────────────────────────────────────────────
  let curView = null;
  const focusKey = el => (el && el.closest && el.closest('[data-fk]')) ? el.closest('[data-fk]').dataset.fk : (el && el.id) || null;
  function paintBoard(v) {
    const sheet = !!v.sheet;
    $('#board').classList.toggle('sheet', sheet);
    $('#canvas').hidden = sheet; $('#sheet').hidden = !sheet;
    if (sheet) { $('#sheet').innerHTML = v.sheet; return; }
    const pl = ui.busy && ui.play;
    const s = pl ? pl.cur : v.s;
    const o = pl ? Object.assign({}, v.o, { act: pl.act, pol: undefined, goal: v.o && v.o.goal && 'wait' }) : (v.o || {});
    const dg = $('#dg');
    if (o.focus) dg.dataset.focus = o.focus; else delete dg.dataset.focus;
    dg.innerHTML = D.diagram(s, o);
    // 기록
    const hide = !pl && v.o && v.o.hide, ls = pl ? pl.cur : (v.logState || v.s), from = pl ? pl.n0 : (v.nowFrom || 0);
    if (hide) { $('#logN').textContent = ''; $('#api').textContent = ''; $('#rows').innerHTML = '<div class="empty">어젯밤 삭제 기록은 장면 3에서 한 줄씩 따라가 봐요.</div>'; return; }
    $('#logN').textContent = ls.events.length ? ls.events.length + '건' : '';
    $('#api').textContent = !pl && v.api ? v.api : '';
    $('#rows').innerHTML = ls.events.length ? D.logRows(ls, from) : '<div class="empty">아직 스택이 없어요. 스택을 만들면 여기에 쌓여요.</div>';
    $('#rows').scrollTop = 1e5;
  }
  function render(o) {
    o = o || {};
    const prevKey = focusKey(document.activeElement), inPager = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#pager'));
    if (!o.nav) ui.skipNote = false;
    const v = V[P.id](); curView = v;
    // 패널
    $('#ctx').innerHTML = v.ctx || ''; $('#ttl').textContent = v.title; $('#txt').innerHTML = v.text || ''; $('#more').innerHTML = v.after || '';
    // 하단 버튼
    let cta = v.cta, subs = (v.subs || []).slice(), cls = deep() ? ' deep' : '';
    if (reviewing()) { cta = { label: retLabel(), fn: () => { navigateReset(); P = Flow.exitReview(P); save(); render(); } }; subs = []; }
    if (cta.ok) cls += ' ok';
    if (ui.busy) { subs = [{ label: '재생 건너뛰기', fn: () => flush() }]; }
    else if (P.id === '8b' && deep()) subs = [];
    ui.ctaFn = cta.fn; ui.subFns = subs.map(b => b.fn);
    $('#foot').innerHTML = '<button type="button" class="cta' + cls + '" data-cta data-fk="cta"' + (ui.busy || cta.off ? ' disabled' : '') + '>' + (ui.busy ? '진행 중 …' : cta.label) + '</button>' +
      subs.map((b, i) => '<button type="button" class="sub ' + (b.cls || '') + '" data-sub="' + i + '" data-fk="sub' + i + '">' + b.label + '</button>').join('');
    // 보드
    paintBoard(v);
    // 헤더·상태 바
    const clockEl = $('#clock'); clockEl.parentElement.hidden = !v.clock; clockEl.textContent = v.clock || '';
    $('#cnt').textContent = Flow.unlocked(P).length;
    const sum = summaryLocked(); $('#btnSum').setAttribute('aria-disabled', sum ? 'true' : 'false'); $('#btnSum').title = sum ? '8장면 회상을 마친 뒤에 열 수 있어요.' : '';
    const st = $('#state'); st.hidden = !v.state;
    if (v.state) { st.className = 'state ' + (ui.busy ? 'w' : v.state[0]); st.textContent = ui.busy ? '진행 중' : v.state[1]; }
    const ch = $('#chip'); ch.className = 'chip' + (!ui.busy && /결과/.test(v.chip) ? ' done' : ''); ch.textContent = ui.busy ? '재생 중' : v.chip;
    const sk = ui.skipNote && !ui.busy ? Flow.skipped(P) : [];
    const hint = ui.busy ? '기록이 한 줄 늘 때마다 같은 이름의 카드가 바뀌어요. S 키로 건너뛸 수 있어요.' : (reviewing() ? '복습 중이에요. 본 진도는 그대로예요. ' : deep() ? '선택 심화 · 본 진도는 그대로예요. ' : '') + v.hint;
    $('#hint').innerHTML = (sk.length ? '<span class="skip">앞 단계 결과를 반영한 화면이에요. 직접 안 해 본 단계 ' + sk.length + '개.</span>' : '') + esc(hint);
    $('#hint').title = (sk.length ? '앞 단계 결과를 반영한 화면이에요. 직접 안 해 본 단계 ' + sk.length + '개. ' : '') + hint;
    $('#kS').hidden = !ui.busy;
    renderPager(); renderDrawer();
    // 포커스
    const skey = P.mode + P.id + (P.id === '2b' ? Flow.termOf(P) : '');
    const changed = ui.lastKey !== skey; ui.lastKey = skey;
    if (inPager) return;
    const ctaEl = $('.cta');
    if (!o.keepFocus && changed) { if (ctaEl && !ctaEl.disabled) ctaEl.focus({ preventScroll: true }); }
    else if (prevKey) { const el = document.querySelector('[data-fk="' + prevKey + '"]'); if (el && !el.disabled) el.focus({ preventScroll: true }); }
  }
  function summaryLocked() { return ((P.mode === 'main' && P.id === '8b') || (P.mode === 'review' && P.ret === '8b')) && !recallDone(); }

  // ── 동작 ─────────────────────────────────────────────────────
  function goTerm(pos) {
    if (ui.busy || !pos) return;
    const updated = Flow.selectTerm(P, pos);
    if (updated === P) return;
    P = updated; save(); render({ keepFocus: true });
  }
  function doNext(autorun) {
    flush();
    const p = Flow.next(P); if (p === P) return;
    P = p; navigateReset(); save(); render();
    if (autorun && curView && curView.act && !isDone(P.id)) doAct();
  }
  function doAct() {
    if (ui.busy || !curView || !curView.play) return;
    const v = curView, id = P.id;
    play(v.play, () => { ui.retry3 = false; P = Flow.markDone(P, id); save(); render(); });
  }

  // ── 이벤트 재생: 기록 한 줄 = 카드 하나, 800ms 간격 ──────────
  function applyEvent(s, b, e) {
    s.now = e.at; s.events.push(e);
    if (e.id === s.name) {
      s.stack.status = e.status;
      if (e.status === 'UPDATE_COMPLETE') s.stack.applied = b.stack.applied;
    } else if (e.status === 'CREATE_COMPLETE') s.res[e.id] = b.res[e.id];
    else if (e.status === 'UPDATE_COMPLETE') s.res[e.id] = b.res[e.id]; // 교체: 새 DB
    else if (e.status === 'DELETE_COMPLETE') { if (e.note !== '옛 DB 삭제') { s.res[e.id] = null; if (e.id === 'TicketDB') s.snapshots = b.snapshots; } }
    else if (e.status === 'DELETE_SKIPPED') { if (e.note === '옛 DB 보존') s.old = b.old; else s.res[e.id].managed = false; }
  }
  function play(spec, commit) {
    if (ui.busy) return;
    const a = spec.a, b = spec.b, n0 = a.events.length, ev = b.events.slice(n0);
    const my = ++ui.token;
    ui.commit = commit;
    if (FAST || !ev.length) { ui.commit = null; commit(); return; }
    const cur = JSON.parse(JSON.stringify(a));
    if (!cur.stack) cur.stack = { status: 'CREATE_IN_PROGRESS', applied: b.stack.applied, protect: false };
    ui.busy = true; ui.play = { cur: cur, n0: n0, act: null };
    render({ keepFocus: true });
    let i = 0;
    (function step() {
      if (my !== ui.token) return;
      if (i === ev.length) { setTimeout(() => { if (my === ui.token) finish(); }, 500); return; }
      const e = ev[i++]; applyEvent(cur, b, e);
      ui.play.act = e.id === cur.name ? null : e.id;
      paintBoard(curView);
      const clockEl = $('#clock'); if (clockEl.textContent) clockEl.textContent = clockEl.textContent.replace(/\d\d:\d\d/, hm(e.at));
      setTimeout(step, STEP_MS);
    })();
    function finish() { if (my !== ui.token) return; ui.busy = false; ui.play = null; const c = ui.commit; ui.commit = null; if (c) c(); }
  }
  function flush() { if (!ui.busy) return; ui.token++; ui.busy = false; ui.play = null; const c = ui.commit; ui.commit = null; if (c) c(); }
  function cancelAll() { ui.token++; ui.busy = false; ui.play = null; ui.commit = null; }
  function choose7(k) {
    if (reviewing() || ui.busy) return;
    const t = C.t7[k];
    ui.pend7 = k;
    play({ a: t.before, b: t.state }, () => { ui.pend7 = null; P.sel7 = k; if (k === 'Snapshot') P = Flow.markDone(P, '7'); save(); render(); });
  }

  // ── 오버레이 ─────────────────────────────────────────────────
  let modalFrom = null;
  function showModal(html) { modalFrom = document.activeElement; const m = $('#modal'); m.innerHTML = html; m.hidden = false; const b = m.querySelector('.p') || m.querySelector('button'); if (b) b.focus(); }
  function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; if (modalFrom && document.contains(modalFrom) && !modalFrom.disabled) modalFrom.focus(); else { const c = $('.cta'); if (c && !c.disabled) c.focus(); } modalFrom = null; }
  function openFinish() {
    const n = Flow.unlocked(P).length, sk = Flow.skipped(P);
    showModal('<div class="mbox" role="document"><h3>수업 완료</h3><p>스택을 지웠는데 구매 내역이 함께 사라진 이유를 <b>템플릿 · 스택 · 실제 리소스</b>로 나눠 보고, <code>DeletionPolicy</code>로 고쳐 봤어요. 개념 노트 ' + n + '개가 쌓였어요.</p><ul><li>스택을 지워도 계속 써야 하는 DB라면 <b>Retain</b>, 되살릴 사본만 필요하면 <b>Snapshot</b></li><li>파일을 고쳐도 <b>스택 업데이트</b>로 반영해야 적용돼요</li><li>종료 방지는 스택 <b>전체</b>의 삭제를 막아요</li></ul>' +
      (sk.length ? '<p>건너뛴 단계가 ' + sk.length + '개 있어요. 직접 해 보면 결과가 더 잘 남아요.</p>' : '') +
      '<div class="mbtns">' + (sk.length ? '<button type="button" data-m="skipped">안 해 본 단계부터 하기</button>' : '') + '<button type="button" data-m="restart">처음부터 다시</button><button type="button" data-m="deep">선택 심화 · DB가 교체되는 경우</button><button type="button" data-m="summary">요약집 다시 보기</button><button type="button" class="p" data-m="close">닫기</button></div></div>');
  }
  function askRestart() {
    showModal('<div class="mbox" role="document"><h3>처음부터 다시 할까요?</h3><p>진도, 예상, 회상 기록이 지워지고 장면 1로 돌아가요. 개념 노트도 비워져요.</p><div class="mbtns"><button type="button" class="p" data-m="close">계속 이어서</button><button type="button" data-m="restart">처음부터 다시</button></div></div>');
  }
  function openSummary() {
    if (summaryLocked()) { toastShow('<span>8장면 회상을 마친 뒤에 열 수 있어요. 답이 미리 보이면 회상이 되지 않아요.</span>'); setTimeout(toastHide, 4500); return; }
    showModal('<div class="mbox wide" role="document"><div class="mhead"><h3>시험 요약집</h3><button type="button" class="x" data-m="close" aria-label="닫기"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="m2.5 2.5 9 9m0-9-9 9"/></svg></button></div><p>오늘 배운 여섯 가지를 한 장에 모았어요. 읽기만 하는 화면이고 진도는 바뀌지 않아요.</p><div class="sheet-in">' + summaryTable('modal') + moreTable(true, false) + '</div></div>');
  }
  function restart() { cancelAll(); closeModal(); P = Flow.fresh(); navigateReset(); ui.lastKey = null; ui.skipNote = false; save(); render(); }
  $('#modal').addEventListener('click', e => {
    if (e.target === $('#modal')) { closeModal(); return; }
    const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
    if (m === 'close' || m === 'resume') closeModal();
    else if (m === 'restart') restart();
    else if (m === 'summary') { closeModal(); cancelAll(); if (reviewing()) P = Flow.exitReview(P); if (deep()) P = Flow.exitDeep(P); P.id = '8a'; P.mainId = '8a'; navigateReset(); save(); render(); }
    else if (m === 'deep') { closeModal(); if (!deep()) P = Flow.enterDeep(P); ui.dpol = '없음'; save(); render(); }
    else if (m === 'skipped') { closeModal(); const sk = Flow.skipped(P); if (sk.length) { const to = Flow.NODES.findIndex(n => n.id === sk[0]); navigate(p => Flow.go(p, to)); } }
  });

  function renderDrawer() {
    const list = Flow.unlocked(P), body = $('#drawerBody');
    body.innerHTML = list.length ? list.map(c => '<div class="cn1"><b>' + esc(c.term) + '</b><p>' + esc(c.body) + '</p></div>').join('') : '<p class="dsub" style="padding:0">아직 배운 개념이 없어요. 장면을 진행하면 하나씩 쌓여요.</p>';
  }
  function toggleDrawer(open) {
    const d = $('#drawer'); d.hidden = !open;
    if (open) { renderDrawer(); $('#drawerClose').focus(); } else { const b = $('#btnNote'); if (b) b.focus(); }
  }
  const toastHide = () => { $('#toast').hidden = true; };
  function toastShow(html) { const t = $('#toast'); t.innerHTML = html; t.hidden = false; return t; }

  // ── 이벤트 ───────────────────────────────────────────────────
  $('#pager').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'), d = e.target.closest('[data-node]');
    if (b) navigate(p => Flow[b.dataset.go](p));
    else if (d) navigate(p => (+d.dataset.node === Flow.nodeIdx(p) ? p : Flow.go(p, +d.dataset.node)));
  });
  $('#btnNote').addEventListener('click', () => toggleDrawer($('#drawer').hidden));
  $('#drawerClose').addEventListener('click', () => toggleDrawer(false));
  $('#btnSum').addEventListener('click', openSummary);
  $('#btnRestart').addEventListener('click', askRestart);
  $('#foot').addEventListener('click', e => {
    const c = e.target.closest('[data-cta]'), s = e.target.closest('[data-sub]');
    if (c) { if (!ui.busy && !c.disabled && ui.ctaFn) ui.ctaFn(); }
    else if (s) { const f = ui.subFns[+s.dataset.sub]; if (f) f(); }
  });
  $('#body').addEventListener('click', e => {
    if (ui.busy) return;
    let t;
    if ((t = e.target.closest('[data-term]'))) goTerm(+t.dataset.term);
    else if ((t = e.target.closest('[data-pred]'))) { if ((isDone('3') && !ui.retry3) || reviewing()) return; P.pred = P.pred === t.dataset.pred ? null : t.dataset.pred; save(); render({ keepFocus: true }); }
    else if ((t = e.target.closest('[data-opt]'))) {
      if (reviewing()) return; const k = t.dataset.opt;
      if (ui.opt === k || (!ui.opt && isDone('4') && k === 'retain')) return;
      ui.opt = k; if (k === 'retain') P = Flow.markDone(P, '4'); save(); render({ keepFocus: true });
    }
    else if ((t = e.target.closest('[data-pol]'))) {
      if (reviewing()) return; ui.pol = t.dataset.pol; if (ui.pol === 'Retain') P = Flow.markDone(P, '5a'); save(); render({ keepFocus: true });
    }
    else if ((t = e.target.closest('[data-t7]'))) choose7(t.dataset.t7);
    else if ((t = e.target.closest('[data-dpol]'))) { if (t.dataset.dpol === ui.dpol) return; ui.dpol = t.dataset.dpol; render({ keepFocus: true }); }
  });
  $('#sheet').addEventListener('click', e => {
    if (ui.busy) return;
    let t;
    if ((t = e.target.closest('[data-recall-open]'))) { P.recall[t.dataset.recallOpen] = 'open'; save(); render({ keepFocus: true }); }
    else if ((t = e.target.closest('[data-recall-grade]'))) {
      const kv = t.dataset.recallGrade.split(':'); P.recall[kv[0]] = kv[1];
      if (recallDone()) P = Flow.markDone(P, '8b');
      save(); render({ keepFocus: true });
    } else if ((t = e.target.closest('[data-review]'))) {
      const p = Flow.enterReview(P, t.dataset.review); if (p !== P) { P = p; navigateReset(); save(); render(); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('#modal').hidden) { closeModal(); e.preventDefault(); }
      else if (!$('#drawer').hidden) { toggleDrawer(false); e.preventDefault(); }
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const modal = !$('#modal').hidden, drawer = !$('#drawer').hidden;
    if (e.code === 'KeyN' && !modal) { e.preventDefault(); toggleDrawer(!drawer); return; }
    if (modal || drawer) return;
    if (e.code === 'KeyS' && ui.busy) { flush(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const name = (e.key === 'ArrowLeft' ? 'prev' : 'next') + (e.shiftKey ? 'Chapter' : 'Step');
      navigate(p => Flow[name](p));
    }
  });
  document.addEventListener('focusin', e => {
    const m = $('#modal'); if (m.hidden) return;
    if (!m.contains(e.target)) { const b = m.querySelector('.p') || m.querySelector('button'); if (b) b.focus(); }
  });
  window.addEventListener('pagehide', save);

  // ── 시작 ─────────────────────────────────────────────────────
  if (!P.done['1']) P.done['1'] = true;
  render();
  if (!storageOK) { toastShow('<span>이 브라우저는 저장을 막고 있어요. 이 창을 닫기 전까지만 진도가 유지돼요.</span>'); setTimeout(toastHide, 7000); }
  else if (resumed) {
    toastShow('<span>저장된 진도에서 이어 보는 중</span><span><button type="button" id="toastRestart">처음부터</button><button type="button" id="toastClose">닫기</button></span>');
    $('#toastClose').onclick = toastHide;
    $('#toastRestart').onclick = () => { toastHide(); askRestart(); };
    setTimeout(toastHide, 9000);
  }
  window.addEventListener('pointerdown', e => { if (!e.target.closest('#toast')) toastHide(); }, true);
  document.addEventListener('keydown', e => { if (e.key !== 'Tab') toastHide(); }, true);
})();
