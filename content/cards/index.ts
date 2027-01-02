/** 카드 묶음 등록소 — 새 섹션은 묶음 파일을 만들고 여기와 content/labs.ts 에 넣는다. */
import { saa01Cards } from "./saa-01-cards.ts";
import { saa03Cards } from "./saa-03-cards.ts";
import type { CardDeck } from "./types.ts";

export type { Card, CardDeck, CardView } from "./types.ts";

export const CARD_DECKS: readonly CardDeck[] = [saa01Cards, saa03Cards];
