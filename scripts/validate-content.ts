/**
 * 콘텐츠 규약 정적 검사 — tsc가 못 잡는 "값 수준" 계약 위반을 잡는다.
 * 정본 계약: content/schema.ts. 여기서는 그 계약이 값에서 지켜지는지 검사한다.
 *
 * 실행: `npm run validate` (build 앞에 자동 연결됨).
 * 순수 함수 validateChapters()를 export 해 픽스처(*.test.ts)가 직접 먹인다.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { LabKind } from "../content/labs.ts";
import type { ChapterData, GlossaryTerm, SectionMeta } from "../content/schema.ts";
// 저장 키 규칙의 정본을 그대로 쓴다 — 여기서 규칙을 베끼면 게이트가 실물과 어긋난다.
import { SELF_QUIZ_PREFIX, stableQuestionId } from "../lib/progress/keys.ts";
import { inlineLabHtml } from "../lib/labs.ts";

export interface Problem {
  chapterId: string;   // 위반이 속한 챕터 id (id 유일성 위반 등 전역 검사는 대표 id)
  code: string;        // 기계 판독용 코드 (픽스처가 이걸로 규칙별 검출을 확인)
  message: string;     // 사람 판독용 설명
}

/** 섹션 num 표기 — 제로패딩 2자리 이상 숫자 ("00"·"01"·"10"). schema.ts SectionMeta.num 참조. */
const SECTION_NUM_FORMAT = /^\d{2,}$/;

/**
 * 챕터 레지스트리 전체를 정적 검사한다. 위반 목록을 돌려준다(빈 배열 = 통과).
 * 던지지 않는다 — 호출부가 종료 코드를 정한다.
 */
