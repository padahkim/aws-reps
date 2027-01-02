/**
 * 실습 정의 — `/labs/<id>` 화면과 홈 목록의 단일 진실. 실물은 `content/labs/<id>/` 의
 * 독립 HTML 이다 (규약 v3 챕터가 아니라서 챕터 수·진도·오답 노트에 섞이지 않는다).
 *
 * Node 스크립트(validate-content·gen-sw)가 직접 로드하므로 React·앱 모듈을 import 하지
 * 않는 순수 TS 로 유지한다 (content/tracks.ts 와 같은 이유).
 */
import { saa01Cards } from "./cards/saa-01-cards.ts";
import { saa05Cards } from "./cards/saa-05-cards.ts";
import { saa01 } from "./reviews/saa-01-commute.ts";
import { saa02 } from "./reviews/saa-02-commute.ts";
import { saa05 } from "./reviews/saa-05-commute.ts";
import { saa13 } from "./reviews/saa-13-commute.ts";
import type { TrackId } from "./tracks.ts";

/** 실습을 묶는 시험 섹션. 배열 순서 = 홈에 보이는 순서. */
export const LAB_SECTIONS = [
  { id: "saa-01", title: "섹션 1 · VPC" },
  { id: "saa-02", title: "섹션 2 · IAM과 다중 계정" },
  { id: "saa-05", title: "섹션 5 · S3" },
  { id: "saa-13", title: "섹션 13 · CloudFormation" },
] as const;

export type LabKind = "practice" | "visual" | "cards" | "review" | "today";

export interface LabDef {
  /** URL 조각이자 `content/labs/<id>/` 폴더 이름. */
  id: string;
  trackId: TrackId;
  /** 여러 섹션을 섞는 today 만 null. */
  sectionId: (typeof LAB_SECTIONS)[number]["id"] | null;
  /**
   * practice = 큰 화면용 실습, visual = 휴대폰에서도 되는 HTML(그림 카드·심사 문제),
   * cards = 눌러 보는 그림 카드(앱 화면),
   * review = 섹션 하나의 복습(앱 화면), today = 시작한 섹션을 섞는 오늘의 복습(앱 화면).
   */
  kind: LabKind;
  title: string;
  summary: string;
}

