// 글 조각 추출기 — 소스에서 "번역할 한국어"의 자리를 찾고, 그 자리에 일본어를 끼운다.
// 설계와 까닭은 docs/design/ja-version.md. 이 파일이 아는 것은 문법뿐이고 번역은 모른다.
//
// 한 조각은 문장이 살아 있는 가장 큰 덩어리다 (JSX 는 글을 품은 요소의 속, MDX 는 문단·제목,
// 코드는 문자열, HTML 은 블록 태그 사이의 글줄). 조각 안의 **코드는 자리표로 빠진다**:
//   {1}        `${값}` 과 {식}
//   <1>…</1>   속성이 있는 태그 (속성 없는 <b> 는 그대로)
// 그래서 사전에는 글만 있고, 번역을 잘못 적어도 좌표·함수 호출·id 가 바뀌지 않는다.
// 자리표 안에 든 글은 따로 한 조각이 된다.
//
// 번역할 수 없는 자리의 한글(변수 이름 등)을 만나면 던진다 — 조용히 한국어로 남지 않게.
import ts from "typescript";
import { createProcessor } from "@mdx-js/mdx";

interface Hole {
  start: number;
  end: number;
  token: string;
}
export interface Unit {
  start: number;
  end: number;
  holes: Hole[];
  /** 프로그램이 비교·조회에 쓰는 말 (타입·===·객체 키·정규식). 번역이 갈리거나 겹치면 동작이 깨진다. */
  logic: boolean;
}

export const HANGUL = /[가-힣]/;
const TOKEN = /\{\d+\}|<\/?\d+\/?>/g;

/** 사전의 열쇠 — 줄바꿈과 들여쓰기만 다른 글은 같은 글이다. */
export function keyOf(src: string, u: Unit): string {
  let out = "";
  let at = u.start;
  for (const h of u.holes) {
    out += src.slice(at, h.start) + h.token;
    at = h.end;
  }
  return (out + src.slice(at, u.end)).replace(/\s+/g, " ").trim();
}

/** 조각마다 lookup 이 준 글로 바꾼다. undefined 면 원문 그대로 둔다. */
export function translate(src: string, units: Unit[], lookup: (key: string) => string | undefined): string {
  const render = (start: number, end: number): string => {
    let out = "";
    let at = start;
    for (const u of units) {
      if (u.start < at || u.end > end) continue;
      out += src.slice(at, u.start);
      at = u.end;
      const inner = new Map(u.holes.map((h) => [h.token, render(h.start, h.end)]));
      const text = lookup(keyOf(src, u));
      if (text !== undefined) out += text.replace(TOKEN, (t) => inner.get(t) ?? t);
      else {
        let from = u.start;
        for (const h of u.holes) {
          out += src.slice(from, h.start) + render(h.start, h.end);
          from = h.end;
        }
        out += src.slice(from, u.end);
      }
    }
    return out + src.slice(at, end);
  };
  return render(0, src.length);
}

const mdx = createProcessor({ format: "mdx" });

/** 글줄 안에 섞이는 태그 — 여기서 글을 끊지 않는다. */
const INLINE = "b|i|em|strong|code|span|small|br|wbr|a|u|sub|sup|kbd|mark";
const BREAK = new RegExp(`<!--[\\s\\S]*?-->|<(?!/?(?:${INLINE})\\b)/?[a-zA-Z!][^>]*>`, "gi");
const INLINE_TAG = new RegExp(`<(/?)(${INLINE})\\b([^>]*)>`, "gi");

type Range = Pick<Hole, "start" | "end">;