export function validateChapters(chapters: ChapterData[]): Problem[] {
  const problems: Problem[] = [];

  // ── 전역: 챕터 id 유일 ────────────────────────────────────────────────
  const seen = new Map<string, number>();
  for (const { chapterMeta } of chapters) {
    seen.set(chapterMeta.id, (seen.get(chapterMeta.id) ?? 0) + 1);
  }
  for (const [id, count] of seen) {
    if (count > 1) {
      problems.push({
        chapterId: id,
        code: "DUPLICATE_ID",
        message: `챕터 id "${id}" 가 ${count}번 등장 — 리포 전역 유일해야 함`,
      });
    }
    // 전역 문항 키가 `${chapterId}:${questionId}` 라서(lib/progress/keys.ts) 두 성분 중
    // 어느 쪽에든 ":" 가 있으면 합성이 단사가 아니게 된다 — 챕터 "a"의 문항 "b:c" 와
    // 챕터 "a:b"의 문항 "c" 가 같은 키 "a:b:c" 를 만들어 진도가 서로를 덮어쓴다
    // (PR #202 Codex P2). 유일성 검사만으로는 못 잡으므로 구분자 자체를 금지한다.
    if (id.includes(":")) {
      problems.push({
        chapterId: id,
        code: "CHAPTER_ID_DELIMITER",
        message: `챕터 id "${id}" 에 ":" 사용 — 전역 문항 키의 구분자라 쓸 수 없음`,
      });
    }
  }

  // 실존 챕터 id 집합 (prerequisites 참조 검증용)
  const knownIds = new Set(chapters.map((c) => c.chapterMeta.id));

  for (const { chapterMeta, quiz, sections, session, selfQuiz } of chapters) {
    const cid = chapterMeta.id;

    // ── 섹션 규약 (v2): 최소 1개, 제목 비지 않음, num 챕터 내 유일 ──────
    if (sections.length === 0) {
      problems.push({
        chapterId: cid,
        code: "SECTIONS_EMPTY",
        message: `sections 가 비어 있음 — 섹션 최소 1개 필요 (규약 v2)`,
      });
    }
    const numSeen = new Set<string>();
    sections.forEach((s, i) => {
      if (s.title.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "SECTION_TITLE_EMPTY",
          message: `sections[${i}]: title 이 비어 있음`,
        });
      }
      if (s.num.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "SECTION_NUM_EMPTY",
          message: `sections[${i}]: num 이 비어 있음`,
        });
      } else {
        // 제로패딩 2자리 이상 숫자만 — num 은 mdx 파일명(sections/NN.mdx)과 같은 문자열이라
        // "1"·"1a" 같은 표기는 파일명·목차·라우트를 조용히 어긋나게 한다.
        if (!SECTION_NUM_FORMAT.test(s.num)) {
          problems.push({
            chapterId: cid,
            code: "SECTION_NUM_FORMAT",
            message: `sections[${i}]: num "${s.num}" 이 제로패딩 숫자 형식이 아님 (2자리 이상 숫자 — "00"·"01"·"10")`,
          });
        }
        if (numSeen.has(s.num)) {
          problems.push({
            chapterId: cid,
            code: "SECTION_NUM_DUP",
            message: `sections[${i}]: num "${s.num}" 이 챕터 내에서 중복`,
          });
        }
      }
      numSeen.add(s.num);
    });

    // 배열 순서대로 1씩 증가해야 한다 — meta.num · sections/NN.mdx · body import 순서의
    // 드리프트(섹션 하나를 지우고 num 을 안 당긴 경우 등)를 잡는다. 시작값은 0·1 둘 다 적법:
    // ch0-1 은 동기 서문을 "00" 으로 쓴다 (content/chapters/ch0-1/meta.ts).
    // 형식 위반이 이미 잡힌 챕터는 건너뛴다 — 같은 사실을 두 번 보고하지 않는다.
    if (sections.length > 0 && sections.every((s) => SECTION_NUM_FORMAT.test(s.num))) {
      const nums = sections.map((s) => Number(s.num));
      if (nums[0] !== 0 && nums[0] !== 1) {
        problems.push({
          chapterId: cid,
          code: "SECTION_NUM_SEQUENCE",
          message: `sections[0]: num "${sections[0].num}" — 첫 섹션은 "00" 또는 "01" 이어야 함`,
        });
      }
      for (let i = 1; i < nums.length; i++) {
        if (nums[i] !== nums[i - 1] + 1) {
          problems.push({
            chapterId: cid,
            code: "SECTION_NUM_SEQUENCE",
            message: `sections[${i}]: num "${sections[i].num}" — 앞 섹션 "${sections[i - 1].num}" 다음 번호가 아님 (연속이어야 함)`,
          });
        }
      }
    }

    // ── 오리엔테이션 (v3.1, #161) — 없는 챕터는 적법 → 각 블록을 건너뛴다 ──
    // 학습 목표: 규약이 3~5개로 못박혀 있다 (2개 이하는 지도가 안 되고, 6개 이상은
    // 목차를 한 번 더 쓴 것이라 선행조직자 효과가 사라진다).
    if (chapterMeta.objectives) {
      const n = chapterMeta.objectives.length;
      if (n < 3 || n > 5) {
        problems.push({
          chapterId: cid,
          code: "OBJECTIVES_COUNT",
          message: `objectives 가 ${n}개 — 3~5개여야 함 (규약 v3.1). 필요 없으면 필드를 생략하라`,
        });
      }
      chapterMeta.objectives.forEach((o, i) => {
        if (o.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "OBJECTIVE_EMPTY",
            message: `objectives[${i}] 가 빈 문자열`,
          });
        }
      });
    }

    // 파트: 전 섹션을 순서대로 빠짐·중복 없이 덮어야 한다 — 안 덮이는 섹션은 목차의
    // 어느 그룹에도 안 들어가 화면에서 조용히 사라진다. 그래서 커버리지는 빌드를 막는다.
    // **파트 개수는 일부러 검사하지 않는다** (objectives 의 3~5 개와 다른 이유): 적정 개수는
    // 챕터 크기에 달렸고(4섹션짜리 ch0-1 에 최소 4파트를 강제하면 파트당 1섹션이 된다),
    // 개수가 어긋나도 화면은 정상이다. 여기서 막는 건 "화면이 조용히 틀어지는 것"뿐이다.
    if (chapterMeta.parts) {
      const parts = chapterMeta.parts;
      const indexOfNum = new Map(sections.map((s, i) => [s.num, i]));

      if (parts.length === 0) {
        problems.push({
          chapterId: cid,
          code: "PARTS_EMPTY",
          message: `parts 가 빈 배열 — 파트를 채우거나 필드를 생략하라`,
        });
      }

      let resolvable = parts.length > 0;
      parts.forEach((p, i) => {
        if (p.title.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "PART_TITLE_EMPTY",
            message: `parts[${i}]: title 이 비어 있음`,
          });
        }
        for (const [field, num] of [["from", p.from], ["to", p.to]] as const) {
          if (!indexOfNum.has(num)) {
            resolvable = false;
            problems.push({
              chapterId: cid,
              code: "PART_SECTION_MISSING",
              message: `parts[${i}]: ${field} "${num}" 이 실존하지 않는 섹션 num`,
            });
          }
        }
      });

      // 범위가 전부 실존할 때만 커버리지를 본다 — 못 푸는 num 이 섞이면 같은 사실을
      // "커버 안 됨"으로 한 번 더 보고하게 된다.
      if (resolvable) {
        let expected = 0;   // 다음 파트가 시작해야 할 섹션 인덱스
        parts.forEach((p, i) => {
          const from = indexOfNum.get(p.from)!;
          const to = indexOfNum.get(p.to)!;
          if (to < from) {
            problems.push({
              chapterId: cid,
              code: "PART_RANGE_REVERSED",
              message: `parts[${i}] "${p.title}": from "${p.from}" 이 to "${p.to}" 보다 뒤 — 범위가 뒤집혔다`,
            });
            expected = -1;   // 이후 연속성 판정은 의미가 없다
            return;
          }
          if (expected < 0) return;
          if (from !== expected) {
            problems.push({
              chapterId: cid,
              code: "PART_COVERAGE",
              message:
                from > expected
                  ? `parts[${i}] "${p.title}": 섹션 "${sections[expected].num}" 부터 "${sections[from - 1].num}" 까지가 어느 파트에도 안 들어간다`
                  : `parts[${i}] "${p.title}": from "${p.from}" 이 앞 파트와 겹친다 (앞 파트는 "${sections[expected - 1].num}" 에서 끝났다)`,
            });
          }
          expected = to + 1;
        });
        if (expected >= 0 && expected !== sections.length) {
          problems.push({
            chapterId: cid,
            code: "PART_COVERAGE",
            message: `parts 가 마지막 섹션 "${sections[sections.length - 1].num}" 까지 덮지 않는다 (섹션 "${sections[expected].num}" 부터 남음)`,
          });
        }
      }
    }

    // ── prerequisites 는 실존 챕터 id 만 참조 ──────────────────────────
    for (const pre of chapterMeta.prerequisites) {
      if (!knownIds.has(pre)) {
        problems.push({
          chapterId: cid,
          code: "PREREQ_MISSING",
          message: `prerequisites 의 "${pre}" 는 존재하지 않는 챕터 id`,
        });
      }
      if (pre === cid) {
        problems.push({
          chapterId: cid,
          code: "PREREQ_SELF",
          message: `prerequisites 가 자기 자신("${cid}")을 참조`,
        });
      }
    }

    // ── 문항 검사 (빈 quiz 는 적법 → 이 루프가 그냥 안 돈다) ────────────
    // 문항 id 는 챕터 내 유일 — React key 가 이 값을 쓴다 (chapter-quiz.tsx).
    const qIdSeen = new Set<string>();
    // 진도 저장 키는 id 가 아니라 **안정 식별자**(slug 우선)다 (lib/progress/keys.ts). 그래서
    // 유일성을 그 해석된 값에서도 본다 — 겹치면 두 문항이 하나의 진도 기록을 공유해 한쪽
    // 채점이 다른 쪽을 덮어쓴다. id 는 다른데 slug 가 같은 경우를 id 검사만으로는 못 잡는다.
    const qKeySeen = new Set<string>();
    quiz.forEach((q, qi) => {
      const qref = `${cid}:${q.id}`;

      if (q.id.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "QUESTION_ID_EMPTY",
          message: `quiz[${qi}]: id 가 비어 있음`,
        });
      } else if (qIdSeen.has(q.id)) {
        problems.push({
          chapterId: cid,
          code: "QUESTION_ID_DUP",
          message: `quiz[${qi}]: id "${q.id}" 가 챕터 내에서 중복`,
        });
      }
      qIdSeen.add(q.id);

      const key = stableQuestionId(q);
      if (key.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "QUESTION_KEY_EMPTY",
          message: `quiz[${qi}]: 진도 저장 키(slug 우선)가 비어 있음`,
        });
      } else if (qKeySeen.has(key)) {
        problems.push({
          chapterId: cid,
          code: "QUESTION_KEY_DUP",
          message: `quiz[${qi}]: 진도 저장 키 "${key}" 가 챕터 내에서 중복 — 두 문항이 한 기록을 공유하게 됨`,
        });
      }
      // 예약 접두 금지 (#231, PR #233 Codex P2) — `sq-` 는 셀프 퀴즈 이름공간이고,
      // lib/progress/keys.ts 의 isSelfQuizKey 가 그 접두만으로 출처를 판정한다. 퀴즈 문항이
      // 이 접두를 쓰면 셀프 퀴즈로 오분류돼 과거 오답 메움(seedFromHistory)에서 통째로
      // 빠진다 — 유일성 검사는 같은 이름의 셀프 퀴즈가 없으면 이걸 못 잡는다.
      if (key.startsWith(SELF_QUIZ_PREFIX)) {
        problems.push({
          chapterId: cid,
          code: "QUESTION_KEY_RESERVED_PREFIX",
          message: `quiz[${qi}]: 진도 저장 키 "${key}" 가 예약 접두 "${SELF_QUIZ_PREFIX}" 로 시작 — 셀프 퀴즈 전용 이름공간이라 쓸 수 없음`,
        });
      }
      // 구분자 금지 — 위 챕터 id 검사와 같은 이유 (전역 키 합성이 단사여야 한다)
      if (key.includes(":")) {
        problems.push({
          chapterId: cid,
          code: "QUESTION_KEY_DELIMITER",
          message: `quiz[${qi}]: 진도 저장 키 "${key}" 에 ":" 사용 — 전역 문항 키의 구분자라 쓸 수 없음`,
        });
      }
      qKeySeen.add(key);

      // 시나리오·해설 비어있음 — 빈 scenario 는 빈 문항으로, 빈 explanation 은
      // 채점 후 해설 패널 공백으로 렌더된다 (app/chapters/[id]/chapter-quiz.tsx).
      if (q.scenario.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "SCENARIO_EMPTY",
          message: `${qref}: scenario 가 비어 있음`,
        });
      }
      if (q.explanation.trim() === "") {
        problems.push({
          chapterId: cid,
          code: "EXPLANATION_EMPTY",
          message: `${qref}: explanation 이 비어 있음 (정답 근거 필수)`,
        });
      }

      // 선택지 개별 문자열 비어있음 — 개수(CHOICES_TOO_FEW)와 별개 검사
      q.choices.forEach((c, ci) => {
        if (c.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "CHOICE_EMPTY",
            message: `${qref}: choices[${ci}] 가 빈 문자열`,
          });
        }
      });

      // concept 비어있지 않음 (최소 1개, 각 항목도 비지 않은 문자열)
      if (q.concept.length === 0) {
        problems.push({
          chapterId: cid,
          code: "CONCEPT_EMPTY",
          message: `${qref}: concept 가 비어 있음 (최소 1개 필요)`,
        });
      } else if (q.concept.some((c) => c.trim() === "")) {
        problems.push({
          chapterId: cid,
          code: "CONCEPT_EMPTY",
          message: `${qref}: concept 에 빈 문자열 항목이 있음`,
        });
      }

      // choices 는 2개 이상 (schema: "2개 이상")
      if (q.choices.length < 2) {
        problems.push({
          chapterId: cid,
          code: "CHOICES_TOO_FEW",
          message: `${qref}: choices 가 ${q.choices.length}개 — 2개 이상 필요`,
        });
      }

      // answer 는 최소 1개 (복수 가능)
      if (q.answer.length === 0) {
        problems.push({
          chapterId: cid,
          code: "ANSWER_EMPTY",
          message: `${qref}: answer 가 비어 있음 (정답 최소 1개)`,
        });
      }

      // answer 인덱스가 choices 범위 내 (정수·중복 없음)
      const answerSeen = new Set<number>();
      for (const a of q.answer) {
        if (!Number.isInteger(a) || a < 0 || a >= q.choices.length) {
          problems.push({
            chapterId: cid,
            code: "ANSWER_OUT_OF_RANGE",
            message: `${qref}: answer 인덱스 ${a} 가 choices 범위(0..${q.choices.length - 1}) 밖`,
          });
        }
        if (answerSeen.has(a)) {
          problems.push({
            chapterId: cid,
            code: "ANSWER_DUPLICATE",
            message: `${qref}: answer 인덱스 ${a} 중복`,
          });
        }
        answerSeen.add(a);
      }

      // choiceExplanations 는 있으면 choices 와 길이 일치 (필드 자체는 optional)
      if (q.choiceExplanations !== undefined) {
        if (q.choiceExplanations.length !== q.choices.length) {
          problems.push({
            chapterId: cid,
            code: "CHOICE_EXPL_LENGTH",
            message: `${qref}: choiceExplanations 길이 ${q.choiceExplanations.length} ≠ choices 길이 ${q.choices.length}`,
          });
        }

        // 개별 항목 비어있음 — 화면에서 두 갈래로 샌다 (chapter-quiz.tsx):
        // ""는 falsy 라 해설 블록이 통째로 사라져 "해설 없는 문항"과 구별되지 않고,
        // "  "는 truthy 라 빈 해설 박스가 렌더된다. 인덱스를 적어 어느 선택지인지 짚는다.
        q.choiceExplanations.forEach((e, ci) => {
          if (e.trim() === "") {
            problems.push({
              chapterId: cid,
              code: "CHOICE_EXPL_EMPTY",
              message: `${qref}: choiceExplanations[${ci}] 가 비어 있음`,
            });
          }
        });
      }
    });

    // ── 인출 세션 검사 (session 없는 챕터는 적법 → 이 블록을 건너뛴다) ────
    if (session) {
      // 세션 항목 id 는 챕터 내 유일 — concepts·mixed 를 한 이름공간으로 본다
      // (v2 세션 페이지가 둘을 한 화면에 올리므로 서로도 겹치면 안 된다).
      const idSeen = new Set<string>();
      const checkId = (id: string, where: string) => {
        if (id.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "SESSION_ID_EMPTY",
            message: `session.${where}: id 가 비어 있음`,
          });
        } else if (idSeen.has(id)) {
          problems.push({
            chapterId: cid,
            code: "SESSION_ID_DUP",
            message: `session.${where}: id "${id}" 가 챕터 내에서 중복`,
          });
        }
        idSeen.add(id);
      };

      // 개념 카드: section 은 실존하는 SectionMeta.num 을 가리켜야 한다 (하단 매핑의 전제)
      session.concepts.forEach((c, i) => {
        checkId(c.id, `concepts[${i}]`);
        if (!numSeen.has(c.section)) {
          problems.push({
            chapterId: cid,
            code: "SESSION_SECTION_MISSING",
            message: `session.concepts[${i}] (id "${c.id}"): section "${c.section}" 이 실존하지 않는 섹션 num — 카드가 어디에도 안 붙는다`,
          });
        }
        if (c.q.trim() === "" || c.a.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "SESSION_CONCEPT_EMPTY",
            message: `session.concepts[${i}] (id "${c.id}"): q 또는 a 가 비어 있음`,
          });
        }
        // 정교화 질문(#89 ③): why 가 있으면 q 는 필수·비어있지 않음,
        // 모범답 a 는 옵션이지만 있으면 비어있지 않아야 한다 (빈 게이트 방지).
        if (c.why !== undefined) {
          if (c.why.q.trim() === "") {
            problems.push({
              chapterId: cid,
              code: "SESSION_WHY_EMPTY",
              message: `session.concepts[${i}] (id "${c.id}"): why.q 가 비어 있음 — 정교화 질문이 없으면 why 를 생략하라`,
            });
          }
          if (c.why.a !== undefined && c.why.a.trim() === "") {
            problems.push({
              chapterId: cid,
              code: "SESSION_WHY_ANSWER_EMPTY",
              message: `session.concepts[${i}] (id "${c.id}"): why.a 가 빈 문자열 — 모범답을 채우거나 a 를 생략하라`,
            });
          }
        }
      });

      // 도식: 선형 체인이라 edges 는 nodes 보다 정확히 1 짧다
      if (session.diagram) {
        const { prompt, nodes, edges } = session.diagram;
        if (prompt.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "SESSION_DIAGRAM_PROMPT_EMPTY",
            message: `session.diagram: prompt 가 비어 있음 — 무엇을 그릴지 지시가 없으면 재현 과제가 성립하지 않는다`,
          });
        }
        if (nodes.length < 2) {
          problems.push({
            chapterId: cid,
            code: "SESSION_DIAGRAM_TOO_SHORT",
            message: `session.diagram: nodes 가 ${nodes.length}개 — 최소 2개 필요 (체인이 성립해야 함)`,
          });
        } else if (edges.length !== nodes.length - 1) {
          problems.push({
            chapterId: cid,
            code: "SESSION_DIAGRAM_EDGES",
            message: `session.diagram: edges ${edges.length}개 ≠ nodes ${nodes.length}개 - 1 (선형 체인 모델)`,
          });
        }
        // 노드는 role(인출 큐)·name(인출 대상) 쌍 — 한쪽이 비면 그 노드는 과제가 성립하지 않는다
        nodes.forEach((n, i) => {
          if (n.role.trim() === "" || n.name.trim() === "") {
            problems.push({
              chapterId: cid,
              code: "SESSION_DIAGRAM_NODE_EMPTY",
              message: `session.diagram.nodes[${i}]: role 또는 name 이 비어 있음`,
            });
          }
        });
      }

      // 교차 복습 항목: id 유일성 + 네 필드 전부 채워져야 한다 —
      // 한 칸이라도 비면 대조 카드가 빈 줄로 렌더된다.
      session.mixed.forEach((m, i) => {
        checkId(m.id, `mixed[${i}]`);
        for (const field of ["scenario", "service", "why", "contrast"] as const) {
          if (m[field].trim() === "") {
            problems.push({
              chapterId: cid,
              code: "SESSION_MIXED_EMPTY",
              message: `session.mixed[${i}] (id "${m.id}"): ${field} 가 비어 있음`,
            });
          }
        }
      });
    }

    // ── 셀프 퀴즈 검사 (#98 — selfQuiz 없는 챕터는 적법 → 건너뛴다) ─────────
    if (selfQuiz) {
      selfQuiz.forEach((e, i) => {
        if (!numSeen.has(e.section)) {
          problems.push({
            chapterId: cid,
            code: "SELFQUIZ_SECTION_MISSING",
            message: `selfQuiz[${i}]: section "${e.section}" 이 실존하지 않는 섹션 num — 덱이 어디에도 안 붙는다`,
          });
        }
        if (e.q.trim() === "" || e.a.trim() === "") {
          problems.push({
            chapterId: cid,
            code: "SELFQUIZ_ITEM_EMPTY",
            message: `selfQuiz[${i}] (section "${e.section}"): q 또는 a 가 비어 있음`,
          });
        }
        // slug = 진도 저장 키의 뒷부분 (#231). 형식 검사가 곧 구분자(":") 금지도 겸한다 —
        // 전역 키 `${챕터 id}:${slug}` 합성이 단사여야 하기 때문 (lib/progress/keys.ts).
        if (!SELFQUIZ_SLUG_FORMAT.test(e.slug)) {
          problems.push({
            chapterId: cid,
            code: "SELFQUIZ_SLUG_FORMAT",
            message: `selfQuiz[${i}] (section "${e.section}"): slug ${JSON.stringify(e.slug)} — "sq-" 로 시작하는 소문자 케밥 케이스여야 함`,
          });
        }
        // **quiz 와 같은 이름공간**을 본다: 둘 다 `${cid}:${안정 식별자}` 로 저장되므로 겹치면
        // 챕터 퀴즈 문항과 셀프 퀴즈 문항이 진도 기록 하나를 나눠 쓰며 서로를 덮어쓴다.
        // 그래서 위 quiz 루프가 채운 Set 을 그대로 이어 쓴다 ("sq-" 접두가 이 충돌을 사실상
        // 막지만, 막는 것과 검사하는 것은 다르다 — 접두 규약이 깨져도 여기서 걸린다).
        else if (qKeySeen.has(e.slug)) {
          problems.push({
            chapterId: cid,
            code: "QUESTION_KEY_DUP",
            message: `selfQuiz[${i}] (section "${e.section}"): 진도 저장 키 "${e.slug}" 가 챕터 내에서 중복 — 두 문항이 한 기록을 공유하게 됨`,
          });
        }
        qKeySeen.add(e.slug);
        // yn(판정형 표시, #150): 있으면 "예"|"아니오"만 — 그 외 값(빈 문자열 포함)이면
        // 위젯의 어느 버튼과도 매칭되지 않아 그 문항은 항상 오답 처리된다.
        if (e.yn !== undefined && e.yn !== "예" && e.yn !== "아니오") {
          problems.push({
            chapterId: cid,
            code: "SELFQUIZ_YN_INVALID",
            message: `selfQuiz[${i}] (section "${e.section}"): yn 값 ${JSON.stringify(e.yn)} — "예" 또는 "아니오"만 허용`,
          });
        }
      });
    }
  }

  return problems;
}

