---
name: issue
description: GitHub 이슈 번호 하나를 받아 파악→구현→검증→PR 착지 순서로 작업한다. 사용자가 "/issue N", "#N 진행해줘"라고 할 때 사용.
---

# /issue — 이슈 작업 절차

입력: 이슈 번호 1개.

## 1. 착수 & 파악

1. `git fetch origin`으로 최신 `origin/main`을 확인한다.
2. 이슈 내용을 읽는다 (`gh issue view <N>`). `gh` 차단 머신이면 사용자에게 본문을 요청한다.
3. 이슈에 언급된 파일과 현재 코드 상태를 실제로 확인한다. 이미 해결됐거나 전제가 어긋나면 멈추고 보고한다.
4. `origin/main`에서 작업 브랜치를 분기한다:
   ```bash
   git switch -c <type>/<N-짧은-주제> origin/main
   ```

## 2. 요건 정리 & 구현

- 완료 기준이 모호하거나 설계 선택지가 열려 있으면 추측하지 말고 사용자에게 먼저 묻는다.
- 커밋 메시지는 영어 conventional-commits 형식을 따른다.

## 3. 검증

- 코드/콘텐츠 변경: `npm run typecheck && npm run validate` + 관련 테스트 통과 확인.
- UI 변경: 로컬 또는 Vercel 프리뷰에서 실동작 확인.

## 4. 착지

- `/land` 절차로 `main` 대상 PR을 올린다 (PR 본문에 `closes #N` 포함).
- 작업 중 새로 발견한 별도 과제가 있으면 필요 시 `/write-issue`로 남긴다.
