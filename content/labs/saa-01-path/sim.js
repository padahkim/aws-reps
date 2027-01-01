/* 요청이 사라지는 곳 — 길 계산. 상태 하나와 "무엇을 보내나" 를 받아 지나는 곳을 차례로 돌려준다.
   DOM 을 만지지 않는다. NACL 은 퍼블릭 서브넷 것만 다룬다: naclOut = all(기본값, 모두 허용) | eph | 443 | none,
   naclIn = all | 443. 검사 순서는 Reachability Analyzer 의 경로와 같다: 들어올 때 NACL → 보안 그룹,
   나갈 때 보안 그룹 → NACL → 라우팅 테이블. 기본값 그대로인 단계(s.nacl 없음)에서는 NACL 을 지나는 줄을 내지 않는다. 결과: { hops: [{ at, say, back }], ok, at, why, nat }
   at = 지도 위 자리 이름, back = 답장이 돌아가는 길, nat = NAT 게이트웨이를 지났는지. */
(function (root) {
  "use strict";

  function walk() {
    var hops = [], nat = false, back = false;
    return {
      go: function (at, say) { hops.push({ at: at, say: say, back: back }); if (/^nat/.test(at)) nat = true; },
      reply: function () { back = true; },
      stop: function (at, why) { hops.push({ at: at, say: why, back: back, stop: true }); return { hops: hops, ok: false, at: at, why: why, nat: nat }; },
      done: function () { return { hops: hops, ok: true, at: null, why: "", nat: nat }; }
    };
  }

  /* 인터넷 → 웹 서버. bad = 막고 싶은 IP 에서 온 요청 */
  function webIn(s, bad) {
    var w = walk(), from = bad ? "bad" : "me";
    w.go(from, bad ? "수상한 IP가 443 포트로 요청을 보냈어요." : "브라우저가 443 포트로 요청을 보냈어요.");
    if (!s.pip) return w.stop(from, "웹 서버에 공인 IP가 없어서, 보낼 주소가 없어요.");
    if (!s.igw) return w.stop("igw", "VPC에 인터넷 게이트웨이가 없어요. 인터넷과 이어진 문이 없는 상태예요.");
    w.go("igw", "인터넷 게이트웨이를 지났어요.");
    if (bad && s.block === "n90") return w.stop("nacl", "NACL의 90번 거부 규칙에 먼저 걸렸어요. 100번 허용까지 가지 않아요.");
    if (s.nacl) w.go("nacl", s.naclIn === "all" ? "NACL: 모두 허용하는 기본값이에요." : bad && s.block === "n200" ? "NACL: 100번 허용에 먼저 맞아서 200번 거부는 보지 않았어요." : "NACL: 들어오는 443을 허용해요.");
    if (!s.sgWeb) return w.stop("sgWeb", "보안 그룹에 443을 허용하는 규칙이 없어요.");
    w.go("sgWeb", "보안 그룹: 443을 허용해요.");
    w.go("web", "웹 서버에 도착했어요. 이제 답장을 보내요.");
    w.reply();
    w.go("sgWeb", "보안 그룹: 들어온 요청의 답장이라 저절로 통과해요.");
    if (s.naclOut === "443" || s.naclOut === "none") {
      return w.stop("nacl", s.naclOut === "443"
        ? "답장은 443이 아니라 브라우저가 연 임시 포트(52100)로 가요. 443만 허용해서는 나갈 수 없어요."
        : "NACL에 답장을 내보내는 허용 규칙이 없어요. NACL은 들어온 요청을 기억하지 않아요.");
    }
    if (s.nacl) w.go("nacl", s.naclOut === "all" ? "NACL: 모두 허용해요." : "NACL: 임시 포트로 나가는 답장을 허용해요.");
    if (s.rtPub !== "igw") return w.stop("rtPub", "요청은 들어왔는데 답장이 나가지 못해요. 라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없어요.");
    w.go("rtPub", "라우팅 테이블: 0.0.0.0/0은 인터넷 게이트웨이로 가요.");
    w.go("igw", "인터넷 게이트웨이로 나가요.");
    w.go(from, "답장이 돌아왔어요.");
    return w.done();
  }

  /* 프라이빗 서브넷의 앱 서버(az) → 밖(to: upd 업데이트 서버 | s3) */
  function appOut(s, az, to) {
    var w = walk(), app = "app" + az, rt = "rt" + az, s3 = to === "s3";
    w.go(app, s3 ? "앱 서버가 S3에 파일을 보내요." : "앱 서버가 업데이트를 받으러 나가요.");
    if (s3 && s.gwe) {
      w.go(rt, "라우팅 테이블: S3만 콕 집어 적은 더 좁은 줄이 있어서 그 줄을 따라요.");
      w.go("gwe", "S3 게이트웨이 엔드포인트를 지났어요. 추가 요금이 없어요.");
      w.go("s3", "S3에 도착했어요.");
      w.reply();
      w.go("gwe", "같은 길로 돌아와요.");
      w.go(app, "답장이 돌아왔어요.");
      return w.done();
    }
    var target = az === "B" ? s.rtB : s.rtA;
    if (target === "none") return w.stop(rt, "라우팅 테이블에 밖으로 나가는 줄이 없어요.");
    if (target === "igw") {
      w.go(rt, "라우팅 테이블: 0.0.0.0/0은 인터넷 게이트웨이로 가요.");
      return w.stop("igw", "앱 서버에는 공인 IP가 없어요. 프라이빗 IP만으로는 인터넷과 주고받을 수 없어요.");
    }
    var nat = target === "natB" ? "natB" : "natA";
    if (nat === "natA" && s.natA === "none") return w.stop(rt, "NAT 게이트웨이로 보내려는데, 아직 만든 NAT 게이트웨이가 없어요.");
    if (nat === "natB" && !s.natB) return w.stop(rt, "AZ b에는 아직 만든 NAT 게이트웨이가 없어요.");
    w.go(rt, "라우팅 테이블: 0.0.0.0/0은 NAT 게이트웨이로 가요.");
    if (nat === "natA" && s.azDown) return w.stop("natA", "AZ a가 멈춰서 그 안의 NAT 게이트웨이도 멈췄어요.");
    if (nat === "natA" && s.natA === "prv") return w.stop("natA", "NAT 게이트웨이가 놓인 서브넷도 인터넷으로 나가는 길이 없어요.");
    w.go(nat, "NAT 게이트웨이가 자기 주소로 바꿔서 내보내요." + (s3 ? " 지나간 데이터만큼 처리 요금이 나와요." : ""));
    if (nat === "natA" && s.naclOut === "none") return w.stop("nacl", "NAT 게이트웨이가 놓인 퍼블릭 서브넷의 NACL이 나가는 통신을 모두 막아요.");
    if (nat === "natA") {
      if (s.nacl) w.go("nacl", s.naclOut === "all" ? "NACL: 모두 허용해요." : "NACL: 443 포트로 나가는 요청을 허용해요.");
      if (s.rtPub !== "igw") return w.stop("rtPub", "NAT 게이트웨이가 놓인 서브넷의 라우팅 테이블에 인터넷 게이트웨이로 가는 줄이 없어요.");
      w.go("rtPub", "NAT 게이트웨이가 놓인 서브넷의 라우팅 테이블: 0.0.0.0/0은 인터넷 게이트웨이로 가요.");
    }
    w.go("igw", "인터넷 게이트웨이를 지났어요.");
    w.go(to, s3 ? "S3에 도착했어요." : "업데이트 서버에 도착했어요.");
    w.reply();
    w.go("igw", "답장이 들어와요.");
    w.go(nat, "NAT 게이트웨이가 원래 보낸 서버를 찾아 줘요.");
    if (nat === "natA" && s.naclOut === "443") return w.stop("nacl", "답장은 앱 서버가 연 임시 포트로 가요. 퍼블릭 서브넷의 NACL이 443만 내보내서 막혔어요.");
    w.go(app, "답장이 돌아왔어요.");
    return w.done();
  }

  /* 인터넷에서 앱 서버로 먼저 연결 시도 — 언제나 막혀야 정상 */
  function appIn() {
    var w = walk();
    w.go("me", "밖에서 앱 서버로 먼저 연결을 시도했어요.");
    return w.stop("me", "앱 서버에는 공인 IP가 없어서 보낼 주소가 없어요. NAT 게이트웨이도 밖에서 먼저 온 연결은 받아 주지 않아요.");
  }

  /* 웹 서버 → 앱 서버 (같은 VPC 안) */
  function webApp(s) {
    var w = walk();
    w.go("web", "웹 서버가 앱 서버의 8080 포트로 요청을 보냈어요.");
    if (s.naclOut === "none" || s.naclOut === "443") return w.stop("nacl", "웹 서버 쪽 서브넷의 NACL이 8080 포트로 나가는 통신을 허용하지 않아요.");
    w.go("nacl", "NACL: 8080 포트로 나가는 통신을 허용해요. 같은 VPC 안이라 라우팅 테이블에도 처음부터 길이 있어요(local).");
    if (s.sgApp === "none" || s.sgApp === "web443") {
      return w.stop("sgApp", s.sgApp === "none" ? "앱 서버의 보안 그룹에 허용 규칙이 없어요." : "앱 서버의 보안 그룹이 443만 허용해요. 이 요청은 8080이에요.");
    }
    w.go("sgApp", "앱 서버의 보안 그룹: 8080을 허용해요.");
    w.go("appA", "앱 서버에 도착했어요.");
    w.reply();
    w.go("sgApp", "답장이라 저절로 통과해요.");
    w.go("web", "답장이 돌아왔어요.");
    return w.done();
  }

  root.SIM = {
    run: function (probe, s) {
      if (probe === "web") return webIn(s, false);
      if (probe === "bad") return webIn(s, true);
      if (probe === "outA") return appOut(s, "A", "upd");
      if (probe === "outB") return appOut(s, "B", "upd");
      if (probe === "s3") return appOut(s, "A", "s3");
      if (probe === "in") return appIn();
      if (probe === "webapp") return webApp(s);
      throw new Error("모르는 요청: " + probe);
    }
  };
})(typeof window === "undefined" ? globalThis : window);
