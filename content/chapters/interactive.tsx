"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { recordSelfQuizAttempt } from "@/lib/progress/attempt";
import { chapterPreview } from "../chapter-index";
import { glossary } from "../glossary";
import { C, MONO } from "./ui";

/**
 * 챕터 본문 공용 인터랙티브 컴포넌트 (#97) — useState 를 쓰므로 ui.tsx(서버 안전)와
 * 분리해 파일 단위 "use client" 경계를 만든다. sections/*.mdx 가 직접 import 한다
 * (body.tsx 클라이언트 경계 안이라 무해 — ch1-2 figs 전례).
 *
 * SimFrame·SelfQuiz 는 ch1-2 figs.tsx(#82, lambda-dva-study.jsx ChQuiz 이식)에서
 * 로직·스타일 무변경으로 이동한 것이다.
 */

/** 인터랙티브 공용 프레임 — ch0-2 EvalEngine 의 잉크 헤더 카드 관례. */
export function SimFrame({ title, icon = "🎛", children }: { title: string; icon?: string; children: ReactNode }) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.line}`,
        borderRadius: 14,
        overflow: "hidden",
        margin: "1.25rem 0",
        color: C.ink,
      }}
    >
      <div
        style={{
          background: "var(--table-head-bg, " + C.ink + ")",
          padding: "10px 16px",
          fontFamily: MONO,
          color: "#DCE6F2",
          fontSize: "0.82rem",
          fontWeight: 700,
        }}
      >
        {icon} {title}
      </div>
      <div style={{ padding: "1rem 1.1rem" }}>{children}</div>
    </div>
  );
}

/*
 * 위젯 버튼 색 주입(#144) — 호버·포커스 전환은 app/globals.css 의 `.widget-btn` 이 맡고
 * 여기서는 색만 넘긴다. 인라인 스타일에 :hover 를 걸 수 없어 나눈 구조이며, 팔레트 단일
 * 진실은 ui.tsx 의 C 로 유지된다. 폭·여백처럼 버튼마다 다른 값은 호출부에서 합친다.
 * 상태에 따라 바뀌는 배경·글자색은 반드시 커스텀 속성으로 넘긴다 — 인라인 선언은 :hover
 * 규칙을 이겨 호버를 죽인다.
 */
/**
 * 채움 버튼 — 호버 시 한 단계 어두워진다. accent 가 이미 어두우면 hover 로 밝은 쪽을 준다.
 * 포커스 링은 채움색을 그대로 쓰지 않는다 — amber 는 흰 카드 위에서 2.73:1 이라 링이
 * 안 보인다(PR #147 Codex 지적). 한 단계 어둡게 해 3:1 을 넘긴다(amber 기준 5.16:1).
 */
export const fillBtn = (accent: string, hover?: string) =>
  ({
    "--btn-bg": accent,
    "--btn-fg": "#fff",
    "--btn-hover-bg": hover ?? `color-mix(in srgb, ${accent} 86%, #000)`,
    "--btn-ring": `color-mix(in srgb, ${accent} 70%, #000)`,
  }) as CSSProperties;

/**
 * 아웃라인 버튼 — 흰 배경이라 '아직 안 누른 선택지'로 읽힌다. 호버 시 soft 톤이 배경을 채운다.
 * 이때 글자도 함께 어두워진다: accent 를 그대로 두면 soft 배경 위에서 4.24~4.40:1 로
 * 본문 대비 기준 4.5:1 에 못 미친다(PR #147 Codex 지적). 85% 로 낮추면 5.5:1 대다.
 */
export const outlineBtn = (accent: string, soft: string) =>
  ({
    "--btn-bg": C.card,
    "--btn-fg": accent,
    "--btn-hover-bg": soft,
    "--btn-hover-fg": `var(--btn-hover-text, color-mix(in srgb, ${accent} 85%, #000))`,
    "--btn-ring": accent,
    borderColor: accent,
  }) as CSSProperties;

/**
 * 선택 칩 — 신규 인터랙티브 4종의 "고르는" 컨트롤(#72). 선택 상태는 accent 아웃라인 +
 * soft 채움, 비선택은 흰 배경 + 회색 글자. 두 상태 모두 `.widget-btn` 위에 얹어 호버·
 * 포커스를 #144 체계에 맡긴다 — 비선택 칩의 호버 배경은 그 칩이 선택되면 갖게 될 soft
 * 톤이라, 호버가 곧 "누르면 이렇게 된다"의 예고가 된다.
 */
export const chipBtn = (active: boolean, accent: string, soft: string): CSSProperties =>
  active
    ? ({
        "--btn-bg": soft,
        "--btn-fg": `var(--btn-hover-text, color-mix(in srgb, ${accent} 85%, #000))`,
        "--btn-hover-bg": soft,
        "--btn-ring": accent,
        borderColor: accent,
        fontWeight: 700,
      } as CSSProperties)
    : ({
        "--btn-bg": C.card,
        "--btn-fg": C.inkSoft,
        "--btn-hover-bg": soft,
        "--btn-hover-fg": `var(--btn-hover-text, color-mix(in srgb, ${accent} 85%, #000))`,
        "--btn-ring": accent,
        borderColor: C.line,
        fontWeight: 400,
      } as CSSProperties);

/**
 * 토글 스위치 — ch0-2 EvalEngine 로컬 구현을 공용으로 승격(#72, 신규 인터랙티브 4종이 재사용).
 * 텍스트 버튼이 아니라 알약형 스위치라 `.widget-btn`(radius 9px·굵은 글자)을 씌우면 모양이
 * 깨진다 — 대신 같은 문법의 `.widget-switch`(globals.css)로 호버 밝기·포커스 링만 받는다.
 * 상태 자체는 색 전환 + 노브 이동으로 이미 드러나므로 호버는 조작 가능하다는 신호에 그친다.
 */
