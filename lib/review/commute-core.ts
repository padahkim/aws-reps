/**
 * SAA 출퇴근 복습의 순수 로직 — 저장값 검사, 채점, 간격, 화면 상태 계산.
 * DOM·React·저장소를 만지지 않는다 (입출력은 commute-store.ts). `today` 는 인자로 받는다.
 *
 * Node 테스트가 직접 로드하므로 `@/` 별칭 대신 상대 경로 + `.ts` 확장자를 쓴다.
 * 저장 모양(`v:1`)과 규칙은 옛 iframe 판과 같아야 한다 — 같은 origin 의 기존 기록을 그대로 읽는다.
 */
import { DECKS, type ReviewCase, type ReviewDeck, type ReviewQuestion } from "../../content/reviews/index.ts";

export { DECKS };
export type { ReviewCase, ReviewDeck, ReviewQuestion };

export type Choice = string;
export type Cond = "base" | "flip";
export type Mark = "solid" | "guess" | "wrong";
export type Phase = "ask" | "why" | "flip" | "flipWhy" | "done";
export type Rec = { stage: 1 | 2 | 3; due: string } | { stage: 4; due: null };
export interface Answer {
  pick: Choice;
  sure: boolean;
}
export interface Run {
  ids: string[];
  i: number;
  phase: Phase;
  ans: Record<string, Partial<Record<Cond, Answer>>>;
  moved: Record<string, boolean>;
  order: Record<string, Record<Cond, Choice[]>>;
  /** 고르고 아직 제출하지 않은 답. 옛 저장값에는 없다. */
  pick?: Choice | null;
}
export interface Saved {
  v: 1;
  recs: Record<string, Rec>;
  run: Run | null;
}

const QUESTIONS = DECKS.flatMap((d) => d.questions);
export const ALL_IDS: string[] = QUESTIONS.map((q) => q.id);
export const byId: Record<string, ReviewQuestion> = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
/** 문제 id → 그 문제가 든 묶음. */
export const deckOf: Record<string, ReviewDeck> = Object.fromEntries(
  DECKS.flatMap((d) => d.questions.map((q) => [q.id, d])),
);
export const idsOf = (deck: ReviewDeck): string[] => deck.questions.map((q) => q.id);
export const emptySaved = (): Saved => ({ v: 1, recs: {}, run: null });

/* ── 날짜 ── */
const GAP: Record<number, number> = { 1: 1, 2: 3, 3: 7 }; // 단계 → 며칠 뒤. 4단계 = 정기 복습 끝
const pad = (n: number) => String(n).padStart(2, "0");
/** 로컬 날짜 YYYY-MM-DD. */
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export function plus(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}
const daysTo = (due: string, today: string) => Math.round((parse(due).getTime() - parse(today).getTime()) / 864e5);
export function when(due: string, today: string): string {
  const n = daysTo(due, today);
  const d = parse(due);
  const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return n <= 0 ? "오늘" : `${n === 1 ? "내일" : `${n}일 뒤`} (${md})`;
}

/* ── 채점과 간격 ── */
export const mark = (q: ReviewQuestion, cond: Cond, a: Answer): Mark =>
  a.pick !== q[cond].answer ? "wrong" : a.sure ? "solid" : "guess";

export function worst(q: ReviewQuestion, ans: Partial<Record<Cond, Answer>>): Mark {
  const m = (["base", "flip"] as const).map((k) => mark(q, k, ans[k]!));
  return m.includes("wrong") ? "wrong" : m.includes("guess") ? "guess" : "solid";
}

/**
 * 틀리거나 찍음 → 1일 뒤. 둘 다 이유까지 맞음 → 처음이면 3일 뒤, 복습 날이면 다음 단계.
 * 복습 날 전에 다시 맞힌 것은 날짜를 바꾸지 않는다.
 */
export function schedule(
  recs: Record<string, Rec>,
  id: string,
  result: Mark,
  today: string,
): { recs: Record<string, Rec>; moved: boolean } {
  const r = recs[id];
  const set = (rec: Rec) => ({ recs: { ...recs, [id]: rec }, moved: true });
  if (result !== "solid") return set({ stage: 1, due: plus(today, 1) });
  if (!r) return set({ stage: 2, due: plus(today, 3) });
  if (r.stage === 4 || r.due > today) return { recs, moved: false };
  const stage = r.stage + 1;
  return set(stage === 4 ? { stage: 4, due: null } : { stage: stage as 2 | 3, due: plus(today, GAP[stage]) });
}

export function isDue(recs: Record<string, Rec>, id: string, today: string): boolean {
  const r = recs[id];
  return !r || (r.stage !== 4 && r.due <= today);
}
/** `ids` 가운데 오늘 볼 문제. 아직 풀지 않은 문제도 들어간다. */
export const dueIds = (recs: Record<string, Rec>, today: string, ids: readonly string[]) =>
  ids.filter((id) => isDue(recs, id, today));