/** HTML 이 섞일 수 있는 글 [start, end) 을 조각으로 나눈다. exprs = 그 안의 `${값}` 자리들. */
function textUnits(src: string, start: number, end: number, exprs: Range[] = []): Unit[] {
  const out: Unit[] = [];
  // 식은 같은 길이의 빈 글자로 가린다 — 식 안의 > 나 따옴표를 태그로 읽지 않게.
  let masked = src.slice(0, start).replace(/[^]/g, " ") + src.slice(start, end);
  for (const x of exprs) masked = masked.slice(0, x.start) + "\u0001".repeat(x.end - x.start) + masked.slice(x.end);

  const add = (from: number, to: number) => {
    if (!HANGUL.test(masked.slice(from, to).replace(/<[^>]*>/g, ""))) return attrs(from, to);
    const holes: Hole[] = [];
    const open: (number | null)[] = [];
    let n = 0;
    for (const m of masked.slice(from, to).matchAll(INLINE_TAG)) {
      const [whole, close, name, rest] = m;
      const at = { start: from + m.index, end: from + m.index + whole.length };
      if (close) {
        const id = open.pop();
        if (id) holes.push({ ...at, token: `</${id}>` });
      } else if (/^w?br$/i.test(name)) continue;
      else if (rest.trim()) {
        open.push(++n);
        holes.push({ ...at, token: `<${n}>` });
      } else open.push(null);
    }
    for (const x of exprs) {
      if (x.start < from || x.end > to || holes.some((h) => h.start <= x.start && x.end <= h.end)) continue;
      holes.push({ ...x, token: `{${++n}}` });
    }
    attrs(from, to);
    holes.sort((a, b) => a.start - b.start);
    out.push({ start: from, end: to, holes, logic: false });
  };
  const attrs = (from: number, to: number) => {
    for (const t of masked.slice(from, to).matchAll(/<[a-zA-Z][^>]*>/g)) {
      if (!HANGUL.test(t[0])) continue;
      for (const m of t[0].matchAll(/=(["'])([^"']*[가-힣][^"']*)\1/g)) {
        const at = from + t.index + m.index + 2;
        const inside = exprs.filter((x) => x.start >= at && x.end <= at + m[2].length);
        out.push({ start: at, end: at + m[2].length, holes: inside.map((x, i) => ({ ...x, token: `{${i + 1}}` })), logic: false });
      }
      if (HANGUL.test(t[0].replace(/=(["'])[^"']*\1/g, ""))) throw new Error(`태그 안에 읽지 못한 한글이 있습니다: ${t[0]}`);
    }
  };

  // 이어 붙이는 문자열은 태그 중간에서 시작하거나 끝난다: '">글</b><i class="'
  const head = /^[^<>가-힣]*>/.exec(masked.slice(start, end));
  const tail = /<[a-zA-Z/][^<>가-힣]*$/.exec(masked.slice(start, end));
  const stop = tail ? start + tail.index : end;
  let at = head ? start + head[0].length : start;
  for (const m of masked.slice(at, stop).matchAll(BREAK)) {
    const from = (head ? start + head[0].length : start) + m.index;
    add(at, from);
    if (!m[0].startsWith("<!--")) attrs(from, from + m[0].length);
    at = from + m[0].length;
  }
  add(at, stop);
  return out;
}

const COMPARE = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

function isLogic(n: ts.Node): boolean {
  const p = n.parent;
  if (ts.isLiteralTypeNode(p) || ts.isCaseClause(p)) return true;
  if (ts.isBinaryExpression(p)) return COMPARE.has(p.operatorToken.kind);
  if (ts.isElementAccessExpression(p)) return p.argumentExpression === n;
  return ts.isPropertyAssignment(p) && p.name === n;
}

/** 개발자만 보는 말 — new Error("…"), console.warn("…") */
const isDevOnly = (n: ts.Node) =>
  (ts.isNewExpression(n) && /Error$/.test(n.expression.getText())) ||
  (ts.isCallExpression(n) && /^console\./.test(n.expression.getText()));

function codeUnits(src: string, kind: ts.ScriptKind, base = 0): Unit[] {
  const sf = ts.createSourceFile("x.tsx", src, ts.ScriptTarget.Latest, true, kind);
  const broken = (sf as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics[0];
  if (broken) throw new Error(`문법을 읽지 못했습니다: ${ts.flattenDiagnosticMessageText(broken.messageText, " ")}`);
  const out: Unit[] = [];

  /** 글을 바로 품은 JSX 요소의 속 전체를 한 조각으로. */
  const jsxUnit = (parent: ts.JsxElement | ts.JsxFragment) => {
    const holes: Hole[] = [];
    let n = 0;
    const walk = (kids: readonly ts.JsxChild[]) => {
      for (const c of kids) {
        const at = { start: c.getStart(sf), end: c.getEnd() };
        if (ts.isJsxText(c)) continue;
        if (ts.isJsxExpression(c)) {
          const e = c.expression;
          if (!e || (ts.isStringLiteral(e) && !e.text.trim())) holes.push({ ...at, token: e ? " " : "" });
          else holes.push({ ...at, token: `{${++n}}` });
          visit(c);
        } else if (ts.isJsxSelfClosingElement(c)) {
          if (!c.attributes.properties.length) continue;
          holes.push({ ...at, token: `<${++n}/>` });
          visit(c);
        } else if (ts.isJsxElement(c)) {
          const { openingElement: o, closingElement: z } = c;
          const id = o.attributes.properties.length ? ++n : 0;
          if (id) holes.push({ start: o.getStart(sf), end: o.getEnd(), token: `<${id}>` });
          visit(o);
          walk(c.children);
          if (id) holes.push({ start: z.getStart(sf), end: z.getEnd(), token: `</${id}>` });
        } else walk(c.children);
      }
    };
    walk(parent.children);
    const [o, z] = ts.isJsxElement(parent)
      ? [parent.openingElement, parent.closingElement]
      : [parent.openingFragment, parent.closingFragment];
    out.push({ start: o.getEnd(), end: z.getStart(sf), holes, logic: false });
  };

  const visit = (n: ts.Node): void => {
    if (isDevOnly(n)) return;
    if ((ts.isJsxElement(n) || ts.isJsxFragment(n)) && n.children.some((c) => ts.isJsxText(c) && HANGUL.test(c.text))) {
      if (ts.isJsxElement(n)) visit(n.openingElement);
      return jsxUnit(n);
    }
    if (ts.isTemplateExpression(n)) {
      if (HANGUL.test(n.head.text + n.templateSpans.map((s) => s.literal.text).join(""))) {
        // `${` 부터 `}` 까지
        const exprs = n.templateSpans.map((s) => ({ start: s.getFullStart() - 2, end: s.literal.getStart(sf) + 1 }));
        out.push(...textUnits(src, n.getStart(sf) + 1, n.getEnd() - 1, exprs));
      }
      return n.templateSpans.forEach((s) => visit(s.expression));
    }
    if (ts.isStringLiteralLike(n)) {
      if (!HANGUL.test(n.text)) return;
      const [start, end] = [n.getStart(sf) + 1, n.getEnd() - 1];
      if (isLogic(n)) out.push({ start, end, holes: [], logic: true });
      else out.push(...textUnits(src, start, end));
      return;
    }
    if (ts.isRegularExpressionLiteral(n)) {
      const start = n.getStart(sf) + 1;
      if (HANGUL.test(n.text)) out.push({ start, end: start - 1 + n.text.lastIndexOf("/"), holes: [], logic: true });
      return;
    }
    if (n.getChildCount(sf) === 0 && HANGUL.test(n.getText(sf))) {
      throw new Error(`번역할 수 없는 자리에 한글이 있습니다 (변수·속성 이름 등): ${n.getText(sf).trim().slice(0, 40)}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return shift(out, base);
}

const shift = (units: Unit[], by: number): Unit[] =>
  units.map((u) => ({
    ...u,
    start: u.start + by,
    end: u.end + by,
    holes: u.holes.map((h) => ({ ...h, start: h.start + by, end: h.end + by })),
  }));

interface MdxNode {
  type: string;
  position: { start: { offset: number }; end: { offset: number } };
  attributes?: unknown[];
  children?: MdxNode[];
}

function mdxUnits(src: string): Unit[] {
  const out: Unit[] = [];
  const code = (start: number, end: number) => out.push(...codeUnits(src.slice(start, end), ts.ScriptKind.TSX, start));
  /** {식} 을 [식] 으로 읽는다 — 자리가 그대로이고, 주석뿐이면 빈 배열이라 아무것도 안 나온다. */
  const expr = (start: number, end: number) =>
    out.push(...codeUnits(`[${src.slice(start + 1, end - 1)}\n]`, ts.ScriptKind.TSX, start));

  const paragraph = (n: MdxNode) => {
    const holes: Hole[] = [];
    let id = 0;
    const inside = (c: MdxNode): void => {
      const [start, end] = [c.position.start.offset, c.position.end.offset];
      if (c.type === "mdxTextExpression") {
        holes.push({ start, end, token: `{${++id}}` });
        expr(start, end);
      } else if (c.type === "mdxJsxTextElement" && c.attributes?.length) {
        const kids = c.children ?? [];
        const n = ++id;
        const open = kids.length ? kids[0].position.start.offset : end;
        holes.push({ start, end: open, token: kids.length ? `<${n}>` : `<${n}/>` });
        out.push(...textUnits(src, start, open));
        kids.forEach(inside);
        if (kids.length) holes.push({ start: kids.at(-1)!.position.end.offset, end, token: `</${n}>` });
      } else c.children?.forEach(inside);
    };
    n.children!.forEach(inside);
    out.push({ start: n.children![0].position.start.offset, end: n.children!.at(-1)!.position.end.offset, holes, logic: false });
  };
  const walk = (n: MdxNode): void => {
    const [start, end] = [n.position.start.offset, n.position.end.offset];
    if (!HANGUL.test(src.slice(start, end))) return;
    if (n.type === "paragraph" || n.type === "heading") paragraph(n);
    else if (n.type === "mdxJsxFlowElement" || n.type === "mdxjsEsm") code(start, end);
    else if (n.type === "mdxFlowExpression") expr(start, end);
    else if (n.children) n.children.forEach(walk);
    else throw new Error(`모르는 MDX 조각(${n.type})에 한글이 있습니다: ${src.slice(start, end).slice(0, 40)}`);
  };
  walk(mdx.parse(src) as unknown as MdxNode);
  return out;
}

function htmlUnits(src: string): Unit[] {
  const out: Unit[] = [];
  let last = 0;
  for (const m of src.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    out.push(...textUnits(src, last, m.index));
    const body = m.index + m[0].indexOf(">") + 1;
    out.push(...(m[1].toLowerCase() === "script" ? codeUnits(m[2], ts.ScriptKind.JSX, body) : cssUnits(m[2], body)));
    last = m.index + m[0].length;
  }
  return [...out, ...textUnits(src, last, src.length)];
}

function cssUnits(src: string, base = 0): Unit[] {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => " ".repeat(c.length));
  if (HANGUL.test(code.replace(/(["'])[^"'\n]*\1/g, ""))) throw new Error("CSS 의 따옴표 밖에 한글이 있습니다");
  return [...code.matchAll(/(["'])([^"'\n]*[가-힣][^"'\n]*)\1/g)].map((m) => ({
    start: base + m.index + 1,
    end: base + m.index + 1 + m[2].length,
    holes: [],
    logic: false,
  }));
}

const BY_EXT: Record<string, (src: string) => Unit[]> = {
  mdx: mdxUnits,
  html: htmlUnits,
  css: cssUnits,
  ts: (s) => codeUnits(s, ts.ScriptKind.TS),
  tsx: (s) => codeUnits(s, ts.ScriptKind.TSX),
  js: (s) => codeUnits(s, ts.ScriptKind.JSX),
};

/** 파일 하나의 조각들. 바깥 조각이 안쪽 조각보다 먼저 온다. 글이 없는 형식은 빈 배열. */
export function unitsOf(file: string, src: string): Unit[] {
  const read = BY_EXT[file.slice(file.lastIndexOf(".") + 1)];
  if (!read || !HANGUL.test(src)) return [];
  return read(src)
    .map((u) => {
      let { start, end } = u;
      while (start < end && /\s/.test(src[start])) start++;
      while (end > start && /\s/.test(src[end - 1])) end--;
      return { ...u, start, end, holes: u.holes.filter((h) => h.start >= start && h.end <= end) };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
}
