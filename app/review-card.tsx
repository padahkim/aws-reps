"use client";

/**
 * 홈의 출퇴근 복습 카드 — 시작한 섹션을 섞은 오늘의 복습. 서버 렌더는 "기록 없음" 문구이고, 마운트 뒤 저장값으로 바꾼다.
 * 버튼 하나로 문제 화면까지 간다(`?go=1`). 기록이 없으면 섹션을 고르는 화면으로 보낸다. 저장값은 읽기만 한다.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { cardState, dueNote, iso, SESSION_MAX, when, type CardState } from "@/lib/review/commute-core";
import { KEY, loadSaved } from "@/lib/review/commute-store";

function copy(state: CardState, today: string): { title: string; body: string; action: string; quiet?: boolean } {
  switch (state.kind) {
    case "resume":
      return { title: "풀던 문제가 있어요", body: `${state.total}문제 중 ${state.at}번째에서 멈췄어요.`, action: "이어서 풀기" };
    case "due":
      return { title: `출퇴근 복습 · 오늘 ${state.count}문제`, body: dueNote(state.count, state.fresh), action: `${Math.min(state.count, SESSION_MAX)}문제 시작하기` };
    case "none":
      return { title: "오늘 볼 문제는 없어요", body: `다음 복습: ${when(state.due, today)}`, action: "미리 풀기", quiet: true };
    case "finished":
      return { title: "정기 복습을 마쳤어요", body: "시험 전에 한 번 훑어보세요.", action: "미리 풀기", quiet: true };
    default:
      return { title: "출퇴근 복습", body: "공부한 섹션의 상황 문제를 휴대폰으로 풀어요.", action: "섹션 고르기" };
  }
}

export function ReviewCard({ labId }: { labId: string }) {
  const [view, setView] = useState<{ state: CardState; today: string }>({ state: { kind: "fresh" }, today: "" });

  useEffect(() => {
    const read = () => {
      const today = iso(new Date());
      setView({ state: cardState(loadSaved().data, today), today });
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) read();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") read();
    };
    read();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);

  const c = copy(view.state, view.today);
  return (
    <section className="review-card" data-state={view.state.kind} aria-label="출퇴근 복습">
      <h2>{c.title}</h2>
      <p>{c.body}</p>
      <Link className="review-card-btn" data-quiet={c.quiet || undefined} href={view.state.kind === "fresh" ? `/labs/${labId}` : `/labs/${labId}?go=1`} prefetch={false}>
        {c.action}
      </Link>
    </section>
  );
}
