/* CloudFormation PoC 03 — 화이트보드 그리기(960×500, 단위 --u)와 이벤트 기록 행. 모든 그림은 Sim 상태에서 계산한다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.Draw = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function at(x, y, w, h) { return '--x:' + x + ';--y:' + y + ';--w:' + w + (h != null ? ';--h:' + h : ''); }
  function hm(m) { var d = m % 1440; return ('0' + Math.floor(d / 60)).slice(-2) + ':' + ('0' + d % 60).slice(-2); }

  /* ── 아이콘: 세 층의 형태가 다르다 ── */
  var K = ['#1f7a58', '#f3fbf7', '#d8f0e4', '#b3dfca'];
  var IC = {
    server: '<svg class="ic" viewBox="0 0 38 42" aria-hidden="true"><g stroke="' + K[0] + '" stroke-width="1.2"><path fill="' + K[1] + '" d="M19 2 35 10.5 19 19 3 10.5z"/><path fill="' + K[2] + '" d="M3 10.5 19 19v20L3 30.5z"/><path fill="' + K[3] + '" d="M35 10.5 19 19v20l16-8.5z"/></g><g stroke="' + K[0] + '" stroke-width="1.1" fill="none"><path d="m6 17 10 5.3M6 23l10 5.3"/></g></svg>',
    db: '<svg class="ic" viewBox="0 0 38 42" aria-hidden="true"><g stroke="' + K[0] + '" stroke-width="1.2"><path fill="' + K[2] + '" d="M4 9v24c0 3.6 6.7 6.5 15 6.5S34 36.600 34 33V9z"/><path fill="' + K[3] + '" d="M23 15.200C29.400 14.500 34 12 34 9v24c0 3-4.600 5.500-11 6.300z" stroke="none"/><ellipse cx="19" cy="9" rx="15" ry="6.500" fill="' + K[1] + '"/><path fill="none" d="M4 17c0 3.600 6.700 6.500 15 6.500S34 20.600 34 17M4 25c0 3.600 6.700 6.500 15 6.500S34 28.600 34 25M4 9v24c0 3.600 6.700 6.500 15 6.500S34 36.600 34 33V9"/></g></svg>',
    tpl: '<svg viewBox="0 0 34 34" fill="none" aria-hidden="true"><path d="M7 3.500h14l7 7V30.500H7z" fill="#fff" stroke="#6b46c1" stroke-width="1.4" stroke-linejoin="round"/><path d="M21 3.500v7h7" fill="#ece4fc" stroke="#6b46c1" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 15h8M13.500 19.500h10M13.500 24h7" stroke="#6b46c1" stroke-width="1.5" stroke-linecap="round"/></svg>',
    stk: '<svg viewBox="0 0 34 34" fill="none" aria-hidden="true"><rect x="2.500" y="4" width="29" height="26" rx="6" fill="#e4f6f9" stroke="#0e7f96" stroke-width="1.5" stroke-dasharray="3.500 2.600"/><path d="M8 13h5M8 21h5" stroke="#0e7f96" stroke-width="1.700" stroke-linecap="round"/><path d="M13.500 13h3M13.500 21h3" stroke="#0e7f96" stroke-width="1.300"/><rect x="17" y="9.500" width="9.500" height="7" rx="1.800" fill="#fff" stroke="#0e7f96" stroke-width="1.300"/><rect x="17" y="17.500" width="9.500" height="7" rx="1.800" fill="#fff" stroke="#0e7f96" stroke-width="1.300"/></svg>',
    res: '<svg viewBox="0 0 38 42" aria-hidden="true"><g stroke="' + K[0] + '" stroke-width="1.400" stroke-linejoin="round"><path fill="' + K[1] + '" d="M19 2 35 10.5 19 19 3 10.5z"/><path fill="' + K[2] + '" d="M3 10.5 19 19v20L3 30.5z"/><path fill="' + K[3] + '" d="M35 10.5 19 19v20l16-8.5z"/></g></svg>',
    snap: '<svg viewBox="0 0 30 30" fill="none" aria-hidden="true"><rect x="7.500" y="3" width="19" height="19" rx="3" fill="#fff" stroke="#9aa0ad" stroke-width="1.300"/><rect x="3.500" y="7.500" width="19" height="19" rx="3" fill="#f4f3ed" stroke="#6b7280" stroke-width="1.400"/><circle cx="13" cy="17" r="4.200" stroke="#6b7280" stroke-width="1.400"/></svg>',
    ok: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#15803d"/><path d="m5 8.200 2.100 2.100L11 6.200" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    no: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#9a4a07"/><path d="m5.700 5.700 4.600 4.600m0-4.600-4.600 4.600" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/></svg>',
    na: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.300" stroke="#b9b6aa" stroke-width="1.400" stroke-dasharray="2.500 2.300"/></svg>'
  };
  var POL = { Delete: '함께 삭제', Snapshot: '사본 남기고 삭제', Retain: '남겨 두기' };
  var MEAN = { CREATE_IN_PROGRESS: '만들기 시작', CREATE_COMPLETE: '만들기 완료', UPDATE_IN_PROGRESS: '업데이트 시작', UPDATE_COMPLETE: '새 템플릿 적용 완료', DELETE_IN_PROGRESS: '삭제 시작', DELETE_COMPLETE: '삭제 완료', DELETE_SKIPPED: '지우지 않고 남겨 둠' };

  /* ── 화이트보드 조각 (960×500 단위) ── */
  function paper(s) {
    var f = s.file, p = f.deletion.TicketDB, L = [];
    function l(d, h, c) { L.push('<div class="yl ' + (c || '') + '" style="--d:' + d + '">' + h + '</div>'); }
    l(0, 'Resources:', 'dim');
    l(1, '<b>WebServer</b>:'); l(2, 'Type: <i>AWS::EC2::Instance</i>'); l(2, 'Properties: …', 'dim');
    l(0, '', 'gap');
    l(1, '<b>TicketDB</b>:'); l(2, 'Type: <i>AWS::RDS::DBInstance</i>');
    if (p) l(2, 'DeletionPolicy: ' + p, 'add'); else l(2, '# 삭제 정책 없음', 'none');
    if (f.metadata) l(2, 'Metadata: {use: ' + f.metadata + '}', 'add');
    if (f.encrypted) {
      if (f.updateReplace.TicketDB) l(2, 'UpdateReplacePolicy: ' + f.updateReplace.TicketDB, 'add'); else l(2, '# 교체 정책 없음', 'none');
      l(2, 'StorageEncrypted: true', 'add');
    } else l(2, 'Properties: …', 'dim');
    var pend = Sim.pending(s), live = Sim.alive(s), ft, w = '';
    if (!s.stack) ft = '아직 파일일 뿐, 실행된 것은 없어요';
    else if (pend) { ft = '파일만 바뀜 · 스택은 아직 v' + s.stack.applied.ver; w = ' warn'; }
    else if (live) ft = '스택에 <b>v' + s.stack.applied.ver + '</b> 적용됨';
    else ft = '스택을 지워도 파일은 그대로예요';
    return '<div class="n paper" style="' + at(0, 0, 280, 384) + '"><svg viewBox="0 0 280 384" preserveAspectRatio="none" aria-hidden="true"><path d="M10 .5H246L279.500 34V374q0 9.500-9.500 9.500H10Q.5 383.500 .5 374V10Q.5 .5 10 .5z" fill="#fff" stroke="#d8cbf5"/><path d="M246 .5V26q0 8 8 8h25.500z" fill="#ece4fc" stroke="#d8cbf5"/></svg>' +
      '<div class="hd"><b class="f15">템플릿</b><small class="f12"><span class="mono">' + esc(s.name) + '.yaml</span><span class="ver' + (f.ver > 1 ? ' v2' : '') + '">v' + f.ver + '</span></small></div>' +
      '<div class="yaml">' + L.join('') + '</div><div class="ft f12' + w + '">' + ft + '</div></div>';
  }
  var ROW = { WebServer: { y: 60, h: 134, n: '판매 서버', t: 'Amazon EC2', ic: 'server' }, TicketDB: { y: 212, h: 156, n: '구매 내역 DB', t: 'Amazon RDS', ic: 'db' } };
  function stack(s, o) {
    var k = s.stack, a = Sim.alive(s), cls = !k ? ' none' : a ? '' : ' gone', st = k ? k.status : '', cre = !!k && st === 'CREATE_IN_PROGRESS';
    var h = '<div class="n stack' + cls + '" style="' + at(336, 0, 424, 384) + '"><div class="hd">' + IC.stk + '<div><b class="f15">' + (k ? '스택 ' + esc(s.name) : '스택') + '</b><small class="f12">' +
      (!k ? '아직 만들지 않았어요' : a ? (k.protect ? '종료 방지 켜짐' : '적용된 템플릿') + ' <span class="ver' + (k.applied.ver > 1 ? ' v2' : '') + '">v' + k.applied.ver + '</span>' : '관리하던 묶음이 사라졌어요') + '</small></div>' +
      (k ? '<span class="sst f12 ' + (a ? (/PROGRESS/.test(st) ? 'run' : '') : 'gone') + '">' + st + '</span>' : '') + '</div></div>';
    Sim.IDS.forEach(function (id) {
      var r = ROW[id], x = s.res[id]; if (!k) return;
      var p = Sim.effective(id, k.applied), w = k.applied.deletion[id], off = !x || !x.managed;
      h += '<div class="n led f12' + (off ? ' off' : '') + (o.act === id ? ' act' : '') + '" style="' + at(352, r.y, 188, r.h) + '"><b class="f13">' + id + '</b>' +
        (off ? '<span>' + (x ? '관리 끝 · 남겨 둠' : cre ? '만드는 중' : '관리 끝 · 삭제됨') + '</span>' : '<span class="pid">실제 ID <span class="mono">' + x.phys + '</span></span>' +
          (o.pol === false ? '' : '<span>스택을 지우면</span><span><span class="pol ' + (w || '') + '">' + POL[p] + '</span>' + (w ? '' : ' <span class="df">기본값</span>') + '</span>')) + '</div>';
    });
    return h;
  }
  function resource(s, id, o) {
    var r = ROW[id], x = s.res[id], pos = at(576, r.y, 168, r.h);
    if (!x) return '<div class="n rc void f12" style="' + pos + '">' + (s.stack ? '<div><b>' + r.n + '</b>' + (s.stack.status === 'CREATE_IN_PROGRESS' ? '만드는 중' : '삭제됨') + '</div>' : '<div>' + r.n + '<br>아직 없음</div>') + '</div>';
    var rec = x.data ? (s.name === 'seoul-live' ? '구매 T-1024 저장됨' : '구매 내역 저장됨') : '비어 있음';
    return '<div class="n box rc' + (!x.managed ? ' kept' : '') + (o.act === id ? ' act' : '') + '" style="' + pos + '"><div class="top">' + IC[r.ic] + '<div><b class="f13">' + r.n + '</b><small class="f12">' + r.t + '</small></div></div>' +
      '<div class="pid f12 mono">' + x.phys + '</div>' + (id === 'TicketDB' ? '<span class="rec f12">' + rec + '</span>' : '') + '<div class="run f12">' + (x.managed ? '실행 중 · 요금 발생' : '스택 밖 · 요금 발생') + '</div></div>';
  }
  function wires(s, o) {
    var h = '<svg class="lay wires" viewBox="0 0 960 500" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M2 1 8 5 2 9" fill="none" stroke="context-stroke" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>';
    if (s.stack && Sim.alive(s)) h += '<path class="ln apply' + (Sim.pending(s) ? ' wait' : '') + '" marker-end="url(#ah)" d="M282 192H332"/>';
    Sim.IDS.forEach(function (id) {
      if (!s.stack) return; var y = ROW[id].y + ROW[id].h / 2, x = s.res[id]; if (!x) return; var c = x.managed ? '' : ' cut';
      h += '<path class="tether' + c + '" d="M541 ' + y + 'H576"/><circle class="knob' + c + '" cx="541" cy="' + y + '" r="3.500"/><circle class="knob' + c + '" cx="576" cy="' + y + '" r="3.500"/>';
    });
    if (s.snapshots.length && !o.hide) h += '<path class="ln snapl" marker-end="url(#ah)" d="M660 370V408"/>';
    if (o.desk !== false && s.stack) { var q = Sim.queryDesk(s).ok; h += '<path class="ln ' + (q ? 'q' : 'bad') + '"' + (q ? ' marker-end="url(#ah)" marker-start="url(#ah)"' : '') + ' d="' + (Sim.replaced(s) ? 'M880 370V448H812' : 'M798 296H748') + '"/>'; }
    return h + '</svg>';
  }
  function desk(s, o) {
    if (o.desk === false) return '';
    var q = Sim.queryDesk(s), m;
    if (o.desk === 'idle' || !s.stack) m = '<div class="scr f12"><strong>T-1024</strong>조회 가능</div>';
    else m = q.ok ? '<div class="scr ok f12"><strong>T-1024 확인</strong>A구역 12번</div>' : '<div class="scr no f12"><strong>조회 실패</strong>' + (q.why === 'OLD_DB_GONE' ? '옛 DB가 삭제됨' : '연결할 DB 없음') + '</div>';
    return '<div class="n box desk" style="' + at(800, 212, 160, 156) + '"><b class="f13">환불 창구</b><small class="f12">스택과 별개인 앱</small>' + m + '</div>';
  }
  function goal(s, o) {
    if (!o.goal) return '';
    var g = Sim.goals(s), j = o.goal === 'judge';
    function r(v, t) { var c = !j ? 'na' : v ? 'ok' : 'no'; return '<div class="f12 ' + c + '">' + IC[c] + '<span>' + t + '</span></div>'; }
    var b = s.name === 'busan-live';
    return '<div class="n box goal" style="' + at(784, 0, 176, 112) + '"><b class="f13">' + (b ? '지금 조건' : '오늘 밤 조건') + '</b>' + (b ? r(g.dbStopped, 'DB 요금 멈춤') + r(g.restorable, '되살릴 수 있음') : r(g.serverStopped, '서버 요금 멈춤') + r(g.lookup, '환불 조회 유지')) + '</div>';
  }
  /** 테두리 밖 아래 칸(576,412). 스냅샷 · 옛 DB · 변경 세트 · "남은 것이 있을까요?" */
  function below(s, o) {
    var pos = at(576, 412, 232, 72);
    if (o.hide) return '<div class="n snap q12" style="' + pos + '"><div class="f12"><b>남은 것이 있을까요?</b><small>장면 3에서 직접 지워 보고 확인해요</small></div></div>';
    if (o.cs) return '<div class="n chg f12" style="' + pos + '"><b>Modify · TicketDB</b><span>Replacement: True</span><span>아직 바뀐 것 없음</span></div>';
    if (Sim.replaced(s) && Sim.queryDesk(s).ok) return '<div class="n box snap old" style="' + pos + '">' + IC.db.replace('class="ic" ', '') + '<div class="f12"><b>옛 DB ' + esc(Sim.TYPES.TicketDB.phys) + '</b><small>' + (s.old.length ? '스택 밖 · 요금 발생' : '교체 처리 중') + '</small></div></div>';
    if (Sim.replaced(s)) return '<div class="n snap q12" style="' + pos + '"><div class="f12"><b>옛 DB ' + esc(Sim.TYPES.TicketDB.phys) + '</b><small>삭제됨 · 남은 것 없음</small></div></div>';
    return s.snapshots.length ? '<div class="n box snap" style="' + pos + '">' + IC.snap + '<div class="f12"><b>DB 스냅샷 (사본)</b><small>복원해야 조회할 수 있어요</small></div></div>' : '';
  }
  var CALL = {
    tpl: { x: 0, w: 312, b: '템플릿', p: '만들 리소스를 적은 <b1>설계도 파일</b1>. 파일만으로는 아무것도 실행되지 않아요.', l: 'M36 384V404', c: '#6b46c1' },
    stk: { x: 336, w: 344, b: '스택', p: '템플릿으로 만든 리소스를 한 묶음으로 <b1>만들고 고치고 지우는 단위</b1>예요.', l: 'M372 385V404', c: '#0e7f96' },
    res: { x: 560, w: 372, b: '실제 리소스', p: '지금 돌아가며 데이터를 담고 <b1>요금이 나오는</b1> 서버와 DB예요.', l: 'M660 370V404', c: '#1f7a58' }
  };
  function call(f) {
    if (!f || !CALL[f]) return '';
    var c = CALL[f];
    return '<svg class="lay" viewBox="0 0 960 500" aria-hidden="true"><path class="lead" stroke="' + c.c + '" d="' + c.l + '"/><circle cx="' + c.l.match(/M(\d+)/)[1] + '" cy="' + c.l.match(/M\d+ (\d+)/)[1] + '" r="3.500" fill="' + c.c + '"/></svg><div class="n call ' + f + '" style="' + at(c.x, 404, c.w, null) + ';height:auto"><b>' + c.b + '</b><p>' + c.p.replace(/b1>/g, 'strong>') + '</p></div>';
  }
  /** 레이어 순서: 종이 → 테두리·목록 → 리소스 카드 → 선 → 환불 창구·조건·아래 칸 → 콜아웃 */
  function diagram(s, o) {
    o = o || {};
    return paper(s) + stack(s, o) + resource(s, 'WebServer', o) + resource(s, 'TicketDB', o) + wires(s, o) + desk(s, o) + goal(s, o) + below(s, o) + call(o.focus);
  }

  /** 이벤트 기록 행. from 번째부터 현재 줄로 강조한다. */
  function logRows(s, from) {
    return s.events.map(function (e, i) {
      var c = e.status === 'DELETE_SKIPPED' ? 'keep' : /DELETE_COMPLETE/.test(e.status) && e.id !== s.name ? 'del' : /_COMPLETE/.test(e.status) ? 'done' : '';
      var note = e.note || (e.id === 'TicketDB' && e.status === 'DELETE_COMPLETE' && s.snapshots.length ? '사본을 만든 뒤 삭제 완료' : MEAN[e.status]);
      return '<div class="row' + (i >= from ? ' now' : '') + '"><span>' + hm(e.at) + '</span><b>' + esc(e.id) + '</b><code class="st ' + c + '">' + e.status + '</code><span>' + esc(note) + '</span></div>';
    }).join('');
  }

  return { esc: esc, hm: hm, IC: IC, POL: POL, MEAN: MEAN, diagram: diagram, logRows: logRows };
});
