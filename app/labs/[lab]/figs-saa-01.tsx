"use client";

/** 섹션 1 VPC 복습의 문제별 그림 — 전부 "설정을 적용해 보고 결과 확인" 이라 데이터뿐이다. */
import type { Saa01Fig } from "@/content/reviews/saa-01-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type TryScene } from "./fig-parts";

const FAIL = "fail" as const;

const OPEN = { route: "라우팅 줄 추가", sg: "443 허용", nat: "NAT 만들기" };
const OUT = { nat: "NAT 게이트웨이", eigw: "외부 전용", igw: "인터넷 게이트웨이" };
const REPLY = { eph: "임시 포트 허용", deny: "작은 번호 거부", sg: "보안 그룹 규칙" };
const AZ = { each: "AZ마다 하나", one: "하나만", two: "한 AZ에 둘" };
const SERVICE = { gw: "게이트웨이 엔드포인트", itf: "인터페이스 엔드포인트", nat: "NAT 게이트웨이" };
const JOIN = { peer: "피어링", tgw: "Transit Gateway", link: "PrivateLink" };
const OFFICE = { vpn: "VPN", dx: "Direct Connect", peer: "VPC 피어링" };
const LOG = { flow: "Flow Logs", trail: "CloudTrail", ssm: "Session Manager" };

