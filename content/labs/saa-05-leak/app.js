/* 열두 번 팔린 영상이 삼천 번 다운로드됐어요.
   판단은 모두 can() 한 곳에서 한다. 화면은 그 결과를 그리기만 한다. */
const BKT = 'stage-film', HOST = `${BKT}.s3.ap-northeast-2.amazonaws.com`;
/* 정책 문장: pub 누구나 전체 · pubT 누구나 예고편만 · srv 서버 역할 · cfAll CloudFront 전체 · cfT CloudFront 예고편만 · none 비어 있음 */
const isPublic = (p) => p === 'pub' || p === 'pubT';
/* w = { bpa: 퍼블릭 액세스 차단, pol: 정책 문장, link: 서명된 주소가 살아 있나 } */
const can = {
  plain: (w, f) => !w.bpa && (w.pol === 'pub' || (w.pol === 'pubT' && f === 'trailer')), // 서명 없이 버킷 주소로
  server: () => true, // 같은 계정의 역할. IAM 정책에 읽기 허용이 있다
  link: (w) => !!w.link, // 서버 역할의 권한으로 서명한 주소
  cf: (w, f) => w.pol === 'cfAll' || (w.pol === 'cfT' && f === 'trailer'),
};

/* ── 그림 ── */
const FACE = {
  buyer: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e4ebff"/><circle cx="20" cy="15" r="7" fill="#2f56d9"/><path d="M7 35c2-14 24-14 26 0a19 19 0 0 1-26 0z" fill="#2f56d9"/><path d="m27 25 3 3 6-6" stroke="#15803d" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  stranger: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#eceae3"/><circle cx="20" cy="15" r="7" fill="#7b808c"/><path d="M7 35c2-14 24-14 26 0a19 19 0 0 1-26 0z" fill="#7b808c"/></svg>',
  server: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="6" width="30" height="12" rx="3" fill="#0e7f96"/><rect x="5" y="22" width="30" height="12" rx="3" fill="#0e7f96"/><circle cx="11" cy="12" r="2" fill="#fff"/><circle cx="11" cy="28" r="2" fill="#fff"/><path d="M18 12h12M18 28h12" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  home: '<svg class="p" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="6" width="34" height="28" rx="4" fill="#fff" stroke="#6b46c1" stroke-width="2.500"/><path d="M3 13h34" stroke="#6b46c1" stroke-width="2.500"/><path d="m17 18 9 5.500-9 5.500z" fill="#6b46c1"/></svg>',
};
/* tone: yes 열림(바란 대로) · alarm 열리면 안 되는데 열림 · no 막힘(바란 대로) · sad 열려야 하는데 막힘 */
function lane(face, who, how, open, want, label, run) {
  const t = open ? (want ? 'yes' : 'alarm') : want ? 'sad' : 'no', c = { yes: '#15803d', alarm: '#b03a08', no: '#9a978b', sad: '#b03a08' }[t];
  const line = open ? `<path class="m" d="M3 10h46" stroke="${c}"/><path d="m44 4 7 6-7 6" stroke="${c}"/>` : `<path class="m" d="M3 10h22" stroke="${c}"/><path d="m29 4 12 12M41 4 29 16" stroke="${c}"/>`;
  return `<div class="lane ${t} ${run ? 'run' : ''}">${FACE[face]}<div><b>${who}</b><small>${how}</small></div><svg class="ln" viewBox="0 0 54 20" preserveAspectRatio="none" aria-hidden="true">${line}</svg><span class="r">${label || (open ? '열려요' : '거부됨')}</span></div>`;
}
const lanes = (a) => `<div class="lanes">${a.join('')}</div>`;
const SH = (on) => `<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 1.500 22 5v8c0 6-4 9.500-10 11.500C6 22.500 2 19 2 13V5z" fill="${on ? '#15803d' : '#fff'}" stroke="${on ? '#15803d' : '#9a978b'}" stroke-width="2"/>${on ? '<path d="m7.500 12.500 3.200 3.200 6-6.200" stroke="#fff" stroke-width="2.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
const shield = (on) => `<div class="shield ${on ? 'on' : ''}">${SH(on)}<span>퍼블릭 액세스 차단<small>계정의 모든 버킷</small></span><em>${on ? '켜짐' : '꺼짐'}</em></div>`;
const POL = {
  none: null,
  pub: ['"*"', 'bad', `${BKT}/*`, '', ''],
  pubT: ['"*"', 'bad', `${BKT}/trailer/*`, '', ''],
  srv: ['{ "AWS": "…:role/film-server" }', '', `${BKT}/trailer/*`, '', ''],
  cfAll: ['{ "Service": "cloudfront.amazonaws.com" }', '', `${BKT}/*`, 'bad', 1],
  cfT: ['{ "Service": "cloudfront.amazonaws.com" }', '', `${BKT}/trailer/*`, '', 1],
};
function policy(p, note) {
  const d = POL[p];
  return `<div class="pol"><small>버킷 정책${note ? ` · ${note}` : ''}</small>${d ? `<pre>"Effect": "Allow",
"Principal": <mark class="${d[1]}">${d[0]}</mark>,
"Action": "s3:GetObject",
"Resource": "arn:aws:s3:::<mark class="${d[3]}">${d[2]}</mark>"${d[4] ? ',\n"Condition": 우리 CloudFront 배포일 때만' : ''}</pre>` : '<pre>(비어 있음)</pre>'}</div>`;
}
const bucket = (w, note) => `<div class="bucket"><header>S3 버킷 ${BKT}<small>유료 영상 paid/ · 예고편 trailer/</small></header>${shield(w.bpa)}${policy(w.pol, note)}</div>`;
const address = (file, extra) => `<div class="addr"><small>주소</small><span>https://${HOST}/<u>${file}</u>${extra || ''}</span></div>`;
const PAID = 'paid/winter-garden.mp4';

/* ── 장면 ── */
const steps = [
  { id: 'leak', name: '누가 열었을까', init: () => ({ guess: '', ran: 0 }),
    act: (s, a, v) => { if (a === 'guess' && !s.ran) s.guess = v; if (a === 'run') s.ran = 1; },
    view: (s) => ({
      ctx: '월요일 아침 · 공연 실황을 찍어 영상 파일로 파는 작은 회사, 나는 개발자',
      title: '12번 팔린 영상이 3,400번 다운로드됐어요',
      text: `<p>영상은 AWS의 파일 저장소인 [[S3|s3]] 안의 [[버킷|bucket]] <code>${BKT}</code>에 있어요. 손님이 우리 사이트에 로그인해서 결제하면, 서버가 아래 다운로드 주소를 메일로 보내 줘요.</p><p>돈을 낸 사람은 12명뿐인데, 나머지 다운로드는 누가 한 걸까요?</p>`,
      board: `<p class="cap">「겨울 정원」 실황 영상 · 지난 주말 (가상 숫자)</p><div class="stat"><div><small>판매</small><b>12건</b></div><div class="hot"><small>다운로드</small><b>3,400번</b></div></div>${address(PAID)}${s.ran ? lanes([lane('stranger', '로그인도 결제도 안 한 창', '메일 속 주소를 그대로 열었어요', true, false, '', 1)]) + policy('pub', '누가 무엇을 해도 되는지 적는 문서') : ''}`,
      ask: ui.opts('guess', s.guess, [['login', '로그인 화면이 나온다'], ['deny', '거부된다'], ['open', '그냥 다운로드된다']], '로그인하지 않은 새 창에서 이 주소를 열면 어떻게 될까요?', s.ran)
        + (s.ran ? ui.fb('', s.guess === 'open' ? '예상대로 그냥 다운로드돼요' : '예상과 달리 그냥 다운로드돼요', `[[버킷 정책|policy]]의 <code>Principal</code>(누구에게) 칸이 <code>"*"</code>, 곧 <b>누구나</b>로 되어 있어요. 손님이 메일 속 주소로 바로 받게 하려고, 처음 만들 때 내가 이렇게 열어 뒀어요.</p><p>그래서 누군가 주소를 커뮤니티에 올리자 돈을 안 낸 사람도 받았어요. 파일 이름을 바꿔도, 새 주소가 또 퍼지면 똑같아요.`) : ui.go('run', '새 창에서 열어 보기', !s.guess)),
      ok: !!s.ran, next: '아무나 못 열게 막기', wait: '예상을 고르고 열어 보세요',
    }) },

  { id: 'block', name: '막으면 누가 남을까', init: () => ({ guess: '', on: 0 }),
    act: (s, a, v) => { if (a === 'guess' && !s.on) s.guess = v; if (a === 'bpa') s.on = s.on ? 0 : 1; },
    view: (s) => {
      const w = { bpa: s.on, pol: 'pub' };
      return {
        ctx: '주소만 알면 누구나 받을 수 있었어요', title: '우선 ‘누구나’부터 막아요',
        text: `<p>S3에는 [[퍼블릭 액세스 차단|bpa]]이라는 스위치가 있어요. 켜면 버킷 정책에 “누구나”라고 적혀 있어도 통하지 않아요. 새 버킷에는 처음부터 켜져 있는데, 그때 내가 꺼 뒀어요. 다른 버킷에서 또 일어나지 않게, 우리 AWS 계정의 <b>모든 버킷에 한꺼번에</b> 켤 거예요.</p><p>그런데 이 버킷은 여럿이 쓰고 있어요. 우리 서버는 결제를 받는 일 말고도, 여기서 영상을 꺼내 예고편을 만들어요. 읽기 허락이 적힌 [[역할(Role)|role]]로 요청해요. 홈페이지의 글과 그림은 우리 서버와 따로 둔 홈페이지 서버에 있고, [[CloudFront|cf]]라는 서비스가 방문자에게 내줘요. 예고편은 영상이라 커서 이 버킷에 두고, 버킷 주소를 홈페이지에 그대로 적어 뒀어요.</p><p>새는 것부터 막고, 함께 막히는 쪽은 하나씩 다시 열게요.</p>`,
        board: lanes([
          lane('stranger', '돈을 안 낸 사람', '퍼진 주소 → 유료 영상', can.plain(w, 'paid'), false, '', s.on),
          lane('buyer', '영상을 산 손님', '메일 속 주소 → 유료 영상', can.plain(w, 'paid'), true, '', s.on),
          lane('home', '홈페이지 방문자', '버킷 주소 → 예고편', can.plain(w, 'trailer'), true, '', s.on),
          lane('server', '우리 서버', '역할로 보낸 요청 → 유료 영상', can.server(w), true, '', s.on)]) + bucket(w),
        ask: ui.opts('guess', s.guess, [['none', '아무도 못 연다'], ['srv', '우리 서버만'], ['two', '우리 서버와 산 손님']], '스위치를 켠 뒤에도 영상을 열 수 있는 쪽은?', s.on)
          + ui.sw('bpa', s.on, '퍼블릭 액세스 차단 · 계정 전체', s.on ? '켜짐. “누구나”는 이제 통하지 않아요' : s.guess ? '꺼짐' : '꺼짐. 예상을 고르면 켤 수 있어요', !s.guess)
          + (s.on ? ui.fb('ok', s.guess === 'srv' ? '예상대로 우리 서버만 남았어요' : '우리 서버만 남았어요', 'S3는 누가 결제했는지 몰라요. 산 손님도, 돈을 안 낸 사람도 <b>누구인지 밝히지 않고</b> 요청해서 똑같이 막혀요. 서버의 요청에는 “나는 이 역할이다”를 증명하는 <b>서명</b>이 붙어 있어서 그대로 통과해요.</p><p>차단은 정책의 글을 지우지 않고 눌러 두기만 해요. 끄면 “누구나”가 다시 통해요.')
            + ui.talk('산 손님의 문의', '“결제했는데 AccessDenied라고만 나와요.”') + ui.talk('홈페이지 담당자', '“예고편이 안 나와요. 첫 화면인데요!”') : ''),
        ok: !!(s.on && s.guess), next: '산 손님부터 받게 하기', wait: '예상을 고르고 켜 보세요',
      };
    } },

  { id: 'give', name: '산 손님에게만 열기', init: () => ({ way: '', tried: '' }),
    act: (s, a, v) => { if (a === 'way') s.way = v; if (a === 'run') s.tried = s.way; },
    view: (s) => {
      const t = s.tried, w = { bpa: t === 'off' ? 0 : 1, pol: t === 'off' ? 'pub' : 'none', link: t === 'sign' }, show = !!t;
      const buyer = { off: [true, '메일 속 주소'], user: [false, '브라우저로 주소를 열었어요'], relay: [true, '서버가 대신 받아서 보내 줌'], sign: [true, '서버가 서명한 주소'] }[t] || [false, '메일 속 주소'];
      const R = {
        off: ['', '돈을 안 낸 사람도 다시 받아요', '처음과 똑같아졌어요. S3는 누가 결제했는지 모르니, “누구나”로 열면 산 손님만 골라 줄 수 없어요.'],
        user: ['', '손님은 여전히 못 받아요', 'IAM 유저는 우리 회사 안에서 AWS를 쓰는 사람마다 만드는 로그인이에요. 만들어 줘도, 손님이 브라우저로 주소를 열 때는 그 유저의 서명이 붙지 않아요. 손님 수만큼 만들고 지우는 일도 생겨요.'],
        relay: ['', '받아지긴 하는데, 서버가 버티지 못해요', '4GB가 손님 수만큼 서버를 지나가요. 12명이 함께 받으면 48GB예요. 예고편을 만들던 작은 서버가 영상을 나르느라 꽉 찼어요.'],
        sign: ['ok', '산 손님만, S3에서 바로 받아요', '[[미리 서명된 URL|presign]]이에요. 앞으로는 줄여서 <b>‘서명된 주소’</b>라고 부를게요. 결제를 확인한 서버가 <b>자기 역할의 권한으로 서명한 주소</b>를 만들어 줘요. 파일은 S3에서 바로 가니 서버는 바쁘지 않아요. 버킷은 계속 비공개예요.'],
      }[t];
      return {
        ctx: '차단을 켜자 산 손님까지 막혔어요', title: '산 손님만 받게 하려면?',
        text: `<p>누가 스위치를 꺼도 새지 않게, 정책의 “누구나” 줄도 지웠어요. 정책이 비어도 우리 서버는 읽을 수 있어요. 서버의 허락은 버킷이 아니라 <b>[[역할|role]] 쪽</b>에 적혀 있거든요.</p><p>누가 결제했는지 아는 것도 우리 서버뿐이에요.</p><p>영상은 한 편에 4GB라 메일에 붙일 수 없고, 서버는 예고편을 만드느라 이미 바쁜 작은 컴퓨터예요.</p>`,
        board: lanes([lane('buyer', '영상을 산 손님', buyer[1], buyer[0], true, '', show), lane('stranger', '돈을 안 낸 사람', '퍼진 옛 주소', can.plain(w, 'paid'), false, '', show)])
          + `<div class="meter ${t === 'relay' ? 'hot' : ''}"><span>우리 서버가 바쁜 정도 (가상 값)</span><div><i style="width:${t === 'relay' ? 100 : 45}%"></i></div></div>` + (t === 'sign' ? address(PAID, '<i>?X-Amz-Expires=…&amp;X-Amz-Signature=…</i>') : '') + bucket(w),
        ask: ui.opts('way', s.way, [['off', '차단을 끄고 정책에 “누구나”를 다시 적는다'], ['user', '손님마다 IAM 유저를 만들어 준다', 'IAM(Identity and Access Management): AWS에서 누가 무엇을 할 수 있는지 관리하는 곳'], ['relay', '서버가 파일을 받아 손님에게 보내 준다'], ['sign', '서버가 그 파일만 여는 기한 있는 주소를 만들어 준다']], '어떻게 열어 줄까요?')
          + ui.go('run', s.way && s.way === t ? '이 방법으로 해 봤어요' : '이 방법으로 해 보기', !s.way || s.way === t)
          + (R && s.way === t ? ui.fb(R[0], R[1], R[2]) : ''),
        ok: t === 'sign', next: '이 주소가 또 퍼지면?', wait: '방법을 골라 해 보세요',
      };
    } },

  { id: 'time', name: '주소의 수명', init: () => ({ i: 2, at: 'mail', run: '', n: 0, q: '' }),
    act: (s, a, v) => { s.q = a === 'q' ? v : ''; if (a === 'i') s.i = +v; if (a === 'at') s.at = v; if (a === 'run') { s.run = s.at + s.i; s.n = 1; } },
    view: (s) => {
      /* h: 정한 기한(시간). 역할로 서명하면 6시간쯤에서 먼저 끊긴다 */
      const L = [['5분', 1 / 12], ['1시간', 1], ['하루', 24], ['7일', 168]], life = Math.min(L[s.i][1], 6), click = s.at === 'click', seen = s.run === s.at + s.i;
      const A = 1 / 6, B = 12, LEAK = 3, from = (t) => (click ? t : 0), live = (t, start) => t >= start && t <= start + life;
      const a = live(A, from(A)), b = live(B, from(B)), leak = live(LEAK, from(A));
      const PT = [[0, 14], [A, 46], [1, 88], [LEAK, 146], [6, 208], [B, 268], [18, 306]];
      const x = (h) => { for (let k = 1; k < PT.length; k++) if (h <= PT[k][0]) { const [p, q] = [PT[k - 1], PT[k]]; return p[1] + (q[1] - p[1]) * (h - p[0]) / (q[0] - p[0]); } return 306; };
      const bar = (y, t) => `<path d="M14 ${y}h292" stroke="#e2dfd5" stroke-width="3" stroke-linecap="round"/>${!seen ? '' : `<path d="M${x(from(t))} ${y}H${Math.max(x(from(t) + life), x(from(t)) + 9)}" stroke="#2f56d9" stroke-width="10" stroke-linecap="round"/>`}`;
      const cut = seen && s.i > 1 ? `<path d="M${x(from(A) + 6)} 32V56" stroke="#b03a08" stroke-width="2.500" stroke-dasharray="4 4"/><text x="${x(from(A) + 6)}" y="71" fill="#b03a08" text-anchor="middle">6시간쯤에 끊김</text>` : '';
      const dot = (y, t, c, txt, dx) => `<circle cx="${x(t)}" cy="${y}" r="6" fill="#fff" stroke="${c}" stroke-width="3"/><text x="${x(t) + (dx || 0)}" y="${y - 13}" fill="${c}" text-anchor="middle">${txt}</text>`;
      const temp = s.i > 1 ? `</p><p>그림의 점선처럼, ${L[s.i][0]}로 정해도 서명한 임시 자격 증명이 끝나는 6시간쯤에 끊겨요. 그림은 서버가 자격 증명을 막 받은 때로 그렸어요.` : '';
      const R = !seen ? '' : click
        ? (s.i < 2 ? ui.fb('ok', '두 손님은 받고, 퍼진 주소는 못 쓰게 됐어요', '주소는 누른 뒤 <b>받기 시작할 때까지만</b> 살아 있으면 돼요. 그러니 짧을수록 좋아요. 4GB를 받는 도중에 기한이 지나도 받던 것은 이어져요. 끊겨서 다시 시작할 때만 ‘받기’를 한 번 더 누르면 돼요. 지난 주말의 12명도 로그인해서 ‘받기’를 누르면 돼요.</p><p>다만 기한 안에는 주소를 가진 사람 누구나 열 수 있고, 산 손님이 <b>받은 파일을 다시 올리는 것</b>도 이 방법으로는 못 막아요.')
          : ui.fb('', '돈을 안 낸 사람도 받았어요', `서명된 주소는 <b>가진 사람 누구나</b> 쓸 수 있어요. 누를 때 만드니 길게 둘 까닭이 없는데, 세 시간 뒤에 퍼진 주소가 아직 살아 있었어요.${temp}`))
        : ui.fb('', s.i === 0 ? '두 손님 모두 못 받았어요' : s.i === 1 ? '다음 날 아침의 손님이 못 받았어요' : '퍼진 주소는 열리고, 다음 날 아침의 손님은 못 받았어요', `${s.i > 1 ? '서명된 주소는 <b>가진 사람 누구나</b> 쓸 수 있어요. ' : ''}메일에 넣은 주소는 손님이 메일을 볼 때까지 살아 있어야 해요. 짧으면 늦게 본 손님이 못 받고, 길면 퍼진 주소도 오래 살아요.${temp}</p><p>기한만 바꿔서는 안 되겠어요. 주소를 <b>만드는 때</b>도 바꿔 보세요.`);
      return {
        ctx: '이제 산 손님은 [[서명된 주소|presign]]로 받아요', title: '그런데 이 주소도 커뮤니티에 올라오면요?',
        text: '<p>다행히 서명된 주소에는 기한을 정할 수 있어요. 지금은 결제가 끝나면 서버가 주소를 만들어 메일로 보내요. 서버는 역할로 받은 [[임시 자격 증명|temp]]으로 서명하는데, 이것도 받은 지 길어야 <b>6시간쯤</b>이면 끝나요. 그래서 주소는 <b>정한 기한과 자격 증명의 남은 시간 가운데 먼저 오는 때</b>에 끝나요.</p><p>지난 주말 기록을 보니 메일을 받고 10분 만에 누른 손님도, 다음 날 아침에야 누른 손님도 있었어요. 커뮤니티에 퍼진 주소로는 세 시간 뒤부터 사람들이 들어왔고요.</p>',
        board: `<div class="tl"><p class="cap">두 손님이 누르는 때 · 파란 막대는 주소가 살아 있는 동안 (가상 값)</p><svg viewBox="0 0 320 138" role="img" aria-label="두 주소의 수명과 누르는 때"><g font-size="12">${bar(44, A)}${dot(44, A, '#2343b3', '10분 뒤 누름', 8)}${cut}${dot(44, LEAK, '#4b5262', '3시간 뒤 퍼진 주소', 22)}${bar(102, B)}${dot(102, B, '#2343b3', '다음 날 아침 누름', -10)}<text x="14" y="130" fill="#656b78">결제한 때</text></g></svg></div>`
          + lanes(seen ? [lane('buyer', '바로 누른 손님', '10분 뒤', a, true, '', 1), lane('buyer', '늦게 누른 손님', '다음 날 아침', b, true, '', 1), lane('stranger', '돈을 안 낸 사람', '퍼진 주소를 3시간 뒤에', leak, false, '', 1)] : []),
        ask: `<div class="rng"><label for="rg">주소의 기한<output>${L[s.i][0]}</output></label><input id="rg" type="range" min="0" max="3" step="1" value="${s.i}" data-act="i" aria-valuetext="${L[s.i][0]}"><div><span>5분</span><span>1시간</span><span>하루</span><span>7일</span></div></div>` + (s.n ? ui.seg('at', s.at, [['mail', '메일을 보낼 때'], ['click', '로그인해서 ‘받기’를 누를 때']], '주소를 만드는 때', 0, 1) : '') + ui.go('run', seen ? '이렇게 해 봤어요' : '이렇게 해 보기', seen) + R
          + (seen && click && s.i < 2 ? ui.tryq(s.q, '서버가 6시간짜리 임시 자격 증명을 받은 지 4시간이 지났어요. 지금 기한을 5시간으로 정해 주소를 만들면, 주소는 언제 끝날까요?', [['2', '2시간 뒤'], ['5', '5시간 뒤'], ['6', '6시간 뒤']], {
            2: ['맞아요. 자격 증명이 먼저 끝나요', '정한 기한은 5시간, 자격 증명의 남은 시간은 6 − 4 = 2시간이에요. 먼저 오는 2시간 뒤에 주소도 끝나요. 기한을 30분으로 정했다면 기한이 먼저라 30분 뒤예요.'],
            5: ['그보다 먼저 끝나요', '기한은 5시간이지만, 서명한 자격 증명은 몇 시간 남았나요? 둘 가운데 먼저 오는 때를 골라요.'],
            6: ['6시간은 자격 증명을 받은 때부터 세요', '주소를 만든 때부터가 아니에요. 이미 4시간이 지났으니, 남은 시간을 구해 기한과 견줘 보세요.'] }) : ''),
        ok: seen && click && s.i < 2, next: '이제 예고편 차례예요', wait: s.n ? '만드는 때와 기한을 바꿔 보세요' : '막대를 옮겨 기한을 정해 보세요',
      };
    } },

  { id: 'trailer', name: '모두에게 계속 열기', init: () => ({ plan: '', did: '', step: 0, pol: '', tried: '', saved: 'none' }),
    act: (s, a, v) => { if (a === 'plan') s.plan = v; if (a === 'try') s.did = s.plan; if (a === 'how') s.step = 1; if (a === 'pol') s.pol = v; if (a === 'run') { s.tried = s.pol; if (s.pol !== 'pubT') s.saved = s.pol; } },
    view: (s) => {
      const film = (on, t) => `<div class="site"><small>우리 홈페이지 첫 화면</small><div class="film ${on ? 'on' : 'off'}"><svg viewBox="0 0 46 46" aria-hidden="true">${on ? '<circle cx="23" cy="23" r="21" fill="#fff"/><path d="m18 14 15 9-15 9z" fill="#262b45"/>' : '<path d="m13 13 20 20m0-20L13 33" stroke="#b03a08" stroke-width="5" stroke-linecap="round"/>'}</svg>${t}</div></div>`;
      if (!s.step) {
        const d = s.did, on = d === 'pub', hit = d && d === s.plan;
        const P = {
          sign: ['', '6시간쯤 뒤, 모두에게 끊겼어요', '처음 온 사람도 홈페이지에 적힌 <b>같은 주소</b>를 열어요. 그래서 기한이 끝나면 한꺼번에 안 나와요. 역할 대신 IAM 유저로 서명하면 7일까지 가지만, 그래도 7일마다 누군가 바꿔 적어야 해요.'],
          pub: ['', '예고편은 나와요. 대신 계정의 안전장치를 껐어요', '되는 방법이에요. 그런데 버킷 하나를 공개하려면 <b>계정 전체의 차단</b>부터 꺼야 해요. 그러면 다른 버킷에는 각자의 스위치만 남아서, 이번처럼 누가 그것을 끄고 정책에 “누구나”를 적으면 바로 새요. 버킷을 공개하지 않고도 되는 방법이 있는지 더 찾아볼게요.'],
          cf: ['note', '주소는 계속 그대로인데, CloudFront도 거부됐어요', 'CloudFront 주소에는 기한이 없어요. 하지만 버킷이 보기에는 CloudFront도 <b>허락받지 않은 손님</b>이에요. 버킷이 허락해야 CloudFront가 예고편을 꺼낼 수 있어요.'],
        }[d];
        return {
          ctx: '산 손님의 문의는 해결했어요. 이제 예고편이 안 나온다던 홈페이지 담당자 차례예요', title: '예고편은 누구나, 계속 봐야 해요',
          text: '<p>누구나 봐도 되는 영상이라 확인할 것이 없어요. 방문자가 올 때마다 주소를 새로 만들게 할 수도 있어요. 그러면 첫 화면이 뜰 때마다 우리 서버를 거쳐야 하고, 서버가 멈추면 예고편도 안 나와요. 그래서 홈페이지에 <b>한 번 적어 두면 되는</b> 주소를 찾아요.</p><p>글과 그림을 내주는 것은 [[CloudFront|cf]]였죠. 가지고 있지 않은 파일은 다른 곳에서 꺼내 와서 내줄 수 있어요.</p>',
          board: film(on, on ? '「겨울 정원」 예고편' : '예고편을 불러올 수 없어요')
            + lanes([lane('home', '홈페이지 방문자', { sign: '서명된 주소를 6시간 뒤에', pub: '공개 버킷의 주소', cf: 'CloudFront 주소' }[d] || '버킷 주소', on, true, '', hit)]) + bucket({ bpa: on ? 0 : 1, pol: 'none' }),
          ask: ui.opts('plan', s.plan, [['sign', '기한을 가장 길게 잡은 서명된 주소를 적어 둔다'], ['pub', '차단을 끄고, 예고편만 담은 버킷을 따로 공개한다'], ['cf', '예고편도 CloudFront에 맡기고 그 주소를 적는다']], '홈페이지에 어떤 주소를 적을까요?')
            + (hit && d === 'cf' ? '' : ui.go('try', hit ? '이 방법으로 해 봤어요' : '이 방법으로 해 보기', !s.plan || hit)) + (hit ? ui.fb(...P) + (d === 'cf' ? ui.go('how', '버킷에 CloudFront를 허락하기') : '') : ''),
          ok: false, wait: '예고편이 계속 나오게 해 보세요',
        };
      }
      const t = s.tried, seen = t && t === s.pol, rej = t === 'pubT', w = { bpa: 1, pol: s.saved };
      const R = {
        pubT: ['', '저장되지 않았어요', '폴더 하나만이라도 “누구나”는 공개예요. 퍼블릭 액세스 차단이 켜져 있으면 S3가 이런 정책의 저장을 거부해요. 열어 줄 상대는 누구나가 아니라 우리 CloudFront예요.'],
        srv: ['', '예고편은 그대로 안 나와요', '정책은 저장됐어요. 하지만 홈페이지 방문자에게 영상을 내주는 것은 서버가 아니라 CloudFront예요. CloudFront의 요청은 이 문장에 해당하지 않아요.'],
        cfAll: ['', '예고편은 나오는데, 유료 영상도 나와요', '<code>stage-film/*</code>는 버킷 전체예요. CloudFront 주소 뒤에 <code>paid/…</code>를 붙이면 누구나 유료 영상을 받아요.'],
        cfT: ['ok', '예고편만, 누구나 계속 볼 수 있어요', '방문자는 CloudFront를 거쳐서만 <code>trailer/</code> 폴더를 볼 수 있어요. 버킷 주소로 바로 오면 여전히 거부돼요. </p><p>Principal은 CloudFront라는 서비스를, Condition은 그중 우리 홈페이지용으로 만든 것 하나(배포라고 불러요)를 가리켜요. 이렇게 상대를 정해 둔 정책은 “공개”로 치지 않아서, 차단도 켜 둔 그대로예요.'],
      }[t];
      return {
        ctx: '예고편을 CloudFront에 맡겼는데, 버킷이 CloudFront를 거부했어요', title: '버킷 정책에 누구를 적을까요?',
        text: `<p>먼저 CloudFront에 [[OAC|oac]] 설정을 켜요. 그러면 [[CloudFront|cf]]가 <b>자기 이름으로 서명해서</b> 버킷에 와요. 우리가 만든 CloudFront 설정 하나를 <b>배포(Distribution)</b>라고 불러요.</p><p>남은 일은 [[버킷 정책|policy]]에 문장 하나를 적는 거예요. 퍼블릭 액세스 차단은 켜 둔 그대로예요.</p>`,
        board: film(can.cf(w, 'trailer'), can.cf(w, 'trailer') ? '「겨울 정원」 예고편' : '예고편을 불러올 수 없어요')
          + lanes([lane('home', '홈페이지 방문자', 'CloudFront 주소 → 예고편', can.cf(w, 'trailer'), true, '', seen), lane('stranger', '돈을 안 낸 사람', 'CloudFront 주소 → 유료 영상', can.cf(w, 'paid'), false, '', seen), lane('stranger', '돈을 안 낸 사람', '버킷 주소 → 예고편', can.plain(w, 'trailer'), false, '', seen)]) + bucket(w, rej ? '방금 저장은 거부됨' : ''),
        ask: ui.opts('pol', s.pol, [['pubT', '누구나, <code>trailer/</code> 폴더를'], ['srv', '우리 서버의 역할이, <code>trailer/</code> 폴더를'], ['cfAll', '우리 CloudFront가, 버킷 전체를'], ['cfT', '우리 CloudFront가, <code>trailer/</code> 폴더를']], '버킷 정책에 적을 문장: “○○가 읽어도 된다”')
          + ui.go('run', seen ? '이 문장으로 저장해 봤어요' : '이 문장으로 저장하기', !s.pol || seen) + (seen ? ui.fb(R[0], R[1], R[2]) : ''),
        ok: t === 'cfT', next: '내 말로 정리하기', wait: '문장을 골라 저장해 보세요',
      };
    } },

  (() => {
    const o = sayStep({
      ctx: '문의 두 건을 모두 해결했고, 버킷은 이제 공개돼 있지 않아요', title: '동료가 물어요',
      text: ui.talk('동료', '“차단을 끄고 ‘누구나’로 되돌리면 둘 다 바로 됐을 텐데, 왜 손님과 예고편을 다르게 열었어요?”') + '<p>무슨 일이 있었는지 떠올리며 답해 보세요. 그림의 스위치는 마음대로 눌러 봐도 돼요.</p>',
      marks: ['“누구나”로 되돌리면 주소를 아는 <b>누구나</b> 유료 영상을 다시 받는다', '산 손님에게는 서버가 결제를 확인하고 <b>잠깐만 통하는 주소</b>를 준다', '예고편은 <b>누구나 계속</b> 봐야 해서, 버킷은 닫아 둔 채 CloudFront가 그 폴더를 꺼내게 한다'],
      exam: '“AWS 계정이 없는 사람에게 잠깐”이면 미리 서명된 URL, “버킷을 공개하지 않고 전 세계에 계속”이면 CloudFront와 OAC를 떠올리면 돼요.',
      after: 'S3 실습 「허락했다는데 안 열려요」로 이어져요. 이번에는 상영관 회사가 이 영상을 가지러 와요.',
      board: () => '', link: ['/labs/saa-05-lock', '다음 실습으로'],
    });
    const init0 = o.init, act0 = o.act, view0 = o.view;
    return Object.assign(o, {
      init: () => Object.assign(init0(), { w: { bpa: 1, pol: 'cfT', link: 1 }, no: 0 }),
      act: (s, a, v) => {
        act0(s, a, v); s.no = 0;
        if (a === 'fbpa') { s.w.bpa = s.w.bpa ? 0 : 1; }
        if (a === 'flink') s.w.link = s.w.link ? 0 : 1;
        if (a === 'fpol') { if (s.w.bpa && isPublic(v)) s.no = 1; else s.w.pol = v; }
      },
      view: (s) => {
        const w = s.w, v = view0(s), viaCf = !isPublic(w.pol);
        v.board = `<p class="cap">마음대로 바꿔 보기</p>${ui.sw('fbpa', w.bpa, '퍼블릭 액세스 차단')}${ui.sw('flink', w.link, '산 손님의 서명된 주소', w.link ? '기한이 남아 있어요' : '기한이 지났어요')}${ui.seg('fpol', w.pol, [['none', '정책 비움'], ['pub', '누구나 · 전체'], ['cfAll', 'CloudFront · 전체'], ['cfT', 'CloudFront · 예고편']], '버킷 정책', 0, 1)}${s.no ? ui.fb('note', '저장되지 않았어요', '차단이 켜져 있으면 “누구나” 정책은 새로 저장할 수 없어요. 먼저 적혀 있던 것은 글만 남고 통하지 않아요. 차단을 끄고 다시 골라 보세요.') : !w.bpa && !isPublic(w.pol) ? ui.fb('note', '차단만 꺼서는 달라지는 것이 없어요', '차단은 막는 장치예요. 여는 것은 정책이 해요. 다만 이제 “누구나”를 실수로 적어도 막아 주지 않아요.') : ''}`
          + lanes([lane('buyer', '영상을 산 손님', '서명된 주소 → 유료 영상', can.link(w), true), lane('stranger', '돈을 안 낸 사람', `${viaCf ? 'CloudFront' : '버킷'} 주소 → 유료 영상`, viaCf ? can.cf(w, 'paid') : can.plain(w, 'paid'), false), lane('home', '홈페이지 방문자', `${viaCf ? 'CloudFront' : '버킷'} 주소 → 예고편`, viaCf ? can.cf(w, 'trailer') : can.plain(w, 'trailer'), true), lane('server', '우리 서버', '역할로 서명한 요청 → 유료 영상', can.server(w), true)]);
        return v;
      },
    });
  })(),
];

