/**
 * 출퇴근 복습 핵심 로직 픽스처 — 옛 저장값을 무손실로 읽는지, 간격 규칙과 홈 카드 상태가
 * 그대로인지 확인한다. 실행: `npm run progress:test`. 하나라도 어긋나면 종료 코드 1.
 * (`lib/progress/review-core.test.ts` 와 같은 방식 — 러너 없이 node 가 직접 실행한다.)
 */
import { saa13 } from "../../content/reviews/saa-13-commute.ts";
import {
  ALL_IDS,
  byId,
  cardState,
  choose,
  DECKS,
  dueIds,
  dueNote,
  grade,
  idsOf,
  isDue,
  mark,
  nextStop,
  parseSaved,
  parseText,
  plus,
  schedule,
  SESSION_MAX,
  sessionIds,
  startDueOrAll,
  startRun,
  toFlip,
  weakIds,
  when,
  worst,
  type Phase,
  type Rec,
  type Saved,
} from "./commute-core.ts";

let failures = 0;

function show(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}

function expectSame(label: string, actual: unknown, expected: unknown): void {
  if (show(actual) === show(expected)) console.log(`  ✓ ${label}`);
  else {
    failures++;
    console.error(`  ✗ ${label}: 기대 ${show(expected)} · 실제 ${show(actual)}`);
  }
}

const T = "2026-12-22";
const CFN = idsOf(saa13);
const QUESTIONS = DECKS.flatMap((d) => d.questions);

/* ── 옛 저장값 (d7a91c7 의 iframe 판이 쓰던 모양, pick 없음) ── */
/** 3문제이던 때 저장된 문제 묶음 — 문제가 늘어도 이 기록은 그대로 읽혀야 한다. */
const OLD_IDS = ["q1", "q2", "q3"];
const order = Object.fromEntries(
  OLD_IDS.map((id) => [id, { base: Object.keys(byId[id].choices), flip: Object.keys(byId[id].choices) }]),
);
const full = (id: string) => ({
  base: { pick: byId[id].base.answer, sure: true },
  flip: { pick: byId[id].flip.answer, sure: false },
});
const RECS: Record<string, Rec> = { q1: { stage: 4, due: null }, q2: { stage: 3, due: "2026-12-29" } };
function legacyRun(phase: Phase, i: number) {
  const ans: Record<string, unknown> = {};
  OLD_IDS.slice(0, i).forEach((id) => (ans[id] = full(id)));
  if (phase === "why" || phase === "flip") ans[OLD_IDS[i]] = { base: full(OLD_IDS[i]).base };
  if (phase === "flipWhy" || phase === "done") ans[OLD_IDS[i]] = full(OLD_IDS[i]);
  return { ids: OLD_IDS, i, phase, ans, moved: i ? { q1: false } : {}, order };
}

console.log("\n── 옛 저장값 ──");
for (const [phase, i] of [["ask", 1], ["why", 1], ["flip", 0], ["flipWhy", 2], ["done", 2]] as const) {
  const saved = { v: 1, recs: RECS, run: legacyRun(phase, i) };
  const got = parseSaved(JSON.stringify(saved));
  expectSame(`phase=${phase} 를 손실 없이 읽는다`, got, { data: saved, readable: true });
}

console.log("\n── 깨진 값 ──");
expectSame("저장값 없음", parseSaved(null), { data: { v: 1, recs: {}, run: null }, readable: true });
expectSame(
  "깨진 run 이어도 recs 는 남는다",
  parseSaved(JSON.stringify({ v: 1, recs: RECS, run: { ids: ["zz"], i: 0, phase: "ask" } })),
  { data: { v: 1, recs: RECS, run: null }, readable: true },
);
expectSame("범위 밖 i 는 버린다", parseSaved(JSON.stringify({ v: 1, recs: {}, run: legacyRun("ask", 0) && { ...legacyRun("ask", 0), i: 3 } })).data.run, null);
expectSame("깨진 JSON → readable:false", parseSaved("{oops").readable, false);
expectSame("v:2 → readable:false", parseSaved(JSON.stringify({ v: 2, recs: RECS })).readable, false);
expectSame(
  "모르는 문제·단계의 기록은 버린다",
  parseSaved(JSON.stringify({ v: 1, recs: { q1: { stage: 9, due: T }, q2: { stage: 2, due: "내일" }, qx: { stage: 1, due: T } } })).data.recs,
  {},
);

console.log("\n── pick ──");
const withPick = (phase: Phase, pick: unknown) =>
  parseSaved(JSON.stringify({ v: 1, recs: {}, run: { ...legacyRun(phase, 0), pick } })).data.run?.pick;
expectSame("지금 문제의 선택지는 유지", withPick("ask", "cs"), "cs");
expectSame("다른 문제의 선택지 → null", withPick("ask", "sets"), null);
expectSame("문자열이 아님 → null", withPick("flip", 3), null);
expectSame("상속 키 → null", withPick("ask", "toString"), null);
expectSame("고르는 화면이 아니면 null", withPick("why", "cs"), null);

