// 일본어판 빌드 — prebuild 가 부른다. 결과는 public/ja/ 로 들어가 한국어 빌드와 함께 배포된다.
//
//   소스를 .ja/ 로 베끼며 글만 일본어로 바꾼다 → 거기서 next build (basePath "/ja")
//   → 열린 주소만 public/ja/ 로 옮기고, 나머지 주소에는 한국어판 안내를 둔다 → public/sw-ja.js
//
// 한국어 소스와 빌드는 이 스크립트를 모른다. 열린 주소가 없으면(지금의 프로덕션) 아무것도 만들지 않는다.
// 프리뷰와 JA_DRAFT=1 에서는 draft 단위도 연다.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { payloadPath, siteRoutes } from "../../lib/chapter-routes.ts";
import { ASSETS, buildSw, sourceHash } from "../gen-sw.ts";
import { HANGUL } from "./units.ts";
import { gaps, openRoutes, readSources, root, toJa } from "./dict.ts";

const work = join(root, ".ja");
const pub = join(root, "public");
const made = [join(pub, "ja"), join(pub, "ja.html"), join(pub, "ja.txt"), join(pub, "sw-ja.js"), join(work, "open.json")];
for (const p of made) rmSync(p, { recursive: true, force: true });

const all = readSources();
const routes = siteRoutes();
const open = openRoutes(routes, all, process.env.VERCEL_ENV === "preview" || process.env.JA_DRAFT === "1");
if (Object.keys(open).length === 0) {
  console.log("일본어판: 열린 주소가 없어 만들지 않는다");
  process.exit(0);
}

/**
 * 글이 아니라 설정이라 사전에 둘 수 없는 것들. 원본이 바뀌어 자리를 못 찾으면 빌드를 세운다.
 * 앞의 셋은 모든 파일에, 나머지는 적힌 파일에만 건다.
 */
