/* CloudFormation PoC 03 — 순수 상태 모델. 모든 함수는 새 상태를 돌려주고 입력을 바꾸지 않는다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // def: DeletionPolicy 를 안 적었을 때. urDef: UpdateReplacePolicy 를 안 적었을 때(RDS 도 Delete).
  var TYPES = {
    WebServer: { type: 'AWS::EC2::Instance', def: 'Delete', urDef: 'Delete', phys: 'i-0a3f' },
    TicketDB: { type: 'AWS::RDS::DBInstance', def: 'Snapshot', urDef: 'Delete', phys: 'db-live-01' }
  };
  var CREATE_ORDER = ['TicketDB', 'WebServer']; // 서버가 DB 주소를 참조한다. 삭제는 역순
  var IDS = Object.keys(TYPES);

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function log(s, id, status, note) { s.events.push({ at: s.now, id: id, status: status, note: note || '' }); }
  function file(ver) {
    return { ver: ver, deletion: { WebServer: null, TicketDB: null }, updateReplace: { TicketDB: null }, metadata: null, encrypted: false };
  }
  function initial(name) {
    return { now: 600, name: name || 'seoul-live', file: file(1), stack: null, res: { WebServer: null, TicketDB: null }, old: [], snapshots: [], events: [] };
  }
  function advance(s0, min) { var s = clone(s0); s.now += min; return s; }

  /** 설계도에 적힌 값, 없으면 리소스 유형의 기본값. */
  function effective(id, tpl) { return tpl.deletion[id] || TYPES[id].def; }

  function createStack(s0) {
    if (s0.stack) return { state: s0, error: 'ALREADY_EXISTS' };
    var s = clone(s0);
    s.stack = { status: 'CREATE_COMPLETE', applied: clone(s.file), protect: false };
    log(s, s.name, 'CREATE_IN_PROGRESS');
    CREATE_ORDER.forEach(function (id) {
      s.now += id === 'TicketDB' ? 8 : 2;
      s.res[id] = { phys: TYPES[id].phys, managed: true, data: id === 'TicketDB', encrypted: s.file.encrypted };
      log(s, id, 'CREATE_COMPLETE');
    });
    log(s, s.name, 'CREATE_COMPLETE');
    return { state: s };
  }

  /** 설계도 "파일"만 고친다. 스택과 리소스는 그대로다. */
  function editFile(s0, patch) {
    var s = clone(s0), f = s.file;
    f.ver += 1;
    if (patch.deletion) for (var k in patch.deletion) f.deletion[k] = patch.deletion[k];
    if ('updateReplace' in patch) f.updateReplace.TicketDB = patch.updateReplace;
    if ('metadata' in patch) f.metadata = patch.metadata;
    if ('encrypted' in patch) f.encrypted = patch.encrypted;
    return s;
  }

  /** 스택에 적용된 설계도와 파일이 다른가? (화면의 "아직 반영 전" 표시) */
  function pending(s) { return !!s.stack && alive(s) && JSON.stringify(s.stack.applied) !== JSON.stringify(s.file); }
  function alive(s) { return !!s.stack && s.stack.status !== 'DELETE_COMPLETE'; }

  /** 변경 세트: 실행 전 미리보기. 상태를 바꾸지 않는다. */
  function changeSet(s) {
    var a = s.stack.applied, f = s.file, out = [];
    if (a.encrypted !== f.encrypted) out.push({ action: 'Modify', id: 'TicketDB', property: 'StorageEncrypted', replacement: 'True' });
    else if (a.metadata !== f.metadata) out.push({ action: 'Modify', id: 'TicketDB', property: 'Metadata', replacement: 'False' });
    return out; // 정책만 바뀌면 빈 배열
  }

  function updateStack(s0) {
    if (!alive(s0)) return { state: s0, error: 'NO_STACK' };
    var cs = changeSet(s0);
    if (!cs.length) return { state: s0, error: 'NO_UPDATES' }; // 삭제 정책만 바꾸면 업데이트로 인식하지 않는다
    var s = clone(s0);
    s.now += 1; log(s, s.name, 'UPDATE_IN_PROGRESS');
    if (cs[0].replacement === 'True') {
      var prev = s.res.TicketDB, pol = s.file.updateReplace.TicketDB || TYPES.TicketDB.urDef;
      s.now += 10;
      s.res.TicketDB = { phys: 'db-live-02', managed: true, data: false, encrypted: s.file.encrypted }; // 새 DB 는 비어 있다
      log(s, 'TicketDB', 'UPDATE_COMPLETE', '새 DB로 교체');
      if (pol === 'Retain') { prev.managed = false; s.old.push(prev); log(s, 'TicketDB', 'DELETE_SKIPPED', '옛 DB 보존'); }
      else { if (pol === 'Snapshot') s.snapshots.push({ of: prev.phys, at: s.now }); log(s, 'TicketDB', 'DELETE_COMPLETE', '옛 DB 삭제'); }
    }
    s.stack.applied = clone(s.file); s.stack.status = 'UPDATE_COMPLETE';
    log(s, s.name, 'UPDATE_COMPLETE');
    return { state: s };
  }

  function setProtection(s0, on) { var s = clone(s0); s.stack.protect = on; return s; }

  /** 스택 삭제. 파일이 아니라 "스택에 적용된" 설계도의 정책을 따른다. */
  function deleteStack(s0) {
    if (!alive(s0)) return { state: s0, error: 'NO_STACK' };
    if (s0.stack.protect) return { state: s0, error: 'TERMINATION_PROTECTED' }; // 이벤트도 생기지 않는다
    var s = clone(s0), result = {};
    s.stack.status = 'DELETE_IN_PROGRESS'; log(s, s.name, 'DELETE_IN_PROGRESS');
    CREATE_ORDER.slice().reverse().forEach(function (id) {
      var p = effective(id, s.stack.applied), r = s.res[id];
      s.now += id === 'TicketDB' ? 5 : 1;
      result[id] = p;
      if (p === 'Retain') { r.managed = false; log(s, id, 'DELETE_SKIPPED'); return; }
      if (p === 'Snapshot' && TYPES[id].def === 'Snapshot') s.snapshots.push({ of: r.phys, at: s.now });
      s.res[id] = null; log(s, id, 'DELETE_COMPLETE');
    });
    s.stack.status = 'DELETE_COMPLETE'; log(s, s.name, 'DELETE_COMPLETE');
    return { state: s, result: result };
  }

  /** 환불 창구(스택 밖의 앱)가 구매 내역 T-1024를 찾는다. DB가 교체돼도 창구는 처음 연결한 옛 DB의 주소를 그대로 쓴다. */
  function queryDesk(s) {
    var db = s.res.TicketDB;
    if (!db) return { ok: false, why: s.snapshots.length ? 'SNAPSHOT_ONLY' : 'NO_DB' };
    if (replaced(s) && s.events.some(function (e) { return e.note === '옛 DB 삭제'; })) return { ok: false, why: 'OLD_DB_GONE' };
    return { ok: true, from: TYPES.TicketDB.phys };
  }
  function replaced(s) { return !!s.res.TicketDB && s.res.TicketDB.phys !== TYPES.TicketDB.phys; }
  /** 조건 카드의 두 줄. 3~6장은 앞의 둘, 7장은 뒤의 둘을 쓴다. */
  function goals(s) {
    return { serverStopped: !s.res.WebServer, lookup: queryDesk(s).ok,
      dbStopped: !s.res.TicketDB, restorable: !!s.res.TicketDB || s.snapshots.length > 0 };
  }

  return { TYPES: TYPES, IDS: IDS, initial: initial, advance: advance, effective: effective, createStack: createStack,
    editFile: editFile, pending: pending, alive: alive, changeSet: changeSet, updateStack: updateStack, setProtection: setProtection,
    deleteStack: deleteStack, queryDesk: queryDesk, replaced: replaced, goals: goals };
});
