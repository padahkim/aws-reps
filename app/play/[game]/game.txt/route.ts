import { readFileSync } from "node:fs";
import { join } from "node:path";
import { games } from "@/content/play";

/**
 * 게임 HTML 을 따로 내려받는 파일로 내보낸다 (`out/play/<id>/game.txt`).
 *
 * 화면 HTML 에 넣지 않는 이유: 넣으면 서비스 워커가 첫 방문 때 게임까지 미리 받는다.
 * `.html` 이 아닌 이유: 배포본은 `.html` 경로를 404 로 돌려준다 (lab-frame.tsx).
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return games.map((g) => ({ game: g.id }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  const html = readFileSync(join(process.cwd(), "content", "play", `${game}.html`), "utf8");
  return new Response(html, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
