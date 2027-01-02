"use client";

/** 섹션 4 로드 밸런서와 Auto Scaling 복습의 문제별 그림 — 전부 "설정을 적용해 보고 결과 확인" 이라 데이터뿐이다. */
import type { Saa04Fig } from "@/content/reviews/saa-04-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type TryScene } from "./fig-parts";

const FAIL = "fail" as const;

const MAKES = { asg: "그룹에 맡기기", often: "더 자주 확인", tmpl: "템플릿 새 버전" };
const SESSION = { sticky: "고정 세션", cache: "ElastiCache", disk: "서버 디스크" };
const STOPPED = { elb: "ELB 상태 확인", grace: "유예 기간", more: "서버 늘리기" };
const LB = { alb: "ALB", nlb: "NLB", gwlb: "GWLB" };
const FIXED = { alb: "ALB", nlb: "NLB", both: "NLB 뒤에 ALB" };
const ZONES = { nine: "3곳 × 3대", twelve: "3곳 × 4대", sixteen: "2곳 × 8대" };
const WATCH = { cpu: "평균 CPU", all: "전체 수", per: "한 대당 밀린 수" };
const AHEAD = { sched: "예약 조정", pred: "예측 조정", step: "단계 조정" };
const WAIT = { drain: "등록 취소 지연", warm: "워밍업", grace: "유예 기간" };
const RELEASE = { canary: "카나리", bg: "블루/그린", inplace: "직접 고치기" };

