import { availableHere, languageLinks } from "@/lib/language-links";
import {
  chapterParts,
  DEFAULT_TRACK_ID,
  estimateChapter,
  FREQ_EVIDENCE_NOTE,
  getChaptersForTrack,
  groupByPhase,
  LAB_SECTIONS,
  labs,
  mixedPool,
  sectionCount,
  tracks,
} from "@/lib/content";
import { chapterQuestionKeys, questionKeys } from "@/lib/question-bank";
import { HomeTracks, type TrackChapterView, type TrackViewModel } from "./home-tracks";

export const metadata = languageLinks("/");

export default function Home() {
  // 챕터별 문항 키 (#224) — 완료 배지의 finalQ 분모와 "복습 n" 의 모집단. 키 문자열만 실으므로
  // 문항 본문은 클라이언트로 가지 않는다 (lib/question-bank.ts 주석 참조)
  const keys = chapterQuestionKeys();
  const reviewKeys = questionKeys();

  const trackModels: TrackViewModel[] = tracks.map((track) => {
    const entries = getChaptersForTrack(track);
    const toView = (entry: (typeof entries)[number]): TrackChapterView => {
      const meta = entry.data.chapterMeta;
      // 예상 소요 (#173) — 챕터 페이지 오리엔테이션과 **같은 값**이어야 하므로 부르는 방식도 같다
      const minutes = estimateChapter(entry, chapterParts(entry), mixedPool(entry).length)?.total;
      return {
        id: meta.id,
        title: meta.title,
        phase: meta.phase,
        domain: meta.domain,
        examWeight: meta.examWeight,
        sectionTotal: sectionCount(entry),
        minutes,
      };
    };

    return {
      id: track.id,
      queryAlias: track.queryAlias,
      shortLabel: track.shortLabel,
      title: track.title,
      subtitle: track.subtitle,
      description: track.description,
      badge: track.badge,
      domains: track.domains,
      chapters: entries.map(toView),
      phases: groupByPhase(entries).map(([phase, group]) => ({
        phase,
        chapters: group.map(toView),
      })),
      emptyMessage: track.emptyMessage,
      labs: labs
        .filter((l) => l.trackId === track.id && availableHere(`/labs/${l.id}`))
        .map(({ id, sectionId, kind, title, summary }) => ({ id, sectionId, kind, title, summary })),
    };
  });

  return (
    <>
      <HomeTracks
        tracks={trackModels}
        defaultTrackId={DEFAULT_TRACK_ID}
        keys={keys}
        reviewKeys={reviewKeys}
        freqEvidenceNote={FREQ_EVIDENCE_NOTE}
        labSections={LAB_SECTIONS}
      />

      {/*
        원본 검수 도구(/_source) 진입점 — dev 와 Vercel preview 에서만.
        production 에서는 이 분기가 죽은 코드로 제거되고, prebuild 가 /_source 라우트 자체를
        지우므로 배포본엔 링크도 대상도 남지 않는다. NEXT_PUBLIC_VERCEL_ENV 는 Vercel 이
        빌드 때 주입한다 (System Environment Variables 노출이 켜져 있어야 함 — 기본값 on).
        next/link 가 아니라 <a> 인 이유: 빌드 시점엔 /_source 가 존재하지 않아 타입드 라우트가
        모르는 경로가 된다. 전체 새로고침이라 dev 검수 용도엔 충분하다.
      */}
      {(process.env.NODE_ENV === "development" ||
        process.env.NEXT_PUBLIC_VERCEL_ENV === "preview") && (
        <footer
          style={{
            marginTop: "3rem",
            paddingTop: "1rem",
            borderTop: "1px dashed var(--border)",
            fontSize: "0.85rem",
            color: "var(--muted)",
          }}
        >
          <a href="/_source">원본 소스 검수 (/_source)</a> · dev·preview 전용
        </footer>
      )}
    </>
  );
}
