/* 계정을 나눈 다음 날: 권한 오류가 나면 요청하는 쪽과 리소스 쪽 가운데 어디를 고치나 */
const W = {
  acct: U.w('계정', 'AWS 계정은 서버와 파일, 권한, 요금을 따로 담는 그릇이에요. 한 회사가 여러 개를 쓸 수 있어요.'),
  bucket: U.w('버킷', 'S3 버킷. 파일을 담아 두는 저장소예요.'),
  role: U.w('역할', '역할(Role)은 사람이나 프로그램이 맡아서 쓰는 신분이에요. 무엇을 해도 되는지가 역할에 적혀 있어요.'),
  deny: U.w('명시적 거부', '정책에 “거부(Deny)”라고 직접 적은 것이에요. 같은 요청을 허용한 곳이 아무리 많아도 거부가 이겨요.'),
};
const LOG = {
  res: '<code>report-role</code> is not authorized to perform: s3:GetObject on resource: sales/… because <mark>no resource-based policy allows</mark> the s3:GetObject action',
  iden: '<code>report-role</code> is not authorized to perform: s3:GetObject on resource: sales/… because <mark>no identity-based policy allows</mark> the s3:GetObject action',
  deny: '<code>report-role</code> is not authorized to perform: s3:GetObject on resource: sales/refunds/… <mark>with an explicit deny in a resource-based policy</mark>',
};
/* 두 번째부터는 까닭이 적힌 뒷부분만 보여 준다 */
const tail = k => '… ' + LOG[k].slice(LOG[k].search(/because|<mark>with/));

/* 그림: 위(왼쪽)는 정산 계정, 아래(오른쪽)는 예매 계정 */
function picture(s, o = {}) {
  const dn = o.quiet ? '거부' : '<b class="nop">거부</b>';
  const r = s.r, hit = x => r && r.at === x ? (r.ok ? 'hit-ok' : 'hit-no') : '';
  const roleTxt = { read: '매출 읽기 <b class="yes">허용</b>', admin: '<b class="yes">관리자 권한</b>(무엇이든)', none: '<span class="nop">허용 없음</span>' }[s.role] + (s.more === 'on' ? '<br>환불 읽기 <b class="yes">허용</b>' : '');
  const bucketTxt = (s.bucket === 'on' ? '정산 계정의 보고서 역할에게 매출 읽기 <b class="yes">허용</b><br>' : '') + (s.more === 'on' ? '보고서 역할에게 환불 읽기 <b class="yes">허용</b><br>' : '')
    + ({ off: '<span class="nop">환불 폴더의 거부를 지움</span>', except: '환불 폴더: 고객지원 역할과 <b class="yes">보고서 역할</b> 말고는 모두 <b class="nop">거부</b>' }[s.deny] || '환불 폴더: 고객지원 역할 말고는 모두 ' + dn);
  const devs = s.deny === 'off' ? '<small class="nop">환불 폴더도 보임</small>' : '<small>S3 읽기 허용</small>';
  return `<div class="two">
    ${U.acct('b', '정산 계정', `<div class="row">${U.nd('prog', 'prog', '보고서 프로그램', '보고서 역할로 일해요', hit('prog'))}${U.pp('보고서 역할에 적힌 것' + U.mark(r && r.side ? r.side[0] : null), roleTxt, hit('role'))}</div>`, '월요일에 만듦')}
    ${U.acct('a', '예매 계정', `<div class="row">${U.nd('bucket', 'bucket', '매출 버킷', '매출 · 환불 폴더', hit('bucket'))}${U.pp('매출 버킷에 적힌 것' + U.mark(r && r.side ? r.side[1] : null, '', r && r.log === 'deny' ? '거부' : ''), bucketTxt, hit('bucketp'))}</div>
      <div class="row low">${o.old === false ? '' : U.nd('old', 'prog', '옛 보고서 프로그램', '금요일에 지워요', hit('old'))}${U.nd('devs', 'people', '개발자 20명', '').replace('</div>', devs + '</div>')}</div>`, '예매 서비스')}
  </div>`;
}
const run = (s, at, ok, log, tone) => { s.r = { at, ok, log, side: log === 'iden' && s.more === undefined ? [false, true] : [s.role !== 'none' && (s.more === undefined || s.more === 'on'), ok] }; return { play: [{ path: ok ? ['prog', 'bucket', 'prog'] : ['prog', 'bucket'], label: ok ? '매출 파일' : '읽게 해 주세요', tone: tone || (ok ? '' : 'no') }] }; };

