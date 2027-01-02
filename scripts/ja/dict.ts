// 일본어 사전 — 어느 파일이 어느 단위이고, 그 단위의 번역이 얼마나 찼고, 번역이 안전한가.
//
//   i18n/units.json    단위마다 "draft"(프리뷰만) | "live"(공개). 적지 않은 단위는 일본어판이 없다
//   i18n/ja/app.json   공통 사전 { "한국어": "日本語" } — 화면 문구, 용어집, 제목 목록
//   i18n/ja/<단위>.json 그 단위에서만 쓰는 사전. 공통 사전보다 먼저 본다
//   i18n/ja/terms.json  용어표 { "역할": { "ja": ["ロール"], "source": "공식 문서 URL" } }
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { registry } from "../../content/registry.ts";
import { mixedScopeChapterIds } from "../../content/tracks.ts";
import { HANGUL, keyOf, translate, unitsOf, type Unit } from "./units.ts";

export const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const json = <T>(path: string): T => JSON.parse(readFileSync(join(root, path), "utf8"));
type Dict = Record<string, string>;

/** 일본어판을 지을 때 베끼는 소스. 테스트, 문항 원본 JSON, 날것 원본은 앱에 들어가지 않는다. */
export const sources = globSync(["app/**/*.*", "lib/**/*.*", "content/**/*.*", "mdx-components.tsx"], { cwd: root })
  .filter((f) => !/^app\/(_source|%5Fsource)\/|\.test\.ts$|^content\/drills-src\/|^content\/[^/]+\.(jsx|html)$|\.md$/.test(f))
  .filter((f) => statSync(join(root, f)).isFile()) // 라우트 폴더 이름에도 점이 들어간다 (game.txt/route.ts)
  .sort();

/** 단위 = 함께 공개되는 묶음. DVA 는 챕터, SAA 는 섹션, 나머지는 전부 공통("app"). */
export function unitOfFile(file: string): string {
  return (
    /^content\/chapters\/(ch\d+-\d+)\//.exec(file)?.[1] ??
    /^(?:content\/(?:labs|reviews|cards)\/|app\/labs\/\[lab\]\/figs-)(saa-\d+)/.exec(file)?.[1] ??
    "app"
  );
}

export interface Source {
  file: string;
  unit: string;
  text: string;
  units: Unit[];
  keys: string[];
}

export function readSources(): Source[] {
  return sources.map((file) => {
    const text = readFileSync(join(root, file), "utf8");
    try {
      const units = unitsOf(file, text);
      return { file, unit: unitOfFile(file), text, units, keys: units.map((u) => keyOf(text, u)) };
    } catch (err) {
      throw new Error(`${file}: ${(err as Error).message}`);
    }
  });
}

export const status = json<Record<string, "draft" | "live">>("i18n/units.json");
const dicts = Object.fromEntries(
  Object.keys(status).map((u) => {
    const path = `i18n/ja/${u}.json`;
    return [u, existsSync(join(root, path)) ? json<Dict>(path) : {}];
  }),
);
const terms = json<Record<string, { ja: string[]; source: string }>>("i18n/ja/terms.json");

export const lookup = (unit: string, key: string): string | undefined => dicts[unit]?.[key] ?? dicts.app?.[key];
export const toJa = (s: Source) => translate(s.text, s.units, (key) => lookup(s.unit, key));
/** 아직 번역이 없는 글 */
export const gaps = (s: Source) => [...new Set(s.keys)].filter((k) => lookup(s.unit, k) === undefined);

/**
 * 이 주소의 화면에 나오는 글이 든 파일들 (공통 파일은 뺀다). 모르는 주소면 undefined — 일본어판을 열지 않는다.
 * 챕터 섹션은 제 본문만 본다 — 옆 섹션을 고쳤다고 이 화면까지 내려가지 않게.
 */