export function Switch({
  on,
  onClick,
  colorOn,
  label,
  disabled = false,
}: {
  on: boolean;
  onClick: () => void;
  colorOn: string;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="widget-switch"
      style={
        {
          width: 44,
          height: 24,
          borderRadius: 20,
          position: "relative",
          cursor: disabled ? "not-allowed" : "pointer",
          border: "none",
          padding: 0,
          flex: "none",
          // 켜진 채 비활성화되는 경우(VPC 보드에서 NAT 를 켠 뒤 VPC 연결을 끄면 그렇다)에도
          // 켜짐을 그대로 보여준다 — 노브만 off 로 밀면 화면은 꺼졌다고 하고 aria-checked 는
          // 켜졌다고 해서 서로 어긋나고, 다시 활성화됐을 때 값이 살아나는 것도 설명되지
          // 않는다 (PR #151 Codex 지적). 비활성은 색이 아니라 opacity 로만 표현한다.
          background: on ? colorOn : "#A9B4BF",
          opacity: disabled ? 0.45 : 1,
          transition: "background .2s, filter .15s",
          "--switch-ring": disabled ? "transparent" : colorOn,
        } as CSSProperties
      }
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: on ? 22 : 2,
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: "#fff",
          transition: "left .2s",
          boxShadow: "0 1px 3px rgba(0,0,0,.25)",
        }}
      />
    </button>
  );
}

/** 팝오버·힌트 카드를 아래로 펼치기에 충분하다고 보는 세로 여유(px) — 못 미치면 위로 뒤집는다. */
const CARD_ROOM = 180;
/**
 * 트리거에 붙여 띄울 수 있는 최소 여유(px) — 위아래 어느 쪽도 이만큼이 안 되면 트리거
 * 앵커를 버리고 유효 뷰포트 세로 중앙의 시트로 띄운다 (#261). 바닥값이 아니라 **배치 전환 문턱**이다
 * — 실제 여유를 이 값으로 덮어써 카드를 화면 밖으로 밀어내던 예전 쓰임(PR #260)과 다르다.
 */
const MIN_CARD = 96;

