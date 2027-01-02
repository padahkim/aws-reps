"use client";

import Link from "next/link";
import { availableHere } from "@/lib/language-links";
import { useEffect, useRef, useState } from "react";
import type { ChapterQuestionKeys } from "@/lib/question-bank";
import { CompletionBadge } from "./completion-badge";
import { HomeDashboard, type DashboardDomainLabel } from "./home-dashboard";
import { HomeProgress } from "./home-progress";
import { LabList, type TrackLabView } from "./lab-list";
import { PlayStrip } from "./play-strip";
import { ReviewCard } from "./review-card";
import { ReviewLink } from "./review-link";

/** 마지막으로 선택한 트랙 저장 키 — 기기 로컬로 유지한다. */
const TRACK_STORAGE_KEY = "aws-reps.track.v1";

export interface TrackChapterView {
  id: string;
  title: string;
  phase: string;
  domain: string;
  examWeight: number;
  sectionTotal: number;
  minutes?: number;
}

export interface TrackPhaseGroup {
  phase: string;
  chapters: TrackChapterView[];
}

export interface TrackViewModel {
  id: string;
  queryAlias: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  description: string;
  badge?: string;
  domains: Record<string, DashboardDomainLabel>;
  chapters: TrackChapterView[];
  phases: TrackPhaseGroup[];
  emptyMessage?: string;
  labs: TrackLabView[];
}

function matchTrackId(raw: string | null | undefined, tracks: TrackViewModel[]): string | undefined {
  if (!raw) return undefined;
  const key = raw.trim().toLowerCase();
  return tracks.find((t) => t.id === key || t.queryAlias === key)?.id;
}