/** 한 문제라도 푼 묶음의 문제들 — 아직 공부하지 않은 섹션은 오늘의 복습에 섞지 않는다. */
export const startedIds = (recs: Record<string, Rec>) =>
  DECKS.filter((d) => d.questions.some((q) => recs[q.id])).flatMap(idsOf);

/** 여러 섹션을 섞는 복습에서 한 번에 내는 문제 수 — 이동 중에 끝낼 수 있는 길이. */
export const SESSION_MAX = 8;
/** 시작한 섹션에서 오늘 볼 문제. 복습 날이 오래 지난 것부터, 새 문제는 맨 뒤. */
export const todayIds = (recs: Record<string, Rec>, today: string) => byDue(recs, dueIds(recs, today, startedIds(recs)));
/** 안정 정렬이라 날짜가 같으면 섹션 순서가 유지된다. 날짜가 없는 문제(새 문제·정기 복습 끝)는 뒤로 간다. */
const byDue = (recs: Record<string, Rec>, ids: readonly string[]) =>
  [...ids].sort((a, b) => {
    const [x, y] = [recs[a]?.due ?? "9999", recs[b]?.due ?? "9999"];
    return x < y ? -1 : x > y ? 1 : 0;
  });

/** 한 번도 풀지 않은 문제 수 — 문제가 늘면 이미 푼 사람에게도 새 문제가 생긴다. */
export const freshCount = (recs: Record<string, Rec>, ids: readonly string[]) => ids.filter((id) => !recs[id]).length;
export const dueNote = (count: number, fresh: number) =>
  fresh === 0
    ? "복습 날이 된 문제만 모았어요."
    : fresh === count
      ? "아직 풀지 않은 문제예요."
      : `새 문제 ${fresh}개와 복습 날이 된 문제예요.`;

/* ── 저장값 읽기 ── */
const PHASES: Phase[] = ["ask", "why", "flip", "flipWhy", "done"];

/** 옛 `validRun` 과 같은 기준. */
function validRun(r: any): r is Run {
  try {
    if (!r || !Array.isArray(r.ids) || !r.ids.length || !r.ids.every((id: string) => byId[id])) return false;
    if (!(Number.isInteger(r.i) && r.i >= 0 && r.i < r.ids.length) || !PHASES.includes(r.phase)) return false;
    const full = (id: string, k: Cond) => {
      const a = r.ans[id] && r.ans[id][k];
      return Boolean(a && byId[id].choices[a.pick] && typeof a.sure === "boolean");
    };
    const okOrder = (id: string) =>
      (["base", "flip"] as const).every(
        (k) => [...r.order[id][k]].sort().join() === Object.keys(byId[id].choices).sort().join(),
      );
    return (
      r.ids.every(okOrder) &&
      typeof r.moved === "object" &&
      r.ids.every((id: string, n: number) => {
        const past = n < r.i || r.phase === "done";
        const cur = n === r.i;
        return (
          (!past || (full(id, "base") && full(id, "flip"))) &&
          (!cur || r.phase === "ask" || full(id, "base")) &&
          (!cur || r.phase !== "flipWhy" || full(id, "flip"))
        );
      })
    );
  } catch {
    return false;
  }
}

/** 지금 화면에서 고르는 조건. 고르는 화면이 아니면 null. */
export const askCond = (phase: Phase): Cond | null => (phase === "ask" ? "base" : phase === "flip" ? "flip" : null);

/** `pick` 은 지금 문제의 선택지일 때만 살린다. */
function cleanPick(run: Run): Run {
  if (run.pick === undefined) return run;
  const ok =
    askCond(run.phase) !== null && typeof run.pick === "string" && Object.hasOwn(byId[run.ids[run.i]].choices, run.pick);
  return ok ? run : { ...run, pick: null };
}

/**
 * 저장 문자열 → 쓸 수 있는 값. 항목별로 살린다 (`run` 이 깨져도 `recs` 는 남는다).
 * `readable: false` = 원본 전체를 해석하지 못했다 (깨진 JSON·모르는 버전) → 덮기 전에 백업할 것.
 */
export function parseSaved(raw: string | null): { data: Saved; readable: boolean } {
  const data = emptySaved();
  if (raw === null) return { data, readable: true };
  let value: any;
  try {
    value = JSON.parse(raw);
  } catch {
    return { data, readable: false };
  }
  if (!value || value.v !== 1) return { data, readable: false };
  for (const id of ALL_IDS) {
    const r = value.recs && value.recs[id];
    if (r && [1, 2, 3, 4].includes(r.stage) && (r.stage === 4 || /^\d{4}-\d\d-\d\d$/.test(r.due))) {
      data.recs[id] = { stage: r.stage, due: r.stage === 4 ? null : r.due } as Rec;
    }
  }
  if (validRun(value.run)) data.run = cleanPick(value.run);
  return { data, readable: true };
}