const WORDS = {
  s3: ['S3 (Simple Storage Service)', '파일을 통째로 올리고 내려받는 AWS의 저장소예요. 파일마다 인터넷 주소가 생기지만, 처음에는 아무나 열 수 없어요.'],
  bucket: ['버킷', 'S3에서 파일을 담는 통이에요. 이름은 우리가 지어요. 여기서는 <code>stage-film</code>이에요.'],
  policy: ['버킷 정책', '버킷에 붙여 두는 문서예요. 누가(Principal), 무엇을(Action), 어느 파일에(Resource) 해도 되는지 적어요.'],
  bpa: ['퍼블릭 액세스 차단 (Block Public Access)', '버킷이 실수로 공개되는 것을 막는 스위치예요. 공개 정책의 저장을 거부하고, 이미 있는 공개 정책도 통하지 않게 해요. 정책 글을 지우지는 않아요. 새 버킷은 켜진 채로 만들어져요.'],
  role: ['역할(Role)', '서버 같은 프로그램에 맡기는 AWS의 신분이에요. 이 역할에는 “stage-film 버킷을 읽어도 된다”는 허락이 적혀 있어요.'],
  presign: ['미리 서명된 URL (presigned URL)', '권한을 가진 쪽이 자기 서명과 기한을 붙여 만든 주소예요. 이 주소로 온 요청은 만든 쪽의 권한으로 다뤄요. 정해진 파일 하나, 정해진 동작에만 통해요.'],
  temp: ['임시 자격 증명', '역할을 쓸 때 AWS가 잠깐 빌려 주는 출입증이에요. 가상 서버(EC2)에서는 길어야 6시간쯤이고, 끝나기 전에 서버는 새것을 받아요. 이미 만든 주소는 옛 출입증을 따라 함께 끝나요.'],
  cf: ['CloudFront', '세계 곳곳에 사본을 두고 방문자에게 가까운 곳에서 파일을 내주는 AWS 서비스예요. 우리가 만든 설정 하나를 “배포”라고 불러요.'],
  oac: ['OAC (Origin Access Control, 오리진 액세스 제어)', 'CloudFront가 원본(여기서는 버킷)에 갈 때 자기 서명을 붙이게 하는 설정이에요. 그래야 버킷이 “우리 CloudFront가 왔다”고 알아봐요.'],
};
const NOTES = [
  { t: '버킷은 처음부터 비공개', b: '새 버킷은 아무나 열 수 없어요. 이 실습처럼 버킷 정책으로 공개하려면 “누구나”를 적고 차단까지 꺼야 해요.' },
  { on: 'leak', t: '버킷 정책의 Principal', b: '누구에게 허락하는지 적는 칸이에요. <code>"*"</code>는 로그인하지 않은 사람까지 누구나예요.' },
  { on: 'block', t: '퍼블릭 액세스 차단', b: '공개 정책을 눌러 두는 안전장치예요. 버킷 하나에도, 계정 전체에도 켤 수 있어요. 같은 계정의 허락받은 역할은 막지 않아요.' },
  { on: 'block', t: '역할(Role)', b: '프로그램에 맡기는 AWS의 신분이에요. 무엇을 해도 되는지는 역할 쪽에 적어요. 그래서 버킷 정책이 비어 있어도, 같은 계정의 서버는 자기 역할로 읽을 수 있어요.' },
  { on: 'give', t: '미리 서명된 URL', b: 'AWS 계정이 없는 사람에게 파일 하나를 잠깐 열어 줄 때 써요. 올리기용 주소도 만들 수 있어요.' },
  { on: 'time', t: '서명된 주소의 기한', b: '가진 사람 누구나 쓸 수 있어서, 누를 때 만들고 짧게 잡아요. IAM 유저로 서명하면 최대 7일이에요. 역할로 서명하면 정한 기한과 임시 자격 증명의 남은 시간 가운데 먼저 오는 때에 끝나요. 한 번만 쓰이게 하거나, 이미 만든 주소를 골라 취소하는 설정은 없어요. 새로 만들어도 먼저 준 주소는 기한까지 열려요.' },
  { on: 'trailer', t: 'CloudFront로만 열기', b: '버킷은 비공개로 두고, 버킷 정책에 우리 CloudFront 배포만 적어요. 열 폴더가 늘면 같은 문장을 그 폴더로 하나 더 적어요. CloudFront 쪽에는 OAC를 켜요. 주소만 알면 누구나 볼 수 있으니 공개해도 되는 폴더만 열어요.' },
  { t: '이 모형의 단순화', b: '회사, 숫자, 시각은 가상이에요. 정책은 중요한 줄만 보여 줘요. CloudFront가 보관한 사본(캐시)은 다루지 않아서, 정책을 바꾸면 결과가 바로 바뀌는 것으로 그렸어요. 영상을 사는 손님 수가 많아지면 CloudFront의 서명된 URL을 쓰기도 해요.' },
  { t: '근거', b: '<a href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html" target="_blank" rel="noopener">퍼블릭 액세스 차단</a> · <a href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html" target="_blank" rel="noopener">미리 서명된 URL</a> · <a href="https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html" target="_blank" rel="noopener">CloudFront와 OAC</a>' },
];
startLab({ key: 'saa-05-leak.v1', steps, words: WORDS, notes: NOTES });