export function HomeTracks({
  tracks,
  defaultTrackId,
  keys,
  reviewKeys,
  freqEvidenceNote,
  labSections,
}: {
  tracks: TrackViewModel[];
  defaultTrackId: string;
  keys: Record<string, ChapterQuestionKeys>;
  reviewKeys: string[];
  freqEvidenceNote: string;
  labSections: readonly { id: string; title: string }[];
}) {
  // SSG 정적 HTML 은 기본 트랙(SAA-C03)으로 프리렌더하고, 마운트 후 쿼리/저장값을 반영해
  // hydration 불일치를 피한다 (lib/progress/read.ts 와 같은 규칙).
  const [activeId, setActiveId] = useState<string>(defaultTrackId);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = matchTrackId(params.get("track"), tracks);
    if (fromQuery) {
      setActiveId(fromQuery);
      try {
        window.localStorage.setItem(TRACK_STORAGE_KEY, fromQuery);
      } catch {
        /* noop */
      }
      return;
    }

    try {
      const saved = matchTrackId(window.localStorage.getItem(TRACK_STORAGE_KEY), tracks);
      if (saved) setActiveId(saved);
    } catch {
      /* noop */
    }
  }, [tracks]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== TRACK_STORAGE_KEY) return;
      // 이 탭이 명시적 ?track= 쿼리로 열려 있으면 다른 탭의 localStorage 변경이
      // 현재 URL 과 다른 트랙으로 덮어쓰지 않도록 쿼리 우선권을 지킨다.
      const queryTrack = matchTrackId(new URLSearchParams(window.location.search).get("track"), tracks);
      if (queryTrack) return;
      const next = matchTrackId(e.newValue, tracks);
      if (next) setActiveId(next);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [tracks]);

  function selectTrack(id: string, options?: { focusCard?: boolean }) {
    setActiveId(id);
    try {
      window.localStorage.setItem(TRACK_STORAGE_KEY, id);
    } catch {
      /* noop */
    }
    // 이미 ?track= 쿼리가 붙은 URL 이면 replaceState 로만 동기화한다 — pushState 를 쓰면
    // 탭 클릭마다 히스토리가 쌓여 앱바 뒤로가기 깊이가 어긋난다.
    const url = new URL(window.location.href);
    if (url.searchParams.has("track")) {
      const chosen = tracks.find((t) => t.id === id);
      if (chosen) {
        url.searchParams.set("track", chosen.queryAlias);
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    }
    if (options?.focusCard) {
      cardRefs.current[id]?.focus();
    }
  }

  const active = tracks.find((t) => t.id === activeId) ?? tracks[0];
  const foundationTrack = tracks.find((t) => t.id === "foundation" && t.chapters.length > 0);
  const practiceCount = (t: TrackViewModel) => t.labs.filter((l) => l.kind !== "review" && l.kind !== "today").length;
  const reviewCount = (t: TrackViewModel) => t.labs.filter((l) => l.kind === "review").length;
  const hasReviewCard = active.labs.some((l) => l.kind === "today");
  // 챕터 없이 실습만 있는 트랙은 "챕터 0개" 대신 실습 수를 말한다
  const countLabel =
    active.chapters.length === 0 && active.labs.length > 0
      ? `실습 ${practiceCount(active)}개 · 복습 ${reviewCount(active)}개`
      : `챕터 ${active.chapters.length}개`;

  return (
    <>
      <header style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem" }}>{active.title}</h1>
        <p style={{ color: "var(--muted)" }}>
          {countLabel} · <Link href="/glossary">용어집</Link> ·{" "}
          <ReviewLink knownKeys={reviewKeys} />
        </p>
      </header>

      {/* 트랙 선택 카드 — 첫 방문엔 SAA(추천)가 기본 선택, 클릭 한 번으로 전환 */}
      <section aria-label="학습 트랙 선택" className="track-grid">
        {tracks.map((track) => {
          const selected = track.id === active.id;
          return (
            <button
              key={track.id}
              ref={(el) => {
                cardRefs.current[track.id] = el;
              }}
              type="button"
              className="track-card"
              aria-pressed={selected}
              onClick={() => selectTrack(track.id)}
            >
              <span className="track-card-top">
                <span className="track-card-title-group">
                  <span className="track-card-title">{track.shortLabel}</span>
                  {track.badge && <span className="track-card-badge">{track.badge}</span>}
                </span>
                <span className="track-card-count">
                  {track.chapters.length > 0
                    ? `${track.chapters.length}챕터`
                    : track.labs.length > 0
                      ? `실습 ${practiceCount(track)}개`
                      : "준비 중"}
                </span>
              </span>
              <span className="track-card-sub">{track.subtitle}</span>
              <span className="track-card-desc">{track.description}</span>
            </button>
          );
        })}
      </section>

      {/* 휴대폰 복습의 입구 — 첫 화면에 들어오도록 트랙 카드 바로 아래 둔다 */}
      {active.labs
        .filter((l) => l.kind === "today")
        .map((l) => (
          <ReviewCard key={l.id} labId={l.id} />
        ))}

      {/* 놀기방 입구 — 안 해도 되는 것이라 복습 카드보다 아래. 복습 카드가 없는 트랙은 챕터 목록 뒤에 둔다 */}
      {hasReviewCard && <PlayStrip />}

      {/*
        진도 대시보드 (#235) — 챕터 목록 **위**에 둔다. 빈 트랙이어도 전역 복습 문항이 있으면
        "오늘의 복습" 지표만 노출해 헤더 배지와 일치시킨다 (둘 다 0이면 대시보드가 null 반환).
      */}
      <HomeDashboard
        chapters={active.chapters.map((c) => ({
          id: c.id,
          title: c.title,
          domain: c.domain,
          sectionTotal: c.sectionTotal,
        }))}
        keys={keys}
        reviewKeys={reviewKeys}
        domainLabels={active.domains}
      />

      {labSections.map((s) => (
        <LabList key={s.id} title={s.title} labs={active.labs.filter((l) => l.sectionId === s.id)} />
      ))}

      {active.chapters.length === 0 ? (
        <div
          style={{
            padding: "2.25rem 1.25rem",
            textAlign: "center",
            color: "var(--muted)",
            border: "1px dashed var(--border)",
            borderRadius: "10px",
          }}
        >
          <p>{active.emptyMessage ?? "아직 등록된 챕터가 없습니다. 챕터가 추가되면 여기에 표시됩니다."}</p>
          {foundationTrack && active.id !== foundationTrack.id && (
            <button
              type="button"
              className="track-empty-cta"
              onClick={() => selectTrack(foundationTrack.id, { focusCard: true })}
            >
              {foundationTrack.shortLabel}부터 시작하기 →
            </button>
          )}
        </div>
      ) : (
        active.phases.map(({ phase, chapters }) => (
          <section key={phase} style={{ marginBottom: "2rem" }}>
            <h2
              style={{
                fontSize: "1.1rem",
                paddingBottom: "0.4rem",
                marginBottom: "0.8rem",
                borderBottom: "1px solid var(--border)",
              }}
            >
              {phase}
            </h2>
            <ul style={{ listStyle: "none", display: "grid", gap: "0.5rem" }}>
              {chapters.map((ch) => (
                <li key={ch.id}>
                  <Link href={`/chapters/${ch.id}`} prefetch={availableHere(`/chapters/${ch.id}`) ? null : false}>
                    {ch.id} · {ch.title}
                  </Link>{" "}
                  <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                    {ch.domain}{" "}
                    <span style={{ whiteSpace: "nowrap" }}>· 빈출 {ch.examWeight}/5</span>
                  </span>
                  <div
                    style={{
                      marginTop: 2,
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <HomeProgress chapterId={ch.id} total={ch.sectionTotal} />
                    {ch.minutes !== undefined && (
                      <span
                        style={{
                          fontSize: "0.8rem",
                          color: "var(--muted)",
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <span aria-hidden>· </span>약 {ch.minutes}분
                      </span>
                    )}
                    <CompletionBadge
                      chapterId={ch.id}
                      sectionTotal={ch.sectionTotal}
                      finalKeys={keys[ch.id]?.final ?? []}
                      chapterKeys={keys[ch.id]?.all ?? []}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {!hasReviewCard && <PlayStrip />}

      {active.chapters.length > 0 && (
        <p style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{freqEvidenceNote}</p>
      )}
    </>
  );
}
