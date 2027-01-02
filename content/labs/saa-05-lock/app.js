/* 허락했다는데 안 열려요. 판단은 모두 open() 한 곳에서 한다.
   r = { same: 우리 계정의 요청인가, s3: 요청하는 쪽 IAM의 S3 읽기, kms: 요청하는 쪽 IAM의 복호화, bkt: 버킷 정책에 적힘, key: 키 정책에 적힘 }, lock: 우리 KMS 키로 암호화한 영상인가
   같은 계정은 한쪽, 다른 계정은 양쪽. 키 정책에는 처음부터 "우리 계정은 IAM 정책에 맡긴다"가 있다. 거부 문장은 없다. */
const pass = (r, mine, owner) => (r.same ? mine || owner : mine && owner);
const open = (r, lock) => !!(pass(r, r.s3, r.bkt) && (!lock || pass(r, r.kms, r.key)));

/* ── 그림 ── */
const FACE = {
  server: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="6" width="30" height="12" rx="3" fill="#0e7f96"/><rect x="5" y="22" width="30" height="12" rx="3" fill="#0e7f96"/><circle cx="11" cy="12" r="2" fill="#fff"/><circle cx="11" cy="28" r="2" fill="#fff"/><path d="M18 12h12M18 28h12" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  cinema: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 15 20 5l15 10v20H5z" fill="#b98012"/><rect x="10" y="17" width="20" height="11" rx="1.500" fill="#fff"/><path d="m18 19.500 6 3-6 3z" fill="#b98012"/><path d="M10 32h20" stroke="#fff" stroke-width="2.500" stroke-dasharray="3 3"/></svg>',
  buyer: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e4ebff"/><circle cx="20" cy="15" r="7" fill="#2f56d9"/><path d="M7 35c2-14 24-14 26 0a19 19 0 0 1-26 0z" fill="#2f56d9"/><path d="m27 25 3 3 6-6" stroke="#15803d" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function lane(face, who, how, on, run) {
  const c = on ? '#15803d' : '#b03a08';
  return `<div class="lane ${on ? 'yes' : 'sad'} ${run ? 'run' : ''}">${FACE[face]}<div><b>${who}</b><small>${how}</small></div><svg class="ln" viewBox="0 0 54 20" preserveAspectRatio="none" aria-hidden="true">${on ? `<path class="m" d="M3 10h46" stroke="${c}"/><path d="m44 4 7 6-7 6" stroke="${c}"/>` : `<path class="m" d="M3 10h22" stroke="${c}"/><path d="m29 4 12 12M41 4 29 16" stroke="${c}"/>`}</svg><span class="r">${on ? '열려요' : '거부됨'}</span></div>`;
}
const lanes = (a) => `<div class="lanes">${a.join('')}</div>`;
const line = (t, code, isNew) => `<div class="ln1 ${isNew ? 'new' : ''}"><span>${t}${code ? `<code>${code}</code>` : ''}</span></div>`;
const none = (t) => `<div class="ln1 none"><span>${t}</span></div>`;
const doc = (name, sub, body, btn, key) => `<div class="doc ${key ? 'key' : ''}"><b>${name}${sub ? `<small>${sub}</small>` : ''}</b>${body}${btn || ''}</div>`;
const fix = (act, v, t, on, off) => `<button type="button" class="fix" data-act="${act}" data-val="${v}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${t}</button>`;
const us = (inner, sub) => `<div class="acc us"><header>우리 회사의 AWS 계정<small>${sub || '버킷과 키의 주인'}</small></header>${inner}</div>`;
const them = (inner) => `<div class="acc them"><header>상영관 회사의 AWS 계정<small>영상을 읽으러 오는 쪽</small></header>${inner}</div>`;
const SH = (on) => `<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 1.500 22 5v8c0 6-4 9.500-10 11.500C6 22.500 2 19 2 13V5z" fill="${on ? '#15803d' : '#fff'}" stroke="${on ? '#15803d' : '#9a978b'}" stroke-width="2"/>${on ? '<path d="m7.500 12.500 3.200 3.200 6-6.200" stroke="#fff" stroke-width="2.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
const READ = ['<b>paid/</b> 폴더의 영상을 읽어도 된다', 's3:GetObject · stage-film/paid/*'];
const DEC = ['우리 키로 잠근 것을 풀어도 된다', 'kms:Decrypt · film-key'];
const CF = line('CloudFront: <b>trailer/</b> 폴더를 읽어도 된다');
const ROOT = line('우리 계정 안에서는 <b>IAM 정책</b>에 허락이 있으면 이 키를 사용해도 된다', '키를 만들 때부터 있던 줄');

const FILMS = [['「겨울 정원」', '4.0GB', '3주 전', 0], ['「푸른 무대」', '4.3GB', '2주 전', 0], ['「첫눈」', '3.8GB', '지난 금요일', 1]];

/* ── 장면 ── */
const steps = [
  { id: 'both', name: '같은 허락, 다른 결과', init: () => ({ at: '' }),
    act: (s, a, v) => { if (a === 'fix') s.at = v; },
    view: (s) => {
      const t = s.at, cin = { s3: 1, bkt: t === 'bkt' }, mine = { same: 1, s3: 1 };
      const R = {
        iam: ['', '상영관은 그대로 거부돼요', '상영관 쪽의 허락은 처음부터 있었어요. 더 넓혀도 같아요. 다른 회사가 자기 문서에 “우리는 읽어도 된다”고 적는다고 우리 버킷이 열리면 큰일이죠.'],
        bpa: ['', '상영관은 그대로 거부돼요', '이 스위치는 “누구나”로 열리는 것을 막는 장치예요. 상영관은 여기에 걸린 게 아니라, 우리가 읽어도 된다고 적은 적이 없어서 거부됐어요. 그래서 바로 다시 켰어요.'],
        bkt: ['ok', '이제 상영관도 읽어요', '<b>다른 계정에서 온 요청은 양쪽이 모두 허락해야 해요.</b> 요청하는 쪽은 IAM 정책에, 버킷 주인은 버킷 정책에 적어요.</p><p>우리 서버는 버킷과 같은 계정이라, 자기 IAM 정책 한쪽에만 적혀 있어도 읽을 수 있었어요.</p><p>영상 유출 뒤에 할 일이 하나 남았어요. <b>오늘 저녁부터 새로 올리는 유료 영상</b>은 우리 KMS 키로 암호화해요.'],
      }[t];
      return {
        ctx: '돈을 안 낸 사람들이 영상을 받아 간 일이 있고 한 주 뒤 · 공연 영상을 파는 작은 회사',
        title: '상영관이 자기 쪽에 허락을 적었는데도 우리 영상을 못 읽어요',
        text: `<p>우리 영상을 극장에서 틀어 줄 <b>상영관</b> 회사와 계약했어요. 다른 회사라서 [[AWS 계정|account]]도 따로예요. 석 달치 영상의 파일 이름을 상영관에 미리 알려 줬고, 상영관의 프로그램이 매주 월요일 새벽에 우리 [[S3 버킷|s3]]에서 다음에 틀 영상을 복사해 가기로 했어요.</p>${ui.talk('상영관 개발자', '“저희 [[역할(Role)|role]]에 읽기 허락을 분명히 붙였어요. 그런데 AccessDenied 한 줄만 나와요.”')}${ui.todo('우리 서버의 역할에도 똑같은 허락이 있는데, 서버는 잘 읽어요. 그림에서 고칠 곳을 하나 눌러 보세요. 누르면 바로 다시 요청해요.')}`,
        board: lanes([lane('server', '우리 서버', '우리 계정의 역할 film-server', open(mine, 0), t), lane('cinema', '상영관 프로그램', '상영관 계정의 역할 cinema-sync', open(cin, 0), t)])
          + them(doc('상영관 역할의 [[IAM 정책|iam]]', '', t === 'iam' ? line('S3의 <b>모든 버킷, 모든 동작</b>을 해도 된다', 's3:* · *', 1) : line(...READ), fix('fix', 'iam', t === 'iam' ? '더 넓게 적어 줬어요' : '허락을 더 넓게 적어 달라고 부탁하기', t === 'iam')))
          + us(doc('우리 서버 [[역할|role]]의 [[IAM 정책|iam]]', '', line(...READ))
            + doc('[[버킷 정책|bucketpolicy]]', 'stage-film', CF + (t === 'bkt' ? line('상영관의 cinema-sync: <b>paid/</b> 폴더를 읽어도 된다', 's3:GetObject · stage-film/paid/*', 1) : ''), fix('fix', 'bkt', t === 'bkt' ? '상영관을 적었어요' : '여기에 상영관을 적기', t === 'bkt'))
            + `<div class="shield">${SH(1)}<span>[[퍼블릭 액세스 차단|bpa]]<small>${t === 'bpa' ? '다시 켜짐' : '켜짐'} · 계정 전체</small></span>${fix('fix', 'bpa', t === 'bpa' ? '꺼 봤어요' : '꺼 보기', t === 'bpa')}</div>`, '버킷의 주인')
          + `<div class="memo"><b>영상 유출 뒤에 할 일</b><p><span>☑</span><span>퍼블릭 액세스 차단을 계정 전체에 켜기</span></p><p><span>☐</span><span>오늘 저녁부터, 새로 올리는 유료 영상은 [[우리 KMS 키|kms]]로 암호화하기<small>버킷이 실수로 또 공개돼도, 키를 쓸 허락이 없으면 못 읽게 하려고요.</small></span></p></div>`,
        ask: R ? ui.fb(...R) : '', ok: t === 'bkt', next: '그리고 한 주가 지났어요', wait: '그림에서 고칠 곳을 눌러 보세요',
      };
    } },

  { id: 'look', name: '한 편만', init: () => ({ row: '' }),
    act: (s, a, v) => { if (a === 'row') s.row = v; },
    view: (s) => {
      const rows = [['dir', '폴더', ['paid/', 'paid/', 'paid/']], ['size', '크기', FILMS.map((f) => f[1])], ['day', '올린 때', FILMS.map((f) => f[2])], ['enc', '암호화', ['S3가 관리하는 키', 'S3가 관리하는 키', '우리 KMS 키']]];
      const R = {
        dir: ['', '폴더는 셋 다 같아요', '버킷 정책에 적은 <code>paid/</code> 안에 모두 있어요. 그러니 S3를 읽을 허락은 「첫눈」에도 이미 있어요.'],
        size: ['', '크기 때문은 아니에요', '「푸른 무대」가 더 큰데도 잘 가져갔어요.'],
        day: ['', '올린 때로 허락이 갈리지는 않아요', '버킷 정책에는 날짜가 없어요. 다만 한 주 사이에 <b>올리는 방법에서 바뀐 것</b>이 있을 거예요. 한 줄만 더 찾아보세요.'],
        enc: ['ok', '찾았어요. 새로 올린 「첫눈」만 우리 KMS 키로 잠겨 있어요', '지난주 할 일 메모에 있던 그 일이에요. 앞의 둘은 <b>S3가 관리하는 키</b>라서, 읽을 허락만 있으면 S3가 알아서 풀어 줘요. <b>우리 [[KMS 키|kms]]</b>는 읽을 허락과 따로, 키로 잠금을 풀 허락 <code>kms:Decrypt</code>도 있는지 봐요.</p><p>버킷이 실수로 또 공개돼도 못 읽게 하려고 바꾼 거예요. 그러니 되돌리지 않고, 상영관에 허락을 줄게요.'],
      }[s.row];
      return {
        ctx: '한 주 뒤 월요일 · 상영관이 다음에 틀 세 편을 가지러 왔어요', title: '그런데 한 편만 거부돼요',
        text: `${ui.talk('상영관 개발자', '“「첫눈」만 거부돼요. 저희는 아무것도 안 바꿨는데요.”')}<p>[[버킷 정책|bucketpolicy]]도 지난주 그대로예요. 그렇다면 <b>파일 쪽</b>에 다른 점이 있을 거예요.</p>${ui.todo('세 영상의 정보를 견줘 보고, 거부된 까닭을 보여 주는 가로줄을 눌러 보세요.')}`,
        board: `<p class="cap">상영관이 요청한 영상 셋</p><div class="facts"><div class="hd">${FILMS.map((f) => `<span class="${f[3] ? 'n' : 'y'}">${f[0]}<em>${f[3] ? '거부됨' : '열려요'}</em></span>`).join('')}</div>${rows.map(([k, n, c]) => `<button type="button" data-act="row" data-val="${k}" aria-pressed="${s.row === k}" class="${k === 'enc' && s.row === k ? 'hit' : ''}"><small>${n}</small><span>${c.map((x) => `<i>${x}</i>`).join('')}</span></button>`).join('')}</div>`,
        ask: R ? ui.fb(...R) : '', ok: s.row === 'enc', next: '키를 쓸 허락 주기', wait: '표에서 한 줄을 눌러 보세요',
      };
    } },

  { id: 'key', name: '키의 허락', init: () => ({ iam: 0, bkt: 0, key: 0 }),
    act: (s, a, v) => { if (a === 'put') s[v] = s[v] ? 0 : 1; },
    view: (s) => {
      const r = { s3: 1, kms: s.iam, bkt: 1, key: s.key }, on = open(r, 1), any = s.iam || s.bkt || s.key;
      const wide = s.bkt ? '</p><p>버킷 정책에 더한 줄은 S3의 동작만 늘려요. 키는 S3가 아니라 KMS의 것이라 도움이 안 돼요.' : '';
      const R = !any ? '' : on ? (s.bkt ? ui.fb('', '열렸어요. 그런데 한 곳은 쓸데없이 넓혔어요', '버킷 정책에 더한 줄을 빼도 그대로 열려요. 확인해 보세요.')
        : ui.fb('ok', '상영관이 「첫눈」도 읽어요', '버킷에서 배운 것이 키에도 그대로예요. 다른 계정이면 <b>키 주인 쪽(키 정책)과 요청하는 쪽(IAM 정책)</b>에 모두 적어요.</p><p>「첫눈」을 열려고 고친 문서는 두 장이에요. 상영관의 IAM 정책과 우리 키 정책이요. 지난주에 적은 버킷 정책 한 줄도 그대로 쓰여요.'))
        : s.key ? ui.fb('', '아직 거부돼요. 우리 쪽은 됐어요', `키 주인인 우리는 허락했어요. 그런데 상영관의 역할에는 키를 써도 된다는 말이 아직 없어요.${wide}`)
          : s.iam ? ui.fb('', '아직 거부돼요. 상영관 쪽은 됐어요', `상영관이 자기 문서에 적어도, 키 주인인 우리가 허락하지 않았어요.${wide}`)
            : ui.fb('', '그대로 거부돼요', '버킷에서 할 수 있는 일을 모두 허락해도, 잠금을 푸는 키는 S3가 아니라 KMS의 것이에요. 버킷 정책으로는 키를 쓸 허락을 줄 수 없어요.');
      return {
        ctx: '「첫눈」을 읽으려면 키로 잠금을 풀 허락도 있어야 해요', title: '그 허락은 어디에 적을까요?',
        text: `<p>키에도 버킷처럼 <b>누가 써도 되는지 적는 문서</b>가 따로 있어요. [[키 정책|keypolicy]]이에요.</p>${ui.todo('그림 속 문서에 허락을 적었다 지웠다 하면서 상영관이 「첫눈」을 읽게 해 보세요. 꼭 필요한 곳에만 적어요.')}`,
        board: lanes([lane('cinema', '상영관 프로그램', '「첫눈」을 읽는 요청', on, any)])
          + them(doc('상영관 [[역할|role]]의 [[IAM 정책|iam]]', '', line(...READ) + (s.iam ? line(...DEC, 1) : ''), fix('put', 'iam', s.iam ? '적어 준 줄을 지워 달라고 하기' : '키를 쓸 허락을 적어 달라고 부탁하기', s.iam)))
          + us(doc('[[버킷 정책|bucketpolicy]]', 'stage-film', CF + line('상영관의 cinema-sync: <b>paid/</b> 폴더를 읽어도 된다') + (s.bkt ? line('상영관의 cinema-sync: 이 버킷에서 S3의 <b>모든 동작</b>을 해도 된다', 's3:* · stage-film/*', 1) : ''), fix('put', 'bkt', s.bkt ? '더한 줄 지우기' : '상영관의 허락을 더 넓히기', s.bkt))
            + doc('[[키 정책|keypolicy]]', '[[KMS 키|kms]] film-key', ROOT + (s.key ? line('상영관의 cinema-sync: 이 키로 잠금을 풀어도 된다', 'kms:Decrypt', 1) : ''), fix('put', 'key', s.key ? '적은 줄 지우기' : '여기에 상영관을 적기', s.key), 1)),
        ask: R, ok: on && !s.bkt, next: '이번에는 산 손님이 못 받는대요', wait: on ? '더한 줄을 지워 보세요' : '문서를 눌러 적어 보세요',
      };
    } },

  { id: 'ours', name: '우리 서버라면', init: () => ({ guess: '', iam: 0, key: 0, q: '' }),
    act: (s, a, v) => { s.q = a === 'q' ? v : ''; if (a === 'guess') s.guess = v; if (a === 'put' && s.guess) s[v] = s[v] ? 0 : 1; },
    view: (s) => {
      const r = { same: 1, s3: 1, kms: s.iam, key: s.key }, on = open(r, 1), lock = !s.guess;
      const why = s.iam && s.key ? '두 곳에 적어도 되지만, 하나를 지워도 그대로 열려요.' : s.iam ? '서버의 IAM 정책에만 적어도 통해요.' : '키 주인이 같은 계정의 역할을 키 정책에 바로 적으면, 키를 쓸 허락은 그것만으로 충분해요.';
      return {
        ctx: '상영관은 이제 세 편을 모두 읽어요', title: '이번에는 영상을 산 손님이 못 받아요',
        text: `${ui.talk('「첫눈」을 산 손님', '“로그인해서 ‘받기’를 눌렀는데 AccessDenied라고 나와요.”')}<p>손님은 우리 서버가 만들어 준 [[서명된 주소|presign]]로 받아요. 이 주소는 <b>우리 서버의 권한으로</b> 열려요. 그래서 서버가 못 여는 파일은 손님도 못 열어요. 「첫눈」을 올린 담당자의 역할에는 키를 쓸 허락을 줬는데, 서버에는 빠뜨렸던 거예요.</p>`,
        board: lanes([lane('server', '우리 서버', '역할 film-server → 「첫눈」', on, s.iam || s.key), lane('buyer', '「첫눈」을 산 손님', '서버가 서명한 주소 → 「첫눈」', on, s.iam || s.key)])
          + us(doc('우리 서버 [[역할|role]]의 [[IAM 정책|iam]]', '', line(...READ) + (s.iam ? line(...DEC, 1) : ''), fix('put', 'iam', s.iam ? '적은 줄 지우기' : '키를 쓸 허락을 적기', s.iam, lock))
            + doc('[[키 정책|keypolicy]]', '[[KMS 키|kms]] film-key', ROOT + line('상영관의 cinema-sync: 이 키로 잠금을 풀어도 된다') + (s.key ? line('우리 서버의 film-server: 이 키로 잠금을 풀어도 된다', 'kms:Decrypt', 1) : ''), fix('put', 'key', s.key ? '적은 줄 지우기' : '여기에 우리 서버를 적기', s.key, lock), 1)),
        ask: ui.opts('guess', s.guess, [['two', '두 곳 모두', '상영관 때처럼 IAM 정책과 키 정책에'], ['one', '둘 중 한 곳만']], '우리 서버에게는 키를 쓸 허락을 몇 곳에 적어야 할까요?', s.iam || s.key)
          + (s.guess && !on ? '<p>이제 그림의 문서를 눌러 적어 보세요.</p>' : '')
          + (on ? ui.fb('ok', s.guess === 'one' ? '예상대로 한 곳이면 돼요. 손님도 받아요' : '예상과 달리 한 곳이면 돼요. 손님도 받아요', `우리 서버는 키와 <b>같은 계정</b>이에요. ${why}</p><p>어느 한쪽에 적어도 돼요. 다만 IAM 정책만으로 통하는 것은 <b>키 정책의 첫 줄</b> 덕분이에요. 키는 버킷보다 엄해서, 키 정책에 이 줄이 없으면 같은 계정의 IAM 정책에 허락을 적어도 통하지 않아요.</p><p>정리하면 <b>버킷과 키를 따로</b> 따져요. 하나마다 주인이 요청하는 쪽과 같은 계정인지 보고, 같으면 한쪽에, 다르면 양쪽에 적어요.`)
            + ui.tryq(s.q, '우리 계정에 자막 서버를 새로 만들었어요. 그 역할에는 아직 아무 허락도 없어요. 「첫눈」을 읽게 하려면 문서를 가장 적게 몇 장 고치면 될까요?', [['1', '한 장', '자막 서버의 IAM 정책'], ['2', '두 장', '자막 서버의 IAM 정책, 키 정책'], ['3', '세 장', '자막 서버의 IAM 정책, 버킷 정책, 키 정책']], {
              1: ['맞아요. 한 장에 두 줄이에요', '버킷도 키도 자막 서버와 같은 계정의 것이라, 각각 한쪽이면 돼요. 자막 서버의 IAM 정책에 S3 읽기와 <code>kms:Decrypt</code>를 한 줄씩 적어요. 다른 회사의 서버였다면 버킷 정책과 키 정책에도 적어야 해서 세 장이에요.'],
              2: ['열리지만, 한 장이 남아요', '버킷도 키도 자막 서버와 같은 계정의 것이에요. 키를 쓸 허락도 IAM 정책 한쪽에만 적으면 돼요.'],
              3: ['그것은 다른 계정일 때예요', '자막 서버는 버킷, 키와 같은 계정이에요. 버킷과 키를 하나씩 따져서, 각각 몇 쪽에 적어야 하는지 다시 보세요.'] }) : ''),
        ok: on, next: '내 말로 정리하기', wait: s.guess ? '문서를 눌러 적어 보세요' : '예상부터 골라 보세요',
      };
    } },

  (() => {
    const o = sayStep({
      ctx: '상영관도, 우리 손님도 「첫눈」을 잘 받아요', title: '동료가 물어요',
      text: ui.talk('동료', '“「첫눈」을 상영관에 열어 줄 때는 문서를 두 장 고쳤는데, 우리 서버 때는 한 장만 고쳤네요. 빠뜨린 것 아니에요?”') + '<p>왜 다른지 떠올리며 답해 보세요. 그림의 스위치는 마음대로 눌러 봐도 돼요.</p>',
      marks: ['상영관은 <b>다른 계정</b>이라, 요청하는 쪽과 주인 쪽이 모두 허락해야 한다', '우리 서버는 <b>같은 계정</b>이라, 한쪽의 허락만 있어도 된다. 키를 IAM 정책에만 적어도 되는 것은 키 정책의 첫 줄 덕분이다', 'KMS 키로 잠근 파일은 S3 허락과 따로 <b>키를 쓸 허락</b>이 있어야 한다'],
      exam: '“다른 계정이 읽어야 한다”가 보이면 버킷 정책을, “KMS로 암호화”가 보이면 <code>kms:Decrypt</code>와 키 정책을 함께 떠올려요.',
      after: 'S3 실습 「원본 영상은 집에서 안 열려야 해요」로 이어져요. 다음에는 거꾸로, 너무 잘 열려서 생긴 일이에요.',
      board: () => '', link: ['/labs/saa-05-road', '다음 실습으로'],
    });
    const init0 = o.init, act0 = o.act, view0 = o.view;
    return Object.assign(o, {
      init: () => Object.assign(init0(), { who: 'cin', lock: 1, r: { s3: 1, bkt: 1, kms: 1, key: 0 } }),
      act: (s, a, v) => { act0(s, a, v); if (a === 'who') s.who = v; if (a === 'lock') s.lock = +v; if (a === 'f') s.r[v] = s.r[v] ? 0 : 1; },
      view: (s) => {
        const v = view0(s), cin = s.who === 'cin', r = Object.assign({ same: !cin }, s.r), who = cin ? '상영관' : '우리 서버', sw = (k, t) => `<button type="button" class="sw" role="switch" data-act="f" data-val="${k}" aria-checked="${!!s.r[k]}"><span>${t}</span><i></i></button>`;
        v.board = `<p class="cap">마음대로 바꿔 보기 · 키 정책 한 곳을 일부러 비워 뒀어요</p>${ui.seg('who', s.who, [['cin', '상영관 (다른 계정)'], ['srv', '우리 서버 (같은 계정)']], '요청하는 쪽')}${ui.seg('lock', String(s.lock), [['0', '암호화: S3가 관리하는 키'], ['1', '암호화: 우리 KMS 키']], '영상의 암호화')}`
          + `<div class="two">${(cin ? them : us)(`<div class="doc"><b>${who} [[역할|role]]의 [[IAM 정책|iam]]</b>${sw('s3', 'S3 읽기')}${sw('kms', '키로 잠금 풀기')}</div>`)}<div class="acc us"><header>버킷과 키의 주인</header><div class="doc"><b>[[버킷 정책|bucketpolicy]]</b>${sw('bkt', cin ? '상영관을 적었다' : '우리 서버를 적었다')}</div><div class="doc key"><b>[[키 정책|keypolicy]] · [[KMS 키|kms]]</b>${sw('key', cin ? '상영관을 적었다' : '우리 서버를 적었다')}</div></div></div>`
          + lanes([lane(cin ? 'cinema' : 'server', who, cin ? '상영관 계정에서 온 요청' : '우리 계정에서 온 요청', open(r, s.lock))]);
        return v;
      },
    });
  })(),
];

const WORDS = {
  account: ['AWS 계정', 'AWS를 쓰는 회사나 팀마다 따로 갖는 공간이에요. 버킷, 키, 역할은 모두 어느 한 계정의 것이고, 처음에는 다른 계정이 손댈 수 없어요.'],
  s3: ['S3와 버킷', 'S3는 파일을 통째로 올리고 내려받는 AWS의 저장소예요. 파일을 담는 통을 버킷이라고 불러요. 우리 버킷의 이름은 <code>stage-film</code>이에요.'],
  role: ['역할(Role)', '프로그램에 맡기는 AWS의 신분이에요. 이 신분으로 무엇을 해도 되는지는 역할에 붙인 IAM 정책에 적어요.'],
  iam: ['IAM 정책', '<b>요청하는 쪽</b>에 붙이는 문서예요. “이 역할은 무엇을 해도 된다”를 적어요. 문서에는 허락을 <code>Allow</code>(허용)라고 적어요. IAM(Identity and Access Management)은 AWS에서 신분과 허락을 관리하는 서비스예요.'],
  bucketpolicy: ['버킷 정책', '<b>버킷</b>에 붙이는 문서예요. “누가 이 버킷에서 무엇을 해도 된다”를 버킷 주인이 적어요. CloudFront는 방문자에게 파일을 내주는 AWS 서비스인데, 홈페이지의 예고편을 꺼내 가라고 유출 뒤에 적어 뒀어요.'],
  bpa: ['퍼블릭 액세스 차단', '버킷이 “누구나”에게 열리는 것을 막는 안전장치예요. 이름을 콕 집어 허락한 상대는 막지 않아요. 다만 같은 버킷 정책에 “누구나” 줄이 섞여 있으면, 이름을 적은 다른 계정도 함께 막혀요.'],
  kms: ['KMS (Key Management Service)', '암호화에 쓰는 키를 만들고 지키는 AWS 서비스예요. 키 자체를 내주지 않고, 허락받은 요청만 잠그고 풀게 해 줘요. 여기서는 우리가 만든 키 <code>film-key</code>를 써요.'],
  keypolicy: ['키 정책', '<b>KMS 키</b>에 붙이는 문서예요. “누가 이 키를 써도 된다”를 키 주인이 적어요. 어느 키에나 반드시 있어요.'],
  presign: ['서명된 주소 (미리 서명된 URL, presigned URL)', '권한을 가진 쪽이 자기 서명과 기한을 붙여 만든 주소예요. 이 주소로 온 요청은 만든 쪽, 여기서는 우리 서버의 권한으로 다뤄요.'],
};
const NOTES = [
  { t: '허락이 적히는 두 쪽', b: '요청하는 쪽에는 IAM 정책, 주인 쪽에는 버킷 정책이나 키 정책이 있어요.' },
  { on: 'both', t: '다른 계정이면 양쪽', b: '같은 계정이면 한쪽의 허락으로 충분하고, 다른 계정이면 양쪽이 모두 허락해야 해요. 다만 KMS 키는 키 정책에 처음부터 있던 첫 줄이 있어야 IAM 정책 한쪽으로 통해요. 어느 쪽에든 “거부”가 적혀 있으면 거부가 이겨요. 이 실습에는 거부 문장이 없어요.' },
  { on: 'both', t: '우리 계정의 역할을 빌려주는 방법도 있어요', b: '우리 계정에 역할을 만들어 상영관이 그 역할을 맡게 해도 돼요. 다만 상영관 프로그램은 읽은 영상을 자기네 버킷에 곧바로 복사해요. 빌린 역할로 하면 상영관 버킷에 쓸 허락도 그 역할과 상영관의 버킷 정책 양쪽에 따로 적어야 해요.' },
  { on: 'both', t: '상영관에도 서명된 주소를 주면?', b: '그래도 받을 수 있어요. 다만 서명된 주소는 길어야 7일이고, 우리 서버처럼 역할로 서명하면 길어야 6시간쯤이에요. 그래서 상영관 프로그램이 영상을 받을 때마다 우리 서버에 주소를 달라고 하게, 양쪽 프로그램을 모두 고쳐야 해요. 역할에 허락하면 상영관이 쓰던 프로그램 그대로 가져가요.' },
  { on: 'look', t: 'KMS와 kms:Decrypt', b: 'KMS는 암호화 키를 만들고 지키는 서비스예요. KMS 키로 잠근 파일을 읽으면 S3가 그 요청의 신분으로 KMS에 풀어 달라고 해요. 그래서 읽는 쪽에 <code>kms:Decrypt</code> 허락이 있어야 해요. 실제 오류 글에 키 이야기가 함께 나오기도 하니, 그럴 때는 키부터 보면 돼요.' },
  { on: 'look', t: '암호화 설정은 새로 올린 것부터', b: '이 이야기에서는 유료 영상을 올릴 때마다 우리 키를 골랐어요. 버킷의 기본 암호화를 바꿔도 이미 있던 파일은 그대로예요. 예전 파일은 다시 올리지 않고 암호화만 바꾸는 방법(<code>UpdateObjectEncryption</code>)이 따로 있어요.' },
  { on: 'key', t: '다른 계정과 KMS', b: '버킷도 키도 우리 것이면 버킷 정책, 키 정책, 상대 역할의 IAM 정책(S3와 KMS)이 모두 있어야 해요. 주인이 서로 다르면 따로 따져요. 우리 버킷에 있지만 제작사의 키로 잠근 파일을 우리 서버가 읽는다면, 버킷은 한쪽이면 되고 키는 제작사의 키 정책과 우리 IAM 정책 양쪽에 적어요.' },
  { on: 'key', t: '키는 세 가지예요', b: '“S3가 관리하는 키”는 S3가 알아서 풀어 줘서 키를 쓸 허락이 필요 없어요. KMS의 키는 둘로 나뉘어요. 우리가 만든 키는 키 정책을 고칠 수 있어요. AWS가 만들어 둔 KMS 키 <code>aws/s3</code>는 고칠 수 없어서 다른 계정에 열어 줄 수 없어요.' },
  { on: 'ours', t: '키 정책의 첫 줄', b: '키를 만들면 보통 “우리 계정 안에서는 IAM 정책에 허락이 있으면 이 키를 사용해도 된다”는 줄이 들어 있어요. 이 줄이 없으면 IAM 정책에만 적어서는 키를 쓸 수 없어요.' },
  { t: '이 모형의 단순화', b: '회사, 이름, 숫자는 가상이에요. 파일 목록을 보려면 <code>s3:ListBucket</code> 허락이 따로 필요한데, 상영관은 파일 이름을 미리 알아서 읽기만 허락했어요. 목록은 버킷에, 읽기는 그 안의 파일(<code>/*</code>)에 허락해요. 예고편까지 우리 키로 암호화한다면 CloudFront에도 키를 쓸 허락이 필요해요.' },
  { t: '근거', b: '<a href="https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html" target="_blank" rel="noopener">다른 계정의 요청</a> · <a href="https://repost.aws/knowledge-center/cross-account-access-denied-error-s3" target="_blank" rel="noopener">다른 계정과 KMS로 암호화한 파일</a> · <a href="https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-default.html" target="_blank" rel="noopener">기본 키 정책</a> · <a href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html" target="_blank" rel="noopener">기본 암호화</a>' },
];
startLab({ key: 'saa-05-lock.v1', steps, words: WORDS, notes: NOTES });
