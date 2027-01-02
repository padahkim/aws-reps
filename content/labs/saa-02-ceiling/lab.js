/* 상파울루에서 켜진 서버: 못 하게 막는 것을 조직의 어느 자리에 거나. 상한은 권한을 주지 않는다 */
const W = {
  org: U.w('조직', 'AWS Organizations. 회사의 여러 계정을 나무 모양으로 묶어 한곳에서 관리해요.'),
  ou: U.w('OU', 'Organizational Unit, 조직 단위. 쓰임이 비슷한 계정을 넣어 두는 묶음이에요. 계정마다 따로 하지 않고 묶음에 한 번에 정책을 걸 수 있어요.'),
  scp: U.w('SCP', 'Service control policy, 서비스 제어 정책. 조직이 계정에 거는 상한이에요. “여기까지만 해도 된다”는 선이에요. 계정의 관리자도 넘을 수 없어요.'),
  user: U.w('유저', 'IAM 유저. 사람이 AWS에 들어갈 때 쓰는 신분이에요. 무엇을 해도 되는지를 유저마다 적어요.'),
  role: U.w('역할', '역할(Role)은 사람이나 프로그램이 맡아서 쓰는 신분이에요. 무엇을 해도 되는지가 역할에 적혀 있어요.'),
  region: U.w('리전', 'AWS 서버가 모여 있는 지역이에요. 서울, 도쿄, 상파울루처럼 골라 써요.'),
  full: U.w('FullAWSAccess', '조직에서 SCP를 켜면 처음부터 루트와 OU, 계정마다 붙어 있는 SCP예요. “모두 허용”이라고 적혀 있어요.'),
};
const LOG = { iden: '… because <mark>no identity-based policy allows</mark> the s3:ListAllMyBuckets action', scp: '… because <mark>no service control policy allows</mark> the s3:ListAllMyBuckets action' };
const DENY = '<span class="tag">서울 밖 서버 거부</span>';

