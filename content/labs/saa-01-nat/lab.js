/* 밖에서 못 들어오게 둔 채 밖으로 나가는 길을 어디에, 몇 개 두나.
   사실의 근거(2027-01-02 확인)
   - 퍼블릭 IP 없는 출발지는 인터넷 게이트웨이로 못 나감: https://docs.aws.amazon.com/vpc/latest/reachability/explanation-codes.html (IGW_PUBLIC_IP_ASSOCIATION_FOR_EGRESS)
   - NAT 게이트웨이의 자리, AZ 하나에 만들어짐, AZ마다 두기: https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html
   - 요금(시간 + GB): https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html
   - NAT 인스턴스와 비교: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-comparison.html
   - 리전형 NAT: https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html */
(() => {
  "use strict";
  const t = (k, w) => Lab.t(k, w), { who, table, server, subnet, at, mark, stop } = Pic;
  Lab.terms({
    igw: ["인터넷 게이트웨이", "VPC와 인터넷을 잇는 문이에요. 퍼블릭 IP가 있는 것만 이 문을 지나 인터넷과 오갈 수 있어요."],
    nat: ["NAT 게이트웨이 (Network Address Translation)", "안쪽 서버 대신 자기 퍼블릭 IP로 밖에 요청을 보내고, 돌아온 응답을 건네주는 장치예요. 밖에서 먼저 거는 연결은 받지 않아요."],
    pri: ["프라이빗 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없는 서브넷이에요. 손님이 부를 일이 없는 서버를 둬요."],
    acl: ["네트워크 ACL (Access Control List)", "서브넷 경계의 방화벽이에요. 드나드는 것의 허용과 거부를 번호 붙은 줄로 적어요."],
    any: ["0.0.0.0/0", "다른 줄에 안 맞은 모든 주소라는 뜻이에요."],
    pub: ["퍼블릭 서브넷", "라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 있는 서브넷이에요."],
    rt: ["라우팅 테이블", "서브넷에서 나가는 것을 목적지마다 어디로 보낼지 적은 표예요."],
    az: ["AZ (Availability Zone, 가용 영역)", "한 리전(서울, 도쿄처럼 데이터센터가 모인 지역) 안에서 서로 떨어진 데이터센터 묶음이에요. 하나에 장애가 나도 다른 쪽은 돌아가게 나눠 둔 거예요. 서브넷은 AZ 하나에만 있어요. 이름 끝에 a, b, c를 붙여 부르고, 한끼는 a와 c를 써요."],
    inst: ["NAT 인스턴스", "NAT 일을 하도록 꾸민 보통 서버(EC2)예요. 작은 서버면 싸지만 업데이트도 고장도 직접 챙겨야 해요."]
  });
  const LOCAL = ["10.0.0.0/16", "local"], PAY = "결제사", ANY = "0.0.0.0/0";
  const natBox = (k, name, o = {}, here) => `<div class="nat ${stop(here, k)}"${at(k)}>${name}<code>${o.ip || "퍼블릭 IP 203.0.113.20"}</code>${mark(here, k)}</div>`;

  /** AZ 하나짜리 지도 */
  function one(o, v) {
    const here = v.busy ? null : o.stop;
    const pick = (k, w) => o.pick === undefined ? "" : `<button type="button" class="pick" data-act="guess" data-arg="${k}" aria-pressed="${o.pick === k}">${w}</button>`;
    return `<div class="map down"><div class="net"><b>인터넷</b>${who("pay", PAY, "api.pay.example", v.busy || o.pay === undefined ? "" : o.pay ? "good" : "bad", v.busy || o.pay === undefined ? "" : o.pay ? "내역을 보냈어요" : "요청이 온 적 없어요")}${o.knock === undefined ? "" : who("knock", "모르는 주소", "198.51.100.66", v.busy || o.knock === null ? "" : o.knock ? "bad" : "", v.busy || o.knock === null ? "" : o.knock ? "서버 앞까지 왔어요" : "서버까지 갈 길이 없어요")}</div>
      <div class="vpc"><span class="name">한끼 VPC</span><div class="gate on ${stop(here, "igw")}"${at("igw")}>인터넷 게이트웨이${mark(here, "igw")}</div>${pick("igw", "인터넷으로 난 문에서 멈췄어요")}<div class="one">
      ${subnet("pub", "퍼블릭 서브넷", "10.0.1.0/24", table("rt1", "라우팅 테이블", [LOCAL, [ANY, "인터넷 게이트웨이"]], here) + (o.pubBody || `<div class="srv soft">웹 서버<code>10.0.1.23</code></div>`))}
      ${subnet("pri", "프라이빗 서브넷", "10.0.11.0/24", table("rt2", "라우팅 테이블", [LOCAL, ...(o.row ? [[ANY, o.row, "new"]] : [])], here) + pick("rt2", "갈 곳을 적은 표에서 멈췄어요") + server("acct", { name: "정산 서버", run: true, ip: "10.0.11.40", pub: o.eip ? "203.0.113.77" : "", rule: "들어오는 줄 없음, 나가는 것은 모두 허용" }, here) + pick("acct", "서버 앞 방화벽에서 멈췄어요") + (o.priBody || ""))}
      </div></div></div>`;
  }

  const S1 = {
    id: "stuck", nav: "멈춘 정산",
    ctx: "정산 서버를 프라이빗 서브넷에 둔 지 한 달",
    title: "어젯밤 정산이 안 돌았대요",
    text: () => Lab.says("하은", "정산", "이번 주부터 카드 승인 내역도 결제사에서 받아 맞춰 보기로 했잖아요. 그런데 어젯밤 정산이 중간에 멈췄대요.") +
      `<p>정산 서버는 밤마다 주문 금액을 합산해요. 밖에서 못 들어오게 ${t("pri", "프라이빗 서브넷")}에 뒀고요. 지금까지는 DB만 봐서 문제가 없었어요.</p><p><b>결제사로 보낸 요청이 어디서 멈췄을지 짚어 보세요.</b></p>`,
    init: () => ({ pick: null }),
    act: { guess: (s, k) => { s.pick = k; return { fly: [["acct", "rt2"]] }; } },
    goals: s => [["요청이 멈춘 곳 보기", s.pick !== null]],
    tell: s => !s.pick ? null : [s.pick === "rt2" ? "ok" : "", s.pick === "rt2" ? "맞아요. 갈 곳을 못 찾았어요" : s.pick === "acct" ? "보안 그룹은 지났어요. 그다음 표에서 멈췄어요" : "그 앞의 표에서 이미 멈췄어요",
      (s.pick === "acct" ? "새 보안 그룹은 나가는 것을 모두 허용해요. " : s.pick === "igw" ? "게이트웨이까지 가지도 못했어요. " : "") + "이 서브넷의 표에는 VPC 안으로 가는 줄뿐이에요. 숨기려고 밖으로 가는 줄을 안 넣었더니, 서버가 밖으로 나가는 길도 함께 없어졌어요."],
    board: (s, v) => `<div class="con">정산 기록 · https://api.pay.example 연결 중 · <b>시간 초과</b></div>` + one({ pay: s.pick ? false : undefined, pick: s.pick, stop: s.pick && { at: "rt2", say: "결제사로 가는 줄이 없어요" } }, v),
    hint: ["정산 서버에서 출발해 한 칸씩 따라가 보세요.", "이 서브넷의 라우팅 테이블에 결제사의 주소와 맞는 줄이 있나요?"],
    next: "밖으로 나갈 방법 고르기"
  };

  const HOW = {
    igw: ["표에 게이트웨이로 가는 줄 넣기", "0.0.0.0/0 → 인터넷 게이트웨이"],
    eip: ["그 줄에 더해 퍼블릭 IP도 붙이기", "웹 서버와 똑같이"],
    nat: ["NAT 게이트웨이를 거쳐 나가기", "대신 보내 주는 장치"]
  };
  const S2 = {
    id: "how", nav: "나갈 방법",
    ctx: "",
    title: "나가기만 하고, 들어오지는 못하게",
    text: () => `<p>결제사에는 닿아야 해요. 그렇다고 이 서버를 밖에서 부를 수 있게 되면, 숨겨 둔 까닭이 없어져요.</p>
      <p><b>정산 서버를 어떻게 내보낼까요?</b> 고르면 미리 돌려 볼게요. 정산 서버가 결제사를 부르고, 밖의 모르는 주소도 정산 서버에 들어오려 해요.</p>`,
    init: () => ({ how: null }),
    act: { how: (s, k) => { s.how = k; return { fly: { igw: [["acct", "rt2", "igw"]], eip: [["acct", "rt2", "igw", "pay"], { path: ["pay", "igw", "acct"], back: true }, { path: ["knock", "igw", "acct"], label: "22번" }], nat: [["acct", "natx", "igw", "pay"], { path: ["pay", "igw", "natx", "acct"], back: true }, { path: ["knock", "igw", "natx"], label: "22번" }] }[k] }; } },
    goals: s => [["결제사에 닿기", s.how === "eip" || s.how === "nat"], ["밖에서 서버 앞까지 오는 길은 안 만들기", s.how === "nat"]],
    tell: s => ({
      igw: ["no", "게이트웨이를 지나지 못했어요", `정산 서버에는 퍼블릭 IP가 없어요. ${t("igw", "인터넷 게이트웨이")}는 퍼블릭 IP가 있는 것만 내보내요.`],
      eip: ["no", "내역은 왔는데, 밖에서도 부를 수 있게 됐어요", "이제 웹 서버와 똑같은 처지예요. 남은 것은 보안 그룹 하나뿐이라, 누가 한 줄만 잘못 열면 바로 들어와요."],
      nat: ["ok", "나가는 길만 생겼어요", `${t("nat", "NAT 게이트웨이")}가 자기 퍼블릭 IP로 대신 물어보고 답을 건네줘요. 밖에서 먼저 걸어 온 연결은 받지 않아요. 이제 이것을 둘 자리를 정해야 해요.`]
    })[s.how] || null,
    board: (s, v) => `<p class="ask-t">정산 서버를 내보낼 방법</p><div class="opts row" style="margin-bottom:12px">${Object.entries(HOW).map(([k, a]) => `<button type="button" data-act="how" data-arg="${k}" aria-pressed="${s.how === k}">${a[0]}<small>${a[1]}</small></button>`).join("")}</div>` +
      one({ pay: s.how ? s.how !== "igw" : undefined, knock: s.how && s.how !== "igw" ? s.how === "eip" : null, row: s.how === "nat" ? "NAT 게이트웨이" : s.how ? "인터넷 게이트웨이" : "", eip: s.how === "eip", stop: s.how === "igw" ? { at: "igw", say: "퍼블릭 IP가 없어요" } : null, priBody: "", pubBody: s.how === "nat" ? `<div class="srv soft">웹 서버<code>10.0.1.23</code></div>` : "" }, v).replace('<div class="one">', s.how === "nat" ? `${natBox("natx", "NAT 게이트웨이", { ip: "자리는 아직 안 정했어요" })}<div class="one">` : '<div class="one">'),
    hint: ["밖에서 부를 수 있는 주소가 서버에 직접 붙으면 둘째 목표가 깨져요.", "서버 대신 밖에 물어봐 주는 것이 하나 있어요."],
    next: "NAT 게이트웨이 놓기"
  };

  const S3 = {
    id: "seat", nav: "NAT의 자리",
    ctx: "",
    title: "NAT 게이트웨이는 어디에 둘까요?",
    text: () => `<p>${t("nat", "NAT 게이트웨이")}도 서브넷 하나를 골라 그 안에 만들어요. 놓으면 프라이빗 서브넷의 표에 ${t("any", "0.0.0.0/0")} → NAT 게이트웨이 줄을 이어서 적을게요. 퍼블릭 서브넷의 경계 방화벽인 ${t("acl", "네트워크 ACL")}은 NAT가 밖과 오갈 수 있게 도윤이 미리 고쳐 뒀어요.</p>
      <p><b>NAT 게이트웨이를 끌어서 서브넷에 놓아 보세요.</b> 놓으면 정산을 다시 돌려요.</p>`,
    init: () => ({ put: null }),
    act: { drop: (s, [, k]) => { s.put = k; return { fly: k === "pub" ? [["acct", "rt2", "nat", "rt1", "igw", "pay"], { path: ["pay", "igw", "nat", "acct"], back: true }] : [["acct", "rt2", "nat", "rt2"]] }; } },
    goals: s => [["결제사에서 내역 받기", s.put === "pub"]],
    tell: s => ({
      pri: ["no", "NAT 게이트웨이도 나갈 길이 없어요", "NAT가 정산 서버의 요청을 받았지만, 자기도 같은 서브넷에 있어요. 이 표에는 인터넷 게이트웨이로 가는 줄이 없어요."],
      pub: ["ok", "정산이 끝났어요", `정산 서버 → NAT → 인터넷 게이트웨이 → 결제사. NAT는 인터넷으로 나가야 하니 인터넷 게이트웨이로 가는 줄이 있는 ${t("pub", "퍼블릭 서브넷")}에 두고, 서버는 프라이빗 서브넷에 그대로 둬요.`]
    })[s.put] || null,
    board: (s, v) => {
      const box = k => s.put === k ? natBox("nat", "NAT 게이트웨이", {}, v.busy ? null : s.put === "pri" ? { at: "nat", say: "나도 나갈 줄이 없어요" } : null) : `<div class="slot" data-drop="${k}">여기에 NAT 게이트웨이</div>`;
      return `<div class="tray"><button type="button" class="chip" data-drag="nat">NAT 게이트웨이</button><p>${s.put ? "다른 서브넷에도 놓아 볼 수 있어요." : "끌거나, 한 번 누른 뒤 서브넷의 빈칸을 누르세요."}</p></div>` +
        one({ pay: s.put ? s.put === "pub" : undefined, row: s.put ? "NAT 게이트웨이" : "", pubBody: box("pub"), priBody: box("pri") }, v);
    },
    hint: ["NAT 게이트웨이도 인터넷으로 나가야 일을 해요.", "두 서브넷의 표를 견주어 보세요. 인터넷 게이트웨이로 가는 줄은 어느 쪽에 있나요?"],
    next: "석 달 뒤의 밤으로"
  };

  /** AZ 두 칸 지도. n = { a: "a", c: "a" } 는 각 표가 가리키는 NAT 의 자리 */
  function two(o, v) {
    const here = v.busy ? null : o.stop;
    const az = k => `<div class="az ${o.down === k ? "off" : ""}"><header>AZ ${k}${o.down === k ? "<em>멈춤</em>" : ""}</header>
      ${subnet("pub", "퍼블릭 서브넷", k === "a" ? "10.0.1.0/24" : "10.0.2.0/24", (o.nats[k] || []).map(x => natBox("nat-" + x.id, x.name, { ip: x.ip }, here)).join("") + (o.slots ? `<div class="slot" data-drop="${k}">여기에 하나 더</div>` : (o.nats[k] || []).length ? "" : `<p class="note-s">NAT 없음</p>`))}
      ${subnet("pri", "프라이빗 서브넷", k === "a" ? "10.0.11.0/24" : "10.0.12.0/24", table("rt-" + k, "라우팅 테이블", [LOCAL, [ANY, o.to[k], k === "c" && o.fresh ? "new" : ""]], here) + `<div class="srv"${at("acct-" + k)}>${o.srv || "정산 서버"} ${k}<code>${k === "a" ? "10.0.11.40" : "10.0.12.40"}</code></div>`)}</div>`;
    return `<div class="map down"><div class="net"><b>인터넷</b>${who("pay", o.payName || PAY, o.paySub || "api.pay.example", v.busy || o.pay === undefined ? "" : o.pay ? "good" : "bad", v.busy || o.pay === undefined ? "" : o.payNote)}</div><div class="vpc"><span class="name">${o.vpc || "한끼 VPC"}</span><div class="gate on"${at("igw")}>인터넷 게이트웨이</div><div class="azs">${az("a")}${az("c")}</div></div></div>`;
  }
  const NA = { id: "1", name: "NAT 게이트웨이 1", ip: "203.0.113.20" }, NB = { id: "2", name: "NAT 게이트웨이 2", ip: "203.0.113.21" };
  const works = (s, down) => down === "a" ? s.put === "c" : true;
  const S4 = {
    id: "az", nav: "멈춘 AZ",
    ctx: "석 달 뒤. 정산이 빠지는 날이 없게 서버를 멀리 떨어진 데이터센터에도 한 대 더 두었어요",
    title: "살아 있는 서버까지 정산을 못 했어요",
    text: () => Lab.says("하은", "정산", "어젯밤 한쪽 데이터센터에 장애가 났대요. 그럴 때 쓰려고 다른 쪽에도 서버를 둔 건데, 거기서도 정산이 안 됐어요.") +
      `<p>떨어진 데이터센터 묶음을 ${t("az", "AZ")}라고 불러요. 멈춘 쪽이 AZ a, 살아 있던 쪽이 AZ c예요. AZ마다 표는 따로 있지만, NAT 게이트웨이는 a에 하나뿐이고 두 표가 모두 그것을 가리켜요. DB는 a가 멈춰도 c에서 이어 쓰게 따로 대비해 두었어요. 먼저 AZ a를 멈춰 어젯밤을 다시 보세요.</p>
      <p><b>NAT 게이트웨이를 하나 더 놓고</b> a와 c를 번갈아 멈춰 보세요. c의 표는 새로 놓은 것을 가리키게 바꿀게요.</p>`,
    init: () => ({ put: null, down: null, saw: {} }),
    act: {
      drop: (s, [, k]) => { s.put = k; s.down = null; s.saw = {}; },
      down: (s, k) => {
        s.down = s.down === k ? null : k;
        if (!s.down) return;
        s.saw[k] = true;
        const live = k === "a" ? "c" : "a", nat = live === "c" && s.put ? "2" : "1", ok = works(s, k);
        return { fly: ok ? [["acct-" + live, "rt-" + live, "nat-" + nat, "igw", "pay"], { path: ["pay", "igw", "nat-" + nat, "acct-" + live], back: true }] : [["acct-" + live, "rt-" + live, "nat-" + nat]] };
      }
    },
    goals: s => [["AZ a가 멈춘 밤에도 정산하기", !!s.saw.a && works(s, "a")], ["AZ c가 멈춘 밤에도 정산하기", !!s.saw.c && works(s, "c")]],
    tell: s => {
      if (!s.down) return s.put ? ["", "새 NAT 게이트웨이를 놓았어요", "이제 AZ를 멈춰 확인해 보세요."] : null;
      const live = s.down === "a" ? "c" : "a";
      if (!works(s, s.down)) return ["no", "c의 서버는 살아 있는데 나갈 길이 죽었어요", s.put ? "새 NAT도 AZ a에 있어요. a가 멈추면 둘이 함께 멈춰요." : "NAT 게이트웨이는 AZ 하나 안에 만들어져요. a가 멈추면서 NAT도 멈췄고, c의 표는 여전히 그것을 가리켜요."];
      const all = s.saw.a && s.saw.c && s.put === "c";
      return ["ok", `${live}의 서버가 정산을 마쳤어요`, all ? "AZ마다 NAT 게이트웨이를 하나씩 두고, 표마다 같은 AZ의 것을 가리키게 했어요. 한쪽이 멈춰도 다른 쪽은 혼자 나갈 수 있어요." : s.put === "a" ? "a의 서버는 NAT 1로 나갔어요. 그런데 새 NAT도 a에 있어요. a가 멈춘 밤은 어떤가요?" : s.put ? "다른 AZ도 멈춰 보세요." : "a에는 NAT가 있으니 괜찮아요. a가 멈춘 밤은 어떤가요?"];
    },
    board: (s, v) => {
      const nats = { a: [NA, ...(s.put === "a" ? [NB] : [])], c: s.put === "c" ? [NB] : [] }, bad = s.down && !works(s, s.down);
      return `<div class="tray"><button type="button" class="chip" data-drag="nat">NAT 게이트웨이</button><button type="button" class="do" data-act="down" data-arg="a" aria-pressed="${s.down === "a"}">AZ a 멈추기</button><button type="button" class="do" data-act="down" data-arg="c" aria-pressed="${s.down === "c"}">AZ c 멈추기</button></div>` +
        two({ nats, slots: true, down: s.down, to: { a: "NAT 게이트웨이 1", c: s.put ? "NAT 게이트웨이 2" : "NAT 게이트웨이 1" }, fresh: !!s.put, pay: s.down ? !bad : undefined, payNote: bad ? "요청이 온 적 없어요" : "내역을 보냈어요", stop: bad ? { at: "nat-" + (s.put ? "2" : "1"), say: "AZ와 함께 멈췄어요" } : null }, v);
    },
    hint: ["a가 멈출 때 함께 멈추는 것이 무엇인지 보세요.", "새 NAT를 어느 AZ에 놓아야 a가 멈춰도 살아 있을까요?"],
    next: "개발용 VPC도 만들기"
  };

  const DEV = {
    two: ["AZ마다 하나씩", "NAT 게이트웨이 2개"],
    one: ["하나를 같이 쓰기", "NAT 게이트웨이 1개"],
    inst: ["NAT 인스턴스 하나", "작은 서버로 직접 만들기"]
  };
  const S5 = {
    id: "dev", nav: "개발용",
    ctx: "다음 주",
    title: "개발용에도 NAT를 두 개 둘까요?",
    text: () => Lab.says("도윤", "운영", "개발용 VPC도 만들어 주세요. 개발 서버도 밖에서는 못 들어오게 숨겨 둘 거예요. 개발용은 하루쯤 밖으로 못 나가도 괜찮아요. 돈은 아끼고 싶고, 저 혼자라 돌볼 서버는 더 늘리고 싶지 않아요.") +
      `<p>NAT 게이트웨이는 켜 둔 시간만큼, 그리고 지나간 양만큼 요금이 나와요. 쓰지 않는 밤에도 나와요.</p><p><b>개발용에는 어떻게 할까요?</b></p>`,
    init: () => ({ k: null }),
    act: { dev: (s, k) => { s.k = k; } },
    goals: s => [["도윤의 부탁 셋을 모두 지키기", s.k === "one"]],
    tell: s => ({
      two: ["no", "필요 없는 대비에 돈을 내요", "AZ가 멈춰도 계속 나가려고 두 개를 두는 거예요. 개발용은 하루쯤 멈춰도 된다고 했어요."],
      one: ["ok", "개발용은 하나면 돼요", "a에 두든 c에 두든 괜찮아요. 그 AZ가 멈추면 다 같이 못 나가지만, 그래도 된다고 했으니까요. 다른 AZ에서 오는 것에는 AZ 사이 전송 요금이 조금 붙어요."],
      inst: ["no", "돌볼 서버가 늘었어요", `${t("inst", "NAT 인스턴스")}는 작은 서버면 더 쌀 수 있지만, 업데이트와 고장을 도윤이 챙겨야 해요. 돌볼 사람이 따로 있었다면 답이 될 수 있어요.`]
    })[s.k] || null,
    board: (s, v) => {
      const k = s.k, one = { id: "1", name: k === "inst" ? "NAT 인스턴스" : "NAT 게이트웨이 1", ip: k === "inst" ? "직접 돌보는 EC2 서버" : "AWS가 돌봐요" };
      return `<p class="ask-t">개발용 VPC의 나가는 길</p><div class="opts row" style="margin-bottom:12px">${Object.entries(DEV).map(([x, a]) => `<button type="button" data-act="dev" data-arg="${x}" aria-pressed="${k === x}">${a[0]}<small>${a[1]}</small></button>`).join("")}</div>
        <ul class="rules">${Lab.rule("하루쯤 못 나가도 괜찮다", k ? true : null)}${Lab.rule("돈을 아낀다", k ? k !== "two" : null)}${Lab.rule("돌볼 서버를 늘리지 않는다", k ? k !== "inst" : null)}</ul>` +
        two({ nats: k ? { a: [one], c: k === "two" ? [{ id: "2", name: "NAT 게이트웨이 2", ip: "AWS가 돌봐요" }] : [] } : { a: [], c: [] }, to: k ? { a: one.name, c: k === "two" ? "NAT 게이트웨이 2" : one.name } : { a: "아직 없음", c: "아직 없음" }, srv: "개발 서버", vpc: "개발용 VPC", payName: "업데이트 서버", paySub: "pkg.example" }, v);
    },
    hint: ["부탁 셋을 하나씩 대 보세요.", "AZ가 멈출 때를 대비하지 않아도 되면 몇 개면 될까요?"],
    next: "여러 개가 한꺼번에 고장 난 날로"
  };

  /* 종합 점검: 멈춘 곳을 알려 주지 않는다 */
  const SET = {
    r1: ["라우팅 테이블 · 0.0.0.0/0을 보낼 곳", { none: "줄 없음", igw: "인터넷 게이트웨이", nat: "NAT 게이트웨이" }],
    acl: ["네트워크 ACL · 이 서브넷에서 나갈 때 허용", { web: "443번만", all: "모든 포트" }],
    sg: ["웹 서버 보안 그룹 · 443번을 누구에게", { any: "누구나", vpc: "VPC 안에서만" }],
    r2: ["라우팅 테이블 · 0.0.0.0/0을 보낼 곳", { none: "줄 없음", igw: "인터넷 게이트웨이", nat: "NAT 게이트웨이" }]
  };
  const S6 = {
    id: "check", nav: "종합 점검",
    ctx: "연휴 전날 아침",
    title: "이번에는 어디서 막혔는지 안 나와요",
    text: () => Lab.says("도윤", "운영", "어젯밤 설정을 정리하다가 여러 개를 한꺼번에 바꿨는데, 적어 두질 않았어요. 아침부터 사이트도 안 열리고 정산도 안 돼요.") +
      `<p>실제로 겪을 때처럼 ‘응답 없음’만 보여요. 지도에는 AZ 한쪽만 그렸어요. ${t("acl", "네트워크 ACL")}은 손님을 받는 서브넷의 것이고, 들어오는 쪽은 손님의 요청도, NAT로 돌아오는 응답도 들여보내요. 정산 서브넷의 ACL은 모두 허용이에요.</p><p><b>요청과 응답이 지나는 차례대로 살펴서 고쳐 보세요.</b> 설정을 바꾸면 둘 다 다시 보내 봐야 해요.</p>`,
    init: () => ({ r1: "nat", acl: "web", sg: "any", r2: "igw", web: null, pay: null }),
    act: {
      set: (s, a) => { const [k, x] = a.split(":"); s[k] = x; s.web = s.pay = null; },
      web: s => { s.web = s.r1 === "igw" && s.acl === "all" && s.sg === "any"; if (s.web) return { fly: [["guest", "igw", "acl", "web"], { path: ["web", "acl", "rt1", "igw", "guest"], back: true }] }; },
      pay: s => { s.pay = s.r2 === "nat" && s.r1 === "igw" && s.acl === "all"; if (s.pay) return { fly: [["acct", "rt2", "nat", "rt1", "igw", "pay"], { path: ["pay", "igw", "nat", "acl", "acct"], back: true }] }; }
    },
    goals: s => [["손님 화면 열기", s.web === true], ["정산 돌리기", s.pay === true]],
    tell: s => s.web && s.pay ? ["ok", "세 곳을 모두 찾았어요", "퍼블릭 서브넷의 표가 인터넷 게이트웨이를 가리키지 않아서 손님의 응답도, NAT도 못 나갔어요. ACL은 임시 포트로 가는 응답을 막았어요. 손님에게 가는 것도, NAT가 정산 서버에 건네는 것도요. 정산 서버의 표는 퍼블릭 IP가 없는 서버를 인터넷 게이트웨이로 보냈어요. 보안 그룹은 처음부터 멀쩡했어요."]
      : s.web === false || s.pay === false ? ["no", "응답 없음", (s.web ? "손님 화면은 열려요. " : s.pay ? "정산은 돌아요. " : "") + "어디서 멈췄는지는 나오지 않아요."]
      : s.web || s.pay ? ["", s.web ? "손님 화면이 열렸어요" : "정산이 돌았어요", "다른 하나도 보내 보세요."] : null,
    board: (s, v) => {
      const res = x => v.busy || x === null ? ["", ""] : x ? ["good", "잘 돼요"] : ["bad", "응답 없음"];
      const ctl = (k, at_) => `<div class="ctl"${at(at_)}><p>${SET[k][0]}</p><div class="opts">${Object.entries(SET[k][1]).map(([x, w]) => `<button type="button" data-act="set" data-arg="${k}:${x}" aria-pressed="${s[k] === x}">${w}</button>`).join("")}</div></div>`;
      return `<div class="tray"><button type="button" class="do main" data-act="web">손님으로 접속하기</button><button type="button" class="do main" data-act="pay">정산 돌리기</button></div>
        <div class="map down"><div class="net"><b>인터넷</b>${who("guest", "손님", "192.0.2.84", ...res(s.web))}${who("pay", PAY, "api.pay.example", ...res(s.pay))}</div><div class="vpc"><span class="name">한끼 VPC</span><div class="gate on"${at("igw")}>인터넷 게이트웨이</div><div class="one even">
        ${subnet(s.r1 === "igw" ? "pub" : "pri", "손님을 받는 서브넷", "10.0.1.0/24", ctl("acl", "acl") + ctl("r1", "rt1") + ctl("sg", "sgw") + `<div class="pairs"><div class="srv"${at("web")}>웹 서버<code>203.0.113.10</code></div>${natBox("nat", "NAT 게이트웨이", { ip: "203.0.113.20" })}</div>`)}
        ${subnet("pri", "정산 서브넷", "10.0.11.0/24", ctl("r2", "rt2") + `<div class="srv"${at("acct")}>정산 서버<code>10.0.11.40</code></div>`)}</div></div></div>`;
    },
    hint: ["손님의 응답은 웹 서버에서 나와 보안 그룹, ACL, 라우팅 테이블을 차례로 지나요. 정산은 자기 서브넷의 표, NAT, NAT가 있는 서브넷의 표를 지나요. NAT가 받은 응답도 ACL을 지나 정산 서버로 가요.", "응답이 도착할 곳은 손님의 임시 포트예요. 퍼블릭 서브넷은 표에 인터넷 게이트웨이로 가는 줄이 있어야 하고, 정산 서버는 NAT를 거쳐야 나가요."],
    next: "배운 것을 내 말로 설명하기"
  };

  const S7 = {
    id: "say", nav: "내 말로",
    ctx: "배달팀과 점심을 먹다가",
    title: "민재가 묻습니다",
    text: () => Lab.says("민재", "배달팀 개발자", "NAT 게이트웨이도 프라이빗 서브넷에 숨기는 게 더 안전하지 않아요?"),
    say: {
      ask: "왜 퍼블릭 서브넷에 두는지 말해 주세요.",
      checks: ["NAT 게이트웨이도 인터넷 게이트웨이로 가는 줄이 있어야 밖으로 나간다", "NAT 게이트웨이는 밖에서 먼저 거는 연결을 받지 않는다", "숨기는 것은 서버이고, 서버는 프라이빗 서브넷에 그대로 있다"],
      answer: "“NAT도 밖으로 나가야 일을 하니까, 인터넷 게이트웨이로 가는 줄이 있는 퍼블릭 서브넷에 둬야 해요. 밖에서 먼저 거는 연결은 받지 않으니 괜찮고요. 숨길 것은 서버라서 서버만 프라이빗에 두면 돼요.”"
    },
    board: () => two({ nats: { a: [NA], c: [NB] }, to: { a: "NAT 게이트웨이 1", c: "NAT 게이트웨이 2" } }, {})
  };

  Lab.start({
    key: "saa-01-nat.v1",
    title: "정산이 안 돌았어요",
    label: "정산 서버가 밖으로 나가는 길",
    bye: "정산은 매일 돌아요. 그런데 다음 달 청구서에서 NAT 요금이 서버 값을 넘어요.",
    after: [["saa-01-bill", "다음 실습: NAT 요금이 서버보다 많아요"]],
    notes: [
      { on: "stuck", t: "숨기면 나가지도 못한다", b: "프라이빗 서브넷의 표에는 인터넷 게이트웨이로 가는 줄이 없어요. 다른 길을 내기 전에는 나가지도 못해요." },
      { on: "how", t: "NAT 게이트웨이", b: "안쪽 서버 대신 밖에 요청을 보내고 응답을 건네요. 밖에서 먼저 거는 연결은 안 받아요. IPv4에서 쓰고, IPv6에서는 외부 전용(egress-only) 인터넷 게이트웨이가 이 일을 해요." },
      { on: "seat", t: "두 줄을 기억하기", b: "NAT는 퍼블릭 서브넷에. 프라이빗 서브넷의 표에는 0.0.0.0/0 → NAT 게이트웨이. 2025년 11월에 나온 리전형 NAT 게이트웨이는 서브넷을 고르지 않고 여러 AZ를 알아서 맡아요. 이 실습은 AZ에 하나씩 두는 방식이에요." },
      { on: "az", t: "AZ마다 하나", b: "AZ가 멈춰도 나가야 하면 AZ마다 NAT 게이트웨이를 두고, 표마다 같은 AZ의 것을 가리키게 해요." },
      { on: "dev", t: "하나를 같이 쓰기", b: "끊겨도 되고 비용이 먼저면 NAT 게이트웨이 하나를 같이 써요. NAT 인스턴스는 직접 돌봐야 하고, 대신 보안 그룹을 붙일 수 있어요." },
      { on: "check", t: "안 될 때 보는 차례", b: "주소(퍼블릭 IP), 인터넷 게이트웨이, ACL, 보안 그룹, 그리고 나갈 때의 라우팅 테이블. 들어올 때와 나갈 때를 따로 봐요." }
    ],
    scenes: [S1, S2, S3, S4, S5, S6, S7]
  });
})();