export function filesOf(route: string, all: Source[]): Source[] | undefined {
  const [, chapter, section] = /^\/chapters\/([^/]+)(?:\/(\d+))?$/.exec(route) ?? [];
  if (chapter) {
    const { sections } = registry.find((e) => e.data.chapterMeta.id === chapter)!.data;
    // 마무리 세션은 앞 챕터의 문항도 섞어 낸다
    if (Number(section) > sections.length) return all.filter((s) => mixedScopeChapterIds(chapter).includes(s.unit));
    const sec = sections[Number(section) - 1];
    return all.filter((s) => s.unit === chapter && (!/\/sections\//.test(s.file) || s.file.endsWith(`/${sec?.num}.mdx`)));
  }
  const lab = /^\/labs\/((saa-\d+)-.+)$/.exec(route);
  if (lab) {
    const own = all.filter((s) => s.file.startsWith(`content/labs/${lab[1]}/`));
    return own.length ? own : all.filter((s) => s.unit === lab[2] && !s.file.startsWith("content/labs/"));
  }
  // 여러 단위를 섞어 내는 두 화면은 모든 단위가 있어야 열린다
  if (route === "/review") return all.filter((s) => s.unit.startsWith("ch"));
  if (route === "/labs/saa-review") return all.filter((s) => s.unit.startsWith("saa-"));
  // 홈과 용어집의 글은 전부 공통 사전에 있다
  return route === "/" || route === "/glossary" ? [] : undefined;
}

/**
 * 열 수 있는 주소 → 아직 한국어인 글의 수.
 * live 는 그 화면의 글이 전부 번역됐을 때만 열린다. draft 는 drafts 일 때만, 빠진 글이 있어도 연다.
 */
export function openRoutes(routes: string[], all: Source[], drafts: boolean): Record<string, number> {
  const on = (unit: string) => status[unit] === "live" || (drafts && status[unit] === "draft");
  const open: Record<string, number> = {};
  if (!on("app")) return open;
  // 공통 글의 빈칸은 모든 화면에 걸친다 — 초안일 때만 세어 "초안" 표시에 쓴다 (공개 뒤에는 ja:check 가 알린다)
  const shared = status.app === "draft" ? all.filter((s) => s.unit === "app").reduce((n, s) => n + gaps(s).length, 0) : 0;
  for (const route of routes) {
    const files = filesOf(route, all);
    if (!files?.every((s) => on(s.unit))) continue;
    const left = files.reduce((n, s) => n + gaps(s).length, 0);
    if (left === 0 || files.some((s) => status[s.unit] === "draft")) open[route] = left + shared;
  }
  return open;
}

/** 번역이 바꾸면 안 되는 것 — 숫자, 영문 이름, ARN, 자리표, 태그, 따옴표, [[말|키]] 표기 */
const fixed = (s: string) => (s.match(/[A-Za-z0-9](?:[\w.:/*@%+-]*[\w/*%+])?|["'`\\<>{}[\]|$&=#]/g) ?? []).sort().join(" ");

/** 사전의 잘못들. 번역이 덜 된 것은 잘못이 아니다. */
export function problems(all: Source[]): string[] {
  const out: string[] = [];
  for (const [unit, dict] of Object.entries(dicts)) {
    for (const [ko, ja] of Object.entries(dict)) {
      const at = `i18n/ja/${unit}.json "${ko.slice(0, 50)}"`;
      if (ko === ja) continue; // 일부러 그대로 둔 말 (예: 언어 이름)
      if (HANGUL.test(ja)) out.push(`${at}: 번역에 한글이 남았습니다`);
      if (fixed(ko) !== fixed(ja)) out.push(`${at}: 숫자·영문·자리표가 원문과 다릅니다\n    원문 ${fixed(ko)}\n    번역 ${fixed(ja)}`);
      for (const [term, t] of Object.entries(terms)) {
        if (ko.includes(term) && !t.ja.some((w) => ja.includes(w))) out.push(`${at}: 용어 "${term}" 은 ${t.ja.join(" 또는 ")} 로 씁니다`);
      }
    }
  }
  // 프로그램이 비교하는 말: 어디서나 같은 번역이어야 하고, 서로 다른 말이 같은 번역이 되면 안 된다
  const logic = new Set(all.flatMap((s) => s.keys.filter((_, i) => s.units[i].logic)));
  const back = new Map<string, string>();
  for (const ko of logic) {
    const used = new Set(Object.values(dicts).flatMap((d) => d[ko] ?? []));
    if (used.size > 1) out.push(`"${ko}" 은 프로그램이 비교하는 말이라 번역이 하나여야 합니다: ${[...used].join(", ")}`);
    for (const ja of used) {
      if (back.has(ja)) out.push(`"${ko}" 과 "${back.get(ja)}" 이 같은 번역 "${ja}" 이 되어 구분되지 않습니다`);
      back.set(ja, ko);
    }
  }
  return out;
}

/** 원문이 바뀌거나 사라져 더는 쓰이지 않는 사전 줄. 새 문장을 번역할 때 참고하고 지운다. */
export function unused(all: Source[]): Record<string, string[]> {
  const used = new Map<string, Set<string>>();
  for (const s of all) for (const u of ["app", s.unit]) s.keys.forEach((k) => (used.get(u) ?? used.set(u, new Set()).get(u)!).add(k));
  return Object.fromEntries(Object.entries(dicts).map(([u, d]) => [u, Object.keys(d).filter((k) => !used.get(u)?.has(k))]));
}
