"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { games, type GameDef } from "@/content/play";
import { openedFromPicker } from "./picker-state";

/** 게임 안의 `won()` 과 같은 표기 (content/play/from-zero.html). 저장값의 단위는 천 원이다. */
function won(n: number): string {
  const v = Math.floor(n) * 1000;
  if (v >= 1e8) return `${(v / 1e8).toFixed(1)}억 원`;
  if (v >= 1e4) return `${Math.floor(v / 1e4).toLocaleString("ko-KR")}만 원`;
  return `${v.toLocaleString("ko-KR")}원`;
}

/** 게임이 남긴 기록을 읽어 한 줄로 바꾼다. 쓰거나 지우지 않는다. */
function recordLine(game: GameDef): string {
  let r: Record<string, unknown> = {};
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(game.recordKey) ?? "{}");
    if (saved && typeof saved === "object") r = saved as Record<string, unknown>;
  } catch {
    /* 저장소가 막혔거나 값이 깨졌으면 기록이 없는 것으로 본다 */
  }
  if (game.id === "from-zero") {
    if (typeof r.money === "number" && r.money > 0) return `최고로 남긴 돈 ${won(r.money)}`;
    if (typeof r.far === "number" && r.far > 0) return `최고 기록 ${r.far.toLocaleString("ko-KR")}`;
  } else if (typeof r.name === "string" && r.name && typeof r.rank === "number") {
    return `${r.name}, 회사 순위 ${r.rank}위`;
  }
  return "아직 기록이 없어요";
}

export function GamePicker() {
  // 기록은 이 기기에만 있어서 마운트 뒤에 채운다
  const [records, setRecords] = useState<Record<string, string>>({});
  useEffect(() => {
    openedFromPicker.current = false;
    setRecords(Object.fromEntries(games.map((g) => [g.id, recordLine(g)])));
  }, []);

  return (
    <ul className="game-grid">
      {games.map((g) => (
        <li key={g.id}>
          <Link
            className="game-card"
            href={`/play/${g.id}`}
            prefetch={false}
            onClick={() => {
              openedFromPicker.current = true;
            }}
          >
            <img src={`/play/${g.id}.webp`} alt="" width={640} height={400} />
            <span className="game-card-body">
              <span className="game-card-pace">{g.pace}</span>
              <span className="game-card-title">{g.title}</span>
              <span className="game-card-desc">{g.summary}</span>
              <span className="game-card-record">{records[g.id] ?? "\u00a0"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