/* ── 풀이 진행 ── */
function shuffle<T>(a: T[], rand: () => number): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function startRun(data: Saved, ids: readonly string[], rand: () => number = Math.random): Saved {
  const order = Object.fromEntries(
    ids.map((id) => {
      const keys = Object.keys(byId[id].choices);
      return [id, { base: shuffle(keys, rand), flip: shuffle(keys, rand) }];
    }),
  );
  return { ...data, run: { ids: [...ids], i: 0, phase: "ask", ans: {}, moved: {}, order } };
}

/** 섹션 하나: 복습 날이 된 문제로 시작, 없으면 그 섹션 전체. */
export function startDueOrAll(data: Saved, today: string, ids: readonly string[], rand?: () => number): Saved {
  const due = dueIds(data.recs, today, ids);
  return startRun(data, due.length ? due : ids, rand);
}

/** 섞어 풀기 한 번에 낼 문제: 오늘 볼 것, 없으면 시작한 섹션에서 복습 날이 가까운 것. 시작한 섹션이 없으면 빈 배열. */
export function sessionIds(recs: Record<string, Rec>, today: string): string[] {
  const due = todayIds(recs, today);
  return (due.length ? due : byDue(recs, startedIds(recs))).slice(0, SESSION_MAX);
}

export const weakIds = (run: Run) => run.ids.filter((id) => worst(byId[id], run.ans[id]) !== "solid");

export function choose(data: Saved, pick: Choice): Saved {
  return data.run && askCond(data.run.phase) ? { ...data, run: { ...data.run, pick } } : data;
}

export function grade(data: Saved, sure: boolean, today: string): Saved {
  const run = data.run;
  if (!run || !run.pick) return data;
  const cond = askCond(run.phase);
  if (!cond) return data;
  const q = byId[run.ids[run.i]];
  const ans = { ...run.ans, [q.id]: { ...run.ans[q.id], [cond]: { pick: run.pick, sure } } };
  let { recs } = data;
  let { moved } = run;
  if (cond === "flip") {
    const s = schedule(recs, q.id, worst(q, ans[q.id]), today);
    recs = s.recs;
    moved = { ...moved, [q.id]: s.moved };
  }
  return { ...data, recs, run: { ...run, ans, moved, phase: cond === "flip" ? "flipWhy" : "why", pick: null } };
}

export function toFlip(data: Saved): Saved {
  return data.run?.phase === "why" ? { ...data, run: { ...data.run, phase: "flip", pick: null } } : data;
}

export function nextStop(data: Saved): Saved {
  const run = data.run;
  if (!run || run.phase !== "flipWhy") return data;
  const more = run.i + 1 < run.ids.length;
  return {
    ...data,
    run: { ...run, i: more ? run.i + 1 : run.i, phase: more ? "ask" : "done", pick: null },
  };
}

/* ── 홈 카드 ── */
export type CardState =
  | { kind: "fresh" }
  | { kind: "resume"; total: number; at: number }
  | { kind: "due"; count: number; fresh: number }
  | { kind: "none"; due: string }
  | { kind: "finished" };

export function cardState(data: Saved, today: string): CardState {
  const { run, recs } = data;
  if (run && run.phase !== "done") return { kind: "resume", total: run.ids.length, at: run.i + 1 };
  if (Object.keys(recs).length === 0) return { kind: "fresh" };
  const due = todayIds(recs, today);
  if (due.length) return { kind: "due", count: due.length, fresh: freshCount(recs, due) };
  const next = Object.values(recs)
    .flatMap((r) => (r.due ? [r.due] : []))
    .sort()[0];
  return next ? { kind: "none", due: next } : { kind: "finished" };
}

/* ── 문제 글 표시 문법 ── */
export type TextPart = string | { label: string; term: string };
export interface TextSegment {
  /** `{…}` 안 = 답을 가르는 핵심 구절. */
  key: boolean;
  parts: TextPart[];
}

export function parseText(text: string): TextSegment[] {
  return text.split(/\{(.+?)\}/g).map((chunk, n) => {
    const bits = chunk.split(/\[\[(.+?)\|(.+?)\]\]/g);
    const parts: TextPart[] = [];
    for (let i = 0; i < bits.length; i += 3) {
      if (bits[i]) parts.push(bits[i]);
      if (i + 1 < bits.length) parts.push({ label: bits[i + 1], term: bits[i + 2] });
    }
    return { key: n % 2 === 1, parts };
  });
}