/**
 * 셀프 퀴즈 slug — 예약 접두 + 소문자 케밥 케이스. schema.ts SelfQuizEntry.slug 참조.
 * 접두를 형식에 박아 두는 이유: 이 값은 같은 챕터 quiz[] 의 안정 식별자와 **한 이름공간**을
 * 쓰므로, 접두가 갈라져 있으면 두 출처가 서로의 진도 기록을 덮어쓸 일이 애초에 없다.
 *
 * 접두 문자열은 `lib/progress/keys.ts` 에서 가져온다 — 거기 `isSelfQuizKey` 가 같은 접두로
 * 출처를 판정하므로, 두 벌로 두면 한쪽만 바뀌었을 때 판정과 검사가 조용히 어긋난다.
 */
const SELFQUIZ_SLUG_FORMAT = new RegExp(`^${SELF_QUIZ_PREFIX}[a-z0-9]+(?:-[a-z0-9]+)*$`);

/** 용어집 id — URL 앵커(/glossary#<id>)로 쓰이므로 소문자 케밥 케이스만. schema.ts GlossaryTerm.id 참조. */
const GLOSSARY_ID_FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * 전역 용어집(content/glossary.ts) 정적 검사 (#57 결정 1 — 검증기 연동).
 * chapters 를 함께 받는 이유: chapterId 는 실존 챕터만 참조해야 한다 (PREREQ_MISSING 과
 * 같은 원리 — 손으로 쓰는 교차 참조는 검증기 없이는 낡는다).
 * Problem.chapterId 는 용어집이 챕터 소속이 아니므로 대표 id "glossary" 를 쓴다.
 */
export function validateGlossary(terms: GlossaryTerm[], chapters: ChapterData[]): Problem[] {
  const problems: Problem[] = [];
  const push = (code: string, message: string) =>
    problems.push({ chapterId: "glossary", code, message });

  const knownIds = new Set(chapters.map((c) => c.chapterMeta.id));
  const idSeen = new Set<string>();
  const termSeen = new Set<string>();

  terms.forEach((t, i) => {
    const ref = t.id.trim() === "" ? `glossary[${i}]` : `glossary[${i}] (id "${t.id}")`;

    // id: 비어있지 않음 + 앵커 형식 + 전역 유일
    if (t.id.trim() === "") {
      push("GLOSSARY_ID_EMPTY", `${ref}: id 가 비어 있음`);
    } else {
      if (!GLOSSARY_ID_FORMAT.test(t.id)) {
        push(
          "GLOSSARY_ID_FORMAT",
          `${ref}: id 가 소문자 케밥 케이스가 아님 — URL 앵커(/glossary#<id>)로 쓰이므로 "s3"·"edge-location" 형식만 허용`
        );
      }
      if (idSeen.has(t.id)) {
        push("GLOSSARY_ID_DUP", `${ref}: id 가 용어집 안에서 중복`);
      }
      idSeen.add(t.id);
    }

    // term: 비어있지 않음 + 표기 중복 없음 (같은 용어가 두 항목이면 팝오버가 어느 쪽을 가리키는지 애매해진다)
    // 중복 비교는 trim 후 — "S3 "와 "S3"는 화면에서 같은 라벨로 렌더된다 (PR #200 Codex 라운드 3)
    const label = t.term.trim();
    if (label === "") {
      push("GLOSSARY_TERM_EMPTY", `${ref}: term 이 비어 있음`);
    } else {
      if (termSeen.has(label)) {
        push("GLOSSARY_TERM_DUP", `${ref}: term "${label}" 이 용어집 안에서 중복`);
      }
      termSeen.add(label);
    }

    // short 는 팝오버의 전부다 — 비면 빈 팝오버가 뜬다
    if (t.short.trim() === "") {
      push("GLOSSARY_SHORT_EMPTY", `${ref}: short 가 비어 있음 (팝오버 한 줄 설명 필수)`);
    }

    // optional 필드는 "있는데 빈 문자열"만 잡는다 — 생략이 적법한 표현이다 (why.a 와 같은 원리)
    for (const field of ["full", "detail"] as const) {
      if (t[field] !== undefined && t[field].trim() === "") {
        push("GLOSSARY_FIELD_EMPTY", `${ref}: ${field} 가 빈 문자열 — 채우거나 필드를 생략하라`);
      }
    }

    // chapterId 는 실존 챕터만
    if (t.chapterId !== undefined && !knownIds.has(t.chapterId)) {
      push("GLOSSARY_CHAPTER_MISSING", `${ref}: chapterId "${t.chapterId}" 는 존재하지 않는 챕터 id`);
    }
  });

  return problems;
}

/**
 * Term 팝오버 참조 규칙 (#193) — id 는 **리터럴 문자열 속성**으로만, 다른 속성 없이 쓴다.
 * id={expr} 동적 표현은 정적으로 검증할 수 없으므로 존재 자체를 위반으로 잡는다(fail-closed) —
 * "검증 불가능한 참조를 허용하지 않는 구조"가 이 검사의 계약이다. 속성부의 JSX 표현식(`{`)도
 * 전부 위반이다 — `<Term id="region" {...props}>` 는 리터럴 추출은 되지만 스프레드가 런타임에
 * id 를 덮어쓸 수 있어 계약을 우회한다 (PR #213 Codex 지적). Term 의 적법 속성은 id 뿐이므로
 * 표현식 금지로 잃는 표현이 없다.
 */
const TERM_TAG = /<Term(?![A-Za-z0-9])([^>]*)/g;
const TERM_ID_ATTR = /\bid="([^"]*)"/;
// 별칭·네임스페이스 import 는 사용부가 <Term 이 아니게 되어 위 스캔에 안 보인다 —
// import 자체를 위반으로 잡아 우회로를 막는다 (PR #213 Codex 라운드 5).
// interactive 모듈의 네임스페이스 import(X.Term)도 같은 이유로 금지한다.
const TERM_ALIAS_IMPORT = /import\s+(?:type\s+)?\{[^}]*\bTerm\s+as\b[^}]*\}/;
const TERM_NS_IMPORT = /import\s*\*\s*as\s+\w+\s+from\s+["'][^"']*\binteractive\b["']/;