/** 배열 순서 = 섹션 안에서 보이는 순서. */
export const labs: LabDef[] = [
  {
    id: "saa-review",
    trackId: "saa-c03",
    sectionId: null,
    kind: "today",
    title: "출퇴근 복습",
    summary: "공부를 시작한 섹션에서 복습 날이 된 문제를 섞어 풀어요.",
  },
  {
    id: "saa-01-path",
    trackId: "saa-c03",
    sectionId: "saa-01",
    kind: "visual",
    title: "요청이 사라지는 곳",
    summary: "요청을 보내 막힌 곳을 찾고, 라우팅 테이블·NAT 게이트웨이·보안 그룹·NACL을 고쳐 길을 이어요.",
  },
  {
    id: "saa-01-cards",
    trackId: "saa-c03",
    sectionId: "saa-01",
    kind: "cards",
    title: `VPC 카드 ${saa01Cards.cards.length}장`,
    summary: "주소 범위, 엔드포인트, 피어링, VPN, Flow Logs처럼 실습에 없는 개념을 눌러 비교해요.",
  },
  {
    id: "saa-01-commute",
    trackId: "saa-c03",
    sectionId: "saa-01",
    kind: "review",
    title: `출퇴근 복습 ${saa01.questions.length}문제`,
    summary: "열리지 않는 사이트, 멈춘 AZ, 네트워크 잇기 상황을 떠올리며 VPC를 되짚어요.",
  },
  {
    id: "saa-02-gate",
    trackId: "saa-c03",
    sectionId: "saa-02",
    kind: "visual",
    title: "출입 심사대",
    summary: "AWS에 온 요청 27건을 정책 서류로 심사하며 IAM, 역할, 교차 계정, SCP를 7일 동안 익혀요.",
  },
  {
    id: "saa-02-commute",
    trackId: "saa-c03",
    sectionId: "saa-02",
    kind: "review",
    title: `출퇴근 복습 ${saa02.questions.length}문제`,
    summary: "거부 이유, 다른 계정, 본사 규칙 상황을 떠올리며 IAM을 되짚어요.",
  },
  {
    id: "saa-05-undo",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "visual",
    title: "어제 사진을 돌려주세요",
    summary: "덮어쓰고 지운 사진을 되살리고, 옛것을 며칠이나 남길지 정해요.",
  },
  {
    id: "saa-05-shelf",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "practice",
    title: "싼 곳으로 옮겼는데 요금이 늘었다",
    summary: "파일을 보관 등급 여섯 칸에 놓아 보며, 얼마나 자주 읽고 열 때 얼마나 기다려도 되는지에 맞는 칸을 찾아요.",
  },
  {
    id: "saa-05-door",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "visual",
    title: "영수증 한 장만 보여 주기",
    summary: "영수증을 모두에게 공개해 보고 한 사람에게 링크로도 보내 보며, 누구에게 무엇이 열리는지 봐요.",
  },
  {
    id: "saa-05-copy",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "practice",
    title: "옆 리전에도 망가진 파일이 있다",
    summary: "두 리전을 나란히 놓고 복제가 막는 사고와 못 막는 사고를 가려요.",
  },
  {
    id: "saa-05-cards",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "cards",
    title: `S3 카드 ${saa05Cards.cards.length}장`,
    summary: "실습에서 안 다룬 것을 눌러 보며 견줘요.",
  },
  {
    id: "saa-05-commute",
    trackId: "saa-c03",
    sectionId: "saa-05",
    kind: "review",
    title: `출퇴근 복습 ${saa05.questions.length}문제`,
    summary: "되살리기, 보관 등급, 공유, 복제를 조건을 바꿔 가며 다시 풀어요.",
  },
  {
    id: "saa-13-stack",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "함께 지워진 구매 내역",
    summary: "템플릿 파일로 서버와 DB 묶음(스택)을 만들고, 지울 때 DB를 남기는 삭제 정책을 정해요.",
  },
  {
    id: "saa-13-03-09",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "설계도 하나로 개발과 운영 만들기",
    summary: "입력값(파라미터)·표(매핑)·조건으로 템플릿 하나를 환경마다 다르게 써요.",
  },
  {
    id: "saa-13-ready",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "초록불인데 왜 안 열릴까",
    summary: "만드는 순서(DependsOn)와 설치가 끝났다는 신호(CreationPolicy·cfn-signal)를 시간 막대로 맞춰요.",
  },
  {
    id: "saa-13-07",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "실패하면 어디로 돌아갈까",
    summary: "만들기나 업데이트가 실패할 때 되돌리기(롤백)가 무엇을 남기는지 비교해요.",
  },
  {
    id: "saa-13-08",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "부품으로 나누기, 여러 곳에 펼치기",
    summary: "템플릿을 나눠 쓰는 중첩 스택과 여러 계정·리전에 배포하는 StackSets를 구분해요.",
  },
  {
    id: "saa-13-share",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "옆 스택의 값 빌려 쓰기",
    summary: "따로 관리하는 스택끼리 값을 잇고, 강한 연결(ImportValue)과 약한 연결(GetStackOutput)을 비교해요.",
  },
  {
    id: "saa-13-drift",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "practice",
    title: "템플릿과 달라진 서버",
    summary: "콘솔에서 직접 바꾼 서버가 템플릿과 어긋난 것(드리프트)을 찾아 맞춰요.",
  },
  {
    id: "saa-13-atlas",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "visual",
    title: "그림으로 훑는 나머지 개념",
    summary: "템플릿 구조, 내장 함수, 서비스 역할, 보호 장치, 비밀번호, 도구 고르기를 카드 8장으로 눌러 봐요.",
  },
  {
    id: "saa-13-commute",
    trackId: "saa-c03",
    sectionId: "saa-13",
    kind: "review",
    title: `출퇴근 복습 ${saa13.questions.length}문제`,
    summary: "배포·실패·암호·삭제 상황을 떠올리며 CloudFormation을 되짚어요.",
  },
];
