/* 카드 하나 = { 제목, 한 줄, 처음 상태, 그림(상태) → HTML, 시험 한 줄 }. 버튼의 data-s="키=값" 이 상태를 바꾼다. */
const FAST = matchMedia('(prefers-reduced-motion: reduce)').matches;
const svg = (b, v) => `<svg viewBox="${v || '0 0 52 52'}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
const I = {
  man: svg('<circle cx="26" cy="17" r="9" fill="#cbd6fa" stroke="#2f56d9" stroke-width="2.400"/><path d="M9 45c2-14 9-18 17-18s15 4 17 18z" fill="#f1f4fe" stroke="#2f56d9" stroke-width="2.400"/>'),
  cfn: svg('<rect x="5" y="8" width="42" height="36" rx="8" fill="#eef9fb" stroke="#0e7f96" stroke-width="2.400" stroke-dasharray="5 4"/><rect x="13" y="16" width="11" height="8" rx="2" fill="#0e7f96"/><rect x="28" y="16" width="11" height="8" rx="2" fill="#6bbccb"/><rect x="13" y="28" width="26" height="8" rx="2" fill="#6bbccb"/>'),
  srv: svg('<path d="m26 5 18 9v24l-18 9-18-9V14z" fill="#d8f0e4" stroke="#1f7a58" stroke-width="2.400"/><path d="m8 14 18 9 18-9M26 23v24" stroke="#1f7a58" stroke-width="2.400"/>'),
  db: svg('<path d="M9 12v28c0 9 34 9 34 0V12" fill="#d8f0e4" stroke="#1f7a58" stroke-width="2.400"/><ellipse cx="26" cy="12" rx="17" ry="6.500" fill="#f3fbf7" stroke="#1f7a58" stroke-width="2.400"/><path d="M9 26c0 9 34 9 34 0" stroke="#1f7a58" stroke-width="2"/>'),
  doc: svg('<path d="M11 5h20l10 10v32H11z" fill="#fff" stroke="#6b46c1" stroke-width="2.400"/><path d="M31 5v10h10" fill="#ece4fc" stroke="#6b46c1" stroke-width="2.400"/><path d="M18 24h16M18 31h16M18 38h10" stroke="#b9a3ea" stroke-width="2.800"/>'),
  scr: svg('<rect x="5" y="8" width="42" height="29" rx="4" fill="#fff" stroke="#4b5262" stroke-width="2.400"/><path d="M19 45h14M26 37v8M12 17h16M12 25h24" stroke="#8b909c" stroke-width="2.600"/>'),
  safe: svg('<rect x="7" y="7" width="38" height="36" rx="6" fill="#eff8f3" stroke="#1f7a58" stroke-width="2.400"/><circle cx="26" cy="25" r="8.500" fill="#fff" stroke="#1f7a58" stroke-width="2.400"/><path d="M26 20v5l3.500 3M13 43v4M39 43v4" stroke="#1f7a58" stroke-width="2.400"/>'),
  fn: svg('<rect x="6" y="6" width="40" height="40" rx="9" fill="#fff3e2" stroke="#c2770c" stroke-width="2.400"/><path d="M18 15h4l11 22h3M25 24l-8 13" stroke="#c2770c" stroke-width="3.200"/>'),
  code: svg('<rect x="5" y="8" width="42" height="36" rx="6" fill="#f1f4fe" stroke="#2f56d9" stroke-width="2.400"/><path d="m18 19-7 7 7 7M34 19l7 7-7 7M29 16l-6 20" stroke="#2f56d9" stroke-width="2.800"/>'),
  up: svg('<path d="M15 39c-13-1-11-18 1-17 2-14 23-13 23 1 11 1 10 16-1 16z" fill="#f1f4fe" stroke="#2f56d9" stroke-width="2.400"/><path d="M26 43V27m-6 6 6-7 6 7" stroke="#2f56d9" stroke-width="2.800"/>'),
  bucket: n => svg(`<path d="m7 13 5 29c0 5 28 5 28 0l5-29" fill="#d8f0e4" stroke="#1f7a58" stroke-width="2.400"/>${n ? '<path d="M17 20h8v10h-8zM28 23h8v10h-8zM20 33h8v7h-8z" fill="#fff" stroke="#1f7a58" stroke-width="1.800"/>' : ''}<ellipse cx="26" cy="13" rx="19" ry="5.500" fill="#f3fbf7" stroke="#1f7a58" stroke-width="2.400"/>`),
  gate: (o, n) => svg(`<path d="M6 47V9h40v38" stroke="#4b5262" stroke-width="3"/>${o ? '<path d="M9 12 18 17v28l-9 2zM43 12l-9 5v28l9 2z" fill="#bfe6cd" stroke="#15803d" stroke-width="2.200"/>' : `<path d="M9 12h34v35H9z" fill="#f7cbb5" stroke="#b03a08" stroke-width="2.200"/><path d="M26 12v35" stroke="#b03a08" stroke-width="2.200"/><circle cx="26" cy="29" r="${n ? 7 : 7}" fill="#fff" stroke="#b03a08" stroke-width="2.200"/><path d="M26 26v4" stroke="#b03a08" stroke-width="3"/>`}`),
  shield: on => svg(`<path d="M19 3 34 8v13c0 10-7 16-15 18C11 37 4 31 4 21V8z" fill="${on ? '#22b573' : '#eceae3'}" stroke="${on ? '#15803d' : '#c9c6ba'}" stroke-width="2.200"/>${on ? '<path d="m12 20 5 5 9-10" stroke="#fff" stroke-width="3.400"/>' : '<path d="M13 21h12" stroke="#b9b6aa" stroke-width="3"/>'}`, '0 0 38 42')
};
const node = (ic, b, t, c) => `<div class="node ${c || ''}">${ic}<b>${b.replace('CloudFormation', 'Cloud<wbr>Formation')}</b>${t ? `<span>${t}</span>` : ''}</div>`;
const arr = (t, c, back) => `<div class="arr ${c || ''}">${svg(`<path class="l" d="M3 9h${c === 'bad' ? 30 : 58}" stroke="currentColor" stroke-width="3"/>${c === 'bad' ? '<path d="m38 3 12 12m0-12L38 15" stroke="currentColor" stroke-width="3.400"/>' : '<path d="m55 3 7 6-7 6" stroke="currentColor" stroke-width="3"/>'}`, '0 0 66 18').replace('<svg', back ? '<svg style="transform:scaleX(-1)"' : '<svg')}${t || ''}</div>`;
const seg = (k, s, opts, label) => `<div class="seg" role="group"${label ? ` aria-label="${label}"` : ''}>${label ? `<small>${label}</small>` : ''}${opts.map(o => `<button type="button" data-s="${k}=${o[0]}" aria-pressed="${String(s[k]) === String(o[0])}">${o[1]}</button>`).join('')}</div>`;
const say = (t, c) => `<div class="say ${c || ''}" role="status">${t}</div>`;
const stage = h => `<div class="stage">${h}</div>`;

const PART = {
  Parameters: ['입력칸', '만들 때마다 다르게 넣는 값', '<rect x="6" y="22" width="100" height="32" rx="7" fill="#fff" stroke="#6b46c1" stroke-width="2.600"/><path d="M18 32v13" stroke="#6b46c1" stroke-width="3"/><path d="M27 38h42" stroke="#d8cbf5" stroke-width="6"/>'],
  Mappings: ['찾아보는 표', '리전(AWS 지역)이나 환경 이름으로 값 찾기', '<rect x="10" y="10" width="92" height="58" rx="6" fill="#fff" stroke="#6b46c1" stroke-width="2.600"/><path d="M10 29h92M10 48h92M44 10v58" stroke="#6b46c1" stroke-width="2.200"/><rect x="46" y="31" width="54" height="15" fill="#d8cbf5"/>'],
  Conditions: ['네 / 아니요', '맞을 때만 만들기', '<path d="M56 6 88 39 56 72 24 39z" fill="#ece4fc" stroke="#6b46c1" stroke-width="2.600"/><path d="M50 32c1-9 14-7 12 1-1 4-6 4-6 9M56 50v.500" stroke="#6b46c1" stroke-width="3.600"/><path d="M88 39h18M6 39h18" stroke="#6b46c1" stroke-width="2.600"/>'],
  Transform: ['짧은 문법 펼치기', 'SAM(짧게 적는 문법)으로 쓴 것을 원래 템플릿 문법으로 바꾸기', '<rect x="4" y="29" width="26" height="20" rx="4" fill="#ece4fc" stroke="#6b46c1" stroke-width="2.600"/><path d="M36 39h14m-6-6 6 6-6 6" stroke="#6b46c1" stroke-width="2.600"/><rect x="58" y="6" width="48" height="66" rx="5" fill="#fff" stroke="#6b46c1" stroke-width="2.600"/><path d="M67 19h30M67 30h22M67 41h30M67 52h18M67 62h26" stroke="#b9a3ea" stroke-width="3"/>'],
  Resources: ['진짜로 만들 것', '서버, DB, 버킷… 이 칸만 꼭 있어야 해요', '<path d="m31 14 19 9v26l-19 9-19-9V23z" fill="#d8f0e4" stroke="#1f7a58" stroke-width="2.600"/><path d="m12 23 19 9 19-9M31 32v26" stroke="#1f7a58" stroke-width="2.600"/><path d="M64 22v32c0 9 36 9 36 0V22" fill="#d8f0e4" stroke="#1f7a58" stroke-width="2.600"/><ellipse cx="82" cy="22" rx="18" ry="7" fill="#f3fbf7" stroke="#1f7a58" stroke-width="2.600"/>'],
  Outputs: ['보여 줄 값', '다 만든 뒤 주소나 ID를 꺼내 보여 주기', '<rect x="6" y="14" width="46" height="50" rx="7" fill="#eef9fb" stroke="#0e7f96" stroke-width="2.600" stroke-dasharray="5 4"/><path d="M42 39h34m-9-9 9 9-9 9" stroke="#6b46c1" stroke-width="3"/><rect x="82" y="29" width="24" height="20" rx="5" fill="#6b46c1"/>']
};
const FN = {
  Ref: ['!Ref WebServer', 'i-0abc12…', '대표 값 하나. 서버는 ID, 입력칸(파라미터)은 넣은 값이 나와요.'],
  GetAtt: ['!GetAtt WebServer.PublicIp', '203.0.113.10', '그 리소스의 속성을 골라 꺼내요.'],
  Sub: ['!Sub "${Env}-ticket"', 'prod-ticket', '글자 사이에 값을 끼워 넣어요.'],
  FindInMap: ['!FindInMap [Size, prod, Type]', 't3.large', '표(Mappings)에서 칸을 찾아요.'],
  If: ['!If [IsProd, 2, 1]', '2', '조건이 맞으면 앞, 아니면 뒤의 값이에요.'],
  ImportValue: ['!ImportValue poster-bucket', 'poster-a', '다른 스택이 Export로 내보낸 값을 가져와요.']
};
const GUARD = { del: [['스택 삭제를 막음', 1], ['업데이트 때만 봐요', 0], ['DB는 남겨요', 1], '종료 방지는 삭제를 통째로 막아요. 꺼져 있다면 Retain이 DB만 남겨요.', 'ok'],
  upd: [['삭제가 아니라 관계없음', 0], ['DB 변경을 막음', 1], ['교체는 못 막아요', 0], '업데이트 중의 변경은 스택 정책이 막아요. 교체될 때 옛 DB를 남기는 건 UpdateReplacePolicy예요.', 'ok'],
  con: [['스택을 안 거침', 0], ['스택을 안 거침', 0], ['스택을 안 거침', 0], '셋 다 못 막아요. IAM 권한이나 DB 자체의 삭제 방지 설정으로 지켜야 해요.', 'bad'] };
const PW = {
  raw: [[1, 'pa55-ticket!'], [1, 'pa55-ticket!'], [1, '따로 없음'], '템플릿을 볼 수 있는 사람은 누구나 비밀번호도 봐요.', 'bad'],
  echo: [[0, '적혀 있지 않음'], [0, '*****'], [1, '만들 때 사람이 입력'], 'NoEcho는 화면에서 가려 줄 뿐이에요. 비밀번호는 여전히 사람이 들고 있어야 해요.', ''],
  dyn: [[0, '{{resolve:secretsmanager:…}}'], [0, '{{resolve:secretsmanager:…}}'], [0, 'Secrets Manager'], '템플릿에는 “어디서 가져올지”만 적어요. 값은 만들거나 바꿀 때 읽어 와요.', 'ok'] };
const TOOL = { cfn: ['CloudFormation', '모든 자원을 파일로', I.doc, 'YAML이나 JSON에 만들 것을 하나하나 적어요. 가장 세밀하게 정할 수 있어요.'], sam: ['SAM', '서버리스를 짧게', I.fn, 'Lambda와 API를 몇 줄로 적으면 CloudFormation 문법으로 펼쳐 줘요.'], cdk: ['CDK', '프로그래밍 언어로', I.code, 'TypeScript, Python 등으로 쓰면 CloudFormation 템플릿을 만들어 줘요.'], eb: ['Elastic Beanstalk', '코드만 올리기', I.up, '앱을 올리면 서버, 로드 밸런서, 오토 스케일링까지 알아서 준비해요.'] };

const CARDS = [
  { nav: '템플릿 구조', t: '템플릿은 칸마다 적는 것이 달라요', d: '템플릿은 만들 것을 적은 설계도 파일이에요. 자주 쓰는 여섯 칸을 눌러서 무엇을 적는 곳인지 보세요. <b>꼭 있어야 하는 칸은 Resources뿐</b>이에요.', s: { p: 'Resources' },
    f: s => `<div class="tplmap"><div class="bands" role="group" aria-label="템플릿의 칸">${Object.keys(PART).map(k => `<button type="button" class="${k === 'Resources' ? 'must' : ''}" data-s="p=${k}" aria-pressed="${s.p === k}">${k}${k === 'Resources' ? '<em>필수</em>' : ''}</button>`).join('')}</div><div class="stage"><div class="peek" role="status">${svg(PART[s.p][2], '0 0 112 78')}<b>${PART[s.p][0]}</b><p>${PART[s.p][1]}</p></div></div></div>`,
    e: '“실행할 때 값을 받는다” → <b>Parameters</b>, “리전마다 정해진 값” → <b>Mappings</b>' },
  { nav: '내장 함수', t: '함수를 쓰면 값이 바뀌어 들어가요', d: '템플릿에 적은 함수는 스택을 만들 때 <b>진짜 값</b>으로 바뀌어요.', s: { f: 'Ref' },
    f: s => seg('f', s, Object.keys(FN).map(k => [k, `<code>!${k}</code>`])) + stage(`<div class="row"><div class="node">${I.doc}<span class="chip t">${FN[s.f][0]}</span></div>${arr('', 'on')}<div class="node">${svg('<circle cx="26" cy="26" r="19" fill="#eff8f3" stroke="#1f7a58" stroke-width="2.400"/><path d="m17 27 6 6 12-14" stroke="#1f7a58" stroke-width="4"/>')}<span class="chip r">${FN[s.f][1]}</span></div></div>`) + say(FN[s.f][2]),
    e: '“서버의 <b>ID</b>” → <code>Ref</code>, “서버의 <b>IP나 DNS 이름</b>” → <code>GetAtt</code>' },
  { nav: '서비스 역할', t: 'CloudFormation에게 열쇠를 따로 줄 수 있어요', d: '배포 담당자에게는 <b>스택을 다루는 권한만</b> 있어요. 서버를 만들 권한은 없어요.', s: { r: 0 },
    f: s => { const on = +s.r; return seg('r', s, [[0, '역할 없이'], [1, '서비스 역할 붙이기']]) + stage(`<div class="row">${node(I.man, '배포 담당자', '<span class="chip">스택만 다룸</span>')}${arr('만들어 줘', 'on')}${node(I.cfn, 'CloudFormation', on ? '<span class="chip o">서버 생성 역할</span>' : '<span class="chip">담당자 권한</span>')}${arr(on ? '허용' : '거부', on ? 'ok' : 'bad')}${node(I.srv, '서버', on ? '만들어짐' : '못 만듦', on ? '' : 'off')}</div>`) + (on ? say('CloudFormation이 <b>역할의 권한</b>으로 만들어요. 담당자에게 서버 권한을 줄 필요가 없어요.', 'ok') : say('역할이 없으면 <b>요청한 사람의 권한</b>을 빌려 써요. 그래서 여기서 막혀요.', 'bad')); },
    e: '“배포 담당자에게 서버 권한은 주지 않고 스택 배포만 맡긴다” → <b>서비스 역할</b>. 역할을 넘겨줄 <code>iam:PassRole</code> 권한이 필요하고, 한 번 붙인 역할은 뗄 수 없어요.' },
  { nav: 'IAM 승인', t: '권한을 만드는 템플릿은 한 번 더 물어봐요', d: '남이 준 템플릿이 몰래 센 권한을 만들지 못하게, <b>“알고 있어요”</b>라는 표시를 받아요.', s: { t: 'r', c: '0' },
    f: s => { const need = { s: 0, r: 1, n: 2 }[s.t], ok = +s.c >= need; return seg('t', s, [['s', '서버만'], ['r', 'IAM 역할'], ['n', '이름을 정한 IAM 역할']], '템플릿에 든 것') + seg('c', s, [['0', '없음'], ['1', '<code>CAPABILITY_IAM</code>'], ['2', '<code>CAPABILITY_NAMED_IAM</code>']], '내가 해 준 승인') + stage(`<div class="row">${node(I.doc, '템플릿')}${arr('', ok ? 'ok' : 'bad')}${node(I.gate(ok), ok ? '통과' : '멈춤', '', ok ? '' : 'boom')}${arr('', ok ? 'ok' : 'hide')}${node(I.cfn, '스택', '', ok ? '' : 'off')}</div>`) + (ok ? say(need ? '승인했으니 만들기를 시작해요.' : 'IAM 리소스가 없으면 승인도 필요 없어요.', 'ok') : say(need === 2 && s.c === '1' ? '이름을 직접 정했다면 <code>CAPABILITY_NAMED_IAM</code>이 필요해요.' : '승인이 없어 <code>InsufficientCapabilities</code> 오류로 멈춰요.', 'bad')); },
    e: '<code>InsufficientCapabilitiesException</code> → 권한이 부족한 게 아니라 <b>승인 표시가 빠진 것</b>' },
  { nav: '보호 장치 3종', t: '무엇으로부터 지킬까요?', d: '운영 DB에 세 장치를 모두 켜 뒀어요. <b>어떤 일이 생겼는지</b> 눌러 누가 막는지 보세요.', s: { g: 'del' },
    f: s => { const g = GUARD[s.g], nm = ['종료 방지', '스택 정책', '삭제 정책 Retain']; return seg('g', s, [['del', '스택을 삭제'], ['upd', '업데이트로 DB 교체'], ['con', '콘솔에서 DB 삭제']]) + stage(`<div class="shields">${nm.map((n, i) => `<div class="sh ${g[i][1] ? 'hit' : ''}">${I.shield(g[i][1])}<b>${n}</b>${g[i][0]}</div>`).join('')}</div>`) + say(g[3], g[4]); },
    e: '“<b>스택</b>이 실수로 지워지지 않게” → 종료 방지, “<b>업데이트 중</b> DB가 바뀌지 않게” → 스택 정책' },
  { nav: '비밀번호', t: 'DB 비밀번호는 어디에 적을까요?', d: '방법을 바꿔 가며 <b>비밀번호가 보이는 곳</b>이 어디인지 확인해 보세요.', s: { w: 'raw' },
    f: s => { const w = PW[s.w], nm = [['템플릿 파일', I.doc], ['콘솔 화면', I.scr], ['보관하는 곳', I.safe]]; return seg('w', s, [['raw', '직접 적기'], ['echo', 'NoEcho 입력칸'], ['dyn', '동적 참조']]) + `<div class="eyes">${nm.map((n, i) => `<div class="eye ${w[i][0] ? 'leak' : ''}">${n[1]}<b>${n[0]}</b><span class="chip">${w[i][1]}</span></div>`).join('')}</div>` + say(w[3], w[4]); },
    e: '“템플릿에 비밀번호를 남기지 않고 <b>자동으로 교체</b>까지” → <b>Secrets Manager</b> + 동적 참조' },
  { nav: '사용자 지정 리소스', t: 'CloudFormation이 못 하는 일은 Lambda에게', d: '<b>파일이 든 S3 버킷은 스택을 지울 때 삭제되지 않아요.</b> 두 경우를 비교해 보세요.', s: { m: 0, n: 0 },
    f: s => { const on = +s.m, n = +s.n, full = !on || n < 2, gone = on && n >= 4, T = on ? ['스택 삭제를 눌러 보세요.', '① 버킷을 가리키는(<code>!Ref</code>) 쪽이 먼저 지워져서, Lambda가 먼저 삭제 요청을 받아요.', '② Lambda(코드만 올리면 실행되는 서비스)가 버킷의 파일을 비워요.', '③ Lambda가 “성공”이라고 답해요. 답이 없으면 기다리다 실패해요.', '④ 빈 버킷이라 스택까지 깨끗하게 지워졌어요.'] : ['스택 삭제를 눌러 보세요.', '버킷에 파일이 남아 있어 <code>DELETE_FAILED</code>로 멈췄어요.'];
      return seg('m', s, [[0, '버킷만'], [1, '비우는 Lambda 추가']]) + stage(`<div class="row">${node(I.cfn, 'CloudFormation', n ? (gone ? '<span class="chip o">삭제 끝</span>' : !on ? '<span class="chip b">DELETE_FAILED</span>' : '<span class="chip">삭제 중</span>') : '<span class="chip">대기</span>', '')}${on ? arr(n === 1 ? '요청' : n === 3 ? '성공' : '', n === 1 ? 'on' : n === 3 ? 'ok' : 'hide', n === 3) + node(I.fn, 'Lambda', '비우기 담당', n ? '' : 'off') : ''}${arr(on ? (n === 2 ? '비우기' : '') : n ? '삭제' : '', on ? (n === 2 ? 'on' : 'hide') : n ? 'bad' : 'hide')}${node(I.bucket(full), 'S3 버킷', gone ? '지워짐' : full ? '파일 있음' : '비었음', gone ? 'off' : !on && n ? 'boom' : '')}</div>`) + say(T[n], gone ? 'ok' : !on && n ? 'bad' : '') + `<button type="button" class="go" data-play ${s.busy ? 'disabled' : ''}>${n && !s.busy ? '다시 해 보기' : s.busy ? '지우는 중' : '스택 삭제'}</button>`; },
    e: '“CloudFormation이 <b>지원하지 않는 작업</b>을 스택 안에서” → <b>사용자 지정 리소스</b>(Lambda)' },
  { nav: '도구 고르기', t: '결국 모두 CloudFormation 스택이 돼요', d: '어떤 상황인지 고르면 어울리는 도구가 켜져요.', s: { k: 'cfn' },
    f: s => seg('k', s, [['cfn', '네트워크부터 DB까지 세밀하게'], ['sam', 'Lambda와 API만 빠르게'], ['cdk', '익숙한 언어로 반복문까지'], ['eb', '서버는 신경 쓰기 싫어요']]) + stage(`<div><div class="tools">${Object.keys(TOOL).map(k => `<div class="tool ${s.k === k ? 'on' : ''}">${TOOL[k][2]}<b>${TOOL[k][0].replace('CloudFormation', 'Cloud<wbr>Formation')}</b>${TOOL[k][1]}</div>`).join('')}</div><div class="pipes">${Object.keys(TOOL).map(k => { const c = s.k === k ? '#2f56d9' : '#d6d3c8'; return svg(`<path d="M30 2v18m-7-6 7 7 7-7" stroke="${c}" stroke-width="${s.k === k ? 3.4 : 2.2}"/>`, '0 0 60 26'); }).join('')}</div><div class="sink">CloudFormation 스택</div></div>`) + say(`<b>${TOOL[s.k][0]}</b> · ${TOOL[s.k][3]}`),
    e: '“개발자가 <b>코드만 올리고</b> 운영은 맡긴다” → Beanstalk, “<b>프로그래밍 언어로</b> 인프라를 정의” → CDK' }
];

const $ = q => document.querySelector(q);
$('#nav').innerHTML = CARDS.map((c, i) => `<button type="button" data-to="${i}">${c.nav}</button>`).join('');
$('#cards').innerHTML = CARDS.map((c, i) => `<section class="card" id="c${i}" aria-labelledby="h${i}"><h2 id="h${i}" tabindex="-1"><i>${i + 1}</i>${c.t}</h2><p>${c.d}</p><div class="fig" id="f${i}"></div><p class="exam">${c.e}</p></section>`).join('');
function draw(i) {
  const box = $('#f' + i), a = document.activeElement, key = box.contains(a) ? a.dataset.s || (a.hasAttribute('data-play') ? 'play' : '') : '';
  box.innerHTML = CARDS[i].f(CARDS[i].s);
  if (key) { const b = key === 'play' ? box.querySelector('[data-play]') : box.querySelector(`[data-s="${key}"]`); if (b) b.focus({ preventScroll: true }); }
}
CARDS.forEach((_, i) => draw(i));
$('#nav').addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b) return; $('#c' + b.dataset.to).scrollIntoView(); $('#h' + b.dataset.to).focus({ preventScroll: true }); });
$('#cards').addEventListener('click', e => {
  const b = e.target.closest('[data-s],[data-play]'); if (!b) return;
  const i = +b.closest('.card').id.slice(1), s = CARDS[i].s;
  if (b.dataset.s) { const [k, v] = b.dataset.s.split('='); s[k] = v; if ('n' in s) { s.n = 0; s.busy = 0; clearTimeout(s.tm); } return draw(i); }
  // 사용자 지정 리소스 카드: 한 단계씩 자동으로 넘어간다
  const last = +s.m ? 4 : 1; clearTimeout(s.tm); s.n = 0;
  (function next() { s.n++; s.busy = s.n < last ? 1 : 0; draw(i); if (s.busy) s.tm = setTimeout(next, FAST ? 2600 : 1900); })();
});