/* 조직 나무. o.pick 이면 자리를 눌러 정책을 건다 */
function tree(s, o = {}) {
  const at = s.at, r = s.r;
  const cov = id => o.show && at && ({ root: ['ops', 'lab', 'tix', 'fin', 'p1', 'p2', 'js'], ops: ['tix', 'fin'], lab: ['p1', 'p2', 'js'], p1: ['js'], tix: [], fin: [], js: [], mgmt: [] }[at] || []).concat(at).includes(id) && id !== 'mgmt' && id !== 'root';
  const n = (id, name, small, cls, extra) => {
    const body = `<b>${name}</b>${small ? `<small>${small}</small>` : ''}${at === id ? DENY : ''}${extra || ''}`, c = `tn ${cls || ''} ${cov(id) ? 'cov' : ''} ${r && r.at === id ? (r.ok ? 'hit-ok' : 'hit-no') : ''}`;
    return o.pick && id !== 'p2' ? `<button type="button" class="${c}" data-n="${id}" data-do="set" data-v="at:${id}" data-fk="at-${id}" aria-pressed="${at === id}">${body}</button>` : `<div class="${c}" data-n="${id}">${body}</div>`;
  };
  const e = o.extra || {};
  return `<div class="tree">${n('root', '루트', '나무의 맨 위', 'ou', e.root)}<ul>
    <li>${n('mgmt', '관리 계정', '조직과 요금을 관리', '', e.mgmt)}</li>
    <li>${n('ops', o.plain ? '운영 계정 묶음' : '운영 OU', '', 'ou', e.ops)}<ul><li>${n('tix', '예매 계정', '서울 · 도쿄(일본 공연)', '', e.tix)}</li><li>${n('fin', '정산 계정', '서울')}</li></ul></li>
    <li>${n('lab', o.plain ? '연습 계정 묶음' : '연습 OU', '', 'ou', e.lab)}<ul><li>${n('p1', '연습 1 계정', '지수', '', e.p1)}${o.user ? `<ul><li>${n('js', '지수 유저', '이 계정의 관리자')}</li></ul>` : ''}</li>${o.p2 === 'none' ? '' : o.p2 === 'new' ? `<li>${n('p2', '연습 2 계정', '채원', '', e.p2)}</li>` : '<li><div class="tn plan">다음 주에 생길 채원의 계정</div></li>'}${o.p3 ? `<li>${n('p3', '연습 3 계정', o.p3 === 'today' ? '이찬 · 오늘 입사' : '이찬', '', e.p3)}</li>` : ''}</ul></li></ul></div>`;
}
const WEEK = [
  ['지수', '연습 책을 따라 관리자 ' + W.role + '을 새로 만들어 맡았어요. AWS 웹 화면이 지난번에 쓰던 상파울루로 열려서 또 거기에 서버를 만들려고 했어요', 0],
  ['채원', '연습 2 계정을 받은 첫날, 상파울루에 서버를 만들려고 했어요', 0],
  ['예매 개발팀', '일본 공연을 앞두고 도쿄에 서버를 더 만들려고 했어요', 1],
];
const reach = at => ({ root: [0, 0, 0], ops: [1, 1, 0], lab: [0, 0, 1], p1: [0, 1, 1], tix: [1, 1, 0], fin: [1, 1, 1], js: [1, 1, 1], mgmt: [1, 1, 1] }[at]);   // 1 = 만들어짐
const WHY = {
  js: '지수 유저에게 건 거부는 <b>지수 유저에게만</b> 붙어 있어요. 지수가 새로 만든 역할에는 없어서, 그 역할로는 만들 수 있어요. 관리자라서 스스로 뗄 수도 있고요. 채원의 계정에도 없어요.',
  p1: '연습 1 계정은 막혔어요. 지수가 어떤 역할을 새로 만들어도 소용없어요. 그런데 <b>새로 생긴 채원의 계정</b>에는 안 걸려 있어요.',
  root: '연습 계정은 모두 서울 밖이 막혔어요. 그런데 <b>예매 계정</b>까지 도쿄에 새 서버를 못 만들어서 일본 공연 준비가 멈췄어요.',
  ops: '예매 계정이 <b>도쿄에 새 서버</b>를 못 만들게 됐어요. 연습 계정은 그대로예요.',
  tix: '예매 계정이 <b>도쿄에 새 서버</b>를 못 만들게 됐어요. 연습 계정은 그대로예요.',
  fin: '정산 계정은 서울만 쓰던 곳이라 달라진 것이 없어요. 연습 계정은 그대로예요.',
  mgmt: '달라진 것이 없어요. 연습 계정은 그대로예요.',
};
const PLACE = [['lab', '연습 OU에 SCP를 건다'], ['root', '루트에 SCP를 건다'], ['iam', '유저나 역할에 정책을 적는다']];
const Q = [
  { k: 'gpu', show: U.say('내 할 일', '<b>연습 계정</b>에서는 비싼 GPU 서버를 못 만들게 해요. 공연 추천을 돌리는 예매 계정은 GPU 서버를 써요.'), a: PLACE, right: 'lab', short: '연습 계정 모두 → 연습 OU', why: '나중에 생기는 연습 계정도 이 OU에 넣으면 저절로 걸려요.', no: { root: '공연 추천에 쓰던 예매 계정의 GPU 서버까지 못 만들게 됐어요.', iam: '사람마다 적으면 새 역할과 새 계정이 빠져요. 신입은 자기 계정의 관리자라 스스로 뗄 수도 있어요.' } },
  { k: 'read', show: U.say('예매 개발팀', '새로 온 수아가 예매 계정의 <b>매출 파일을 읽을 수 있게</b> 해 주세요.'), a: PLACE, right: 'iam', short: '읽게 해 주기 → 유저나 역할에 허용', why: 'SCP는 권한을 주지 못해요. 실제 허용은 유저나 역할(또는 버킷)에 적어요.', no: { lab: '수아는 예매 계정에 있어서 연습 OU의 SCP가 닿지도 않아요. 닿더라도 SCP는 권한을 주지 못해요.', root: 'SCP에 허용을 적어도 수아에게 권한이 생기지 않았어요.' } },
  { k: 'leave', show: U.say('내 할 일', '계정의 관리자는 자기 계정을 조직에서 빼낼 수 있어요. 그러면 우리가 건 SCP를 벗어나요. <b>어느 계정도</b> 조직에서 나가지 못하게 막아요.'), a: PLACE, right: 'root', short: '모든 계정 → 루트', why: '어느 계정이나 걸려야 하니 맨 위에 한 번만 걸면 돼요. 관리 계정에는 안 듣지만, 조직을 만든 계정이라 나갈 수도 없어요.', no: { lab: '연습 계정은 막혔지만 예매 계정과 정산 계정은 나갈 수 있어요.', iam: '계정마다 사람마다 적어야 하고, 그 계정의 관리자가 지울 수 있어요.' } },
];

