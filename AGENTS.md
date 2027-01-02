# aws-reps Agent & Workflow Guide

AWS DVA-C03 학습 사이트 (2026-12-01부터 C03 — C02는 2026-11-30 응시 종료).
이 파일이 프로젝트 작업 규칙의 **단일 정본**이다(Antigravity/Orca · Claude Code · Codex 공통).

## Audience — 학습자 페르소나

콘텐츠(본문·인출 카드·셀프 퀴즈·해설)를 쓸 때의 독자는 **한 사람**이다.

- **개발자다** — 코드·JSON·HTTP 요청/응답·CLI는 읽을 줄 안다. 여기까진 설명하지 않아도 된다.
- **AWS는 처음이다** — 리전·IAM·서버리스 등 클라우드 개념은 백지에서 설명한다. AWS 용어는 처음 등장할 때 풀어 준다.
- **AWS 자격시험을 쳐 본 적이 없다** — DVA가 첫 시험이다. 기출 감각·출제 경향·함정 유형을 스스로는 모른다.

### 핵심 규칙: 학습자가 답할 수 없는 걸 묻지 않는다

시험 메타지식(출제 경향·함정 유형·정답 패턴)은 **콘텐츠가 알려주는 정보**이지 **인출 대상이 아니다**.

- ❌ "각각이 시험에서 어떤 함정·정답 패턴으로 나오는지 말해 보세요" / "이 패턴이 여전히 출제되는 이유는?"
- ✅ 물음은 **본문이 가르친 것**만 묻는다 → "각각이 무엇을 뜻하는지 한 줄씩 설명해 보세요"
- ✅ 시험 각도는 **모범 답변(`a`)·`ExamPoint`·해설에 얹어 알려준다**
- 예외 아님: "…시험 정답 기준의 예방책은?"처럼 **정답이 본문에 있는** 질문에 시험 프레이밍만 씌운 형태는 적법하다.

## 콘텐츠 용어·검수 기준

- **확정 표기** (AWS 공식 한국어 콘솔·시험 문형 기준):
  - `role` → **역할** (최초 등장은 `역할(Role)` 병기)
  - `credential` → **자격 증명** (띄어쓰기)
  - `user` → IAM 사용자는 **유저**, 앱 최종 사용자는 **사용자**로 구분 (단, AWS 콘솔 고유명칭 **루트 사용자**는 유지)
  - `Credential Report` → 영문 단수, 한국어 `자격 증명 보고서`
- **문항 생성물 주의**: 챕터 `drills.ts`는 `content/drills-src/*.json`에서 `scripts/import-drills.ts`로 생성된다. 문항을 고칠 때는 원본 JSON을 수정하고 재임포트한다.
- **챕터 검수 시 3관점**: ① AWS 공식 문서 대조(`docs/VERIFIED_FACTS.md` 또는 공식 문서 URL 근거 — 기억에 의존 금지), ② 본문·그림(`figs.tsx`)·인출 카드·셀프 퀴즈·outro 간 내부 일관성, ③ 학습자 페르소나(정의 전 사용·본문에 없는 재료 요구·시험 메타지식 인출 여부).
- **SAA 섹션 제작**: 새 SAA 섹션(실습·카드·복습)을 만들거나 검수할 때는 [`docs/SAA_SECTION_GUIDE.md`](docs/SAA_SECTION_GUIDE.md)를 먼저 읽는다.

## Branch & PR workflow (`main` 단일 트렁크)

- **`main`**: GitHub 기본 브랜치이자 Vercel 프로덕션(`aws-reps.vercel.app`) 트렁크.
- **작업 브랜치**: 최신 `origin/main`에서 주제별로 분기한다 (`feat/*`, `fix/*`, `docs/*`, `chore/*`, `content/*`). 한 브랜치 = 한 주제.
- **기본 착지 = 가벼운 PR**:
  1. 브랜치에서 작업·검증 후 push → `main` 대상 PR 생성.
  2. PR은 **CI(`verify`) 통과 + Vercel 프리뷰 확인** 후 사용자 승인을 받아 머지한다.
  3. 브랜치 push·PR 생성은 사전 확인 없이 바로 진행해도 된다. **머지(프로덕션 반영)만 사용자 승인 후** 실행한다.
  4. 오탈자·한두 줄 수준의 사소한 수정은 사용자가 원할 때 `main` 직접 커밋을 허용한다.
- **AI 코드 리뷰는 선택**: 모든 PR에 의무 적용하지 않는다. 큰 구조 변경·민감한 로직·사용자 요청 시에만 돌린다.
- **워크트리**: 병렬 작업용 워크트리 생성·정리는 현재 도구(Orca 등)에 맡긴다.

## Task management

- 큰 기능·추후 과제·발견된 버그는 **GitHub Issues**에 기록한다 (별도 백로그 md 금지).
- 매 작업마다 이슈를 먼저 만들 필요는 없다. 이슈가 있는 작업이면 PR 본문에 `closes #N`을 적어 머지 시 자동으로 닫히게 한다.

## Quality gates

변경 후 PR을 올리기 전에 관련 검증을 로컬에서 확인한다:

```bash
npm run typecheck      # tsc --noEmit
npm run validate       # 콘텐츠 계약 검사 (scripts/validate-content.ts)
npm run validate:test  # 검증기 회귀 테스트
npm run progress:test  # 진도·오답 노트 순수 로직 회귀 테스트
npm run sw:test        # 오프라인 프리캐시 목록 회귀 테스트
npm run ja:test        # 일본어판 글 추출기·공개 문 회귀 테스트
```

- Node 버전 정본은 `.nvmrc`(24, 하한 22.18+).

## Process & safety rules

- **CRITICAL (`gh` CLI 차단 정책)**: `gh` CLI는 기본 차단이다. 홈 마커(`~/.claude/aws-reps-allow-gh`)가 있고 `gh` 활성 계정이 개인 계정(`padahkim`)인 머신에서만 허용한다. 회사 머신에서는 plain `git`만 사용하고 PR/이슈는 GitHub 웹을 사용한다. (Claude Code에서는 `.claude/settings.json`의 `scripts/git_guard.py` 훅이 이를 강제하며, 다른 에이전트에서도 같은 규칙을 지킨다.)
- **CRITICAL (시크릿 금지)**: API 키·토큰·시크릿을 코드/번들/리포에 노출하지 않는다.
- **CRITICAL (파괴적 명령 금지)**: `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`, `git branch -D`를 임의로 실행하지 않는다.
- **패키지 매니저**: `npm` 고정 (`package-lock.json` 커밋 필수, yarn/pnpm 혼용 금지).
- **커밋 메시지**: 영어, conventional-commits 형식 (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`).
