/**
 * 그림 카드의 데이터 모양. 핵심 실습이 다루지 않은 개념을 한 장씩 눌러 보며 익힌다.
 * 섹션마다 묶음(CardDeck) 하나를 만들고 `content/cards/index.ts` 에 등록한다.
 * 검증기(Node)가 직접 로드하므로 React·앱 모듈을 import 하지 않는 순수 TS 로 유지한다.
 */

/** 그림 한 칸 — [이름, 상태, 모양]. 복습 그림(app/labs/[lab]/fig-parts.tsx)의 Res 와 같은 모양이다. */
export type CardItem = readonly [name: string, note: string, look?: "dead" | "live" | "warn" | "bad"];

export interface CardView {
  title: string;
  state?: "on" | "gone" | "fail";
  items: readonly CardItem[];
  find: readonly [title: string, body: string];
}

export interface Card {
  /** 본 카드 기록의 열쇠. 바꾸면 그 카드만 다시 안 본 것이 된다. */
  id: string;
  title: string;
  lead: string;
  body: string;
  /** 이 카드에서 처음 나오는 말 — [말, 풀이]. */
  words: readonly (readonly [name: string, description: string])[];
  hint: string;
  /** 눌러 볼 것 → 이름. 키는 views 와 정확히 같아야 한다. */
  options: Record<string, string>;
  views: Record<string, CardView>;
  /** 시험에서 어떻게 나오는지 알려 주는 말(묻지 않는다). */
  exam: string;
  doc: string;
}

export interface CardDeck {
  /** 화면 주소이자 `content/labs.ts` 의 카드 항목 id. */
  id: string;
  name: string;
  about: string;
  cards: readonly Card[];
}