/**
 * 본문 소스의 <Term id="..."> 참조 정적 검사 (#193) — 실존 용어집 id 만 통과.
 * 소스는 문자열로 받는다 (fs 순회는 main 담당 — validateChapters 와 같은 순수 함수 패턴).
 * Problem.chapterId 는 경로에서 챕터 디렉터리명을 뽑아 쓴다 (content/chapters/<cid>/...).
 */
export function validateTermRefs(
  files: { path: string; source: string }[],
  termIds: Set<string>
): Problem[] {
  const problems: Problem[] = [];

  for (const { path, source } of files) {
    const cid = /content\/chapters\/([^/]+)\//.exec(path)?.[1] ?? "content";

    if (TERM_ALIAS_IMPORT.test(source) || TERM_NS_IMPORT.test(source)) {
      problems.push({
        chapterId: cid,
        code: "TERM_IMPORT_ALIASED",
        message: `${path}: Term 을 별칭·네임스페이스로 import 함 — 사용부가 <Term 이 아니게 되어 참조 검사가 못 본다. 직접 import { Term } 만 허용`,
      });
    }

    for (const tag of source.matchAll(TERM_TAG)) {
      const id = tag[1].includes("{") ? undefined : TERM_ID_ATTR.exec(tag[1])?.[1];
      if (id === undefined) {
        problems.push({
          chapterId: cid,
          code: "TERM_REF_UNPARSEABLE",
          message: `${path}: <Term> 는 리터럴 id="..." 하나만 허용 — 동적 표현·스프레드는 id 를 덮어쓸 수 있어 검증할 수 없다`,
        });
      } else if (!termIds.has(id)) {
        problems.push({
          chapterId: cid,
          code: "TERM_REF_UNKNOWN",
          message: `${path}: <Term id="${id}"> 는 용어집(content/glossary.ts)에 없는 id`,
        });
      }
    }
  }

  return problems;
}

