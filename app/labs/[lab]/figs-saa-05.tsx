"use client";

/** 섹션 5 S3 복습의 문제별 그림 — 전부 "골라서 해 보고 결과 확인" 이라 데이터뿐이다. 요금은 실습과 같은 가상 값이다. */
import type { Saa05Fig } from "@/content/reviews/saa-05-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type TryScene } from "./fig-parts";

const FAIL = "fail" as const;

const UNDELETE = { peel: "마커 지우기", gone: "사본 찾기", on: "버전 관리 켜기" };
const LAYERS = { each: "버전마다", same: "하나 값만", diff: "바뀐 부분만" };
const ONLY = { sia: "Standard-IA", zia: "One Zone-IA", flex: "Glacier Flexible" };
const QUARTER = { gir: "Glacier Instant", deep: "Deep Archive", std: "Standard" };
const MOVE = { rule: "수명 주기 규칙", smart: "Intelligent-Tiering", zone: "One Zone-IA" };
const EARLY = { min: "최소 기간만큼", held: "둔 날만큼", none: "안 냄" };
const SHARE = { sign: "서명된 URL", cf: "CloudFront + OAC", pub: "공개 정책" };
const BROKEN = { prev: "이전 버전", tokyo: "도쿄 사본", batch: "Batch Replication" };
const SEND = { rule: "복제 규칙", batch: "Batch Replication", life: "수명 주기 규칙" };
const LOCKED = { comp: "compliance", hold: "법적 보존", gov: "governance" };
const KEYS = { kms: "SSE-KMS", s3: "SSE-S3", self: "따로 켜기" };
const PIECES = { multi: "조각내기", pack: "묶기", accel: "Transfer Acceleration" };