startLab({
  key: 'saa-02-ceiling.v1',
  simple: '사람과 계정, 요금은 모두 지어낸 것이에요. 여기서 건 SCP는 서울이 아닌 리전에서 서버 만들기(ec2:RunInstances)만 거부해요. 서울 밖의 모든 일을 거부하려면 IAM처럼 모든 리전이 함께 쓰는 서비스를 빼 줘야 해요. “모두 허용”은 계정마다도 붙어 있는데 그림에서는 줄였어요. SCP를 쓰려면 조직에서 “모든 기능”을 켜 두어야 해요. 정책은 붙인 뒤 퍼지는 데 시간이 걸릴 수 있어요. AWS 서비스가 스스로 쓰는 역할(서비스 연결 역할)처럼 SCP가 안 듣는 예외도 조금 있어요. 2026년 7월 10일 뒤에 콘솔에서 만든 조직에는 조직에서 나가기를 막는 SCP가 루트에 처음부터 걸려 있어요.',
  notes: [
    { t: 'SCP(서비스 제어 정책)', on: 'place', b: '조직이 계정에 거는 상한이에요. 루트, OU, 계정에 걸 수 있고, 위에 건 거부는 아래의 모든 계정에 닿아요. 그 계정의 관리자도, 루트 사용자(계정을 만들 때 생기는 가장 센 로그인)도 넘을 수 없어요. 나무 맨 위의 루트와는 이름만 비슷한 다른 것이에요.' },
    { t: '관리 계정', on: 'mgmt', b: '조직을 만든 계정이에요. SCP를 어디에 걸어도 이 계정에는 듣지 않아요. 그래서 관리 계정에는 서버나 프로그램을 두지 않고, 들어갈 수 있는 사람도 줄여요.' },
    { t: '상한과 허용', on: 'grant', b: 'SCP는 권한을 주지 않아요. 실제로 할 수 있는 일은 SCP가 허용하고 유저나 역할(또는 버킷 같은 리소스)에도 허용이 적힌, 둘이 겹치는 일이에요. SCP의 거부는 한 자리에만 있어도 막지만, 허용은 루트부터 계정까지 자리마다 있어야 해요.' },
  ], calm: [],
  act: {
    first: (s, v) => { if (v === 'deny') { s.deny = 1; } else { s.off = 1; } },
    week: s => { s.ran = 1; s.r = { w: reach(s.at) }; },
    test: s => { s.ran = 1; if (s.how !== 'move') s.sawM = 1; s.r = { at: 'mgmt', ok: s.how === 'move' }; },
    list: s => { const u = s.user === 'admin'; s.ran = 1; s.r = { at: 'p3', ok: u }; if (u) s.won = 1; },
    gfull: (s, v) => { s.g = v; },
    cut: s => { s.off = 1; s.r = { at: 'p3', ok: false }; },
    back: s => { s.off = 0; s.back = 1; s.r = { at: 'p3', ok: true }; },
  },
  scenes: [
    { id: 'bill', name: '모르는 요금 한 줄', init: {}, ok: s => !!s.off,
      map: s => tree(Object.assign({}, s, { at: '', r: null }), { p2: 'none', plain: true, extra: { p1: s.off ? '<em class="mk y">서버 지움</em>' : '<em class="mk n">상파울루 서버 켜져 있음</em>' } }),
      view: (s, ui, ok) => {
        const goals = [['상파울루 서버의 요금이 더 안 나오게 한다', ok]];
        const tb = '<table class="tb"><thead><tr><th>계정</th><th>리전</th><th>무엇</th><th>지난주</th></tr></thead><tbody><tr><td>예매</td><td>서울, 도쿄</td><td>서버 14대</td><td>61만 원</td></tr><tr><td>정산</td><td>서울</td><td>보고서</td><td>2만 원</td></tr><tr class="hl"><td><b>연습 1</b></td><td><b>상파울루</b></td><td><b>서버 1대</b></td><td><b>4만 원</b></td></tr></tbody></table>';
        if (ok) return { ctx: '월요일 오전', title: '서버를 지웠어요', goals, text: U.say('지수 · 신입', '서울인 줄 알고 만들었어요. 서버 목록은 리전마다 따로 보이더라고요. 서울 목록에 없어서 안 만들어진 줄 알았어요. 죄송해요!') + '<p>끄기만 하면 서버에 붙은 디스크 요금은 계속 나와요. 그래서 아예 지웠어요.</p><p>연습 계정은 우리가 신입마다 하나씩 만들어 주는 계정이에요. 다음 주에는 채원이 들어와요. 새로 올 때마다 같은 일이 생길 수 있어요.</p>', next: '처음부터 못 만들게 막기' };
        return { ctx: '월요일 오전', title: '요금 보고서에 모르는 한 줄이 있어요', goals, text: `<p>우리는 공연 예매 회사예요. AWS 요금을 봐 주는 외부 회사 ‘요금지기’가 이번 주 보고서를 보냈어요. 우리는 서울과, 일본 공연 때문에 도쿄를 써요. 상파울루 ${W.region}은 쓰지 않아요.</p>`, body: tb + (s.deny ? U.res('warn', '막는 일도 곧 할 거예요. 그런데 막는 규칙은 사람들이 <b>하려는 일</b>을 막을 뿐, 이미 켜진 서버를 없애지는 않아요. 요금은 지금도 나오고 있어요.') : '') + U.opts([U.opt('first', 'off', '상파울루 서버를 지운다', '연습 1 계정을 쓰는 신입 지수에게 물어보고요')].concat(s.deny ? [] : [U.opt('first', 'deny', '서울 밖에서는 서버를 못 만들게 막는다', '다시는 안 생기게요')])), wait: '무엇부터 할까요?' };
      } },

    { id: 'place', name: '어디에 걸까', init: { at: '' }, ok: s => !!(s.r && s.at === 'lab'), map: s => tree(s, { pick: true, user: true, show: !!s.r, p2: s.r ? 'new' : '' }),
      view: (s, ui, ok) => {
        const r = s.r, w = r && r.w, goals = [['연습 계정에서는 서울 밖에 서버를 못 만든다. 앞으로 생길 계정도', !!(w && !w[0] && !w[1])], ['일본 공연 준비는 그대로 된다', !!(w && w[2])]];
        const tb = w ? `<table class="tb"><tbody>${WEEK.map((x, i) => `<tr><td><b>${x[0]}</b><br>${x[1]}</td><td class="nb ${w[i] === x[2] ? 'yes' : 'nop'}">${w[i] ? '만들어짐' : '막힘'}</td></tr>`).join('')}</tbody></table>` : '';
        if (ok) return { ctx: '한 주를 지내 보니', title: '묶음에 넣으면 새 계정도 저절로 걸려요', goals, text: '<p>채원의 계정은 이번 주에 생겼어요. 그래도 연습 OU에 넣자마자 걸렸어요. 계정 <b>밖에서</b> 거는 것이라, 지수가 계정 안에서 유저나 역할을 새로 만들어도 못 넘어요. 계정을 만들 때 생기는 가장 센 로그인인 <b>루트 사용자</b>도 못 넘어요. 나무의 맨 위인 루트와는 다른 말이에요.</p>', body: tb, next: '몇 주 뒤 보고서 열기' };
        return { ctx: w ? '한 주를 지내 보니' : s.ran ? '월요일로 돌아가 다시 걸어요' : '월요일 오후', title: w ? (w[2] ? '아직 빈틈이 있어요' : '막으면 안 되는 곳까지 막았어요') : '서울 밖 서버 거부, 어디에 걸까요?', goals,
          text: s.ran ? '' : `<p>우리 회사의 계정은 나무 모양의 ${W.org}으로 묶여 있어요. 쓰임이 비슷한 계정을 담은 묶음을 ${W.ou}라고 해요. 나무의 한 자리에 거부를 걸면 <b>그 아래 계정이 모두 막혀요.</b> 이렇게 계정에 상한을 거는 정책이 ${W.scp}예요.</p><p>연습 계정은 서울만 쓰기로 했어요. 도쿄에 만들어도 눈에 안 띄기는 마찬가지니까요. 마음껏 연습하라고, 신입은 저마다 자기 연습 계정의 관리자예요.</p><p><b>그림에서 걸 자리를 눌러 보세요.</b> 지수 ${W.user}에게 걸면 같은 내용을 유저에게 붙는 정책으로 적어요.</p>`,
          body: (w ? U.res('warn', WHY[s.at]) : '') + tb, cta: s.at && !w ? ['걸어 두고 한 주 지내 보기', 'week'] : null, wait: w ? '그림에서 다른 자리를 눌러 보세요.' : '그림에서 걸 자리를 눌러 보세요.', tips: s.ran ? ['막을 것은 지금 있는 연습 계정과 앞으로 생길 연습 계정이에요. 예매 계정은 도쿄를 써야 하고요.', '연습 계정만 모아 둔 묶음이 있어요.'] : null };
      } },

    { id: 'mgmt', name: '몇 주 뒤 보고서', init: { at: 'lab', how: '' }, ok: s => !!(s.r && s.how === 'move'),
      map: s => tree(Object.assign({}, s, { at: 'lab' }), { p2: 'new', extra: { mgmt: (s.how === 'mgmt' ? DENY : '') + (s.r ? (s.r.ok ? '<em class="mk y">두 사람만 들어감</em>' : '<em class="mk n">만들 수 있음</em>') : ''), root: s.how === 'root' ? DENY : '' } }),
      view: (s, ui, ok) => {
        const r = s.r, goals = [['관리 계정에 같은 일이 생길 틈을 줄인다', ok]];
        const ctl = U.seg('how', '어떻게 할까요', s.how, [['mgmt', '관리 계정에 같은 SCP를 건다'], ['move', '서버는 연습 계정에서 만들고, 관리 계정에 들어올 사람을 줄인다'], ['root', '루트에 같은 SCP를 건다']]);
        if (ok) return { ctx: '그날 오전', title: '관리 계정에는 SCP가 듣지 않아요', goals, text: U.say('동료', '저도 시험은 이제 제 연습 계정에서 할게요.') + (s.sawM ? '' : '<p>동료 말대로 SCP도 걸어 봤어요. 그런데 상파울루에 그대로 만들 수 있었어요.</p>') + '<p>관리 계정은 조직을 만든 계정이라 SCP를 어디에 걸어도 듣지 않아요. 그래서 관리 계정에는 <b>서버나 프로그램을 두지 않고</b>, 들어올 수 있는 사람도 줄여요. 이제 직원은 조직을 맡은 나와 동료만 들어와요. 요금지기는 요금 보기 역할로만 들어오고요.</p><p>관리 계정 안에서 사람마다 거부를 적을 수도 있어요. 하지만 그 계정의 관리자라면 스스로 뗄 수 있어요.</p>', next: '새로 온 이찬 도와주기' };
        return { ctx: '몇 주 뒤 월요일', title: '이번에는 관리 계정이에요', goals, text: s.ran ? '' : '<p>새 보고서에 “관리 계정, 상파울루, 서버 1대”가 있어요. 관리 계정은 조직과 회사 전체의 요금을 관리하는 계정이에요.</p>' + U.say('동료', '제가 급해서 관리 계정에 시험 서버를 만들었는데, 리전을 안 바꿨네요. 방금 지웠어요. 여기에도 연습 OU에 건 것과 같은 SCP를 걸어 둘까요?') + `<p>어떻게 할지 정하면, 관리 계정에서 또 만들 수 있는지 동료에게 확인해 달라고 할 거예요. 서버를 빌려 쓰는 서비스인 EC2에는 <b>실제로 만들지 않고 되는지만 물어보는 기능</b>이 있어요.</p>`,
          body: (r ? U.res('no', s.how === 'mgmt' ? '<b>그래도 만들 수 있대요.</b> 관리 계정에 직접 걸었는데도 듣지 않아요.' : '<b>그래도 만들 수 있대요.</b> 나무의 맨 위에 걸었는데도 관리 계정은 그대로예요. 오히려 도쿄를 쓰던 예매 계정이 새 서버를 못 만들게 됐고요.') : '') + ctl, cta: s.how ? [s.how === 'move' ? '그렇게 하기로 정하기' : '상파울루에 서버를 만들 수 있는지 확인하기', 'test'] : null, wait: '하나를 골라 보세요.', tips: s.sawM ? ['SCP를 어디에 걸어도 관리 계정에는 듣지 않아요. 그럼 시험 서버는 어디에서 만들어야 할까요?'] : null };
      } },

    { id: 'grant', name: '다 허용이라는데요', init: { at: 'lab', user: '' }, ok: s => !!s.back,
      map: s => tree(s, { p2: 'new', p3: 'today', extra: { root: '<span class="tag al">모두 허용</span>', ops: '<span class="tag al">모두 허용</span>', lab: s.won && !s.back ? '' : '<span class="tag al">모두 허용</span>' + (s.user === 'scp' ? '<span class="tag al">S3 허용</span>' : ''), p1: s.off ? '<em class="mk n">막힘</em>' : '', p2: s.off ? '<em class="mk n">막힘</em>' : '', p3: `<span class="tag ia">${s.user === 'admin' ? '유저: 관리자 권한' : '유저: 허용 없음'}</span>${s.off ? '<em class="mk n">막힘</em>' : ''}` } }),
      view: (s, ui, ok) => {
        const r = s.r, goals = [['이찬이 S3 목록을 본다', !!(r && r.ok) || (!!s.won && !s.off)], ['“모두 허용”이 하는 일을 알아낸다', ok]].slice(0, s.won ? 2 : 1);
        if (ok) return { ctx: '잠시 뒤', title: '둘 다 있어야 이찬이 일할 수 있어요', goals, text: '<p>조직의 SCP는 “여기까지는 해도 된다”는 <b>상한</b>만 정해요. 상한이 권한을 주지는 않아서, 실제 허용은 이찬 유저에 적어야 해요.</p><p>상한에서 허용이 빠지면 관리자여도 아무것도 못 해요. 그래서 “모두 허용”은 그대로 둬요.</p>', next: '걸 자리 골라 보기' };
        if (s.off) return { ctx: '“모두 허용”을 뗀 뒤', title: '연습 계정이 모두 멈췄어요', goals, text: `<p>${s.g === 'all' ? '예상대로예요.' : '예상과 달랐어요. 괜찮아요!'} 관리자인 이찬도, 지수와 채원도 막혔어요.</p><p>거부는 위에 하나만 있어도 아래까지 막아요. 하지만 허용은 위에 하나 있다고 되지 않아요. 루트, OU, 계정 <b>자리마다 모두</b> 있어야 해요. 가운데인 연습 OU에서 빠지니, 오류 메시지가 SCP(service control policy)에 허용이 없다고 해요.</p>` + U.log(LOG.scp), cta: ['“모두 허용” 되돌려 놓기', 'back'] };
        if (s.won) return { ctx: '이찬이 S3 목록을 본 뒤', title: '이제 돼요. 그런데 동료가 하나를 뗐어요', goals, text: U.say('동료', '허용은 유저에 적는 거였네요. 그럼 연습 OU의 “모두 허용”은 하는 일이 없으니 방금 뗐어요!') + '<p>연습 계정을 쓰는 세 사람은 어떻게 될까요?</p>',
          body: U.opts([U.opt('gfull', 'same', '셋 다 그대로 돼요', '', '', s.g === 'same'), U.opt('gfull', 'one', '이찬만 막혀요', '', '', s.g === 'one'), U.opt('gfull', 'all', '셋 다 막혀요', '', '', s.g === 'all')]), cta: s.g ? ['세 사람에게 물어보기', 'cut'] : null, wait: '예상을 먼저 골라 보세요.' };
        const out = r ? U.res('no', s.user === 'scp' ? '<b>그래도 막혔어요.</b> SCP에 허용을 하나 더 적어도, 이찬 유저에는 여전히 허용이 없어요.' : '<b>조직이 “모두 허용”이라고 했는데도 막혔어요.</b> 오류 메시지는 identity-based policy, 곧 유저나 역할 쪽에 적는 정책에 허용이 없다고 해요.') + U.log(LOG.iden) : '';
        return { ctx: '같은 날 점심', title: '오늘 온 이찬이 아무것도 못 해요', goals, text: s.ran ? '' : U.say('동료', '이찬의 연습 3 계정과 유저를 만들었어요. 조직이 연습 OU에 “모두 허용”을 걸어 뒀길래, 유저에는 허용을 따로 안 적었어요. 그런데 아무것도 안 된대요.') + `<p>“모두 허용”은 ${W.full}라는 ${W.scp}예요. 조직이 처음부터 루트와 ${W.ou}, 계정마다 붙여 둬요. 이찬에게 파일 저장소인 S3의 버킷 목록을 열어 보라고 하면, 오류 메시지에서 빠진 것을 알 수 있어요.</p>`,
          body: out + (s.ran ? U.seg('user', '무엇을 더 적을까요', s.user, [['admin', '이찬 유저에 관리자 권한을 적는다'], ['scp', '연습 OU에 S3를 허용하는 SCP를 더 건다']]) : ''), cta: ['이찬에게 S3 목록을 열어 보라고 하기', 'list'], tips: s.ran ? ['오류 메시지의 identity-based policy는 이찬 유저 쪽에 적는 정책이에요.'] : null };
      } },

    { id: 'sort', name: '어디에 적을까', init: { at: 'lab' }, mini: true, ok: s => !!s.open, map: s => tree(s, { p2: 'new', p3: true }),
      view: (s, ui, ok) => {
        if (!U.asked(s, Q)) return { ctx: '한 주 동안 들어온 일', title: '어디에 적으면 될까요?', body: U.ask1(s, Q), cta: U.done(s, Q), wait: '하나를 골라 보세요.' };
        return { ctx: '금요일 퇴근 전', title: ok ? '조직의 상한, 이 세 줄만' : '수아가 물었어요', text: ok ? '' : U.say('수아 · 예매 개발팀 신입', 'SCP에 “모두 허용”이라고 적혀 있는데, 왜 저는 매출 파일을 못 읽었어요? SCP는 무슨 일을 하는 거예요?'),
          body: U.tell(s, '수아에게 답하듯 써 보세요. 소리 내어 말하고 넘어가도 돼요.', ['SCP는 <b>상한</b>이에요. 권한을 주지 않아요. 유저나 역할(또는 버킷 같은 리소스)에 허용이 따로 있어야 해요.', '위에 건 거부는 아래 계정 모두에 닿고, 그 계정의 관리자도 못 넘어요.', '<b>관리 계정</b>에는 어디에 걸어도 듣지 않아요.'], '시험에서 “계정 관리자라도 못 하게”, “여러 계정에 한꺼번에” 같은 말이 나오면 <b>SCP</b>를 떠올리세요. 모든 계정이면 루트에, 일부 계정이면 그 계정들의 OU에 걸어요.'),
          cta: ok ? ['IAM 전체 한눈에 보기', { lab: 'saa-02-overview' }] : ['요점과 비교해 보기', 'open'] };
      } },
  ],
});
