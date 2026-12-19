---
name: land
description: 작업 브랜치를 main 대상 PR로 착지시킨다(push → PR 생성 → CI·프리뷰 확인 → 사용자 승인 후 머지). 작업 단위가 끝났을 때 호출한다.
---

# /land — 작업 브랜치 PR 착지

목표: 현재 작업 브랜치의 변경을 깔끔하게 `main` 대상 PR로 올리고, 확인·승인 후 머지한다.

## 1. 사전 확인

1. 현재 브랜치가 `main`이 아닌 작업 브랜치인지 확인 (`git branch --show-current`).
2. 워킹트리가 클린한지 확인 (`git status --porcelain`). 미커밋 변경이 있으면 먼저 커밋한다.
3. 로컬 검증 통과 확인:
   - 기본: `npm run typecheck && npm run validate`
   - 로직/스크립트 변경 시 해당 테스트(`validate:test`, `progress:test`, `sw:test`)도 실행한다.

## 2. Push & PR 생성

```bash
BR=$(git branch --show-current)
git push -u origin "$BR"
```

- **`gh` 차단 머신(회사 등)**: 여기서 멈추고 compare 링크(`https://github.com/padahkim/aws-reps/compare/main...<BR>`)와 변경 요지를 보고한다.
- **`gh` 허용 머신(개인)**: 바로 PR을 만든다.

```bash
gh pr create --base main --head "$BR" --title "<conventional-commits 제목>" --body "<본문>"
```

### PR 본문 형식

- **무엇을·왜**: 2~4문장. 연결된 이슈가 있으면 `closes #N`.
- **주요 변경**: 리뷰어가 봐야 할 핵심만 간결하게.
- **검증**: 실제로 실행한 명령과 결과 (화면 변경이면 프리뷰에서 볼 위치 한 줄).

PR 링크와 변경 요지를 사용자에게 보고한다. **여기까지 하면 착지 보고 완료 — 머지는 사용자 승인 후 진행한다.** (사용자가 세션 중 즉시 머지를 명시한 경우에만 바로 3단계로 간다.)

## 3. 확인 & 머지 (사용자 승인 후)

1. PR의 CI(`verify`)와 Vercel 프리뷰 체크가 통과했는지 확인한다 (`gh pr checks <PR>`). 실패가 있으면 머지하지 않고 보고한다.
2. 승인 시점 이후 브랜치에 새 커밋이 추가됐다면 변경 내용을 다시 알리고 확인받는다.
3. 머지 및 원격 브랜치 삭제:

```bash
gh pr merge <PR> --merge --delete-branch
```

4. 메인 워크트리라면 로컬 `main`을 최신화한다 (`git fetch origin`). 다른 워크트리에 `main`이 체크아웃돼 있어 `--delete-branch`의 로컬 브랜치 전환이 실패하더라도 원격 머지는 완료된 것이므로 `gh pr view <PR> --json state,mergedAt`으로 확인하고 마무리한다.

## 참고

- AI 코드 리뷰(`@codex review` 등)는 의무가 아니다. 사용자가 요청하거나 큰 변경일 때만 선택적으로 사용한다.
- Projects 보드 수동 갱신이나 워크트리 강제 청소는 수행하지 않는다.
- `git_guard.py`가 커밋 메시지 본문의 단독 `gh <단어>`를 오탐할 수 있으니 커밋 메시지에는 `gh-CLI`처럼 표기한다.
