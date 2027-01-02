"use client";

import { useEffect } from "react";

/**
 * 언어 전환 — 같은 화면의 다른 언어 주소로 가는 평범한 링크. 설계: docs/design/ja-version.md.
 *
 * 일본어판은 basePath "/ja" 로 따로 지은 사이트라(scripts/ja/build.ts) next/link 가 아니라 `<a>` 다.
 * 학습 기록은 같은 origin 의 localStorage 라서 그대로 이어진다.
 * 열린 일본어 화면이 없으면 아무것도 그리지 않는다.
 */
const IS_JA = process.env.SITE_LANG === "ja";
/** 일본어판이 있는 주소 → 아직 한국어로 남은 글의 수 (next.config.ts 가 넣는다) */
const OPEN: Record<string, number> = JSON.parse(process.env.JA_OPEN || "{}");
const PLACE = "aws-reps.lang-place";

/** 두 언어의 화면은 구조가 같으므로 "몇 번째 덩어리를 읽던 중인가"로 자리를 옮긴다. */
const blocks = () => [...document.querySelectorAll("main :is(h1, h2, h3, h4, p, li, figure, tr, button)")];
const BAR = 60; // 앱바 아래부터가 읽는 자리다

export function LangSwitch({ pathname }: { pathname: string }) {
  useEffect(() => {
    const saved = sessionStorage.getItem(PLACE);
    if (!saved) return;
    sessionStorage.removeItem(PLACE);
    const { path, index, top } = JSON.parse(saved);
    const target = blocks()[index];
    if (path === pathname && target) window.scrollBy(0, target.getBoundingClientRect().top - top);
    // 전환 직후 한 번만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!(pathname in OPEN)) return null;
  const to = IS_JA ? pathname : pathname === "/" ? "/ja" : `/ja${pathname}`;

  return (
    <>
      {/* 프리뷰에서만 보인다 — 공개된 화면은 번역이 다 찬 것만 열린다 */}
      {IS_JA && OPEN[pathname] > 0 && <span className="ja-draft">초안</span>}
      <a
        className="app-bar-btn"
        href={to}
        hrefLang={IS_JA ? "ko" : "ja"}
        lang={IS_JA ? "ko" : "ja"}
        onClick={(e) => {
          e.currentTarget.href = to + window.location.search + window.location.hash;
          const index = blocks().findIndex((b) => b.getBoundingClientRect().bottom > BAR);
          if (window.scrollY > 0 && index >= 0) {
            const top = blocks()[index].getBoundingClientRect().top;
            sessionStorage.setItem(PLACE, JSON.stringify({ path: pathname, index, top }));
          }
        }}
      >
        {IS_JA ? "한국어" : "日本語"}
      </a>
    </>
  );
}