const SCENES: Record<Saa05Fig, Record<Cond, TryScene>> = {
  undelete: {
    base: {
      hint: "방법을 고르고, 손님 화면을 다시 열어 보세요.",
      options: UNDELETE,
      before: { title: "버전 관리를 켜 둔 버킷", items: [["맨 위", "삭제 마커"], ["그 아래", "포스터"], ["손님 화면", "파일 없음"]] },
      run: "손님 화면 열기",
      ask: "포스터가 다시 보일까요?",
      after: {
        peel: { title: "포스터가 보임", items: [["삭제 마커", "없어짐", "dead"], ["맨 위", "포스터", "live"], ["손님 화면", "포스터", "live"]], find: ["바로 아래 것이 올라왔어요", "파일은 지워진 적이 없고, 표시만 얹혀 있었어요."] },
        gone: { title: "아직 안 보임", state: FAIL, items: [["맨 위", "삭제 마커", "bad"], ["그 아래", "포스터"], ["손님 화면", "파일 없음", "bad"]], find: ["버킷 안에 그대로 있어요", "멀리서 찾지 않아도 돼요."] },
        on: { title: "달라진 것이 없음", state: FAIL, items: [["버전 관리", "이미 켜짐"], ["맨 위", "삭제 마커", "bad"]], find: ["켜져 있던 설정이에요", "맨 위의 표시가 그대로 있어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 버킷 안을 들여다보세요.",
      options: UNDELETE,
      before: { title: "버전 관리를 켠 적이 없는 버킷", items: [["poster.png", "지워짐"], ["이전 버전", "?"]] },
      run: "버킷 열기",
      ask: "버킷에서 되찾을 수 있을까요?",
      after: {
        peel: { title: "지울 마커가 없음", state: FAIL, items: [["삭제 마커", "없음", "dead"], ["이전 버전", "없음", "bad"]], find: ["표시도 파일도 없어요", "이 버킷에서는 지우면 바로 사라져요."] },
        gone: { title: "따로 둔 사본을 올림", items: [["버킷 안", "남은 것 없음", "dead"], ["내 컴퓨터의 사본", "다시 올림", "live"]], find: ["밖에서 찾아야 해요", "이번 일이 끝나면 버전 관리를 켜 두세요."] },
        on: { title: "켰지만 비어 있음", state: FAIL, items: [["버전 관리", "지금부터 켜짐"], ["지운 포스터", "없음", "bad"]], find: ["지난 일은 안 남아 있어요", "켠 뒤에 바뀌는 것부터 남겨요."] },
      },
    },
  },
  layers: {
    base: {
      hint: "답을 고르고, 백 번 덮어쓴 버킷을 열어 보세요.",
      options: LAYERS,
      before: { title: "버전 관리를 켜 둔 버킷", items: [["처음", "포스터 1장"], ["덮어쓰기", "100번"], ["청구서", "?"]] },
      run: "백 번 덮어쓰기",
      ask: "몇 장 값을 낼까요?",
      after: {
        each: { title: "101장 값", items: [["맨 위", "1장", "live"], ["이전 버전", "100장", "warn"], ["청구서", "101장 값", "warn"]], find: ["이전 버전도 모두 값을 내요", "한 장 한 장이 파일 전체예요."] },
        same: { title: "1장 값이 아니었음", state: FAIL, items: [["맨 위", "1장"], ["이전 버전", "100장", "bad"], ["청구서", "101장 값", "bad"]], find: ["아래에 백 장이 더 있어요", "목록에는 이름 하나만 보여도 쌓여 있어요."] },
        diff: { title: "바뀐 부분만이 아님", state: FAIL, items: [["버전 하나의 크기", "파일 전체", "bad"], ["청구서", "101장 값", "bad"]], find: ["조금 고쳐도 한 장이에요", "S3는 바뀐 부분만 골라 저장하지 않아요."] },
      },
    },
    flip: {
      hint: "답을 고르고, 백 번 덮어쓴 버킷을 열어 보세요.",
      options: LAYERS,
      before: { title: "버전 관리를 켠 적이 없는 버킷", items: [["처음", "포스터 1장"], ["덮어쓰기", "100번"], ["청구서", "?"]] },
      run: "백 번 덮어쓰기",
      ask: "몇 장 값을 낼까요?",
      after: {
        each: { title: "쌓이지 않음", state: FAIL, items: [["맨 위", "1장"], ["이전 버전", "없음", "dead"]], find: ["남은 것이 하나예요", "덮어쓸 때마다 앞의 것이 사라졌어요."] },
        same: { title: "1장 값", items: [["맨 위", "1장", "live"], ["이전 버전", "없음", "dead"], ["청구서", "1장 값", "live"]], find: ["보관료는 그대로예요", "대신 어제 것을 달라고 하면 줄 것이 없어요."] },
        diff: { title: "파일이 통째로 바뀜", state: FAIL, items: [["맨 위", "1장"], ["고친 부분", "따로 없음", "dead"]], find: ["파일 하나뿐이에요", "새 파일이 옛 파일의 자리를 차지했어요."] },
      },
    },
  },
  onlyCopy: {
    base: {
      hint: "등급을 고르고, 가용 영역 한 곳이 파괴된 날을 겪어 보세요.",
      options: ONLY,
      before: { title: "편지를 스캔한 원본 파일", items: [["읽는 때", "한 달에 한 번, 바로"], ["다른 사본", "없음"]] },
      run: "가용 영역 한 곳이 파괴된 날",
      ask: "파일이 남고, 바로 열릴까요?",
      after: {
        sia: { title: "파일이 바로 열림", items: [["남은 파일", "있음", "live"], ["여는 데", "바로", "live"]], find: ["다른 가용 영역에 남아 있어요", "가끔 읽으니 꺼내는 값도 크지 않아요."] },
        zia: { title: "파일을 잃음", state: FAIL, items: [["남은 파일", "없음", "bad"], ["다시 만들기", "할 수 없음", "bad"]], find: ["그 한 곳에 있었어요", "하나뿐인 원본은 여기에 두지 않아요."] },
        flex: { title: "아직 안 열림", state: FAIL, items: [["남은 파일", "있음"], ["여는 데", "3~5시간", "bad"]], find: ["잃지는 않았지만 기다려야 해요", "먼저 복원을 요청해야 읽을 수 있어요."] },
      },
    },
    flip: {
      hint: "등급을 고르고, 한 달 요금과 여는 시간을 보세요.",
      options: ONLY,
      before: { title: "공연 영상의 미리 보기 1 TB", items: [["읽는 때", "한 달에 한 번, 바로"], ["잃어버리면", "다시 만듦"]] },
      run: "한 달 돌려 보기(가상 요금)",
      ask: "바로 열리면서 가장 쌀까요?",
      after: {
        sia: { title: "더 싼 곳이 있음", state: FAIL, items: [["한 달 요금", "23,800원", "warn"], ["여는 데", "바로", "live"]], find: ["여러 곳에 두는 값을 더 내요", "이번에는 잃어도 되는 파일이에요."] },
        zia: { title: "가장 쌈", items: [["한 달 요금", "21,000원", "live"], ["여는 데", "바로", "live"]], find: ["조건이 바뀌니 답도 바뀌었어요", "잃으면 원본에서 다시 만들면 돼요."] },
        flex: { title: "바로 안 열림", state: FAIL, items: [["한 달 요금", "15,500원"], ["여는 데", "3~5시간", "bad"]], find: ["싸지만 조건을 못 지켜요", "바로 열려야 한다고 했어요."] },
      },
    },
  },
  quarter: {
    base: {
      hint: "등급을 고르고, 손님 앞에서 영상을 열어 보세요.",
      options: QUARTER,
      before: { title: "지난 공연 영상 1 TB", items: [["읽는 때", "반년에 한 번"], ["여는 데", "손님 앞에서 바로"]] },
      run: "손님 앞에서 열기(가상 요금)",
      ask: "바로 열리면서 가장 쌀까요?",
      after: {
        gir: { title: "바로 열림", items: [["여는 데", "바로", "live"], ["한 달 평균", "10,000원", "live"]], find: ["꺼내는 값을 더해도 싸요", "보관료 5,000원 + 꺼내는 값 30,000원 ÷ 6달이에요."] },
        deep: { title: "손님이 기다림", state: FAIL, items: [["여는 데", "12시간 안", "bad"], ["한 달 평균", "5,667원"]], find: ["아직 복원 중이에요", "기다릴 수 있는 파일에만 맞아요."] },
        std: { title: "열리지만 비쌈", state: FAIL, items: [["여는 데", "바로", "live"], ["한 달 평균", "25,000원", "bad"]], find: ["안 읽는 동안에도 비싸요", "자주 읽는 파일의 자리예요."] },
      },
    },
    flip: {
      hint: "등급을 고르고, 한 해에 한 번 꺼낸다고 셈해 보세요.",
      options: QUARTER,
      before: { title: "7년 보관할 세금 서류 1 TB", items: [["읽는 때", "거의 안 읽음"], ["여는 데", "하루 안이면 됨"]] },
      run: "한 해 돌려 보기(가상 요금)",
      ask: "기다릴 수 있는 만큼 싸졌을까요?",
      after: {
        gir: { title: "더 싼 곳이 있음", state: FAIL, items: [["여는 데", "바로"], ["한 달 평균", "7,500원", "warn"]], find: ["필요 없는 빠르기에 돈을 내요", "이번에는 기다려도 돼요."] },
        deep: { title: "가장 쌈", items: [["여는 데", "12시간 안", "live"], ["한 달 평균", "3,833원", "live"]], find: ["기다릴 수 있으면 여기예요", "보관료가 가장 싼 등급이에요."] },
        std: { title: "가장 비쌈", state: FAIL, items: [["여는 데", "바로"], ["한 달 평균", "25,000원", "bad"]], find: ["7년 내내 비싼 보관료를 내요", "거의 안 읽는 파일이에요."] },
      },
    },
  },
  whenMove: {
    base: {
      hint: "방법을 고르고, 사진의 1년을 돌려 보세요.",
      options: MOVE,
      before: { title: "관객이 올린 사진", items: [["날마다", "수천 장 들어옴"], ["1년이 지나면", "지우기로 약속"]] },
      run: "1년 돌려 보기",
      ask: "약속한 날에 지워질까요?",
      after: {
        rule: { title: "1년이 되면 저절로 지워짐", items: [["1년이 안 된 사진", "그대로", "live"], ["1년이 지난 사진", "지워짐", "dead"], ["손으로 할 일", "없음", "live"]], find: ["정해진 날짜를 규칙에 적었어요", "새로 들어온 사진도 같은 규칙을 따라요."] },
        smart: { title: "싼 단계에 계속 남음", state: FAIL, items: [["안 읽은 사진", "싼 단계로"], ["1년이 지난 사진", "그대로 있음", "bad"]], find: ["단계만 오르내려요", "지우는 일은 하지 않아요."] },
        zone: { title: "지워지지 않고 계속 남음", state: FAIL, items: [["1년이 지난 사진", "그대로 있음", "bad"], ["두는 곳", "가용 영역 1곳", "bad"]], find: ["싸게 두는 칸일 뿐이에요", "날짜가 지나도 지워 주지 않아요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 석 달 뒤 갑자기 화제가 되게 해 보세요.",
      options: MOVE,
      before: { title: "관객이 올린 사진", items: [["읽는 때", "아무도 모름"], ["다른 사본", "없음"]] },
      run: "석 달 뒤 화제가 되기",
      ask: "갑자기 읽혀도 요금이 괜찮을까요?",
      after: {
        rule: { title: "꺼내는 값이 쌓임", state: FAIL, items: [["30일 뒤", "Standard-IA"], ["날마다 읽힘", "그때마다 냄", "bad"]], find: ["날짜만 세는 규칙이에요", "다시 읽혀도 위로 올려 주지 않아요."] },
        smart: { title: "자주 읽는 단계로 돌아옴", items: [["조용할 때", "싼 단계", "live"], ["다시 읽힘", "자주 읽는 단계", "live"], ["꺼내는 값", "없음", "live"]], find: ["읽는 것을 보고 움직였어요", "미리 맞히지 않아도 돼요."] },
        zone: { title: "읽을 때마다 냄", state: FAIL, items: [["날마다 읽힘", "그때마다 냄", "bad"], ["두는 곳", "가용 영역 1곳", "bad"]], find: ["싼 자리가 늘 싸지는 않아요", "많이 읽히면 꺼내는 값이 커져요."] },
      },
    },
  },
  early: {
    base: {
      hint: "답을 고르고, 40일째에 지워 보세요.",
      options: EARLY,
      before: { title: "처음부터 Glacier Instant에 올린 포스터", items: [["둔 날", "40일"], ["청구서", "?"]] },
      run: "40일째에 지우기",
      ask: "며칠 치를 낼까요?",
      after: {
        min: { title: "90일 치", items: [["둔 날", "40일"], ["안 둔 날", "50일", "warn"], ["청구서", "90일 치", "warn"]], find: ["모자란 50일도 내요", "최소 보관 기간이 90일이기 때문이에요."] },
        held: { title: "40일 치가 아님", state: FAIL, items: [["둔 날", "40일"], ["청구서", "90일 치", "bad"]], find: ["50일 치가 더 붙었어요", "Standard였다면 둔 날만큼만 냈어요."] },
        none: { title: "청구됨", state: FAIL, items: [["지운 뒤", "파일 없음", "dead"], ["청구서", "90일 치", "bad"]], find: ["지워도 값은 남아요", "맡긴 동안의 값과 모자란 날의 값이에요."] },
      },
    },
    flip: {
      hint: "답을 고르고, 이번에도 40일째에 지워 보세요.",
      options: EARLY,
      before: { title: "처음부터 Standard-IA에 올린 포스터", items: [["둔 날", "40일"], ["청구서", "?"]] },
      run: "40일째에 지우기",
      ask: "며칠 치를 낼까요?",
      after: {
        min: { title: "30일 치보다 많음", state: FAIL, items: [["최소 기간", "이미 넘김"], ["청구서", "40일 치", "bad"]], find: ["30일은 가장 적게 내는 날수예요", "더 두면 둔 만큼 내요."] },
        held: { title: "40일 치", items: [["둔 날", "40일", "live"], ["더 붙는 값", "없음", "live"]], find: ["둔 날만큼만 내요", "30일을 넘겼으니 일찍 지운 것이 아니에요."] },
        none: { title: "청구됨", state: FAIL, items: [["지운 뒤", "파일 없음", "dead"], ["청구서", "40일 치", "bad"]], find: ["맡겨 둔 날의 값이 있어요", "지운 다음 날부터 더 늘지 않을 뿐이에요."] },
      },
    },
  },
  share: {
    base: {
      hint: "방법을 고르고, 두 사람이 내일까지 열어 보게 하세요.",
      options: SHARE,
      before: { title: "고객 A의 영수증 한 장", items: [["볼 사람", "고객 A"], ["볼 수 있는 때", "오늘만"], ["같은 버킷", "B의 영수증"]] },
      run: "내일까지 열어 보기",
      ask: "A에게만, 오늘만 열릴까요?",
      after: {
        sign: { title: "한 장만, 오늘만 열림", items: [["오늘, 링크를 받은 A", "열림", "live"], ["내일", "만료됨", "live"], ["B의 영수증", "막힘", "live"]], find: ["버킷은 비공개 그대로예요", "링크가 그 파일 하나만 잠깐 열어 줬어요."] },
        cf: { title: "내일도 열림", state: FAIL, items: [["오늘", "열림"], ["내일", "계속 열림", "bad"]], find: ["계속 보여 주는 창구예요", "이것만 세워서는 오늘이 지나도 닫히지 않아요."] },
        pub: { title: "모두에게 열림", state: FAIL, items: [["A의 영수증", "누구나 열림", "bad"], ["B의 영수증", "누구나 열림", "bad"]], find: ["남의 영수증까지 열렸어요", "버킷의 모든 파일을 누구에게나 허락했어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 열흘 뒤에 다시 열어 보세요.",
      options: SHARE,
      before: { title: "콘서트 포스터", items: [["볼 사람", "전 세계 누구나"], ["볼 수 있는 때", "계속"], ["버킷", "비공개여야 함"]] },
      run: "열흘 뒤에 열기",
      ask: "버킷을 닫은 채 계속 보일까요?",
      after: {
        sign: { title: "포스터가 안 보임", state: FAIL, items: [["7일까지", "보임"], ["열흘 뒤", "만료됨", "bad"]], find: ["링크는 끝나는 날이 있어요", "길어야 7일이라 계속 보여 줄 수 없어요."] },
        cf: { title: "계속 보임", items: [["상파울루 손님", "보임", "live"], ["열흘 뒤", "보임", "live"], ["버킷 주소로 바로", "막힘", "live"]], find: ["세 조건을 모두 지켰어요", "버킷은 CloudFront만 들여보내요."] },
        pub: { title: "버킷도 열림", state: FAIL, items: [["열흘 뒤", "보임"], ["버킷 주소로 바로", "누구나 열림", "bad"]], find: ["비공개 규칙을 어겼어요", "손님이 버킷의 파일을 바로 읽을 수 있어요."] },
      },
    },
  },
  broken: {
    base: {
      hint: "방법을 고르고, 서울 앱의 좌석표를 보세요.",
      options: BROKEN,
      before: { title: "서울 → 도쿄 복제 켜짐", items: [["서울의 맨 위", "망가진 좌석표"], ["도쿄의 맨 위", "망가진 좌석표"]] },
      run: "좌석표 열기",
      ask: "멀쩡한 좌석표가 보일까요?",
      after: {
        prev: { title: "멀쩡한 좌석표", items: [["새 맨 위", "덮어쓰기 전 것", "live"], ["서울 앱", "멀쩡함", "live"]], find: ["버전 관리가 되돌렸어요", "되살린 것도 이어서 도쿄로 가요."] },
        tokyo: { title: "여전히 망가짐", state: FAIL, items: [["도쿄의 맨 위", "망가짐", "bad"], ["서울 앱", "망가짐", "bad"]], find: ["같은 것을 가져왔어요", "복제는 내용이 맞는지 따지지 않아요."] },
        batch: { title: "여전히 망가짐", state: FAIL, items: [["도쿄로 보낸 것", "이미 있는 것"], ["서울 앱", "망가짐", "bad"]], find: ["보내는 작업이에요", "서울의 맨 위는 그대로예요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 손님에게 좌석표를 보여 주세요.",
      options: BROKEN,
      before: { title: "서울 리전이 멈춤", items: [["서울 버킷", "응답 없음"], ["도쿄 사본", "멀쩡함"]] },
      run: "좌석표 열기",
      ask: "지금 좌석표가 보일까요?",
      after: {
        prev: { title: "응답이 없음", state: FAIL, items: [["서울의 이전 버전", "꺼낼 수 없음", "bad"], ["손님 화면", "안 열림", "bad"]], find: ["이전 버전도 서울에 있어요", "리전이 멈추면 함께 멈춰요."] },
        tokyo: { title: "좌석표가 보임", items: [["도쿄 사본", "읽음", "live"], ["손님 화면", "좌석표", "live"]], find: ["다른 리전은 멀쩡해요", "이런 날을 위해 복제해 뒀어요."] },
        batch: { title: "보낼 수 없음", state: FAIL, items: [["서울에서 읽기", "안 됨", "bad"], ["손님 화면", "안 열림", "bad"]], find: ["보낼 파일을 못 읽어요", "사본은 이미 도쿄에 있어요."] },
      },
    },
  },
  sendOld: {
    base: {
      hint: "방법을 고르고, 새 파일을 하나 올려 보세요.",
      options: SEND,
      before: { title: "비어 있는 서울 버킷", items: [["양쪽 버전 관리", "켜짐"], ["올릴 파일", "앞으로 계속"]] },
      run: "새 파일 올리기",
      ask: "도쿄에도 저절로 생길까요?",
      after: {
        rule: { title: "도쿄에도 도착", items: [["서울", "새 파일"], ["잠시 뒤 도쿄", "새 파일", "live"]], find: ["올릴 때마다 저절로 가요", "바로가 아니라 조금 뒤에 도착해요."] },
        batch: { title: "보낼 것이 없음", state: FAIL, items: [["있던 파일", "없음", "dead"], ["새 파일", "도쿄에 없음", "bad"]], find: ["한 번 보내는 작업이에요", "앞으로 올릴 파일까지 맡아 주지 않아요."] },
        life: { title: "도쿄는 비어 있음", state: FAIL, items: [["서울의 새 파일", "날짜를 셈"], ["도쿄", "없음", "bad"]], find: ["다른 버킷으로 안 보내요", "등급을 옮기거나 지우는 규칙이에요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 하루 뒤 도쿄 버킷을 열어 보세요.",
      options: SEND,
      before: { title: "복제 규칙이 켜진 서울 버킷", items: [["새 파일", "도쿄에 있음"], ["먼저 있던 파일", "도쿄에 없음"]] },
      run: "하루 뒤 도쿄 열기",
      ask: "먼저 있던 파일도 와 있을까요?",
      after: {
        rule: { title: "여전히 없음", state: FAIL, items: [["새 파일", "있음"], ["먼저 있던 파일", "없음", "bad"]], find: ["기다려도 오지 않아요", "규칙은 켠 뒤에 올린 것만 봐요."] },
        batch: { title: "모두 도착", items: [["새 파일", "있음", "live"], ["먼저 있던 파일", "있음", "live"]], find: ["빠진 것을 한꺼번에 보냈어요", "규칙은 그대로 두고 따로 돌려요."] },
        life: { title: "여전히 없음", state: FAIL, items: [["서울의 파일", "그대로"], ["먼저 있던 파일", "없음", "bad"]], find: ["복사하는 규칙이 아니에요", "도쿄 버킷에는 아무 일도 없어요."] },
      },
    },
  },
  locked: {
    base: {
      hint: "잠그는 방법을 고르고, 3년째에 지워 보세요.",
      options: LOCKED,
      before: { title: "7년 지킬 거래 기록", items: [["보통 유저", "못 지워야 함"], ["루트 사용자", "못 지워야 함"]] },
      run: "3년째에 지워 보기",
      ask: "끝까지 지켜질까요?",
      after: {
        comp: { title: "아무도 못 지움", items: [["특별 권한 유저", "거부됨", "live"], ["루트 사용자", "거부됨", "live"]], find: ["예외가 없어요", "7년이 지나야 지울 수 있어요."] },
        hold: { title: "풀고 지움", state: FAIL, items: [["권한이 있는 유저", "잠금을 풂", "bad"], ["기록", "지워짐", "bad"]], find: ["풀 수 있는 사람이 있어요", "기간을 약속하는 잠금이 아니에요."] },
        gov: { title: "권한으로 지움", state: FAIL, items: [["보통 유저", "거부됨"], ["특별 권한 유저", "지움", "bad"]], find: ["예외를 남겨 둔 잠금이에요", "권한을 받은 사람은 지울 수 있어요."] },
      },
    },
    flip: {
      hint: "잠그는 방법을 고르고, 소송이 예상보다 길어지게 해 보세요.",
      options: LOCKED,
      before: { title: "소송에 필요한 메일 기록", items: [["끝나는 날", "모름"], ["끝난 뒤", "바로 풀고 싶음"]] },
      run: "소송이 끝날 때까지 가 보기",
      ask: "그때까지 지키고, 끝나면 풀 수 있을까요?",
      after: {
        comp: { title: "날짜가 안 맞음", state: FAIL, items: [["정할 기간", "알 수 없음", "bad"], ["소송이 먼저 끝나면", "못 풂", "bad"]], find: ["짧아도 길어도 곤란해요", "걸고 나면 줄일 수 없는 잠금이에요."] },
        hold: { title: "끝까지 지키고 풂", items: [["소송 중", "못 지움", "live"], ["소송이 끝난 날", "담당자가 풂", "live"]], find: ["날짜를 안 정해도 돼요", "풀 때까지 계속 지켜요."] },
        gov: { title: "먼저 풀림", state: FAIL, items: [["정해 둔 기간", "끝남"], ["아직 소송 중", "지울 수 있음", "bad"]], find: ["소송이 더 길었어요", "끝나는 날을 모르면 기간을 정할 수 없어요."] },
      },
    },
  },
  keys: {
    base: {
      hint: "방식을 고르고, 보안팀의 점검을 받아 보세요.",
      options: KEYS,
      before: { title: "고객 명단", items: [["열쇠를 쓸 사람", "우리가 정해야 함"], ["열쇠를 쓴 기록", "봐야 함"]] },
      run: "점검 받기",
      ask: "두 가지를 모두 할 수 있을까요?",
      after: {
        kms: { title: "점검 통과", items: [["열쇠 권한", "우리가 정함", "live"], ["사용 기록", "볼 수 있음", "live"], ["추가 요금", "있음", "warn"]], find: ["열쇠를 우리가 다뤄요", "추가 요금을 내고 통제권을 얻었어요."] },
        s3: { title: "열쇠를 못 다룸", state: FAIL, items: [["암호화", "됨"], ["열쇠 권한", "정할 수 없음", "bad"]], find: ["S3가 대신 관리해요", "암호화는 되지만 보안팀의 조건에는 모자라요."] },
        self: { title: "달라진 것이 없음", state: FAIL, items: [["암호화", "원래 되고 있음"], ["열쇠 권한", "정할 수 없음", "bad"]], find: ["이미 자동으로 걸려 있어요", "필요한 것은 다른 열쇠를 고르는 일이에요."] },
      },
    },
    flip: {
      hint: "방식을 고르고, 암호화와 요금을 보세요.",
      options: KEYS,
      before: { title: "공연 포스터", items: [["암호화", "되기만 하면 됨"], ["추가 비용", "없어야 함"]] },
      run: "올리고 확인하기",
      ask: "추가 비용 없이 암호화될까요?",
      after: {
        kms: { title: "요금이 더 나옴", state: FAIL, items: [["암호화", "됨"], ["KMS 요금", "있음", "bad"]], find: ["필요 없는 통제에 돈을 내요", "이번에는 열쇠를 신경 쓰지 않아요."] },
        s3: { title: "그대로 두면 됨", items: [["암호화", "자동으로 됨", "live"], ["추가 요금", "없음", "live"]], find: ["기본값으로 충분해요", "새 객체는 모두 이렇게 잠겨요."] },
        self: { title: "켤 것이 없음", state: FAIL, items: [["암호화 안 된 새 객체", "없음", "dead"], ["할 일", "없음", "dead"]], find: ["이미 잠겨 있어요", "기본으로 걸린 방식에 이름이 있어요."] },
      },
    },
  },
  pieces: {
    base: {
      hint: "방법을 고르고, 도중에 와이파이를 끊어 보세요.",
      options: PIECES,
      before: { title: "공연 영상 4 GB", items: [["파일 수", "1개"], ["와이파이", "가끔 끊김"]] },
      run: "올리다가 한 번 끊기",
      ask: "끊긴 데만 다시 보낼까요?",
      after: {
        multi: { title: "그 조각만 다시 보냄", items: [["도착한 조각", "그대로 둠", "live"], ["끊긴 조각", "다시 보냄", "live"]], find: ["처음부터 안 올려도 돼요", "조각이 모두 오면 S3가 하나로 합쳐요."] },
        pack: { title: "처음부터 다시", state: FAIL, items: [["묶은 파일", "여전히 큼", "bad"], ["끊긴 뒤", "처음부터", "bad"]], find: ["하나뿐이라 묶을 것이 없어요", "파일이 작아지지 않아요."] },
        accel: { title: "빨라도 처음부터", state: FAIL, items: [["먼 거리", "빨라질 수 있음"], ["끊긴 뒤", "처음부터", "bad"]], find: ["빠르기와 끊김은 다른 문제예요", "조각내는 방법과 함께 쓸 수는 있어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 하루치 기록을 올려 보세요.",
      options: PIECES,
      before: { title: "1 KB 기록 파일 20만 개", items: [["업로드 요청", "20만 번"], ["꺼낼 때", "하루치를 한꺼번에"]] },
      run: "하루치 올리기",
      ask: "요청 수가 줄어들까요?",
      after: {
        multi: { title: "요청이 안 줄어듦", state: FAIL, items: [["업로드 요청", "20만 번 넘음", "bad"]], find: ["조각마다 요청이 가요", "작은 파일을 더 나눌 까닭이 없어요."] },
        pack: { title: "요청이 크게 줄음", items: [["묶은 파일", "1개", "live"], ["업로드 요청", "몇 번", "live"]], find: ["개수를 줄였어요", "대신 기록 하나만 골라 꺼내기는 불편해져요."] },
        accel: { title: "요금이 더 나옴", state: FAIL, items: [["업로드 요청", "20만 번", "bad"], ["추가 요금", "있음", "bad"]], find: ["요청 수는 그대로예요", "먼 거리를 빠르게 하는 기능이에요."] },
      },
    },
  },
};

export function Saa05Figure({ fig, cond, live, picked }: FigureProps<Saa05Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
