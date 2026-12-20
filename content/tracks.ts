/**
 * 학습 트랙 정의 — 자격증·공통 기초 트랙과 챕터 소속의 단일 진실.
 *
 * `content/schema.ts`(ChapterMeta)를 건드리지 않고 트랙 축을 얹는 얇은 설정 파일이다.
 * 챕터는 트랙별로 독립 제작하며(중복 소속 없음), `foundation` 만 SAA·DVA 양쪽의 공통
 * 선행 바탕 구실을 한다.
 *
 * Node 스크립트(`scripts/validate-content.ts`, `scripts/gen-sw.ts`)가 이 파일을 직접
 * 로드하므로 React·앱 모듈을 import 하지 않는 순수 TS 로 유지한다.
 */

export type TrackId = "saa-c03" | "dva-c03" | "foundation";

export interface TrackDomainInfo {
  label: string;
  examShare?: string;
}

export interface TrackDef {
  id: TrackId;
  /** URL 쿼리 단축명 (`/?track=saa`, `/?track=dva`, `/?track=foundation`). */
  queryAlias: string;
  /** 카드 제목·배지용 짧은 이름. */
  shortLabel: string;
  /** 선택된 트랙의 홈 헤더 제목. */
  title: string;
  /** 카드 부제 (자격증 영문명 또는 성격). */
  subtitle: string;
  /** 카드 1줄 설명. */
  description: string;
  /** 카드 강조 배지 (예: "추천"). */
  badge?: string;
  /** 대시보드 도메인 커버리지 표시명·시험 비중. */
  domains: Record<string, TrackDomainInfo>;
  /** 이 트랙에 속한 챕터 ID 목록 (배열 순서 = 학습 순서). */
  chapterIds: string[];
  /** 챕터가 아직 없을 때 홈에 띄울 안내. */
  emptyMessage?: string;
}

export const DEFAULT_TRACK_ID: TrackId = "saa-c03";

export const tracks: TrackDef[] = [
  {
    id: "saa-c03",
    queryAlias: "saa",
    shortLabel: "SAA-C03",
    title: "AWS SAA-C03 학습",
    subtitle: "Solutions Architect – Associate",
    description: "네트워킹·고가용성·보안·비용 최적화 중심의 아키텍처 설계",
    badge: "추천",
    domains: {
      Secure: { label: "Domain 1 · 보안 아키텍처", examShare: "30%" },
      Resilient: { label: "Domain 2 · 복원력 아키텍처", examShare: "26%" },
      HighPerforming: { label: "Domain 3 · 고성능 아키텍처", examShare: "24%" },
      CostOptimized: { label: "Domain 4 · 비용 최적화", examShare: "20%" },
    },
    chapterIds: [],
    emptyMessage:
      "SAA-C03 전용 챕터를 준비하고 있습니다. AWS가 처음이라면 먼저 'AWS 기초' 트랙으로 기본기를 다져 보세요.",
  },
  {
    id: "dva-c03",
    queryAlias: "dva",
    shortLabel: "DVA-C03",
    title: "AWS DVA-C03 학습",
    subtitle: "Developer – Associate",
    description: "서버리스·보안·테스트·배포 중심의 애플리케이션 개발",
    domains: {
      Development: { label: "Domain 1 · 개발", examShare: "30%" },
      Security: { label: "Domain 2 · 보안", examShare: "26%" },
      // 키 `Deployment` 는 C02 시절 이름 그대로다 — meta.ts·진도 저장값 호환(#305).
      Deployment: { label: "Domain 3 · 테스트·배포", examShare: "22%" },
      Troubleshooting: { label: "Domain 4 · 트러블슈팅·최적화", examShare: "22%" },
    },
    chapterIds: ["ch0-2", "ch1-1", "ch1-2", "ch3-1"],
  },
  {
    id: "foundation",
    queryAlias: "foundation",
    shortLabel: "AWS 기초",
    title: "AWS 기초 (공통 입문)",
    subtitle: "SAA · DVA 공통 선행",
    description: "리전·AZ, API·자격 증명, 과금 모델 등 모든 시험의 공통 바탕",
    domains: {
      foundation: { label: "0단계 · 기반" },
    },
    chapterIds: ["ch0-1"],
  },
];

/** id 또는 queryAlias(대소문자 무관)로 트랙 조회. */
export function resolveTrack(input: string | null | undefined, list: readonly TrackDef[] = tracks): TrackDef | undefined {
  if (!input) return undefined;
  const key = input.trim().toLowerCase();
  return list.find((t) => t.id === key || t.queryAlias === key);
}

/** 특정 챕터가 속한 트랙. 검증기가 전 챕터 소속·중복 없음을 보장한다. */
export function trackForChapter(chapterId: string, list: readonly TrackDef[] = tracks): TrackDef | undefined {
  return list.find((t) => t.chapterIds.includes(chapterId));
}

/**
 * 혼합 복습(`mixedPool`)이 끌어올 수 있는 챕터 ID 목록 (순서 유지, 자기 자신 포함).
 *
 * - `foundation` 챕터: `foundation` 내 자기까지.
 * - 그 외 트랙(`saa-c03`·`dva-c03`): `foundation` 전체(공통 선행) + 자기 트랙 내 자기까지.
 *   이렇게 자르면 SAA 전용 챕터와 DVA 전용 챕터의 혼합 복습이 서로 섞이지 않는다.
 */
export function mixedScopeChapterIds(chapterId: string, list: readonly TrackDef[] = tracks): string[] {
  const owner = trackForChapter(chapterId, list);
  if (!owner) return [chapterId];
  const idx = owner.chapterIds.indexOf(chapterId);
  const ownUpTo = owner.chapterIds.slice(0, idx + 1);
  if (owner.id === "foundation") return ownUpTo;
  const foundation = list.find((t) => t.id === "foundation");
  return [...(foundation?.chapterIds ?? []), ...ownUpTo];
}
