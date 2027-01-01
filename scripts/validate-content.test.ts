/**
 * validate-content 픽스처 — 각 규칙을 고의로 깨뜨린 입력이 실제로 잡히는지,
 * 적법한 입력(빈 quiz 포함)은 통과하는지 확인한다.
 *
 * 실행: `npm run validate:test`. 하나라도 어긋나면 종료 코드 1.
 * (프로덕션 검사가 아니라 검사기 자체의 회귀 테스트다.)
 */
import {
  validateChLinkRefs,
  validateChapterIndex,
  validateChapters,
  validateGlossary,
  validateLabs,
  validateTermRefs,
  validateTracks,
  type Problem,
} from "./validate-content.ts";
import { inlineLabHtml } from "../lib/labs.ts";
import { mixedScopeChapterIds, type TrackDef } from "../content/tracks.ts";
import type {
  ChapterData,
  ChapterMeta,
  GlossaryTerm,
  Question,
  SectionMeta,
  SelfQuizEntry,
  SessionConcept,
  SessionData,
} from "../content/schema.ts";

let failures = 0;

function meta(id: string, prerequisites: string[] = [], over: Partial<ChapterMeta> = {}): ChapterMeta {
  return { id, phase: "P", title: `T-${id}`, domain: "foundation", examWeight: 1 as const, prerequisites, ...over };
}

/** 오리엔테이션 픽스처용 — num "01".."0N" 섹션 N개 (#161 파트 커버리지 검사). */
function sectionsUpTo(n: number): SectionMeta[] {
  return Array.from({ length: n }, (_, i) => section({ num: String(i + 1).padStart(2, "0"), title: `t${i + 1}` }));
}

const OBJECTIVES = ["…을 구분한다", "…을 고른다", "…을 설명한다"];

function question(over: Partial<Question> = {}): Question {
  return {
    id: "q1",
    scope: "mini",
    concept: ["c"],
    scenario: "s",
    choices: ["a", "b", "c", "d"],
    answer: [0],
    explanation: "e",
    ...over,
  };
}

function section(over: Partial<SectionMeta> = {}): SectionMeta {
  return { num: "01", title: "t", sub: "s", freq: "mid", freqLabel: "f", ...over };
}

function concept(over: Partial<SessionConcept> = {}): SessionConcept {
  return { id: "c1", section: "01", q: "질문?", a: "답", ...over };
}

/** 셀프 퀴즈 항목 (#231 — slug 가 필수라 기본값을 준다. 키 검사는 slug 를 덮어써서 한다). */
function selfq(over: Partial<SelfQuizEntry> = {}): SelfQuizEntry {
  return { slug: "sq-a", section: "01", q: "되나?", a: "안 된다", ...over };
}

/** 도식 노드 — role·name 쌍 (#59). 테스트에서는 이름 하나로 둘 다 채운다. */
function dnode(name: string) {
  return { role: `${name} 역할`, name };
}

/** 세션 기본값 — 개념 카드 1장, 도식·혼합 없음 (ch0-1 모양). */
function sess(over: Partial<SessionData> = {}): SessionData {
  return { concepts: [concept()], mixed: [], ...over };
}

function ch(
  chapterMeta: ReturnType<typeof meta>,
  quiz: Question[] = [],
  sections: SectionMeta[] = [section()],
  session?: SessionData,
  selfQuiz?: SelfQuizEntry[]
): ChapterData {
  return { chapterMeta, quiz, sections, session, selfQuiz };
}

function codes(problems: Problem[]): Set<string> {
  return new Set(problems.map((p) => p.code));
}