/**
 * 본문 용어 팝오버 (#193, 에픽 #56) — 용어 클릭 → 그 자리 팝오버(원문 확장 + 한 줄 설명)
 * + /glossary#<id> 딥링크. 읽던 흐름을 끊지 않는 것이 요점이라 자체 구현했다
 * (#57 결정: 본문이 max-width 48rem 단일 컬럼이라 포지셔닝 난도가 낮고, 리포는
 * 런타임 무의존 관례를 유지한다).
 *
 * 사용: MDX 에서 Term 에 id(용어집 id)를 **리터럴 문자열로** 쓴다 — 검증기
 * (validate-content TERM_REF_*)가 소스를 정적 스캔해 실존 id 만 통과시키므로,
 * id={expr} 동적 표현은 위반으로 잡힌다. 표시 텍스트는 children(본문에 쓰인 표기),
 * 생략하면 용어집 표기(term)로 렌더된다.
 *
 * 팝오버 내부는 전부 span 이다 — 트리거가 MDX 문단(p) 안에 놓이므로 div/p 를 쓰면
 * HTML 중첩 위반으로 hydration 이 흔들린다. 카드 배경과 테두리는 다크 모드에 순응하고
 * (.popover-bg, .popover-border), 트리거 자체는 본문 텍스트라 앱 테마에 순응(.term-trigger).
 *
 * 배치 (PR #274, #283): Table 셀처럼 overflow 를 가진 조상 안에서도 잘리지 않도록
 * createPortal(document.body)과 position: fixed 를 사용한다 (#274). 본문 컬럼(main) 기준
 * 좌우 여백을 클램프하고, 아래 여유가 부족하면 위로 뒤집고, 양쪽 다 좁으면 세로 중앙
 * 시트로 띄운다. 여유는 앱바·갱신 배너에 가리지 않는 구간만 센다.
 */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const t = glossary.find((g) => g.id === id);
  // 뷰포트 기준 배치(px) — 열 때 한 번 계산한다. null = 닫힘.
  // 세로는 top(아래로 펼침) 또는 bottom(위로 펼침) 중 하나만 값을 갖는다. sheet 면 top 이 중심선이다.
  type Pos = { top?: number; bottom?: number; left: number; width: number; sheet?: boolean; room: number };
  const [pos, setPos] = useState<Pos | null>(null);
  const open = pos !== null;
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popId = useId();

  // 배치: 용어 아래 왼쪽 정렬을 기본으로, 컬럼(main) 밖으로 나가는 만큼만 밀어 넣는다.
  // 계산은 **마운트 전에** 끝낸다 — 팝오버를 일단 붙였다가 보정하면, 그 한 번의 레이아웃에서
  // 문서 폭이 뷰포트를 넘고 모바일 브라우저는 그 폭에 맞춰 페이지를 축소한다 (#250).
  //
  // Table 등 overflow: hidden / auto 조상에 잘리지 않도록 createPortal 로 document.body 에
  // 마운트하며, fixed 로 뷰포트 위에 띄운다 (#274). 뷰포트 아래 여유가 부족하면 위로 뒤집는다.
  // 세로 room 은 카드에 할당된 쪽의 실제 여유 공간을 넘지 않게 상한을 두어, 가로 모드·가상
  // 키보드 등 좁은 뷰포트에서도 화면 밖으로 넘치지 않고 내부 스크롤되게 한다 (PR #283 Codex P2).
  const openPopover = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const col = wrap.closest("main") ?? document.documentElement;
    const pad = 8;
    const r = wrap.getBoundingClientRect();
    const colRect = col.getBoundingClientRect();
    const vh = window.innerHeight;
    const width = Math.min(320, colRect.width - pad * 2);
    const left = Math.max(colRect.left + pad, Math.min(r.left, colRect.right - pad - width));

    // 카드(z-index 30)는 앱바(40)와 갱신 배너(50)에 덮이므로, 그 사이만 실제로 보이는 구간이다.
    const barBottom = document.querySelector(".app-bar")?.getBoundingClientRect().bottom ?? 0;
    const bannerTop = document.querySelector(".sw-update")?.getBoundingClientRect().top ?? vh;
    const ceil = Math.max(0, barBottom) + pad;
    const floor = Math.min(vh, bannerTop) - pad;

    // 트리거 자체가 앱바·배너 뒤에 있을 수 있어(키보드로 열 때) 앵커도 구간 안으로 묶는다.
    const top = Math.max(r.bottom + 6, ceil);
    const bottom = Math.min(r.top - 6, floor);
    const below = floor - top;
    const above = bottom - ceil;
    const flip = below < CARD_ROOM && above > below;
    const room = flip ? above : below;

    // 양쪽 다 좁으면 트리거에 붙이지 않고 구간 전체를 쓰는 시트로 띄운다 (Abbr 와 같은 규칙, #261).
    if (room < MIN_CARD) {
      const avail = Math.max(0, floor - ceil);
      return setPos({ top: ceil + avail / 2, left, width, sheet: true, room: avail });
    }
    setPos(flip ? { bottom: vh - bottom, left, width, room } : { top, left, width, room });
  };

  // dismiss: 바깥 탭/클릭(document pointerdown) + Escape + 리사이즈/스크롤.
  // Escape 는 초점을 트리거로 되돌린다 — 팝오버 링크에 초점이 있던 채 닫히면 초점이 유실된다.
  // createPortal 로 body 에 붙었으므로 wrapRef 와 popRef 모두의 바깥이어야 닫는다.
  // fixed 는 스크롤을 따라오지 못하므로 스크롤·리사이즈 시 닫는다 (표 가로 스크롤도 capture 로 수집).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!wrapRef.current?.contains(target) && !popRef.current?.contains(target)) {
        setPos(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPos(null);
        btnRef.current?.focus();
      }
    };
    const onShift = () => setPos(null);
    const onScroll = (e: Event) => {
      if (!popRef.current?.contains(e.target as Node)) setPos(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onShift);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onShift);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  // 없는 id — 검증기가 커밋 전에 잡지만, 런타임 방어로 본문 텍스트만 남긴다
  if (!t) return <>{children ?? id}</>;

  const handleBlur = (e: React.FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to && !wrapRef.current?.contains(to) && !popRef.current?.contains(to)) {
      setPos(null);
    }
  };

  /** 팝오버 마지막 포커스 가능 요소에서 Tab 시 트리거 다음 본문 요소로 초점을 넘긴다 (PR #283 Codex P2) */
  const focusNextFromTrigger = () => {
    setPos(null);
    const btn = btnRef.current;
    if (!btn) return;
    const focusables = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => !popRef.current?.contains(el) && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0));
    const idx = focusables.indexOf(btn);
    if (idx !== -1 && idx + 1 < focusables.length) {
      focusables[idx + 1].focus();
    }
  };

  /** 트리거에서 Tab 시 포털 링크로 초점을 건네 키보드 순서를 복원한다 (PR #283 Codex P2) */
  const handleTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Tab" && open) {
      if (!e.shiftKey) {
        const link = popRef.current?.querySelector<HTMLElement>("a[href]");
        if (link) {
          e.preventDefault();
          link.focus();
        } else {
          setPos(null);
        }
      } else {
        setPos(null);
      }
    }
  };

  /** 포털 링크에서 Tab/Shift+Tab 시 트리거 다음/트리거로 초점을 연결한다 */
  const handlePopoverKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey) {
        btnRef.current?.focus();
      } else {
        focusNextFromTrigger();
      }
    }
  };

  return (
    <span
      ref={wrapRef}
      // 카드는 body 로 나가 있어 스크린 리더의 읽기 순서에서 용어와 떨어진다 (PR #283 Codex P2).
      // aria-owns 로 용어 바로 뒤에 되돌려 놓고, 버튼의 aria-describedby 로 내용을 읽어 준다.
      aria-owns={open ? popId : undefined}
      style={{ position: "relative", display: "inline-block" }}
      onBlur={handleBlur}
    >
      <button
        ref={btnRef}
        type="button"
        className="term-trigger"
        aria-expanded={open}
        aria-describedby={open ? popId : undefined}
        onClick={() => (open ? setPos(null) : openPopover())}
        onKeyDown={handleTriggerKeyDown}
      >
        {children ?? t.term}
      </button>
      {pos &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            ref={popRef}
            id={popId}
            role="note"
            onBlur={handleBlur}
            onKeyDown={handlePopoverKeyDown}
            style={{
              position: "fixed",
              top: pos.top,
              bottom: pos.bottom,
              transform: pos.sheet ? "translateY(-50%)" : undefined,
              left: pos.left,
              zIndex: 30, // 앱바(40) 아래, 본문 카드 위
              display: "block",
              width: pos.width,
              maxHeight: pos.room,
              overflowY: "auto",
              boxSizing: "border-box",
              background: `var(--popover-bg, ${C.card})`,
              color: C.ink,
              border: `1px solid var(--popover-border, ${C.line})`,
              borderRadius: 10,
              boxShadow: "0 6px 20px rgba(0, 0, 0, 0.24)",
              padding: "10px 12px",
              // 트리거가 b/굵은 표 셀 안에 있어도 팝오버는 본문 톤을 유지한다
              fontSize: "0.82rem",
              fontWeight: 400,
              lineHeight: 1.65,
              textAlign: "left",
              whiteSpace: "normal",
            }}
          >
            <span style={{ display: "block", fontWeight: 700 }}>
              {t.term}
              {t.full && (
                <span style={{ marginLeft: 6, fontWeight: 400, fontSize: "0.78rem", color: C.inkSoft }}>
                  {t.full}
                </span>
              )}
            </span>
            <span style={{ display: "block", margin: t.detail ? "4px 0 8px" : "4px 0 0" }}>{t.short}</span>
            {/* 링크는 detail 이 있는 용어에만 — 팝오버가 이미 term·full·short 전부를 보여주므로,
                detail 없는 항목은 용어집이 더 줄 게 없어 "자세히"가 과대 약속이 된다 (실기기 검수
                피드백). detail 이 채워지면(#215) 링크가 자동으로 살아난다.
                next/link 가 아니라 일반 a — Link 클라이언트 전환은 hash 만 바꾸고 브라우저의
                :target 상태를 갱신하지 않아, /glossary 의 대상 항목 하이라이트(#192,
                .glossary-item:target)가 켜지지 않는다. 실제 내비게이션이어야 :target 이 계산된다. */}
            {t.detail && (
              <a
                href={`/glossary#${t.id}`}
                style={{
                  // 카드가 색 고정이므로 링크색도 고정 팔레트(C.blue) — var(--accent)는 다크에서 안 읽힌다
                  color: C.blue,
                  fontSize: "0.78rem",
                  textDecoration: "underline",
                  textUnderlineOffset: 3,
                }}
              >
                용어집에서 자세히 →
              </a>
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}

/**
 * 본문 약어 힌트 (#259) — 트리거에 커서를 올리거나(마우스) 탭하면(터치) 풀이름 + 한 줄
 * 설명이 뜬다. 대상은 "RW Allow" 처럼 **그 자리에서만 쓰는 약식 표기**다 — 용어집 표제어는
 * Term 이 맡으므로 여기 쓰지 않는다.
 *
 * Term 과 별개 구현인 이유는 여는 방식이다: 이 힌트는 호버·초점으로도 열리므로 카드가 DOM 상
 * 래퍼의 자손이어야 한다(아래 onPointerEnter 주석). 그래서 포털 없이 fixed 로만
 * 띄워 조상 overflow 를 벗어난다 — 대신 fixed 는 스크롤을 따라오지 못하므로 스크롤·리사이즈
 * 에 닫는다(표의 가로 스크롤도 capture 로 잡는다). Term 과 같은 이유로 배치 계산은 열기 전에
 * 끝낸다 (#250 모바일 축소).
 *
 * 위아래 뒤집기를 한다 (PR #260 Codex P2). 카드는 fixed 인 데다 스크롤이 곧 닫기라 뷰포트
 * 아래로 삐져나간 글자는 **영영 읽을 방법이 없다**. 뒤집기 판정에 측정은 쓰지 않는다
 * — 위아래 여유 공간만 비교해 좁은 쪽을 피하고, 위로 뒤집을 때는 top 이 아니라 bottom 을
 * 앵커로 잡아 카드가 위로 자라게 한다(높이를 몰라도 아래로 넘칠 일이 없다).
 *
 * 위아래 둘 다 `MIN_CARD` 에 못 미치는 뷰포트(가로 모드 + 강한 확대 등)에서는 트리거 앵커를
 * 버린다 (#261) — 어느 쪽에 붙여도 카드가 수십 px 로 찌그러져 못 읽기 때문이다. 대신 유효
 * 뷰포트(sticky 앱바 아래) 세로 중앙에 그 높이 전체를 쓰는 시트로 띄운다. 그래도 넘치면(카드
 * 자연 높이 > 유효 뷰포트) 카드가 스스로 스크롤되고, 그때만 카드가 Tab 초점을 받아 키보드로도
 * 굴릴 수 있다.
 */
export function Abbr({ full, note, children }: { full: string; note: string; children: ReactNode }) {
  // 뷰포트 기준 배치(px) — 열 때 한 번 계산한다. null = 닫힘.
  // 세로는 mode 가 정한다 — below = top 앵커(아래로 펼침), above = bottom 앵커(위로 펼침),
  // sheet = 유효 뷰포트 세로 중앙(#261, top 이 중심선).
  // room = 카드 바깥 span 이 쓸 수 있는 높이 상한.
  type Pos = { mode: "below" | "above" | "sheet"; top?: number; bottom?: number; left: number; width: number; room: number };
  const [pos, setPos] = useState<Pos | null>(null);
  const open = pos !== null;
  const wrapRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);
  // 카드가 room 을 넘쳐 스스로 스크롤되는가 — 그때만 카드가 Tab 초점을 받는다 (#261).
  const [scrollable, setScrollable] = useState(false);
  const hintId = useId();

  // 가로: 트리거 왼쪽 정렬을 기본으로, 본문 컬럼(main) 밖으로 나가는 만큼만 밀어 넣는다.
  // 세로: 아래를 기본으로 하되, 아래 여유가 카드 하나 들어갈 만큼도 안 되고 위가 더 넓으면
  //       위로 뒤집는다. 카드 높이는 재지 않는다 — 위로 뒤집을 때 bottom 앵커를 쓰므로
  //       높이를 몰라도 아래로 넘치지 않는다. 고른 쪽마저 MIN_CARD 에 못 미치면 시트로 간다.
  const openHint = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const col = wrap.closest("main") ?? document.documentElement;
    const pad = 8;
    const r = wrap.getBoundingClientRect();
    const colRect = col.getBoundingClientRect();
    const vh = document.documentElement.clientHeight;
    const width = Math.min(300, colRect.width - pad * 2);
    const left = Math.max(colRect.left + pad, Math.min(r.left, colRect.right - pad - width));

    // 위쪽 끝은 뷰포트 꼭대기가 아니라 sticky 앱바의 아래선이다 (#261) — 앱바(z-index 40)가
    // 카드(30)를 덮으므로, 그 아래만 카드가 실제로 보이는 "유효 뷰포트"다.
    const barBottom = Math.max(0, document.querySelector(".app-bar")?.getBoundingClientRect().bottom ?? 0);
    const below = vh - r.bottom - pad;
    const above = r.top - barBottom - pad;
    const flip = below < CARD_ROOM && above > below;
    // 고른 쪽의 실제 여유를 그대로 상한으로 준다 (PR #260 Codex 라운드 2) — 뒤집기는 "더 넓은
    // 쪽"을 고를 뿐이라 양쪽 다 좁으면 여전히 넘칠 수 있다. 넘칠 땐 카드가 스스로 스크롤되고,
    // 안 넘치면 이 값은 아무것도 하지 않는다.
    const room = flip ? above : below;
    // 고른 쪽이 MIN_CARD 에 못 미친다 = 위아래 둘 다 못 미친다 (뒤집지 않은 경우는 아래가
    // CARD_ROOM 이상이거나 위보다 넓은 경우뿐이다). 트리거에 붙이기를 포기하고 시트로 (#261).
    // 시트는 유효 뷰포트(앱바 아래 ~ 화면 바닥) 전체를 상한으로 쓰고, 그 가운데에 세운다.
    if (room < MIN_CARD) {
      const avail = Math.max(0, vh - barBottom - pad * 2);
      return setPos({ mode: "sheet", top: barBottom + pad + avail / 2, left, width, room: avail });
    }
    return setPos(
      flip
        ? { mode: "above", bottom: vh - r.top, left, width, room }
        : { mode: "below", top: r.bottom, left, width, room },
    );
  };

  // 카드가 넘치는지는 그려 본 뒤에만 안다 — 페인트 전에 재서 tabIndex 를 붙인다.
  useLayoutEffect(() => {
    const card = cardRef.current;
    setScrollable(!!card && card.scrollHeight > card.clientHeight);
  }, [pos]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setPos(null);
    };
    // 초점은 원칙적으로 건드리지 않는다 (PR #260 Codex P2) — 호버로 열린 카드는 트리거가
    // 초점을 갖고 있지 않으므로, 되돌리면 사용자가 조작 중이던 컨트롤에서 초점을 빼앗는다.
    // 예외는 초점이 넘친 카드 안에 있을 때뿐이다 (#261) — 카드가 사라지면 초점이 body 로
    // 떨어지므로 트리거로 되돌린다.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (cardRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      setPos(null);
    };
    const onShift = () => setPos(null);
    // 카드가 넘쳐 스스로 스크롤될 때, 그 스크롤까지 닫기로 읽으면 넘친 글자를 읽을 방법이
    // 다시 없어진다 (PR #260 Codex 라운드 2) — 카드 안에서 난 스크롤만 걸러낸다.
    const onScroll = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) setPos(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onShift);
    // capture — 표 래퍼의 가로 스크롤처럼 버블링하지 않는 스크롤도 잡아야 한다
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onShift);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  return (
    <span
      ref={wrapRef}
      style={{ position: "relative", display: "inline-block" }}
      // 마우스는 올리면 열리고 벗어나면 닫힌다. 터치·펜은 hover 가 없으므로 탭(click)이
      // 토글이다 — pointerType 으로 갈라 두 입력이 서로를 방해하지 않게 한다.
      //
      // 핸들러가 트리거가 아니라 **래퍼**에 붙는 이유 (PR #260 Codex P2): 카드는 fixed 여도
      // DOM 상으로는 래퍼의 자손이라, 여기 걸면 카드로 들어가도 pointerleave 가 뜨지 않는다.
      // 그래서 확대된 설명을 마우스로 좇아가 읽을 수 있다 — 저시력 사용자에게 그게 요점이다.
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !open) openHint();
      }}
      // 초점이 아직 안에 있으면 닫지 않는다 (PR #260 Codex 라운드 2) — 호버와 초점은 카드를
      // 띄우는 **독립된 이유**다. 키보드로 열어 둔 카드가 마우스가 스쳐 지나갔다는 이유로
      // 닫히면, 키보드·마우스를 섞어 쓰는 사용자는 설명을 잃는다.
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        if (wrapRef.current?.contains(document.activeElement)) return;
        setPos(null);
      }}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (to && !wrapRef.current?.contains(to)) setPos(null);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="term-trigger"
        aria-expanded={open}
        aria-describedby={open ? hintId : undefined}
        // 키보드 초점에서만 연다 — 탭·클릭으로 들어온 초점에도 열면 뒤이어 오는 click 이
        // 토글로 곧장 닫아 버려(focus → click 순서) 터치에서 아무 일도 안 일어난다.
        onFocus={(e) => {
          if (!open && e.currentTarget.matches(":focus-visible")) openHint();
        }}
        onClick={() => (open ? setPos(null) : openHint())}
      >
        {children}
      </button>
      {pos && (
        // 바깥 span 은 자리만 잡는다. 트리거와 카드 사이의 6px 틈을 **투명 패딩으로** 가져가는
        // 것이 요점이다 (PR #260 Codex P2) — margin 으로 띄우면 그 틈이 래퍼 밖이라 마우스가
        // 카드로 건너가는 도중 pointerleave 가 떠 카드가 사라진다. 시트는 트리거에 붙지 않으므로
        // 틈도 패딩도 없다 — 세로 중앙 정렬만 transform 으로 한다(높이를 재지 않아도 된다).
        <span
          id={hintId}
          role="tooltip"
          style={{
            position: "fixed",
            ...(pos.mode === "sheet"
              ? { top: pos.top, transform: "translateY(-50%)" }
              : { top: pos.top, bottom: pos.bottom, [pos.mode === "above" ? "paddingBottom" : "paddingTop"]: 6 }),
            left: pos.left,
            zIndex: 30,
            display: "block",
            width: pos.width,
            boxSizing: "border-box",
            maxHeight: pos.room,
          }}
        >
          <span
            ref={cardRef}
            // 넘쳤을 때만 초점을 받는다 (#261) — 초점 없는 스크롤 영역은 Tab 사용자가 굴릴 수
            // 없다(화살표·PageDown 이 페이지를 굴려 카드가 닫힌다). 안 넘치면 Tab 순서에
            // 끼어들 이유가 없다. 카드는 DOM 상 래퍼의 자손이라 트리거 → 카드로 옮겨 가도
            // 래퍼의 onBlur 가 닫지 않고, 카드 안 스크롤은 onScroll 이 걸러낸다.
            tabIndex={scrollable ? 0 : undefined}
            style={{
              display: "block",
              // 여유를 넘기면 카드가 스스로 스크롤된다 — 바깥 span 의 패딩 6px(시트는 0)을 뺀
              // 만큼이 실제로 쓸 수 있는 높이다. touch 도 함께 허용해 폰에서도 굴릴 수 있게 한다.
              maxHeight: pos.mode === "sheet" ? pos.room : pos.room - 6,
              overflowY: "auto",
              overscrollBehavior: "contain",
              touchAction: "pan-y",
              background: C.card,
              color: C.ink,
              border: `1px solid ${C.line}`,
              borderRadius: 10,
              boxShadow: "0 6px 20px rgba(23, 30, 38, 0.16)",
              padding: "10px 12px",
              // 트리거가 굵은 표 셀 안에 있어도 카드는 본문 톤을 유지한다
              fontSize: "0.82rem",
              fontWeight: 400,
              lineHeight: 1.65,
              textAlign: "left",
              whiteSpace: "normal",
            }}
          >
            <span style={{ display: "block", fontWeight: 700 }}>{full}</span>
            <span style={{ display: "block", marginTop: 4 }}>{note}</span>
          </span>
        </span>
      )}
    </span>
  );
}

