"use client";

/** 섹션 10 SQS와 SNS 복습의 문제별 그림 — 전부 "골라서 해 보고 결과 확인" 이라 데이터뿐이다. 건수와 시각은 지어낸 예다. */
import type { Saa10Fig } from "@/content/reviews/saa-10-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type TryScene } from "./fig-parts";

const FAIL = "fail" as const;

const REFUSE = { queue: "큐 두기", call: "바로 부르기", mail: "이메일 알림" };
const SCALE = { per: "한 대에 밀린 수", cpu: "CPU 사용률", total: "쌓인 수 그대로" };
const HIDE = { long: "숨김 늘리기", short: "숨김 줄이기", first: "바로 지우기" };
const STUCK = { dlq: "DLQ로 빼기", back: "되돌리기", keep: "보존 늘리기" };
const EMPTY = { long: "롱 폴링", delay: "지연 큐", hide: "숨김 늘리기" };
const LINES = { each: "FIFO, 주문마다", one: "FIFO, 한 줄", std: "표준 큐" };
const TEAMS = { fan: "주제와 큐들", one: "큐 하나", direct: "주제만" };
const PICK = { filter: "구독 필터", rule: "EventBridge 규칙", drop: "받고 버리기" };
const MORNING = { sched: "Scheduler", sfn: "Step Functions", queue: "SQS 큐" };
const APPROVE = { std: "Standard", exp: "Express", sched: "Scheduler" };
const MOVING = { mq: "Amazon MQ", sqs: "Amazon SQS", kin: "Kinesis" };
const TWICE = { check: "번호 확인", dedup: "중복 제거", hide: "숨김 늘리기" };
const NOTIFY = { sns: "Amazon SNS", kin: "Kinesis", sqs: "Amazon SQS" };