/**
 * 챕터 상호 참조 규칙 (#230) — `<ChLink id="..." sec={N}>` 의 목적지를 정적으로 검증한다.
 *
 * `sec` 는 섹션 페이지 URL 번호(1-based **위치**, 규약 v2)다. 그래서 앞쪽에 섹션이 하나 끼어들면
 * 뒤의 링크가 전부 한 칸씩 밀려 **엉뚱한 섹션을 여는데 빌드는 그대로 통과한다** — 범위 검사만으로는
 * 이걸 못 잡는다(밀려도 1..count 안이다). 그래서 **링크 문구의 `§NN` 을 의도 선언으로 강제**하고
 * `sections[sec-1].num` 과 대조한다: 밀리는 순간 둘이 어긋나 검사가 깨진다 (PR #232 Codex 라운드 2).
 * 문구에 `§NN` 을 넣는 건 독자에게도 이득이다 — 누르기 전에 어디로 가는지 보인다.
 *
 * Term 검사와 같은 fail-closed 계약: 정적으로 못 읽는 형태는 존재 자체가 위반이다. 다만 ChLink 는
 * `sec={N}` 이 적법 속성이라 **그 정확한 형태만 먼저 걷어내고** 남은 JSX 표현식을 위반으로 잡는다.
 * 마무리 페이지(세션·퀴즈)는 본문이 아니므로 상한은 sections.length 다.
 */
const CHLINK_TAG = /<ChLink(?![A-Za-z0-9])([^>]*)>([\s\S]*?)<\/ChLink>/g;
const CHLINK_SELF_CLOSING = /<ChLink(?![A-Za-z0-9])[^>]*\/>/;
const CHLINK_SEC_ATTR = /\bsec=\{(\d+)\}/;
const CHLINK_ID_ATTR = /\bid="([^"]*)"/;
const CHLINK_SEC_LABEL = /§(\d{2,})/;
const CHLINK_ALIAS_IMPORT = /import\s+(?:type\s+)?\{[^}]*\bChLink\s+as\b[^}]*\}/;
// 네임스페이스 import 는 사용부가 <ChLink 이 아니게 되어(<UI.ChLink>) 위 스캔에 안 보인다 —
// Term 이 같은 우회로를 막은 것과 같은 이유로 import 자체를 위반으로 잡는다 (PR #232 Codex 라운드 2).
// ui·interactive 를 둘 다 본다: ChLink 의 집은 interactive.tsx 이지만(#248 — 상태를 갖게 됐다),
// 예전 자리를 그대로 네임스페이스로 끌어와도 스캔이 뚫리는 건 마찬가지다.
const CHLINK_NS_IMPORT = /import\s*\*\s*as\s+\w+\s+from\s+["'][^"']*\/(?:ui|interactive)["']/;