console.log("\n── 채점 ──");
const q1 = byId.q1;
expectSame("정답+확신 = solid", mark(q1, "base", { pick: "cs", sure: true }), "solid");
expectSame("정답+찍음 = guess", mark(q1, "base", { pick: "cs", sure: false }), "guess");
expectSame("오답 = wrong", mark(q1, "base", { pick: "drift", sure: true }), "wrong");
expectSame("가장 나쁜 쪽", worst(q1, { base: { pick: "cs", sure: false }, flip: { pick: "cs", sure: true } }), "wrong");

console.log("\n── 간격 ──");
const run = (rec: Rec | undefined, result: "solid" | "guess" | "wrong", today = T) =>
  schedule(rec ? { q1: rec } : {}, "q1", result, today);
expectSame("틀림 → 1일 뒤", run(undefined, "wrong").recs.q1, { stage: 1, due: "2026-12-23" });
expectSame("찍음 → 1일 뒤 (단계가 높아도)", run({ stage: 3, due: "2027-01-01" }, "guess").recs.q1, { stage: 1, due: "2026-12-23" });
expectSame("첫 정답 → 3일 뒤", run(undefined, "solid").recs.q1, { stage: 2, due: "2026-12-25" });
expectSame("복습 날 정답 1→2", run({ stage: 1, due: T }, "solid").recs.q1, { stage: 2, due: "2026-12-25" });
expectSame("복습 날 정답 2→3", run({ stage: 2, due: T }, "solid").recs.q1, { stage: 3, due: "2026-12-29" });
expectSame("복습 날 정답 3→4", run({ stage: 3, due: "2026-12-01" }, "solid").recs.q1, { stage: 4, due: null });
expectSame("복습 날 전 정답 → 그대로", run({ stage: 2, due: "2026-12-23" }, "solid"), {
  recs: { q1: { stage: 2, due: "2026-12-23" } },
  moved: false,
});
expectSame("4단계 정답 → 그대로", run({ stage: 4, due: null }, "solid").moved, false);
expectSame("월말 넘김", plus("2026-11-30", 1), "2026-12-01");
expectSame("연말 넘김", run(undefined, "solid", "2026-12-30").recs.q1.due, "2027-01-02");
expectSame("윤년", plus("2028-02-28", 1), "2028-02-29");
expectSame("when 내일", when("2026-12-23", T), "내일 (12월 23일)");
expectSame("when n일 뒤", when("2026-12-25", T), "3일 뒤 (12월 25일)");
expectSame("when 지남", when("2026-12-01", T), "오늘");
expectSame("isDue 기록 없음·오늘·내일·4단계", [
  isDue({}, "q1", T),
  isDue({ q1: { stage: 1, due: T } }, "q1", T),
  isDue({ q1: { stage: 1, due: "2026-12-23" } }, "q1", T),
  isDue({ q1: { stage: 4, due: null } }, "q1", T),
], [true, true, false, false]);

console.log("\n── 진행 ──");
let s: Saved = startRun({ v: 1, recs: {}, run: null }, OLD_IDS, () => 0.5);
expectSame("고르기 전 채점은 무시", grade(s, true, T), s);
s = choose(s, "cs");
s = grade(s, true, T);
expectSame("처음 조건 채점 → why, pick 지움", [s.run!.phase, s.run!.pick, Object.keys(s.recs)], ["why", null, []]);
s = choose(toFlip(s), "drift");
s = grade(s, false, T);
expectSame("바뀐 조건 채점 → 간격 기록", [s.run!.phase, s.recs.q1, s.run!.moved.q1], ["flipWhy", { stage: 1, due: "2026-12-23" }, true]);
s = nextStop(s);
expectSame("다음 문제", [s.run!.i, s.run!.phase], [1, "ask"]);
for (const id of ["q2", "q3"]) {
  s = grade(choose(s, byId[id].base.answer), true, T);
  s = grade(choose(toFlip(s), byId[id].flip.answer), true, T);
  s = nextStop(s);
}
expectSame("마지막 문제 뒤 done", [s.run!.i, s.run!.phase], [2, "done"]);
expectSame("약한 문제만", weakIds(s.run!), ["q1"]);
expectSame("진행 값이 다시 읽힌다", parseSaved(JSON.stringify(s)).data, s);

/** 모든 문제를 `rec` 로 채우고 일부만 바꾼 기록. */
const recsOf = (rec: Rec, over: Record<string, Rec> = {}): Record<string, Rec> => ({
  ...Object.fromEntries(ALL_IDS.map((id) => [id, rec])),
  ...over,
});
const END: Rec = { stage: 4, due: null };
const LATER: Rec = { stage: 3, due: "2026-12-29" };
const withRecs = (recs: Record<string, Rec>): Saved => ({ v: 1, recs, run: null });
expectSame("복습 날이 없으면 섹션 전체로 시작", startDueOrAll(withRecs(recsOf(LATER)), T, CFN).run!.ids, CFN);
expectSame("복습 날이 된 것만", startDueOrAll(withRecs(recsOf(LATER, { q1: { stage: 1, due: T } })), T, CFN).run!.ids, ["q1"]);

