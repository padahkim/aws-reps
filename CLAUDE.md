# Project: aws-reps

프로젝트의 모든 작업 규칙·페르소나·브랜치 전략·검증 기준의 정본은 [`AGENTS.md`](AGENTS.md)다. 작업 전 반드시 읽고 따른다.

@AGENTS.md

## Claude Code 전용 하네스 메모

- **PreToolUse 훅**: `.claude/settings.json`이 `scripts/git_guard.py`를 등록해 `gh` CLI(홈 마커 `~/.claude/aws-reps-allow-gh` + 개인 계정 `padahkim` 미충족 시)와 파괴적 명령을 차단한다.