const FIX = [['role', '역할 쪽에 허용을 적는다'], ['bucket', '버킷 쪽에 허용을 적는다'], ['deny', '적혀 있는 거부를 고친다']];
const plain = k => U.log(tail(k).replace(/<\/?mark>/g, '')); // 여기서는 까닭을 직접 찾는다
const Q = [
  { k: 'res', show: plain('res'), a: FIX, right: 'bucket', short: 'no resource-based policy allows', why: '버킷 같은 대상 쪽에 허용이 없다는 말이에요. 버킷 쪽에 허용을 적어요.', no: { role: 'identity가 아니라 resource라고 적혀 있어요. 요청한 역할이 아니라, 버킷 같은 대상 쪽을 말해요.', deny: '거부라는 말(deny)은 이 메시지에 없어요. 허용이 없다는 말이에요.' } },
  { k: 'deny', show: plain('deny'), a: FIX, right: 'deny', short: 'explicit deny', why: '거부라고 적혀 있다는 말이에요. 허용을 더해도 안 열리니 그 거부를 고쳐요.', no: { role: 'deny는 거부라고 적혀 있다는 말이에요. 역할에 허용을 더해도 거부가 이겨요.', bucket: 'deny는 거부라고 적혀 있다는 말이에요. 버킷에 허용을 더해도 거부가 이겨요.' } },
  { k: 'iden', show: plain('iden'), a: FIX, right: 'role', short: 'no identity-based policy allows', why: '요청하는 역할 쪽에 허용이 없다는 말이에요. 역할 쪽에 허용을 적어요.', no: { bucket: '이 오류는 버킷 쪽 이야기가 아니에요. identity는 요청하는 쪽, 여기서는 역할을 말해요.', deny: '거부라는 말(deny)은 이 메시지에 없어요. 허용이 없다는 말이에요.' } },
];

