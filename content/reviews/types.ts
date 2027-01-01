/**
 * 출퇴근 복습의 데이터 모양. 섹션마다 묶음(ReviewDeck) 하나를 만들고 `content/reviews/index.ts` 에 등록한다.
 * 검증기(Node)가 직접 로드하므로 React·앱 모듈을 import 하지 않는 순수 TS 로 유지한다.
 *
 * 표시 문법: `[[보이는 말|용어키]]` = 눌러서 풀이 보기, `{핵심 구절}` = 채점 뒤 밑줄.
 * 문제는 모두 직접 쓴 연습문제다. `id` 는 저장 기록의 열쇠라 바꾸거나 다시 쓰지 않는다 — 새 문제는
 * 새 id 로 뒤에 붙인다. 모든 섹션이 저장 공간 하나를 쓰므로 id 는 섹션을 넘어 겹치면 안 된다.
 */

/** 조건 하나 — 처음 조건(base)이거나 바꾼 조건(flip). */
export interface ReviewCase {
  answer: string;
  /** 답을 가른 구절 — 결과·바뀐 문제의 "처음 조건" 줄에 쓴다. */
  key: string;
  text: string;
  ask: string;
  lead: string;
  body: string;
  /** 정답을 뺀 선택지마다 하나씩. */
  why: Record<string, string>;
  /** 덧붙임 문장. 없으면 빈 문자열. */
  more: string;
  /** 묶음의 docBase 아래 경로. */
  doc: string;
}

export interface ReviewQuestion<Fig extends string = string> {
  id: string;
  stop: string;
  topic: string;
  /** 선택지 id → [이름, 부제] */
  choices: Record<string, readonly [name: string, sub: string]>;
  base: ReviewCase;
  flip: ReviewCase;
  /** 그림 이름 — 섹션의 그림 파일(app/labs/[lab]/figs-*.tsx)이 그린다. */
  fig: Fig;
}

export type ReviewTerms = Record<string, readonly [name: string, description: string]>;

export interface ReviewDeck {
  /** 화면 주소이자 `content/labs.ts` 의 복습 항목 id. */
  id: string;
  /** 섹션을 부르는 짧은 이름. */
  name: string;
  /** 첫 화면 아래 한 줄 — 무엇에 빗댄 연습문제인지. */
  about: string;
  docBase: string;
  terms: ReviewTerms;
  questions: readonly ReviewQuestion[];
}