const SCENES: Record<Saa04Fig, Record<Cond, TryScene>> = {
  whoMakes: {
    base: {
      hint: "한 가지를 고르고, 밤에 서버 하나를 꺼 보세요.",
      options: MAKES,
      before: { title: "밤 10시", items: [["서버 1", "일하는 중"], ["서버 2", "일하는 중"]] },
      run: "서버 2 끄기",
      ask: "아침에는 몇 대가 있을까요?",
      after: {
        asg: { title: "아침 9시", items: [["서버 1", "일하는 중"], ["새 서버", "그룹이 만듦", "live"]], find: ["다시 두 대예요", "그룹이 두 대를 지키려고 새로 만들었어요."] },
        often: { title: "아침 9시", state: FAIL, items: [["서버 1", "혼자 일하는 중", "warn"], ["서버 2", "꺼짐", "dead"]], find: ["여전히 한 대예요", "손님을 더 빨리 돌렸을 뿐, 새 서버는 생기지 않았어요."] },
        tmpl: { title: "아침 9시", state: FAIL, items: [["시작 템플릿", "보는 이가 없음"], ["서버 2", "꺼짐", "dead"]], find: ["설계서만 있어요", "이것을 보고 서버를 만들 그룹이 없어요."] },
      },
    },
    flip: {
      hint: "한 가지를 고르고, 그룹이 새 서버를 만들게 해 보세요.",
      options: MAKES,
      before: { title: "지금", items: [["켜진 서버", "새 프로그램(손으로 고침)"], ["그룹이 만든 서버", "옛 프로그램"]] },
      run: "새 서버 만들기",
      ask: "새 서버에는 어느 프로그램이 들어 있을까요?",
      after: {
        asg: { title: "새로 생긴 서버", state: FAIL, items: [["시작 템플릿", "옛 이미지"], ["새 서버", "옛 프로그램", "bad"]], find: ["그룹은 이미 있었어요", "그룹은 적힌 설계서대로 만들었어요."] },
        often: { title: "새로 생긴 서버", state: FAIL, items: [["상태 확인", "정상"], ["새 서버", "옛 프로그램", "bad"]], find: ["답만 잘 하면 정상이에요", "옛 프로그램인지는 살피지 않아요."] },
        tmpl: { title: "새로 생긴 서버", items: [["시작 템플릿", "새 이미지", "live"], ["새 서버", "새 프로그램", "live"]], find: ["설계서를 고치니 바뀌었어요", "다음에 생길 서버도 모두 새 프로그램이에요."] },
      },
    },
  },
  session: {
    base: {
      hint: "둘 곳을 고르고, 밤에 서버 1을 줄여 보세요.",
      options: SESSION,
      before: { title: "밤", items: [["서버 1", "손님이 쓰는 중"], ["서버 2", "기다리는 중"]] },
      run: "서버 1 없애기",
      ask: "손님의 로그인이 이어질까요?",
      after: {
        sticky: { title: "서버 1이 없어짐", state: FAIL, items: [["로그인 기록", "서버 1과 함께 없어짐", "dead"], ["서버 2", "누구인지 모름", "bad"]], find: ["다시 로그인해야 해요", "보낼 서버를 정해 뒀을 뿐이에요."] },
        cache: { title: "서버 1이 없어짐", items: [["ElastiCache", "로그인 기록 그대로", "live"], ["서버 2", "기록을 읽음", "live"]], find: ["손님은 아무것도 몰라요", "기록이 서버 밖에 있어서 그대로 이어졌어요."] },
        disk: { title: "서버 1이 없어짐", state: FAIL, items: [["서버 1의 디스크", "서버 2에서 못 읽음", "dead"], ["서버 2", "누구인지 모름", "bad"]], find: ["다시 로그인해야 해요", "디스크도 서버 1의 것이었어요."] },
      },
    },
    flip: {
      hint: "한 가지를 고르고, 새로 고침을 세 번 해 보세요.",
      options: SESSION,
      before: { title: "고칠 수 없는 프로그램", items: [["로그인 기록", "서버 메모리에만"], ["서버", "두 대"]] },
      run: "새로 고침 세 번",
      ask: "프로그램을 고치지 않고도 로그인이 이어질까요?",
      after: {
        sticky: { title: "세 번 모두", items: [["보낸 곳", "서버 1, 서버 1, 서버 1", "live"], ["로그인", "그대로", "live"]], find: ["프로그램은 그대로예요", "로드 밸런서의 설정만 바꿨어요."] },
        cache: { title: "쓸 수 없음", state: FAIL, items: [["ElastiCache", "비어 있음"], ["프로그램", "메모리에만 적음", "bad"]], find: ["프로그램이 여기에 적지 않아요", "이곳을 쓰게 하려면 고쳐야 해요."] },
        disk: { title: "쓸 수 없음", state: FAIL, items: [["디스크", "비어 있음"], ["프로그램", "메모리에만 적음", "bad"]], find: ["프로그램이 여기에 적지 않아요", "적는다 해도 다른 서버는 못 읽어요."] },
      },
    },
  },
  stopped: {
    base: {
      hint: "한 가지를 고치고, 몇 분 뒤로 가 보세요.",
      options: STOPPED,
      before: { title: "서버 1 · 프로그램이 멈춤", items: [["로드 밸런서", "손님을 안 보냄"], ["Auto Scaling 그룹", "그대로 둠"]] },
      run: "몇 분 뒤로 가기",
      ask: "새 서버로 바뀔까요?",
      after: {
        elb: { title: "서버 1이 바뀜", items: [["로드 밸런서", "답이 없어요", "warn"], ["Auto Scaling 그룹", "새 서버로 바꿈", "live"]], find: ["그룹도 알게 됐어요", "로드 밸런서의 확인 결과를 보고 바꿨어요."] },
        grace: { title: "서버 1이 그대로", state: FAIL, items: [["로드 밸런서", "답이 없어요", "warn"], ["Auto Scaling 그룹", "켜져 있네. 그대로", "bad"]], find: ["그룹은 아직 몰라요", "새로 만든 서버를 기다려 주는 시간만 늘었어요."] },
        more: { title: "서버 1이 그대로", state: FAIL, items: [["더한 서버", "일하는 중"], ["서버 1", "멈춘 채로 남음", "bad"]], find: ["멈춘 서버는 그대로예요", "다음에 또 멈추면 하나씩 쌓여요."] },
      },
    },
    flip: {
      hint: "한 가지를 고치고, 새 서버를 만들어 보세요.",
      options: STOPPED,
      before: { title: "새 서버", items: [["준비 시간", "8분"], ["유예 기간", "5분"]] },
      run: "새 서버 만들기",
      ask: "준비를 마칠 수 있을까요?",
      after: {
        elb: { title: "5분 뒤", state: FAIL, items: [["ELB 상태 확인", "이미 켜져 있음"], ["새 서버", "준비하다 없어짐", "bad"]], find: ["달라진 것이 없어요", "이 확인이 답 없는 새 서버를 없앴어요."] },
        grace: { title: "10분 뒤", items: [["유예 기간", "10분", "live"], ["새 서버", "일하는 중", "live"]], find: ["준비를 마쳤어요", "준비 시간보다 조금 길게 기다려 줬어요."] },
        more: { title: "5분 뒤", state: FAIL, items: [["새 서버들", "모두 준비하다 없어짐", "bad"]], find: ["더 만들어도 똑같아요", "기다려 주는 시간이 그대로예요."] },
      },
    },
  },
  whichLb: {
    base: {
      hint: "로드 밸런서를 고르고, 요청 두 개를 보내 보세요.",
      options: LB,
      before: { title: "들어온 요청", items: [["/photos", "사진 서버로 가야 함"], ["/orders", "주문 서버로 가야 함"]] },
      run: "요청 보내기",
      ask: "경로를 읽고 나눌 수 있을까요?",
      after: {
        alb: { title: "제대로 나뉨", items: [["/photos", "사진 서버", "live"], ["/orders", "주문 서버", "live"]], find: ["경로를 읽었어요", "규칙에 적은 대상 그룹으로 보냈어요."] },
        nlb: { title: "섞여서 감", state: FAIL, items: [["/photos", "아무 서버로나", "bad"], ["/orders", "아무 서버로나", "bad"]], find: ["경로를 못 봐요", "연결을 그대로 나누기만 해요."] },
        gwlb: { title: "검사 장비로 감", state: FAIL, items: [["/photos", "방화벽 장비로", "bad"], ["/orders", "방화벽 장비로", "bad"]], find: ["일이 달라요", "지나가는 트래픽을 검사받게 할 때 써요."] },
      },
    },
    flip: {
      hint: "로드 밸런서를 고르고, 게임을 연결해 보세요.",
      options: LB,
      before: { title: "게임 앱", items: [["통신 방식", "UDP"], ["몰릴 때", "1초에 수백만 요청"]] },
      run: "게임 연결하기",
      ask: "UDP를 받아 줄까요?",
      after: {
        alb: { title: "연결되지 않음", state: FAIL, items: [["UDP", "받지 않음", "bad"]], find: ["HTTP만 다뤄요", "게임의 UDP는 들어오지 못해요."] },
        nlb: { title: "연결됨", items: [["UDP", "그대로 나눔", "live"], ["몰린 요청", "견딤", "live"]], find: ["내용을 읽지 않고 나눠요", "그래서 UDP도 그대로 지나가요."] },
        gwlb: { title: "검사 장비로 감", state: FAIL, items: [["UDP", "방화벽 장비로", "bad"], ["게임 서버", "나눠 주지 않음"]], find: ["게임 서버에 나누는 일이 아니에요", "검사 장비 여러 대에 나눌 때 써요."] },
      },
    },
  },
  fixedIp: {
    base: {
      hint: "두는 방법을 고르고, 한 달 뒤에 인쇄 회사가 연결하게 해 보세요.",
      options: FIXED,
      before: { title: "인쇄 회사의 방화벽", items: [["적을 수 있는 것", "IP만"], ["나눌 경로", "/files, /status"]] },
      run: "한 달 뒤 연결하기",
      ask: "연결되고, 경로대로 나뉠까요?",
      after: {
        alb: { title: "연결이 끊길 수 있음", state: FAIL, items: [["적어 둔 IP", "바뀔 수 있음", "bad"], ["경로", "읽을 수 있음"]], find: ["IP를 믿을 수 없어요", "ALB는 DNS 이름으로 불러야 해요."] },
        nlb: { title: "경로대로 안 나뉨", state: FAIL, items: [["적어 둔 IP", "그대로", "live"], ["경로", "읽지 못함", "bad"]], find: ["들어오기는 했어요", "/files와 /status를 가리지 못해요."] },
        both: { title: "제대로 나뉨", items: [["앞의 NLB", "고정 IP로 받음", "live"], ["뒤의 ALB", "경로를 읽고 나눔", "live"]], find: ["둘이 일을 나눠 맡았어요", "NLB의 대상 그룹에 ALB를 넣었어요."] },
      },
    },
    flip: {
      hint: "두는 방법을 고르고, 기계가 데이터를 보내게 해 보세요.",
      options: FIXED,
      before: { title: "인쇄 기계", items: [["통신 방식", "TCP, HTTP 아님"], ["방화벽에 적을 것", "바뀌지 않는 IP"]] },
      run: "데이터 보내기",
      ask: "서버까지 도착할까요?",
      after: {
        alb: { title: "받지 못함", state: FAIL, items: [["HTTP가 아닌 데이터", "다루지 못함", "bad"], ["IP", "바뀔 수 있음", "bad"]], find: ["둘 다 맞지 않아요", "HTTP 요청을 다루는 로드 밸런서예요."] },
        nlb: { title: "서버에 도착", items: [["고정 IP", "그대로", "live"], ["TCP 연결", "서버들에 나눔", "live"]], find: ["이것 하나면 돼요", "읽을 경로가 없으니 ALB가 필요 없어요."] },
        both: { title: "뒤에서 막힘", state: FAIL, items: [["앞의 NLB", "받음"], ["뒤의 ALB", "HTTP가 아니라 못 다룸", "bad"]], find: ["ALB를 지나지 못해요", "HTTP일 때만 쓸 수 있는 방법이에요."] },
      },
    },
  },
  lostZone: {
    base: {
      hint: "나누는 방법을 고르고, 가용 영역 하나를 멈춰 보세요.",
      options: ZONES,
      before: { title: "지켜야 할 것", items: [["멈춘 순간에도", "8대"], ["켜 두는 서버", "가장 적게"]] },
      run: "한 곳 멈추기",
      ask: "몇 대가 남을까요?",
      after: {
        nine: { title: "한 곳이 멈춤", state: FAIL, items: [["남은 서버", "6대", "bad"], ["켜 둔 서버", "9대"]], find: ["2대가 모자라요", "새로 만드는 동안 손님이 기다려요."] },
        twelve: { title: "한 곳이 멈춤", items: [["남은 서버", "8대", "live"], ["켜 둔 서버", "12대", "live"]], find: ["딱 8대가 남았어요", "세 곳에 나눠서 더 켜 둘 것이 4대면 됐어요."] },
        sixteen: { title: "한 곳이 멈춤", items: [["남은 서버", "8대", "live"], ["켜 둔 서버", "16대", "warn"]], find: ["남기는 하지만 많이 켰어요", "두 곳이면 한쪽이 절반을 차지해요."] },
      },
    },
    flip: {
      hint: "나누는 방법을 고르고, 가용 영역 하나를 멈춰 보세요.",
      options: ZONES,
      before: { title: "직원들이 쓰는 웹", items: [["평소", "8대 필요"], ["한 곳이 멈춘 동안", "6대도 괜찮음"]] },
      run: "한 곳 멈추기",
      ask: "필요한 만큼만 켜 뒀을까요?",
      after: {
        nine: { title: "한 곳이 멈춤", items: [["남은 서버", "6대", "live"], ["켜 둔 서버", "9대", "live"]], find: ["딱 맞아요", "멈춘 동안은 6대면 된다고 했어요."] },
        twelve: { title: "한 곳이 멈춤", items: [["남은 서버", "8대"], ["켜 둔 서버", "12대", "warn"]], find: ["2대가 남아돌아요", "평소에도 3대를 더 켜 둔 셈이에요."] },
        sixteen: { title: "한 곳이 멈춤", items: [["남은 서버", "8대"], ["켜 둔 서버", "16대", "bad"]], find: ["가장 비싸요", "평소에 필요한 8대의 두 배를 늘 켜 뒀어요."] },
      },
    },
  },
  watch: {
    base: {
      hint: "볼 숫자를 고르고, 주문을 밀리게 해 보세요.",
      options: WATCH,
      before: { title: "서버 2대", items: [["밀린 주문", "10건"], ["CPU", "30%"]] },
      run: "40건까지 밀리기",
      ask: "이 숫자가 서버를 얼마나 늘릴지 알려 줄까요?",
      after: {
        cpu: { title: "40건이 밀림", state: FAIL, items: [["평균 CPU", "30% 그대로", "bad"], ["서버", "2대 그대로", "bad"]], find: ["한가한 줄 알아요", "기다리는 일이 대부분이라 CPU가 오르지 않아요."] },
        all: { title: "40건이 밀림", state: FAIL, items: [["2대일 때", "40건"], ["4대로 늘려도", "40건", "bad"]], find: ["늘려도 바로 내려가지 않아요", "몇 대가 알맞은지 알 수 없어요."] },
        per: { title: "40건이 밀림", items: [["2대일 때", "한 대당 20건", "warn"], ["4대로 늘리면", "한 대당 10건", "live"]], find: ["늘린 만큼 내려가요", "손님이 기다릴 시간도 절반이 돼요."] },
      },
    },
    flip: {
      hint: "볼 숫자를 고르고, 손님을 두 배로 늘려 보세요.",
      options: WATCH,
      before: { title: "웹 서버 4대", items: [["큐", "없음"], ["CPU", "45%"]] },
      run: "손님 두 배로",
      ask: "이 숫자가 바쁜 것을 알려 줄까요?",
      after: {
        cpu: { title: "손님이 두 배", items: [["4대일 때", "CPU 90%", "warn"], ["8대로 늘리면", "CPU 45%", "live"]], find: ["바쁜 만큼 움직여요", "늘리면 그만큼 내려가요."] },
        all: { title: "손님이 두 배", state: FAIL, items: [["4대일 때", "1분에 8천 건"], ["8대로 늘려도", "1분에 8천 건", "bad"]], find: ["늘려도 그대로예요", "몇 대가 알맞은지 알 수 없어요."] },
        per: { title: "손님이 두 배", state: FAIL, items: [["한 대당 밀린 수", "0건", "bad"], ["화면", "느림"]], find: ["나눌 것이 없어요", "쌓인 일이 없으니 나눠도 0이에요."] },
      },
    },
  },
  ahead: {
    base: {
      hint: "방법을 고르고, 화요일 오전 10시로 가 보세요.",
      options: AHEAD,
      before: { title: "처음 여는 행사", items: [["시각", "화요일 오전 10시"], ["필요한 서버", "6대"]] },
      run: "오전 10시로 가기",
      ask: "10시에 6대가 준비돼 있을까요?",
      after: {
        sched: { title: "화요일 오전 10시", items: [["9시 30분", "6대로 늘림", "live"], ["10시", "6대 모두 준비됨", "live"]], find: ["손님보다 먼저 준비했어요", "시각과 대수를 알면 적어 두면 돼요."] },
        pred: { title: "화요일 오전 10시", state: FAIL, items: [["지난 기록", "행사가 없음", "bad"], ["10시", "2대뿐", "bad"]], find: ["처음이라 예측할 수 없어요", "되풀이된 일만 기록에서 찾아요."] },
        step: { title: "화요일 오전 10시", state: FAIL, items: [["10시", "2대뿐", "bad"], ["10시 10분 지나서", "늘린 서버가 준비됨", "warn"]], find: ["몰린 뒤에 늘렸어요", "준비하는 동안 손님이 기다렸어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 내일 아침으로 가 보세요.",
      options: AHEAD,
      before: { title: "평일 아침", items: [["몇 달 동안", "비슷한 모양"], ["시각과 대수", "요일마다 조금씩 다름"]] },
      run: "내일 아침으로 가기",
      ask: "사람이 적지 않아도 미리 늘어 있을까요?",
      after: {
        sched: { title: "내일 아침", items: [["미리 늘리기", "됨"], ["시각과 대수", "사람이 요일마다 적음", "bad"]], find: ["손이 많이 가요", "달라질 때마다 다시 적어야 해요."] },
        pred: { title: "내일 아침", items: [["지난 기록", "되풀이되는 모양을 찾음", "live"], ["몰리기 전", "미리 늘림", "live"]], find: ["사람이 적지 않았어요", "줄이는 일은 대상 추적이 맡아요."] },
        step: { title: "내일 아침", state: FAIL, items: [["몰리기 전", "그대로", "bad"], ["기준을 넘은 뒤", "늘림", "warn"]], find: ["늘 한발 늦어요", "기준을 넘어야 움직여요."] },
      },
    },
  },
  goodbye: {
    base: {
      hint: "늘릴 시간을 고르고, 사진을 올리는 중에 서버를 빼 보세요.",
      options: WAIT,
      before: { title: "뺄 서버", items: [["올리던 사진", "절반쯤 올라감"], ["새 손님", "안 받아도 됨"]] },
      run: "서버 빼기",
      ask: "사진이 끝까지 올라갈까요?",
      after: {
        drain: { title: "서버를 빼는 중", items: [["올리던 사진", "끝까지 올라감", "live"], ["새 손님", "다른 서버로", "live"]], find: ["하던 일을 끝내고 빠졌어요", "새 요청만 먼저 막았어요."] },
        warm: { title: "서버를 뺌", state: FAIL, items: [["올리던 사진", "끊김", "bad"]], find: ["켤 때 쓰는 시간이에요", "빠지는 서버와는 상관이 없어요."] },
        grace: { title: "서버를 뺌", state: FAIL, items: [["올리던 사진", "끊김", "bad"]], find: ["새 서버를 위한 시간이에요", "빠지는 서버를 기다려 주지 않아요."] },
      },
    },
    flip: {
      hint: "정할 시간을 고르고, 새 서버가 켜지는 동안을 보세요.",
      options: WAIT,
      before: { title: "방금 한 대를 늘림", items: [["일하던 두 대의 CPU", "45%"], ["그룹의 목표", "평균 50%"]] },
      run: "새 서버 켜기",
      ask: "준비 중인 서버의 CPU 90%를 평균에 넣을까요?",
      after: {
        drain: { title: "새 서버가 막 켜진 뒤", state: FAIL, items: [["평균에 넣은 서버", "3대"], ["평균 CPU", "60%. 또 늘림", "bad"]], find: ["필요 없는 서버가 생겼어요", "이 시간은 서버를 뺄 때 써요."] },
        warm: { title: "새 서버가 막 켜진 뒤", items: [["평균에 넣은 서버", "2대", "live"], ["평균 CPU", "45%. 그대로", "live"]], find: ["더 늘리지 않았어요", "준비가 끝나면 그때부터 세요."] },
        grace: { title: "새 서버가 막 켜진 뒤", state: FAIL, items: [["새 서버", "없애지 않고 기다림"], ["평균 CPU", "60%. 또 늘림", "bad"]], find: ["평균에는 그대로 들어가요", "고장으로 보지 않게 할 뿐이에요."] },
      },
    },
  },
  release: {
    base: {
      hint: "올리는 방법을 고르고, 새 프로그램에 문제가 있다고 해 보세요.",
      options: RELEASE,
      before: { title: "새 프로그램", items: [["숨은 문제", "있을지 모름"], ["겪어도 되는 손님", "되도록 적게"]] },
      run: "올리기",
      ask: "문제를 겪는 손님은 얼마나 될까요?",
      after: {
        canary: { title: "문제를 찾음", items: [["문제를 겪은 손님", "먼저 보낸 5%", "live"], ["나머지 95%", "옛 프로그램", "live"]], find: ["적은 손님만 겪었어요", "5%를 옛 프로그램으로 되돌리면 돼요."] },
        bg: { title: "문제를 찾음", state: FAIL, items: [["문제를 겪은 손님", "모두", "bad"], ["되돌리기", "빠름"]], find: ["모두가 한 번에 겪었어요", "빨리 되돌릴 수는 있어요."] },
        inplace: { title: "문제를 찾음", state: FAIL, items: [["문제를 겪은 손님", "고친 서버로 간 모두", "bad"], ["되돌리기", "서버마다 다시 고침", "bad"]], find: ["몇 명이 겪을지 못 정해요", "서버마다 달라지기도 쉬워요."] },
      },
    },
    flip: {
      hint: "올리는 방법을 고르고, 바꾸는 순간을 보세요.",
      options: RELEASE,
      before: { title: "통째로 바뀐 화면", items: [["두 화면이 섞이면", "안 됨"], ["되돌리기", "바로"]] },
      run: "올리기",
      ask: "섞이지 않고, 바로 되돌릴 수 있을까요?",
      after: {
        canary: { title: "바꾸는 중", state: FAIL, items: [["손님 5%", "새 화면"], ["손님 95%", "옛 화면", "bad"]], find: ["두 화면이 섞였어요", "늘려 가는 동안 계속 그래요."] },
        bg: { title: "바꾼 뒤", items: [["그린(새것)", "손님 모두", "live"], ["블루(옛것)", "켜 둔 채 기다림", "live"]], find: ["한 번에 옮겼어요", "문제가 생기면 블루로 다시 보내요."] },
        inplace: { title: "바꾸는 중", state: FAIL, items: [["고친 서버", "새 화면"], ["아직인 서버", "옛 화면", "bad"]], find: ["섞이고, 돌아갈 곳도 없어요", "옛 환경을 남겨 두지 않았어요."] },
      },
    },
  },
};

export function Saa04Figure({ fig, cond, live, picked }: FigureProps<Saa04Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
