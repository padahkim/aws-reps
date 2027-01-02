/* 꺼진 서버를 켜 주세요: 다른 계정의 일을 할 때 역할을 맡을까, 리소스 쪽에 나를 적을까 */
const W = {
  role: U.w('역할', '역할(Role)은 사람이나 프로그램이 맡아서 쓰는 신분이에요. 무엇을 해도 되는지가 역할에 적혀 있어요.'),
  ec2: U.w('서버', 'AWS에서 빌려 쓰는 서버예요. 서비스 이름은 EC2예요.'),
  trust: U.w('신뢰 정책', '역할마다 하나씩 붙는 정책이에요. 이 역할을 누가 맡을 수 있는지 적어요.'),
  perm: U.w('권한 정책', '역할을 맡으면 무엇을 할 수 있는지 적은 정책이에요.'),
  assume: U.w('맡기', '잠깐 그 역할이 되는 일이에요. 명령 이름은 AssumeRole이에요. 그 역할로 요청할 때 쓰는 임시 열쇠(임시 자격 증명)를 받아요. 열쇠를 내주는 서비스가 STS라서, 오류 메시지에는 sts:AssumeRole로 나와요.'),
  bucket: U.w('버킷', 'S3 버킷. 파일을 담아 두는 저장소예요.'),
};
const LOG = {
  mine: '<code>report-role</code> is not authorized to perform: sts:AssumeRole on resource: stats-role because <mark>no identity-based policy allows</mark> the sts:AssumeRole action',
  trust: '<code>report-role</code> is not authorized to perform: sts:AssumeRole on resource: stats-role because <mark>no role trust policy allows</mark> the sts:AssumeRole action',
  read: '<code><mark>stats-role</mark></code> is not authorized to perform: s3:GetObject …',
  write0: '<code><mark>stats-role</mark></code> is not authorized to perform: s3:PutObject …',
  write: '<code><mark>stats-role</mark></code> is not authorized to perform: s3:PutObject … because <mark>no resource-based policy allows</mark> the s3:PutObject action',
  cread: '<code>finance-admin</code> is not authorized to perform: <mark>s3:GetObject</mark> … because no resource-based policy allows the s3:GetObject action',
  cwrite: '<code>ticket-admin</code> is not authorized to perform: <mark>s3:PutObject</mark> … because no resource-based policy allows the s3:PutObject action',
};
const yes = t => `${t} <b class="yes">허용</b>`;

