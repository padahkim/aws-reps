# SAA 수업에 참고한 네 저장소

[자료 목록](README.md) · [수업 설계](PLAYBOOK.md) · [실험 이력](HISTORY.md)

2026-12-20에 받은 네 저장소를 기준으로 한다. 실제 실행 결과와 수업에 적용할 아이디어를 분리했다. 조사 때 개인 키나 유료 API를 사용하지 않았으며 외부 모델로 티켓 실험을 생성하지 않았다.

| 저장소 | 조사 커밋 | 활용할 순간 |
|---|---|---|
| HKUDS/DeepTutor | [1961fbe](https://github.com/HKUDS/DeepTutor/tree/1961fbe95a16f03c9e0b79834c4b9344454e42a0) | 단일 인터랙티브 장면의 시각화와 검증 |
| d-wwei/learn-anything | [278ca57](https://github.com/d-wwei/learn-anything/tree/278ca5722c7473fcf9743d333c0229054c93f4fc) | 오개념을 구분하고 다음 시도에서 설명 방식을 바꾸기 |
| ChenChenyaqi/learn-anything | [83b33cb](https://github.com/ChenChenyaqi/learn-anything/tree/83b33cb6f897c3ee26b341abee800976dfa34b66) | 실습 기회와 후속 탐구 방향 구성 |
| guicortei/feynman-technique | [7905e9b](https://github.com/guicortei/feynman-technique/tree/7905e9b1a2301896e72c04ebe12ffcc26ac25bb8) | 용어 도입과 인과관계의 빈틈 검수 |

## 티켓 실험에 어떻게 반영했나

첫 티켓 실험(E-1)은 Antigravity가 독립 페이지로 제작했다. 네 프로젝트의 코드나 모델을 실행 환경에 연결하지 않았다. DeepTutor에서 살핀 장면 단위 제작과 검증, 두 learn-anything의 오개념별 대응과 직접 조작 기회, Feynman 방식의 자기 설명을 **수업을 검토하는 관점**으로 남겼다. 아래 적용 예시는 각 저장소의 기능을 이식했다는 뜻이 아니다.

초판 피드백 이후에는 ‘왜 복사본을 두는가’를 앞에서 체험하고 ‘왜 0장인가’를 나중에 설명한다. [체험 이력](HISTORY.md)을 기준으로 본다. 아래 §5의 도구 간 비교는 아직 실행하지 않았다.

## 1. DeepTutor

**확인한 기능** — [교재 계획 프롬프트](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/deeptutor/book/prompts/en/page_planner.yaml)는 5~10개 블록, 하나 이상의 긴 본문을 권한다. [단일 HTML 시각화](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/deeptutor/visualizers/builtin.py#L249-L270)는 CSS와 JS를 한 문서에 포함할 수 있다. [뷰어](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/web/components/visualize/VisualizationViewer.tsx#L570-L630)는 소스를 복사한다. [저장소의 실제 교재 화면 예시](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/docs/media/screenshots/guide/book/03-book-demo-interactive-module.png)도 확인했다.

**당시 실행 결과** — 격리 사본 `.deeptutor-lab/`에서 CLI의 도움말과 book list를 실행했다. 빈 목록이 나왔다. Python 30건, Node 17건, 뷰어 Vitest 23건으로 기존 테스트 70건이 통과했다. 동봉된 테스트용 HTML이 jsdom에서 Ready를 출력했다. [책 블록 검사](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/tests/book/test_interactive_html_validation.py)는 모의 모델 응답을 쓴다. [검사 예제](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/tests/visualizers/test_registry_and_tool.py#L149-L159)에서는 빈 초기화 동작도 통과했다.

**결론** — 첫 비교 단위는 되감기 장면 하나다. [생성 규칙](https://github.com/HKUDS/DeepTutor/blob/1961fbe95a16f03c9e0b79834c4b9344454e42a0/deeptutor/agents/visualize/prompts/en/code_generator_agent.yaml#L147-L179)은 외부 라이브러리나 호스트의 sendPrompt를 허용한다. 독립 실행, 두 화면의 공통 시간축, 되감기, 조건 변경, 초기화 후 상태를 직접 확인한다. 실제 모델 생성 품질, 브라우저 이식, 학습 진도·채점 이전은 검증되지 않았다.

## 2. d-wwei

LICENSE, README.md, SKILL.md 세 파일로 구성된다. 독립 실행할 시뮬레이터나 테스트는 없다. [쉽게 보기와 오답 진단](https://github.com/d-wwei/learn-anything/blob/278ca5722c7473fcf9743d333c0229054c93f4fc/SKILL.md#L656-L729), [복습 방식](https://github.com/d-wwei/learn-anything/blob/278ca5722c7473fcf9743d333c0229054c93f4fc/SKILL.md#L948-L972)을 읽었다.

**수업 적용 예시** — 먼저 선택한 설계의 결과를 보인다. 둘 다 복사본으로 보냈다면 “공연 목록은 빨라졌어요. 그런데 방금 산 표는 어느 쪽에 있었죠?”라는 단서 하나를 줄 수 있다. 같은 지점에서 다시 막히면 두 수량과 시간축만 남긴다. 개념 혼동에는 나란히 비교하기, 선수 지식 부족에는 짧은 보충, 조건 오판에는 한 조건을 바꾸는 실험을 제안한다.

## 3. ChenChenyaqi

`chen-lab/`에서 CLI 1.6.3을 격리 빌드하고 빈 작업 영역에 초기화했다. 스킬 6개와 명령 6개가 생성됐다. 동봉 예제에서 숙달 5/24(21%)와 4문항 덱 검증을 확인했다. 대시보드 빌드 및 웹 테스트 13개 파일 292건이 통과했다. 이 수치는 예제 데이터다.

[실습 지침](https://github.com/ChenChenyaqi/learn-anything/blob/83b33cb6f897c3ee26b341abee800976dfa34b66/packages/cli/src/core/templates/workflows/learn-practice.ts#L25-L33)은 시스템 설계를 대화형 활동으로 분류한다. [복습 계산](https://github.com/ChenChenyaqi/learn-anything/blob/83b33cb6f897c3ee26b341abee800976dfa34b66/packages/cli/site/src/components/review/useReview.ts#L53-L81)에서 설명만 보고 연습하지 않은 개념에 100점을 가산한다. [후속 선택지](https://github.com/ChenChenyaqi/learn-anything/blob/83b33cb6f897c3ee26b341abee800976dfa34b66/packages/cli/src/core/templates/workflows/learn-explain.ts#L142-L151)도 참고할 수 있다.

**수업 적용 예시** — 재생만 본 사람에게 다음번에는 직접 조회 시점을 바꾸게 한다. 이미 해본 사람은 다른 업종의 사례나 더 깊은 탐구로 넘어간다. 점수 공식을 채택한 것은 아니다.

## 4. Feynman Technique

동봉된 validate.py와 validate_i18n.py를 실행했다. 스킬 하나와 번역 9개 검증 통과, 권장 분량 초과 경고 1건이었다. 문서 규격 검사까지 확인했다. [용어 도입 규칙](https://github.com/guicortei/feynman-technique/blob/7905e9b1a2301896e72c04ebe12ffcc26ac25bb8/skills/feynman-technique/SKILL.md#L159-L181), [한 가지씩 되묻기](https://github.com/guicortei/feynman-technique/blob/7905e9b1a2301896e72c04ebe12ffcc26ac25bb8/skills/feynman-technique/SKILL.md#L379-L399), [설명 전후 예시](https://github.com/guicortei/feynman-technique/blob/7905e9b1a2301896e72c04ebe12ffcc26ac25bb8/examples/before-after.md)를 참고했다.

**수업 적용 예시** — “복제가 느려서요”라는 말로 끝나면 조회와 복제 중 무엇이 먼저 도착했는지 한 번만 짚는다. ‘비동기’라는 용어가 원인 설명을 대신하지 않게 한다. 선택적 도움말과 저자 검수에 먼저 활용한다.

## 5. 두 제작 방식의 공정한 비교

모델을 사용할 수 있는 조건이 갖춰지면 한 장면으로 DeepTutor 생성과 테라 직접 제작을 비교할 수 있다. 같은 E 시안, 시간표, 성공 기준을 전달한다. 별도 키·과금이 필요한 도구는 이번 조사 범위에 포함되지 않았다.

| 관점 | 동일하게 확인할 것 |
|---|---|
| 정확성 | SPEC 3절 조작 검수표, 특히 복사본 1장과 고객 0장이 동시에 가능한 시점 |
| 학습 | 원인을 스스로 발견하는지, 정답을 유도하는 안내가 필요했는지 |
| 시각 | 밝은 화면과 어두운 화면의 가독성, 복제와 조회 구분 |
| 수정 | 지연값과 조회 시점을 바꾸었을 때 어긋나는 부분, 초기화 동작 |
| 제작성 | 실제 작업 시간, 반복 수정 횟수, 측정 가능한 토큰과 비용, 외부 환경 의존성 |

### 근거를 다시 찾을 때

- [SAA-C03 공식 시험 가이드](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html) · [확장성과 복원력 관련 과제](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain2.html)
- [Amazon RDS 읽기 복제본](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html) · [Multi-AZ 배포별 차이](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html)
- 후속 탐구 예시의 근거는 [CloudFront 캐시 만료](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html), [SQS 메시지 가시성 제한 시간](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html), [S3 버전 관리](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html)다.

위 기록은 조사 당시의 실행 범위다.

## 6. v4에서 확인할 수 있는 적용 사례 · 2026-12-21

| 조사에서 얻은 관점 | 대응하는 수업 장면 | 다음 수업에 던질 질문 |
|---|---|---|
| DeepTutor · 한 장면을 눈으로 검증 | 145ms 요청과 응답의 왕복, 500ms 비교 | 원리 하나를 한 장면에서 직접 확인할 수 있는가? |
| d-wwei · 오개념에 맞춰 피드백 변경 | 복제본에 1장이 생기면 앱도 바뀐다고 예상한 경우 마지막 응답을 짚는다 | 오답을 골랐을 때 어떤 조건을 놓쳤는지 보이는가? |
| ChenChenyaqi · 직접 실험과 후속 탐구 | 첫 조회를 옮기고 복제가 느린 날로 바꾼다 | 성공한 설정에 조건 하나를 바꾸면 어떤 질문이 생기는가? |
| Feynman Technique · 자기 말로 설명 | 왜 원본 1장과 고객 0장이 동시에 가능한지 설명하고 새 서비스에 적용한다 | 용어를 외우지 않아도 사건의 순서부터 설명할 수 있는가? |

자기 설명은 체험 때 관찰할 기준이다. 자동 채점이나 AI 대화 기능은 구현하지 않았다. §5의 별도 제작 방식 비교와 비용·효율 평가는 미실시다.
