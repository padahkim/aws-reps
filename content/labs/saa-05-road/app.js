/* 원본 영상은 집에서 안 열려야 해요. 판단은 모두 can() 한 곳에서 한다.
   q = { road: 'vpce' 엔드포인트 | 'nat' | 'net' 집 인터넷, raw: 원본 폴더인가 }
   w = { iam: 역할의 IAM 정책에 읽기 허용이 있나, eff: 'allow'|'deny'|'' 버킷 정책의 문장, by: 'eq' 이 엔드포인트로 오면 | 'ne' 오지 않으면 }
   거부가 하나라도 맞으면 거부. 아니면 허용이 하나라도 맞을 때 통과. */
const hit = (w, q) => q.raw && (w.by === 'eq' ? q.road === 'vpce' : q.road !== 'vpce');
const can = (w, q) => !(w.eff === 'deny' && hit(w, q)) && !!(w.iam || (w.eff === 'allow' && hit(w, q)));
const ROLE = { iam: 1 };
/* 네 요청: 편집용 1호 원본, 2호 원본, 집 원본, 집 예고편. rt = 2호의 서브넷에 엔드포인트 길이 있나 */
const four = (w, rt) => ({ one: can(w, { road: 'vpce', raw: 1 }), two: can(w, { road: rt ? 'vpce' : 'nat', raw: 1 }), home: can(w, { road: 'net', raw: 1 }), tr: can(w, { road: 'net', raw: 0 }) });