/** 셀프 퀴즈 문항 — 질문을 보고 스스로 답을 생성한 뒤 정답과 대조한다. */
export interface SelfQuizItem {
  // 진도 저장의 안정 식별자 (#231) — content/schema.ts 의 SelfQuizEntry.slug 가 정본이다.
  slug: string;
  q: string;
  a: string;
  // 판정형(#150) — 값 = 정답 판정. 있으면 "답 확인하기" 대신 예/아니오 확답 게이트로 렌더.
  yn?: "예" | "아니오";
}

/**
 * 셀프 퀴즈 위젯 — 원본 lambda-dva-study.jsx ChQuiz 이식(#82). 상호작용 로직은 원본 유지:
 * 답 생성 게이트(정답을 열기 전에 스스로 답하기) → 정답 공개 → 맞음/틀림 자기채점 →
 * 점수 → 다시 풀기. 원본은 챕터 말미 10문항 일괄 덱이었으나 여기서는 해당 설명이 있는
 * 섹션 하단의 1~3문항 소형 덱으로 분산 배치(#82 사용자 결정) — 소형 덱에서 어색한 점수
 * UI만 조정: 결과 화면은 %(80% 기준) 대신 맞은 개수, 1문항 덱은 진행 헤더·진행바 생략.
 *
 * 채점 결과는 화면 상태(`score`)와 진도 저장소 양쪽에 남는다 (#231). `chapterId` 가 필수 prop
 * 인 이유가 그것이다 — 문항은 자기가 어느 챕터 것인지 모르는데(`SelfQuizEntry` 에 챕터가 없다)
 * 전역 문항 키는 챕터를 앞에 붙여야 만들어진다. 위젯을 쓰는 곳은 섹션 페이지 하나뿐이므로
 * optional 로 둘 이유가 없고, optional 이면 새 호출부가 조용히 기록을 빠뜨린다.
 */
