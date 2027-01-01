/* 요청이 사라지는 곳 — 단계 데이터.
   art = 그림 지도(map.js) 이름. 있으면 about(설정마다 붙는 풀이)과 guess(보내기 전에 짚은 자리별 답)도 쓴다.
   show = 지도에 보일 자리, base = 시작 설정, ctl = 고칠 수 있는 설정, probes = 보내 볼 요청,
   goals[].ok(기록, 상태) 기록 = { 요청 이름: 마지막 결과 }. 상태가 바뀌면 기록은 비워진다(옛 결과로 통과하지 않게). */
(function () {
  "use strict";
  var ALL_OPEN = { pip: 1, igw: 1, rtPub: "igw", sgWeb: 1, naclIn: "all", naclOut: "all", natA: "pub", natB: 0, rtA: "nat", rtB: "nat", sgApp: "web", block: "none", gwe: 0, azDown: 0 };
  function base(o) { var s = {}, k; for (k in ALL_OPEN) s[k] = ALL_OPEN[k]; for (k in o) s[k] = o[k]; return s; }
  function ok(l, p) { return !!(l[p] && l[p].ok); }
  function blocked(l, p) { return !!(l[p] && !l[p].ok); }

  var P = {
    web: "브라우저 → 웹 서버", bad: "수상한 IP → 웹 서버", outA: "앱 서버 → 업데이트 서버", outB: "앱 서버 b → 업데이트 서버",
    s3: "앱 서버 → S3", "in": "밖에서 → 앱 서버", webapp: "웹 서버 → 앱 서버"
  };

  window.STAGES = [
    { id: "door", nav: "인터넷과 잇기", title: "책방 사이트가 열리지 않아요",
      story: "동네 책방의 주문 사이트를 새 서버에 올렸어요. 서버는 잘 켜져 있는데 브라우저로는 열리지 않아요. 요청을 보내서 어디서 멈추는지 찾고, 하나씩 고쳐 보세요.",
      words: [["VPC", "AWS 안에 만드는 나만의 네트워크예요."], ["서브넷", "VPC를 나눈 구역이에요. 서버는 서브넷 안에 놓여요."]],
      art: "door",
      about: { pip: "공인 IP는 인터넷에서 찾아올 수 있는 주소예요. 프라이빗 IP는 인터넷에서는 통하지 않고, VPC 안이나 VPC와 이어 둔 네트워크에서만 통해요.",
        igw: "VPC와 인터넷을 잇는 문이에요. VPC에 연결해야 쓸 수 있어요.",
        rtPub: "목적지마다 어디로 보낼지 적은 표예요. 서브넷에서 나가는 통신이 이 표를 봐요. 서브넷마다 하나가 적용돼요.",
        sgWeb: "서버로 들어오고 나가는 통신을 포트별로 허용하는 규칙이에요." },
      guess: { me: "맞아요. 찾아갈 주소가 없어서 출발도 못 했어요.", web: "서버에 공인 IP가 없는 것이 이유예요. 그래서 요청은 서버까지 가지 못하고 출발부터 막혔어요.",
        igw: "여기도 고쳐야 해요. 그런데 그보다 먼저, 찾아갈 주소가 없어서 출발도 못 했어요.", sgWeb: "여기도 고쳐야 해요. 그런데 그보다 먼저, 찾아갈 주소가 없어서 출발도 못 했어요.",
        rtPub: "여기도 고쳐야 해요. 이 표는 답장이 나갈 때 봐요. 지금은 요청이 출발도 못 했어요." },
      show: ["me", "igw", "pubA", "rtPub", "sgWeb", "web"], base: base({ pip: 0, igw: 0, rtPub: "none", sgWeb: 0 }),
      ctl: ["pip", "igw", "rtPub", "sgWeb"], probes: ["web"],
      goals: [{ t: "브라우저에서 책방 사이트 열기", ok: function (l) { return ok(l, "web"); } }],
      learn: ["인터넷에서 서버에 닿으려면 네 가지가 모두 필요해요. 공인 IP, 인터넷 게이트웨이, 그쪽으로 가는 라우팅, 보안 그룹의 허용이에요.",
        "퍼블릭 서브넷은 따로 있는 종류가 아니에요. 라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 있는 서브넷을 그렇게 불러요."],
      exam: "“공인 IP도 있고 보안 그룹도 열었는데 인터넷이 안 된다” → 라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 있는지 봐요." },

    { id: "out", nav: "나가기만 하기", title: "안쪽 서버도 업데이트를 받아야 해요",
      story: "주문을 처리하는 앱 서버는 프라이빗 서브넷에 숨겨 뒀어요. 그런데 보안 업데이트를 받지 못해요. 밖으로 나갈 수는 있게 하고, 밖에서 먼저 들어오는 것은 계속 막아 주세요.",
      words: [["프라이빗 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없는 서브넷이에요."], ["NAT 게이트웨이", "안쪽 서버의 요청을 자기 공인 IP로 바꿔서 대신 내보내고, 답장을 돌려주는 장치예요."]],
      show: ["me", "upd", "igw", "pubA", "rtPub", "natA", "prvA", "rtA", "appA"], base: base({ natA: "none", rtA: "none" }),
      ctl: ["natA", "rtA"], probes: ["outA", "in"],
      goals: [{ t: "앱 서버가 업데이트 받기", ok: function (l) { return ok(l, "outA"); } },
        { t: "업데이트를 받게 한 뒤, 밖에서 앱 서버로 보내 여전히 막히는지 확인하기", ok: function (l, s) { return blocked(l, "in") && s.natA === "pub" && s.rtA === "nat"; } }],
      learn: ["NAT 게이트웨이는 퍼블릭 서브넷에 두고, 프라이빗 서브넷의 라우팅 테이블이 NAT 게이트웨이를 가리키게 해요.",
        "NAT 게이트웨이는 안에서 시작한 연결의 답장만 돌려줘요. 밖에서 먼저 시작한 연결은 받지 않아요."],
      exam: "“프라이빗 서브넷의 서버가 인터넷에서 패치를 받아야 하고, 인터넷에서는 접근하지 못해야 한다” → 퍼블릭 서브넷의 NAT 게이트웨이." },

    { id: "reply", nav: "막힌 답장", title: "요청은 들어왔는데 답장이 없어요",
      story: "보안 담당자가 퍼블릭 서브넷에 새 NACL을 붙였어요. 들어오는 443은 허용했는데, 사이트가 다시 열리지 않아요. 사이트를 살린 다음, 공격해 오는 수상한 IP 하나만 막아 주세요.",
      words: [["NACL", "서브넷을 드나드는 통신을 검사하는 규칙이에요. 네트워크 ACL이라고도 해요. 번호가 작은 규칙부터 보고, 맞는 것이 나오면 거기서 끝나요."],
        ["임시 포트", "브라우저가 답장을 받으려고 잠깐 여는 포트예요. 보통 1024–65535 사이에서 골라요."]],
      show: ["me", "bad", "igw", "pubA", "rtPub", "nacl", "sgWeb", "web"], base: base({ nacl: 1, naclIn: "443", naclOut: "none" }),
      ctl: ["naclOut", "block"], probes: ["web", "bad"],
      goals: [{ t: "브라우저에서 책방 사이트 열기", ok: function (l) { return ok(l, "web"); } },
        { t: "수상한 IP만 막기 (설정을 바꾼 뒤 두 요청을 모두 보내 확인해요)", ok: function (l) { return ok(l, "web") && blocked(l, "bad"); } }],
      learn: ["보안 그룹은 들어온 요청을 기억해서 답장을 저절로 내보내요(상태 저장, stateful). NACL은 기억하지 않아서 답장이 나가는 규칙도 따로 있어야 해요(상태 비저장, stateless).",
        "보안 그룹에는 허용만 적을 수 있어요. 특정 IP를 콕 집어 막는 거부는 NACL에 적고, 허용 규칙보다 작은 번호를 줘요."],
      exam: "“특정 IP를 차단” → NACL 거부 규칙. “요청은 들어오는데 응답이 없다” + 새 NACL → 아웃바운드에 임시 포트 허용." },

    { id: "az", nav: "AZ 장애", title: "한쪽이 멈춘 밤",
      story: "앱 서버를 AZ 두 곳에 나눠 뒀어요. 그런데 AZ a가 멈추자, 멀쩡한 AZ b의 앱 서버까지 밖으로 나가지 못해요. AZ a가 멈춰 있어도 b는 나갈 수 있게 해 주세요.",
      words: [["리전", "서울, 도쿄처럼 AWS 데이터센터가 모여 있는 지역이에요."], ["AZ(가용 영역)", "한 리전 안에서 전력과 네트워크가 따로인 데이터센터 묶음이에요. 하나가 멈춰도 다른 곳은 버텨요."]],
      show: ["upd", "igw", "pubA", "rtPub", "natA", "prvA", "rtA", "appA", "pubB", "natB", "prvB", "rtB", "appB"], base: base({ azDown: 1, rtB: "nat" }),
      ctl: ["natB", "rtB", "azDown"], probes: ["outB"],
      goals: [{ t: "AZ a가 멈춘 동안 앱 서버 b가 나가기", ok: function (l, s) { return ok(l, "outB") && !!s.azDown; } }],
      learn: ["NAT 게이트웨이는 AZ 하나에 놓여요. 그 AZ가 멈추면 함께 멈추고, 그 NAT 게이트웨이를 쓰던 다른 AZ의 서버도 나가지 못해요.",
        "AZ마다 하나씩 두고, 각 서브넷이 같은 AZ의 NAT 게이트웨이를 쓰게 해요. 대신 시간당 요금도 개수만큼 늘어요."],
      note: "여러 AZ에 저절로 펼쳐지는 리전형 NAT 게이트웨이(Regional NAT gateway)도 새로 나왔어요. 이 실습은 시험에 오래 나온, AZ마다 하나씩 두는 방식이에요.",
      exam: "“AZ 하나가 멈춰도 프라이빗 서버의 인터넷 연결을 유지” → AZ마다 NAT 게이트웨이 + AZ별 라우팅 테이블. “비용이 가장 낮게”이고 잠깐 끊겨도 되면 하나를 함께 써요." },

    { id: "s3", nav: "S3 지름길", title: "이번 달 NAT 요금이 왜 이렇게 많죠?",
      story: "앱 서버가 매일 책 표지 사진을 같은 리전의 S3에 올려요. 그런데 이 사진들이 모두 NAT 게이트웨이를 지나면서 처리 요금이 쌓이고 있어요. S3로 가는 길만 바꾸고, 업데이트는 그대로 받게 해 주세요.",
      words: [["S3", "파일을 저장하는 AWS 서비스예요. 내 VPC 안이 아니라 밖에 있어요."], ["게이트웨이 엔드포인트", "VPC에서 S3와 DynamoDB(AWS의 데이터베이스 서비스)로 바로 가는 전용 길이에요. 추가 요금이 없어요."]],
      show: ["upd", "s3", "igw", "gwe", "pubA", "rtPub", "natA", "prvA", "rtA", "appA"], base: base({}),
      ctl: ["gwe"], probes: ["s3", "outA"],
      goals: [{ t: "NAT 게이트웨이를 지나지 않고 S3에 올리기", ok: function (l) { return ok(l, "s3") && !l.s3.nat; } },
        { t: "S3로 가는 길을 바꾼 뒤에도 업데이트 받기", ok: function (l, s) { return ok(l, "outA") && !!s.gwe; } }],
      learn: ["게이트웨이 엔드포인트를 만들 때 라우팅 테이블을 고르면, S3로 가는 줄이 저절로 추가돼요.",
        "목적지를 더 좁게 적은 줄을 먼저 따라요. 0.0.0.0/0은 가장 넓은 줄이라 맨 마지막이에요. 그래서 S3는 엔드포인트로, 나머지는 NAT 게이트웨이로 가요."],
      exam: "“프라이빗 서브넷에서 S3로 대용량 전송, 비용 최소” → S3 게이트웨이 엔드포인트. S3와 DynamoDB만 이 방식을 써요." },

    { id: "check", nav: "종합 점검", title: "이유는 알려 드리지 않아요", blind: 1,
      story: "누군가 여러 설정을 한꺼번에 바꿔서 책방이 멈췄어요. 실제로 겪는 것처럼 ‘응답 없음’만 보여요. 앱 서버는 8080 포트로 주문을 받아요. 요청이 지나는 순서대로 라우팅 테이블, NACL, 보안 그룹을 하나씩 살펴 고치세요.",
      words: [["출발지가 보안 그룹인 규칙", "IP 대신 보안 그룹을 적으면, 그 보안 그룹이 붙은 서버에서 온 통신만 허용해요. ‘8080 ← 웹의 보안 그룹’은 웹 서버가 8080으로 보낸 것만 받는다는 뜻이에요."]],
      show: ["me", "upd", "igw", "pubA", "rtPub", "nacl", "sgWeb", "web", "natA", "prvA", "rtA", "sgApp", "appA"],
      base: base({ nacl: 1, rtPub: "none", naclOut: "443", rtA: "igw", sgApp: "web443" }),
      ctl: ["rtPub", "sgWeb", "naclAll", "rtAnat", "sgApp"], probes: ["web", "webapp", "outA"],
      goals: [{ t: "책방 사이트 열기", ok: function (l) { return ok(l, "web"); } },
        { t: "웹 서버가 앱 서버에 주문 넘기기", ok: function (l) { return ok(l, "webapp"); } },
        { t: "앱 서버가 업데이트 받기", ok: function (l) { return ok(l, "outA"); } },
        { t: "앱 서버에는 웹 서버만 들어오게 하기", ok: function (l, s) { return ok(l, "webapp") && s.sgApp === "web"; } }],
      learn: ["고장 난 곳은 네 군데였어요. 웹 서버 쪽에는 인터넷 게이트웨이로 가는 줄이 없었고, NACL은 443만 내보냈어요. 앱 서버 쪽은 NAT 게이트웨이 대신 인터넷 게이트웨이를 가리켰고, 앱 서버의 보안 그룹은 8080이 아니라 443을 허용했어요.",
        "답이 없을 때는 길을 순서대로 봐요. 주소(공인 IP) → 문(인터넷 게이트웨이·NAT) → 라우팅 → NACL → 보안 그룹이에요.",
        "앱 서버의 보안 그룹은 출발지로 IP 대신 웹 서버의 보안 그룹을 적을 수 있어요. 웹 서버가 늘거나 바뀌어도 규칙은 그대로예요."],
      exam: "“웹 계층에서만 앱 계층에 접근” → 앱의 보안 그룹에서 웹의 보안 그룹을 출발지로 허용." }
  ];

  window.PROBES = P;

  /* 설정: k = 상태 이름, v = [값, 이름, 풀이] */
  window.CTL = {
    pip: { t: "웹 서버의 공인 IP", at: "web", k: "pip", v: [[0, "없음"], [1, "붙임"]] },
    igw: { t: "인터넷 게이트웨이", at: "igw", k: "igw", v: [[0, "없음"], [1, "VPC에 연결"]] },
    rtPub: { t: "웹 서버 쪽 라우팅 테이블", at: "rtPub", k: "rtPub", rt: 1, v: [["none", "줄 없음"], ["igw", "인터넷 게이트웨이"]] },
    sgWeb: { t: "웹 서버의 보안 그룹 · 인바운드", at: "sgWeb", k: "sgWeb", v: [[0, "규칙 없음"], [1, "443 허용"]] },
    natA: { t: "NAT 게이트웨이를 둘 곳", at: "natA", k: "natA", v: [["none", "없음"], ["prv", "프라이빗 서브넷"], ["pub", "퍼블릭 서브넷"]] },
    rtA: { t: "앱 서버 쪽 라우팅 테이블", at: "rtA", k: "rtA", rt: 1, v: [["none", "줄 없음"], ["igw", "인터넷 게이트웨이"], ["nat", "NAT 게이트웨이"]] },
    rtAnat: { t: "앱 서버 쪽 라우팅 테이블", at: "rtA", k: "rtA", rt: 1, v: [["none", "줄 없음"], ["igw", "인터넷 게이트웨이"], ["nat", "NAT 게이트웨이"]] },
    naclOut: { t: "NACL · 아웃바운드 허용", at: "nacl", k: "naclOut", v: [["none", "없음"], ["443", "443"], ["eph", "1024–65535"]] },
    naclAll: { t: "웹 서버 쪽 서브넷의 NACL · 아웃바운드 허용", at: "nacl", k: "naclOut", v: [["none", "없음"], ["443", "443만"], ["all", "모두"]] },
    block: { t: "수상한 IP 막기", at: "nacl", k: "block", v: [["none", "안 함"], ["sg", "보안 그룹에 거부"], ["n200", "NACL 200번 거부"], ["n90", "NACL 90번 거부"]],
      hint: { sg: "보안 그룹에는 허용 규칙만 적을 수 있어요. 거부는 만들 수 없어서 달라지는 것이 없어요.", n200: "NACL의 인바운드에는 이미 ‘100번: 443 허용’이 있어요.", n90: "NACL의 인바운드에는 이미 ‘100번: 443 허용’이 있어요." } },
    natB: { t: "AZ b의 NAT 게이트웨이", at: "natB", k: "natB", v: [[0, "없음"], [1, "퍼블릭 서브넷 b에 만들기"]] },
    rtB: { t: "앱 서버 b 쪽 라우팅 테이블", at: "rtB", k: "rtB", rt: 1, v: [["nat", "AZ a의 NAT"], ["natB", "AZ b의 NAT"]] },
    azDown: { t: "AZ a", at: "appA", k: "azDown", v: [[0, "정상"], [1, "멈춤"]] },
    gwe: { t: "S3 게이트웨이 엔드포인트", at: "gwe", k: "gwe", v: [[0, "없음"], [1, "만들고 라우팅 테이블에 연결"]] },
    sgApp: { t: "앱 서버의 보안 그룹 · 인바운드", at: "sgApp", k: "sgApp", v: [["web443", "443 ← 웹의 보안 그룹"], ["all", "8080 ← 모든 주소"], ["web", "8080 ← 웹의 보안 그룹"]] }
  };
})();
