import Link from "next/link";
import { games } from "@/content/play";

/**
 * 홈의 놀기방 입구 (`/play`). 공부 시작 단추와 겨루지 않도록 한 줄 높이, 회색 테두리로만 둔다.
 * `prefetch={false}` — 홈을 열 때 놀기방 쪽은 아무것도 내려받지 않는다.
 */
export function PlayStrip() {
  return (
    <Link href="/play" prefetch={false} className="play-strip">
      <img src="/play/thumb.webp" alt="" width={40} height={40} />
      <span className="play-strip-text">
        <span className="play-strip-title">놀기방</span>
        <span className="play-strip-sub">쉬어 갈 때 하는 게임 {games.length}개</span>
      </span>
      <span aria-hidden className="play-strip-go">
        ›
      </span>
    </Link>
  );
}
