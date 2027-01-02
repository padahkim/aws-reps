**한국어** · [日本語](README.ja.md)

# aws-reps · 직접 고르고 결과를 보는 AWS 실습

공연이 끝나 서버를 정리했더니 환불 창구에서 구매 내역을 조회할 수 없습니다. **서버는 지우면서 데이터베이스는 계속 쓰려면 무엇을 바꿔야 할까요?** 설정을 바꾸고 다시 삭제해 보세요. 선택에 따라 사라지는 자원과 환불 창구의 응답이 달라집니다.

[CloudFormation 실습 시작하기](https://aws-reps.vercel.app/labs/saa-13-stack) (큰 화면 권장) · [휴대폰으로 IAM 요청 심사하기](https://aws-reps.vercel.app/labs/saa-02-gate) · [홈](https://aws-reps.vercel.app/)

![CloudFormation 실습 첫 장면. 스택 삭제 뒤 서버와 DB가 사라지고 환불 창구의 조회가 실패했다](docs/screenshots/saa-stack.png)

AWS가 처음인 개발자를 위한 브라우저 시뮬레이션입니다. 기본 트랙은 **SAA-C03 (Solutions Architect – Associate)**입니다. 실제 AWS 계정 없이 장애를 재현하고 다른 설계를 시험할 수 있습니다.

## 어떤 결정을 연습하나요?

| SAA 섹션 | 직접 해 볼 일 |
| --- | --- |
| [1 · VPC](https://aws-reps.vercel.app/labs/saa-01-path) | 요청을 보내 멈춘 지점을 찾고 경로와 방화벽 규칙을 고칩니다. 그림 카드로 네트워크 연결 방법을 비교합니다. |
| [2 · IAM과 다중 계정](https://aws-reps.vercel.app/labs/saa-02-gate) | 7일간 출입 심사관을 맡아 정책에서 근거를 짚고 요청 27건을 처리합니다. |
| [13 · CloudFormation](https://aws-reps.vercel.app/labs/saa-13-stack) | 실습 7개에서 자원 보존, 배포 실패 시 복구, 설정 차이 등을 다룹니다. 나머지 개념은 그림으로 훑습니다. |

홈 기준으로 실습 11개(큰 화면용 7개, 모바일에서도 가능한 시각 자료·실습 3개, VPC 카드 묶음 1개)와 섹션별 출퇴근 복습 3개가 있습니다. [통합 복습](https://aws-reps.vercel.app/labs/saa-review)은 공부를 시작한 섹션에서 복습할 때가 된 문제를 섞어 냅니다.

![홈의 트랙 선택, 출퇴근 복습과 섹션별 실습 목록](docs/screenshots/home.png)

[DVA-C03](https://aws-reps.vercel.app/?track=dva)은 IAM, S3, Lambda, Cognito 네 챕터로, [AWS 기초](https://aws-reps.vercel.app/?track=foundation)는 공통 입문 한 챕터로 구성됩니다. 본문에서 인출 카드와 셀프 퀴즈로 이해를 확인하고, 챕터 퀴즈에서 틀린 문제는 오답 노트에서 다시 풉니다.

목록의 기준은 [트랙 설정](content/tracks.ts), [실습 목록](content/labs.ts), [챕터 등록부](content/registry.ts)입니다.

## 선택이 틀렸을 때 무엇을 보여 줄까

여러 학습 자료와 [다른 학습 도구의 사례](docs/references/saa-learning/README.md)를 참고해 학습과학의 원리에 따라 내용을 재구성했습니다. 환불 창구 사례는 다음 순서로 진행합니다.

1. **예측하고 관찰합니다.** 여러 자원을 한 묶음으로 관리하는 스택을 지우기 전에 무엇이 남을지 예상합니다. 실행 후 그림과 이벤트 기록을 대조해 예상이 어긋난 지점을 찾습니다.
2. **놓친 조건을 확인합니다.** 스택 삭제를 막으면 DB는 살지만 서버 비용도 계속 듭니다. 사본만 남기면 당장 환불 조회를 할 수 없습니다. 같은 장면에서 설정을 바꿔 두 조건을 함께 만족시켜 봅니다.
3. **기억에서 꺼내 다른 상황에 적용합니다.** 표를 가리고 정책별 결과를 떠올립니다. 이미 환불이 끝난 공연이라면 어떤 선택을 할지 다시 판단합니다. 복습에서도 조건 하나가 달라졌을 때 답이 바뀌는 이유를 짚습니다.

시험이 처음인 사람도 배운 내용으로 풀 수 있게 출제 관점은 해설에서 소개합니다. [섹션 제작 가이드](docs/SAA_SECTION_GUIDE.md)에 오답 경로와 힌트를 검수하는 방법을 정리했습니다.

## 구현과 검증

| 선택 | 이유 |
| --- | --- |
| Next.js App Router 정적 내보내기 | 페이지를 빌드할 때 만들고 시뮬레이션은 브라우저에서 실행합니다. 서비스 워커가 오프라인에 필요한 파일을 미리 저장합니다. |
| React · TypeScript · MDX | 챕터에는 본문과 상호작용을 함께 작성합니다. 독립 HTML 실습은 iframe에 넣어 각 실습의 스타일과 실행 상태를 분리합니다. |
| localStorage와 순수 함수 | 로그인 없이 바로 시작합니다. 복습 날짜와 진도 계산은 브라우저에서 분리해 날짜가 바뀌는 경우도 회귀 테스트합니다. |
| [콘텐츠 규약](content/schema.ts)과 [검증기](scripts/validate-content.ts) | 타입만으로 확인하기 어려운 참조와 문항 데이터 오류를 빌드 전에 찾습니다. |

서비스 동작과 수치는 AWS 공식 문서와 대조합니다. [섹션 조사 자료](docs/saa-research/)와 [사실 확인 기록](docs/VERIFIED_FACTS.md)에 근거를 남기고, 실습에서 단순화한 동작이나 가상 값은 화면에서 밝힙니다.

현재 **Vercel**에서 정적 파일을 제공합니다. 로그인과 백엔드가 없어 학습 기록은 해당 브라우저에만 남고 기기 간 동기화가 되지 않습니다. [AWS 호스팅 이전](https://github.com/padahkim/aws-reps/issues/16), [로그인](https://github.com/padahkim/aws-reps/issues/17), [서버에 학습 기록 저장](https://github.com/padahkim/aws-reps/issues/18)은 계획 단계입니다.

## 개발

Node.js 24([.nvmrc](.nvmrc))와 npm을 사용합니다.

```sh
npm ci
npm run dev    # http://localhost:3000
npm run build  # out/
```

[CI의 verify](.github/workflows/ci.yml)는 main 대상 PR과 main 푸시에서 아래 검사를 실행합니다. 배포용 빌드는 Vercel 프리뷰에서 확인합니다.

```sh
npm run typecheck
npm run validate
npm run validate:test
npm run progress:test
npm run sw:test
npm run ja:test
```

각각 타입, 콘텐츠와 번역 사전, 검증기 회귀, 진도·복습, 오프라인 저장 목록, 일본어 추출과 공개 조건을 검사합니다.

[아키텍처](docs/ARCHITECTURE.md) · [문서 지도](docs/README.md) · [작업 규칙](AGENTS.md)