/** 이 입력이 `code` 위반을 내는지 확인 (검출 케이스). */
function expectCaught(label: string, input: ChapterData[], code: string) {
  const found = codes(validateChapters(input));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

/** 이 입력이 어떤 위반도 내지 않는지 확인 (통과 케이스). */
function expectClean(label: string, input: ChapterData[]) {
  const found = validateChapters(input);
  if (found.length === 0) {
    console.log(`  ✓ ${label} → 통과`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: 통과 기대했으나 위반 ${found.length}건 (${found.map((p) => p.code).join(", ")})`);
  }
}

console.log("── 검출되어야 하는 위반 ──");

// answer 인덱스가 choices 범위 밖
expectCaught("answer 범위 초과", [ch(meta("1-1"), [question({ choices: ["a", "b"], answer: [5] })])], "ANSWER_OUT_OF_RANGE");
expectCaught("answer 음수", [ch(meta("1-1"), [question({ answer: [-1] })])], "ANSWER_OUT_OF_RANGE");

// choiceExplanations 길이 ≠ choices 길이
expectCaught("choiceExplanations 길이 불일치", [ch(meta("1-1"), [question({ choices: ["a", "b", "c", "d"], choiceExplanations: ["x", "y"] })])], "CHOICE_EXPL_LENGTH");

// concept 비어있음
expectCaught("concept 빈 배열", [ch(meta("1-1"), [question({ concept: [] })])], "CONCEPT_EMPTY");
expectCaught("concept 빈 문자열", [ch(meta("1-1"), [question({ concept: ["  "] })])], "CONCEPT_EMPTY");

// prerequisites 가 실존하지 않는 챕터 참조
expectCaught("prereq 미존재 참조", [ch(meta("1-1", ["ghost-9"]))], "PREREQ_MISSING");

// 챕터 id 중복
expectCaught("id 중복", [ch(meta("1-1")), ch(meta("1-1"))], "DUPLICATE_ID");

// 보조 규칙
expectCaught("choices 부족", [ch(meta("1-1"), [question({ choices: ["a"], answer: [0] })])], "CHOICES_TOO_FEW");
expectCaught("answer 빈 배열", [ch(meta("1-1"), [question({ answer: [] })])], "ANSWER_EMPTY");
expectCaught("answer 중복 인덱스", [ch(meta("1-1"), [question({ answer: [1, 1] })])], "ANSWER_DUPLICATE");
expectCaught("prereq 자기참조", [ch(meta("1-1", ["1-1"]))], "PREREQ_SELF");

// 문항 id (#77 — 세션 id 규칙과 대칭)
expectCaught("문항 id 공백", [ch(meta("1-1"), [question({ id: "  " })])], "QUESTION_ID_EMPTY");
expectCaught(
  "문항 id 중복",
  [ch(meta("1-1"), [question({ id: "q1" }), question({ id: "q1", scenario: "s2" })])],
  "QUESTION_ID_DUP"
);

// 문항 값 비어있음 (#77)
expectCaught("scenario 공백", [ch(meta("1-1"), [question({ scenario: "   " })])], "SCENARIO_EMPTY");
expectCaught("explanation 공백", [ch(meta("1-1"), [question({ explanation: "" })])], "EXPLANATION_EMPTY");
expectCaught("choices 항목 빈 문자열", [ch(meta("1-1"), [question({ choices: ["a", "", "c", "d"] })])], "CHOICE_EMPTY");

// choiceExplanations 항목 비어있음 (#145) — 길이는 맞는데 칸이 빈 경우
expectCaught(
  "choiceExpl 항목 빈 문자열",
  [ch(meta("1-1"), [question({ choiceExplanations: ["w", "", "y", "z"] })])],
  "CHOICE_EXPL_EMPTY"
);
expectCaught(
  "choiceExpl 항목 공백만",
  [ch(meta("1-1"), [question({ choiceExplanations: ["w", "x", "   ", "z"] })])],
  "CHOICE_EXPL_EMPTY"
);

// 섹션 규약 (v2)
expectCaught("sections 빈 배열", [ch(meta("1-1"), [], [])], "SECTIONS_EMPTY");
expectCaught("섹션 title 공백", [ch(meta("1-1"), [], [section({ title: "  " })])], "SECTION_TITLE_EMPTY");
expectCaught("섹션 num 공백", [ch(meta("1-1"), [], [section({ num: "" })])], "SECTION_NUM_EMPTY");
expectCaught(
  "섹션 num 중복",
  [ch(meta("1-1"), [], [section(), section({ title: "t2" })])],
  "SECTION_NUM_DUP"
);

// 섹션 num 형식·연속성 (#77)
expectCaught("섹션 num 한 자리", [ch(meta("1-1"), [], [section({ num: "1" })])], "SECTION_NUM_FORMAT");
expectCaught("섹션 num 비숫자", [ch(meta("1-1"), [], [section({ num: "01a" })])], "SECTION_NUM_FORMAT");
expectCaught(
  "섹션 num 시작값 어긋남 (02 부터)",
  [ch(meta("1-1"), [], [section({ num: "02" })])],
  "SECTION_NUM_SEQUENCE"
);
expectCaught(
  "섹션 num 불연속 (01 → 03)",
  [ch(meta("1-1"), [], [section({ num: "01" }), section({ num: "03", title: "t2" })])],
  "SECTION_NUM_SEQUENCE"
);

// 인출 세션 규약 (#58)
expectCaught(
  "concepts.section 이 실존하지 않는 섹션",
  [ch(meta("1-1"), [], [section({ num: "01" })], sess({ concepts: [concept({ section: "99" })] }))],
  "SESSION_SECTION_MISSING"
);
expectCaught(
  "concepts id 중복",
  [ch(meta("1-1"), [], [section()], sess({ concepts: [concept(), concept({ q: "다른 질문?" })] }))],
  "SESSION_ID_DUP"
);
expectCaught(
  "concept id 와 mixed id 충돌 (한 이름공간)",
  [
    ch(meta("1-1"), [], [section()], sess({
      mixed: [{ id: "c1", scenario: "s", service: "svc", why: "w", contrast: "c" }],
    })),
  ],
  "SESSION_ID_DUP"
);
expectCaught(
  "concept q 공백",
  [ch(meta("1-1"), [], [section()], sess({ concepts: [concept({ q: "   " })] }))],
  "SESSION_CONCEPT_EMPTY"
);
expectCaught(
  "concept why.q 공백",
  [ch(meta("1-1"), [], [section()], sess({ concepts: [concept({ why: { q: "   " } })] }))],
  "SESSION_WHY_EMPTY"
);
expectCaught(
  "concept why.a 빈 문자열 (모범답 있으면 비지 않아야)",
  [ch(meta("1-1"), [], [section()], sess({ concepts: [concept({ why: { q: "왜?", a: "" } })] }))],
  "SESSION_WHY_ANSWER_EMPTY"
);
expectCaught(
  "diagram edges 개수 불일치 (nodes-1 아님)",
  [ch(meta("1-1"), [], [section()], sess({ diagram: { prompt: "p", nodes: [dnode("a"), dnode("b"), dnode("c")], edges: ["x"] } }))],
  "SESSION_DIAGRAM_EDGES"
);
expectCaught(
  "diagram nodes 1개 (체인 불성립)",
  [ch(meta("1-1"), [], [section()], sess({ diagram: { prompt: "p", nodes: [dnode("a")], edges: [] } }))],
  "SESSION_DIAGRAM_TOO_SHORT"
);

// 세션 값 비어있음 (#77)
expectCaught(
  "diagram prompt 공백",
  [ch(meta("1-1"), [], [section()], sess({ diagram: { prompt: "  ", nodes: [dnode("a"), dnode("b")], edges: ["x"] } }))],
  "SESSION_DIAGRAM_PROMPT_EMPTY"
);
expectCaught(
  "diagram node role 공백 (#59 — role·name 쌍)",
  [ch(meta("1-1"), [], [section()], sess({ diagram: { prompt: "p", nodes: [{ role: "  ", name: "a" }, dnode("b")], edges: ["x"] } }))],
  "SESSION_DIAGRAM_NODE_EMPTY"
);
expectCaught(
  "mixed scenario 공백",
  [
    ch(meta("1-1"), [], [section()], sess({
      mixed: [{ id: "m1", scenario: "  ", service: "svc", why: "w", contrast: "c" }],
    })),
  ],
  "SESSION_MIXED_EMPTY"
);
expectCaught(
  "mixed contrast 공백",
  [
    ch(meta("1-1"), [], [section()], sess({
      mixed: [{ id: "m1", scenario: "s", service: "svc", why: "w", contrast: "" }],
    })),
  ],
  "SESSION_MIXED_EMPTY"
);

// ── 오리엔테이션 (v3.1, #161) ─────────────────────────────────────────
expectCaught(
  "objectives 2개 (하한 미달)",
  [ch(meta("1-1", [], { objectives: ["a", "b"] }))],
  "OBJECTIVES_COUNT"
);
expectCaught(
  "objectives 6개 (상한 초과)",
  [ch(meta("1-1", [], { objectives: ["a", "b", "c", "d", "e", "f"] }))],
  "OBJECTIVES_COUNT"
);
expectCaught(
  "objectives 항목 공백",
  [ch(meta("1-1", [], { objectives: ["a", "  ", "c"] }))],
  "OBJECTIVE_EMPTY"
);
expectCaught(
  "parts 빈 배열",
  [ch(meta("1-1", [], { parts: [] }))],
  "PARTS_EMPTY"
);
expectCaught(
  "파트 title 공백",
  [ch(meta("1-1", [], { parts: [{ title: " ", from: "01", to: "01" }] }))],
  "PART_TITLE_EMPTY"
);
expectCaught(
  "파트 from 이 미존재 섹션",
  [ch(meta("1-1", [], { parts: [{ title: "p", from: "09", to: "01" }] }), [], sectionsUpTo(2))],
  "PART_SECTION_MISSING"
);
expectCaught(
  "파트 범위 뒤집힘",
  [ch(meta("1-1", [], { parts: [{ title: "p", from: "02", to: "01" }] }), [], sectionsUpTo(2))],
  "PART_RANGE_REVERSED"
);
expectCaught(
  "파트 사이에 빠진 섹션",
  [
    ch(
      meta("1-1", [], { parts: [{ title: "p1", from: "01", to: "01" }, { title: "p2", from: "03", to: "04" }] }),
      [],
      sectionsUpTo(4)
    ),
  ],
  "PART_COVERAGE"
);
expectCaught(
  "파트 범위 겹침",
  [
    ch(
      meta("1-1", [], { parts: [{ title: "p1", from: "01", to: "03" }, { title: "p2", from: "03", to: "04" }] }),
      [],
      sectionsUpTo(4)
    ),
  ],
  "PART_COVERAGE"
);
expectCaught(
  "파트가 첫 섹션부터 시작하지 않음",
  [ch(meta("1-1", [], { parts: [{ title: "p", from: "02", to: "03" }] }), [], sectionsUpTo(3))],
  "PART_COVERAGE"
);
expectCaught(
  "파트가 마지막 섹션까지 덮지 않음",
  [ch(meta("1-1", [], { parts: [{ title: "p", from: "01", to: "02" }] }), [], sectionsUpTo(4))],
  "PART_COVERAGE"
);

// 셀프 퀴즈 yn (#150 — 판정형 표시는 "예"|"아니오"만. TS 밖 데이터 유입 대비 런타임 검사)
expectCaught(
  "selfQuiz yn 허용 밖 값",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ yn: "no" as SelfQuizEntry["yn"] })])],
  "SELFQUIZ_YN_INVALID"
);
expectCaught(
  "selfQuiz yn 빈 문자열",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ yn: "" as SelfQuizEntry["yn"] })])],
  "SELFQUIZ_YN_INVALID"
);

// 셀프 퀴즈 slug (#231 — 진도 저장 키의 뒷부분이라 형식·유일성이 곧 기록의 정합성이다)
expectCaught(
  "selfQuiz slug 에 sq- 접두 없음",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ slug: "s3-basics" })])],
  "SELFQUIZ_SLUG_FORMAT"
);
expectCaught(
  "selfQuiz slug 에 대문자·공백",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ slug: "sq-S3 basics" })])],
  "SELFQUIZ_SLUG_FORMAT"
);
expectCaught(
  "selfQuiz slug 에 전역 키 구분자(:)",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ slug: "sq-a:b" })])],
  "SELFQUIZ_SLUG_FORMAT"
);
expectCaught(
  "selfQuiz slug 비어 있음",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ slug: "" })])],
  "SELFQUIZ_SLUG_FORMAT"
);
expectCaught(
  "selfQuiz slug 가 챕터 내 중복",
  [ch(meta("1-1"), [], [section()], undefined, [selfq({ slug: "sq-a" }), selfq({ slug: "sq-a" })])],
  "QUESTION_KEY_DUP"
);
// 이 케이스가 이 이슈의 핵심 회귀다: quiz 와 selfQuiz 는 `${챕터 id}:${안정 식별자}` 라는
// **한 이름공간**을 쓰므로, 출처가 달라도 키가 겹치면 두 문항이 진도 기록 하나를 덮어쓴다.
expectCaught(
  "selfQuiz slug 가 같은 챕터 quiz 의 안정 식별자와 충돌",
  [ch(meta("1-1"), [question({ slug: "sq-a" })], [section()], undefined, [selfq({ slug: "sq-a" })])],
  "QUESTION_KEY_DUP"
);
// 예약 접두 (PR #233 Codex P2) — **겹치는 셀프 퀴즈가 없어도** 걸려야 한다. 위 충돌 검사만
// 있으면 이 케이스가 통과하고, 그러면 isSelfQuizKey 가 이 퀴즈 문항을 셀프 퀴즈로 오분류해
// 과거 오답 메움에서 빠뜨린다. selfQuiz 를 아예 주지 않는 것이 이 픽스처의 요점이다.
expectCaught(
  "quiz slug 가 셀프 퀴즈 예약 접두를 씀 (겹치는 셀프 퀴즈 없음)",
  [ch(meta("1-1"), [question({ slug: "sq-mine" })], [section()])],
  "QUESTION_KEY_RESERVED_PREFIX"
);
// slug 가 없으면 id 로 떨어지므로(stableQuestionId) id 쪽도 같은 규칙을 받아야 한다
expectCaught(
  "slug 없는 quiz 의 id 가 예약 접두를 씀",
  [ch(meta("1-1"), [question({ id: "sq-1" })], [section()])],
  "QUESTION_KEY_RESERVED_PREFIX"
);

console.log("\n── 통과해야 하는 적법 입력 ──");

// 셀프 퀴즈: yn 태깅·미태깅 혼재는 적법 (#150 — yn 은 optional, 없으면 서술형)
expectClean("정상 selfQuiz(yn 태깅+미태깅 혼재)", [
  ch(meta("1-1"), [], [section()], undefined, [
    selfq({ slug: "sq-a", yn: "아니오" }),
    selfq({ slug: "sq-b", q: "가능한가?", a: "가능하다", yn: "예" }),
    selfq({ slug: "sq-c", q: "무엇인가?", a: "이것" }),
  ]),
]);

// 빈 레지스트리
expectClean("빈 레지스트리", []);

// 빈 quiz 는 적법 (schema: 빈 배열 적법)
expectClean("빈 quiz", [ch(meta("1-1"))]);

// session 없는 챕터는 적법 (ChapterData.session? optional — 점진 이행)
expectClean("session 없음", [ch(meta("1-1"), [], [section()], undefined)]);

// 카드 0장 + 도식 없음 + 혼합 없음 — 전부 빈 세션도 적법
expectClean("빈 session", [ch(meta("1-1"), [], [section()], { concepts: [], mixed: [] })]);

// ch0-1 모양: 카드가 일부 섹션에만 붙고(00 은 생략), diagram·mixed 없음
expectClean("정상 session(섹션 일부에만 카드·도식 없음)", [
  ch(
    meta("1-1"),
    [],
    [section({ num: "00" }), section({ num: "01", title: "t2" })],
    sess({ concepts: [concept({ id: "c1", section: "01" }), concept({ id: "c2", section: "01" })] })
  ),
]);

// 섹션 num 00 시작 + 연속 (#77 — ch0-1 이 동기 서문을 "00" 으로 쓴다)
expectClean("정상 섹션 num(00 시작·4개 연속)", [
  ch(meta("1-1"), [], [
    section({ num: "00" }),
    section({ num: "01", title: "t2" }),
    section({ num: "02", title: "t3" }),
    section({ num: "03", title: "t4" }),
  ]),
]);

// why 정교화 질문만 (모범답 미기입 — 콘텐츠 이행 전 상태)
expectClean("정상 session(why 질문만)", [
  ch(meta("1-1"), [], [section()], sess({ concepts: [concept({ why: { q: "왜 그럴까요?" } })] })),
]);

// why 질문 + 모범답 (신형식 완성)
expectClean("정상 session(why 질문+모범답)", [
  ch(
    meta("1-1"),
    [],
    [section()],
    sess({ concepts: [concept({ why: { q: "왜 그럴까요?", a: "…이기 때문." } })] })
  ),
]);

// 선형 체인 도식 + 혼합 — edges = nodes - 1
expectClean("정상 session(도식·혼합 포함)", [
  ch(meta("1-1"), [], [section()], {
    concepts: [concept()],
    diagram: { prompt: "p", nodes: [dnode("a"), dnode("b"), dnode("c")], edges: ["x", "y"] },
    mixed: [{ id: "m1", scenario: "s", service: "svc", why: "w", contrast: "c" }],
  }),
]);

// 오리엔테이션 없음 = 점진 적용 중 (v3.1 필드는 전부 optional)
expectClean("오리엔테이션 없음", [ch(meta("1-1"), [], sectionsUpTo(4))]);

// objectives 3개·5개 (경계값) + 전 섹션을 덮는 파트 3개 (한 섹션짜리 파트 포함)
expectClean("정상 오리엔테이션(objectives 3개·파트 연속 커버)", [
  ch(
    meta("1-1", [], {
      objectives: OBJECTIVES,
      parts: [
        { title: "p1", from: "01", to: "02" },
        { title: "p2", from: "03", to: "03" },
        { title: "p3", from: "04", to: "05" },
      ],
    }),
    [],
    sectionsUpTo(5)
  ),
]);
expectClean("정상 오리엔테이션(objectives 5개·파트 없음)", [
  ch(meta("1-1", [], { objectives: [...OBJECTIVES, "…을 비교한다", "…을 판단한다"] }), [], sectionsUpTo(3)),
]);

// choiceExplanations 는 optional (schema.ts) — 필드 자체를 생략한 문항은 적법하다.
// 있을 때 네 칸이 다 차 있으면 역시 적법 (#145 가 잡는 건 "있는데 빈 칸"뿐).
expectClean("choiceExpl 생략", [ch(meta("1-1"), [question()])]);
expectClean("choiceExpl 네 칸 모두 채움", [ch(meta("1-1"), [question({ choiceExplanations: ["w", "x", "y", "z"] })])]);

// 완전한 정상 챕터 — 복수정답 + choiceExplanations 일치 + 실존 prereq + 다중 섹션
expectClean("정상 챕터(복수정답·prereq·choiceExpl·다중 섹션)", [
  ch(meta("1-1")),
  ch(
    meta("1-2", ["1-1"]),
    [
      question({ id: "q1", answer: [0, 2], choiceExplanations: ["w", "x", "y", "z"] }),
      question({ id: "q2", scope: "final", concept: ["a", "b"] }),
    ],
    [section(), section({ num: "02", title: "t2" })]
  ),
]);

// ── 용어집 (#57 결정 1 — validateGlossary) ──────────────────────────────────

function gterm(over: Partial<GlossaryTerm> = {}): GlossaryTerm {
  return { id: "s3", term: "S3", short: "설명 한 줄", ...over };
}

/** 용어집 검사는 chapters 를 함께 받는다 (chapterId 실존 검증) — 픽스처 챕터는 "1-1" 하나. */
const GLOSSARY_CHAPTERS = [ch(meta("1-1"))];

function expectGlossaryCaught(label: string, terms: GlossaryTerm[], code: string) {
  const found = codes(validateGlossary(terms, GLOSSARY_CHAPTERS));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

function expectGlossaryClean(label: string, terms: GlossaryTerm[]) {
  const found = validateGlossary(terms, GLOSSARY_CHAPTERS);
  if (found.length === 0) {
    console.log(`  ✓ ${label} → 통과`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: 통과 기대했으나 위반 ${found.length}건 (${found.map((p) => p.code).join(", ")})`);
  }
}

console.log("\n── 용어집: 검출되어야 하는 위반 ──");

expectGlossaryCaught("id 빈 문자열", [gterm({ id: "  " })], "GLOSSARY_ID_EMPTY");
expectGlossaryCaught("id 대문자", [gterm({ id: "S3" })], "GLOSSARY_ID_FORMAT");
expectGlossaryCaught("id 공백 포함", [gterm({ id: "edge location" })], "GLOSSARY_ID_FORMAT");
expectGlossaryCaught("id 특수문자($LATEST)", [gterm({ id: "$latest" })], "GLOSSARY_ID_FORMAT");
expectGlossaryCaught("id 중복", [gterm(), gterm({ term: "다른 용어" })], "GLOSSARY_ID_DUP");
expectGlossaryCaught("term 빈 문자열", [gterm({ term: " " })], "GLOSSARY_TERM_EMPTY");
expectGlossaryCaught("term 표기 중복", [gterm(), gterm({ id: "s3-dup" })], "GLOSSARY_TERM_DUP");
expectGlossaryCaught("term 공백 변형 중복", [gterm(), gterm({ id: "s3-b", term: "S3 " })], "GLOSSARY_TERM_DUP");
expectGlossaryCaught("short 빈 문자열", [gterm({ short: "" })], "GLOSSARY_SHORT_EMPTY");
expectGlossaryCaught("full 빈 문자열", [gterm({ full: " " })], "GLOSSARY_FIELD_EMPTY");
expectGlossaryCaught("detail 빈 문자열", [gterm({ detail: "" })], "GLOSSARY_FIELD_EMPTY");
expectGlossaryCaught("chapterId 미존재 참조", [gterm({ chapterId: "ghost-9" })], "GLOSSARY_CHAPTER_MISSING");

console.log("\n── 용어집: 통과해야 하는 케이스 ──");

// 빈 용어집도 적법 — 데이터가 채워지기 전 상태에서 검사기가 죽지 않아야 한다
expectGlossaryClean("빈 용어집", []);
// 필수 필드만 (full·detail·chapterId 전부 생략) — optional 생략은 적법한 표현
expectGlossaryClean("필수 필드만", [gterm()]);
// 전 필드 + 실존 chapterId + 케밥 케이스 id
expectGlossaryClean("전 필드(실존 chapterId·케밥 id)", [
  gterm({
    id: "edge-location",
    term: "엣지 로케이션",
    full: "Edge Location",
    short: "사용자 가까이에 둔 캐시 거점.",
    detail: "문단 하나.\n\n문단 둘.",
    chapterId: "1-1",
  }),
]);

// ── 본문 Term 참조 (#193 — validateTermRefs) ────────────────────────────────

const TERM_IDS = new Set(["region", "s3"]);

function srcFile(source: string, path = "content/chapters/ch1-1/sections/01.mdx") {
  return [{ path, source }];
}

function expectTermCaught(label: string, files: { path: string; source: string }[], code: string) {
  const found = codes(validateTermRefs(files, TERM_IDS));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

function expectTermClean(label: string, files: { path: string; source: string }[]) {
  const found = validateTermRefs(files, TERM_IDS);
  if (found.length === 0) {
    console.log(`  ✓ ${label} → 통과`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: 통과 기대했으나 위반 ${found.length}건 (${found.map((p) => p.code).join(", ")})`);
  }
}

console.log("\n── Term 참조: 검출되어야 하는 위반 ──");

expectTermCaught("없는 id 참조", srcFile('<Term id="ghost">유령</Term>'), "TERM_REF_UNKNOWN");
expectTermCaught("동적 id 표현", srcFile("<Term id={termId}>리전</Term>"), "TERM_REF_UNPARSEABLE");
expectTermCaught("id 속성 누락", srcFile("<Term>리전</Term>"), "TERM_REF_UNPARSEABLE");
// 리터럴 id가 있어도 스프레드가 런타임에 덮어쓸 수 있다 (PR #213 Codex) — 표현식 일체 금지
expectTermCaught("리터럴 id + 스프레드", srcFile('<Term id="region" {...props}>리전</Term>'), "TERM_REF_UNPARSEABLE");
// 별칭·네임스페이스 import 는 <Term 스캔을 우회한다 (PR #213 Codex 라운드 5) — import 자체를 잡는다
expectTermCaught(
  "별칭 import",
  srcFile('import { Term as GlossaryTerm } from "../../interactive";\n<GlossaryTerm id={x} />'),
  "TERM_IMPORT_ALIASED"
);
expectTermCaught(
  "네임스페이스 import",
  srcFile('import * as I from "../../interactive";\n<I.Term id={x} />'),
  "TERM_IMPORT_ALIASED"
);
expectTermCaught(
  "여러 참조 중 하나만 위반",
  srcFile('<Term id="region">리전</Term>과 <Term id="ghost">유령</Term>'),
  "TERM_REF_UNKNOWN"
);

console.log("\n── Term 참조: 통과해야 하는 케이스 ──");

expectTermClean("실존 id 참조", srcFile('<Term id="region">리전</Term>'));
expectTermClean("children 생략(self-closing)", srcFile('<Term id="s3" />'));
expectTermClean("속성 줄바꿈", srcFile('<Term\n  id="region"\n>리전</Term>'));
expectTermClean("Term 미사용 파일", srcFile("일반 본문 문단. TermX 나 </Term> 비슷한 문자열은 무해."));
expectTermClean("유사 컴포넌트명(TermCard)은 무시", srcFile('<TermCard id="ghost" />'));

// ── 챕터 상호 참조 (#230 — validateChLinkRefs) ──────────────────────────────

/** ch0-1 은 본문 섹션 2개, ch0-2 는 4개인 픽스처. */
const CHLINK_CHAPTERS = [
  { chapterMeta: { id: "ch0-1" }, sections: sectionsUpTo(2) },
  { chapterMeta: { id: "ch0-2" }, sections: sectionsUpTo(4) },
];

function expectChLinkCaught(label: string, source: string, code: string) {
  const found = codes(validateChLinkRefs(srcFile(source), CHLINK_CHAPTERS));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

function expectChLinkClean(label: string, source: string) {
  const found = validateChLinkRefs(srcFile(source), CHLINK_CHAPTERS);
  if (found.length === 0) {
    console.log(`  ✓ ${label} → 통과`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: 통과 기대했으나 위반 ${found.length}건 (${found.map((p) => p.code).join(", ")})`);
  }
}

console.log("\n── 챕터 상호 참조: 검출되어야 하는 위반 ──");

expectChLinkCaught("없는 챕터 id", '<ChLink id="ch9-9">유령</ChLink>', "CHLINK_REF_UNKNOWN");
expectChLinkCaught("sec 이 섹션 수 초과", '<ChLink id="ch0-1" sec={3}>ch0-1 §03</ChLink>', "CHLINK_SEC_OUT_OF_RANGE");
expectChLinkCaught("sec 이 0", '<ChLink id="ch0-1" sec={0}>ch0-1</ChLink>', "CHLINK_SEC_OUT_OF_RANGE");
expectChLinkCaught("동적 id 표현", "<ChLink id={cid}>챕터</ChLink>", "CHLINK_REF_UNPARSEABLE");
expectChLinkCaught("id 속성 누락", "<ChLink>챕터</ChLink>", "CHLINK_REF_UNPARSEABLE");
// sec={N} 만 걷어내므로 그 밖의 표현식은 그대로 남아 잡힌다
expectChLinkCaught("리터럴 id + 스프레드", '<ChLink id="ch0-1" {...props}>ch0-1</ChLink>', "CHLINK_REF_UNPARSEABLE");
expectChLinkCaught("동적 sec 표현", '<ChLink id="ch0-1" sec={n}>ch0-1</ChLink>', "CHLINK_REF_UNPARSEABLE");
expectChLinkCaught("문구 없는 self-closing", '<ChLink id="ch0-1" sec={1} />', "CHLINK_REF_UNPARSEABLE");
expectChLinkCaught(
  "별칭 import",
  'import { ChLink as C } from "../../ui";\n<C id={x} />',
  "CHLINK_IMPORT_ALIASED"
);
// 네임스페이스 import 는 <UI.ChLink> 라 태그 스캔을 통째로 우회한다 (PR #232 Codex 라운드 2)
expectChLinkCaught(
  "네임스페이스 import",
  'import * as UI from "../../ui";\n<UI.ChLink id={bad} sec={9}>x</UI.ChLink>',
  "CHLINK_IMPORT_ALIASED"
);
// ChLink 의 집은 이제 interactive.tsx 다 (#248) — 그쪽 네임스페이스 import 도 같은 우회로다
expectChLinkCaught(
  "네임스페이스 import (interactive)",
  'import * as I from "../../interactive";\n<I.ChLink id={bad} sec={9}>x</I.ChLink>',
  "CHLINK_IMPORT_ALIASED"
);
// 범위 검사만으로는 못 잡는 사고 — 앞에 섹션이 끼어들어 sec 이 밀려도 1..count 안이다
expectChLinkCaught("밀린 sec (문구와 불일치)", '<ChLink id="ch0-1" sec={2}>ch0-1 §01</ChLink>', "CHLINK_SEC_MISMATCH");
expectChLinkCaught("문구에 §NN 없음", '<ChLink id="ch0-2" sec={3}>역할</ChLink>', "CHLINK_SEC_UNDECLARED");

console.log("\n── 챕터 상호 참조: 통과해야 하는 케이스 ──");

expectChLinkClean("sec 없는 챕터 링크", '<ChLink id="ch0-2">ch0-2</ChLink>');
expectChLinkClean("범위 안의 sec + 일치하는 문구", '<ChLink id="ch0-2" sec={4}>ch0-2 §04</ChLink>');
expectChLinkClean("하한 경계(sec=1)", '<ChLink id="ch0-1" sec={1}>ch0-1 §01</ChLink>');
expectChLinkClean("속성 줄바꿈", '<ChLink\n  id="ch0-1"\n  sec={2}\n>ch0-1 §02</ChLink>');
expectChLinkClean("개념어 문구 + §NN 표기", '<ChLink id="ch0-2" sec={3}>AssumeRole — ch0-2 §03</ChLink>');
expectChLinkClean("문구 안에 태그가 섞여도", '<ChLink id="ch0-2" sec={3}><b>역할</b>(ch0-2 §03)</ChLink>');
expectChLinkClean("ChLink 미사용 파일", "일반 본문 문단.");
expectChLinkClean("유사 컴포넌트명(ChLinkCard)은 무시", '<ChLinkCard id="ch9-9">x</ChLinkCard>');

// ── 챕터 미리 보기 색인 (#248 — validateChapterIndex) ────────────────────────

/** 레지스트리 쪽 픽스처 — 챕터 2개(ch0-1 섹션 2개, ch0-2 섹션 4개). */
const INDEX_CHAPTERS = [
  { chapterMeta: { id: "ch0-1", title: "AWS 기초" }, sections: sectionsUpTo(2) },
  { chapterMeta: { id: "ch0-2", title: "IAM" }, sections: sectionsUpTo(4) },
];

/** 그 레지스트리와 맞는 색인 (over 로 한 항목만 어긋뜨려 쓴다). */
function indexOf(over: Partial<{ id: string; title: string; sections: { num: string }[] }>[] = []) {
  return INDEX_CHAPTERS.map(({ chapterMeta, sections }, i) => ({
    id: chapterMeta.id,
    title: chapterMeta.title,
    sections: sections.map((s) => ({ num: s.num })),
    ...(over[i] ?? {}),
  }));
}

function expectIndexCaught(label: string, index: ReturnType<typeof indexOf>, code: string) {
  const found = codes(validateChapterIndex(INDEX_CHAPTERS, index));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

console.log("\n── 챕터 미리 보기 색인: 검출되어야 하는 위반 ──");

expectIndexCaught("색인에 빠진 챕터", indexOf().slice(0, 1), "CHAPTER_INDEX_MISSING");
expectIndexCaught("낡은 제목", indexOf([{ title: "옛 제목" }]), "CHAPTER_INDEX_STALE");
expectIndexCaught("섹션이 밀린 색인", indexOf([{ sections: [{ num: "01" }] }]), "CHAPTER_INDEX_STALE");
expectIndexCaught(
  "레지스트리에 없는 챕터",
  [...indexOf(), { id: "ch9-9", title: "유령", sections: [] }],
  "CHAPTER_INDEX_ORPHAN"
);
// 앞엣것이 낡고 뒤엣것이 맞는 중복 — Map(뒤엣것 승) 대조는 통과시키지만 시트는 find(앞엣것)를
// 읽어 낡은 미리 보기를 보여 준다. 검출되어야 하는 것은 바로 이 배치다 (PR #264 Codex P2).
expectIndexCaught(
  "같은 id 가 두 번 (앞엣것이 낡음)",
  [{ ...indexOf()[0], title: "옛 제목" }, ...indexOf()],
  "CHAPTER_INDEX_DUPLICATE"
);

console.log("\n── 챕터 미리 보기 색인: 통과해야 하는 케이스 ──");

const indexClean = validateChapterIndex(INDEX_CHAPTERS, indexOf());
if (indexClean.length === 0) {
  console.log("  ✓ 레지스트리와 일치하는 색인 → 통과");
} else {
  failures++;
  console.error(`  ✗ 일치하는 색인: 통과 기대했으나 위반 ${indexClean.length}건`);
}

// ── 트랙 설정 정합성 & 혼합 복습 스코프 (validateTracks / mixedScopeChapterIds) ──

const TRACK_CHAPTERS = [
  { chapterMeta: { id: "ch0-1" } },
  { chapterMeta: { id: "ch0-2" } },
  { chapterMeta: { id: "saa-1-1" } },
];

const VALID_TRACKS: TrackDef[] = [
  {
    id: "saa-c03",
    queryAlias: "saa",
    shortLabel: "SAA-C03",
    title: "SAA",
    subtitle: "SAA",
    description: "SAA",
    domains: {},
    chapterIds: ["saa-1-1"],
  },
  {
    id: "dva-c03",
    queryAlias: "dva",
    shortLabel: "DVA-C03",
    title: "DVA",
    subtitle: "DVA",
    description: "DVA",
    domains: {},
    chapterIds: ["ch0-2"],
  },
  {
    id: "foundation",
    queryAlias: "foundation",
    shortLabel: "AWS 기초",
    title: "기초",
    subtitle: "기초",
    description: "기초",
    domains: {},
    chapterIds: ["ch0-1"],
  },
];

function expectTrackCaught(
  label: string,
  trackList: { id: string; queryAlias: string; chapterIds: string[] }[],
  code: string
) {
  const found = codes(validateTracks(TRACK_CHAPTERS, trackList));
  if (found.has(code)) {
    console.log(`  ✓ ${label} → ${code}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}: ${code} 기대했으나 미검출 (검출: ${[...found].join(", ") || "없음"})`);
  }
}

console.log("\n── 트랙 설정: 검출되어야 하는 위반 ──");

expectTrackCaught(
  "없는 챕터 참조",
  [{ id: "saa-c03", queryAlias: "saa", chapterIds: ["saa-1-1", "ghost"] }, VALID_TRACKS[1], VALID_TRACKS[2]],
  "TRACK_CHAPTER_UNKNOWN"
);
expectTrackCaught(
  "두 트랙 중복 소속",
  [{ id: "saa-c03", queryAlias: "saa", chapterIds: ["saa-1-1", "ch0-2"] }, VALID_TRACKS[1], VALID_TRACKS[2]],
  "TRACK_CHAPTER_DUPLICATE"
);
expectTrackCaught(
  "어느 트랙에도 없는 고아 챕터",
  [{ id: "saa-c03", queryAlias: "saa", chapterIds: [] }, VALID_TRACKS[1], VALID_TRACKS[2]],
  "TRACK_CHAPTER_UNASSIGNED"
);
expectTrackCaught(
  "중복 queryAlias",
  [
    VALID_TRACKS[0],
    { id: "dva-c03", queryAlias: "saa", chapterIds: ["ch0-2"] },
    VALID_TRACKS[2],
  ],
  "TRACK_ID_DUPLICATE"
);
expectTrackCaught(
  "queryAlias 가 다른 트랙의 id 를 가림 (이름공간 충돌)",
  [
    { id: "saa-c03", queryAlias: " dva-c03 ", chapterIds: ["saa-1-1"] },
    VALID_TRACKS[1],
    VALID_TRACKS[2],
  ],
  "TRACK_ID_DUPLICATE"
);
expectTrackCaught(
  "빈 queryAlias",
  [
    { id: "saa-c03", queryAlias: "   ", chapterIds: ["saa-1-1"] },
    VALID_TRACKS[1],
    VALID_TRACKS[2],
  ],
  "TRACK_ID_INVALID"
);

console.log("\n── 트랙 설정 & 혼합 복습 스코프: 통과해야 하는 케이스 ──");

const tracksClean = validateTracks(TRACK_CHAPTERS, VALID_TRACKS);
if (tracksClean.length === 0) {
  console.log("  ✓ 레지스트리와 일치하는 트랙 설정 → 통과");
} else {
  failures++;
  console.error(`  ✗ 일치하는 트랙 설정: 통과 기대했으나 위반 ${tracksClean.length}건`);
}

// 빈 트랙 허용 (SAA 초기 상태) — 레지스트리에 있는 챕터만 빠짐없이 소속되면 적법
const emptyTrackOk = validateTracks(
  [{ chapterMeta: { id: "ch0-1" } }, { chapterMeta: { id: "ch0-2" } }],
  [{ ...VALID_TRACKS[0], chapterIds: [] }, VALID_TRACKS[1], VALID_TRACKS[2]]
);
if (emptyTrackOk.length === 0) {
  console.log("  ✓ 빈 트랙 포함 적법 설정 → 통과");
} else {
  failures++;
  console.error(`  ✗ 빈 트랙 설정: 통과 기대했으나 위반 ${emptyTrackOk.length}건`);
}

// mixedScopeChapterIds: 다중 챕터 트랙에서 컷오프(뒤 챕터 제외) + 타 트랙 격리 + foundation 상속 확인
const MULTI_CHAPTER_TRACKS: TrackDef[] = [
  { ...VALID_TRACKS[0], chapterIds: ["saa-1-1", "saa-1-2"] },
  { ...VALID_TRACKS[1], chapterIds: ["ch0-2", "ch1-1"] },
  { ...VALID_TRACKS[2], chapterIds: ["ch0-1", "ch0-0"] },
];
const saa1Scope = mixedScopeChapterIds("saa-1-1", MULTI_CHAPTER_TRACKS).join(",");
const saa2Scope = mixedScopeChapterIds("saa-1-2", MULTI_CHAPTER_TRACKS).join(",");
const dva1Scope = mixedScopeChapterIds("ch0-2", MULTI_CHAPTER_TRACKS).join(",");
const dva2Scope = mixedScopeChapterIds("ch1-1", MULTI_CHAPTER_TRACKS).join(",");
const fnd1Scope = mixedScopeChapterIds("ch0-1", MULTI_CHAPTER_TRACKS).join(",");
const fnd2Scope = mixedScopeChapterIds("ch0-0", MULTI_CHAPTER_TRACKS).join(",");
if (
  saa1Scope === "ch0-1,ch0-0,saa-1-1" &&
  saa2Scope === "ch0-1,ch0-0,saa-1-1,saa-1-2" &&
  dva1Scope === "ch0-1,ch0-0,ch0-2" &&
  dva2Scope === "ch0-1,ch0-0,ch0-2,ch1-1" &&
  fnd1Scope === "ch0-1" &&
  fnd2Scope === "ch0-1,ch0-0"
) {
  console.log("  ✓ mixedScopeChapterIds 다중 챕터 컷오프·트랙 격리 → 통과");
} else {
  failures++;
  console.error(
    `  ✗ mixedScopeChapterIds 어긋남: saa1=[${saa1Scope}] saa2=[${saa2Scope}] dva1=[${dva1Scope}] dva2=[${dva2Scope}] fnd1=[${fnd1Scope}] fnd2=[${fnd2Scope}]`
  );
}

// ── 실습 (validateLabs) ─────────────────────────────────────────────────────
const LAB = { id: "lab-a", trackId: "saa-c03" };
const LAB_FILES: Record<string, string> = {
  "index.html":
    '<link rel="stylesheet" href="s.css"><link rel="icon" href="data:,">' +
    '<a href="https://docs.aws.amazon.com/">d</a><script src="a.js"></script>',
  "s.css": "a{marker-end:url(#ah)}",
  "a.js": "localStorage.setItem('lab.v1', '$&'); const t = `<a href=\"x\">`;",
};

/** 파일 일부를 바꿔 끼운 실습 하나를 검사한다. null = 파일 삭제. */
function labCodes(files: Record<string, string | null> = {}, defs = [LAB]): Set<string> {
  const all: Record<string, string | null> = { ...LAB_FILES, ...files };
  return codes(
    validateLabs(defs, [{ id: "saa-c03" }], (_id, file) => {
      const body = all[file];
      if (body == null) throw new Error(`없는 파일 ${file}`);
      return body;
    }),
  );
}

function expectLab(label: string, found: Set<string>, code: string | null) {
  const ok = code === null ? found.size === 0 : found.has(code);
  if (ok) console.log(`  ✓ ${label}`);
  else {
    failures++;
    console.error(`  ✗ ${label}: 기대 ${code ?? "통과"}, 실제 [${[...found].join(", ")}]`);
  }
}

console.log("\n── 실습 ──");
expectLab("정상 실습 → 통과", labCodes(), null);
// 함수형 replacer — 코드 속 `$&` 가 치환되지 않고 그대로 실려야 한다
expectLab(
  "인라인이 $& 를 보존",
  inlineLabHtml(LAB_FILES["index.html"], (n) => LAB_FILES[n]).includes("'$&'") ? new Set() : new Set(["MANGLED"]),
  null,
);
expectLab("id 형식", labCodes({}, [{ ...LAB, id: "Lab_A" }]), "LAB_ID_INVALID");
expectLab("id 중복", labCodes({}, [LAB, LAB]), "LAB_ID_DUPLICATE");
expectLab("없는 트랙", labCodes({}, [{ ...LAB, trackId: "nope" }]), "LAB_TRACK_UNKNOWN");
expectLab("없는 파일", labCodes({ "a.js": null }), "LAB_LOAD");
expectLab("JS 속 </script", labCodes({ "a.js": "x='</SCRIPT>'" }), "LAB_LOAD");
expectLab("CSS 속 </style", labCodes({ "s.css": "/* </style> */" }), "LAB_LOAD");
expectLab("상대 이미지 참조", labCodes({ "index.html": '<img src="a.png">' }), "LAB_LOAD");
expectLab("외부 스크립트", labCodes({ "index.html": '<script src="https://x.example/a.js"></script>' }), "LAB_LOAD");
expectLab("외부 스타일", labCodes({ "index.html": '<link rel="stylesheet" href="https://x.example/a.css">' }), "LAB_LOAD");
expectLab("CSS 외부 url()", labCodes({ "s.css": "a{background:url(https://x.example/a.png)}" }), "LAB_LOAD");
expectLab("DVA 저장 키", labCodes({ "a.js": "localStorage.getItem('dva.progress.v1')" }), "LAB_STORAGE_FORBIDDEN");
expectLab("localStorage.clear", labCodes({ "a.js": "localStorage.clear()" }), "LAB_STORAGE_FORBIDDEN");
expectLab("테마 키", labCodes({ "a.js": "localStorage.setItem('theme','dark')" }), "LAB_STORAGE_FORBIDDEN");

// ── 복습 (kind "review") — HTML 대신 문제 데이터를 본다 ─────────────────────
const REVIEW_LAB = { id: "review-a", trackId: "saa-c03", kind: "review" as const };
const reviewCase = (over: Record<string, unknown> = {}) => ({
  answer: "a",
  text: "[[말|k]] 를 {핵심} 적는다",
  why: { b: "아니다" },
  doc: "x.html",
  ...over,
});
const reviewData = (over: Record<string, unknown> = {}, ids = ["q1"]) => ({
  terms: { k: ["말", "뜻"] },
  questions: ids.map((id) => ({ id, choices: { a: [], b: [] }, base: reviewCase(over), flip: reviewCase() })),
});
const reviewCodes = (data?: ReturnType<typeof reviewData>) =>
  codes(
    validateLabs([REVIEW_LAB], [{ id: "saa-c03" }], () => {
      throw new Error("복습은 HTML 을 읽지 않는다");
    }, data ? { "review-a": data } : {}),
  );

expectLab("정상 복습 → 통과 (HTML 안 읽음)", reviewCodes(reviewData()), null);
expectLab("복습 데이터 없음", reviewCodes(), "REVIEW_DATA_MISSING");
expectLab("문제 id 중복", reviewCodes(reviewData({}, ["q1", "q1"])), "REVIEW_ID_DUPLICATE");
expectLab("선택지에 없는 정답", reviewCodes(reviewData({ answer: "z" })), "REVIEW_ANSWER_UNKNOWN");
expectLab("why 누락", reviewCodes(reviewData({ why: {} })), "REVIEW_WHY_MISMATCH");
expectLab("why 에 정답 포함", reviewCodes(reviewData({ why: { a: "x", b: "y" } })), "REVIEW_WHY_MISMATCH");
expectLab("없는 용어 키", reviewCodes(reviewData({ text: "[[말|zz]] {핵심}" })), "REVIEW_TERM_UNKNOWN");
expectLab("핵심 구절 없음", reviewCodes(reviewData({ text: "[[말|k]]" })), "REVIEW_KEY_PHRASE");
expectLab("핵심 구절 둘", reviewCodes(reviewData({ text: "{a} {b}" })), "REVIEW_KEY_PHRASE");
expectLab("doc 비어 있음", reviewCodes(reviewData({ doc: "" })), "REVIEW_DOC_MISSING");

const noHtml = () => {
  throw new Error("복습은 HTML 을 읽지 않는다");
};
const REVIEW_B = { ...REVIEW_LAB, id: "review-b" };
const twoDecks = (idsB: string[], defs = [REVIEW_LAB, REVIEW_B]) =>
  codes(validateLabs(defs, [{ id: "saa-c03" }], noHtml, { "review-a": reviewData(), "review-b": reviewData({}, idsB) }));
expectLab("섹션이 달라도 문제 id 공유 금지", twoDecks(["q1"]), "REVIEW_ID_SHARED");
expectLab("섹션마다 다른 문제 id → 통과", twoDecks(["b1"]), null);
expectLab("실습 목록에 없는 묶음", twoDecks(["b1"], [REVIEW_LAB]), "REVIEW_LAB_MISSING");
expectLab(
  "오늘의 복습은 자기 데이터가 없어도 된다",
  codes(validateLabs([{ ...REVIEW_LAB, kind: "today" as const }], [{ id: "saa-c03" }], noHtml)),
  null,
);

// ── 그림 카드 (kind "cards") ─────────────────────
const CARD_LAB = { id: "cards-a", trackId: "saa-c03", kind: "cards" as const };
const card = (over: Record<string, unknown> = {}) => ({
  id: "c1", options: { a: "가" }, views: { a: {} }, doc: "https://docs.aws.amazon.com/x.html", ...over,
});
const cardCodes = (cards?: ReturnType<typeof card>[], defs = [CARD_LAB]) =>
  codes(validateLabs(defs, [{ id: "saa-c03" }], noHtml, {}, cards ? { "cards-a": { cards } } : {}));
expectLab("정상 카드 → 통과", cardCodes([card()]), null);
expectLab("카드 데이터 없음", cardCodes(), "CARDS_DATA_MISSING");
expectLab("실습 목록에 없는 카드 묶음", cardCodes([card()], []), "CARDS_LAB_MISSING");
expectLab("카드 id 중복", cardCodes([card(), card()]), "CARD_ID_DUPLICATE");
expectLab("그림 없는 옵션", cardCodes([card({ views: {} })]), "CARD_VIEW_MISMATCH");
expectLab("공식 문서가 아닌 주소", cardCodes([card({ doc: "https://example.com" })]), "CARD_DOC_INVALID");

console.log("");
if (failures === 0) {
  console.log("✓ 모든 픽스처 통과");
} else {
  console.error(`✗ 픽스처 ${failures}건 실패`);
  process.exit(1);
}