startLab({
  key: 'saa-02-split.v1', calm: ['same', 'other'],
  simple: '계정 이름과 사람, 파일은 모두 지어낸 것이에요. 오류 메시지는 실제 형식에서 맨 앞의 User와 계정 번호, 긴 주소를 줄였어요. 두 계정은 같은 AWS 조직(여러 계정을 묶는 기능)에 들어 있어서 오류에 까닭이 나와요. 조직에 없는 계정에서 온 요청이면 S3는 <code>Access Denied</code>만 보여 줘요. 파일은 S3의 기본 암호화를 쓴다고 봤어요. KMS(암호화 열쇠를 맡아 주는 서비스)의 열쇠로 잠근 파일이면 그 열쇠를 쓸 허용도 따로 있어야 해요. 보고서를 저장하는 허용은 그림에서 줄였어요. 버킷에 적는 정책의 문법은 S3 섹션에서 다뤄요.',
  notes: [
    { t: '역할 쪽 정책과 버킷 쪽 정책', on: 'fix', b: '역할이나 유저(사람마다 만들어 주는 로그인)에 적은 것이 identity-based policy(자격 증명 기반 정책)예요. “나는 무엇을 해도 된다.” 버킷 같은 대상에 적은 것이 resource-based policy(리소스 기반 정책)예요. “누가 나를 써도 된다.” 버킷에는 이렇게 적어요.<code class="src">"Effect": "Allow",\n"Principal": {"AWS":"…:role/report-role"},\n"Action": "s3:GetObject",\n"Resource": "…:sales/daily/*"</code>sales/daily는 매출 버킷의 매출 폴더예요. Principal은 누가, Action은 무엇을, Resource는 어디에 하는지를 적는 칸이에요. 역할 쪽에 적을 때는 붙은 역할이 곧 그 누구라서 Principal이 없어요.' },
    { t: '같은 계정과 다른 계정', on: 'rule', b: '같은 계정 안의 요청은 대개 둘 가운데 한쪽이 허용하면 돼요. 다른 계정으로 가는 요청은 양쪽이 모두 허용해야 해요.' },
    { t: '허용이 없음과 명시적 거부', on: 'deny', b: '허용한 곳이 없어서 막혔으면 허용을 더해서 열어요. 거부라고 적혀서 막혔으면 허용을 아무리 더해도 안 열려요. 그 거부를 고쳐야 해요. 오류 메시지는 까닭을 하나만 보여 줘요. 고친 뒤 다른 까닭이 나오면 그것도 마저 고쳐요.' },
  ],
  act: {
    again: s => { const p = run(s, 'bucket', false, 'res'); s.r.side = null; s.tried = 1; return p; },
    guess: (s, v) => { if (s.sent) return false; s.g = v; s.sent = 1; s.r = { at: 'old', ok: true }; return { play: [{ path: ['old', 'bucket', 'old'], label: '매출 파일' }] }; },
    run: s => {
      if (s.role === 'none') return run(s, 'role', false, 'iden');
      if (s.bucket !== 'on') return run(s, 'bucketp', false, 'res');
      s.won = 1; return run(s, 'prog', true);
    },
    cut: (s, v) => { s.g = v; },
    refund: s => {
      if (s.deny === 'on') { s.sawDeny = 1; return run(s, 'bucketp', false, 'deny'); }
      if (s.more !== 'on') return run(s, 'role', false, 'iden');
      return run(s, 'prog', true);
    },
  },
  scenes: [
    { id: 'miss', name: '보고서가 안 왔어요', init: { role: 'read', bucket: '', deny: 'on' }, ok: s => !!s.sent,
      map: s => picture(s, { quiet: true }),
      view: (s, ui, ok) => {
        const goals = [['왜 안 왔는지 오류 메시지를 본다', !!s.tried], ['유진에게 오늘 보고서를 보낸다', ok]];
        if (ok) return { ctx: '오전 8시 40분', title: '옛 프로그램은 됐어요. 보고서를 보냈어요', goals,
          text: `<p>${s.g === 'yes' ? '예상대로예요.' : '예상과 달랐어요. 괜찮아요!'} 유진은 보고서를 들고 회의에 갈 수 있어요.</p><p>그런데 이상해요. 코드도 같고 역할에 적힌 허용도 같은데, <b>예매 계정에서는 되고 정산 계정에서는 안 돼요.</b></p>`, next: '정산 계정에서도 되게 하기' };
        if (!s.tried) return { ctx: '화요일 오전 8시 20분', title: '매출 보고서가 안 왔어요', goals,
          text: `<p>나는 공연 예매 회사에서 AWS ${W.acct}을 모두 관리해요. 정산을 맡은 유진이 연락했어요.</p>${U.say('유진', '매출 보고서가 안 왔어요. 9시 회의에 들고 가야 해요.')}<p>요즘 팀마다 계정을 따로 나누고 있어요. 어제저녁에는 정산 계정을 새로 만들고, 예매 계정에서 매출 파일을 읽어 보고서를 만들던 프로그램을 거기에 똑같이 깔았어요. 코드도, 프로그램이 쓰는 ${W.role}도 그대로 복사했고요.</p>`,
          cta: ['직접 돌려서 오류 메시지 보기', 'again'] };
        return { ctx: '오전 8시 30분', title: '정산 계정에서 막혀요', goals,
          text: `<p>매출 ${W.bucket}에서 파일을 읽으려다 막혔어요.</p>`,
          body: U.log(LOG.res) + `<div class="txt"><p>보고서 역할(report-role)이 S3에서 파일을 읽는 일(s3:GetObject)을 못 한다는 말이에요. 노랗게 칠한 곳에 막힌 까닭이 적혀 있는데, 보고서부터 보내고 찬찬히 읽어요.</p><p>예매 계정에는 어제까지 쓰던 <b>옛 프로그램</b>이 아직 있어요. 역할에 적힌 허용은 똑같이 “매출 읽기”예요. 이걸 돌리면 어떻게 될까요?</p></div>` + U.opts([U.opt('guess', 'no', '옛 프로그램도 막혀요', '허용이 똑같으니까요'), U.opt('guess', 'yes', '보고서가 나와요', '어제까지 됐으니까요')]), wait: '하나를 고르면 옛 프로그램을 돌려요.' };
      } },

    { id: 'fix', name: '정산 계정에서도', init: { role: 'read', bucket: '', deny: 'on' }, ok: s => !!(s.r && s.r.ok && s.role === 'read'),
      map: s => picture(s, { quiet: true }),
      view: (s, ui, ok) => {
        const r = s.r, goals = [['정산 계정에서 보고서가 나온다', !!(r && r.ok)], ['보고서 역할에는 꼭 필요한 권한만 둔다', !!(r && r.ok && s.role === 'read')]];
        const ctl = U.seg('role', '보고서 역할에 적을 것 <small>(정산 계정)</small>', s.role, [['read', '매출 읽기 허용'], ['admin', '관리자 권한']]) + U.seg('bucket', '매출 버킷에 적을 것 <small>(예매 계정)</small>', s.bucket, [['', '더 적지 않음'], ['on', '정산 계정의 보고서 역할에게 매출 읽기 허용']]);
        if (ok) return { ctx: '회의가 끝난 뒤', title: '정산 계정에서도 보고서가 나왔어요', goals,
          text: '<p>오류 메시지가 말한 <b>resource-based policy</b>는 버킷처럼 누군가가 쓰는 <b>대상 쪽에 붙은 정책</b>이에요. 그래서 역할이 아니라 버킷에 적어야 했어요.</p>', body: ctl, next: '동료의 질문 보기' };
        let out = '';
        if (r && !r.ok) out = U.res('no', s.role === 'admin' ? '<b>관리자 권한을 줘도 같은 오류예요.</b> 정산 계정이 “무엇이든 해도 좋다”고 적어도, 버킷은 예매 계정의 것이에요. 버킷 쪽에는 아직 허용한다는 말이 없어요.' : '<b>아침과 똑같이 막혔어요.</b> resource-based policy는 버킷처럼 누군가가 쓰는 <b>대상 쪽에 붙은 정책</b>이에요.') + U.log(tail('res'));
        else if (r) out = U.res('warn', '<b>보고서가 나왔어요.</b> 그런데 이 프로그램이 예매 계정에서 쓸 것은 매출뿐이에요. 역할에 무엇이든 할 수 있는 권한이 남아 있어요.');
        return { ctx: '회의가 끝난 뒤', title: '금요일까지는 새 계정에서도 보고서가 나와야 해요', goals,
          text: r ? '' : '<p>다음 주 월요일부터 보고서에 출연료가 들어가요. 예매 계정은 개발자 스무 명이 함께 써요. 개발자가 보고서 폴더를 못 보게 막을 수는 있어요. 하지만 프로그램의 기록과 임시 파일에도 출연료가 남아요. 막을 곳을 하나만 빠뜨려도 <b>출연료가 보여요.</b> 다른 계정에 두면, 따로 열어 주지 않는 한 안 보여요. 그래서 금요일에 옛 프로그램을 지우고, 보고서는 정산 계정에서 만들기로 했어요. 매출 버킷은 예매 서비스가 계속 쓰니 옮기지 않아요.</p><p>허용은 역할에도, 버킷에도 적을 수 있어요. 이렇게 적어 둔 것을 <b>정책</b>이라고 해요. 고친 다음 돌려 보세요.</p>', body: out + ctl,
          cta: ['보고서 프로그램 돌리기', 'run'], tips: ['오류 메시지에서 노랗게 칠한 곳을 보세요. 어느 쪽에 허용이 없다고 하나요?', 'resource-based policy는 버킷 쪽에 붙은 정책이에요. 버킷 쪽에 보고서 역할을 적어 보세요.'] };
      } },

    { id: 'rule', name: '한쪽은 지워도 될까', init: { role: 'read', bucket: 'on', deny: 'on' }, ok: s => !!(s.cutSeen && s.r && s.r.ok && s.same === 'one' && s.other === 'both'),
      map: s => picture(s, { quiet: true }),
      view: (s, ui, ok) => {
        const r = s.r; if (r && !r.ok) s.cutSeen = 1;
        const back = !!(s.cutSeen && r && r.ok), goals = [['역할 쪽 허용을 빼고 돌려 본다', !!s.cutSeen], ['보고서가 나오는 상태로 되돌린다', back], ['알아낸 규칙을 채운다', ok]];
        const ctl = U.seg('role', '보고서 역할에 적힌 것 <small>(정산 계정)</small>', s.role, [['read', '매출 읽기 허용'], ['none', '허용 없음']]);
        const sofar = `<table class="tb"><thead><tr><th>프로그램이 있는 곳</th><th>역할 쪽</th><th>버킷 쪽</th><th>결과</th></tr></thead><tbody><tr><td>예매 계정(옛 프로그램)</td><td>허용</td><td>없음</td><td class="yes">나옴</td></tr><tr><td>정산 계정</td><td>허용</td><td>없음</td><td class="nop">막힘</td></tr><tr><td>정산 계정</td><td>허용</td><td>허용</td><td class="yes">나옴</td></tr>${s.cutSeen ? '<tr><td>정산 계정</td><td>없음</td><td>허용</td><td class="nop">막힘</td></tr>' : ''}</tbody></table>`;
        if (back) {
          const A = [['one', '한쪽만 허용해도 돼요'], ['both', '양쪽이 다 허용해야 해요']];
          const no1 = s.same === 'both' ? U.res('warn', '표의 첫 줄을 다시 보세요. 옛 프로그램은 버킷 쪽에 아무 허용이 없어도 됐어요.') : '', no2 = s.other === 'one' ? U.res('warn', '표에서 “막힘” 두 줄을 다시 보세요. 정산 계정에서는 한쪽이 비면 막혔어요.') : '';
          return { ctx: '지금까지 돌려 본 것', title: ok ? '계정을 넘어가면 양쪽 허용이 필요해요' : '버킷과 같은 계정이냐, 다른 계정이냐', goals,
            text: ok ? '<p>그래서 옛 프로그램은 역할 쪽 허용 하나로 됐고, 옮긴 날부터 막힌 거예요. 같은 계정이라면 반대로 <b>버킷 쪽에만</b> “옛 프로그램의 역할에게 허용”이라고 적어도 돼요.</p>' : '', body: sofar + U.seg('same', '프로그램과 버킷이 <b>같은 계정</b>에 있으면', s.same, A) + no1 + (s.same === 'one' ? U.seg('other', '프로그램과 버킷이 <b>다른 계정</b>에 있으면', s.other, A) + no2 : ''), next: '유진의 다음 부탁 보기', wait: '표를 보고 골라 보세요.' };
        }
        if (s.cutSeen) return { ctx: '지우고 돌려 본 결과', title: '이번에는 다른 쪽이 비었다고 해요', goals,
          text: `<p>${s.g === 'no' ? '예상대로예요.' : '예상과 달랐어요. 괜찮아요!'} 오류 메시지가 <b>identity-based</b>로 바뀌었어요. 요청하는 <b>역할 쪽에</b> 허용이 없다는 말이에요.</p>`, body: U.log(tail('iden')) + ctl, cta: ['보고서 프로그램 돌리기', 'run'], tips: ['역할 쪽 허용을 다시 켜고 돌려 보세요.'] };
        return { ctx: '고친 내용을 본 동료가', title: '역할 쪽 허용은 지워도 되죠?', goals,
          text: U.say('동료', '버킷에 매출 읽기 허용을 적었으니, 보고서 ' + W.role + '에 있는 매출 읽기는 똑같은 말이 두 번이네요. 옛 프로그램도 허용이 한 곳뿐이었잖아요.') + '<p>정말 지워도 되는지 돌려 보고 답하기로 했어요. 지우면 어떻게 될까요?</p>',
          body: U.opts([U.opt('cut', 'yes', '그래도 보고서가 나와요', '', '', s.g === 'yes'), U.opt('cut', 'no', '다시 막혀요', '', '', s.g === 'no')]) + (s.g ? ctl : ''), cta: s.g ? [s.role === 'none' ? '보고서 프로그램 돌리기' : '먼저 ‘허용 없음’으로 바꿔 보세요', s.role === 'none' ? 'run' : null] : null, wait: '예상을 먼저 골라 보세요.' };
      } },

    { id: 'deny', name: '환불도 넣어 주세요', init: { role: 'read', bucket: 'on', deny: 'on', more: '' }, ok: s => !!(s.r && s.r.ok && s.deny === 'except'),
      map: s => picture(s),
      view: (s, ui, ok) => {
        const r = s.r, goals = [['보고서에 환불 내역이 들어간다', !!(r && r.ok)], ['개발자 스무 명에게는 환불 폴더가 계속 막혀 있다', ok]];
        const ctl = U.seg('more', '보고서 역할의 환불 읽기', s.more, [['', '적지 않음'], ['on', '역할과 버킷 양쪽에 허용']]) + (s.sawDeny ? U.seg('deny', '매출 버킷에 있던 거부', s.deny, [['on', '그대로 둔다'], ['except', '보고서 역할도 거부에서 뺀다'], ['off', '거부를 지운다']]) : '');
        if (ok) return { ctx: '목요일 오후', title: '환불 내역까지 들어간 보고서가 왔어요', goals,
          text: `<p>거부가 적혀 있으면 <b>허용을 아무리 더해도</b> 안 열려요. 이것을 ${W.deny}라고 해요. 거부를 통째로 지우지 않고, 꼭 필요한 역할만 그 거부에서 뺐어요.</p>`, body: ctl, next: '다른 팀의 오류 봐 주기' };
        let out = '';
        if (r && r.log === 'deny') out = U.res('no', s.more === 'on' ? '<b>양쪽에 허용을 적었는데도 막혔어요.</b> 이번 오류 메시지는 “허용이 없다”가 아니에요. 버킷에 <b>거부라고 적혀 있다</b>고 해요.' : '<b>막혔어요.</b> 버킷에 거부라고 적혀 있다고 해요.') + U.log(tail('deny'));
        else if (r && !r.ok) out = U.res('no', '<b>거부는 풀렸지만 허용이 없어요.</b> 다른 계정에서 온 요청이라 양쪽에 허용이 있어야 해요.') + U.log(tail('iden'));
        else if (r) out = U.res('warn', '<b>환불 내역은 보고서에 들어갔어요. 그런데 환불 폴더가 개발자 스무 명에게도 열렸어요.</b> 개발자들은 버킷과 같은 계정에 있고 S3 읽기 허용을 갖고 있어요. 막아 주던 거부가 없어지자 손님들의 계좌번호가 보여요.');
        return { ctx: '목요일', title: '환불도 보고서에서 맞춰 보고 싶어요', goals,
          text: r || s.sawDeny ? '' : U.say('유진', '환불한 돈이 손님 계좌로 제대로 들어갔는지, 정산팀만 보는 은행 기록과 맞춰 봐야 해요. 환불 폴더를 관리하는 고객지원팀도 읽어도 좋다고 했어요.') + '<p>프로그램에는 환불 파일을 읽는 코드를 넣어 뒀어요. 환불 폴더에는 손님의 계좌번호가 있어서, 매출 ' + W.bucket + '에 “고객지원 역할 말고는 모두 거부”라고 적혀 있어요.</p><p>보고서 ' + W.role + '로 환불 파일까지 읽게 해 보세요.</p>', body: out + ctl,
          cta: ['환불까지 넣어 돌리기', 'refund'], tips: s.sawDeny ? ['허용을 더하는 것으로는 안 풀려요. 버킷에 있던 거부를 어떻게 할지 정해 보세요.', '개발자 스무 명은 계속 막아야 해요. 거부는 남기고 보고서 역할만 빼 보세요.'] : ['양쪽에 허용을 적고 돌려 보세요.'] };
      } },

    { id: 'read', name: '오류 메시지만 보고', init: { role: 'read', bucket: 'on', deny: 'except', more: 'on' }, mini: true, ok: s => !!s.open,
      map: s => picture(s, { old: false }),
      view: (s, ui, ok) => {
        const all = U.asked(s, Q);
        if (all) return { ctx: '세 팀에 답하고 나서', title: ok ? '다음에는 오류 메시지부터 읽어요' : '동료가 물었어요',
          text: ok ? '' : U.say('동료', '다른 계정 버킷을 읽는 역할에 관리자 권한까지 줬는데 왜 막혀요?'),
          body: U.tell(s, '', ['버킷이 <b>다른 계정</b>에 있으면 역할 쪽 허용만으로는 안 돼요.', '버킷 쪽에도 그 역할을 <b>허용한다고 적어야</b> 해요.', '그래도 막히면 오류 메시지에서 <b>거부(explicit deny)</b>가 있는지 봐요.'], '시험에서는 “다른 계정의 버킷에 접근하지 못한다”는 상황으로 나와요. 지금 역할을 그대로 쓴다면 <b>양쪽 허용</b>이 답이에요. 버킷이 있는 계정의 역할을 맡는 답도 있어요. 역할을 맡는 일은 다음 실습에서 해 봐요.'),
          cta: ok ? ['다음 실습: 꺼진 서버를 켜 주세요', { lab: 'saa-02-borrow' }] : ['요점과 비교해 보기', 'open'] };
        return { ctx: '옛 프로그램을 지운 금요일', title: '다른 팀도 계정을 옮기다 막혔어요', text: '<p>세 팀 모두 프로그램만 새 계정으로 옮겼고, 버킷은 원래 계정에 있어요. 오류 메시지에서 막힌 까닭을 찾아보세요. 어디를 고치라고 답할까요?</p>', goals: [['세 팀에 고칠 곳을 알려 준다', U.right(s, Q)]],
          body: U.ask1(s, Q), cta: U.done(s, Q), wait: '고칠 곳을 골라 보세요.' };
      } },
  ],
});