/* ── 그림 ── */
const COL = { yes: '#15803d', alarm: '#b03a08', no: '#9a978b', sad: '#b03a08', idle: '#8b93a7' };
const tone = (on, want) => (on ? (want ? 'yes' : 'alarm') : want ? 'sad' : 'no');
/* r 이 없으면 길만 그린다 */
function map(r, rt, go, small) {
  const t = r ? { one: tone(r.one, 1), two: tone(r.two, 1), home: tone(r.home, 0) } : { one: 'idle', two: 'idle', home: 'idle' };
  const marks = [], road = (d, k, x, y) => { marks.push(mark(k, x, y)); return `<path class="rd ${go ? 'go' : ''}" d="${d}" stroke="${COL[t[k]]}"/>`; };
  const mark = (k, x, y) => (r ? (r[k] ? `<circle cx="${x}" cy="${y}" r="5" fill="${COL[t[k]]}"/>` : `<circle cx="${x}" cy="${y}" r="9" fill="#fff"/><path d="m${x - 5} ${y - 5} 10 10m0-10-10 10" stroke="${COL[t[k]]}" stroke-width="3" stroke-linecap="round"/>`) : '');
  const pc = (x, y, n, ip) => `<rect x="${x}" y="${y}" width="92" height="42" rx="8" fill="#fff" stroke="#6bbccb" stroke-width="1.500"/><text x="${x + 46}" y="${y + 18}" font-size="12.500" text-anchor="middle" fill="#1b1f2a">${n}</text><text class="mn" x="${x + 46}" y="${y + 33}" font-size="10.500" text-anchor="middle" fill="#4b5262">${ip}</text>`;
  return `<div class="map ${small ? 'small' : ''}"><svg viewBox="0 0 340 262" role="img" aria-label="컴퓨터 세 대가 버킷으로 가는 길"><rect x="4" y="6" width="176" height="158" rx="12" fill="#eef9fb" stroke="#6bbccb" stroke-width="1.500"/><text x="14" y="24" font-size="12.500" fill="#0b6478">우리 회사의 VPC</text>`
    + road('M104 57H258', 'one', 244, 57) + (rt ? road('M104 128h14q12 0 12-12v-32q0-12 12-12h118', 'two', 244, 72) : road('M104 128h94q12 0 18 10l14 24h40q12 0 12-12V108', 'two', 280, 122)) + road('M104 232h124q12 0 12-12v-26q0-10 10-10h48q12 0 12-12V108', 'home', 308, 122)
    + pc(12, 36, '편집용 1호', '10.0.1.15') + pc(12, 107, '편집용 2호', '10.0.2.20') + pc(12, 211, '집 노트북', '203.0.113.50')
    + `<rect x="146" y="${rt ? 44 : 45}" width="68" height="${rt ? 40 : 25}" rx="8" fill="#0e7f96"/><text x="180" y="${rt ? 68 : 62}" font-size="11.500" text-anchor="middle" fill="#fff">엔드포인트</text>${`<rect x="156" y="115" width="48" height="25" rx="8" fill="#fff" stroke="#8b93a7" stroke-width="1.500"/><text x="180" y="132" font-size="11.500" text-anchor="middle" fill="#4b5262">NAT</text><text class="mn" x="100" y="156" font-size="10" fill="#4b5262">${rt ? '' : '198.51.100.7'}</text>`}`
    + '<rect x="222" y="158" width="100" height="30" rx="15" fill="#fff" stroke="#c9c6ba" stroke-width="1.500"/><text x="272" y="178" font-size="12" text-anchor="middle" fill="#4b5262">S3의 공개 주소</text>'
    + '<path d="M258 38h74l-7 58q-1 6-7 6h-46q-6 0-7-6z" fill="#fff" stroke="#6b46c1" stroke-width="2"/><text x="295" y="62" font-size="12.500" text-anchor="middle" fill="#5733a6">S3 버킷</text><text class="mn" x="295" y="80" font-size="11.500" text-anchor="middle" fill="#5733a6">raw/</text>' + marks.join('') + '</svg></div>';
}
const lane = (who, how, on, want) => { const t = tone(on, want); return `<div class="lane ${t}"><i style="background:${COL[t]}"></i><div><b>${who}</b><small>${how}</small></div><span class="r">${on ? '열려요' : '거부됨'}</span></div>`; };
const lanes = (a) => `<div class="lanes">${a.join('')}</div>`;
const four4 = (r) => lanes([lane('편집용 1호', 'VPC 안 · 원본', r.one, 1), lane('편집용 2호', 'VPC 안 · 원본', r.two, 1), lane('집에서 원본', '집 노트북 · raw/', r.home, 0), lane('집에서 예고편', '집 노트북 · trailer/', r.tr, 1)]);
const line = (deny, t, code, cls) => `<div class="ln1 ${cls || ''}"><em class="${deny ? 'd' : ''}">${deny ? '거부' : '허용'}</em><span>${t}${code ? `<code>${code}</code>` : ''}</span></div>`;
const doc = (name, sub, body, btn, net) => `<div class="doc ${net ? 'net' : ''}"><b>${name}${sub ? `<small>${sub}</small>` : ''}</b>${body}${btn ? `<div class="fixes">${btn}</div>` : ''}</div>`;
const fix = (v, t, on) => `<button type="button" class="fix" data-act="fix" data-val="${v}" aria-pressed="${!!on}">${t}</button>`;
const IAMDOC = doc('편집 역할 film-edit의 [[IAM 정책|iam]]', '자막, 색 보정 역할도 같은 모양', line(0, '버킷 안의 모든 파일을 읽어도 된다', 's3:GetObject · stage-film/*'));
const json = (w) => `<div class="pol"><small>버킷 정책 · 저장된 문장</small><pre>"Effect": <mark>"${w.eff === 'deny' ? 'Deny' : 'Allow'}"</mark>,
"Principal": ${w.eff === 'deny' ? '"*"' : '{ "AWS": "…:role/film-edit" }'},
"Action": "s3:GetObject",
"Resource": "arn:aws:s3:::stage-film/raw/*",
"Condition": { <mark>"${w.by === 'eq' ? 'StringEquals' : 'StringNotEquals'}"</mark>: {
  "aws:SourceVpce": "vpce-1a2b" } }</pre></div>`;
const DENY = ['<b>raw/</b>는 우리 엔드포인트 vpce-1a2b로 오지 않은 요청이면 <b>누구든</b> 읽을 수 없다', 'StringNotEquals · aws:SourceVpce'];