export function validateChLinkRefs(
  files: { path: string; source: string }[],
  chapters: { chapterMeta: { id: string }; sections: SectionMeta[] }[]
): Problem[] {
  const problems: Problem[] = [];
  const sectionsById = new Map(chapters.map((c) => [c.chapterMeta.id, c.sections]));

  for (const { path, source } of files) {
    const cid = /content\/chapters\/([^/]+)\//.exec(path)?.[1] ?? "content";

    if (CHLINK_ALIAS_IMPORT.test(source) || CHLINK_NS_IMPORT.test(source)) {
      problems.push({
        chapterId: cid,
        code: "CHLINK_IMPORT_ALIASED",
        message: `${path}: ChLink 를 별칭·네임스페이스로 import 함 — 사용부가 <ChLink 이 아니게 되어 참조 검사가 못 본다. 직접 import { ChLink } 만 허용`,
      });
    }

    // children 이 없으면 §NN 대조가 성립하지 않는다 — 상호 참조에 self-closing 은 쓸 일이 없다
    if (CHLINK_SELF_CLOSING.test(source)) {
      problems.push({
        chapterId: cid,
        code: "CHLINK_REF_UNPARSEABLE",
        message: `${path}: <ChLink ... /> 는 링크 문구가 없어 목적지를 대조할 수 없다`,
      });
    }

    for (const [, attrs, label] of source.matchAll(CHLINK_TAG)) {
      const sec = CHLINK_SEC_ATTR.exec(attrs)?.[1];
      // 적법한 sec={N} 만 걷어낸 뒤에도 표현식이 남으면 정적 검증이 불가능하다
      const rest = attrs.replace(CHLINK_SEC_ATTR, "");
      const id = rest.includes("{") ? undefined : CHLINK_ID_ATTR.exec(rest)?.[1];

      if (id === undefined) {
        problems.push({
          chapterId: cid,
          code: "CHLINK_REF_UNPARSEABLE",
          message: `${path}: <ChLink> 는 리터럴 id="..." 과 sec={숫자} 만 허용 — 동적 표현·스프레드는 목적지를 검증할 수 없다`,
        });
        continue;
      }

      const sections = sectionsById.get(id);
      if (sections === undefined) {
        problems.push({
          chapterId: cid,
          code: "CHLINK_REF_UNKNOWN",
          message: `${path}: <ChLink id="${id}"> 는 등록되지 않은 챕터 id`,
        });
        continue;
      }
      if (sec === undefined) continue; // 챕터 목차로 가는 링크 — 대조할 섹션이 없다

      if (Number(sec) < 1 || Number(sec) > sections.length) {
        problems.push({
          chapterId: cid,
          code: "CHLINK_SEC_OUT_OF_RANGE",
          message: `${path}: <ChLink id="${id}" sec={${sec}}> — ${id} 의 본문 섹션은 1~${sections.length} 번이다`,
        });
        continue;
      }

      const declared = CHLINK_SEC_LABEL.exec(label)?.[1];
      const actual = sections[Number(sec) - 1].num;
      if (declared === undefined) {
        problems.push({
          chapterId: cid,
          code: "CHLINK_SEC_UNDECLARED",
          message: `${path}: <ChLink id="${id}" sec={${sec}}> 의 문구에 §${actual} 표기가 없다 — 위치 인덱스만으로는 섹션이 밀려도 못 잡는다`,
        });
      } else if (declared !== actual) {
        problems.push({
          chapterId: cid,
          code: "CHLINK_SEC_MISMATCH",
          message: `${path}: <ChLink id="${id}" sec={${sec}}> 는 §${actual} 을 여는데 문구는 §${declared} 이라고 말한다`,
        });
      }
    }
  }

  return problems;
}

/**
 * 챕터 미리 보기 색인(content/chapter-index.ts) ↔ 레지스트리 대조 (#248).
 *
 * 색인은 <ChLink> 시트가 클라이언트에서 읽는 얇은 사본이다 — registry 를 그대로 끌어오면
 * 퀴즈·세션·셀프 퀴즈까지 본문 번들에 실리기 때문에 따로 둔 것이고(그쪽 머리말 참조),
 * 사본인 이상 어긋날 수 있다. 어긋나면 화면은 멀쩡한데 미리 보기만 조용히 빈 채로 남으므로
 * 빌드에서 막는다. 대조 대상은 id·제목·섹션 num 열 — 시트가 실제로 읽는 것들이다.
 */
export function validateChapterIndex(
  chapters: { chapterMeta: { id: string; title: string }; sections: SectionMeta[] }[],
  index: { id: string; title: string; sections: { num: string }[] }[]
): Problem[] {
  const problems: Problem[] = [];

  // 같은 id 가 두 번 실린 색인은 **검증기와 런타임이 서로 다른 항목을 보게 만든다** (PR #264
  // Codex P2): Map 은 뒤엣것으로 덮어써서 그걸 대조하는데, 시트가 쓰는 chapterPreview 는
  // find 라 앞엣것을 읽는다. 낡은 앞 항목 + 맞는 뒤 항목이면 검증은 통과하고 화면만 낡는다.
  // 그래서 (1) 중복 자체를 위반으로 세우고 (2) 대조 기준을 런타임과 같은 "앞엣것"으로 맞춘다.
  const byId = new Map<string, (typeof index)[number]>();
  for (const entry of index) {
    if (byId.has(entry.id)) {
      problems.push({
        chapterId: entry.id,
        code: "CHAPTER_INDEX_DUPLICATE",
        message: `content/chapter-index.ts 에 ${entry.id} 가 두 번 있다 — 시트는 앞엣것을 읽으므로 뒤엣것은 조용히 죽는다`,
      });
      continue;
    }
    byId.set(entry.id, entry);
  }

  for (const { chapterMeta, sections } of chapters) {
    const entry = byId.get(chapterMeta.id);
    if (entry === undefined) {
      problems.push({
        chapterId: chapterMeta.id,
        code: "CHAPTER_INDEX_MISSING",
        message: `content/chapter-index.ts 에 ${chapterMeta.id} 가 없다 — 그 챕터를 가리키는 <ChLink> 미리 보기가 빈다`,
      });
      continue;
    }
    if (entry.title !== chapterMeta.title) {
      problems.push({
        chapterId: chapterMeta.id,
        code: "CHAPTER_INDEX_STALE",
        message: `content/chapter-index.ts: ${chapterMeta.id} 제목이 "${entry.title}" 인데 메타는 "${chapterMeta.title}" 이다`,
      });
    }
    const nums = sections.map((s) => s.num).join(",");
    const indexNums = entry.sections.map((s) => s.num).join(",");
    if (nums !== indexNums) {
      problems.push({
        chapterId: chapterMeta.id,
        code: "CHAPTER_INDEX_STALE",
        message: `content/chapter-index.ts: ${chapterMeta.id} 섹션 목록이 어긋난다 (색인 [${indexNums}] ≠ 메타 [${nums}])`,
      });
    }
  }

  const registered = new Set(chapters.map((c) => c.chapterMeta.id));
  for (const entry of index) {
    if (!registered.has(entry.id)) {
      problems.push({
        chapterId: entry.id,
        code: "CHAPTER_INDEX_ORPHAN",
        message: `content/chapter-index.ts 의 ${entry.id} 는 레지스트리에 없는 챕터다`,
      });
    }
  }

  return problems;
}

