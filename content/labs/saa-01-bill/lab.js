/* AWS 서비스로 가는 요청을 어느 길로 보내나.
   사실의 근거(2027-01-02 확인)
   - 게이트웨이 엔드포인트: S3·DynamoDB, 추가 요금 없음, 고른 표에 줄이 생김, 더 구체적이라 먼저: https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html
   - 가장 구체적인 줄: https://docs.aws.amazon.com/vpc/latest/userguide/route-tables-priority.html
   - 인터페이스 엔드포인트: 서브넷 안의 사설 IP와 보안 그룹, 시간과 GB 요금: https://docs.aws.amazon.com/vpc/latest/privatelink/create-interface-endpoint.html
   - Secrets Manager 를 인터넷 없이: https://docs.aws.amazon.com/secretsmanager/latest/userguide/vpc-endpoint-overview.html
   - NAT 요금과 줄이는 법: https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html
   사용량 8,600GB·40GB 는 지어낸 숫자다. 화면에도 그렇게 적는다. */
(() => {
  "use strict";
  const t = (k, w) => Lab.t(k, w), { who, table, server, subnet, at, mark, stop } = Pic;
  Lab.terms({
    s3: ["S3 (Simple Storage Service)", "AWS의 파일 저장소예요. 우리 VPC 안에 있는 것이 아니라, VPC 밖에서 주소로 부르는 서비스예요."],
    nat: ["NAT 게이트웨이", "안쪽 서버 대신 밖에 요청을 보내고 응답을 건네요. 켜 둔 시간과 지나간 양에 요금이 붙어요."],
    pri: ["프라이빗 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없는 서브넷이에요. 손님이 부를 일이 없는 서버를 둬요."],
    az: ["AZ (Availability Zone, 가용 영역)", "한 지역 안에서 서로 떨어진 데이터센터 묶음이에요. 하나가 멈춰도 다른 쪽은 돌아가게, 한끼는 두 곳에 나눠 둬요."],
    rt: ["라우팅 테이블", "서브넷에서 나가는 것을 목적지마다 어디로 보낼지 적은 표예요."],
    gw: ["게이트웨이 엔드포인트", "S3와 DynamoDB로 가는 전용 길이에요. 고른 라우팅 테이블에 그 서비스로 가는 줄이 저절로 생겨요. 추가 요금이 없어요."],
    itf: ["인터페이스 엔드포인트", "서브넷 안에 AWS 서비스로 통하는 문을 하나 만드는 거예요. 문은 VPC 안의 프라이빗 IP를 받고, 보안 그룹도 붙어요. 시간과 지나간 양에 요금이 붙어요."],
    dyn: ["DynamoDB", "AWS의 키-값 데이터베이스예요. S3처럼 VPC 밖에 있어요."],
    sm: ["Secrets Manager", "비밀번호 같은 것을 코드 대신 보관해 주는 AWS 서비스예요. S3처럼 VPC 밖에 있어요."],
    pl: ["S3의 주소 목록", "S3가 쓰는 주소를 AWS가 모아 둔 목록(prefix list)이에요. 표에는 pl-로 시작하는 이름으로 적혀요."],
    any: ["0.0.0.0/0", "다른 줄에 안 맞은 모든 주소라는 뜻이에요."]
  });
  const LOCAL = ["10.0.0.0/16", "local"], ANY = "0.0.0.0/0";

  function meter(photo, pay, note) {
    const sum = photo + pay, w = x => x > 100 ? 84 : 14, num = { 8640: "8,640", 8600: "8,600", 40: "40", 0: "0" };
    return `<div class="meter"><p>한 달 동안 NAT 게이트웨이를 지나는 양 <b>${num[sum]}GB</b></p><div class="bar2">${photo ? `<i class="p" style="width:${w(photo)}%">${photo ? "사진 8,600GB" : ""}</i>` : ""}${pay ? `<i class="q" style="width:${w(pay)}%">40GB</i>` : ""}</div><small>${note || "주황은 사진, 보라는 결제사 내역. 이야기를 위해 지어낸 숫자예요."}</small></div>`;
  }
  /** o = { s3, pay, sm, out, r1, r2, r3, nat, gwOn, itf, pick, stop, drop } */
  function map(o, v) {
    const here = v.busy ? null : o.stop, n = (k, name, sub, x) => who(k, name, sub, v.busy || !x ? "" : x[0], v.busy || !x ? "" : x[1]);
    const pick = (k, w) => o.pick === undefined ? "" : `<button type="button" class="pick" data-act="guess" data-arg="${k}" aria-pressed="${o.pick === k}">${w}</button>`;
    const tb = (k, rows, name) => `<div class="tbl">${table(k, name || "라우팅 테이블", rows, here)}${o.drop && o.drop !== k ? `<div class="slot" data-drop="${k}">이 표에 연결</div>` : ""}</div>`;
    return `<div class="map down"><div class="net"><b>VPC 밖</b>${n("pay", "결제사", "인터넷", o.pay)}${n("s3", "S3", "사진 버킷", o.s3)}${o.sm === undefined ? "" : n("sm", "Secrets Manager", "비밀번호", o.sm)}${o.out ? n("out", "모르는 주소", "198.51.100.66", o.out) : ""}</div>
      <div class="vpc"><span class="name">한끼 VPC</span><div class="gate on"${at("igw")}>인터넷 게이트웨이</div>${o.gwOn ? `<div class="ep"${at("gw")}>게이트웨이 엔드포인트<code>S3로 가는 전용 길</code></div>` : ""}<div class="cols">
      ${subnet("pub", "퍼블릭 서브넷", "", tb("rt1", o.r1 || [LOCAL, [ANY, "인터넷 게이트웨이"]]) + (o.nat === false ? `<div class="nat gone">NAT 게이트웨이</div>` : `<div class="nat"${at("nat")}>NAT 게이트웨이<code>시간 + GB 요금</code></div>`) + pick("nat", "NAT를 지나서 가요"))}
      ${subnet("pri", "프라이빗 서브넷", "", tb("rt2", o.r2 || [LOCAL, [ANY, "NAT 게이트웨이"]]) + `<div class="srv"${at("photo")}>사진 서버<code>10.0.11.60</code></div><div class="srv"${at("acct")}>정산 서버<code>10.0.11.40</code></div>` + pick("in", "VPC 안에서 바로 가요"))}
      ${subnet("pri", "급여 서브넷", "", tb("rt3", o.r3 || [LOCAL]) + (o.itf ? `<div class="ep"${at("itf")}>인터페이스 엔드포인트<code>10.0.21.70</code></div>` : "") + `<div class="srv"${at("sal")}>급여 서버<code>10.0.21.30</code></div>`)}
      </div></div></div>`;
  }
  const PAYBACK = k => ({ path: ["pay", "igw", "nat", k], back: true });

  const S1 = {
    id: "where", nav: "새는 요금",
    ctx: `밖으로 나가는 길에 ${t("nat", "NAT 게이트웨이")}를 둔 다음 달 1일`,
    title: "NAT 요금이 서버 값을 넘었어요",
    text: () => Lab.says("도윤", "운영", "청구서에 NAT 게이트웨이가 서버보다 위에 있어요. 정산 서버가 하루에 한 번 결제사를 부를 때 쓰려고 둔 건데요?") +
      `<p>지난달부터 배달 완료 사진을 모아 두고 있어요. 앱이 올린 사진을 웹 서버가 받으면, 사진 서버가 집 주소를 가리고 크기를 줄여 ${t("s3", "S3")}에 넣어요. 손님이 부를 일이 없어 ${t("pri", "프라이빗 서브넷")}에 두었고요. 지도에는 두 데이터센터(${t("az", "AZ")}) 가운데 한쪽만 그렸어요. 다른 쪽도 똑같아요. 급여 서브넷 이야기는 뒤에서 나와요.</p><p><b>사진은 어느 길로 S3에 갈까요?</b> 지도에서 짚어 보세요.</p>`,
    init: () => ({ pick: null }),
    act: { guess: (s, k) => { s.pick = k; return { fly: [{ path: ["photo", "rt2", "nat", "igw", "s3"], label: "사진" }] }; } },
    goals: s => [["사진이 가는 길 보기", s.pick !== null]],
    tell: s => !s.pick ? null : [s.pick === "nat" ? "ok" : "", s.pick === "nat" ? "맞아요. 사진도 NAT를 지나요" : "S3는 VPC 밖에 있어요", "같은 AWS라도 S3는 우리 VPC 안에 있지 않아요. 표에 S3로 가는 줄이 따로 없으니, 나머지 모두를 보내는 NAT로 가요. 지난 양의 거의 전부가 사진이었어요."],
    board: (s, v) => (s.pick && !v.busy ? meter(8600, 40) : `<div class="meter"><p>지난달 NAT 게이트웨이를 지난 양 <b>8,640GB</b></p><small>무엇이 얼마나 지났는지는 길을 본 뒤에 나와요. 이야기를 위해 지어낸 숫자예요.</small></div>`) +
      map({ pick: s.pick, s3: s.pick && ["good", "사진 도착"] }, v),
    hint: ["S3는 지도의 어디에 있나요?", "사진 서버가 있는 서브넷의 표를 위에서부터 읽어 보세요."],
    next: "사진만 다른 길로 보내기"
  };

  const S2 = {
    id: "attach", nav: "새 길",
    ctx: "",
    title: "사진에게 전용 길을 내 줘요",
    text: () => `<p>사진은 꼭 모아야 해요. 그래서 양을 줄이는 대신 길을 바꾸기로 했어요. S3에는 NAT를 거치지 않는 길, ${t("gw", "게이트웨이 엔드포인트")}가 있어요. 엔드포인트는 여기서 VPC와 AWS 서비스를 잇는 통로를 말해요. ${t("rt", "라우팅 테이블")}에 연결하면 그 표에 S3로 가는 줄이 저절로 생겨요.</p>
      <p><b>엔드포인트를 끌어서 연결할 표에 놓아 보세요.</b> 아예 NAT를 지우는 길도 눌러 볼 수 있어요. 고르면 사진과 오늘 밤 정산을 미리 돌려요.</p>`,
    init: () => ({ on: null }),
    act: {
      drop: (s, [, k]) => { s.on = k; return { fly: [{ path: k === "rt2" ? ["photo", "rt2", "gw", "s3"] : ["photo", "rt2", "nat", "igw", "s3"], label: "사진" }, ["acct", "rt2", "nat", "igw", "pay"], PAYBACK("acct")] }; },
      kill: s => { s.on = "kill"; return { fly: [{ path: ["photo", "rt2"], label: "사진" }, ["acct", "rt2"]] }; }
    },
    goals: s => [["사진이 NAT를 지나지 않고 S3에 가기", s.on === "rt2"], ["정산은 그대로 돌기", !!s.on && s.on !== "kill"]],
    tell: s => ({
      kill: ["no", "요금은 사라졌는데 일도 다 멈췄어요", "사진도, 결제사 내역도 나갈 길이 없어졌어요."],
      rt1: ["no", "요금이 그대로예요", "퍼블릭 서브넷의 표에 줄이 생겼지만, 사진 서버는 그 표를 보지 않아요. 서버는 자기 서브넷의 표만 따라가요."],
      rt3: ["no", "요금이 그대로예요", "급여 서브넷의 표에 줄이 생겼어요. 사진 서버는 프라이빗 서브넷의 표를 따라가요."],
      rt2: ["ok", "사진이 NAT를 비켜 갔어요", `사진 서버가 보는 표에 ${t("pl", "S3의 주소 목록")}으로 가는 줄이 생겼어요. 다른 쪽 AZ의 표에도 똑같이 연결했어요. 이제 NAT에는 결제사 몫 40GB만 지나요. 게이트웨이 엔드포인트에는 추가 요금도 없어요.`]
    })[s.on] || null,
    board: (s, v) => {
      const pl = ["S3의 주소 목록", "게이트웨이 엔드포인트", "new"], kill = s.on === "kill", base = { rt1: [LOCAL, [ANY, "인터넷 게이트웨이"]], rt2: [LOCAL, kill ? [ANY, "지워진 NAT", "off"] : [ANY, "NAT 게이트웨이"]], rt3: [LOCAL] };
      if (s.on && !kill) base[s.on].push(pl);
      return `<div class="two"><div class="tray"><button type="button" class="chip" data-drag="gw">S3 게이트웨이 엔드포인트</button><button type="button" class="do" data-act="kill" aria-pressed="${kill}">NAT 게이트웨이 지우기</button></div>` +
        (v.busy ? meter(8600, 40) : meter(s.on === "rt2" || kill ? 0 : 8600, kill ? 0 : 40)) + "</div>" +
        map({ drop: s.on || true, r1: base.rt1, r2: base.rt2, r3: base.rt3, nat: !kill, gwOn: !!s.on && !kill, s3: s.on && (kill ? ["bad", "사진이 안 와요"] : ["good", "사진 도착"]), pay: s.on && (kill ? ["bad", "요청이 안 와요"] : ["good", "내역을 보냈어요"]), stop: kill ? { at: "rt2", say: "나갈 길이 없어요" } : null }, v);
    },
    hint: ["서버는 자기 서브넷의 표만 봐요.", "사진 서버는 가운데 프라이빗 서브넷에 있어요."],
    next: "남은 NAT 줄도 정리할까?"
  };

  const S3 = {
    id: "keep", nav: "남은 줄",
    ctx: "",
    title: "NAT로 가는 줄은 지워도 될까요?",
    text: () => Lab.says("도윤", "운영", `S3 줄이 따로 생겼으니 ${t("any", "0.0.0.0/0")} 줄은 지우죠! S3 주소도 0.0.0.0/0에 들어가니까, 그냥 두면 사진이 다시 NAT로 갈 수도 있잖아요.`) +
      `<p>맞는 말 같기도 해요. S3의 주소는 두 줄에 모두 맞아요.</p><p><b>지울지 둘지 정해 보세요.</b> 정하면 사진을 보내고 오늘 밤 정산을 돌려요.</p>`,
    init: () => ({ k: null }),
    act: { keep: (s, k) => { s.k = k; const p = { path: ["photo", "rt2", "gw", "s3"], label: "사진" }; return { fly: k === "keep" ? [p, ["acct", "rt2", "nat", "igw", "pay"], PAYBACK("acct")] : [p, ["acct", "rt2"]] }; } },
    goals: s => [["사진은 새 길로 가기", s.k !== null], ["결제사 내역도 받기", s.k === "keep"]],
    tell: s => ({
      cut: ["no", "사진은 가는데 정산이 멈췄어요", "결제사는 S3의 주소 목록에 없어요. 0.0.0.0/0 줄이 결제사로 가는 하나뿐인 길이었어요."],
      keep: ["ok", "사진은 새 길로, 정산은 NAT로 갔어요", `두 줄이 다 맞으면 <b>더 좁게 적은 줄</b>이 이겨요. 줄의 순서와는 상관없어요. S3의 주소 목록이 ${t("any", "0.0.0.0/0")}보다 좁으니 사진은 다시 NAT로 가지 않아요.`]
    })[s.k] || null,
    board: (s, v) => `<p class="ask-t">프라이빗 서브넷 표의 0.0.0.0/0 → NAT 게이트웨이 줄</p><div class="opts row" style="margin-bottom:12px"><button type="button" data-act="keep" data-arg="cut" aria-pressed="${s.k === "cut"}">지우기<small>S3 줄만 남겨요</small></button><button type="button" data-act="keep" data-arg="keep" aria-pressed="${s.k === "keep"}">그대로 두기<small>두 줄이 함께 있어요</small></button></div>` +
      map({ gwOn: true, r2: [LOCAL, [ANY, "NAT 게이트웨이", s.k === "cut" ? "off" : ""], ["S3의 주소 목록", "게이트웨이 엔드포인트"]], s3: s.k && ["good", "사진 도착"], pay: s.k && (s.k === "cut" ? ["bad", "요청이 안 와요"] : ["good", "내역을 보냈어요"]), stop: s.k === "cut" ? { at: "rt2", say: "결제사로 가는 줄이 없어요" } : null }, v),
    hint: ["NAT를 지나는 것은 사진만이 아니었어요.", "결제사의 주소는 어느 줄에 맞나요?"],
    next: "하은의 다음 부탁 듣기"
  };

  const WAY = {
    nat: ["표에 NAT로 가는 줄 넣기", "0.0.0.0/0 → NAT 게이트웨이"],
    gw: ["게이트웨이 엔드포인트", "S3에 쓴 것과 같은 것"],
    itf: ["인터페이스 엔드포인트", "서브넷 안에 문 만들기"]
  };
  const S4 = {
    id: "secret", nav: "급여 서버",
    ctx: "며칠 뒤",
    title: "급여 서버도 S3처럼 해 주세요",
    text: () => Lab.says("하은", "정산", "제가 급여도 맡고 있는데요, 급여 서버 코드에 적혀 있던 DB 비밀번호를 Secrets Manager로 옮겼는데, 서버가 못 읽어 와요. S3처럼 전용 길을 내 주세요.") +
      `<p>급여 서버에는 직원들 계좌가 있어요. 누가 뚫고 들어와도 밖으로 빼낼 길이 없게, 이 서브넷의 표에는 밖으로 가는 줄을 일부러 안 넣었어요. ${t("sm", "Secrets Manager")}도 VPC 밖에 있어서 못 닿은 거예요.</p>
      <p><b>어떤 길을 낼까요?</b> 고르면 비밀번호를 읽어 보고, 직원 계좌를 모르는 주소로 빼돌릴 수 있는지도 봐요.</p>`,
    init: () => ({ w: null }),
    act: { way: (s, k) => { s.w = k; return { fly: { nat: [["sal", "rt3", "nat", "igw", "sm"], { path: ["sal", "rt3", "nat", "igw", "out"], label: "계좌" }], gw: [["sal", "rt3"]], itf: [["sal", "itf", "sm"], { path: ["sm", "itf", "sal"], back: true }, { path: ["sal", "rt3"], label: "계좌" }] }[k] }; } },
    goals: s => [["비밀번호 읽어 오기", s.w === "nat" || s.w === "itf"], ["모르는 주소로는 못 내보내기", s.w === "itf"]],
    tell: s => ({
      nat: ["no", "비밀번호는 읽었는데, 계좌도 나갈 수 있어요", "0.0.0.0/0은 모든 주소예요. Secrets Manager에 가는 길을 내면서 세상 모든 곳으로 가는 길도 같이 냈어요. Secrets Manager의 주소만 적으려 해도, 그 주소는 바뀔 수 있어요."],
      gw: ["no", "게이트웨이 엔드포인트는 여기에 못 써요", `게이트웨이 엔드포인트로 갈 수 있는 서비스는 S3와 ${t("dyn", "DynamoDB")} 둘뿐이에요. Secrets Manager는 목록에 없어요.`],
      itf: ["ok", "딱 그 서비스로 가는 문만 생겼어요", `${t("itf", "인터페이스 엔드포인트")}는 서브넷 안의 주소(10.0.21.70) 하나로 보여요. local 줄로 닿으니 표는 그대로예요. 대신 시간과 지나간 양에 요금이 붙어요.`]
    })[s.w] || null,
    board: (s, v) => {
      const nat = s.w === "nat", ok = nat || s.w === "itf";
      return `<p class="ask-t">급여 서버가 Secrets Manager로 가는 길</p><div class="opts row" style="margin-bottom:12px">${Object.entries(WAY).map(([k, a]) => `<button type="button" data-act="way" data-arg="${k}" aria-pressed="${s.w === k}">${a[0]}<small>${a[1]}</small></button>`).join("")}</div>` +
        map({ gwOn: true, r2: [LOCAL, [ANY, "NAT 게이트웨이"], ["S3의 주소 목록", "게이트웨이 엔드포인트"]], r3: nat ? [LOCAL, [ANY, "NAT 게이트웨이", "new"]] : [LOCAL], itf: s.w === "itf", sm: s.w && (ok ? ["good", "비밀번호를 줬어요"] : ["bad", "요청이 안 와요"]), out: s.w ? (nat ? ["bad", "계좌가 도착했어요"] : ["", "아무것도 안 왔어요"]) : ["", ""], stop: s.w === "gw" ? { at: "rt3", say: "Secrets Manager로 가는 줄을 만들 수 없어요" } : null }, v);
    },
    hint: ["비밀번호만 읽고, 다른 곳으로는 못 나가야 해요.", "게이트웨이 엔드포인트는 S3와 DynamoDB만 돼요. 그 밖의 서비스에는 다른 종류를 써요."],
    next: "배운 것을 내 말로 설명하기"
  };

  const S5 = {
    id: "say", nav: "내 말로",
    ctx: "청구서를 다시 받은 날",
    title: "수빈이 묻습니다",
    text: () => Lab.says("수빈", "기획", "요금이 많이 줄었네요! 그런데 처음부터 S3를 우리 VPC 안에 만들었으면 이런 길도 필요 없지 않았어요?"),
    say: {
      ask: "S3가 어디에 있는지, 무엇을 만들었는지로 답해 주세요.",
      checks: ["S3는 VPC 안에 만드는 것이 아니라 VPC 밖의 서비스다", "게이트웨이 엔드포인트가 표에 S3로 가는 줄을 만들어 NAT를 비켜 가게 했다", "S3와 DynamoDB가 아닌 서비스에는 인터페이스 엔드포인트를 쓴다"],
      answer: "“S3는 VPC 안에 둘 수 없는, 밖에 있는 서비스예요. 그래서 안에서 가는 전용 길을 낸 거예요. S3와 DynamoDB는 추가 요금이 없는 게이트웨이 엔드포인트, Secrets Manager 같은 나머지는 인터페이스 엔드포인트예요.”"
    },
    board: () => meter(0, 40) + map({ gwOn: true, itf: true, r2: [LOCAL, [ANY, "NAT 게이트웨이"], ["S3의 주소 목록", "게이트웨이 엔드포인트"]], s3: ["good", "사진 도착"], pay: ["good", "내역을 보냈어요"], sm: ["good", "비밀번호를 줬어요"] }, {})
  };

  Lab.start({
    key: "saa-01-bill.v1",
    title: "NAT 요금이 서버보다 많아요",
    label: "VPC 밖의 서비스로 가는 길",
    bye: "한끼 VPC 안은 다 정리됐어요. 다음 실습에서는 배달팀의 VPC와 이어요.",
    after: [["saa-01-relay", "다음 실습: 두 팀 다 공용 VPC랑은 되는데요"]],
    notes: [
      { on: "where", t: "S3는 VPC 밖", b: "S3, DynamoDB, Secrets Manager 같은 서비스는 VPC 안에 있지 않아요. 길이 따로 없으면 프라이빗 서버의 요청은 NAT를 지나요." },
      { on: "attach", t: "게이트웨이 엔드포인트", b: "S3와 DynamoDB만. 라우팅 테이블에 연결하고, 추가 요금이 없어요. 서울이면 서울처럼, 같은 리전(지역)의 서비스로 갈 때 써요." },
      { on: "keep", t: "가장 좁은 줄이 이긴다", b: "라우팅 테이블은 순서가 아니라 얼마나 좁게 적었는지로 골라요. 번호 순서로 보는 네트워크 ACL과 달라요." },
      { on: "secret", t: "인터페이스 엔드포인트", b: "그 밖의 많은 AWS 서비스에. 서브넷 안에 프라이빗 IP와 보안 그룹이 생기고 시간과 GB 요금이 붙어요. S3에도 쓸 수 있는데, 회사 전산실에서 전용 연결로 올 때처럼 VPC 밖에서도 써야 할 때 골라요." }
    ],
    scenes: [S1, S2, S3, S4, S5]
  });
})();
