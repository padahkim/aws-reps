/**
 * 일본어판 회귀 테스트 — 설계는 docs/design/ja-version.md.
 *
 * 고정하는 것 넷:
 *   1. 형식(TSX·TS·MDX·HTML·CSS)마다 글만 뽑히고, 코드는 자리표로 빠진다.
 *   2. 리포의 모든 소스를 뽑았다 그대로 끼우면 원본과 한 글자도 다르지 않고, 뽑히지 않은 한글이 없다.
 *   3. 번역할 수 없는 자리의 한글은 조용히 넘어가지 않고 던진다.
 *   4. 공개(live) 화면은 번역이 하나라도 비면 닫히고, 초안(draft)은 프로덕션에서 열리지 않는다.
 *
 * 실행: `npm run ja:test`. 하나라도 어긋나면 종료 코드 1.
 */
import { siteRoutes } from "../../lib/chapter-routes.ts";
import { lookup, openRoutes, readSources, status, type Source } from "./dict.ts";
import { HANGUL, keyOf, translate, unitsOf } from "./units.ts";

let failures = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== e) failures++;
  console.log(`${a === e ? "✓" : "✗"} ${label}${a === e ? "" : `\n    기대 ${e}\n    실제 ${a}`}`);
}
const keys = (file: string, src: string) => unitsOf(file, src).map((u) => keyOf(src, u));
const ja = (file: string, src: string, dict: Record<string, string>) => translate(src, unitsOf(file, src), (k) => dict[k]);
const throws = (f: () => unknown) => {
  try {
    f();
    return false;
  } catch {
    return true;
  }
};

console.log("── 글만 뽑고 코드는 자리표로 ──");
check("JSX 식", keys("a.tsx", "const a = <p>{n}문제 시작</p>;"), ["{1}문제 시작"]);
check("JSX 속성 있는 태그", keys("a.tsx", 'const a = <p>먼저 <b className="x">역할</b>을 <i>봐요</i></p>;'), ["먼저 <1>역할</1>을 <i>봐요</i>"]);
check("JSX 속성의 글", keys("a.tsx", 'const a = <a title="닫기">x</a>;'), ["닫기"]);
check("템플릿 문자열", keys("a.ts", "const a = `${d.toFixed(1)}일 뒤`;"), ["{1}일 뒤"]);
check("자리표 속의 글은 따로", keys("a.tsx", 'const a = <p>답은 {ok ? "허용" : "거부"}</p>;'), ["답은 {1}", "허용", "거부"]);
check("HTML 블록마다 한 조각", keys("a.html", "<h1>제목</h1><p>글 <b>굵게</b></p>"), ["제목", "글 <b>굵게</b>"]);
check("JS 안의 HTML 조각", keys("a.js", `var a = '<p class="l">' + n + '일째 근무</p>';`), ["일째 근무"]);
check("MDX 문단과 컴포넌트", keys("a.mdx", '첫 <Term k="x">말</Term>이에요\n\n<Note>둘째</Note>'), ["첫 <1>말</1>이에요", "<Note>둘째</Note>"]);
check("MDX export", keys("a.mdx", 'export const a = ["가", "나"];\n\n본문'), ["가", "나", "본문"]);
check("CSS content", keys("a.css", '/* 주석 */ a::after{content:"끝"}'), ["끝"]);
check("주석과 개발자용 오류는 뺀다", keys("a.ts", '// 주석\nif (x) throw new Error("없음");'), []);

console.log("── 프로그램이 비교하는 말 ──");
const logic = (src: string) => unitsOf("a.ts", src).map((u) => u.logic);
check("=== 와 객체 키와 정규식", logic('const a = { "예": 1 }; if (b === "예" || /예/.test(b)) c("예");'), [true, true, true, false]);