const SCENES: Record<Saa10Fig, Record<Cond, TryScene>> = {
  refuse: {
    base: {
      hint: "방법을 고르고, 방송 날 저녁을 다시 겪어 보세요.",
      options: REFUSE,
      before: { title: "방송 날 저녁", items: [["몰린 요청", "1,500건"], ["동시에 도는 수", "1,000까지"]] },
      run: "1,500건 보내기",
      ask: "1,500장이 모두 나올까요?",
      after: {
        queue: { title: "모두 나옴", items: [["큐에 쌓임", "1,500건"], ["거절", "0건", "live"], ["나온 카드", "1,500장", "live"]], find: ["되는 만큼 꺼내 갔어요", "조금 늦게 나온 카드는 있어도 빠진 카드는 없어요."] },
        call: { title: "500건이 거절됨", state: FAIL, items: [["나온 카드", "1,000장"], ["거절", "500건", "bad"]], find: ["넘친 만큼 거절됐어요", "거절된 요청은 아무 데도 남지 않았어요."] },
        mail: { title: "이메일 500통", state: FAIL, items: [["거절", "500건", "bad"], ["담당자", "500건을 손으로", "bad"]], find: ["알기만 하고 처리는 안 됐어요", "사람이 밤새 다시 보내야 해요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 손님 화면에서 기다려 보세요.",
      options: REFUSE,
      before: { title: "주문 화면", items: [["적은 주소", "제주시"], ["배송", "되는지 확인 중"], ["결제 단추", "꺼짐"]] },
      run: "주소 확인 누르기",
      ask: "손님이 바로 결제할 수 있을까요?",
      after: {
        queue: { title: "아직 확인 중", state: FAIL, items: [["받은 답", "큐에 넣음", "warn"], ["결제 단추", "꺼짐", "bad"]], find: ["넣었다는 답만 왔어요", "손님이 화면 앞에서 계속 기다려요."] },
        call: { title: "바로 답이 옴", items: [["받은 답", "배송되는 곳", "live"], ["결제 단추", "켜짐", "live"]], find: ["답이 있어야 다음으로 가요", "이런 일은 바로 부르는 것이 맞아요."] },
        mail: { title: "손님은 답을 못 받음", state: FAIL, items: [["담당자", "이메일 받음"], ["결제 단추", "꺼짐", "bad"]], find: ["엉뚱한 사람이 알게 됐어요", "답을 기다리는 사람은 손님이에요."] },
      },
    },
  },
  scale: {
    base: {
      hint: "기준을 고르고, 300건이 밀린 저녁을 돌려 보세요.",
      options: SCALE,
      before: { title: "300건이 밀린 저녁", items: [["카드 서버", "1대"], ["CPU", "10%"], ["한 대가 맡아도 되는 수", "60건"]] },
      run: "저녁 돌려 보기",
      ask: "서버가 알맞게 늘어날까요?",
      after: {
        per: { title: "5대로 늘어남", items: [["한 대에 밀린 수", "300건 → 60건", "live"], ["서버", "5대", "live"]], find: ["목표에 맞는 수만큼 켜졌어요", "다 끝나면 다시 줄어요."] },
        cpu: { title: "그대로 1대", state: FAIL, items: [["CPU", "10%"], ["서버", "1대", "bad"], ["밀린 수", "300건", "bad"]], find: ["한가한 줄 알아요", "기다리는 시간에는 CPU를 거의 안 써요."] },
        total: { title: "알맞은 수를 모름", state: FAIL, items: [["쌓인 수", "300건"], ["서버", "5대가 된 뒤에도 더 켬", "bad"]], find: ["벌써 켠 서버를 셈에 안 넣어요", "한 대에 60건이면 충분한데도 계속 늘려요."] },
      },
    },
    flip: {
      hint: "기준을 고르고, 손님이 몰린 낮을 돌려 보세요.",
      options: SCALE,
      before: { title: "사진을 바꿔 보여 주는 서버", items: [["손님", "두 배로 늘어남"], ["CPU", "85%"], ["큐", "없음"]] },
      run: "낮 돌려 보기",
      ask: "바쁠 때 서버가 늘어날까요?",
      after: {
        per: { title: "셀 것이 없음", state: FAIL, items: [["밀린 수", "잴 수 없음", "bad"], ["서버", "그대로", "bad"]], find: ["큐가 없는 서버예요", "잴 수 없는 숫자로는 못 늘려요."] },
        cpu: { title: "CPU 50%로 내려감", items: [["서버", "2대 → 4대", "live"], ["CPU", "50%쯤", "live"]], find: ["바쁜 만큼 늘었어요", "계산이 많은 일은 CPU에 바로 나타나요."] },
        total: { title: "셀 것이 없음", state: FAIL, items: [["큐에 쌓인 수", "잴 수 없음", "bad"], ["서버", "그대로", "bad"]], find: ["쌓이는 곳이 없어요", "이 요청은 쌓이지 않고 그 자리에서 느려져요."] },
      },
    },
  },
  hide: {
    base: {
      hint: "방법을 고르고, 평소와 서버가 꺼진 날을 함께 보세요.",
      options: HIDE,
      before: { title: "긴 편지 주문 한 건", items: [["만드는 시간", "3분"], ["숨기는 시간", "30초"]] },
      run: "두 날 돌려 보기",
      ask: "두 날 모두 한 벌씩 나올까요?",
      after: {
        long: { title: "두 날 모두 한 벌", items: [["평소", "한 벌", "live"], ["서버가 꺼진 날", "한 벌", "live"]], find: ["다 만들 때까지 숨었어요", "서버가 꺼지면 시간이 지나 다시 보여요."] },
        short: { title: "더 많이 나옴", state: FAIL, items: [["평소", "여러 벌", "bad"], ["서버가 꺼진 날", "여러 벌", "bad"]], find: ["더 빨리 다시 보였어요", "만드는 동안 서버들이 자꾸 꺼내 가요."] },
        first: { title: "꺼진 날은 안 나옴", state: FAIL, items: [["평소", "한 벌", "live"], ["서버가 꺼진 날", "없음", "bad"]], find: ["이어받을 메시지가 없어요", "벌써 지워서 다른 서버가 꺼낼 수 없어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 7시에 꺼낸 서버가 꺼지면 어떻게 되는지 보세요.",
      options: HIDE,
      before: { title: "7시에 꺼낸 주문", items: [["꺼낸 서버", "7시 1분에 꺼짐"], ["숨기는 시간", "두 시간"], ["배송 차", "8시 30분"]] },
      run: "저녁 돌려 보기",
      ask: "카드가 차에 실릴까요?",
      after: {
        long: { title: "더 늦어짐", state: FAIL, items: [["다시 보임", "9시가 지나서", "bad"], ["배송 차", "놓침", "bad"]], find: ["더 오래 숨어 있었어요", "꺼진 서버를 그만큼 더 기다려요."] },
        short: { title: "차에 실음", items: [["다시 보임", "7시 5분", "live"], ["나온 카드", "한 벌", "live"], ["배송 차", "탐", "live"]], find: ["5분 뒤에 이어받았어요", "3분보다는 길어서 평소에도 한 벌만 나와요."] },
        first: { title: "주문이 사라짐", state: FAIL, items: [["다시 보임", "없음", "bad"], ["나온 카드", "없음", "bad"]], find: ["늦는 대신 없어졌어요", "꺼내자마자 지웠으니 아무도 몰라요."] },
      },
    },
  },
  stuck: {
    base: {
      hint: "방법을 고르고, 한 시간 뒤의 큐를 보세요.",
      options: STUCK,
      before: { title: "이모지 주문 하나가 든 큐", items: [["멀쩡한 주문", "20건"], ["이모지 주문", "1건, 꺼낼 때마다 실패"]] },
      run: "한 시간 돌려 보기",
      ask: "헛일이 멈출까요?",
      after: {
        dlq: { title: "그 주문만 빠짐", items: [["멀쩡한 주문", "20건 끝남", "live"], ["DLQ", "1건", "warn"]], find: ["세 번 해 보고 옮겼어요", "왜 실패했는지는 나중에 열어 봐요."] },
        back: { title: "되돌릴 것이 없음", state: FAIL, items: [["DLQ", "비어 있음", "dead"], ["이모지 주문", "또 실패", "bad"]], find: ["먼저 빼 둔 것이 있어야 해요", "그 주문은 아직 원래 큐에 있어요."] },
        keep: { title: "더 오래 되풀이됨", state: FAIL, items: [["이모지 주문", "14일까지 실패", "bad"]], find: ["헛일하는 날만 늘었어요", "오래 둔다고 고쳐지지 않아요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 40건의 카드가 나오는지 보세요.",
      options: STUCK,
      before: { title: "버그를 고친 날", items: [["DLQ", "40건"], ["카드 서버", "고침"]] },
      run: "한 시간 돌려 보기",
      ask: "40장이 나올까요?",
      after: {
        dlq: { title: "그대로 쌓여 있음", state: FAIL, items: [["DLQ", "40건", "bad"], ["나온 카드", "0장", "bad"]], find: ["벌써 빼 둔 것들이에요", "카드 서버는 원래 큐만 봐요."] },
        back: { title: "40장이 나옴", items: [["DLQ", "비어 있음", "live"], ["나온 카드", "40장", "live"]], find: ["고친 서버가 다시 꺼냈어요", "고치기 전에 되돌리면 또 DLQ로 와요."] },
        keep: { title: "시간만 벌었음", state: FAIL, items: [["DLQ", "40건"], ["나온 카드", "0장", "bad"]], find: ["사라지지 않을 뿐이에요", "누군가 원래 큐로 보내야 해요."] },
      },
    },
  },
  empty: {
    base: {
      hint: "방법을 고르고, 주문이 한 건뿐인 새벽을 보세요.",
      options: EMPTY,
      before: { title: "주문 한 건뿐인 새벽 한 시간", items: [["물어본 횟수", "3,600번"], ["“없어요”", "3,599번"]] },
      run: "새벽 돌려 보기",
      ask: "빈 답이 줄고, 주문도 바로 받을까요?",
      after: {
        long: { title: "빈 답이 크게 줄음", items: [["물어본 횟수", "180번쯤", "live"], ["새 주문", "바로 받음", "live"]], find: ["20초씩 기다렸다 답했어요", "주문이 오면 기다리다가도 바로 줘요."] },
        delay: { title: "주문만 늦어짐", state: FAIL, items: [["물어본 횟수", "3,600번", "bad"], ["새 주문", "늦게 보임", "bad"]], find: ["묻는 횟수는 그대로예요", "새 메시지를 숨기는 설정이에요."] },
        hide: { title: "달라진 것이 없음", state: FAIL, items: [["물어본 횟수", "3,600번", "bad"]], find: ["숨길 메시지가 없어요", "꺼낸 다음부터 쓰는 시간이에요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 손님이 3분 뒤에 주문을 고치는 날을 보세요.",
      options: EMPTY,
      before: { title: "7시에 들어온 주문", items: [["손님", "7시 3분에 글을 고침"], ["카드 서버", "큐를 보는 중"]] },
      run: "10분 돌려 보기",
      ask: "고친 글로 카드가 나올까요?",
      after: {
        long: { title: "옛 글이 나옴", state: FAIL, items: [["꺼낸 때", "7시", "bad"], ["카드의 글", "고치기 전", "bad"]], find: ["들어오자마자 줬어요", "빨리 받으려고 쓰는 방법이에요."] },
        delay: { title: "고친 글이 나옴", items: [["처음 보인 때", "7시 10분", "live"], ["카드의 글", "고친 뒤", "live"]], find: ["10분 동안 안 보였어요", "꺼낼 때 그사이에 고친 글을 읽었어요."] },
        hide: { title: "옛 글이 나옴", state: FAIL, items: [["꺼낸 때", "7시", "bad"], ["카드의 글", "고치기 전", "bad"]], find: ["처음에는 바로 보여요", "한 번 꺼낸 다음부터 숨겨요."] },
      },
    },
  },
  lines: {
    base: {
      hint: "큐를 고르고, 서버 세 대로 주문을 처리해 보세요.",
      options: LINES,
      before: { title: "큐에 든 메시지", items: [["2730번", "주문"], ["2731번", "주문"], ["2732번", "주문 → 글 고침"]] },
      run: "세 대로 처리하기",
      ask: "순서도 맞고, 세 대가 다 일할까요?",
      after: {
        each: { title: "세 대가 함께 일함", items: [["2732번", "주문 → 글 고침", "live"], ["일한 서버", "3대", "live"]], find: ["같은 번호끼리만 기다렸어요", "2730번과 2731번은 바로 나왔어요."] },
        one: { title: "한 대만 일함", state: FAIL, items: [["2732번", "주문 → 글 고침"], ["일한 서버", "1대", "bad"]], find: ["모두 한 줄에 섰어요", "앞의 것이 끝나야 다음 것이 나와요."] },
        std: { title: "옛 글로 덮임", state: FAIL, items: [["2732번", "글 고침 → 주문", "bad"], ["일한 서버", "3대"]], find: ["순서가 바뀔 수 있어요", "세 대가 일해도 결과가 틀려요."] },
      },
    },
    flip: {
      hint: "큐를 고르고, 방송 날의 1초를 보세요.",
      options: LINES,
      before: { title: "방송 날의 1초", items: [["눌러 본 기록", "5,000건"], ["하는 일", "꽃마다 횟수 세기"]] },
      run: "1초 돌려 보기",
      ask: "5,000건을 모두 받을까요?",
      after: {
        each: { title: "2,000건이 넘침", state: FAIL, items: [["받은 기록", "3,000건"], ["못 받은 기록", "2,000건", "bad"]], find: ["기본 한도에 걸렸어요", "횟수를 세는 데 차례는 필요 없어요."] },
        one: { title: "더 많이 밀림", state: FAIL, items: [["받은 기록", "3,000건"], ["꺼내는 곳", "한 줄", "bad"]], find: ["한 줄이라 더 느려요", "앞의 기록을 기다릴 까닭이 없어요."] },
        std: { title: "모두 받음", items: [["받은 기록", "5,000건", "live"], ["장미", "눌린 횟수 그대로", "live"]], find: ["순서가 섞여도 횟수는 같아요", "드물게 두 번 오는 것은 번호로 걸러요."] },
      },
    },
  },
  teams: {
    base: {
      hint: "모양을 고르고, 포인트 서버가 이틀 꺼진 주말을 보세요.",
      options: TEAMS,
      before: { title: "주말 주문 30건", items: [["카드 · 배송", "켜져 있음"], ["포인트", "이틀 꺼짐"]] },
      run: "주말 보내기",
      ask: "세 팀이 30건씩 받을까요?",
      after: {
        fan: { title: "세 팀 모두 30건", items: [["카드 · 배송", "30건씩", "live"], ["포인트", "켜진 뒤 30건", "live"]], find: ["큐가 이틀 치를 쌓아 뒀어요", "팀이 늘면 큐 하나를 더 구독해요."] },
        one: { title: "나눠 가졌음", state: FAIL, items: [["카드", "15건", "bad"], ["배송", "15건", "bad"], ["포인트", "0건", "bad"]], find: ["한 건을 한 곳만 받았어요", "큐 하나는 일을 나눠 맡을 때 써요."] },
        direct: { title: "포인트만 못 받음", state: FAIL, items: [["카드 · 배송", "30건씩", "live"], ["포인트", "0건", "bad"]], find: ["꺼진 동안의 소식이 없어졌어요", "다시 보내는 것도 이틀은 못 버텨요."] },
      },
    },
    flip: {
      hint: "모양을 고르고, 카드 서버 세 대에 주문 30건을 보내 보세요.",
      options: TEAMS,
      before: { title: "카드 서버 세 대", items: [["주문", "30건"], ["있어야 할 카드", "30벌"]] },
      run: "30건 보내기",
      ask: "카드가 30벌만 나올까요?",
      after: {
        fan: { title: "90벌이 나옴", state: FAIL, items: [["서버마다", "30벌", "bad"], ["나온 카드", "90벌", "bad"]], find: ["세 대가 모두 받았어요", "같은 주문의 카드가 세 벌이에요."] },
        one: { title: "30벌이 나옴", items: [["서버마다", "10벌쯤", "live"], ["나온 카드", "30벌", "live"]], find: ["한 건을 한 대가 맡았어요", "꺼낸 메시지는 다른 두 대에게 안 보여요."] },
        direct: { title: "90벌이 나옴", state: FAIL, items: [["서버마다", "30벌", "bad"], ["나온 카드", "90벌", "bad"]], find: ["주제는 모두에게 보내요", "나눠 주지는 않아요."] },
      },
    },
  },
  pickOnly: {
    base: {
      hint: "방법을 고르고, 배송 팀 큐와 바꿀 곳을 보세요.",
      options: PICK,
      before: { title: "지금의 길", items: [["주제", "세 팀이 구독"], ["배송 팀 큐", "매장에서 찾아갈 주문도 옴"]] },
      run: "주문 10건 보내기",
      ask: "적게 바꾸고, 배송 주문만 받을까요?",
      after: {
        filter: { title: "배송 주문만 옴", items: [["배송 팀 큐", "배송 6건", "live"], ["바꾼 곳", "구독 하나", "live"]], find: ["구독에 조건만 달았어요", "다른 두 팀은 아무것도 안 바뀌었어요."] },
        rule: { title: "받지만 많이 바꿈", state: FAIL, items: [["배송 팀 큐", "배송 6건"], ["바꾼 곳", "보내는 코드와 길", "bad"]], find: ["되기는 해요", "이미 있는 주제로 되는 일이라 일이 커졌어요."] },
        drop: { title: "10건이 다 옴", state: FAIL, items: [["배송 팀 큐", "10건", "bad"], ["버린 주문", "4건", "bad"]], find: ["받고 나서 버렸어요", "꺼내고 지우는 일이 그대로예요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 서버 한 대를 멈춰 보세요.",
      options: PICK,
      before: { title: "켜져 있는 서버", items: [["상태", "켜짐"], ["담당자", "아무것도 모름"]] },
      run: "서버 멈추기",
      ask: "담당자가 알게 될까요?",
      after: {
        filter: { title: "주제가 조용함", state: FAIL, items: [["주제에 온 소식", "없음", "bad"], ["담당자", "모름", "bad"]], find: ["거를 소식이 안 왔어요", "누군가 주제로 보내 줘야 해요."] },
        rule: { title: "담당자에게 알림", items: [["EventBridge", "‘멈춤’을 받음", "live"], ["담당자", "이메일 받음", "live"]], find: ["AWS가 낸 이벤트를 골랐어요", "규칙이 맞는 것만 SNS로 넘겼어요."] },
        drop: { title: "받은 것이 없음", state: FAIL, items: [["받은 이벤트", "없음", "bad"], ["담당자", "모름", "bad"]], find: ["고르기 전에 받을 길이 없어요", "먼저 이벤트를 보내 줄 곳을 정해야 해요."] },
      },
    },
  },
  morning: {
    base: {
      hint: "서비스를 고르고, 내일 아침 7시를 기다려 보세요.",
      options: MORNING,
      before: { title: "내일 아침", items: [["할 일", "어제 주문 정리"], ["시작할 때", "7시"]] },
      run: "7시까지 기다리기",
      ask: "저절로 시작할까요?",
      after: {
        sched: { title: "7시에 시작함", items: [["Lambda", "7시에 돌았음", "live"], ["켜 둔 서버", "없음", "live"]], find: ["시각이 되자 불러 줬어요", "모레도 7시에 또 불러요."] },
        sfn: { title: "아무 일도 없음", state: FAIL, items: [["단계", "1개"], ["시작", "안 함", "bad"]], find: ["시작해 줄 것이 없어요", "단계는 챙기지만 시각은 안 봐요."] },
        queue: { title: "아무 일도 없음", state: FAIL, items: [["큐", "비어 있음"], ["시작", "안 함", "bad"]], find: ["누가 넣어야 움직여요", "큐는 시각을 몰라요."] },
      },
    },
    flip: {
      hint: "서비스를 고르고, 꽃이 떨어진 주문을 처리해 보세요.",
      options: MORNING,
      before: { title: "주문 2801번", items: [["결제", "끝남"], ["꽃 확보", "꽃이 없음"], ["배송", "기다리는 중"]] },
      run: "다음 단계로",
      ask: "결제가 취소되고, 기록이 보일까요?",
      after: {
        sched: { title: "꽃 확보에서 멈춤", state: FAIL, items: [["결제", "취소 안 됨", "bad"], ["어디까지 했나", "모름", "bad"]], find: ["시작만 해 줬어요", "그 뒤에 일어난 일은 몰라요."] },
        sfn: { title: "결제를 취소함", items: [["꽃 확보", "실패", "warn"], ["결제", "취소됨", "live"], ["어디까지 했나", "화면에 보임", "live"]], find: ["적어 둔 길로 갔어요", "실패하면 갈 곳을 미리 정했어요."] },
        queue: { title: "기록이 없음", state: FAIL, items: [["큐", "메시지 1건"], ["어디까지 했나", "직접 만들어야 함", "bad"]], find: ["이어 주기만 해요", "취소와 기록은 코드로 만들어야 해요."] },
      },
    },
  },
  approve: {
    base: {
      hint: "서비스를 고르고, 점장이 사흘 뒤에 승인하는 주문을 보세요.",
      options: APPROVE,
      before: { title: "화환 주문", items: [["결제", "끝남"], ["점장 승인", "기다리는 중"]] },
      run: "사흘 보내기",
      ask: "승인 뒤에 이어질까요?",
      after: {
        std: { title: "이어서 진행함", items: [["기다린 시간", "사흘", "live"], ["결제", "1번", "live"], ["꽃 확보", "시작됨", "live"]], find: ["그 자리에서 기다렸어요", "기다리는 동안 켜 둘 서버가 없어요."] },
        exp: { title: "5분 만에 끝남", state: FAIL, items: [["주문", "중간에 끝남", "bad"], ["점장 승인", "받을 곳이 없음", "bad"]], find: ["사흘을 못 기다려요", "짧은 일을 많이 할 때 써요."] },
        sched: { title: "맞출 시각이 없음", state: FAIL, items: [["정한 시각", "모름", "bad"], ["점장 승인", "사흘 뒤"]], find: ["언제 올지 모르는 답이에요", "시각이 정해진 일에 맞아요."] },
      },
    },
    flip: {
      hint: "서비스를 고르고, 온도 기록을 1초 보내 보세요.",
      options: APPROVE,
      before: { title: "냉장고 온도 기록", items: [["1초에", "3,000건"], ["기록마다", "단계 3개, 몇 초"]] },
      run: "1초 돌려 보기",
      ask: "모두 처리하면서 비용도 아낄까요?",
      after: {
        std: { title: "한도에 걸림", state: FAIL, items: [["시작한 기록", "3,000건 중 일부", "bad"], ["모두 하려면", "단계 요금 9,000번", "bad"]], find: ["시작할 수 있는 수를 넘었어요", "한도를 올려도 단계마다 요금을 내서 비싸요."] },
        exp: { title: "모두 처리함", items: [["처리", "3,000건", "live"], ["요금", "실행 수와 걸린 시간", "live"]], find: ["짧고 많은 일에 맞아요", "두 번 처리해도 같은 결과라 괜찮아요."] },
        sched: { title: "기록을 못 받음", state: FAIL, items: [["정한 시각", "없음"], ["처리", "0건", "bad"]], find: ["들어오는 기록에 반응하지 않아요", "시각만 보고 움직여요."] },
      },
    },
  },
  moving: {
    base: {
      hint: "서비스를 고르고, 프로그램을 연결해 보세요.",
      options: MOVING,
      before: { title: "쓰던 프로그램", items: [["주고받는 방식", "AMQP"], ["지금 연결한 곳", "ActiveMQ"]] },
      run: "새 주소로 연결하기",
      ask: "코드를 거의 그대로 둘 수 있을까요?",
      after: {
        mq: { title: "연결됨", items: [["바꾼 곳", "연결할 주소", "live"], ["방식", "AMQP 그대로", "live"]], find: ["주고받는 방식이 같아요", "ActiveMQ를 AWS가 대신 운영해요."] },
        sqs: { title: "코드를 고쳐야 함", state: FAIL, items: [["방식", "SQS의 방식", "bad"], ["바꿀 곳", "주고받는 코드", "bad"]], find: ["둘 다 큐지만 방식이 달라요", "새로 만들 때라면 좋은 선택이에요."] },
        kin: { title: "코드를 고쳐야 함", state: FAIL, items: [["방식", "Kinesis의 방식", "bad"], ["하는 일", "기록 흘려보내기", "bad"]], find: ["방식도 쓰임새도 달라요", "기록을 남겨 두고 함께 읽는 곳이에요."] },
      },
    },
    flip: {
      hint: "서비스를 고르고, 우리가 돌볼 것을 보세요.",
      options: MOVING,
      before: { title: "새로 만드는 프로그램", items: [["지켜야 할 방식", "없음"], ["하는 일", "하나씩 맡아 처리"]] },
      run: "한 달 운영하기",
      ask: "돌볼 것이 가장 적을까요?",
      after: {
        mq: { title: "돌볼 것이 있음", state: FAIL, items: [["큐 서버의 크기", "우리가 정함", "warn"], ["몰리는 날", "크기를 다시 봄", "warn"]], find: ["되지만 일이 더 많아요", "옛 방식을 지킬 때 고르는 서비스예요."] },
        sqs: { title: "돌볼 서버가 없음", items: [["큐 서버의 크기", "안 정함", "live"], ["몰리는 날", "알아서 받음", "live"]], find: ["큐만 만들고 썼어요", "처리한 메시지는 하나씩 지워요."] },
        kin: { title: "쓰임새가 다름", state: FAIL, items: [["처리한 기록", "그대로 남음", "warn"], ["하나씩 맡기", "따로 챙겨야 함", "warn"]], find: ["지우지 않는 곳이에요", "여러 곳이 같은 기록을 읽을 때 맞아요."] },
      },
    },
  },
  twice: {
    base: {
      hint: "방법을 고르고, 표준 큐가 같은 주문을 두 번 준 날을 보세요.",
      options: TWICE,
      before: { title: "주문 1207번", items: [["큐", "표준 큐"], ["쌓을 포인트", "500점"]] },
      run: "같은 메시지 두 번 주기",
      ask: "포인트가 500점일까요?",
      after: {
        check: { title: "500점", items: [["첫 번째", "500점 쌓음", "live"], ["두 번째", "이미 했음, 건너뜀", "live"]], find: ["번호를 보고 알았어요", "몇 번이 와도 500점이에요."] },
        dedup: { title: "1,000점", state: FAIL, items: [["표준 큐의 중복 제거", "없음", "bad"], ["포인트", "1,000점", "bad"]], find: ["표준 큐에는 없는 기능이에요", "이미 만든 큐를 FIFO로 바꿀 수도 없어요."] },
        hide: { title: "1,000점", state: FAIL, items: [["숨기는 시간", "더 길게"], ["포인트", "1,000점", "bad"]], find: ["드문 중복은 그대로예요", "숨겼는데도 한 번 더 올 수 있어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 같은 취소를 1분 뒤에 또 넣어 보세요.",
      options: TWICE,
      before: { title: "FIFO 큐", items: [["7시", "취소 넣음, 답 없음"], ["7시 1분", "같은 취소를 또 넣음"], ["받는 서버의 코드", "못 고침"]] },
      run: "두 번 넣기",
      ask: "코드를 안 고치고, 큐에 하나만 들어갈까요?",
      after: {
        check: { title: "코드를 못 고침", state: FAIL, items: [["받는 서버", "그대로", "bad"]], find: ["고칠 수 있을 때의 방법이에요", "이번에는 받는 쪽을 건드릴 수 없어요."] },
        dedup: { title: "하나만 들어감", items: [["첫 번째", "들어감", "live"], ["두 번째", "걸러짐", "live"]], find: ["같은 ID라서 걸러졌어요", "5분이 지나 다시 넣으면 새것으로 봐요."] },
        hide: { title: "막지 못함", state: FAIL, items: [["숨긴 것", "꺼낸 메시지"], ["새로 넣은 취소", "숨기지 못함", "bad"]], find: ["넣을 때는 쓰지 않는 시간이에요", "꺼낸 다음에 숨기는 기능이에요."] },
      },
    },
  },
  notify: {
    base: {
      hint: "서비스를 고르고, 카드 서버를 멈춰 보세요.",
      options: NOTIFY,
      before: { title: "카드 서버", items: [["상태", "멈춤"], ["담당자", "3명"]] },
      run: "소식 보내기",
      ask: "세 명이 바로 알까요?",
      after: {
        sns: { title: "세 명 모두 받음", items: [["이메일", "도착", "live"], ["문자", "도착", "live"]], find: ["한 번 보내 모두에게 갔어요", "담당자가 늘면 구독만 더해요."] },
        kin: { title: "기록만 남음", state: FAIL, items: [["기록", "1건"], ["담당자", "모름", "bad"]], find: ["읽을 프로그램이 있어야 해요", "사람에게 보내 주지 않아요."] },
        sqs: { title: "큐에 쌓여 있음", state: FAIL, items: [["메시지", "1건"], ["담당자", "모름", "bad"]], find: ["꺼내 갈 때까지 기다려요", "큐는 먼저 알려 주지 않아요."] },
      },
    },
    flip: {
      hint: "서비스를 고르고, 지난 사흘 치를 다시 읽어 보세요.",
      options: NOTIFY,
      before: { title: "손님이 누른 기록", items: [["추천 팀", "어제까지 읽음"], ["통계 팀", "처음부터 다시 읽으려 함"], ["남겨 두는 기간", "7일로 정함"]] },
      run: "처음부터 읽기",
      ask: "지난 기록이 남아 있을까요?",
      after: {
        sns: { title: "지난 것이 없음", state: FAIL, items: [["보낸 소식", "안 남음", "bad"], ["통계 팀", "못 읽음", "bad"]], find: ["보내고 나면 끝이에요", "그때 받은 것만 볼 수 있어요."] },
        kin: { title: "처음부터 읽음", items: [["사흘 치 기록", "남아 있음", "live"], ["추천 팀", "영향 없음", "live"]], find: ["읽어도 지우지 않아요", "팀마다 읽는 자리가 따로 있어요."] },
        sqs: { title: "지운 것이 없어짐", state: FAIL, items: [["처리한 기록", "지워짐", "bad"], ["통계 팀", "못 읽음", "bad"]], find: ["처리하면 지우는 곳이에요", "할 일을 나눠 맡을 때 맞아요."] },
      },
    },
  },
};

export function Saa10Figure({ fig, cond, live, picked }: FigureProps<Saa10Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
