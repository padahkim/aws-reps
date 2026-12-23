"use client";

import { useEffect, useRef } from "react";

/**
 * 실습 iframe. `src` 가 아니라 `srcDoc` 인 이유: 배포본은 `.html` 경로를 404 로 돌려주고
 * dev 는 반대라, 정적 HTML 을 직접 가리키면 환경마다 깨진다. srcDoc 은 origin 을 물려받아
 * localStorage 도 그대로 동작한다.
 */
export function LabFrame({ html, title }: { html: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  // 원본은 열자마자 ← → 키가 먹었다. 하이드레이션 전에 로드가 끝날 수 있어 onLoad 와 둘 다 건다.
  const focus = () => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.contentWindow?.focus();
  };
  useEffect(focus, [html]);

  return <iframe ref={ref} className="lab-frame" srcDoc={html} title={title} onLoad={focus} />;
}