/**
 * 트랙 설정(content/tracks.ts)과 레지스트리의 정합성 검사.
 * 트랙 정의는 schema.ts 를 건드리지 않고 챕터를 소속시키는 얇은 매핑이므로, 어긋나면
 * 챕터가 홈에서 조용히 사라지거나 없는 id 가 섞인다 — 빌드 전에 잡는다.
 */
export function validateTracks(
  chapters: { chapterMeta: { id: string } }[],
  trackList: readonly { id: string; queryAlias: string; chapterIds: readonly string[] }[]
): Problem[] {
  const problems: Problem[] = [];
  const registered = new Set(chapters.map((c) => c.chapterMeta.id));
  // resolveTrack() 은 id 와 queryAlias 를 같은 이름공간(trim+lower)으로 조회하므로
  // 한 트랙의 alias 가 다른 트랙의 id 를 가리는 충돌까지 단일 맵으로 잡는다.
  const seenLookupKeys = new Map<string, string>();
  const assigned = new Map<string, string>();

  for (const track of trackList) {
    const idKey = track.id.trim().toLowerCase();
    const aliasKey = track.queryAlias.trim().toLowerCase();

    if (!idKey || !aliasKey) {
      problems.push({
        chapterId: track.id || "(empty)",
        code: "TRACK_ID_INVALID",
        message: `content/tracks.ts: 트랙 id("${track.id}") 또는 queryAlias("${track.queryAlias}")가 비어 있다`,
      });
    } else {
      if (track.id !== idKey || track.queryAlias !== aliasKey) {
        problems.push({
          chapterId: track.id,
          code: "TRACK_ID_INVALID",
          message: `content/tracks.ts: 트랙 id("${track.id}")와 queryAlias("${track.queryAlias}")는 공백 없는 소문자여야 한다`,
        });
      }
      const prevIdOwner = seenLookupKeys.get(idKey);
      if (prevIdOwner !== undefined) {
        problems.push({
          chapterId: track.id,
          code: "TRACK_ID_DUPLICATE",
          message: `content/tracks.ts: 트랙 id "${track.id}" 가 기존 트랙(${prevIdOwner})의 id·queryAlias 와 충돌한다`,
        });
      } else {
        seenLookupKeys.set(idKey, track.id);
      }

      if (aliasKey !== idKey) {
        const prevAliasOwner = seenLookupKeys.get(aliasKey);
        if (prevAliasOwner !== undefined) {
          problems.push({
            chapterId: track.id,
            code: "TRACK_ID_DUPLICATE",
            message: `content/tracks.ts: queryAlias "${track.queryAlias}" 가 기존 트랙(${prevAliasOwner})의 id·queryAlias 와 충돌한다`,
          });
        } else {
          seenLookupKeys.set(aliasKey, track.id);
        }
      }
    }

    for (const id of track.chapterIds) {
      if (!registered.has(id)) {
        problems.push({
          chapterId: id,
          code: "TRACK_CHAPTER_UNKNOWN",
          message: `content/tracks.ts(${track.id}): "${id}" 는 레지스트리에 없는 챕터다`,
        });
        continue;
      }
      const prev = assigned.get(id);
      if (prev !== undefined) {
        problems.push({
          chapterId: id,
          code: "TRACK_CHAPTER_DUPLICATE",
          message: `content/tracks.ts: "${id}" 가 중복 소속돼 있다 (${prev}, ${track.id}) — 챕터는 한 트랙에만 속해야 한다`,
        });
        continue;
      }
      assigned.set(id, track.id);
    }
  }

  for (const { chapterMeta } of chapters) {
    if (!assigned.has(chapterMeta.id)) {
      problems.push({
        chapterId: chapterMeta.id,
        code: "TRACK_CHAPTER_UNASSIGNED",
        message: `content/tracks.ts: 레지스트리의 "${chapterMeta.id}" 가 어느 트랙에도 속해 있지 않다 — 홈 목록에서 사라진다`,
      });
    }
  }

  return problems;
}