export function SelfQuiz({ items, chapterId }: { items: SelfQuizItem[]; chapterId: string }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState({ o: 0, x: 0 });
  const [done, setDone] = useState(false);
  // 판정형(#150) 전용 — 클릭한 예/아니오가 정답 판정과 일치했는지. 서술형 문항에서는 null.
  const [verdict, setVerdict] = useState<boolean | null>(null);

  const next = () => {
    if (i + 1 >= items.length) setDone(true);
    else {
      setI(i + 1);
      setOpen(false);
      setVerdict(null);
    }
  };
  // 서술형 문항의 자기채점. 판정형은 아래 judge 가 따로 기록한다 — 한 문항이 두 경로를
  // 거치는 일은 없다(판정형은 자기채점 버튼 자체가 렌더되지 않는다). "다시 풀기"로 같은
  // 문항을 또 풀면 새 시도로 누적되는 것이 맞다 (applyAttempt 기본 동작).
  const grade = (ok: boolean) => {
    recordSelfQuizAttempt(chapterId, items[i], ok);
    setScore((s) => ({ o: s.o + (ok ? 1 : 0), x: s.x + (ok ? 0 : 1) }));
    next();
  };
  const reset = () => {
    setI(0);
    setOpen(false);
    setScore({ o: 0, x: 0 });
    setDone(false);
    setVerdict(null);
  };

  const multi = items.length > 1;

  if (done) {
    const allCorrect = score.o === items.length;
    return (
      <SimFrame icon="✍️" title="셀프 퀴즈 — 결과">
        <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
          <div
            style={{
              fontFamily: MONO,
              fontSize: "2.2rem",
              fontWeight: 700,
              color: allCorrect ? C.teal : C.amberText,
            }}
          >
            {score.o} / {items.length}
          </div>
          <div style={{ fontSize: "0.85rem", color: C.inkSoft, margin: "4px 0 12px" }}>
            맞음 {score.o} · 틀림 {score.x}
          </div>
          <p style={{ maxWidth: 480, margin: "0 auto 14px", fontSize: "0.9rem", lineHeight: 1.7, color: C.inkSoft }}>
            {allCorrect
              ? "훌륭합니다. 이제 간격을 두고 반복하세요 — 내일, 3일 후, 일주일 후에 이 퀴즈만 다시 풀면 장기기억으로 굳어집니다(간격반복)."
              : "틀린 문항은 위 본문·도식을 다시 보고, 몇 시간 뒤 퀴즈만 재시도하세요. 틀린 직후의 재학습이 가장 효율이 높습니다."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="widget-btn"
            style={{ ...fillBtn(C.ink, C.inkSoft), padding: "10px 20px" }}
          >
            다시 풀기
          </button>
        </div>
      </SimFrame>
    );
  }

  const cur = items[i];
  // 판정형(#150): 예/아니오 클릭 = 확답이자 정답 공개이자 채점. 자기채점 단계를 두지
  // 않는 건 한 문항에 채점 탭이 두 번 생기기 때문(2026-07-28 결정 변경 — #150 코멘트).
  // 근거·수치는 공개된 정답으로 읽히고, 서술 인출의 깊이는 인출 카드 몫이다(#98 역할 분담).
  const judge = (choice: "예" | "아니오") => {
    const ok = choice === cur.yn;
    recordSelfQuizAttempt(chapterId, cur, ok);
    setVerdict(ok);
    setOpen(true);
    setScore((s) => ({ o: s.o + (ok ? 1 : 0), x: s.x + (ok ? 0 : 1) }));
  };
  return (
    <SimFrame icon="✍️" title="셀프 퀴즈 — 답을 열기 전에 소리 내어/글로 답하기">
      <p style={{ fontSize: "0.82rem", color: C.inkSoft, margin: "0 0 12px", lineHeight: 1.6 }}>
        보기를 고르는 게 아니라 스스로 답을 <b style={{ color: C.ink }}>생성</b>하는 것이 인출연습의
        핵심입니다. 답을 떠올린 뒤에만 정답을 여세요.
      </p>

      {multi && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 10,
              fontSize: "0.78rem",
              color: C.inkSoft,
            }}
          >
            <span style={{ fontFamily: MONO }}>
              Q {i + 1} / {items.length}
            </span>
            <span>
              맞음 <b style={{ color: C.teal }}>{score.o}</b> · 틀림{" "}
              <b style={{ color: C.red }}>{score.x}</b>
            </span>
          </div>
          <div style={{ height: 4, background: C.line, borderRadius: 99, marginBottom: 14 }}>
            <div
              style={{
                height: 4,
                width: `${(i / items.length) * 100}%`,
                background: C.amber,
                borderRadius: 99,
                transition: "width .3s",
              }}
            />
          </div>
        </>
      )}

      <div style={{ fontSize: "0.95rem", fontWeight: 700, lineHeight: 1.65, marginBottom: 14, color: C.ink }}>
        {cur.q}
      </div>

      {/* 채움색은 amber(#E8830C)가 아니라 한 단계 어두운 amberText(#9A5B06)다 — 흰 글자 기준
          2.73:1 로 AA 본문 기준(4.5:1)에 못 미쳤다(#149). 내려서 5.42:1. 글자를 어둡게 하는
          대신 배경을 내린 건, 채움+흰 글자라는 '1차 동작' 신호를 유지하기 위해서다. */}
      {!open ? (
        cur.yn ? (
          <div>
            <p style={{ fontSize: "0.78rem", color: C.inkSoft, margin: "0 0 8px", lineHeight: 1.6 }}>
              판정을 정해 누르세요 — 클릭과 동시에 정답이 열리고 채점됩니다.
            </p>
            {/* 확답 두 버튼은 자기채점 쌍과 같은 등가 아웃라인(#144)이되, 색은 둘 다 중립
                blue 다 — teal/red 를 쓰면 정오 신호가 새어 판정을 유도한다. */}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => judge("예")}
                className="widget-btn"
                style={{ ...outlineBtn(C.blue, C.blueSoft), flex: 1, padding: "10px" }}
              >
                예
              </button>
              <button
                type="button"
                onClick={() => judge("아니오")}
                className="widget-btn"
                style={{ ...outlineBtn(C.blue, C.blueSoft), flex: 1, padding: "10px" }}
              >
                아니오
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="widget-btn"
            style={{ ...fillBtn(C.amberText), padding: "10px 18px" }}
          >
            답 확인하기
          </button>
        )
      ) : (
        <div>
          {cur.yn && (
            <div style={{ fontSize: "0.85rem", fontWeight: 700, marginBottom: 8, color: verdict ? C.teal : C.red }}>
              {verdict ? "판정 정답 ✓ — 근거·수치까지 확인하고 넘어가세요." : `판정 오답 ✗ — 정답은 “${cur.yn}”. 근거를 확인하세요.`}
            </div>
          )}
          <div
            style={{
              background: C.tealSoft,
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: "0.88rem",
              lineHeight: 1.7,
              marginBottom: 12,
              color: C.ink,
            }}
          >
            {cur.a}
          </div>
          {cur.yn ? (
            // 판정형 — 클릭 시점에 이미 채점됐으므로 정오 무관하게 진행만 남는다.
            <button
              type="button"
              onClick={next}
              className="widget-btn"
              style={{ ...fillBtn(C.ink, C.inkSoft), padding: "10px 18px" }}
            >
              {i + 1 >= items.length ? "결과 보기" : "다음 문항"}
            </button>
          ) : (
            <div style={{ display: "flex", gap: 8 }}>
              {/* 자기채점 두 버튼은 같은 무게의 아웃라인이다 — 한쪽만 채우면 아직 누르지 않은
                  선택지가 이미 선택된 것처럼 읽힌다(#144). 색은 정답/오답 의미로만 남긴다. */}
              <button
                type="button"
                onClick={() => grade(true)}
                className="widget-btn"
                style={{ ...outlineBtn(C.teal, C.tealSoft), flex: 1, padding: "10px" }}
              >
                맞혔다 ✓
              </button>
              <button
                type="button"
                onClick={() => grade(false)}
                className="widget-btn"
                style={{ ...outlineBtn(C.red, C.redSoft), flex: 1, padding: "10px" }}
              >
                틀렸다 ✗
              </button>
            </div>
          )}
        </div>
      )}
    </SimFrame>
  );
}