/* 1번 장면: 서버 하나를 켜는 길 */
function wakeMap(s) {
  const at = s.r && s.r.at, hit = x => at === x ? (s.r.ok ? 'hit-ok' : 'hit-no') : '';
  const mine = yes('매출과 환불 읽기, 보고서 저장') + ({ ec2: '<br>' + yes('통계 서버 켜기'), admin: '<br>' + yes('예매 계정 관리자 역할 맡기'), assume: '<br>' + yes('통계 켜기 역할 맡기') }[s.mine] || '');
  const roleBox = s.made ? `<div class="row">${U.nd('role', 'role', '통계 켜기 역할', '새로 만듦', hit('role'))}<div class="stack">
      ${U.pp('누가 맡을 수 있나' + U.mark(s.r && s.r.m ? s.r.m[1] : null), { '': '아직 적지 않음', dev: '예매 계정의 개발자', me: '정산 계정의 <b class="yes">보고서 역할</b>' }[s.trust], hit('trust'))}
      ${U.pp('맡으면 무엇을 하나' + U.mark(s.r && s.r.m ? s.r.m[2] : null), { '': '아직 적지 않음', look: yes('통계 서버 상태 보기'), ec2: yes('통계 서버 켜기') }[s.perm], hit('perm'))}</div></div>` : '';
  return `<div class="two">${U.acct('b', '정산 계정', `<div class="row">${U.nd('prog', 'prog', '보고서 프로그램', '보고서 역할로 일해요')}${U.pp('보고서 역할에 적힌 것' + U.mark(s.r && s.r.m ? s.r.m[0] : null), mine, hit('mine'))}</div>`)}
    ${U.acct('a', '예매 계정', `<div class="row">${U.nd('srv', 'server', '통계 서버', s.r && s.r.ok ? '켜졌어요' : '평소에는 꺼 둬요', hit('srv'))}${s.made ? '<div class="pp"><b>통계 서버에 적힌 것</b>누가 써도 되는지 적는 칸이 없어요</div>' : '<div class="pp"><b>통계 서버가 하는 일</b>좌석표와 그날 매출을 읽어 통계를 만들고, 매출 폴더에 넣어요</div>'}</div>${roleBox}`)}</div>`;
}
/* 2번 장면: 프로그램의 세 단계와 그때의 신분 */
const STEP = ['통계 서버 켜기', '매출 버킷에서 읽기', '보고서 버킷에 저장'];
function swapMap(s) {
  const who = ['', s.two, s.three || s.two], r = s.r, can = ['서버 켜기', s.two === 'add' && '매출 읽기', s.three === 'add' && '보고서 저장'].filter(Boolean).join(', ');
  return `<div class="two">${U.acct('b', '정산 계정', `${U.pp('보고서 역할에 적힌 것', yes('매출과 환불 읽기, 보고서 저장, 통계 켜기 역할 맡기'))}
    <ol class="steps">${STEP.map((x, i) => `<li class="${r && r.st[i] != null ? (r.st[i] ? 'y' : 'n') : ''}"><b>${x}</b><small>${who[i] === 'o' ? '보고서 역할' : '통계 켜기 역할'}로${r && r.st[i] != null ? (r.st[i] ? ' · <b class="yes">됨</b>' : ' · <b class="nop">막힘</b>') : ''}</small></li>`).join('')}</ol>`)}
    ${U.acct('a', '예매 계정', `<div class="row">${U.nd('role', 'role', '통계 켜기 역할', '')}${U.pp('맡으면 무엇을 하나', yes(can))}</div><div class="row low">${U.nd('sales', 'bucket', '매출 버킷', '보고서 역할에게 읽기 허용')}</div>`)}</div>`;
}
/* 3번 장면: 두 버킷을 한 번에 */
function copyMap(s) {
  const r = s.r, hit = x => r && r.at === x ? (r.ok ? 'hit-ok' : 'hit-no') : '';
  return `<div class="two">${U.acct('a', '예매 계정', `<div class="row">${U.nd('src', 'bucket', '보관 버킷', '5년 치 300GB', hit('src'))}${U.pp('보관 버킷에 적힌 것' + U.mark(r ? r.rd : null, '읽기 됨', '읽기 막힘'), s.src === 'fin' ? '정산 계정 관리자 역할에게 ' + yes('읽기') : '더 적힌 것이 없음')}</div>`)}
    ${U.acct('b', '정산 계정', `<div class="row">${U.nd('dst', 'bucket', '보고서 버킷', r && r.ok ? '300GB 들어옴' : '여기로 옮겨요', hit('dst'))}${U.pp('보고서 버킷에 적힌 것' + U.mark(r ? r.wr : null, '쓰기 됨', '쓰기 막힘'), s.dst === 'tix' ? '예매 계정 관리자 역할에게 ' + yes('쓰기') : '더 적힌 것이 없음')}</div>`)}</div>`;
}