/** DVA·앱 저장값을 건드리는 코드 — 실습은 같은 origin 의 localStorage 를 쓰므로 막는다. */
const LAB_FORBIDDEN_STORAGE =
  /["'`](?:dva|aws-reps)\.|localStorage\s*\.\s*clear\b|(?:get|set|remove)Item\(\s*["'`]theme["'`]/;

/** 복습(kind "review") 문제 데이터 — content/reviews/<id>.ts 의 모양 가운데 검사하는 부분. */
export interface ReviewData {
  terms: Record<string, unknown>;
  questions: readonly {
    id: string;
    choices: Record<string, unknown>;
    base: ReviewCaseData;
    flip: ReviewCaseData;
  }[];
}
interface ReviewCaseData {
  answer: string;
  text: string;
  why: Record<string, string>;
  doc: string;
}

/** 문제 데이터 검사 — 화면이 조용히 빈칸을 그리거나 용어 시트를 못 여는 결함을 빌드에서 잡는다. */
export function validateReview(labId: string, data: ReviewData): Problem[] {
  const problems: Problem[] = [];
  const add = (code: string, message: string) =>
    problems.push({ chapterId: labId, code, message: `content/reviews(${labId}): ${message}` });
  const seen = new Set<string>();

  for (const q of data.questions) {
    if (seen.has(q.id)) add("REVIEW_ID_DUPLICATE", `문제 id "${q.id}" 가 중복이다`);
    seen.add(q.id);
    const choices = Object.keys(q.choices);
    for (const cond of ["base", "flip"] as const) {
      const c = q[cond];
      const at = `${q.id}.${cond}`;
      if (!choices.includes(c.answer)) add("REVIEW_ANSWER_UNKNOWN", `${at}: 정답 "${c.answer}" 가 선택지에 없다`);
      const wrong = choices.filter((x) => x !== c.answer).sort().join();
      if (Object.keys(c.why).sort().join() !== wrong) {
        add("REVIEW_WHY_MISMATCH", `${at}: why 는 정답을 뺀 선택지와 정확히 같아야 한다`);
      }
      for (const [, , term] of c.text.matchAll(/\[\[(.+?)\|(.+?)\]\]/g)) {
        if (!Object.hasOwn(data.terms, term)) add("REVIEW_TERM_UNKNOWN", `${at}: 용어 키 "${term}" 가 TERMS 에 없다`);
      }
      const keys = c.text.match(/\{[^{}]+\}/g)?.length ?? 0;
      if (keys !== 1) add("REVIEW_KEY_PHRASE", `${at}: {핵심 구절} 이 정확히 하나여야 한다 (${keys}개)`);
      if (!c.doc) add("REVIEW_DOC_MISSING", `${at}: doc 이 비어 있다`);
    }
  }
  return problems;
}

/** 그림 카드(kind "cards") 데이터 — content/cards/<id>.ts 의 모양 가운데 검사하는 부분. */
export interface CardData {
  cards: readonly { id: string; options: Record<string, string>; views: Record<string, unknown>; doc: string }[];
}

/** 카드 데이터 검사 — 누르면 그릴 그림이 없어 화면이 깨지는 결함을 빌드에서 잡는다. */
export function validateCards(labId: string, data: CardData): Problem[] {
  const problems: Problem[] = [];
  const add = (code: string, message: string) =>
    problems.push({ chapterId: labId, code, message: `content/cards(${labId}): ${message}` });
  const seen = new Set<string>();
  for (const c of data.cards) {
    if (seen.has(c.id)) add("CARD_ID_DUPLICATE", `카드 id "${c.id}" 가 중복이다`);
    seen.add(c.id);
    if (Object.keys(c.options).sort().join() !== Object.keys(c.views).sort().join()) {
      add("CARD_VIEW_MISMATCH", `${c.id}: options 와 views 의 키가 정확히 같아야 한다`);
    }
    if (!c.doc.startsWith("https://docs.aws.amazon.com/")) add("CARD_DOC_INVALID", `${c.id}: doc 은 AWS 공식 문서 주소여야 한다`);
  }
  return problems;
}

/**
 * 실습 정의(content/labs.ts) 검사. `read` 는 `content/labs/<id>/<파일>` 을 읽고 없으면 던진다
 * (픽스처가 메모리 파일을 넣을 수 있게 주입받는다).
 */
export function validateLabs(
  labs: readonly { id: string; trackId: string; kind?: LabKind }[],
  trackList: readonly { id: string }[],
  read: (id: string, file: string) => string,
  reviews: Record<string, ReviewData> = {},
  cardDecks: Record<string, CardData> = {},
): Problem[] {
  const problems: Problem[] = [];
  const add = (id: string, code: string, message: string) =>
    problems.push({ chapterId: id, code, message: `content/labs(${id}): ${message}` });
  const trackIds = new Set(trackList.map((t) => t.id));
  const seen = new Set<string>();

  // 모든 복습 묶음이 저장 공간 하나를 쓴다 — 문제 id 가 섹션을 넘어 겹치면 기록이 섞인다
  const owner = new Map<string, string>();
  for (const [deckId, deck] of Object.entries(reviews)) {
    if (!labs.some((l) => l.id === deckId)) add(deckId, "REVIEW_LAB_MISSING", "content/labs.ts 에 복습 항목이 없다");
    for (const q of deck.questions) {
      const other = owner.get(q.id);
      if (other && other !== deckId) add(deckId, "REVIEW_ID_SHARED", `문제 id "${q.id}" 를 ${other} 도 쓴다`);
      owner.set(q.id, deckId);
    }
  }

  for (const deckId of Object.keys(cardDecks)) {
    if (!labs.some((l) => l.id === deckId)) add(deckId, "CARDS_LAB_MISSING", "content/labs.ts 에 카드 항목이 없다");
  }

  for (const lab of labs) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(lab.id)) add(lab.id, "LAB_ID_INVALID", "id 는 케밥 케이스여야 한다");
    if (seen.has(lab.id)) add(lab.id, "LAB_ID_DUPLICATE", "id 가 중복이다");
    seen.add(lab.id);
    if (!trackIds.has(lab.trackId)) add(lab.id, "LAB_TRACK_UNKNOWN", `트랙 "${lab.trackId}" 가 없다`);

    // 오늘의 복습은 등록된 묶음을 섞을 뿐 자기 데이터가 없다
    if (lab.kind === "today") continue;

    if (lab.kind === "cards") {
      const data = cardDecks[lab.id];
      if (data) problems.push(...validateCards(lab.id, data));
      else add(lab.id, "CARDS_DATA_MISSING", "content/cards 에 카드 데이터가 없다");
      continue;
    }

    // 복습은 독립 HTML 이 아니라 앱 화면이다 — 실물 대신 문제 데이터를 검사한다
    if (lab.kind === "review") {
      const data = reviews[lab.id];
      if (data) problems.push(...validateReview(lab.id, data));
      else add(lab.id, "REVIEW_DATA_MISSING", "content/reviews 에 문제 데이터가 없다");
      continue;
    }

    try {
      // 인라인 결과 = 원본 전부(HTML+CSS+JS)라 저장 키 검사도 여기 한 번이면 된다
      const html = inlineLabHtml(read(lab.id, "index.html"), (name) => read(lab.id, name));
      const hit = LAB_FORBIDDEN_STORAGE.exec(html);
      if (hit) add(lab.id, "LAB_STORAGE_FORBIDDEN", `앱 저장값을 건드리는 코드: ${hit[0]}`);
    } catch (err) {
      add(lab.id, "LAB_LOAD", (err as Error).message);
    }
  }
  return problems;
}

/** 이 파일이 직접 실행됐는지 (import 되었는지 아닌지) — ESM 판별. */
function isMain(): boolean {
  return Boolean(process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href);
}

/** content/chapters 아래 본문 소스(.mdx·.tsx) 전수 — Term 참조 스캔 대상. */
function collectChapterSources(): { path: string; source: string }[] {
  const root = fileURLToPath(new URL("../content/chapters", import.meta.url));
  return fs
    .readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((rel) => rel.endsWith(".mdx") || rel.endsWith(".tsx"))
    .map((rel) => {
      const abs = path.join(root, rel);
      // Problem 메시지·챕터 추출용 경로는 리포 루트 기준 통일 표기(슬래시)로
      return { path: `content/chapters/${rel.split(path.sep).join("/")}`, source: fs.readFileSync(abs, "utf8") };
    });
}

async function main(): Promise<void> {
  const { registry } = await import("../content/registry.ts");
  const { glossary } = await import("../content/glossary.ts");
  const { chapterIndex } = await import("../content/chapter-index.ts");
  const { tracks } = await import("../content/tracks.ts");
  const { labs } = await import("../content/labs.ts");
  const readLab = (id: string, file: string) =>
    fs.readFileSync(fileURLToPath(new URL(`../content/labs/${id}/${file}`, import.meta.url)), "utf8");
  const { DECKS } = await import("../content/reviews/index.ts");
  const reviews = Object.fromEntries(DECKS.map((d) => [d.id, d]));
  const { CARD_DECKS } = await import("../content/cards/index.ts");
  const cardDecks = Object.fromEntries(CARD_DECKS.map((d) => [d.id, d]));
  const chapters = registry.map((entry) => entry.data);
  const sources = collectChapterSources();
  const problems = [
    ...validateChapters(chapters),
    ...validateGlossary(glossary, chapters),
    ...validateTermRefs(sources, new Set(glossary.map((t) => t.id))),
    ...validateChLinkRefs(sources, chapters),
    ...validateChapterIndex(chapters, chapterIndex),
    ...validateTracks(chapters, tracks),
    ...validateLabs(labs, tracks, readLab, reviews, cardDecks),
  ];

  if (problems.length === 0) {
    console.log(`✓ content 검사 통과 (챕터 ${chapters.length}개 · 용어 ${glossary.length}개 · 실습 ${labs.length}개)`);
    return;
  }

  console.error(`✗ content 검사 실패 — 위반 ${problems.length}건:\n`);
  for (const p of problems) {
    console.error(`  [${p.code}] ${p.message}`);
  }
  process.exit(1);
}

if (isMain()) {
  main().catch((err) => {
    console.error("validate-content 실행 오류:", err);
    process.exit(1);
  });
}