/** 상호 참조 트리거의 글자 모양 — 예전 ui.tsx ChLink 의 링크 스타일 그대로다(본문 표기 불변). */
const CHLINK_TEXT: CSSProperties = {
  color: "var(--accent)",
  textDecoration: "underline",
  textUnderlineOffset: 3,
};

/**
 * 다른 챕터로의 인라인 상호 참조 (#248, 에픽 #246) — 탭하면 **이동 대신** 목적지를 화면 아래
 * 시트로 미리 보여 준다. 실제 사용처 대부분이 "거기로 가고 싶은" 자리가 아니라 "저기서
 * 다룬다"는 확인이기 때문이다(ch0-1 인트로의 IAM 안내, §02 의 역할·STS 참조 등). 진짜 갈
 * 의도를 위해 시트 안에 이동 버튼을 남긴다 — href·URL 규칙은 예전 ChLink 그대로다.
 * (규약이 금지하는 "자체 내비게이션"은 목차·페이저류 UI — 본문 속 개념 링크는 해당 없음.)
 *
 * `sec`를 주면 챕터 목차가 아니라 그 섹션 페이지를 가리킨다 (#230) — 링크 문구가 "ch0-1 §01"
 * 처럼 섹션을 가리키는데 목차로 떨어지면 약속과 도착지가 어긋난다. 값은 섹션 페이지 URL
 * 번호(1-based, 규약 v2)이지 섹션의 `num`이 아니다 — §00이 있는 챕터는 §01이 2번이다.
 * id·sec 은 리터럴이어야 한다 (validate-content CHLINK_* 가 목적지를 정적 대조한다).
 *
 * ui.tsx 가 아니라 여기 있는 이유: 상태를 갖는 순간 "use client" 경계 안쪽 물건이 된다
 * (interactive.tsx 머리말 규칙). 미리 보기 재료는 content/chapter-index.ts 의 얇은 색인이다.
 *
 * 왜 Term(#193) 같은 그 자리 팝오버가 아니라 화면 아래 고정 시트인가:
 *   · 상호 참조는 표 셀 안에도 있다(ch0-1 §02 자격 증명 표). absolute 팝오버는 Table 의
 *     overflow 에 잘린다 — Abbr(#259)이 fixed 로 빠져나간 것과 같은 제약이다.
 *   · 뷰포트에 고정되면 열 때 위치를 재는 코드 자체가 없어 #250(모바일 화면 축소)을 원천적으로
 *     피한다. 트리거를 기준으로 잡지 않으므로 Abbr 과 달리 스크롤·리사이즈에 닫을 이유도 없다.
 * 닫기 규칙은 Term 과 같다: 바깥 pointerdown · Escape · 초점 이탈. 초점은 Term 보다 한 발
 * 더 간다 — 열면 시트로 들어가고 닫으면 트리거로 돌아온다 (시트가 트리거에서 멀기 때문).
 */
