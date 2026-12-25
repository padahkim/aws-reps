/* 출입 심사대 — 근무 수칙과 방문객 (문제 데이터).
   ev = 판정을 가르는 근거. "서류-줄"(0부터), "card"(신원·출입증), "none"(허용 줄 없음), "p0"(말한 구절).
   배열이면 전부 골라야 하고, any 가 있으면 그중 하나면 된다. */
(function () {
  "use strict";
  var OPS = "111122223333", DEV = "444455556666";

  function arn(r) {
    if (r === "*") return "*";
    if (r.indexOf("role/") === 0) return "arn:aws:iam::" + OPS + ":" + r;
    return "arn:aws:s3:::" + r;
  }
  function user(name, acc) { return "arn:aws:iam::" + (acc || OPS) + ":user/" + name; }
  /* 정책 한 줄: 효과, 행동, 대상(없으면 신뢰 정책), 사람 말, { p: 허용할 상대, cond: 조건 } */
  function line(e, a, r, human, more) {
    more = more || {};
    return { e: e, a: a, r: r, arn: r ? arn(r) : null, human: human, p: more.p, cond: more.cond };
  }

  var readReport = line("allow", "s3:GetObject", "report-bucket/*", "보고서 버킷의 파일 읽기");
  var allS3 = line("allow", "s3:*", "*", "S3의 모든 행동, 모든 대상");
  var noDelete = line("deny", "s3:DeleteObject", "*", "모든 파일 지우기");
  var admin = line("allow", "*", "*", "모든 행동, 모든 대상 (관리자)");
  var noMfaDelete = line("deny", "s3:DeleteObject", "*", "MFA 없이 들어온 요청이면 파일 지우기",
    { cond: { BoolIfExists: { "aws:MultiFactorAuthPresent": "false" } } });

  function mine(who, l) { return { t: "유저의 정책", at: who + "에게 붙어 있음", l: l }; }
  function scp(at) {
    return { t: "SCP", at: at, l: [line("allow", "*", "*", "상한선: 모든 행동"), line("deny", "cloudtrail:StopLogging", "*", "활동 기록 끄기")] };
  }
  var rolePolicy = { t: "역할의 정책", at: "report-reader 역할에 붙어 있음", l: [readReport] };

  var DAYS = [
    { part: 0, title: "허용한 줄이 있어야 통과",
      intro: "AWS에서는 누가 무언가를 하려고 할 때마다 요청이 들어와요. 오늘부터 여러분이 그 요청을 심사해요.",
      rules: [["허용한 줄이 없으면 거부", "행동과 대상이 둘 다 맞는 허용 줄이 있어야 통과예요."],
              ["그룹의 정책은 그룹에 든 유저에게 적용", "유저에게 직접 붙은 서류가 없어도 그룹의 서류를 봐요."]],
      words: [["AWS 계정(Account)", "자원과 권한을 나누는 가장 큰 울타리예요. 로그인 아이디가 아니에요."],
              ["IAM", "누가 무엇을 할 수 있는지 관리하는 AWS 서비스예요."],
              ["유저(User)", "AWS 계정 안에 만든 사람별 신원이에요."],
              ["그룹(Group)", "유저를 모아 같은 정책을 한 번에 주는 묶음이에요."],
              ["정책(Policy)", "무엇을 해도 되는지 적은 서류예요."],
              ["버킷(Bucket)", "AWS의 파일 저장 서비스인 S3에서 파일을 담는 통이에요. 이름 뒤의 /*는 그 안의 모든 파일을 뜻해요."],
              ["행동과 대상", "정책 원문의 Action과 Resource예요. 시험에서는 작업, 리소스라고 불러요."]] },
    { part: 0, title: "거부 줄은 무엇보다 세다",
      intro: "오늘은 거부 줄이 섞인 서류와, 서류가 두 장인 방문객이 와요. *는 “전부”라는 뜻이에요.",
      rules: [["맞는 거부 줄이 하나라도 있으면 거부", "허용 줄이 몇 개든 뒤집지 못해요."],
              ["같은 계정이면 서류 한 장의 허용으로 충분", "유저의 정책과 버킷 정책 중 하나만 허용해도 통과예요. 거부 줄은 양쪽 모두에서 찾아요."]],
      words: [["버킷 정책(Bucket policy)", "버킷에 붙은 서류예요. 누구에게 허용하는지도 적혀 있어요."]] },
    { part: 0, title: "잠깐 빌려 쓰는 출입증",
      intro: "오늘은 자기 이름 대신 임시 출입증을 들고 오는 방문객이 있어요.",
      rules: [["시간이 지난 출입증은 거부", "서류에 허용이 있어도 볼 필요가 없어요."],
              ["역할은 신뢰 정책에 적힌 상대만 빌린다", "유저의 정책에만 허용이 있으면 빌릴 수 없어요."]],
      words: [["자격 증명(Credential)", "내가 누구인지 증명하는 정보예요. 비밀번호나 액세스 키가 여기에 들어가요."],
              ["액세스 키(Access key)", "프로그램이 AWS에 요청할 때 쓰는 키 한 쌍이에요. 유저의 액세스 키는 끄거나 지울 때까지 계속 쓸 수 있어요."],
              ["역할(Role)", "필요할 때 잠깐 빌려 쓰는 신원이에요. 빌리면 만료 시각이 있는 임시 자격 증명을 받아요."],
              ["STS", "그 임시 자격 증명을 내주는 서비스예요. 역할을 빌리는 요청이 sts:AssumeRole이에요."],
              ["신뢰 정책(Trust policy)", "이 역할을 누가 빌릴 수 있는지 적은, 역할에 붙은 서류예요."]] },
    { part: 0, title: "한 번 더 확인하고, 마스터키는 넣어 두기",
      intro: "오늘은 조건이 붙은 줄과, 정책 서류가 아예 필요 없는 특별한 방문객을 만나요.",
      rules: [["조건이 있는 줄은 조건까지 맞아야 효력이 있다", "조건이 맞지 않으면 그 줄은 없는 것과 같아요."],
              ["루트 사용자는 정책이 없어도 통과", "루트 사용자에게는 유저의 정책을 붙일 수 없어요. 그만큼 막기 어려워서 평소에는 쓰지 않아요."]],
      words: [["MFA", "비밀번호에 더해 휴대폰 앱 등으로 한 번 더 확인하는 방법이에요."],
              ["루트 사용자(Root user)", "AWS 계정을 만들 때 생기는 신원이에요. 그 계정의 모든 것을 할 수 있어요."]] },
    { part: 1, multi: true, title: "다른 계정에서 온 손님",
      intro: "회사가 커져 개발 계정과 운영 계정을 나눴어요. 이제 다른 계정의 유저도 창구에 와요.",
      rules: [["다른 계정이면 양쪽 모두 허용해야 통과", "방문객 쪽 정책과 대상 쪽 정책에 모두 허용 줄이 있어야 해요."],
              ["키를 나눠 주지 않고 역할을 빌려준다", "운영 계정이 역할을 만들고, 개발 계정의 유저가 그 역할을 잠깐 빌려요."]],
      words: [["교차 계정 접근(Cross-account access)", "한 계정의 신원이 다른 계정의 자원을 쓰는 것이에요."]] },
    { part: 1, multi: true, title: "본사 규칙은 상한선이다",
      intro: "본사가 모든 계정을 한 조직으로 묶고 규칙을 내려보냈어요. 이제 본사 서류도 함께 봐요.",
      rules: [["SCP는 상한선일 뿐 권한을 주지 않는다", "SCP가 허용하고, 지금까지 배운 수칙으로도 허용돼야 통과예요."],
              ["SCP의 거부는 멤버 계정의 루트 사용자도 막는다", "4일째에 막기 어렵다고 한 루트 사용자까지 본사가 막는 방법이에요."],
              ["관리 계정에는 SCP가 적용되지 않는다", "관리 계정의 요청은 SCP를 빼고, 지금까지 배운 수칙대로 심사해요."]],
      words: [["Organizations", "여러 AWS 계정을 한 조직으로 묶어 관리하는 서비스예요."],
              ["관리 계정 · 멤버 계정", "조직을 만들고 관리하는 계정 하나가 관리 계정, 나머지가 멤버 계정이에요."],
              ["SCP(서비스 제어 정책)", "멤버 계정이 할 수 있는 일의 최대 범위를 정하는 조직의 서류예요."],
              ["CloudTrail", "누가 무엇을 했는지 기록하는 서비스예요. cloudtrail:StopLogging은 그 기록을 끄는 행동이에요."]] },
    { part: 1, title: "안내 데스크: 어느 창구로 보낼까",
      intro: "마지막 날에는 도장 대신 안내를 맡아요. 방문객의 고민을 듣고 알맞은 창구로 보내 주세요.",
      rules: [["SCP", "여러 계정에 넘을 수 없는 상한선을 그어요."],
              ["Control Tower", "보안 기준을 갖춘 다중 계정 환경을 자동으로 꾸리고 관리해요."],
              ["IAM Identity Center", "직원이 한 번 로그인해 맡은 여러 계정에 들어가게 해요."],
              ["교차 계정 역할", "다른 계정의 상대에게 키 없이 잠깐 권한을 빌려줘요."],
              ["AD Connector", "회사 서버의 Active Directory로 AWS 로그인을 이어 줘요. 정보를 AWS에 저장하지 않아요."]],
      words: [["Active Directory", "회사가 직원 아이디와 비밀번호를 관리할 때 많이 쓰는 Microsoft의 명부예요."],
              ["리전(Region)", "AWS가 서버를 모아 둔 지역이에요. 서울, 도쿄 등이 있어요."]],
      desks: ["SCP", "Control Tower", "IAM Identity Center", "교차 계정 역할", "AD Connector"] }
  ];

  var CASES = [
    /* 1일째 */
    { id: "read-ok", d: 0, who: "민지", kind: "IAM 유저", say: "7월 보고서를 읽고 싶어요.", a: "s3:GetObject", r: "report-bucket/2026-07.pdf",
      docs: [mine("민지", [readReport])], ans: "allow", ev: ["0-0"],
      why: "행동(s3:GetObject)과 대상(report-bucket 안의 파일)이 모두 맞는 허용 줄이 있어요." },
    { id: "wrong-action", d: 0, who: "민지", kind: "IAM 유저", say: "다 읽었으니 이 보고서는 지울게요.", a: "s3:DeleteObject", r: "report-bucket/2026-07.pdf",
      docs: [mine("민지", [readReport])], ans: "deny", ev: ["none"],
      why: "대상은 맞지만 허용된 행동은 읽기뿐이에요. 지우기를 허용한 줄이 없어요.",
      term: "<b>암묵적 거부</b>(implicit deny): 거부한다고 적혀 있지 않아도, 허용한 줄이 없으면 거부예요." },
    { id: "wrong-resource", d: 0, who: "준호", kind: "IAM 유저", say: "급여 파일을 읽으려고요.", a: "s3:GetObject", r: "salary-bucket/2026-07.xlsx",
      docs: [mine("준호", [readReport])], ans: "deny", ev: ["none"],
      why: "행동은 맞지만 버킷이 달라요. 이 줄은 report-bucket만 허용해요." },
    { id: "group", d: 0, who: "지우", kind: "IAM 유저 · analysts 그룹", say: "오늘 입사했어요. 보고서를 읽어도 되나요?", a: "s3:GetObject", r: "report-bucket/2026-07.pdf",
      docs: [mine("지우", []), { t: "그룹의 정책", at: "analysts 그룹에 붙어 있음", l: [readReport] }], ans: "allow", ev: ["1-0"],
      why: "지우에게 직접 붙은 줄은 없지만, 지우가 든 그룹의 정책이 허용해요.",
      term: "사람이 많아지면 유저마다 정책을 붙이지 않고 <b>그룹에 붙여</b> 관리해요." },

    /* 2일째 */
    { id: "explicit-deny", d: 1, who: "준호", kind: "IAM 유저", say: "저 이제 S3는 뭐든 할 수 있어요. 옛 보고서를 지울게요.", a: "s3:DeleteObject", r: "report-bucket/2025-01.pdf",
      docs: [mine("준호", [allS3, noDelete])], ans: "deny", ev: ["0-1"],
      why: "첫 줄이 모든 행동을 허용해도, 지우기를 막는 거부 줄이 이겨요.",
      term: "<b>명시적 거부</b>(explicit deny): 서류에 거부라고 적힌 것이에요. 시험에서 “권한이 넓은데도 막힌다”고 하면 거부 줄부터 찾아요." },
    { id: "deny-not-matching", d: 1, who: "준호", kind: "IAM 유저", say: "그럼 새 보고서를 올리는 건요?", a: "s3:PutObject", r: "report-bucket/2026-08.pdf",
      docs: [mine("준호", [allS3, noDelete])], ans: "allow", ev: ["0-0"],
      why: "거부 줄은 지우기만 막아요. 올리기는 첫 줄이 허용해요." },
    { id: "bucket-policy", d: 1, who: "서연", kind: "IAM 유저 · 버킷과 같은 계정", say: "급여 파일을 확인하러 왔어요.", a: "s3:GetObject", r: "salary-bucket/2026-07.xlsx",
      docs: [mine("서연", [readReport]),
             { t: "버킷 정책", at: "salary-bucket에 붙어 있음", l: [line("allow", "s3:GetObject", "salary-bucket/*", "서연에게 급여 파일 읽기", { p: user("seoyeon") })] }],
      ans: "allow", ev: ["1-0"],
      why: "서연의 정책에는 없지만 버킷 정책이 서연을 허용해요. 같은 계정이라 한 장이면 충분해요." },

    /* 3일째 */
    { id: "role-valid", d: 2, who: "하린", kind: "report-reader 역할을 빌린 상태", now: "13:20", say: "빌린 출입증으로 보고서를 읽을게요.", a: "s3:GetObject", r: "report-bucket/2026-07.pdf",
      card: ["임시 출입증", "report-reader 역할 · 13:00에 빌림", "만료", "14:00"], docs: [rolePolicy], ans: "allow", ev: ["0-0"],
      why: "출입증이 아직 유효하고, 역할의 정책이 이 요청을 허용해요. 역할을 빌린 동안에는 역할의 권한으로 심사해요." },
    { id: "role-expired", d: 2, who: "하린", kind: "report-reader 역할을 빌린 상태", now: "14:05", say: "하나만 더 읽을게요. 아까는 됐잖아요.", a: "s3:GetObject", r: "report-bucket/2026-06.pdf",
      card: ["임시 출입증", "report-reader 역할 · 13:00에 빌림", "만료", "14:00"], docs: [rolePolicy], ans: "deny", ev: ["card"],
      why: "14:00에 만료됐어요. 역할을 다시 빌려 새 출입증을 받아야 해요.",
      term: "임시 자격 증명은 새어 나가도 만료되면 쓸 수 없어요. 그래서 시험에서는 <b>오래 쓰는 액세스 키보다 역할</b>을 쓰는 답이 유리해요." },
    { id: "trust-missing", d: 2, who: "민지", kind: "IAM 유저 · 역할과 같은 계정", say: "배포용 역할을 빌리고 싶어요. 제 서류에 된다고 적혀 있어요.", a: "sts:AssumeRole", r: "role/deploy",
      docs: [mine("민지", [line("allow", "sts:AssumeRole", "role/deploy", "deploy 역할 빌리기")]),
             { t: "신뢰 정책", at: "deploy 역할에 붙어 있음", l: [line("allow", "sts:AssumeRole", null, "준호에게 이 역할 빌려주기", { p: user("junho") })] }],
      ans: "deny", ev: ["none"],
      why: "신뢰 정책에는 준호만 있어요. 민지의 정책에 허용이 있어도 역할 쪽에서 민지를 믿지 않으면 빌릴 수 없어요.",
      term: "역할은 어제 배운 “한 장이면 충분”의 <b>예외</b> 중 하나예요. 역할의 신뢰 정책이 꼭 허용해야 해요.",
      alt: { "0-0": "이 줄만으로는 부족해요. 신뢰 정책에도 민지가 있어야 해요.", "1-0": "이 줄은 준호를 허용하는 줄이에요." } },

    /* 4일째 */
    { id: "mfa-missing", d: 3, who: "준호", kind: "IAM 유저", say: "비밀번호로 로그인했어요. 옛 보고서를 지울게요.", a: "s3:DeleteObject", r: "report-bucket/2025-02.pdf", facts: [["MFA", "안 함"]],
      docs: [mine("준호", [allS3, noMfaDelete])], ans: "deny", ev: ["0-1"],
      why: "MFA 없이 들어온 요청이라 거부 줄의 조건이 맞아요. 거부가 허용을 이겨요." },
    { id: "mfa-done", d: 3, who: "준호", kind: "IAM 유저", say: "휴대폰으로 한 번 더 확인하고 다시 왔어요.", a: "s3:DeleteObject", r: "report-bucket/2025-02.pdf", facts: [["MFA", "확인함"]],
      docs: [mine("준호", [allS3, noMfaDelete])], ans: "allow", ev: ["0-0"],
      why: "MFA를 거쳤으니 거부 줄의 조건이 맞지 않아요. 남은 허용 줄로 통과해요.",
      term: "지우기처럼 위험한 행동에만 MFA를 요구할 때 이렇게 <b>조건(Condition)</b>을 써요." },
    { id: "root", d: 3, who: "대표", kind: "루트 사용자 · 하나만 따로 쓰는 계정", say: "보고서 하나 읽으려고요. 서류는 없는데요?", a: "s3:GetObject", r: "report-bucket/2026-07.pdf", facts: [["MFA", "확인함"]],
      card: ["루트 사용자 신분증", "이 계정을 만든 이메일로 로그인함", "권한", "계정 안의 모든 것"], docs: [], ans: "allow", ev: ["card"],
      why: "루트 사용자는 정책이 없어도 계정의 모든 것을 할 수 있어요. 통과는 되지만, 보고서 읽기 같은 일에 쓰면 안 돼요.",
      term: "루트 사용자는 <b>MFA를 켜고, 액세스 키를 만들지 않고, 꼭 필요한 일에만</b> 써요. 평소 일은 권한을 줄인 다른 신원으로 해요." },

    /* 5일째 */
    { id: "cross-one-side", d: 4, who: "도윤", kind: "개발 계정의 IAM 유저", say: "운영 계정의 로그를 보러 왔어요.", a: "s3:GetObject", r: "ops-log-bucket/app.log",
      docs: [{ t: "유저의 정책", at: "개발 계정 · 도윤에게 붙어 있음", l: [line("allow", "s3:GetObject", "ops-log-bucket/*", "운영 로그 읽기")] },
             { t: "버킷 정책", at: "운영 계정 · ops-log-bucket에 붙어 있음", l: [line("allow", "s3:GetObject", "ops-log-bucket/*", "준호(운영 계정)에게 로그 읽기", { p: user("junho") })] }],
      ans: "deny", ev: ["none"],
      why: "도윤 쪽은 허용했지만 버킷 정책에는 준호만 있어요. 다른 계정이면 양쪽이 모두 허용해야 해요.",
      alt: { "0-0": "개발 계정 쪽 허용이에요. 운영 계정 쪽 허용이 빠졌어요.", "1-0": "이 줄은 준호를 허용하는 줄이에요." } },
    { id: "cross-both", d: 4, who: "도윤", kind: "개발 계정의 IAM 유저", say: "버킷 정책에 제 이름을 넣어 달라고 했어요. 이제 될까요?", a: "s3:GetObject", r: "ops-log-bucket/app.log",
      docs: [{ t: "유저의 정책", at: "개발 계정 · 도윤에게 붙어 있음", l: [line("allow", "s3:GetObject", "ops-log-bucket/*", "운영 로그 읽기")] },
             { t: "버킷 정책", at: "운영 계정 · ops-log-bucket에 붙어 있음", l: [line("allow", "s3:GetObject", "ops-log-bucket/*", "준호(운영 계정)에게 로그 읽기", { p: user("junho") }), line("allow", "s3:GetObject", "ops-log-bucket/*", "도윤(개발 계정)에게 로그 읽기", { p: user("doyun", DEV) })] }],
      ans: "allow", ev: ["0-0", "1-1"],
      why: "개발 계정의 유저 정책과 운영 계정의 버킷 정책이 모두 도윤을 허용해요." },
    { id: "cross-other-side", d: 4, who: "지우", kind: "개발 계정의 IAM 유저", say: "버킷 정책에 제 이름이 있대요. 서연도 그걸로 통과했다던데요?", a: "s3:GetObject", r: "ops-log-bucket/app.log",
      docs: [{ t: "유저의 정책", at: "개발 계정 · 지우에게 붙어 있음", l: [readReport] },
             { t: "버킷 정책", at: "운영 계정 · ops-log-bucket에 붙어 있음", l: [line("allow", "s3:GetObject", "ops-log-bucket/*", "지우(개발 계정)에게 로그 읽기", { p: user("jiu", DEV) })] }],
      ans: "deny", ev: ["none"],
      why: "서연은 버킷과 같은 계정이라 한 장으로 충분했어요. 지우는 다른 계정이라 자기 쪽 정책에도 허용이 있어야 해요.",
      alt: { "1-0": "운영 계정 쪽 허용이에요. 지우 쪽 허용이 빠졌어요.", "0-0": "이 줄은 다른 버킷(report-bucket)을 허용하는 줄이에요." } },
    { id: "cross-role", d: 4, who: "도윤", kind: "개발 계정의 IAM 유저", say: "볼 버킷이 많아졌어요. 운영 계정의 조회용 역할을 빌릴게요.", a: "sts:AssumeRole", r: "role/ops-reader",
      docs: [{ t: "유저의 정책", at: "개발 계정 · 도윤에게 붙어 있음", l: [line("allow", "sts:AssumeRole", "role/ops-reader", "운영 계정의 ops-reader 역할 빌리기")] },
             { t: "신뢰 정책", at: "운영 계정 · ops-reader 역할에 붙어 있음", l: [line("allow", "sts:AssumeRole", null, "도윤(개발 계정)에게 이 역할 빌려주기", { p: user("doyun", DEV) })] }],
      ans: "allow", ev: ["0-0", "1-0"],
      why: "도윤의 정책과 역할의 신뢰 정책이 모두 허용해요. 빌린 뒤에는 역할의 정책에 적힌 만큼만 할 수 있어요.",
      term: "시험에서 “다른 계정에 안전하게 접근”이 나오면 <b>액세스 키 공유가 아니라 역할</b>을 떠올려요." },

    /* 6일째 */
    { id: "scp-no-grant", d: 5, who: "서연", kind: "멤버 계정의 IAM 유저", say: "본사 서류에 전부 허용이라고 적혀 있던데, 서버를 만들어도 되죠?", a: "ec2:RunInstances", r: "새 서버(EC2 인스턴스)",
      docs: [mine("서연", [readReport]), scp("서연의 계정에 적용됨")], ans: "deny", ev: ["none"],
      why: "SCP의 허용은 “여기까지는 가능하다”는 상한선이에요. 서연의 정책에 서버 만들기 허용이 없으니 거부예요.",
      alt: { "1-0": "SCP의 허용은 권한을 주지 않아요. 유저의 정책에도 허용이 있어야 해요." } },
    { id: "scp-both", d: 5, who: "준호", kind: "멤버 계정의 IAM 유저 · 관리자", say: "저는 관리자예요. 서버를 하나 만들게요.", a: "ec2:RunInstances", r: "새 서버(EC2 인스턴스)",
      docs: [mine("준호", [admin]), scp("준호의 계정에 적용됨")], ans: "allow", ev: ["0-0", "1-0"],
      why: "준호의 정책이 허용하고, SCP의 상한선 안에 있어요. 둘 다 있어야 통과해요." },
    { id: "scp-deny", d: 5, who: "준호", kind: "멤버 계정의 IAM 유저 · 관리자", say: "기록이 너무 많이 쌓여요. 활동 기록을 잠깐 끌게요.", a: "cloudtrail:StopLogging", r: "활동 기록(CloudTrail)",
      docs: [mine("준호", [admin]), scp("준호의 계정에 적용됨")], ans: "deny", ev: ["1-1"],
      why: "계정의 관리자라도 SCP의 거부는 넘을 수 없어요.",
      term: "시험에서 “<b>관리자도 못 하게</b> 막아야 한다”가 나오면 SCP를 떠올려요." },
    { id: "scp-root", d: 5, who: "지사장", kind: "멤버 계정의 루트 사용자", say: "나는 루트 사용자니까 괜찮죠? 기록을 꺼 주세요.", a: "cloudtrail:StopLogging", r: "활동 기록(CloudTrail)",
      card: ["루트 사용자 신분증", "멤버 계정을 만든 이메일로 로그인함", "권한", "계정 안의 모든 것"], docs: [scp("지사장의 계정에 적용됨")], ans: "deny", ev: ["0-1"],
      why: "SCP는 멤버 계정의 루트 사용자에게도 적용돼요. 4일째에 만난 대표의 계정은 조직에 속하지 않아 SCP가 없었어요." },
    { id: "scp-management", d: 5, who: "하린", kind: "관리 계정의 IAM 유저 · 관리자", say: "본사 관리 계정에서 왔어요. 기록 설정을 바꾸려고 잠깐 끌게요.", a: "cloudtrail:StopLogging", r: "활동 기록(CloudTrail)",
      docs: [mine("하린", [admin]), scp("조직 전체에 붙어 있음")], ans: "allow", ev: ["0-0"],
      why: "SCP는 멤버 계정만 제한해요. 관리 계정의 하린은 자기 정책만으로 통과해요.",
      term: "그래서 관리 계정에는 <b>일반 업무용 자원을 두지 않고</b>, 들어갈 수 있는 사람도 적게 둬요.",
      alt: { "1-1": "이 거부 줄은 관리 계정에는 적용되지 않아요.", "0-0,1-0": "하린의 정책은 맞아요. 하지만 관리 계정이라 SCP 줄은 볼 필요가 없어요." } },

    /* 7일째 */
    { id: "desk-sso", d: 6, who: "서연", kind: "인사팀", say: ["AWS 계정이 40개로 늘었어요.", "직원이 회사 아이디로 한 번만 로그인하면", "맡은 계정들에 바로 들어가게 하고 싶어요."],
      ans: "IAM Identity Center", any: ["p1", "p2"],
      why: "한 번 로그인해 여러 AWS 계정에 들어가는 일은 IAM Identity Center가 맡아요. 계정마다 IAM 유저를 만들지 않아도 돼요.",
      term: "계정마다 줄 권한은 <b>권한 세트</b>(Permission set)로 만들어 직원이나 그룹에 배정해요." },
    { id: "desk-tower", d: 6, who: "도윤", kind: "플랫폼팀", say: ["회사가 커지면서 팀이 계속 늘고 있어요.", "보안 기준을 갖춘 다중 계정 환경을", "하나하나 설정하지 않고 자동으로 꾸리고 싶어요."],
      ans: "Control Tower", any: ["p1", "p2"],
      why: "Control Tower는 모범 사례에 맞춘 다중 계정 환경을 꾸리고, 새 계정도 같은 기준으로 만들어 줘요.",
      term: "Control Tower는 Organizations와 IAM Identity Center 같은 서비스를 <b>묶어서 설정</b>해 줘요. 상한선 하나만 필요하면 SCP로 충분해요." },
    { id: "desk-scp", d: 6, who: "하린", kind: "보안팀", say: ["우리 서비스는 한국 고객만 써요.", "멤버 계정의 관리자라도", "서울이 아닌 리전에는 서버를 못 만들게 막아 주세요."],
      ans: "SCP", any: ["p1", "p2"],
      why: "계정의 관리자도 넘지 못하는 선은 SCP로 그어요. 유저의 정책은 그 계정의 관리자가 바꿀 수 있어요." },
    { id: "desk-role", d: 6, who: "민지", kind: "재무팀", say: ["외부 감사 업체와 계약했어요.", "그 업체가 자기네 AWS 계정에서", "우리 기록을 필요할 때만 읽어야 해요."],
      ans: "교차 계정 역할", any: ["p1", "p2"],
      why: "상대에게 AWS 계정이 있으니, 읽기 권한만 가진 역할을 만들어 빌려주면 돼요. 유저나 액세스 키를 만들어 줄 필요가 없어요.",
      term: "외부 업체에 역할을 빌려줄 때는 신뢰 정책에 <b>외부 ID</b>(External ID)를 조건으로 넣어요. 업체가 다른 고객의 일로 우리 역할을 잘못 쓰는 것을 막아 줘요." },
    { id: "desk-ad", d: 6, who: "준호", kind: "사내 IT팀", say: ["직원 명부는 회사 서버의 Active Directory에 있어요.", "그 정보를 AWS에 저장하지 않으면서", "AWS의 업무용 앱에 같은 아이디로 로그인하게 하고 싶어요."],
      ans: "AD Connector", any: ["p0", "p1"],
      why: "AD Connector는 로그인 요청을 회사의 Active Directory로 넘겨 줘요. 정보를 AWS에 저장하지 않아요.",
      term: "AWS 안에 Active Directory를 <b>새로 두고 싶다면</b> AWS Managed Microsoft AD를 골라요." }
  ];

  window.GATE = { PARTS: ["1부 · 계정 하나", "2부 · 계정 여러 개"], DAYS: DAYS, CASES: CASES };
})();