const SCENES: Record<Saa01Fig, Record<Cond, TryScene>> = {
  open: {
    base: {
      hint: "한 가지를 고치고, 브라우저로 열어 보세요.",
      options: OPEN,
      before: { title: "인터넷 → 웹 서버", items: [["인터넷 게이트웨이", "연결됨"], ["라우팅 테이블", "VPC 안으로만"], ["보안 그룹", "443 허용"]] },
      run: "사이트 열기",
      ask: "이렇게 고치면 열릴까요?",
      after: {
        route: { title: "열림", items: [["인터넷 게이트웨이", "연결됨", "live"], ["라우팅 테이블", "0.0.0.0/0 → 인터넷", "live"], ["보안 그룹", "443 허용", "live"]], find: ["길이 이어졌어요", "이제 이 서브넷은 퍼블릭 서브넷이에요."] },
        sg: { title: "열리지 않음", state: FAIL, items: [["인터넷 게이트웨이", "연결됨"], ["라우팅 테이블", "VPC 안으로만", "bad"], ["보안 그룹", "443 허용"]], find: ["달라진 것이 없어요", "443은 처음부터 허용돼 있었어요."] },
        nat: { title: "열리지 않음", state: FAIL, items: [["인터넷 게이트웨이", "연결됨"], ["라우팅 테이블", "VPC 안으로만", "bad"], ["NAT 게이트웨이", "쓰이지 않음", "dead"]], find: ["들어오는 길은 그대로 없어요", "NAT 게이트웨이는 안에서 나가는 연결에 써요."] },
      },
    },
    flip: {
      hint: "한 가지를 고치고, 브라우저로 열어 보세요.",
      options: OPEN,
      before: { title: "인터넷 → 웹 서버", items: [["라우팅 테이블", "0.0.0.0/0 → 인터넷"], ["보안 그룹", "규칙 없음"]] },
      run: "사이트 열기",
      ask: "이렇게 고치면 열릴까요?",
      after: {
        route: { title: "열리지 않음", state: FAIL, items: [["라우팅 테이블", "0.0.0.0/0 → 인터넷"], ["보안 그룹", "규칙 없음", "bad"]], find: ["그 줄은 이미 있었어요", "서버 앞의 보안 그룹에서 막혀요."] },
        sg: { title: "열림", items: [["라우팅 테이블", "0.0.0.0/0 → 인터넷", "live"], ["보안 그룹", "443 허용", "live"]], find: ["요청이 들어왔어요", "답장을 내보내는 규칙은 따로 적지 않아도 돼요."] },
        nat: { title: "열리지 않음", state: FAIL, items: [["NAT 게이트웨이", "쓰이지 않음", "dead"], ["보안 그룹", "규칙 없음", "bad"]], find: ["막힌 곳은 그대로예요", "보안 그룹이 허용해야 들어와요."] },
      },
    },
  },
  outOnly: {
    base: {
      hint: "문을 고르고, 업데이트와 침입을 함께 시도해 보세요.",
      options: OUT,
      before: { title: "앱 서버 · 프라이빗 IPv4", items: [["나가서 업데이트", "아직 못 함"], ["밖에서 먼저 연결", "없어야 함"]] },
      run: "두 방향으로 연결해 보기",
      ask: "나갈 수 있고, 들어오지는 못할까요?",
      after: {
        nat: { title: "나가기만 됨", items: [["나가서 업데이트", "됨", "live"], ["밖에서 먼저 연결", "못 들어옴", "live"]], find: ["원하던 그대로예요", "NAT 게이트웨이가 자기 주소로 대신 나가 줬어요."] },
        eigw: { title: "나가지 못함", state: FAIL, items: [["나가서 업데이트", "안 됨", "bad"], ["밖에서 먼저 연결", "못 들어옴"]], find: ["IPv4는 지나지 못해요", "이 문은 IPv6에서만 써요."] },
        igw: { title: "나가지 못함", state: FAIL, items: [["나가서 업데이트", "공인 IP가 없어 안 됨", "bad"], ["밖에서 먼저 연결", "못 들어옴"]], find: ["프라이빗 IP로는 못 나가요", "공인 IP를 붙이면 나가지만, 밖에서도 찾아올 수 있어요."] },
      },
    },
    flip: {
      hint: "문을 고르고, 업데이트와 침입을 함께 시도해 보세요.",
      options: OUT,
      before: { title: "앱 서버 · IPv6", items: [["나가서 업데이트", "아직 못 함"], ["밖에서 먼저 연결", "없어야 함"]] },
      run: "두 방향으로 연결해 보기",
      ask: "나갈 수 있고, 들어오지는 못할까요?",
      after: {
        nat: { title: "나가지 못함", state: FAIL, items: [["나가서 업데이트", "안 됨", "bad"], ["밖에서 먼저 연결", "못 들어옴"]], find: ["IPv6끼리는 이어 주지 않아요", "IPv6로 나가기만 할 때는 외부 전용 문을 써요."] },
        eigw: { title: "나가기만 됨", items: [["나가서 업데이트", "됨", "live"], ["밖에서 먼저 연결", "못 들어옴", "live"]], find: ["원하던 그대로예요", "안에서 시작한 연결의 답장만 돌아와요."] },
        igw: { title: "양쪽 모두 열림", state: FAIL, items: [["나가서 업데이트", "됨", "live"], ["밖에서 먼저 연결", "문을 지나옴", "bad"]], find: ["밖에서 온 연결도 지나와요", "이 문은 막아 주지 않아요. 보안 그룹에서 허용한 만큼 그대로 들어와요."] },
      },
    },
  },
  noReply: {
    base: {
      hint: "한 가지를 고치고, 브라우저로 열어 보세요.",
      options: REPLY,
      before: { title: "새 NACL", items: [["들어오는 규칙", "443 허용"], ["나가는 규칙", "443 허용"]] },
      run: "사이트 열기",
      ask: "이렇게 고치면 답장이 돌아올까요?",
      after: {
        eph: { title: "열림", items: [["요청", "443으로 들어옴", "live"], ["답장", "임시 포트로 나감", "live"]], find: ["답장이 돌아왔어요", "NACL에는 들어오는 규칙과 나가는 규칙이 모두 필요해요."] },
        deny: { title: "응답 없음", state: FAIL, items: [["요청", "443으로 들어옴"], ["답장", "NACL에서 막힘", "bad"]], find: ["답장은 여전히 막혀요", "거부를 더하는 것으로는 길이 열리지 않아요."] },
        sg: { title: "응답 없음", state: FAIL, items: [["보안 그룹", "원래 통과시킴"], ["답장", "NACL에서 막힘", "bad"]], find: ["막은 곳은 NACL이에요", "보안 그룹은 들어온 요청을 기억해서 답장을 내보내요."] },
      },
    },
    flip: {
      hint: "한 가지를 고치고, 공격하는 IP와 손님이 함께 오게 해 보세요.",
      options: REPLY,
      before: { title: "NACL 100번: 443 허용", items: [["공격하는 IP", "들어옴", "bad"], ["다른 손님", "들어옴"]] },
      run: "둘 다 들어와 보기",
      ask: "공격하는 IP만 막힐까요?",
      after: {
        eph: { title: "둘 다 들어옴", state: FAIL, items: [["공격하는 IP", "들어옴", "bad"], ["다른 손님", "들어옴"]], find: ["들어오는 규칙은 그대로예요", "나가는 답장의 길만 바뀌었어요."] },
        deny: { title: "한 곳만 막힘", items: [["공격하는 IP", "90번에서 거부", "live"], ["다른 손님", "100번에서 허용", "live"]], find: ["그 IP만 막혔어요", "번호가 작은 거부를 먼저 봤어요."] },
        sg: { title: "둘 다 들어옴", state: FAIL, items: [["공격하는 IP", "들어옴", "bad"], ["보안 그룹", "거부를 적을 수 없음"]], find: ["거부 규칙을 만들 수 없어요", "보안 그룹에는 허용만 적어요."] },
      },
    },
  },
  azNat: {
    base: {
      hint: "배치를 고르고, AZ a를 멈춰 보세요.",
      options: AZ,
      before: { title: "AZ 두 곳", items: [["AZ a", "앱 서버 있음"], ["AZ b", "앱 서버 있음"]] },
      run: "AZ a 멈추기",
      ask: "AZ b의 서버는 계속 나갈 수 있을까요?",
      after: {
        each: { title: "AZ a가 멈춤", items: [["AZ a", "멈춤", "dead"], ["AZ b의 NAT", "그대로 움직임", "live"], ["AZ b의 서버", "나갈 수 있음", "live"]], find: ["남은 쪽은 괜찮아요", "저마다 같은 AZ의 NAT 게이트웨이를 쓰고 있었어요."] },
        one: { title: "AZ a가 멈춤", state: FAIL, items: [["AZ a의 NAT", "함께 멈춤", "dead"], ["AZ b의 서버", "나가지 못함", "bad"]], find: ["멀쩡한 쪽까지 끊겼어요", "AZ b도 AZ a의 NAT 게이트웨이를 쓰고 있었어요."] },
        two: { title: "AZ a가 멈춤", state: FAIL, items: [["AZ a의 NAT 둘", "모두 멈춤", "dead"], ["AZ b의 서버", "나가지 못함", "bad"]], find: ["둘 다 같은 곳에 있었어요", "수를 늘려도 같은 AZ에 두면 함께 멈춰요."] },
      },
    },
    flip: {
      hint: "배치를 고르고, 한 달 요금을 비교해 보세요.",
      options: AZ,
      before: { title: "개발용 환경", items: [["나가는 데이터", "아주 적음"], ["잠깐 끊기면", "괜찮음"]] },
      run: "한 달 뒤 요금 보기",
      ask: "켜 둔 시간만큼 나오는 요금은 얼마나 될까요?",
      after: {
        each: { title: "한 달 뒤", items: [["시간당 요금", "2개분", "warn"], ["AZ가 멈추면", "한쪽은 괜찮음"]], find: ["필요한 것보다 더 냈어요", "개발용이라 잠깐 끊겨도 괜찮았어요."] },
        one: { title: "한 달 뒤", items: [["시간당 요금", "1개분", "live"], ["AZ가 멈추면", "모두 끊길 수 있음"]], find: ["가장 저렴해요", "끊겨도 괜찮다는 조건이 있어서 고를 수 있어요."] },
        two: { title: "한 달 뒤", items: [["시간당 요금", "2개분", "bad"], ["AZ가 멈추면", "모두 끊김", "bad"]], find: ["돈만 더 냈어요", "두 배를 내고도 튼튼해지지 않았어요."] },
      },
    },
  },
  toService: {
    base: {
      hint: "길을 고르고, S3에 큰 파일을 올려 보세요.",
      options: SERVICE,
      before: { title: "프라이빗 서버 → S3", items: [["올릴 파일", "매일 큰 파일"], ["추가 요금", "없어야 함"]] },
      run: "S3에 올리기",
      ask: "도착할까요? 요금은 어떨까요?",
      after: {
        gw: { title: "S3에 도착", items: [["지나온 길", "라우팅 테이블의 S3 줄", "live"], ["추가 요금", "없음", "live"]], find: ["바로 갔어요", "S3와 DynamoDB에만 있는 길이에요."] },
        itf: { title: "S3에 도착", items: [["지나온 길", "서브넷 안의 프라이빗 IP"], ["추가 요금", "시간 + 데이터", "warn"]], find: ["가기는 하지만 요금이 나와요", "회사 데이터센터에서 S3로 갈 때 어울려요."] },
        nat: { title: "S3에 도착", items: [["지나온 길", "NAT 게이트웨이"], ["추가 요금", "데이터만큼 쌓임", "bad"]], find: ["파일이 클수록 비싸져요", "지나간 데이터마다 처리 요금이 붙어요."] },
      },
    },
    flip: {
      hint: "길을 고르고, 비밀번호를 꺼내 보세요.",
      options: SERVICE,
      before: { title: "프라이빗 서버 → Secrets Manager", items: [["필요한 것", "DB 비밀번호"], ["인터넷으로 나가는 길", "두지 않음"]] },
      run: "비밀번호 꺼내기",
      ask: "인터넷으로 나가지 않고 꺼낼 수 있을까요?",
      after: {
        gw: { title: "만들 수 없음", state: FAIL, items: [["게이트웨이 엔드포인트", "S3, DynamoDB만"], ["Secrets Manager", "닿지 못함", "bad"]], find: ["이 서비스로 가는 길이 없어요", "두 서비스가 아니면 인터페이스 엔드포인트를 써요."] },
        itf: { title: "꺼냄", items: [["입구", "서브넷 안의 프라이빗 IP", "live"], ["Secrets Manager", "답장이 옴", "live"]], find: ["VPC 안의 주소로 불렀어요", "인터넷으로 나가는 길은 여전히 없어요."] },
        nat: { title: "조건과 어긋남", state: FAIL, items: [["Secrets Manager", "답장이 옴"], ["인터넷으로 나가는 길", "생겨 버림", "bad"]], find: ["꺼냈지만 길이 열렸어요", "서버가 다른 인터넷 주소로도 나갈 수 있게 돼요."] },
      },
    },
  },
  joinVpc: {
    base: {
      hint: "방법을 고르고, 두 팀의 서버가 통신하게 해 보세요.",
      options: JOIN,
      before: { title: "VPC 2개", items: [["주문 팀 VPC", "10.1.0.0/16"], ["배송 팀 VPC", "10.2.0.0/16"]] },
      run: "두 VPC 잇기",
      ask: "통신이 되고, 요금도 적을까요?",
      after: {
        peer: { title: "이어짐", items: [["서버끼리", "서로 통신함", "live"], ["연결의 시간당 요금", "없음", "live"]], find: ["둘이면 피어링이 간단해요", "양쪽 라우팅 테이블에 서로의 주소를 적었어요."] },
        tgw: { title: "이어짐", items: [["서버끼리", "서로 통신함", "live"], ["연결의 시간당 요금", "2개분", "warn"]], find: ["되지만 더 비싸요", "이을 곳이 많을 때 빛나는 도구예요."] },
        link: { title: "일부만 이어짐", state: FAIL, items: [["열어 준 서비스", "닿음"], ["나머지 서버", "닿지 못함", "bad"]], find: ["서비스 하나만 보여요", "양쪽 서버들이 자유롭게 통신하지는 못해요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 모두를 이어 보세요.",
      options: JOIN,
      before: { title: "VPC 20개 + 회사", items: [["VPC", "20개, 계속 늘어남"], ["회사 네트워크", "함께 이어야 함"]] },
      run: "모두 잇기",
      ask: "연결이 몇 개나 필요할까요?",
      after: {
        peer: { title: "연결이 너무 많음", state: FAIL, items: [["VPC끼리", "연결 190개", "bad"], ["회사 네트워크", "VPC마다 따로 이음", "bad"]], find: ["짝마다 하나씩 필요해요", "피어링은 다른 VPC를 건너서 가지 못해요."] },
        tgw: { title: "가운데로 모임", items: [["VPC", "하나씩 붙임, 20개", "live"], ["회사 네트워크", "한 번만 이음", "live"]], find: ["새 VPC도 한 번만 붙이면 돼요", "누가 누구와 통신할지도 한곳에서 정해요."] },
        link: { title: "서비스마다 열어야 함", state: FAIL, items: [["서비스", "하나씩 엔드포인트 필요", "bad"], ["네트워크 전체", "이어지지 않음", "bad"]], find: ["모두를 서로 잇는 데는 맞지 않아요", "서비스 하나를 여러 곳에 열어 줄 때 써요."] },
      },
    },
  },
  office: {
    base: {
      hint: "방법을 고르고, 금요일까지 이어 보세요.",
      options: OFFICE,
      before: { title: "월요일", items: [["회사 데이터센터", "아직 떨어져 있음"], ["기한", "금요일"]] },
      run: "금요일이 되면",
      ask: "금요일까지 암호화해서 이을 수 있을까요?",
      after: {
        vpn: { title: "금요일", items: [["연결", "이어짐", "live"], ["암호화", "됨", "live"]], find: ["기한을 지켰어요", "이미 있는 인터넷 위에 통로를 만들었어요."] },
        dx: { title: "금요일", state: FAIL, items: [["연결", "회선 공사를 기다림", "bad"], ["암호화", "따로 준비해야 함", "warn"]], find: ["아직 회선이 없어요", "새 회선은 몇 주에서 몇 달이 걸려요."] },
        peer: { title: "금요일", state: FAIL, items: [["회사 데이터센터", "이을 수 없음", "bad"]], find: ["VPC끼리만 이어요", "데이터센터는 VPC가 아니에요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 밤마다 큰 데이터를 보내 보세요.",
      options: OFFICE,
      before: { title: "매일 밤", items: [["보낼 데이터", "수십 TB"], ["속도", "일정해야 함"]] },
      run: "일주일 동안 보내기",
      ask: "속도가 일정할까요?",
      after: {
        vpn: { title: "일주일 뒤", state: FAIL, items: [["속도", "밤마다 달라짐", "bad"], ["지나는 길", "인터넷"]], find: ["인터넷 사정에 흔들려요", "터널마다 낼 수 있는 속도에도 한계가 있어요."] },
        dx: { title: "일주일 뒤", items: [["속도", "일정함", "live"], ["지나는 길", "전용 회선", "live"]], find: ["밤마다 같은 시간에 끝나요", "인터넷을 지나지 않아서 흔들리지 않아요."] },
        peer: { title: "일주일 뒤", state: FAIL, items: [["회사 데이터센터", "이을 수 없음", "bad"]], find: ["VPC끼리만 이어요", "데이터센터는 VPC가 아니에요."] },
      },
    },
  },
  whichLog: {
    base: {
      hint: "도구를 고르고, 막힌 연결을 찾아보세요.",
      options: LOG,
      before: { title: "찾는 것: 막힌 연결", items: [["보낸 IP", "?"], ["향한 포트", "22"]] },
      run: "기록 열기",
      ask: "막힌 연결의 IP가 남아 있을까요?",
      after: {
        flow: { title: "VPC Flow Logs", items: [["보낸 IP", "198.51.100.9", "live"], ["향한 포트", "22"], ["결과", "REJECT", "live"]], find: ["막힌 IP를 찾았어요", "REJECT만 모으면 목록이 돼요."] },
        trail: { title: "CloudTrail", state: FAIL, items: [["설정을 바꾼 일", "있음"], ["서버로 온 연결", "없음", "bad"]], find: ["연결은 남지 않아요", "AWS에 내린 명령을 기록하는 곳이에요."] },
        ssm: { title: "Session Manager", state: FAIL, items: [["서버 접속", "할 수 있음"], ["막힌 연결 목록", "없음", "bad"]], find: ["들어가는 도구예요", "서버까지 오지 못한 연결은 서버 안에서도 보이지 않아요."] },
      },
    },
    flip: {
      hint: "도구를 고르고, 규칙을 지운 사람을 찾아보세요.",
      options: LOG,
      before: { title: "찾는 것: 규칙을 지운 사람", items: [["사라진 규칙", "443 허용"], ["누가", "?"]] },
      run: "기록 열기",
      ask: "지운 사람이 남아 있을까요?",
      after: {
        flow: { title: "VPC Flow Logs", state: FAIL, items: [["막힌 연결", "많이 늘어남"], ["누가 지웠나", "없음", "bad"]], find: ["언제부터 막혔는지만 보여요", "사람은 통신 기록에 없어요."] },
        trail: { title: "CloudTrail", items: [["누가", "준호", "live"], ["무엇을", "보안 그룹 규칙 삭제", "live"], ["언제", "어제 23:10"]], find: ["지운 사람을 찾았어요", "설정을 바꾼 일은 CloudTrail에서 찾아요."] },
        ssm: { title: "Session Manager", state: FAIL, items: [["서버 접속", "할 수 있음"], ["누가 지웠나", "없음", "bad"]], find: ["서버 안에는 없어요", "보안 그룹은 서버 밖의 AWS 설정이에요."] },
      },
    },
  },
};

export function Saa01Figure({ fig, cond, live, picked }: FigureProps<Saa01Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
