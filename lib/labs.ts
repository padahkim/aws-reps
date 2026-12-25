/**
 * 실습 HTML 로더 — `content/labs/<id>/index.html` 에 옆 CSS·JS 를 끼워 한 덩어리로 만든다.
 * 그 문자열이 iframe 의 srcDoc 이 되므로 상대 경로가 하나라도 남으면 깨진다 → 빌드를 세운다.
 *
 * **서버 전용** (node:fs). 검증기(Node)도 직접 로드하므로 `@/` 별칭을 쓰지 않는다.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** 옆 파일 참조 두 가지 — 원본이 쓰는 형태만 받는다. 다른 모양은 아래 잔여 검사가 잡는다. */
const ASSET_TAG =
  /<link rel="stylesheet" href="([\w.-]+\.css)">|<script src="([\w.-]+\.js)"><\/script>/g;

export function inlineLabHtml(html: string, readAsset: (name: string) => string): string {
  // 한 번에 치환한다(끼워 넣은 JS 속 문자열을 다시 건드리지 않게). replacer 가 함수인 이유:
  // 문자열을 넘기면 코드 안의 `$&` 같은 패턴이 치환된다.
  const out = html.replace(ASSET_TAG, (_tag, css: string | undefined, js: string | undefined) => {
    const name = (css ?? js)!;
    const body = readAsset(name);
    const tag = css ? "style" : "script";
    if (body.toLowerCase().includes(`</${tag}`)) {
      throw new Error(`${name} 안에 </${tag} 가 있어 인라인할 수 없습니다.`);
    }
    return `<${tag}>\n${body}\n</${tag}>`;
  });
  assertSelfContained(out);
  return out;
}

/** 문서 밖 파일을 부르는 참조가 남았는지 본다. 바깥 링크는 `<a href="https://…">` 만 허용한다. */
function assertSelfContained(html: string) {
  for (const [, css] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const ref = /@import|url\(\s*["']?(?!#|data:)[^)]*\)/i.exec(css);
    if (ref) throw new Error(`CSS 가 문서 밖을 참조합니다: ${ref[0]}`);
  }
  // 스크립트·스타일 본문은 걷어내고 태그만 본다 (JS 템플릿 문자열의 href 는 참조가 아니다)
  const markup = html
    .replace(/(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/gi, "$1$3")
    .replace(/<!--[\s\S]*?-->/g, "");
  for (const [tag, name] of markup.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)) {
    for (const [, , value] of tag.matchAll(/\s(src|href)\s*=\s*["']?([^"'\s>]*)/gi)) {
      if (value.startsWith("#") || value.startsWith("data:")) continue;
      if (name.toLowerCase() === "a" && value.startsWith("https://")) continue;
      throw new Error(`인라인되지 않은 참조: ${tag}`);
    }
  }
}

export function loadLabHtml(id: string): string {
  const dir = join(process.cwd(), "content", "labs", id);
  const read = (name: string) => readFileSync(join(dir, name), "utf8");
  return inlineLabHtml(read("index.html"), read);
}