const Q = [
  { k: 'off', show: U.say('내 할 일', '통계에 공연이 빠지는 날이 있어요. 빠졌는지는 보고서 프로그램이 매출과 맞춰 볼 때 알아요. 그런 날에는 프로그램이 <b>통계 서버를 껐다가 다시 켜게</b> 해요.'), a: [['role', '예매 계정의 역할을 맡는다'], ['res', '통계 서버 쪽에 보고서 역할을 적는다']], right: 'role', short: '통계 서버 껐다 켜기 → 역할', why: '서버에는 누가 써도 되는지 적는 칸이 없어요. 통계 켜기 역할은 서버를 다루려고 만든 것이니 끄기 허용을 더해도 돼요. 켤 때처럼 맡아요.', no: { res: '적어 보려고 했지만 서버에는 그런 칸이 없었어요.' } },
  { k: 'copy', show: U.say('유진 · 정산 담당', '환불 다툼을 살펴보게, 고객지원 계정의 상담 기록을 달마다 우리 보고서 버킷으로 복사해 주세요.') + '<div class="txt"><p>보고서 프로그램이 <b>복사 명령 하나로</b> 옮길 거예요. 보고서 역할에는 상담 기록을 읽어도 된다고 적었어요. 고객지원 계정에는 상담 기록을 읽는 역할이 하나 있어요. 상담 버킷에는 아직 아무것도 안 적었어요.</p></div>', a: [['role', '고객지원 계정의 읽기 역할을 맡고 복사한다'], ['res', '고객지원 계정의 상담 버킷에 보고서 역할을 적는다']], right: 'res', short: '두 계정의 버킷을 한 번에 → 버킷 쪽에 적기', why: '보고서 역할과 상담 버킷, 양쪽이 모두 허용하게 됐어요. 보고서 역할을 그대로 쓰니 읽기와 쓰기를 한 역할로 해요.', no: { role: '읽기는 됐는데 쓰기에서 막혔어요. 맡은 역할에는 읽기만 적혀 있어요. 맡은 동안에는 보고서 역할의 저장 권한을 못 써요.' } },
  { k: 'look', show: U.say('민호 · 예매 계정 개발자', '보고서 프로그램이 가끔 통계 서버를 못 켜요. 서버는 제가 맡고 있으니, 그런 날에는 바로 <b>정산 계정에 들어가서</b> 기록과 설정을 보고 까닭을 찾고 싶어요.'), a: [['role', '정산 계정에 기록 보기 역할을 만들어 맡게 한다'], ['res', '기록과 설정마다 민호를 적는다']], right: 'role', short: '가끔 들어가 여러 곳 보기 → 역할', why: '역할 하나에 볼 것을 모아 적어요. 출연료가 든 보고서 버킷은 빼면 돼요. 보는 동안 민호의 원래 권한은 없어도 돼요.', no: { res: '볼 것마다 하나씩 적어야 하고, 적는 칸이 없는 것도 있어서 다 못 봤어요.' } },
];

