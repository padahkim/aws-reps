"use client";

/** 섹션 6 RDS와 Aurora 복습의 문제별 그림 — 전부 "하나를 고르고 결과 확인" 이라 데이터뿐이다. */
import type { Saa06Fig } from "@/content/reviews/saa-06-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type TryScene } from "./fig-parts";

const FAIL = "fail" as const;

const REPORT = { maz: "다중 AZ", rr: "복제본", cache: "캐시" };
const FRESH = { cache: "캐시", src: "원본", rr: "복제본" };
const STAND_IN = { auto: "기다리기", hand: "사람이 승격" };
const REGION = { snap: "스냅샷", maz: "다중 AZ", far: "도쿄 복제본" };
const REWIND = { pit: "시점 복구", snap: "수동 스냅샷", rr: "복제본" };
const ADDRESS = { one: "인스턴스", write: "클러스터", read: "리더" };
const CONNECT = { proxy: "RDS Proxy", rr: "복제본", auto: "자동 확장" };
const TRIO = { inst: "DB 인스턴스", clus: "DB 클러스터", rr: "복제본" };
const SHAPE = { fixed: "큰 DB", gdb: "Global Database", sv: "Serverless" };
const ENGINE = { mem: "Memcached", val: "Valkey · Redis", rr: "복제본" };
const ENCRYPT = { on: "설정 바꾸기", swap: "새 DB로 갈아타기", none: "그대로 두기" };
const DISK = { rr: "복제본", grow: "자동 확장", piops: "Provisioned IOPS" };

