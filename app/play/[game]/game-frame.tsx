"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LabFrame } from "@/app/labs/[lab]/lab-frame";
import { gameFile } from "@/content/play";
import { openedFromPicker } from "../picker-state";

/** 게임은 이 화면을 열었을 때 내려받는다. 한 번 받으면 서비스 워커가 담아 두어 사이트가 새로 배포될 때까지는 인터넷 없이도 열린다. */
export function GameFrame({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const shell = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(gameFile(id), { signal: ctrl.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then(setHtml)
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, [id, attempt]);

  // 게임 안의 "게임 고르기" 단추. 고르는 화면에서 왔으면 진짜 뒤로 가서 히스토리가 쌓이지 않게 한다.
  const toPicker = useCallback(() => {
    if (openedFromPicker.current) router.back();
    else router.push("/play");
  }, [router]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const frame = shell.current?.querySelector("iframe");
      if (frame && e.source === frame.contentWindow && e.data === "saa-home") toPicker();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [toPicker]);

  return (
    <div className="lab-shell" data-kind="play" ref={shell}>
      {html !== null ? (
        <div className="lab-scroll">
          <LabFrame html={html} title={title} />
        </div>
      ) : (
        <div className="play-wait" role="status">
          <h1>{title}</h1>
          {failed ? (
            <>
              <p>게임을 받지 못했어요. 인터넷에 연결한 뒤 다시 받아 주세요.</p>
              <button
                type="button"
                className="track-empty-cta"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                다시 받기
              </button>
            </>
          ) : (
            <p>게임을 불러오고 있어요…</p>
          )}
        </div>
      )}
    </div>
  );
}
