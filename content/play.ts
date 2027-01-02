/**
 * 놀기방(`/play`) 게임 목록 — 골라서 하는 게임이고 본편(실습·카드·복습)이 아니다.
 *
 * `content/labs.ts` 와 따로 두는 이유: 실습 수·복습·진도에 섞이지 않아야 한다.
 * HTML 원본은 `content/play/<id>.html` 한 파일이다. `recordKey` 는 그 게임이 localStorage 에 쓰는
 * 키로, 고르는 화면이 **읽기만** 한다.
 *
 * Node 스크립트(`lib/chapter-routes.ts` → `scripts/gen-sw.ts`)가 직접 로드하므로 순수 TS 로 유지한다.
 */
export interface GameDef {
  id: "from-zero" | "open-day";
  title: string;
  summary: string;
  /** 한 판의 성격 — 고를 때 가장 먼저 갈리는 것. */
  pace: string;
  recordKey: string;
}

export const games: GameDef[] = [
  {
    id: "from-zero",
    title: "맨땅에서 백만까지",
    summary: "서버 한 대로 시작해요. 쏟아지는 손님을 받으며 막힌 곳을 그 자리에서 고치고, 라이벌보다 돈을 많이 남겨요.",
    pace: "손이 바쁜 게임",
    recordKey: "saa-game-zero-1",
  },
  {
    id: "open-day",
    title: "티켓 오픈 날",
    summary: "문을 열기 전에 서버를 준비하고, 손님이 몰리는 한 시간을 지켜봐요. 공연 네 번을 치러요.",
    pace: "천천히 생각하는 게임",
    recordKey: "saa-game-openday-1",
  },
];

/** 게임 본문을 내려받는 주소. 화면 주소의 RSC 페이로드(`/play/<id>.txt`)와 겹치지 않게 한 단계 아래다. */
export const gameFile = (id: string) => `/play/${id}/game.txt`;

/** 오프라인에서도 홈과 고르는 화면에 그림이 뜨도록 서비스 워커가 미리 받는다. */
export const playImages = ["/play/thumb.webp", ...games.map((g) => `/play/${g.id}.webp`)];