const EVERYWHERE: [RegExp, string][] = [
  [/<html lang="ko"/g, '<html lang="ja"'],
  [/word-break: ?keep-all/g, "word-break: normal; line-break: strict"], // 일본어는 띄어쓰기가 없어 keep-all 이면 줄이 안 꺾인다
  [/(["'])Apple SD Gothic Neo\1(, ?\1Noto Sans KR\1)?/g, "$1Hiragino Sans$1, $1Noto Sans JP$1"],
];
const IN_FILE: [string, string, string][] = [
  ["app/manifest.ts", 'lang: "ko"', 'lang: "ja"'],
  ["app/manifest.ts", 'start_url: "/"', 'start_url: "/ja"'],
  ["app/manifest.ts", 'scope: "/"', 'scope: "/ja"'],
  ["app/service-worker.tsx", '.register("/sw.js")', '.register("/sw-ja.js", { scope: "/ja" })'],
  ["app/glossary/page.tsx", 'Collator("ko")', 'Collator("ja")'],
  ["app/review/review-board.tsx", '"ko-KR"', '"ja-JP"'],
  // basePath 는 next/link 에만 붙는다. 주소를 직접 쓰는 곳은 여기서 맞춘다
  ["app/app-bar.tsx", "window.location.pathname !== seen", 'window.location.pathname.replace(/^\\/ja(?=\\/|$)/, "") !== seen'],
  ["content/chapters/interactive.tsx", "href={`/glossary#", "href={`/ja/glossary#"],
  ["content/chapters/interactive.tsx", "? `/chapters/${id}` : `/chapters/${id}/${sec}`", "? `/ja/chapters/${id}` : `/ja/chapters/${id}/${sec}`"],
];

for (const dir of ["app", "lib", "content"]) rmSync(join(work, dir), { recursive: true, force: true });
for (const s of all) {
  let text = toJa(s);
  for (const [from, to] of EVERYWHERE) text = text.replace(from, to);
  for (const [file, from, to] of IN_FILE) {
    if (file !== s.file) continue;
    if (text.split(from).length !== 2) throw new Error(`${file} 에서 \`${from}\` 을 정확히 한 번 찾지 못했습니다 — scripts/ja/build.ts 를 맞추세요`);
    text = text.replace(from, () => to);
  }
  mkdirSync(dirname(join(work, s.file)), { recursive: true });
  writeFileSync(join(work, s.file), text);
}
for (const f of ["next.config.ts", "tsconfig.json"]) cpSync(join(root, f), join(work, f));
writeFileSync(join(work, "package.json"), '{ "private": true, "type": "module" }\n');
writeFileSync(join(work, "open.json"), JSON.stringify(open));

execFileSync(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "build"], {
  cwd: work,
  stdio: "inherit",
  env: { ...process.env, SITE_LANG: "ja" },
});

// 열린 주소만 옮긴다. 정적 호스트에는 rewrite 가 없으므로 나머지 주소에는 안내 화면을 실제 파일로 둔다.
const out = join(work, "out");
const ja = (route: string) => "/ja" + (route === "/" ? "" : route);
const notice = (route: string) => `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>日本語版は準備中です</title><style>body{font:16px/1.8 "Hiragino Sans","Noto Sans JP",sans-serif;max-width:32rem;margin:20vh auto 0;padding:0 1.25rem;color-scheme:light dark}a{display:inline-block;margin:.5rem 1rem 0 0}</style><h1 style="font-size:1.3rem">このページの日本語版は準備中です</h1><p>韓国語版はご覧いただけます。学習の記録は両方の言語で共通です。</p><a href="${route}">韓国語版を開く</a>${route === "/" ? "" : '<a href="/ja">日本語のホームへ</a>'}</html>`;
for (const route of routes) {
  const name = route === "/" ? "index" : route.slice(1);
  const to = join(pub, "ja", name);
  mkdirSync(dirname(to), { recursive: true });
  if (!(route in open)) {
    writeFileSync(`${to}.html`, notice(route));
    continue;
  }
  for (const ext of [".html", ".txt"]) cpSync(join(out, name + ext), to + ext);
  if (route !== "/") cpSync(join(out, name), to, { recursive: true, filter: (p) => !p.endsWith(".html") && !/\/\d+\.txt$/.test(p) });
}
for (const f of ["_next", "manifest.webmanifest"]) cpSync(join(out, f), join(pub, "ja", f), { recursive: true });
// 홈으로 돌아가는 Next 링크가 요청하는 라우트 조각도 /ja 아래에 둔다.
for (const f of globSync("__next.*.txt", { cwd: out })) cpSync(join(out, f), join(pub, "ja", f));
// 홈의 주소는 /ja 다 — 한국어판의 /chapters/ch0-1 처럼 폴더 옆 파일로도 둔다
for (const ext of [".html", ".txt"]) cpSync(join(pub, "ja", "index" + ext), join(pub, "ja" + ext));

// 다 번역된 화면에 한글이 보이면 추출기가 놓친 글이다
const shared = all.filter((s) => s.unit === "app").reduce((n, s) => n + gaps(s).length, 0);
for (const [route, left] of Object.entries(open)) {
  if (left || shared) continue;
  const html = readFileSync(join(pub, ja(route) + ".html"), "utf8").replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|한국어/g, "");
  if (HANGUL.test(html)) throw new Error(`${ja(route)} 에 번역되지 않은 한글이 있습니다: ${/.{0,40}[가-힣].{0,40}/.exec(html)![0]}`);
}

const pages = Object.keys(open);
writeFileSync(
  join(pub, "sw-ja.js"),
  buildSw(readFileSync(join(root, "scripts", "sw.template.js"), "utf8"), {
    version: sourceHash({ ja: true }),
    routes: pages.map(ja),
    payloads: pages.map((r) => "/ja" + payloadPath(r)),
    assets: ASSETS.map((a) => (a.startsWith("/manifest") ? "/ja" + a : a)),
  }),
);
for (const p of pages) if (!existsSync(join(pub, "ja" + payloadPath(p)))) throw new Error(`일본어 페이로드가 없습니다: ${p}`);
console.log(`일본어판 생성 완료: 열린 주소 ${pages.length}개, 안내 화면 ${routes.length - pages.length}개`);