console.log("\n── 문제가 늘어난 뒤 ──");
expectSame("기존 id 는 그대로 앞에 있다", CFN.slice(0, 3), OLD_IDS);
expectSame("문제 수", CFN.length, 8);
const NEW_IDS = CFN.slice(3);
expectSame("옛 3문제를 끝낸 사람에게는 새 문제만", dueIds({ q1: END, q2: END, q3: LATER }, T, CFN), NEW_IDS);
expectSame("옛 3문제 풀이를 이어 끝내면 3문제로 끝난다", [s.run!.ids, s.run!.phase], [OLD_IDS, "done"]);
expectSame("안내 문구 — 모두 새 문제·섞임·복습만", [dueNote(5, 5), dueNote(6, 5), dueNote(2, 0)], [
  "아직 풀지 않은 문제예요.",
  "새 문제 5개와 복습 날이 된 문제예요.",
  "복습 날이 된 문제만 모았어요.",
]);
let all: Saved = startRun(withRecs({}), ALL_IDS, () => 0.5);
for (const id of ALL_IDS) {
  all = grade(choose(all, byId[id].base.answer), true, T);
  all = nextStop(grade(choose(toFlip(all), byId[id].flip.answer), true, T));
}
expectSame("전체를 풀면 모두 3일 뒤", [all.run!.phase, all.recs], ["done", recsOf({ stage: 2, due: "2026-12-25" })]);
expectSame("전체 풀이도 다시 읽힌다", parseSaved(JSON.stringify(all)).data, all);
for (const q of QUESTIONS) expectSame(`${q.id}: 조건을 바꾸면 답도 바뀐다`, q.base.answer !== q.flip.answer, true);

console.log("\n── 홈 카드 5종 ──");
const card = (recs: Record<string, Rec>, r: Saved["run"] = null) => cardState({ v: 1, recs, run: r }, T);
expectSame("기록 없음", card({}), { kind: "fresh" });
expectSame("풀던 문제", card(RECS, legacyRun("ask", 1) as never), { kind: "resume", total: 3, at: 2 });
expectSame("복습 날", card(recsOf(END, { q1: { stage: 1, due: T }, q2: { stage: 2, due: "2026-12-25" } })), { kind: "due", count: 1, fresh: 0 });
expectSame("새 문제가 섞인 복습 날", card({ q1: { stage: 1, due: T }, q2: END, q3: END }), { kind: "due", count: 6, fresh: 5 });
expectSame("오늘은 없음 — 가장 이른 날", card(recsOf(END, { q1: LATER, q2: { stage: 2, due: "2026-12-25" } })), { kind: "none", due: "2026-12-25" });
expectSame("모두 4단계", card(recsOf(END)), { kind: "finished" });
expectSame("done 풀이는 카드에 영향 없음", card({}, legacyRun("done", 2) as never), { kind: "fresh" });

console.log("\n── 여러 섹션 섞기 ──");
expectSame("문제 id 는 섹션을 넘어 겹치지 않는다", new Set(ALL_IDS).size, ALL_IDS.length);
expectSame("시작하지 않은 섹션은 섞지 않는다", sessionIds({ q1: END }, T), CFN.slice(1));
expectSame("시작한 섹션이 없으면 낼 문제도 없다", sessionIds({}, T), []);
expectSame(
  "오래된 복습부터, 새 문제는 뒤",
  sessionIds({ q5: { stage: 1, due: "2026-12-20" }, q2: { stage: 1, due: T }, q1: END }, T).slice(0, 3),
  ["q5", "q2", "q3"],
);
expectSame("한 번에 내는 수를 넘지 않는다", sessionIds(recsOf({ stage: 1, due: T }), T).length, Math.min(SESSION_MAX, ALL_IDS.length));
expectSame("복습 날이 없으면 가까운 날짜부터", sessionIds(recsOf(END, { q4: LATER }), T)[0], "q4");

console.log("\n── 표시 문법 ──");
expectSame("핵심 구절 안의 용어", parseText("a [[보안 그룹|sg]]을 {[[콘솔|console]]에서} b"), [
  { key: false, parts: ["a ", { label: "보안 그룹", term: "sg" }, "을 "] },
  { key: true, parts: [{ label: "콘솔", term: "console" }, "에서"] },
  { key: false, parts: [" b"] },
]);

console.log("");
if (failures === 0) console.log("✓ commute-core 모든 픽스처 통과");
else {
  console.error(`✗ commute-core 픽스처 ${failures}건 실패`);
  process.exit(1);
}
