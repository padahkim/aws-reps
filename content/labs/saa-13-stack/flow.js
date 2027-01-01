/* CloudFormation PoC 03 — 장면 순서·진도·복습/심화 격리 규칙(순수 로직). poc/saa-02/flow.js 에서 옮겼다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.Flow = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';
  var STEPS = [
    { id: '1', scene: 1, name: '사건', auto: true },
    { id: '2a', scene: 2, name: '스택 만들기' },
    { id: '2b', scene: 2, name: '세 가지 구분' }, // 템플릿·스택·리소스 3칸
    { id: '3', scene: 3, name: '삭제 예측' },
    { id: '4', scene: 4, name: '방법 고르기' },
    { id: '5a', scene: 5, name: '템플릿 고치기' },
    { id: '5b', scene: 5, name: '스택 업데이트' },
    { id: '6', scene: 6, name: '스택 삭제' },
    { id: '7', scene: 7, name: '시험 연습' },
    { id: '8a', scene: 8, name: '시험 요약집', auto: true },
    { id: '8b', scene: 8, name: '회상' }
  ];
  var DEEP = [
    { id: 'd1', name: '암호화 요청', auto: true },
    { id: 'd2', name: '변경 세트 보기' },
    { id: 'd3', name: '실행 결과' },
    { id: 'd4', name: '두 정책 비교', auto: true }
  ];
  var SCENES = ['사건', '세 가지 구분', '삭제 예측', '방법 고르기', '템플릿 반영', '스택 삭제', '시험 연습', '요약'];
  var TERMS = ['템플릿', '스택', '리소스'];
  var TERM_STEPS = [1, 2, 3];
  var NODES = [];
  STEPS.forEach(function (st) {
    if (st.id === '2b') TERM_STEPS.forEach(function (t) { NODES.push({ id: '2b', term: t, scene: 2, name: TERMS[t - 1] }); });
    else NODES.push({ id: st.id, term: null, scene: st.scene, name: st.name });
  });

  function idx(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }
  function didx(id) { for (var i = 0; i < DEEP.length; i++) if (DEEP[i].id === id) return i; return -1; }
  function stepOf(id) { var i = idx(id); return i >= 0 ? STEPS[i] : DEEP[didx(id)]; }

  /** 장면마다 "시작 상태"와 "끝난 상태". 화면은 이 스냅샷에서 그린다. */
  function canon() {
    var C = {}, NIGHT = 23 * 60;
    C.s0 = Sim.initial();                                             // 10:00 설계도만 있음
    C.e2a = Sim.createStack(C.s0).state;                              // 10:10
    C.s3 = Sim.advance(C.e2a, NIGHT - C.e2a.now);                     // 23:00 공연 끝
    C.e3 = Sim.deleteStack(C.s3).state;                               // 정책 없이 삭제 → 스냅샷만
    C.s1 = Sim.advance(C.e3, 24 * 60 + 9 * 60 - C.e3.now);            // 1장: 다음 날 09:00
    C.t4 = {
      protect: Sim.deleteStack(Sim.setProtection(C.s3, true)),        // 거부
      restore: { state: C.e3 },                                       // 3장과 같은 결과
      retain: { state: C.s3 }                                         // 4장은 고르기만, 실행은 5·6장
    };
    C.e5a = Sim.editFile(C.s3, { deletion: { TicketDB: 'Retain' }, metadata: 'refund' });
    C.e5b = Sim.updateStack(C.e5a).state;
    C.e6 = Sim.deleteStack(C.e5b).state;
    // 7장: 다른 스택 busan-live. 환불까지 끝났고 스택은 아직 있다
    C.s7 = Sim.advance(Sim.createStack(Sim.initial('busan-live')).state, 18 * 60 - 610);
    C.t7 = {};
    ['Retain', 'Snapshot', 'Delete'].forEach(function (p) {
      var s = Sim.updateStack(Sim.editFile(C.s7, { deletion: { TicketDB: p }, metadata: 'archive' })).state;
      C.t7[p] = { before: s, state: Sim.deleteStack(s).state };
    });
    // 심화: 6장에서 지우기 직전 상태(DeletionPolicy: Retain 적용됨)로 되돌린다
    C.d1 = C.e5b;
    C.d2 = Sim.editFile(C.d1, { encrypted: true });
    C.d2cs = Sim.changeSet(C.d2);
    C.d3 = Sim.updateStack(C.d2).state;
    C.d3alt = Sim.updateStack(Sim.editFile(C.d1, { encrypted: true, updateReplace: 'Retain' })).state;
    return C;
  }

  function fresh() {
    return {
      v: 1, mode: 'main', id: '1', mainId: '1', ret: null,
      furthest: 0, done: { '1': true }, pred: null, sel7: null, recall: {}, finished: false,
      deepDone: {}, deepSeen: {}, term: 1, rterm: 1, seenTerms: []
    };
  }
  function clone(p) { return JSON.parse(JSON.stringify(p)); }

  function termOf(p) { var t = p.mode === 'review' ? p.rterm : p.term; return TERM_STEPS.indexOf(t) >= 0 ? t : 1; }

  /** 2b 용어를 본 것으로 기록한다(p를 직접 고친다). 셋을 모두 보면 2b 완료. */
  function see(p, t) {
    p.term = t;
    if (!p.seenTerms.includes(t)) p.seenTerms = p.seenTerms.concat(t).sort();
    if (TERM_STEPS.every(function (x) { return p.seenTerms.includes(x); })) p.done['2b'] = true;
  }

  function selectTerm(p0, pos) {
    if (p0.id !== '2b' || p0.mode === 'deep' || TERM_STEPS.indexOf(pos) < 0) return p0;
    if (p0.mode === 'review') { if (pos === termOf(p0)) return p0; var r = clone(p0); r.rterm = pos; return r; }
    if (pos === p0.term) return p0;
    var p = clone(p0); see(p, pos); return p;
  }

  /** 2b의 CTA가 안내할 다음 용어. 다 봤으면 null. */
  function nextTerm(p) {
    var t = termOf(p);
    if (t < 3) return t + 1;
    for (var i = 1; i <= 3; i++) if (!p.seenTerms.includes(i)) return i;
    return null;
  }

  // ── 상단 파지네이션(자유 탐색) ─────────────────────────────
  // canNext/next 는 왼쪽 CTA의 학습 관문, 아래 함수들은 관문 없는 이동이다. 서로 섞지 않는다.
  function nodeIdx(p) {
    for (var i = 0; i < NODES.length; i++) {
      if (NODES[i].id === p.id && (NODES[i].term === null || NODES[i].term === termOf(p))) return i;
    }
    return -1;
  }
  function sceneHead(scene) { for (var i = 0; i < NODES.length; i++) if (NODES[i].scene === scene) return i; return -1; }

  /** 네 버튼의 목적지. 갈 곳이 없으면 null(= 버튼 비활성). */
  function targets(p) {
    if (p.mode === 'deep') {
      var d = didx(p.id);
      return { prevChapter: null, prevStep: d > 0 ? d - 1 : null, nextStep: d < DEEP.length - 1 ? d + 1 : null, nextChapter: null };
    }
    var i = nodeIdx(p), sc = NODES[i].scene;
    var last = p.mode === 'review' ? sceneHead(8) - 1 : NODES.length - 1; // 복습은 1~7장 안에서만
    var nc = sc < 8 ? sceneHead(sc + 1) : null;
    return {
      prevChapter: sc > 1 ? sceneHead(sc - 1) : null,
      prevStep: i > 0 ? i - 1 : null,
      nextStep: i < last ? i + 1 : null,
      nextChapter: nc !== null && nc <= last ? nc : null
    };
  }
  function go(p0, to) {
    if (to === null) return p0;
    var p = clone(p0);
    if (p.mode === 'deep') { p.id = DEEP[to].id; if (DEEP[to].auto) p.deepDone[p.id] = true; return p; }
    var n = NODES[to]; p.id = n.id;
    if (p.mode === 'review') { if (n.term) p.rterm = n.term; return p; } // 진도는 그대로
    p.mainId = n.id; p.furthest = Math.max(p.furthest, idx(n.id));
    if (n.term) see(p, n.term);
    return visit(p, n.id); // 안내 장면만 완료 처리. 행동 장면은 직접 해야 완료
  }
  function prevChapter(p) { return go(p, targets(p).prevChapter); }
  function prevStep(p) { return go(p, targets(p).prevStep); }
  function nextStep(p) { return go(p, targets(p).nextStep); }
  function nextChapter(p) { return go(p, targets(p).nextChapter); }

  /** 헤더 진행 막대 한 칸의 상태. */
  function sceneState(p, scene) {
    var own = STEPS.filter(function (s) { return s.scene === scene; });
    if (own.every(function (s) { return !!p.done[s.id]; })) return 'done';
    return idx(own[0].id) <= p.furthest ? 'partial' : 'todo';
  }
  /** 지금 위치보다 앞에 있는데 아직 직접 해 보지 않은 장면들. */
  function skipped(p) {
    if (p.mode !== 'main') return [];
    return STEPS.slice(0, idx(p.id)).filter(function (s) { return !p.done[s.id]; }).map(function (s) { return s.id; });
  }

  function visit(p0, id) { // 안내 장면은 방문하면 완료로 친다
    var p = clone(p0), st = stepOf(id);
    if (p.mode === 'main' && st && st.auto) p.done[id] = true;
    return p;
  }

  function canNext(p) {
    if (p.mode === 'review') return false;
    if (p.mode === 'deep') return didx(p.id) < DEEP.length - 1 && !!p.deepDone[p.id];
    var i = idx(p.id);
    if (p.id === '7' && p.sel7 !== 'Snapshot') return false; // 현재 선택이 정답일 때만(최초 성공 이력과 구분)
    return i < STEPS.length - 1 && !!p.done[p.id];
  }
  function canPrev(p) {
    if (p.mode === 'review') return false;
    if (p.mode === 'deep') return didx(p.id) > 0;
    return idx(p.id) > 0;
  }
  function next(p0) {
    if (!canNext(p0)) return p0;
    var p = clone(p0);
    if (p.mode === 'deep') { p.id = DEEP[didx(p.id) + 1].id; if (DEEP[didx(p.id)].auto) p.deepDone[p.id] = true; return p; }
    var i = idx(p.id) + 1;
    p.id = STEPS[i].id; p.mainId = p.id; p.furthest = Math.max(p.furthest, i);
    if (p.id === '2b') see(p, 1);
    return visit(p, p.id);
  }
  function prev(p0) {
    if (!canPrev(p0)) return p0;
    var p = clone(p0);
    if (p.mode === 'deep') { p.id = DEEP[didx(p.id) - 1].id; return p; }
    p.id = STEPS[idx(p.id) - 1].id; p.mainId = p.id;
    if (p.id === '2b') see(p, 3);
    return p;
  }
  function markDone(p0, id) {
    var p = clone(p0);
    if (p.mode === 'deep') { p.deepDone[id] = true; p.deepSeen[id] = true; } else if (p.mode === 'main') p.done[id] = true;
    // 복습 중 행동은 진도에 쓰지 않는다
    return p;
  }
  /** 요약집에서 장면 복습: 본 진도(furthest·done·mainId)를 건드리지 않는다. */
  function enterReview(p0, target) {
    var p = clone(p0);
    if (p.mode !== 'main' || (p.id !== '8a' && p.id !== '8b')) return p0;
    p.mode = 'review'; p.ret = p.id; p.id = target; p.rterm = 1;
    return p;
  }
  function exitReview(p0) {
    if (p0.mode !== 'review') return p0;
    var p = clone(p0);
    p.mode = 'main'; p.id = p.ret || p.mainId; p.ret = null;
    return p;
  }
  function enterDeep(p0) {
    if (p0.mode === 'deep') return p0;
    var p = clone(p0);
    p.ret = p0.id; p.mode = 'deep'; p.id = 'd1';
    p.deepDone = { d1: true };
    ['d2', 'd3'].forEach(function (k) { if (p0.deepSeen[k]) p.deepSeen[k] = true; }); // 실험은 처음부터, 배운 개념은 유지
    return p;
  }
  function exitDeep(p0) {
    if (p0.mode !== 'deep') return p0;
    var p = clone(p0);
    p.mode = 'main'; p.id = p.ret || '8b'; p.ret = null;
    return p;
  }

  var CONCEPTS = [
    { id: 'cfn', term: 'CloudFormation', unlock: '1', body: 'AWS에 만들 것을 파일에 적어 두면 그대로 만들고, 고치고, 지워 주는 서비스. 사용료는 만들어진 리소스에 대해 나와요.' },
    { id: 'model', term: '이 모형의 단순화', unlock: '1', body: '시각·ID는 가상 값이고 템플릿은 두 리소스만 줄여 적었어요. DB가 쓰는 네트워크는 스택 밖에 이미 있다고 봐요. 이벤트는 핵심 줄만 시간순으로 보여 줘요. DB는 RDS DB 하나예요. DB 여러 대를 묶은 클러스터(예: Aurora라는 AWS DB)는 다루지 않아요. DB 자체의 삭제 방지 설정과 자동 백업은 다루지 않아요.' },
    { id: 'template', term: '템플릿', unlock: 'term:1', body: '만들 리소스를 적은 설계도 파일(YAML 또는 JSON). 파일만으로는 아무것도 실행되지 않아요.' },
    { id: 'stack', term: '스택', unlock: 'term:2', body: '템플릿으로 만든 리소스를 한 묶음으로 만들고 고치고 지우는 단위. 템플릿 속 이름과 실제 ID를 짝지어 관리해요.' },
    { id: 'resource', term: '실제 리소스', unlock: 'term:3', body: '지금 돌아가는 서버와 DB. 데이터와 요금은 여기에 있어요.' },
    { id: 'default', term: '정책을 안 적으면', unlock: '3', body: '스택을 지우면 대부분의 리소스는 함께 삭제돼요. 단, 클러스터(DB 여러 대를 묶은 것)에 속하지 않은 RDS DB는 스냅샷을 만든 뒤 삭제하는 것이 기본이에요.' },
    { id: 'snapshot', term: 'DB 스냅샷', unlock: '3', body: '한 시점의 DB 사본. 바로 조회할 수 없고, 복원하면 새 DB가 만들어져요. 지울 때까지 보관 요금이 나와요.' },
    { id: 'protect', term: '종료 방지', unlock: '4', body: '스택 삭제 요청 자체를 거부하게 하는 설정. 스택 전체를 지키며, 리소스 하나만 골라 남기는 기능은 아니에요. 기본은 꺼져 있어요.' },
    { id: 'retain', term: 'DeletionPolicy: Retain', unlock: '4', body: '스택을 지워도 그 리소스는 지우지 않게 하는 정책. 템플릿에서 리소스마다 적어요.' },
    { id: 'apply', term: '템플릿 수정과 스택 업데이트', unlock: '5b', body: '파일을 고쳐도 스택은 마지막에 적용한 템플릿을 따라요. 업데이트해야 반영돼요. 삭제 정책만 바꾸면 변경으로 인식하지 않아 Metadata 같은 다른 변경을 함께 넣어요.' },
    { id: 'skipped', term: '남겨 둔 리소스', unlock: '6', body: '이벤트에는 DELETE_SKIPPED로 남아요. 이제 스택이 관리하지 않고 요금은 계속 나와요. 필요 없어지면 직접 지우거나 다른 스택으로 가져와요.' },
    { id: 'choose', term: 'Retain과 Snapshot 고르기', unlock: '7', body: '계속 써야 하면 Retain, 사본만 있으면 되면 Snapshot, 둘 다 필요 없으면 Delete. Snapshot은 지원하는 리소스에만 쓸 수 있어요.' },
    { id: 'changeset', term: '변경 세트', unlock: 'deep:d2', body: '업데이트로 무엇이 바뀔지 미리 보여 줘요. 실행하기 전에는 스택이 바뀌지 않아요. Replacement: True면 리소스가 새것으로 교체돼요.' },
    { id: 'urp', term: 'UpdateReplacePolicy', unlock: 'deep:d3', body: '업데이트로 리소스가 교체될 때 옛것을 어떻게 할지 정해요. 이때 DeletionPolicy는 적용되지 않고, 안 적으면 옛것은 삭제돼요.' }
  ];
  function unlocked(p) {
    return CONCEPTS.filter(function (c) {
      var k = c.unlock.split(':');
      if (k[0] === 'deep') return !!p.deepSeen[k[1]];
      if (k[0] === 'term') return p.seenTerms.includes(+k[1]);
      return !!p.done[c.unlock];
    });
  }

  function sanitize(raw) {
    try {
      var o = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!o || o.v !== 1) return null;
      var base = fresh();
      for (var k in base) if (!(k in o)) o[k] = base[k];
      if (TERM_STEPS.indexOf(o.term) < 0) o.term = 1;
      if (TERM_STEPS.indexOf(o.rterm) < 0) o.rterm = 1;
      o.seenTerms = o.done['2b'] ? TERM_STEPS.slice() : TERM_STEPS.filter(function (i) { return Array.isArray(o.seenTerms) && o.seenTerms.includes(i); });
      if (idx(o.mainId) < 0) o.mainId = '1';
      if (o.mode === 'main' && idx(o.id) < 0) return null;
      if (o.mode === 'deep' && didx(o.id) < 0) return null;
      if (o.mode === 'review' && (idx(o.id) < 0 || idx(o.ret) < 0)) { o.mode = 'main'; o.id = o.mainId; o.ret = null; }
      if (o.mode === 'main' && o.id === '2b') see(o, o.term);
      return o;
    } catch (e) { return null; }
  }

  return { STEPS: STEPS, DEEP: DEEP, SCENES: SCENES, CONCEPTS: CONCEPTS, idx: idx, didx: didx, stepOf: stepOf,
    TERMS: TERMS, TERM_STEPS: TERM_STEPS, NODES: NODES, termOf: termOf, selectTerm: selectTerm, nextTerm: nextTerm,
    nodeIdx: nodeIdx, targets: targets, go: go, prevChapter: prevChapter, prevStep: prevStep, nextStep: nextStep, nextChapter: nextChapter,
    sceneState: sceneState, skipped: skipped,
    canon: canon, fresh: fresh, visit: visit, canNext: canNext, canPrev: canPrev, next: next, prev: prev, markDone: markDone,
    enterReview: enterReview, exitReview: exitReview, enterDeep: enterDeep, exitDeep: exitDeep, unlocked: unlocked, sanitize: sanitize };
});