const SCENES: Record<Saa06Fig, Record<Cond, TryScene>> = {
  report: {
    base: {
      hint: "하나를 더하고, 월말 보고서를 돌려 보세요.",
      options: REPORT,
      before: { title: "월말", items: [["원본", "신청 저장과 보고서", "warn"], ["보고서", "조건이 매번 다름"]] },
      run: "보고서 돌리기",
      ask: "신청 저장이 다시 빨라질까요?",
      after: {
        maz: { title: "보고서를 돌리는 중", items: [["원본", "신청 저장과 보고서", "warn"], ["대기본", "조회를 안 받음"]], find: ["그대로 느려요", "대기본은 기다리기만 해요. 보고서는 원본이 계산해요."] },
        rr: { title: "보고서를 돌리는 중", items: [["원본", "신청만 저장", "live"], ["복제본", "보고서 계산", "live"]], find: ["신청 저장이 빨라졌어요", "무거운 계산이 복제본으로 옮겨 갔어요."] },
        cache: { title: "보고서를 돌리는 중", items: [["캐시", "이 조건의 답이 없음"], ["원본", "신청 저장과 보고서", "warn"]], find: ["그대로 느려요", "조건이 매번 달라서 원본에 다시 물어야 해요."] },
      },
    },
    flip: {
      hint: "하나를 더하고, 원본이 있는 가용 영역을 멈춰 보세요.",
      options: REPORT,
      before: { title: "평소", items: [["원본", "신청 저장", "live"]] },
      run: "가용 영역 멈추기",
      ask: "사람이 손대지 않아도 신청을 다시 받을까요?",
      after: {
        maz: { title: "몇 분 뒤", items: [["옛 원본", "멈춤", "dead"], ["대기본", "새 원본으로 저장 중", "live"]], find: ["저절로 이어졌어요", "RDS가 대기본을 새 원본으로 바꿨어요. 주소는 그대로예요."] },
        rr: { title: "몇 분 뒤", state: FAIL, items: [["원본", "멈춤", "dead"], ["복제본", "조회만 받음", "warn"]], find: ["신청을 저장할 곳이 없어요", "사람이 복제본을 승격해야 저장을 받아요."] },
        cache: { title: "몇 분 뒤", state: FAIL, items: [["원본", "멈춤", "dead"], ["캐시", "담아 둔 답만 돌려줌", "warn"]], find: ["신청을 저장할 곳이 없어요", "캐시는 신청을 저장하는 DB가 아니에요."] },
      },
    },
  },
  fresh: {
    base: {
      hint: "읽을 곳을 고르고, 고치자마자 ‘내 정보’를 열어 보세요.",
      options: FRESH,
      before: { title: "방금 부산으로 고침", items: [["원본", "부산", "live"], ["복제본", "아직 서울"], ["캐시", "아까 담은 서울"]] },
      run: "내 정보 열기",
      ask: "참가자에게 무엇이 보일까요?",
      after: {
        cache: { title: "화면: 서울", state: FAIL, items: [["캐시", "아까 담은 서울", "bad"]], find: ["옛 주소가 보여요", "기한이 지날 때까지 담아 둔 답을 돌려줘요."] },
        src: { title: "화면: 부산", items: [["원본", "부산", "live"]], find: ["고친 주소가 보여요", "저장을 받은 바로 그 DB에서 읽었어요."] },
        rr: { title: "화면: 서울", state: FAIL, items: [["복제본", "아직 서울", "bad"]], find: ["옛 주소가 보일 수 있어요", "복제본이 아직 따라 적기 전이에요."] },
      },
    },
    flip: {
      hint: "읽을 곳을 고르고, 순위표를 500번 열어 보세요.",
      options: FRESH,
      before: { title: "같은 순위표를 찾는 사람들", items: [["순위표", "모두에게 같음"], ["늦어도 되는 시간", "1분쯤"]] },
      run: "순위표 500번 열기",
      ask: "DB는 순위를 몇 번 계산할까요?",
      after: {
        cache: { title: "순위표 500번", items: [["캐시", "담아 둔 답을 돌려줌", "live"], ["DB", "한 번 계산", "live"]], find: ["DB가 거의 쉬어요", "한 번 계산한 순위표를 60초 동안 다시 써요."] },
        src: { title: "순위표 500번", items: [["원본", "500번 계산", "bad"], ["신청 저장", "함께 느려짐", "warn"]], find: ["원본이 같은 일을 되풀이해요", "신청을 저장할 힘까지 써 버려요."] },
        rr: { title: "순위표 500번", items: [["원본", "신청만 저장", "live"], ["복제본", "500번 계산", "warn"]], find: ["되풀이가 자리만 옮겼어요", "복제본이 같은 순위를 500번 다시 계산해요."] },
      },
    },
  },
  standIn: {
    base: {
      hint: "원본이 멈춘 뒤 어떻게 할지 고르고, 결과를 보세요.",
      options: STAND_IN,
      before: { title: "RDS for MySQL", items: [["원본", "멈춤", "dead"], ["읽기 전용 복제본", "조회만 받음"]] },
      run: "10분 뒤 보기",
      ask: "신청을 다시 저장할 수 있을까요?",
      after: {
        auto: { title: "10분 뒤", state: FAIL, items: [["원본", "멈춤", "dead"], ["읽기 전용 복제본", "여전히 조회만", "bad"]], find: ["아무도 대신하지 않아요", "기다려도 복제본은 저절로 원본이 되지 않아요."] },
        hand: { title: "승격이 끝남", items: [["옛 원본", "멈춤", "dead"], ["승격한 DB", "저장을 받음", "live"], ["앱", "저장할 주소를 바꿈", "warn"]], find: ["사람이 시켜서 이어졌어요", "승격을 기다리고, 앱의 주소도 바꿔야 했어요."] },
      },
    },
    flip: {
      hint: "원본이 멈춘 뒤 어떻게 할지 고르고, 결과를 보세요.",
      options: STAND_IN,
      before: { title: "Aurora 클러스터", items: [["원본", "멈춤", "dead"], ["읽기용 DB", "조회를 받던 중"]] },
      run: "1분 뒤 보기",
      ask: "신청을 다시 저장할 수 있을까요?",
      after: {
        auto: { title: "1분 뒤", items: [["옛 원본", "멈춤", "dead"], ["읽기용 DB", "새 원본으로 저장 중", "live"]], find: ["저절로 이어졌어요", "같은 저장소를 쓰던 읽기용 DB가 원본이 됐어요."] },
        hand: { title: "1분 뒤", items: [["옛 원본", "멈춤", "dead"], ["읽기용 DB", "벌써 새 원본", "live"]], find: ["시킬 일이 없었어요", "담당자가 접속하기 전에 Aurora가 먼저 넘겼어요."] },
      },
    },
  },
  region: {
    base: {
      hint: "미리 둘 것을 고르고, 서울 리전을 멈춰 보세요.",
      options: REGION,
      before: { title: "서울 리전", items: [["원본", "신청 저장", "live"]] },
      run: "서울 리전 멈추기",
      ask: "도쿄에서 이어 갈 수 있을까요?",
      after: {
        snap: { title: "서울 리전 멈춤", state: FAIL, items: [["원본", "멈춤", "dead"], ["스냅샷", "서울에 있어 못 꺼냄", "bad"]], find: ["이어 갈 것이 없어요", "스냅샷도 서울에 있어요."] },
        maz: { title: "서울 리전 멈춤", state: FAIL, items: [["원본", "멈춤", "dead"], ["대기본", "함께 멈춤", "dead"]], find: ["둘 다 멈췄어요", "가용 영역은 달라도 같은 서울이에요."] },
        far: { title: "도쿄 리전", items: [["서울 원본", "멈춤", "dead"], ["승격한 복제본", "저장을 받음", "live"]], find: ["도쿄에서 이어 가요", "담당자가 승격했어요. 마지막 몇 초는 빠졌을 수 있어요."] },
      },
    },
    flip: {
      hint: "미리 둘 것을 고르고, 100번 신청에 답하자마자 원본을 멈춰 보세요.",
      options: REGION,
      before: { title: "방금 100번 신청에 “저장됐어요”", items: [["원본", "1번~100번", "live"]] },
      run: "가용 영역 멈추기",
      ask: "100번 신청이 남아 있을까요?",
      after: {
        snap: { title: "스냅샷으로 복원", items: [["원본", "멈춤", "dead"], ["어젯밤 모습", "오늘 신청이 없음", "bad"]], find: ["오늘 신청이 빠졌어요", "스냅샷에는 찍은 순간까지만 있어요."] },
        maz: { title: "대기본이 새 원본", items: [["옛 원본", "멈춤", "dead"], ["새 원본", "1번~100번", "live"]], find: ["하나도 안 빠졌어요", "대기본에도 적은 다음에 답했기 때문이에요."] },
        far: { title: "도쿄 복제본", items: [["원본", "멈춤", "dead"], ["복제본", "1번~98번", "bad"]], find: ["마지막 신청이 빠졌어요", "복제본은 답한 뒤에 따라 적어요."] },
      },
    },
  },
  rewind: {
    base: {
      hint: "방법을 고르고, 사고 바로 앞의 주소를 찾아보세요.",
      options: REWIND,
      before: { title: "지금 DB", items: [["주소", "모두 똑같음", "bad"], ["2시 신청자의 주소", "똑같아짐", "bad"]] },
      run: "옛 모습 찾기",
      ask: "2시에 신청한 사람의 주소까지 있을까요?",
      after: {
        pit: { title: "새 DB: 2시 7분 19초", items: [["주소", "저마다 다름", "live"], ["2시 신청자의 주소", "있음", "live"]], find: ["사고 바로 앞이에요", "여기서 주소만 꺼내 지금 DB에 옮기면 돼요."] },
        snap: { title: "새 DB: 어제 찍은 모습", items: [["주소", "저마다 다름", "live"], ["2시 신청자의 주소", "없음", "bad"]], find: ["오늘 적은 주소가 없어요", "스냅샷은 찍은 순간으로만 돌아가요."] },
        rr: { title: "복제본", state: FAIL, items: [["주소", "모두 똑같음", "bad"], ["2시 신청자의 주소", "똑같아짐", "bad"]], find: ["실수도 따라 적었어요", "복제본에는 지금 모습만 있어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 3년 뒤로 가 보세요.",
      options: REWIND,
      before: { title: "대회 마지막 날", items: [["오늘 모습", "남겨야 함"]] },
      run: "3년 뒤",
      ask: "대회 마지막 날의 모습이 남아 있을까요?",
      after: {
        pit: { title: "3년 뒤", state: FAIL, items: [["가장 오래된 백업", "35일 전", "bad"]], find: ["벌써 사라졌어요", "자동 백업은 길어야 35일 남아요."] },
        snap: { title: "3년 뒤", items: [["수동 스냅샷", "대회 마지막 날", "live"]], find: ["그대로 남아 있어요", "지울 때까지 사라지지 않아요."] },
        rr: { title: "3년 뒤", state: FAIL, items: [["복제본", "3년 뒤의 지금 모습", "bad"]], find: ["옛 모습이 없어요", "원본이 바뀔 때마다 함께 바뀌었어요."] },
      },
    },
  },
  address: {
    base: {
      hint: "코드에 적을 주소를 고르고, 신청을 저장해 보세요.",
      options: ADDRESS,
      before: { title: "훈련이 끝난 클러스터", items: [["1번 DB", "이제 읽기용"], ["2번 DB", "지금 원본", "live"]] },
      run: "신청 저장하기",
      ask: "신청이 저장될까요?",
      after: {
        one: { title: "1번 DB로 감", state: FAIL, items: [["1번 DB", "읽기용이라 거절", "bad"], ["2번 DB", "지금 원본"]], find: ["저장이 안 돼요", "옛 원본의 주소를 적어 둔 셈이에요."] },
        write: { title: "2번 DB로 감", items: [["1번 DB", "읽기용"], ["2번 DB", "저장함", "live"]], find: ["저장됐어요", "원본이 또 바뀌어도 코드는 그대로예요."] },
        read: { title: "1번 DB로 감", state: FAIL, items: [["1번 DB", "읽기용이라 거절", "bad"], ["2번 DB", "지금 원본"]], find: ["저장이 안 돼요", "리더 엔드포인트는 읽기용 DB로 이어져요."] },
      },
    },
    flip: {
      hint: "코드에 적을 주소를 고르고, 대회 날의 조회를 보내 보세요.",
      options: ADDRESS,
      before: { title: "대회 날", items: [["원본", "신청 저장"], ["읽기용 세 대", "조회를 기다림"]] },
      run: "조회 보내기",
      ask: "세 대가 나눠 받을까요?",
      after: {
        one: { title: "한 대로 몰림", items: [["읽기용 1", "혼자 다 받음", "bad"], ["읽기용 2", "놀고 있음"], ["읽기용 3", "놀고 있음"]], find: ["두 대가 놀아요", "적어 둔 한 대로만 이어져요."] },
        write: { title: "원본으로 몰림", items: [["원본", "저장과 조회", "bad"], ["읽기용 세 대", "놀고 있음"]], find: ["읽기용이 모두 놀아요", "클러스터 엔드포인트는 원본으로 이어져요."] },
        read: { title: "나눠 받음", items: [["읽기용 1", "조회", "live"], ["읽기용 2", "조회", "live"], ["읽기용 3", "조회", "live"]], find: ["세 대가 나눠 받아요", "대수를 바꿔도 주소는 그대로예요."] },
      },
    },
  },
  connections: {
    base: {
      hint: "하나를 더하고, 접수를 열어 보세요.",
      options: CONNECT,
      before: { title: "접수 첫 순간", items: [["Lambda 수천 개", "저마다 연결"], ["DB", "연결 자리가 꽉 참", "bad"]] },
      run: "접수 열기",
      ask: "오류가 사라질까요?",
      after: {
        proxy: { title: "접수 중", items: [["RDS Proxy", "연결을 돌려씀", "live"], ["DB", "연결 몇 개만 맡음", "live"]], find: ["오류가 사라졌어요", "수천 개가 연결 몇 개를 나눠 써요."] },
        rr: { title: "접수 중", state: FAIL, items: [["원본", "연결 자리가 꽉 참", "bad"], ["복제본", "저장을 못 받음"]], find: ["오류가 그대로예요", "신청 저장은 모두 원본으로 가요."] },
        auto: { title: "접수 중", state: FAIL, items: [["DB", "연결 자리가 꽉 참", "bad"], ["디스크", "넉넉함"]], find: ["오류가 그대로예요", "디스크가 커져도 연결 자리는 늘지 않아요."] },
      },
    },
    flip: {
      hint: "하나를 더하고, 기록을 찾아보게 하세요.",
      options: CONNECT,
      before: { title: "대회가 끝난 저녁", items: [["연결", "수십 개뿐"], ["원본의 CPU", "꽉 참", "bad"]] },
      run: "기록 찾기",
      ask: "원본의 CPU가 비워질까요?",
      after: {
        proxy: { title: "기록을 찾는 중", items: [["연결", "더 적어짐"], ["원본의 CPU", "꽉 참", "bad"]], find: ["CPU는 그대로예요", "쿼리는 여전히 원본이 계산해요."] },
        rr: { title: "기록을 찾는 중", items: [["원본", "신청만 저장", "live"], ["복제본", "기록 조회", "live"]], find: ["원본이 한가해졌어요", "무거운 조회를 복제본이 계산해요."] },
        auto: { title: "기록을 찾는 중", items: [["디스크", "넉넉함"], ["원본의 CPU", "꽉 참", "bad"]], find: ["CPU는 그대로예요", "모자란 것은 디스크가 아니었어요."] },
      },
    },
  },
  trio: {
    base: {
      hint: "모양을 고르고, 원본을 멈춰 보세요.",
      options: TRIO,
      before: { title: "RDS for PostgreSQL", items: [["바라는 것", "1분 안에 저절로"], ["대신할 DB", "평소 조회도 받기"]] },
      run: "원본 멈추기",
      ask: "두 가지를 다 이룰까요?",
      after: {
        inst: { title: "1, 2분 뒤 이어짐", items: [["대기본", "새 원본이 됨", "live"], ["평소 조회", "안 받았음", "bad"]], find: ["반만 이뤘어요", "저절로 이어지지만 대기본은 평소에 놀아요."] },
        clus: { title: "35초 안에 이어짐", items: [["읽기용 한 대", "새 원본이 됨", "live"], ["평소 조회", "두 대가 받았음", "live"]], find: ["둘 다 이뤘어요", "평소에는 조회를 받고, 멈추면 대신했어요."] },
        rr: { title: "사람을 기다림", state: FAIL, items: [["복제본", "승격해야 함", "bad"], ["평소 조회", "받았음", "live"]], find: ["저절로 안 이어져요", "조회는 나눴지만 승격은 사람이 해야 해요."] },
      },
    },
    flip: {
      hint: "모양을 고르고, MariaDB로 만들어 보세요.",
      options: TRIO,
      before: { title: "MariaDB", items: [["바라는 것", "몇 분 안에 저절로"], ["조회", "많지 않음"]] },
      run: "만들고 원본 멈추기",
      ask: "만들 수 있고, 저절로 이어질까요?",
      after: {
        inst: { title: "1, 2분 뒤 이어짐", items: [["원본", "멈춤", "dead"], ["대기본", "새 원본이 됨", "live"]], find: ["저절로 이어졌어요", "MariaDB도 대기본을 둘 수 있어요."] },
        clus: { title: "만들 수 없음", state: FAIL, items: [["MariaDB", "고를 수 없는 엔진", "bad"]], find: ["시작도 못 했어요", "다중 AZ DB 클러스터는 MySQL과 PostgreSQL에서만 만들 수 있어요."] },
        rr: { title: "사람을 기다림", state: FAIL, items: [["원본", "멈춤", "dead"], ["복제본", "승격해야 함", "bad"]], find: ["저절로 안 이어져요", "사람이 승격할 때까지 저장이 안 돼요."] },
      },
    },
  },
  shape: {
    base: {
      hint: "모양을 고르고, 접수 첫날과 그 뒤를 보세요.",
      options: SHAPE,
      before: { title: "한 해", items: [["접수 첫날", "신청이 몰림"], ["나머지 날", "거의 없음"]] },
      run: "한 해 지나 보기",
      ask: "한가한 날의 값이 줄어들까요?",
      after: {
        fixed: { title: "한 해", items: [["접수 첫날", "버팀", "live"], ["나머지 날", "큰 DB 값을 냄", "bad"]], find: ["노는 DB에 값을 내요", "가장 바쁜 하루에 크기를 맞췄기 때문이에요."] },
        gdb: { title: "한 해", items: [["서울", "크기 그대로"], ["다른 리전", "사본 값이 더 나옴", "bad"]], find: ["값이 더 늘었어요", "필요 없는 곳에 사본이 생겼어요."] },
        sv: { title: "한 해", items: [["접수 첫날", "크게 돌았음", "live"], ["나머지 날", "작게 돌았음", "live"]], find: ["쓴 만큼만 냈어요", "정해 둔 최소와 최대 사이에서 저절로 바뀌었어요."] },
      },
    },
    flip: {
      hint: "모양을 고르고, 미국에서 기록을 열어 보세요.",
      options: SHAPE,
      before: { title: "여러 나라의 대회", items: [["주 리전", "서울"], ["참가자", "한국, 미국, 유럽"]] },
      run: "미국에서 열기",
      ask: "빠르게 열릴까요?",
      after: {
        fixed: { title: "서울까지 다녀옴", items: [["서울 DB", "크고 한가함"], ["미국 참가자", "먼 길을 오감", "bad"]], find: ["여전히 느려요", "느린 까닭은 크기가 아니라 거리예요."] },
        gdb: { title: "미국에서 바로", items: [["서울", "저장"], ["미국 사본", "조회", "live"], ["유럽 사본", "조회", "live"]], find: ["가까이에서 읽어요", "서울이 멈추면 담당자가 다른 리전으로 바꿔 이어 가요."] },
        sv: { title: "서울까지 다녀옴", items: [["서울 DB", "크기가 저절로 바뀜"], ["미국 참가자", "먼 길을 오감", "bad"]], find: ["여전히 느려요", "DB가 커져도 서울에 있어요."] },
      },
    },
  },
  cacheEngine: {
    base: {
      hint: "담을 곳을 고르고, 서버 한 대를 멈춰 보세요.",
      options: ENGINE,
      before: { title: "실시간 순위표", items: [["담는 모양", "점수 순"], ["한 대가 멈추면", "사본이 이어받기"]] },
      run: "한 대 멈추기",
      ask: "순위표가 그대로 보일까요?",
      after: {
        mem: { title: "순위표가 비었음", state: FAIL, items: [["점수 순", "앱이 직접 정렬", "warn"], ["사본", "없음", "bad"]], find: ["담아 둔 것이 날아갔어요", "멈춘 서버를 대신할 사본이 없어요."] },
        val: { title: "순위표가 그대로", items: [["점수 순", "엔진이 정렬", "live"], ["사본", "이어받음", "live"]], find: ["둘 다 이뤘어요", "정렬된 집합과 사본이 모두 있어요."] },
        rr: { title: "DB가 다시 계산함", items: [["점수 순", "쿼리로 계산", "warn"], ["DB", "열 때마다 다시", "bad"]], find: ["캐시가 아니에요", "같은 순위를 열 때마다 다시 계산해요."] },
      },
    },
    flip: {
      hint: "담을 곳을 고르고, 값을 담았다 꺼내 보세요.",
      options: ENGINE,
      before: { title: "단순한 값", items: [["쓰임", "담고 꺼내기만"], ["날아가면", "DB에서 다시 읽기"]] },
      run: "담았다 꺼내기",
      ask: "바라는 만큼 단순할까요?",
      after: {
        mem: { title: "담고 꺼냄", items: [["값", "바로 꺼냄", "live"], ["큰 서버", "여러 코어를 함께 씀", "live"]], find: ["딱 필요한 만큼이에요", "단순한 캐시 하나로 끝났어요."] },
        val: { title: "담고 꺼냄", items: [["값", "바로 꺼냄", "live"], ["사본, 정렬", "쓰지 않음"]], find: ["되기는 하지만 기능이 남아요", "가장 단순한 것을 바랐어요."] },
        rr: { title: "쿼리로 읽음", items: [["값", "DB가 다시 찾음", "bad"]], find: ["담아 두지 않아요", "같은 값도 찾을 때마다 쿼리를 돌려요."] },
      },
    },
  },
  encrypt: {
    base: {
      hint: "할 일을 고르고, 점검을 다시 받아 보세요.",
      options: ENCRYPT,
      before: { title: "1년 된 RDS for MySQL", items: [["저장 암호화", "꺼짐", "bad"]] },
      run: "다시 점검받기",
      ask: "이번에는 통과할까요?",
      after: {
        on: { title: "점검 실패", state: FAIL, items: [["수정 화면", "켜는 칸이 없음", "bad"], ["저장 암호화", "꺼짐", "bad"]], find: ["켤 수 없었어요", "저장 암호화는 DB를 만들 때만 켜요."] },
        swap: { title: "점검 통과", items: [["옛 DB", "옮긴 뒤 정리", "dead"], ["새 DB", "암호화됨", "live"]], find: ["통과했어요", "암호화한 새 DB로 옮겨 갔어요."] },
        none: { title: "점검 실패", state: FAIL, items: [["저장 암호화", "꺼짐", "bad"]], find: ["그대로예요", "끄고 만든 DB는 저절로 암호화되지 않아요."] },
      },
    },
    flip: {
      hint: "할 일을 고르고, 복제본을 만들어 보세요.",
      options: ENCRYPT,
      before: { title: "암호화하고 만든 DB", items: [["원본", "암호화됨", "live"], ["복제본", "아직 없음"]] },
      run: "복제본 만들기",
      ask: "복제본도 암호화될까요?",
      after: {
        on: { title: "복제본", items: [["원본", "암호화됨", "live"], ["복제본", "암호화됨", "live"]], find: ["바꿀 것이 없었어요", "만들 때부터 암호화돼 있었어요."] },
        swap: { title: "복제본", items: [["원본", "괜히 새로 옮김", "warn"], ["복제본", "암호화됨", "live"]], find: ["헛수고였어요", "옮기지 않아도 암호화돼 있었어요."] },
        none: { title: "복제본", items: [["원본", "암호화됨", "live"], ["복제본", "암호화됨", "live"]], find: ["저절로 암호화됐어요", "복제본은 암호화한 원본을 따라가요."] },
      },
    },
  },
  disk: {
    base: {
      hint: "하나를 바꾸고, 대회 날의 기록을 저장해 보세요.",
      options: DISK,
      before: { title: "대회 날", items: [["구간 기록", "쉬지 않고 저장"], ["디스크 빈 곳", "넉넉함"], ["저장 속도", "못 따라감", "bad"]] },
      run: "기록 저장하기",
      ask: "저장이 안 밀릴까요?",
      after: {
        rr: { title: "여전히 밀림", items: [["원본의 디스크", "못 따라감", "bad"], ["복제본", "저장을 못 받음"]], find: ["저장은 안 나눠져요", "복제본은 조회만 받아요."] },
        grow: { title: "여전히 밀림", items: [["디스크 빈 곳", "넉넉해서 안 늘림"], ["저장 속도", "못 따라감", "bad"]], find: ["아무 일도 안 일어나요", "빈 곳이 적을 때만 늘리는 기능이에요."] },
        piops: { title: "제때 저장됨", items: [["정해 둔 빠르기", "고르게 나옴", "live"], ["구간 기록", "저장됨", "live"]], find: ["안 밀려요", "필요한 만큼의 빠르기를 미리 정해 뒀어요."] },
      },
    },
    flip: {
      hint: "하나를 바꾸고, 디스크가 차는 밤을 지나 보세요.",
      options: DISK,
      before: { title: "신청이 늘어나는 중", items: [["저장 속도", "괜찮음", "live"], ["디스크 빈 곳", "점점 줄어듦", "warn"]] },
      run: "밤 지나 보기",
      ask: "아침에도 신청을 받고 있을까요?",
      after: {
        rr: { title: "디스크가 꽉 참", state: FAIL, items: [["원본의 디스크", "꽉 참", "bad"], ["복제본", "조회만 받음"]], find: ["신청을 못 받아요", "복제본을 더해도 원본의 디스크는 차요."] },
        grow: { title: "저절로 늘어남", items: [["디스크", "더 커짐", "live"], ["신청", "계속 받음", "live"]], find: ["아무도 안 깼어요", "빈 곳이 10% 아래로 내려가자 RDS가 늘렸어요."] },
        piops: { title: "디스크가 꽉 참", state: FAIL, items: [["저장 속도", "더 빨라짐"], ["디스크 빈 곳", "없음", "bad"]], find: ["신청을 못 받아요", "빨라도 크기는 그대로예요."] },
      },
    },
  },
};

export function Saa06Figure({ fig, cond, live, picked }: FigureProps<Saa06Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