console.log("── 끼우기 ──");
check("자리표 순서를 바꿔도 코드는 그대로", ja("a.tsx", "const a = <p>{all}문제 중 {n}번째</p>;", { "{1}문제 중 {2}번째": "{2} 問目 / {1} 問" }), "const a = <p>{n} 問目 / {all} 問</p>;");
check("번역이 없으면 원문 그대로", ja("a.ts", 'const a = "글";', {}), 'const a = "글";');
check("바깥만 번역해도 안쪽이 산다", ja("a.tsx", 'const a = <p>답은 {ok ? "허용" : x}</p>;', { "답은 {1}": "答えは {1}", 허용: "許可" }), 'const a = <p>答えは {ok ? "許可" : x}</p>;');

console.log("── 번역할 수 없는 자리는 던진다 ──");
check("변수 이름", throws(() => unitsOf("a.ts", "const 이름 = 1;")), true);
check("따옴표 없는 객체 키", throws(() => unitsOf("a.ts", "const a = { 예: 1 };")), true);
check("CSS 선택자", throws(() => unitsOf("a.css", ".이름{color:red}")), true);

console.log("── 리포 전체 ──");
const all = readSources();
const same = all.filter((s) => translate(s.text, s.units, () => undefined) !== s.text).map((s) => s.file);
check("뽑았다 그대로 끼우면 원본과 같다", same, []);
// 모든 조각을 지운 소스에는 주석과 개발자용 오류에만 한글이 남아야 한다 → 그 소스를 다시 뽑으면 0 개
const missed = all.filter((s) => {
  const blank = translate(s.text, s.units, (k) => (HANGUL.test(k) ? k.replace(/[가-힣]/g, "x") : k));
  return unitsOf(s.file, blank).length > 0;
});
check("뽑히지 않은 한글이 없다", missed.map((s) => s.file), []);

console.log("── 공개 문 ──");
const routes = siteRoutes();
const lab = (text: string): Source => {
  const file = "content/labs/saa-02-gate/app.js";
  const units = unitsOf(file, text);
  return { file, unit: "saa-02", text, units, keys: units.map((u) => keyOf(text, u)) };
};
const done = [lab('var a = "근무표";')];
const gap = [lab('var a = "근무표를 고쳤어요";')];
check("시험에 쓰는 번역이 사전에 있다", lookup("saa-02", "근무표") !== undefined, true);
const before = { ...status };
const at = (state: "draft" | "live", src: Source[], drafts: boolean) => {
  for (const u of Object.keys(status)) status[u] = state;
  return "/labs/saa-02-gate" in openRoutes(routes, src, drafts);
};
check("draft 는 프로덕션에서 닫힌다", at("draft", done, false), false);
check("draft 는 프리뷰에서 빠진 글이 있어도 열린다", at("draft", gap, true), true);
check("live 는 번역이 다 차면 열린다", at("live", done, false), true);
check("live 라도 원문이 바뀌어 번역이 비면 닫힌다", at("live", gap, false), false);
check("모르는 주소는 저절로 열리지 않는다", "/play" in openRoutes(["/play"], all, true), false);
// 공통 글과 한 섹션만 여는 첫 공개 구성. 미번역 섹션이나 통합 복습이 딸려 나오면 안 된다.
for (const u of Object.keys(status)) status[u] = "draft";
status["saa-02"] = "live";
const sample = ["/", "/glossary", "/labs/saa-02-gate", "/labs/saa-02-commute", "/labs/saa-review", "/chapters/ch0-1"];
check("app 초안이면 완성된 섹션도 열리지 않는다", openRoutes(sample, all, false), {});
status.app = "live";
check("홈, 용어집과 번역한 섹션만 열린다", Object.keys(openRoutes(sample, all, false)), sample.slice(0, 4));
const missing = [...all, ...gap];
check("실습의 한 문장이 바뀌어도 복습은 계속 열린다", Object.keys(openRoutes(sample, missing, false)), [
  "/", "/glossary", "/labs/saa-02-commute",
]);
Object.assign(status, before);

if (failures) {
  console.error(`\n✗ ${failures}건 실패`);
  process.exit(1);
}
console.log("\n✓ 일본어판 회귀 테스트 통과");