/* ── 장면 ── */
const LOG = [
  ['a', '10:12', 'raw/summer-island.mov', '10.0.1.15', 'vpce-1a2b'],
  ['b', '13:05', 'raw/summer-island.mov', '198.51.100.7', '(비어 있음)'],
  ['c', '21:40', 'raw/summer-island.mov', '203.0.113.50', '(비어 있음)'],
  ['d', '21:55', 'trailer/summer-island.mp4', '203.0.113.50', '(비어 있음)'],
];
const steps = [
  { id: 'log', name: '약속을 어긴 기록', init: () => ({ row: '' }),
    act: (s, a, v) => { if (a === 'row') s.row = v; },
    view: (s) => {
      const R = {
        a: ['', '이 기록은 약속대로예요', '<code>10.0.1.15</code>는 VPC 안의 편집용 1호예요. 원본을 VPC 안에서 열었어요.'],
        b: ['', '이 기록도 약속대로예요', '<code>198.51.100.7</code>은 회사의 [[NAT|nat]] 주소예요. VPC 안의 편집용 2호가 이 문으로 나가서 버킷에 갔어요. 그래서 1호와 달리 엔드포인트 칸이 비어 있어요.'],
        d: ['', '집에서 열었지만 예고편이에요', '약속은 원본 폴더 <code>raw/</code>에 대한 거예요. 예고편은 집에서 확인해도 돼요.'],
        c: ['ok', '찾았어요. 누군가 집 노트북에서 원본을 내려받았어요', '역할은 네 기록 모두 <code>film-edit</code>이고, 읽어도 된다는 허락도 똑같아요. 정책에는 이것을 <b>허용(Allow)</b>이라고 적어요. 다른 것은 <b>들어온 길</b>뿐이에요.</p><p>이 역할의 허용을 빼면 VPC 안에서 하던 편집도 멈춰요. 집에서는 이 역할을 못 쓰게 하는 방법도 있어요. 하지만 역할을 쓰기 시작하면 몇 시간짜리 출입증(임시 자격 증명)을 받는데, VPC 안에서 받은 것을 집으로 가져가도 통해요. 그러니 막을 것은 사람도 역할도 아니고 <b>길</b>이에요.'],
      }[s.row];
      return {
        ctx: '영상 유출이 있고 몇 달 뒤 · 공연 영상을 파는 작은 회사', title: '원본은 VPC 안에서만 열기로 했는데요',
        text: `<p>지금까지는 우리가 찍은 공연만 팔았어요. 이제 공연을 만든 제작사가 직접 찍어 둔 원본도 받아, AWS의 저장소인 [[S3 버킷|s3]]의 <code>raw/</code> 폴더에 두고 편집해요. 아직 공개 전이라, 지난 유출을 아는 제작사가 조건을 하나 걸었어요. <b>원본은 회사의 [[VPC|vpc]] 안에 있는 컴퓨터로만 열 것.</b> 어기면 다음 공연을 맡기지 않겠대요.</p><p>원본은 편집, 자막, 색 보정 담당이 읽어요. 담당마다 AWS에서 쓰는 신분인 [[역할(Role)|role]]이 따로 있고, 편집자들은 모두 <code>film-edit</code>을 써요. 편집용 컴퓨터는 책상 위가 아니라 <b>우리 VPC 안에 띄운 가상 서버(EC2)</b>예요. 편집자는 그 화면만 넘겨받아 일해요. 이렇게 일하면 내려받은 원본은 VPC 안의 컴퓨터에만 남아요. 집에서는 노트북에서 같은 역할로 예고편만 확인하기로 했어요.</p>${ui.todo('어제 [[기록|trail]]의 ‘온 주소’를 그림 속 주소와 견줘 보고, 약속을 어긴 기록 하나를 눌러 보세요.')}`,
        board: map(null, 0, 0, 1) + `<p class="cap">VPC에서 S3로 가는 문은 둘이에요: [[엔드포인트|vpce]], [[NAT|nat]]. NAT와 집에서는 [[S3의 공개 주소|pub]]로 가요.</p><p class="cap">어제 film-edit 역할로 읽은 [[기록|trail]] (가상 값)</p><div class="logs">${LOG.map(([k, t, f, ip, e]) => `<button type="button" data-act="row" data-val="${k}" aria-pressed="${s.row === k}"><time>${t}</time><b>${f}</b><span>온 주소 <code>${ip}</code> · 엔드포인트 <code>${e}</code></span></button>`).join('')}</div>`,
        ask: R ? ui.fb(...R) : '', ok: s.row === 'c', next: '집에서 오는 길만 막아 보기', wait: '약속을 어긴 기록을 눌러 보세요',
      };
    } },

  { id: 'deny', name: '문장 고쳐 쓰기', init: () => ({ eff: 'allow', by: 'eq', run: '' }),
    act: (s, a, v) => { if (a === 'eff') s.eff = v; if (a === 'by') s.by = v; if (a === 'run') s.run = `${s.eff}-${s.by}`; },
    view: (s) => {
      const cur = `${s.eff}-${s.by}`, seen = s.run === cur, [eff, by] = s.run.split('-'), w = Object.assign({}, ROLE, s.run ? { eff, by } : { eff: '' }), r = four(w, 0);
      const R = {
        'allow-eq': ['', '집에서도 그대로 열려요', '역할의 IAM 정책에 “모든 파일을 읽어도 된다”가 이미 있어요. 허용은 <b>더해질 뿐</b>이라, 좁은 허용을 하나 더 적어도 먼저 있던 넓은 허용이 그대로 통해요.'],
        'allow-ne': ['', '집에서도 그대로 열려요', '밖에서 온 요청에 허용을 하나 더 준 셈이에요. 허용을 아무리 고쳐 적어도, 역할에 이미 있는 허용은 줄어들지 않아요.'],
        'deny-eq': ['', '거꾸로 됐어요', '엔드포인트로 온 편집용 1호가 막히고, 다른 길로 온 2호와 집은 그대로 열려요. 막을 것은 엔드포인트로 <b>오지 않은</b> 요청이에요.'],
        'deny-ne': ['ok', '집에서는 원본이 안 열려요', '<b>거부는 허용을 이겨요.</b> 허용이 없어서 막히는 것과 달라요. 역할에 허용이 있어도, 거부 문장에 하나라도 걸리면 막혀요. 저장된 문장에 누구나를 뜻하는 <code>"*"</code>가 있지만, 여는 문장이 아니라 막는 문장이라 [[퍼블릭 액세스 차단|bpa]]이 켜져 있어도 저장돼요. 예고편은 <code>raw/</code>가 아니라서 집에서도 그대로 볼 수 있어요.</p><p>그런데 VPC 안의 편집용 2호도 함께 막혔어요.'],
      }[s.run];
      return {
        ctx: '같은 역할이 집에서도 원본을 열 수 있어요', title: '집에서 온 원본 요청만 막으려면?',
        text: `<p>[[버킷 정책|bucketpolicy]]에는 <b>어느 길로 왔는지</b>를 조건으로 적을 수 있어요. 편집용 1호가 지나는 길이 회사의 [[엔드포인트|vpce]] <code>vpce-1a2b</code>예요.</p><p>원본을 읽는 역할은 편집, 자막, 색 보정 셋이에요. 역할마다 IAM 정책에 조건을 붙여도 되지만 하나만 빠뜨려도 새요. 그래서 버킷 한 곳에 적을게요.</p>${ui.talk('동료', '“우리 엔드포인트로 오면 허용이라고 적으면 끝 아니에요?”')}`,
        board: map(r, 0, seen) + four4(r) + IAMDOC + (s.run ? json(w) : doc('[[버킷 정책|bucketpolicy]]', 'stage-film', '<p>원본에 대한 문장은 아직 없어요.</p>')),
        ask: `<div class="sen"><small>버킷 정책에 적을 문장 · 허용은 film-edit에게, 거부는 모두에게</small><span><b>raw/</b> 폴더를 읽는 요청이 회사 엔드포인트로</span>${ui.seg('by', s.by, [['eq', '오면'], ['ne', '오지 않으면']], '조건')}${ui.seg('eff', s.eff, [['allow', '허용한다'], ['deny', '거부한다']], '허용 또는 거부')}</div>`
          + ui.go('run', seen ? '이 문장으로 해 봤어요' : '저장하고 네 요청을 다시 보내 보기', seen) + (seen ? ui.fb(...R) : ''),
        ok: s.run === 'deny-ne', next: '2호는 왜 막혔을까요?', wait: '문장을 고쳐 저장해 보세요',
      };
    } },

  { id: 'route', name: '2호의 길', init: () => ({ at: '' }),
    act: (s, a, v) => { if (a === 'fix') s.at = s.at === v ? '' : v; },
    view: (s) => {
      const t = s.at, rt = t === 'rt', w = { iam: 1, eff: t === 'del' || t === 'role' ? '' : 'deny', by: 'ne' }, r = four(w, rt);
      const R = {
        del: ['', '2호는 열리는데, 집도 다시 열려요', '거부 문장이 없으면 처음으로 돌아가요. 역할의 허용만 남아서 어느 길로 와도 통해요.'],
        role: ['', '2호는 열리는데, 집도 다시 열려요', '집에서도 같은 역할 <code>film-edit</code>을 써요. 역할을 예외로 두면 길을 따진 보람이 없어져요.'],
        rt: ['ok', '이제 VPC 안의 두 대만 원본을 열어요', '고칠 것은 정책이 아니라 2호의 길이었어요. 표를 엔드포인트에 연결하면 <b>S3로 가는 줄이 저절로</b> 들어가요. 라우팅 테이블은 <b>더 자세히 적힌 줄</b>을 먼저 따라요. S3로 가는 것만 엔드포인트로 가고, 나머지는 그대로 NAT로 나가요. S3로 가는 이런 문을 <b>게이트웨이 엔드포인트</b>라고 하고, 추가 요금이 없어요.</p><p>회사의 NAT 주소를 예외로 더하는 방법도 있어요. 다만 NAT로 나간 요청은 모두 거부에서 빠지고, NAT를 지나간 양만큼 요금도 나와요.</p><p>나중에 VPC를 하나 더 만들어 엔드포인트가 둘이 되면, 거부 문장을 더하지 않고 <b>같은 조건에 번호를 둘 다</b> 적어요. 그러면 둘 중 어느 것으로도 오지 않은 요청만 막혀요.'],
      }[t];
      return {
        ctx: '거부 문장을 적자 집은 막혔지만, VPC 안의 2호도 막혔어요', title: '2호는 VPC 안에 있는데 왜 막혔을까요?',
        text: '<p>어제 13:05 기록이 2호가 보낸 요청이에요. [[엔드포인트|vpce]] 칸이 비어 있었죠. 2호가 있는 [[서브넷|subnet]]의 [[라우팅 테이블|rtb]]에는 1호와 달리 S3로 가는 길이 적혀 있지 않아요. 그래서 “그 밖의 모든 곳”을 따라 [[NAT|nat]]로 나가요.</p><p>버킷이 보기에는 집에서 온 요청과 같아요. 둘 다 엔드포인트 번호가 <b>아예 없는</b> 요청이에요. 번호가 없어도 “vpce-1a2b가 아니다”에 해당해서 거부돼요.</p>' + ui.todo('2호만 다시 열리게, 그림에서 고칠 곳을 하나 눌러 보세요.'),
        board: map(r, rt, t) + four4(r)
          + doc('2호 서브넷의 라우팅 테이블', '어디로 갈 때 어느 문으로', '<div class="rt"><span>VPC 안</span><span>바로 간다</span></div>' + (rt ? '<div class="rt new"><span>S3</span><span>엔드포인트</span></div>' : '') + '<div class="rt"><span>그 밖의 모든 곳</span><span>NAT</span></div>', fix('rt', rt ? '엔드포인트에 연결했어요' : '이 표를 엔드포인트에 연결하기', rt), 1)
          + doc('[[버킷 정책|bucketpolicy]]', 'stage-film · 원본에 대한 문장만', line(1, DENY[0] + (t === 'role' ? '. 단, <b>film-edit은 예외</b>' : ''), DENY[1], t === 'del' ? 'off' : t === 'role' ? 'new' : ''), fix('role', t === 'role' ? 'film-edit을 예외로 뒀어요' : 'film-edit은 예외로 두기', t === 'role') + fix('del', t === 'del' ? '문장을 지웠어요' : '거부 문장 지우기', t === 'del')),
        ask: R ? ui.fb(...R) : '', ok: rt, next: '제작사가 하나 더 부탁해요', wait: '그림에서 고칠 곳을 눌러 보세요',
      };
    } },

  { id: 'one', name: '허용이 한 줄뿐일 때', init: () => ({ at: '' }),
    act: (s, a, v) => { if (a === 'fix') s.at = s.at === v ? '' : v; },
    view: (s) => {
      const t = s.at, L = [lane('상영관의 VPC 안', '상영관의 엔드포인트로', true, 1), lane('상영관의 VPC 밖', '상영관 직원의 노트북', t !== 'cond' && t !== 'deny', 0), lane('영상을 산 손님', '우리 서버가 만들어 준 주소로', t !== 'deny', 1), lane('우리 서버', '우리 회사의 엔드포인트로', t !== 'deny', 1)];
      const R = {
        add: ['', '상영관의 VPC 밖에서도 그대로 열려요', '조건 없는 허용이 윗줄에 남아 있어요. 둘 가운데 하나만 맞아도 통하니, 좁은 허용을 더한 것은 아무 일도 하지 않아요.'],
        deny: ['', '우리 손님과 우리 서버까지 막혔어요', '<code>paid/</code>는 상영관만 쓰는 폴더가 아니에요. “상영관의 길로 오지 않으면 모두 거부”라고 적으니, 다른 길로 오던 모두가 걸렸어요.'],
        cond: ['ok', '상영관은 자기 VPC 안에서만 받아요', '상영관은 다른 계정이라 우리 쪽 허용이 꼭 있어야 하고, 상영관에 준 허용은 <b>이 한 줄뿐</b>이에요. 다른 허용이 없으니 이 줄만 좁히면 돼요.</p><p>원본은 달랐어요. 읽을 수 있는 역할이 여럿이라 허용이 <b>역할마다 흩어져</b> 있어서, 한 곳에서 거부했어요. 여기서도 상영관만 콕 집어 거부하면 결과는 같지만, 허용이 한 줄뿐일 때는 그 줄에 조건을 붙이는 쪽이 간단해요.'],
      }[t];
      return {
        ctx: '2호의 길도 이어 줘서, 이제 제작사의 원본은 VPC 안에서만 열려요', title: '상영관 회사가 영상을 자기 VPC 안에서만 받게 하려면?',
        text: `<p>상영관은 우리 영상을 극장에서 트는 회사로, [[AWS 계정|account]]도 달라요.</p>${ui.talk('제작사', '“편집이 끝난 완성본은 상영관에도 가죠? 상영관의 역할이 <b>파는 영상이 모인 paid/ 폴더를 통째로</b> 읽는다고 들었어요. 그 역할을 직원 노트북에서 쓰면 전 작품이 한꺼번에 나갈 수 있어요. 상영관의 VPC 안에서만 쓰게 해 주세요.”')}<p>상영관의 [[역할|role]] <code>cinema-sync</code>는 우리 버킷 정책에 적힌 허용 한 줄로 <code>paid/</code>의 영상을 가져가요. 같은 폴더를 우리 서버도 자기 역할의 허용으로 읽어요. 손님은 이 서버가 만들어 준 기한 있는 주소로, 산 영상 하나만 받아요.</p><p>극장에서 틀 영상만 골라 허용할 수도 있어요. 하지만 그 영상도 노트북으로 나갈 수 있고, 새 작품마다 정책을 고쳐야 해요. 상영관이 자기 쪽에서 막을 수도 있지만, 나중에 그쪽이 설정을 바꿔도 우리는 알 수 없어요. 그래서 우리 버킷에 적기로 했고, 상영관이 자기네 [[엔드포인트|vpce]] 번호 <code>vpce-9z8y</code>를 알려 줬어요.</p>${ui.todo('버킷 정책을 어떻게 고칠지 눌러 보세요.')}`,
        board: lanes(L)
          + doc('[[버킷 정책|bucketpolicy]]', 'stage-film · 예고편 문장은 그림에서 생략', line(0, `상영관의 cinema-sync는 <b>paid/</b>를 읽어도 된다${t === 'cond' ? '. 단, <b>vpce-9z8y로 왔을 때만</b>' : ''}`, 's3:GetObject · stage-film/paid/*' + (t === 'cond' ? ' · StringEquals aws:SourceVpce' : ''), t === 'cond' ? 'new' : '')
            + (t === 'add' ? line(0, '상영관의 cinema-sync는 vpce-9z8y로 왔을 때 <b>paid/</b>를 읽어도 된다', 'StringEquals · aws:SourceVpce', 'new') : '')
            + (t === 'deny' ? line(1, '<b>paid/</b>는 vpce-9z8y로 오지 않은 요청이면 <b>누구든</b> 읽을 수 없다', 'StringNotEquals · aws:SourceVpce', 'new') : '')
            + line(1, ...DENY),
          fix('add', t === 'add' ? '허용을 한 줄 더했어요' : '조건 붙은 허용을 한 줄 더하기', t === 'add') + fix('deny', t === 'deny' ? '거부를 한 줄 더했어요' : '원본처럼 거부를 한 줄 더하기', t === 'deny') + fix('cond', t === 'cond' ? '조건을 붙였어요' : '상영관의 허용에 조건 붙이기', t === 'cond')),
        ask: R ? ui.fb(...R) : '', ok: t === 'cond', next: '내 말로 정리하기', wait: '고칠 방법을 눌러 보세요',
      };
    } },

  (() => {
    const o = sayStep({
      ctx: '집 노트북에 받은 원본은 지우고 제작사에 알렸어요. 이제 원본은 우리 VPC에서만, 상영관은 자기 VPC에서만 열 수 있어요', title: '동료가 물어요',
      text: ui.talk('동료', '“제 버킷에 ‘우리 엔드포인트로 오면 허용’이라고 적었는데 집에서도 열려요. 왜 그래요? 고칠 때 뭘 조심해야 해요?”') + '<p>무슨 일이 있었는지 떠올리며 답해 보세요. 스위치를 마음대로 눌러 봐도 돼요.</p>',
      marks: ['역할에 <b>이미 허용이 있으면</b>, 좁은 허용을 더 적어도 줄어들지 않는다', '막으려면 “이 길로 오지 않으면 <b>거부</b>”라고 적는다. 거부는 허용을 이긴다', 'VPC 안의 컴퓨터도 <b>엔드포인트를 지나게</b> 길을 이어 둬야 함께 막히지 않는다'],
      exam: '“인터넷을 거치지 않고 S3로”가 보이면 게이트웨이 엔드포인트를, “정해진 VPC에서만”이 보이면 거기에 더해 <code>aws:SourceVpce</code>로 거르는 <code>Deny</code>(<code>StringNotEquals</code>)를 떠올려요.',
      after: 'S3를 누구에게 어떻게 열지 정하는 실습은 여기까지예요. 며칠 뒤에 이 장면만 다시 열어, 그림을 보지 않고 답해 보세요.',
      board: () => '', link: ['/', '실습 목록으로'],
    });
    const init0 = o.init, act0 = o.act, view0 = o.view;
    return Object.assign(o, {
      init: () => Object.assign(init0(), { w: { iam: 1, eff: 'allow', by: 'eq' }, rt: 0 }),
      act: (s, a, v) => { act0(s, a, v); if (a === 'eff' || a === 'by') s.w[a] = v; if (a === 'iam') s.w.iam = s.w.iam ? 0 : 1; if (a === 'rt') s.rt = s.rt ? 0 : 1; },
      view: (s) => {
        const v = view0(s), r = four(s.w, s.rt);
        v.board = `<p class="cap">마음대로 바꿔 보기 · 동료의 [[역할|role]]과 버킷도 우리와 같은 모양이에요</p>${four4(r)}${ui.sw('iam', s.w.iam, '역할의 IAM 정책에 읽기 허용이 있다')}${ui.sw('rt', s.rt, '2호도 엔드포인트로 간다')}<div class="sen"><small>[[버킷 정책|bucketpolicy]]: raw/를 읽는 요청이 회사 [[엔드포인트|vpce]]로</small>${ui.seg('by', s.w.by, [['eq', '오면'], ['ne', '오지 않으면']], '조건')}${ui.seg('eff', s.w.eff, [['allow', '허용한다'], ['deny', '거부한다']], '허용 또는 거부')}</div>` + map(r, s.rt);
        return v;
      },
    });
  })(),
];

