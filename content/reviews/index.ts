/** 복습 묶음 등록소 — 배열 순서 = 섹션 순서. 새 섹션은 묶음 파일을 만들고 여기와 content/labs.ts 에 넣는다. */
import { saa01 } from "./saa-01-commute.ts";
import { saa02 } from "./saa-02-commute.ts";
import { saa05 } from "./saa-05-commute.ts";
import { saa13 } from "./saa-13-commute.ts";
import type { ReviewDeck } from "./types.ts";

export type { ReviewCase, ReviewDeck, ReviewQuestion } from "./types.ts";

export const DECKS: readonly ReviewDeck[] = [saa01, saa02, saa05, saa13];