startLab({
  key: 'saa-02-borrow.v1',
  simple: '계정, 역할, 파일 이름은 모두 지어낸 것이에요. 오류 메시지는 실제 형식에서 맨 앞의 User와 계정 번호, 긴 주소를 줄였어요. 300GB도 지어낸 숫자예요. 실제로 파일을 복사하려면 읽기와 쓰기 말고 목록 보기 허용도 필요해요. 태그를 붙였거나 KMS 열쇠로 잠근 파일이면 그 허용도 있어야 해요. 두 계정은 같은 회사의 조직(AWS Organizations)에 묶여 있다고 봤어요. 아니면 S3는 까닭 없이 Access Denied라고만 알려 줘요. 두 역할을 번갈아 쓰려면 코드에서 역할마다 클라이언트(AWS에 요청을 보내는 객체)를 따로 만들어요.',
  notes: [
    { t: '역할의 정책 두 장', on: 'wake', b: '신뢰 정책은 누가 이 역할을 맡을 수 있는지, 권한 정책은 맡으면 무엇을 할 수 있는지 적어요. 다른 계정에서 맡으러 오면, 맡는 쪽에도 “그 역할을 맡아도 된다”는 허용이 있어야 해요. 신뢰 정책은 이렇게 적어요.<code class="src">"Effect": "Allow",\n"Principal": {"AWS":"…:role/report-role"},\n"Action": "sts:AssumeRole"</code>같은 계정 안에서 맡을 때도 신뢰 정책에는 꼭 허용이 있어야 해요. 한쪽 허용이면 되는 버킷과 달라요.' },
    { t: '맡은 동안의 권한', on: 'swap', b: '역할을 맡으면 원래 권한을 내려놓고 그 역할의 권한만 써요. 더해지는 것이 아니에요. 맡을 때 받은 임시 자격 증명은 시간이 지나면 못 써요. 따로 정하지 않으면 1시간이에요. 이 프로그램처럼 역할로 일하다가 다른 역할을 맡으면 1시간보다 늘릴 수 없어요. 다시 맡으면 새로 받아요.' },
    { t: '리소스 쪽에 적기', on: 'copy', b: '버킷처럼 정책을 붙일 수 있는 대상에는 상대를 직접 적을 수 있어요. 상대는 원래 권한을 그대로 가진 채로 그 대상을 써요. 다른 계정의 상대라면 상대 쪽 역할에도 허용이 있어야 해요. 그래서 두 계정의 것을 한 번에 다룰 때 맞아요. 버킷 말고도 메시지 대기열(SQS), 암호화 열쇠(KMS), 함수(Lambda)에 적을 수 있어요. 서버(EC2)에는 못 적어요.' },
  ], calm: [],
  act: {
    guess: (s, v) => { s.g = v; s.mine = 'ec2'; s.r = { at: 'srv', ok: false }; s.tried = 1; return { play: [{ path: ['prog', 'srv'], label: '켜 주세요', tone: 'no' }] }; },
    make: s => { s.made = 1; s.r = null; s.mine = ''; },
    wake: s => {
      const go = (at, m, path, log) => { s.ran = 1; s.r = { at, ok: at === 'srv', m, log }; if (at === 'trust') s.see2 = 1; if (at === 'perm') s.see2 = s.see3 = 1; return { play: path }; };
      const ask = (ok) => ({ path: ['prog', 'role'], label: '역할 맡기', tone: ok ? '' : 'no' });
      if (s.mine !== 'assume') return go('mine', [false, null, null], [{ path: ['prog', 'prog'], label: '역할 맡기', tone: 'no' }], 'mine');
      if (s.trust !== 'me') return go('trust', [true, false, null], [ask(false)], 'trust');
      if (s.perm !== 'ec2') return go('perm', [true, true, false], [ask(true), { path: ['role', 'srv'], label: '켜 주세요', tone: 'no' }]);
      return go('srv', [true, true, true], [ask(true), { path: ['role', 'srv'], label: '켜 주세요' }]);
    },
    steps: s => {
      const can = [true, !!s.two, s.three === 'o' || (!s.three && s.two === 'o')], st = []; for (const c of can) { st.push(c); if (!c) break; }
      s.tried = 1; s.r = { st, ok: st.length === 3 && st[2], log: st[st.length - 1] ? '' : st.length === 2 ? 'read' : 'write' }; if (s.r.log === 'write') s.see3 = 1; if (s.r.ok && s.two === 'add') s.over = 1;
    },
    copy: s => {
      const rd = s.who === 'tix' || s.src === 'fin', wr = s.who === 'fin' || s.dst === 'tix';
      s.tried = 1; if (!rd) s.seeR = 1; else if (!wr) s.seeW = 1; s.r = { rd, wr: rd ? wr : null, ok: rd && wr, at: rd ? 'dst' : 'src', log: rd ? (wr ? '' : 'cwrite') : 'cread' };
      return { play: [{ path: ['src', rd ? 'dst' : 'src'], label: '300GB', tone: rd && wr ? '' : 'no' }] };
    },
    guess3: (s, v) => { s.g = v; },
  },
  scenes: [
    { id: 'wake', name: '서버가 꺼져 있어요', init: { mine: '', trust: '', perm: '' }, ok: s => !!(s.r && s.r.ok), map: wakeMap,
      view: (s, ui, ok) => {
        const goals = [['보고서가 돌 때 통계 서버가 켜진다', ok]], r = s.r;
        if (ok) return { ctx: '다시 시험해 보니', title: '통계 서버가 켜졌어요', goals, text: '<p>세 곳이 모두 맞아야 했어요.</p><p><b>보고서 역할</b>: 그 역할을 맡아도 된다.<br><b>통계 켜기 역할의 ' + W.trust + '</b>: 보고서 역할이라면 맡게 한다.<br><b>통계 켜기 역할의 ' + W.perm + '</b>: 맡으면 서버를 켤 수 있다.</p><p>다른 계정의 역할을 맡을 때는 첫 줄과 둘째 줄이 모두 있어야 해요. 맡으러 가는 쪽과 맡기는 쪽이 모두 허용하는 거예요.</p>', next: '보고서까지 만들어 보기' };
        if (!s.tried) return { ctx: '보고서를 정산 계정으로 옮긴 다음 주', title: '보고서에 좌석 통계도 넣어 주세요', goals,
          text: '<p>우리는 공연 예매 회사예요. 예매 서비스와 정산 일을 서로 다른 AWS 계정에서 해요.</p>' + U.say('유진 · 정산 담당', '공연마다 좌석이 얼마나 찼는지도 보고서에 있으면 좋겠어요.') + `<p>좌석 통계는 계산이 커서 예매 계정의 <b>통계 ${W.ec2}</b>가 따로 만들어요. 좌석표와 그날 매출을 함께 읽어요. 요금을 아끼려고 평소에는 꺼 둬요.</p><p>매출 파일이 다 모이는 시각은 밤마다 달라요. 시각을 정해 켜면, 늦게 모인 날에는 통계에서 공연이 빠져요. 다 모였는지는 정산팀의 공연 목록과 맞춰 봐야 알아요. 그 일을 하는 것이 보고서 프로그램이라, 서버도 이 프로그램이 켜게 할 거예요.</p><p>프로그램이 쓰는 <b>보고서 ${W.role}</b>에 “통계 서버 켜기 허용”을 적으면 켜질까요?</p>`,
          body: U.opts([U.opt('guess', 'yes', '켜져요', '역할에 허용을 적었으니까요'), U.opt('guess', 'no', '안 켜져요', '다른 계정의 서버니까요')]), wait: '하나를 고르면 적고 돌려 봐요.' };
        if (!s.made) return { ctx: '낮에 시험으로 돌려 보니', title: '안 켜졌어요. 이번에는 적을 곳이 없어요', goals,
          text: `<p>${s.g === 'no' ? '예상대로예요.' : '예상과 달랐어요. 괜찮아요!'} 다른 계정의 것을 쓰려면 그쪽도 허용해야 해요. 그런데 서버에는 파일 저장소인 ${W.bucket}과 달리 <b>“누가 써도 된다”고 적는 칸이 없어요.</b></p><p>그래서 두 계정을 모두 관리하는 내가 예매 계정 안에 <b>역할</b>을 하나 만들어요. 서버와 같은 계정의 역할이면 역할 쪽 허용 하나로 켤 수 있어요. 보고서 프로그램은 그 역할을 잠깐 맡아요(${W.assume}). 보고서 역할에 적은 “통계 서버 켜기”는 소용이 없으니 지워요.</p>`, cta: ['예매 계정에 통계 켜기 역할 만들기', 'make'] };
        const c1 = U.seg('mine', '<b>보고서 역할</b>에 적을 것 <small>(정산 계정)</small>', s.mine, [['assume', '통계 켜기 역할 맡기 허용'], ['admin', '예매 계정 관리자 역할(내가 쓰는 것) 맡기 허용']]);
        const c2 = s.see2 ? U.seg('trust', `통계 켜기 역할을 <b>누가 맡을 수 있나</b>`, s.trust, [['dev', '예매 계정의 개발자'], ['me', '정산 계정의 보고서 역할']]) : '';
        const c3 = s.see3 ? U.seg('perm', `통계 켜기 역할을 <b>맡으면 무엇을 하나</b>`, s.perm, [['ec2', '통계 서버 켜기 허용'], ['look', '통계 서버 상태 보기 허용']]) : '';
        const out = !r ? '' : r.at === 'mine' ? U.res('no', s.mine === 'admin' ? '<b>통계 켜기 역할을 맡지 못했어요.</b> 보고서 역할에는 관리자 역할을 맡아도 된다고만 적혀 있어요. 관리자 역할로 켜게 하면 되기는 하지만, 서버 하나 때문에 예매 계정 전체를 여는 셈이에요.' : '<b>역할을 맡으러 가지도 못했어요.</b> 요청하는 보고서 역할 쪽(identity-based)에 “그 역할을 맡아도 된다”는 허용이 없어요.') + U.log(LOG.mine.slice(LOG.mine.indexOf('because')).replace('because', '… because'))
          : r.at === 'trust' ? U.res('no', '<b>통계 켜기 역할이 거절했어요.</b> 이 역할을 누가 맡을 수 있는지 적은 목록에, 맡으러 온 쪽이 없어요. 그 목록을 신뢰 정책(trust policy)이라고 해요.') + U.log(LOG.trust.slice(LOG.trust.indexOf('because')).replace('because', '… because'))
            : U.res('no', s.perm === 'look' ? '<b>역할은 맡았는데 서버를 못 켰어요.</b> 이 역할로는 서버가 꺼져 있는 것을 볼 수만 있어요.' : '<b>역할은 맡았는데 서버를 못 켰어요.</b> 이 역할을 맡으면 무엇을 할 수 있는지가 비어 있어요.');
        return { ctx: '역할을 만든 뒤', title: s.ran ? '막힌 곳을 하나씩 고쳐요' : '빈 역할이 생겼어요', goals, text: s.ran ? '' : '<p>통계 켜기 역할에는 아직 아무것도 안 적혀 있어요. 돌려 보면서 막히는 곳을 하나씩 채워요.</p>', body: out + c1 + c2 + c3, cta: ['보고서 프로그램 돌리기', 'wake'],
          tips: [r && r.at === 'trust' ? '맡으러 온 것은 정산 계정의 보고서 역할이에요.' : r && r.at === 'perm' ? '이 역할을 만든 까닭은 서버를 켜기 위해서예요.' : '보고서 프로그램은 먼저 통계 켜기 역할을 맡아야 해요. 그 허용이 보고서 역할에 있나요?'] };
      } },

    { id: 'swap', name: '이번에는 매출을 못 읽어요', init: { two: '', three: '' }, ok: s => !!(s.r && s.r.ok && s.two === 'o'), map: swapMap,
      view: (s, ui, ok) => {
        const r = s.r, goals = [['세 단계가 모두 된다', !!(r && r.ok)], ['통계 켜기 역할의 권한은 늘리지 않는다', ok]].slice(0, s.over || ok ? 2 : 1);
        const seg = (k, t, add) => U.seg(k, t, s[k], [['o', '보고서 역할로 돌아와서 한다'], ['add', add]]);
        const c2 = seg('two', '② 매출 버킷에서 <b>읽기</b>', '통계 켜기 역할에 매출 읽기 허용을 더한다'), c3 = s.see3 ? seg('three', '③ 보고서 버킷에 <b>저장</b>', '통계 켜기 역할에 보고서 저장 허용을 더한다') : '';
        if (ok) return { ctx: '다음 날 아침 7시', title: '좌석 통계까지 들어간 보고서가 왔어요', goals, text: '<p>역할을 맡으면 권한이 <b>더해지는 것이 아니라 바뀌어요.</b> 맡은 동안에는 원래 권한을 내려놓아요. 그래서 서버를 켤 때만 맡고, 나머지는 원래 역할로 했어요. 코드에서는 단계마다 어느 역할로 요청을 보낼지 골라요.</p>', next: '보관 파일 옮기기' };
        if (!s.tried) return { ctx: '이어서 끝까지 시험해요', title: '서버는 켜졌어요. 이제 보고서를 만들 차례예요', goals, text: '<p>프로그램은 세 단계로 일해요. ① 통계 서버를 켜요. ② 통계가 올라오면 매출 폴더에서 매출과 통계를 읽어요. ③ 정산 계정의 보고서 버킷에 저장해요.</p><p>새로 고친 코드는 ①에서 통계 켜기 ' + W.role + '을 맡은 뒤, <b>그대로</b> ②와 ③까지 해요. 매출 읽기와 저장은 어제까지 잘 되던 일이에요.</p>', cta: ['보고서 프로그램 끝까지 돌리기', 'steps'] };
        let out = '';
        if (r && r.log === 'read') out = U.res('no', '<b>어제까지 되던 매출 읽기가 막혔어요.</b> 오류 메시지의 맨 앞을 보세요. 보고서 역할이 아니라 <b>통계 켜기 역할(stats-role)</b>이 요청했다고 해요. 이 역할은 앞으로 서버를 켜야 하는 다른 프로그램도 맡을 거예요.') + U.log(LOG.read);
        else if (r && r.log === 'write') out = U.res('no', s.three === 'add' ? '<b>역할에 허용을 더했는데도 저장이 막혔어요.</b> 통계 켜기 역할은 예매 계정의 것이고 보고서 버킷은 정산 계정의 것이에요. 계정이 다르니 버킷 쪽도 허용해야 하는데, 버킷은 이 역할을 몰라요.' : '<b>매출은 읽었는데 저장이 막혔어요.</b> 저장은 아직 통계 켜기 역할로 요청하고 있어요. 이 역할에는 보고서 저장 허용이 없어요.') + U.log(s.three === 'add' ? LOG.write : LOG.write0);
        else if (r) out = U.res('warn', '<b>보고서는 나왔어요.</b> 통계 켜기 역할과 매출 버킷은 같은 계정이라 역할 쪽 허용 하나로 읽혔어요. 그런데 이제 서버만 켜려고 이 역할을 맡는 다른 프로그램도 매출을 읽게 돼요.');
        return { ctx: '돌려 본 결과', title: r && r.ok ? '나오기는 했는데' : '어제까지 되던 일이 막혔어요', goals, text: r ? '' : '<p>고친 대로 다시 돌려 보세요.</p>', body: out + (r && r.log === 'write' ? c3 : r && r.ok ? c2 : c2 + c3), cta: ['보고서 프로그램 끝까지 돌리기', 'steps'], tips: ['매출을 읽어도 된다고 적힌 것은 어느 역할인가요? 그림의 정산 계정을 보세요.', '②와 ③은 원래의 보고서 역할로 해 보세요.'] };
      } },

    { id: 'copy', name: '300GB를 한 번에', init: { who: 'fin', src: '', dst: '' }, ok: s => !!(s.r && s.r.ok), map: copyMap,
      view: (s, ui, ok) => {
        const r = s.r, goals = [['5년 치 보고서와 영수증이 보고서 버킷으로 복사된다', ok]];
        const ctl = s.tried || s.g ? U.seg('who', '복사 명령을 <b>누구로</b> 내리나', s.who, [['fin', '정산 계정 관리자 역할'], ['tix', '예매 계정 관리자 역할']]) + (s.seeR && s.who === 'fin' ? U.seg('src', '보관 버킷에 더 적을 것 <small>(예매 계정)</small>', s.src, [['', '적지 않음'], ['fin', '정산 계정 관리자 역할에게 읽기 허용']]) : '') + (s.seeW && s.who === 'tix' ? U.seg('dst', '보고서 버킷에 더 적을 것 <small>(정산 계정)</small>', s.dst, [['', '적지 않음'], ['tix', '예매 계정 관리자 역할에게 쓰기 허용']]) : '') : '';
        if (ok) return { ctx: '그날 오후', title: '한 역할이 읽기와 저장을 모두 할 수 있어야 했어요', goals,
          text: `<p>${s.who === 'fin' ? '보관 버킷에 정산 계정 관리자 역할을 적었어요. 그 역할은 보고서 버킷에 저장하는 권한을 그대로 가진 채 보관 버킷도 읽었어요.' : '보고서 버킷에 예매 계정 관리자 역할을 적었어요. 그 역할은 보관 버킷을 읽는 권한을 그대로 가진 채 보고서 버킷에도 저장했어요.'} 반대로 ${s.who === 'fin' ? '보고서 버킷에 예매 계정 관리자' : '보관 버킷에 정산 계정 관리자'} 역할을 적고 그 역할로 복사해도 돼요. <b>다른 계정의 버킷에, 복사하는 역할을 적으면</b> 돼요.</p>${s.src && s.dst ? '<p>두 버킷에 모두 적었지만, 필요한 것은 하나뿐이었어요.</p>' : ''}<p>다 복사됐는지 확인하면 보관 버킷은 없애도 돼요. 한 번만 쓸 허용이니 버킷에 적은 것도 지워요.</p>`, next: '다음 주 일 보기' };
        if (!s.tried) return { ctx: '보고서가 자리를 잡은 뒤', title: '지난 5년 치 정산 자료도 옮겨야 해요', goals,
          text: `<p>예매 계정의 보관 ${W.bucket}에는 지난 5년 치 보고서와 영수증 300GB가 남아 있어요. 보관 버킷은 다음 달에 없애기로 했어요. 그래도 자료는 몇 년 더 두어야 해서, 그 전에 정산 계정의 보고서 버킷으로 옮겨요.</p><p>내 노트북으로 받았다가 올려도 되지만, 오래 걸리고 영수증이 노트북에 남아요. 그래서 버킷에서 버킷으로 바로 복사하기로 했어요.</p><p>나는 계정마다 <b>관리자 역할</b>이 있고, 일할 계정의 역할을 골라 맡아요. <b>정산 계정 관리자</b>로 복사 명령을 내리면 어떻게 될까요?</p>`,
          body: U.opts([U.opt('guess3', 'ok', '복사돼요', '관리자니까요', '', s.g === 'ok'), U.opt('guess3', 'rd', '읽다가 막혀요', '보관 버킷에서', '', s.g === 'rd'), U.opt('guess3', 'wr', '쓰다가 막혀요', '보고서 버킷에서', '', s.g === 'wr')]), cta: s.g ? ['정산 계정 관리자로 복사하기', 'copy'] : null, wait: '예상을 먼저 골라 보세요.' };
        let out = '';
        if (r && r.log === 'cread') out = U.res('no', `<b>보관 버킷에서 읽다가 막혔어요.</b> 정산 계정 관리자 역할(finance-admin)은 정산 계정에서는 무엇이든 할 수 있지만, 보관 버킷은 예매 계정의 것이에요. 복사 명령 하나는 읽기와 쓰기를 <b>한 역할로</b> 해서, 앞에서처럼 중간에 역할을 바꿀 수 없어요.`) + U.log(LOG.cread);
        else if (r) out = U.res('no', '<b>읽기는 됐는데 쓰다가 막혔어요.</b> 예매 계정 관리자 역할(ticket-admin)로 복사하니 이번에는 보고서 버킷이 남의 것이에요. 복사 명령 하나는 읽기와 쓰기를 <b>한 역할로</b> 해요.') + U.log(LOG.cwrite);
        return { ctx: '복사 명령을 내려 본 뒤', title: '관리자인데도 한쪽에서 막혀요', goals, text: r ? '' : '<p>고친 대로 다시 해 보세요.</p>', body: out + ctl, cta: [`${s.who === 'fin' ? '정산' : '예매'} 계정 관리자로 복사하기`, 'copy'], tips: ['복사는 읽기와 쓰기를 한 역할이 모두 해야 해요. 지금 역할에게 없는 것은 어느 쪽인가요?', '다른 계정의 버킷에 지금 역할을 적어 주면 돼요.'] };
      } },

    { id: 'which', name: '어느 길로 갈까', init: {}, ok: s => !!s.open, map: s => s.seen && !s.open ? `<div class="two">${U.acct('a', '역할을 맡는다', `<div class="row">${U.nd('x', 'role', '그 계정의 역할', '')}<div class="pp"><b>맡은 동안</b>원래 권한은 어떻게 되나요?</div></div>`)}</div>` : `<div class="two">${U.acct('a', '역할을 맡는다', `<div class="row">${U.nd('x', 'role', '그 계정의 역할', '')}<div class="pp"><b>맡은 동안</b>그 역할의 권한만 써요<br>원래 권한은 내려놓아요</div></div>`)}${U.acct('b', '대상 쪽에 역할을 적는다', `<div class="row">${U.nd('y', 'bucket', '버킷 같은 대상', '')}<div class="pp"><b>적힌 역할은</b>원래 권한을 그대로 가져요<br>적는 칸이 있는 대상만 돼요</div></div>`)}</div>`,
      view: (s, ui, ok) => {
        if (!U.asked(s, Q)) return { ctx: '다음 주에 들어온 일', title: '역할을 맡을까, 버킷에 적을까', text: '<p>두 길을 다 써 봤어요. 일마다 맞는 길을 골라 보세요.</p>', body: U.ask1(s, Q), cta: U.done(s, Q), wait: '하나를 골라 보세요.' };
        return { ctx: '퇴근 전', title: ok ? '다음에 헷갈리면 이 세 줄만' : '동료가 물었어요', text: ok ? '' : U.say('동료', '다른 계정의 일이면 늘 그 계정의 역할을 맡으면 되죠? 내 권한에 그 역할의 권한이 더해지니까요.'),
          body: U.tell(s, '', ['더해지지 않고 <b>바뀌어요.</b> 맡은 동안 원래 권한은 못 써요.', '두 계정의 것을 <b>한 번에</b> 다뤄야 하면 버킷 같은 <b>대상 쪽에</b> 내 역할을 적어요.', '서버처럼 적는 칸이 없으면 <b>역할</b>을 맡아요.'], '시험에서는 “다른 계정의 자원에 접근한다”는 상황에서 둘 가운데 고르게 해요. <b>원래 권한도 함께 써야 하는지</b>를 먼저 보세요.'),
          cta: ok ? ['다음 실습: 다른 회사 화면에 뜬 우리 요금', { lab: 'saa-02-vendor' }] : ['요점과 비교해 보기', 'open'] };
      } },
  ],
});