const WORDS = {
  s3: ['S3와 버킷', 'S3는 파일을 통째로 올리고 내려받는 AWS의 저장소예요. 파일을 담는 통을 버킷이라고 불러요.'],
  role: ['역할(Role)', '프로그램이나 사람이 잠깐 맡는 AWS의 신분이에요. 무엇을 해도 되는지는 역할에 붙인 IAM 정책에 적어요. 편집용 컴퓨터와 편집자가 모두 <code>film-edit</code>을 맡아요.'],
  iam: ['IAM 정책', 'IAM(Identity and Access Management)은 AWS에서 신분과 허용을 관리하는 서비스예요. 그 정책은 요청하는 쪽, 여기서는 역할에 붙이는 문서예요. “이 역할은 무엇을 해도 된다”를 적어요.'],
  bucketpolicy: ['버킷 정책', '버킷에 붙이는 문서예요. 누가, 어떤 조건에서, 무엇을 해도 되는지 또는 하면 안 되는지 적어요. 버킷은 S3에서 파일을 담는 통이에요.'],
  bpa: ['퍼블릭 액세스 차단', '버킷이 “누구나”에게 열리는 것을 막는 S3의 안전장치예요. 지난 유출 뒤에 계정 전체에 켜 뒀어요.'],
  trail: ['CloudTrail', 'AWS에서 누가 무엇을 했는지 남기는 기록이에요. 파일을 읽은 것까지 남기려면 따로 켜야 해요. 온 주소와, 엔드포인트를 지났다면 그 번호도 남아요. 지나지 않았다면 실제 기록에는 그 칸이 아예 없을 수 있어요.'],
  vpc: ['VPC (Virtual Private Cloud)', 'AWS 안에 만든 우리만의 네트워크예요. 가상 서버인 EC2(Elastic Compute Cloud)를 여기에 띄워요. 사무실의 네트워크와는 다른 곳이에요.'],
  vpce: ['VPC 엔드포인트', 'VPC에서 인터넷을 거치지 않고 S3로 바로 가는 문이에요. 문마다 번호가 있고, 이 문으로 온 요청에는 그 번호가 함께 와요. 다른 길로 온 요청에는 번호가 없어요. 번호는 요청에 적어 보내는 값이 아니라, 지나온 길을 보고 AWS가 정하는 값이에요.'],
  nat: ['NAT 게이트웨이 (Network Address Translation)', 'VPC 안의 컴퓨터가 인터넷으로 나갈 때 지나는 문이에요. 밖에서는 컴퓨터의 주소 대신 이 문의 주소가 보여요.'],
  pub: ['S3의 공개 주소', '인터넷 어디서나 요청을 보낼 수 있는 S3의 주소예요. 집 노트북도, NAT로 나간 컴퓨터도 이 주소로 가요. 보낼 수 있다고 모두 열리는 것은 아니고, 허용이 있어야 열려요.'],
  subnet: ['서브넷', 'VPC를 나눈 구역이에요. 1호와 2호는 서로 다른 구역에 있어요.'],
  rtb: ['라우팅 테이블', '서브넷에서 나가는 길을 적은 표예요. “어디로 갈 때 어느 문으로”가 한 줄씩 적혀 있어요.'],
  account: ['AWS 계정', 'AWS를 쓰는 회사나 팀마다 따로 갖는 공간이에요. 다른 계정의 버킷을 읽으려면 그쪽과 이쪽이 모두 허용해야 해요.'],
};
const NOTES = [
  { t: '허용은 더해진다', b: 'IAM 정책과 버킷 정책의 허용은 합쳐서 봐요. 같은 계정이면 둘 중 하나만 있어도 통해요.' },
  { on: 'deny', t: '거부가 이긴다', b: '허용이 몇 개든 거부 문장 하나에 걸리면 막혀요. 이미 있는 허용을 좁히려면 거부를 적어요.' },
  { on: 'deny', t: 'aws:SourceVpce', b: '엔드포인트로 온 요청에만 들어 있는 값이에요. “이 번호가 아니면 거부”라고 적으면, 번호가 아예 없는 요청도 거부돼요. 허락할 엔드포인트가 여럿이면 한 조건에 번호를 모두 적어요. 거부 문장을 엔드포인트마다 따로 적으면, 한 문장이 다른 엔드포인트로 온 요청을 막아서 모두 막혀요. AWS 웹 콘솔에서 여는 것도 엔드포인트로 온 요청이 아니라서 막혀요.' },
  { on: 'route', t: 'S3 게이트웨이 엔드포인트', b: 'VPC 안에서, 라우팅 테이블에 연결한 서브넷만 이 문을 써요. 사무실 같은 VPC 밖의 네트워크는 이 문을 쓸 수 없어요. 추가 요금이 없어요. NAT 게이트웨이는 켜 둔 시간과 지나간 양만큼 요금을 내요.' },
  { on: 'one', t: '거부를 적을까, 조건을 붙일까', b: '허용이 여러 곳에 있으면 거부를 적어요. 허용이 한 줄뿐이면 그 줄에 조건을 붙여도 돼요. 거부를 적을 때는 같은 폴더를 쓰는 다른 요청이 걸리지 않는지 봐요.' },
  { t: '이 모형의 단순화', b: '회사, 주소, 번호는 가상이에요. 원본을 올리는 일과 KMS 키의 허용은 그리지 않았어요. 상영관 쪽 IAM 정책에는 읽기 허용이 이미 있는 것으로 뒀어요.' },
  { t: '근거', b: '<a href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/example-bucket-policies-vpc-endpoint.html" target="_blank" rel="noopener">엔드포인트와 버킷 정책</a> · <a href="https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html" target="_blank" rel="noopener">S3 게이트웨이 엔드포인트</a> · <a href="https://repost.aws/knowledge-center/s3-private-connection-no-authentication" target="_blank" rel="noopener">허용만으로는 밖을 못 막는 까닭</a> · <a href="https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html" target="_blank" rel="noopener">CloudTrail 기록의 내용</a>' },
];
startLab({ key: 'saa-05-road.v1', steps, words: WORDS, notes: NOTES });