export function ChLink({ id, sec, children }: { id: string; sec?: number; children: ReactNode }) {
  const chapter = chapterPreview(id);
  const section = sec === undefined ? undefined : chapter?.sections[sec - 1];
  const href = sec === undefined ? `/chapters/${id}` : `/chapters/${id}/${sec}`;
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);

  // 닫기는 한 곳으로 모은다: 초점이 **아직 시트 안에 있는 채로** 시트가 사라지면 초점이
  // body 로 유실되므로 그때만 트리거로 되돌린다. 초점 이탈로 닫히는 경우는 이미 초점이 밖으로
  // 옮겨간 뒤라(그 시점 activeElement 는 래퍼 밖이다) 남의 초점을 뺏지 않는다.
  const close = () => {
    if (wrapRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
    setOpen(false);
  };

  // 열리면 시트로 초점을 옮긴다 (PR #264 Codex P2). Term 은 카드가 트리거 바로 옆이라 초점을
  // 그대로 둬도 되지만, 이 시트는 화면 아래 멀리 뜬다 — 초점이 트리거에 남으면 스크린리더가
  // 새로 열린 맥락(제목·요약)을 읽지 않고, 다음 Tab 이 그 내용을 건너뛰어 버튼으로 직행한다.
  useEffect(() => {
    if (open) cardRef.current?.focus({ preventScroll: true });
  }, [open]);

  // dismiss 규칙과 근거는 Term 주석 참조 — 다른 점은 리사이즈에 닫지 않는다는 것뿐이다
  // (시트는 트리거가 아니라 뷰포트에 붙어 있어 낡을 배치 값이 없다).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    // relatedTarget 이 null 인 focusout(시트 여백 클릭 등)은 닫지 않는다 — 바깥 클릭은
    // pointerdown 이 맡고, 여기서 null 까지 닫으면 시트 본문을 만지는 순간 닫힌다 (Term 과 동일).
    const onFocusOut = (e: FocusEvent) => {
      const to = e.relatedTarget as Node | null;
      if (to && !wrapRef.current?.contains(to)) close();
    };
    const wrap = wrapRef.current;
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    wrap?.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      wrap?.removeEventListener("focusout", onFocusOut);
    };
    // close 는 ref 와 setOpen 만 만지므로 open 마다 다시 걸면 충분하다
  }, [open]);

  // 색인에 없는 목적지 — 검증기가 커밋 전에 잡지만, 런타임 방어로 예전 편도 링크로 떨어진다
  if (!chapter || (sec !== undefined && section === undefined)) {
    return (
      <Link href={href} style={CHLINK_TEXT}>
        {children}
      </Link>
    );
  }

  const heading = section ? `§${section.num} ${section.title}` : chapter.title;
  const summary = section ? section.sub : chapter.summary;

  return (
    // 시트를 문단(p) 안에 두므로 내부는 전부 span 이다 — div/p 를 쓰면 HTML 중첩 위반으로
    // hydration 이 흔들린다 (Term 과 같은 제약).
    <span ref={wrapRef} style={{ display: "inline" }}>
      <a
        ref={triggerRef}
        href={href}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={CHLINK_TEXT}
        onClick={(e) => {
          // 새 탭·새 창으로 여는 관례적 조작(⌘/Ctrl·Shift·가운데 버튼)은 그대로 통과시킨다 —
          // 그 경우는 미리 보기가 아니라 "진짜 갈 의도"가 분명하다. href 를 남겨 둔 덕에
          // 하이드레이션 전 탭도 그냥 이동으로 동작한다.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        {children}
      </a>
      {open && (
        <span
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            // 앱바(40)·Abbr 카드(30)만이 아니라 서비스 워커 갱신 알림(.sw-update, 50)보다도 위다
            // (PR #264 Codex P2) — 둘 다 화면 아래 고정이라, 알림이 떠 있는 동안 시트를 열면
            // 이동·닫기 버튼이 가려져 눌리지 않는다. 시트는 곧 닫히는 일시적 UI라 그동안 알림이
            // 가려지는 편이 낫고, 알림을 탭하면 바깥 탭으로 시트가 닫혀 알림이 다시 드러난다.
            zIndex: 60,
            display: "block",
            padding: "0 12px calc(12px + env(safe-area-inset-bottom, 0px))",
            // 이 래퍼는 화면 아래를 가로로 꽉 채우므로, 카드(32rem)보다 넓은 화면에서는 좌우에
            // **투명한 띠**가 생긴다. 그 띠가 포인터를 받으면 두 가지가 동시에 망가진다 (PR
            // #264 Codex P2): 바깥 탭이 "시트 안 클릭"으로 판정돼 닫히지 않고, 띠 뒤의 본문
            // 컨트롤도 눌리지 않는다. 그래서 래퍼는 포인터를 통과시키고 카드만 되받는다.
            pointerEvents: "none",
          }}
        >
          <span
            ref={cardRef}
            role="dialog"
            aria-label={`${heading} 미리 보기`}
            tabIndex={-1}
            style={{
              display: "block",
              maxWidth: "32rem",
              margin: "0 auto",
              // 짧은 화면(가로 모드)·큰 글자에서 카드가 뷰포트보다 높아지면 위쪽 내용이 화면
              // 밖으로 밀려 **읽을 방법이 없어진다** — 페이지 스크롤로는 fixed 를 따라갈 수 없다.
              // 그래서 높이를 뷰포트에 묶고 넘치면 카드가 스스로 스크롤한다 (PR #264 Codex P2,
              // Abbr 이 같은 이유로 room 상한을 둔 것과 같은 처방).
              maxHeight: "min(70dvh, 26rem)",
              overflowY: "auto",
              overscrollBehavior: "contain",
              // 래퍼가 포인터를 통과시키므로(위 주석) 카드가 다시 받는다 — 시트 안 조작은 그대로다
              pointerEvents: "auto",
              background: C.card,
              color: C.ink,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              boxShadow: "0 -6px 24px rgba(23, 30, 38, 0.22)",
              padding: "14px 16px",
              // 트리거가 굵은 글씨·표 셀 안에 있어도 시트는 본문 톤을 유지한다
              fontSize: "0.85rem",
              fontWeight: 400,
              lineHeight: 1.65,
              textAlign: "left",
              whiteSpace: "normal",
            }}
          >
            {/* 챕터 id 만 MONO — 한글 구절까지 고정폭으로 두면 자간이 벌어져 라벨이 헐거워진다 */}
            <span style={{ display: "block", fontSize: "0.72rem", color: C.inkSoft }}>
              <span style={{ fontFamily: MONO }}>{chapter.id}</span>
              {` · ${section ? chapter.title : chapter.phase}`}
            </span>
            <span style={{ display: "block", fontWeight: 700, fontSize: "1rem", margin: "2px 0 4px" }}>
              {heading}
            </span>
            <span style={{ display: "block", color: C.inkSoft }}>{summary}</span>
            {!section && (
              <span style={{ display: "block", marginTop: 4, fontSize: "0.78rem", color: C.inkSoft }}>
                섹션 {chapter.sections.length}개
              </span>
            )}
            <span style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <Link
                href={href}
                className="widget-btn"
                style={{
                  ...fillBtn(C.blue),
                  display: "inline-block",
                  padding: "9px 16px",
                  textDecoration: "none",
                }}
                onClick={() => setOpen(false)}
              >
                {section ? "이 섹션으로 이동" : "이 챕터로 이동"} →
              </Link>
              <button
                type="button"
                className="widget-btn"
                style={{ ...outlineBtn(C.inkSoft, C.line), padding: "9px 16px" }}
                onClick={close}
              >
                닫기
              </button>
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
