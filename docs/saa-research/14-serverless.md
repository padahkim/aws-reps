# 섹션 14 서버리스: 시험 핵심 조사

과제: 1.2(Cognito), 2.1(API 관리, 서버리스 패턴), 3.2(Lambda 메모리 크기 선택), 4.2(비용에 맞는 컴퓨팅 선택). 확인일 2027-01-01.
출제 빈도는 공식 수치가 없다. 아래 선정은 시험 가이드를 기준으로 한 판단이다.

## ① 핵심 개념
- **서버리스**: 서버 준비·패치·확장을 AWS가 맡고, 쓴 만큼 내는 방식. 서버가 없는 것이 아니라 관리하지 않는 것이다.
- **AWS Lambda**: 이벤트가 오면 함수 코드를 실행하는 서비스. 요청 수와 실행 시간(메모리 크기 반영)으로 과금한다.
- **상태 비저장(stateless)**: 함수는 호출 사이에 데이터가 남는다고 믿으면 안 된다. 상태는 DynamoDB나 S3 등에 둔다.
- **동시성**: 같은 순간에 처리 중인 요청 수. 대략 초당 요청 수 × 평균 실행 시간(초). 한도를 넘으면 스로틀링(요청 거절)된다.
- **콜드 스타트**: 새 실행 환경을 준비하느라 첫 응답이 늦어지는 현상.
- **메모리 설정**: Lambda는 메모리를 늘리면 CPU도 비례해 늘어난다. CPU만 따로 고를 수 없다.
- **Amazon API Gateway**: 클라이언트와 백엔드 사이의 API 입구. 인증, 요청 제한, 캐싱을 맡는다.
- **VPC 연결 Lambda**: 프라이빗 DB에 접근하려고 함수를 VPC에 붙인 것. 인터넷으로 나가려면 NAT 게이트웨이가 필요하다.
- **Amazon Cognito**: 앱 사용자의 가입·로그인을 맡는 서비스. 사용자 풀과 자격 증명 풀 두 부분이며 따로 또는 함께 쓴다.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 가끔, 불규칙하게 오는 짧은 작업. 운영 부담 최소 | Lambda |
| S3 업로드 직후 파일 처리 | S3 이벤트 → Lambda |
| 서버 없는 HTTP API | API Gateway + Lambda + DynamoDB |
| 실행이 Lambda 한도를 넘거나 계속 떠 있어야 함 | Fargate(섹션 15) |
| 대량 배치 작업을 대기열로 스케줄링 | AWS Batch |
| 첫 응답 지연 요건이 엄격함(수십 밀리초) | 프로비저닝된 동시성 |
| 중요한 함수의 몫 확보, 또는 DB 보호용 상한 | 예약된 동시성 |
| Lambda가 RDS 연결을 너무 많이 엶 | RDS Proxy |
| 같은 API 응답이 반복돼 백엔드가 바쁨 | API Gateway 캐싱(REST API) |
| 고객별 요청 한도와 API 키 | REST API + 사용량 계획 |
| 단순한 API를 더 싸게 | HTTP API |
| 앱 사용자가 로그인해야 API 호출 가능 | Cognito 사용자 풀 + API Gateway 권한 부여자(authorizer, 토큰을 검사하는 기능) |
| API에 WAF 연결, 또는 VPC 안에서만 공개 | REST API(WAF 통합, 프라이빗 엔드포인트) |
| 급증하는 쓰기를 잃지 않고 처리 | API Gateway → SQS → Lambda |
| CPU가 부족해 함수가 느림 | Lambda 메모리 증가 |
| 이미 만들어진 서버리스 앱을 찾아 배포하거나 조직 안에 공유 | [Serverless Application Repository](https://docs.aws.amazon.com/serverlessrepo/latest/devguide/what-is-serverlessrepo.html). 이름과 용도만 |
| 웹 앱의 빌드·호스팅과 로그인·데이터베이스를 한 번에 준비 | [AWS Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html). 이름과 용도만 |
| 모바일·웹 앱을 실제 휴대전화와 태블릿에서 테스트 | [AWS Device Farm](https://docs.aws.amazon.com/devicefarm/latest/developerguide/welcome.html). 이름과 용도만 |

## ③ 헷갈리는 짝
- **예약된 / 프로비저닝된 동시성**: 자리 확보와 상한, 추가 요금 없음 / 미리 데워 콜드 스타트 감소, 추가 요금 있음.
- **REST API / HTTP API**: 기능 많음(API 키, 캐싱, WAF, 프라이빗) / 기능 적고 저렴.
- **Lambda / Fargate**: 이벤트마다 짧게 실행 / 컨테이너를 오래 실행.
- **퍼블릭 서브넷에 둔 Lambda / 인터넷 접근**: 퍼블릭 서브넷에 붙여도 퍼블릭 IP가 없어 나갈 수 없다. 프라이빗 서브넷 + NAT로 한다.
- **Cognito 사용자 풀 / 자격 증명 풀**: 누구인지 확인하고 토큰(JWT) 발급 / 토큰을 임시 AWS 자격 증명으로 바꿔 앱이 S3·DynamoDB 등을 직접 호출.
- **Lambda로 단계 잇기 / Step Functions**: 직접 짠 재시도와 상태 관리 / 관리형 조율.

## ④ 꼭 필요한 수치
| 항목 | 값 | 근거 |
|---|---|---|
| Lambda 최대 실행 시간 | **현재 30분**(2026-11에 15분에서 확대), 기본 3초. Lambda 관리형 인스턴스의 비동기 호출 등은 90분 | [제한 시간 설정](https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html), [발표](https://aws.amazon.com/about-aws/whats-new/2026/11/aws-lambda-30-minute-ondemand-event-functions/) |
| Lambda 메모리 | 128MB~10,240MB | [할당량](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html) |
| 기본 동시성 | 계정·리전당 1,000(증가 요청 가능, 새 계정은 더 낮을 수 있음) | 위와 같음 |
| API Gateway 통합 제한 시간 | REST API 기본 29초(리전·프라이빗만 증가 요청 가능), HTTP API 최대 30초(증가 불가). Lambda가 30분까지 돌아도 API 응답은 여기서 끊긴다 | [통합 제한 시간](https://docs.aws.amazon.com/help-panel/apigateway/latest/console/rest-timeout.html), [HTTP API 할당량](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html) |

그 밖의 근거: [REST와 HTTP API](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html) · [동시성](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html) · [RDS Proxy](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy-planning.html) · [VPC Lambda의 인터넷 접근](https://repost.aws/knowledge-center/internet-access-lambda-function) · [Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html) · [Cognito 권한 부여자](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-integrate-with-cognito.html) · [SnapStart와 프로비저닝된 동시성](https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html) · [캐싱](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-caching.html)

**중요, 15분과 30분**: 할당량 문서와 발표는 30분이지만, 공식 [Fargate·Lambda 비교 가이드](https://docs.aws.amazon.com/decision-guides/latest/decision-guides/fargate-or-lambda.html)(2026-08 갱신)는 아직 15분이다. 이 저장소의 `docs/VERIFIED_FACTS.md`와 DVA 챕터 `ch1-2`는 2027-01-02에 30분으로 고쳤다(별도 PR). 본문은 "현재 30분, 2026-11 이전 자료는 15분"으로 쓰고, 문제는 20분처럼 경계에 걸리는 값 대신 "중단 없이 몇 시간 연속 계산"처럼 어느 기준에서도 답이 같은 조건을 쓰는 것이 안전하다.

## ⑤ 빼도 되는 것
레이어·버전·별칭, 이벤트 소스 매핑 튜닝, 매핑 템플릿, 카나리 배포, SnapStart, Lambda 관리형 인스턴스·MicroVM·내구성 함수, SAM 문법, 페이로드 한도 암기. 대부분 개발자 시험(DVA) 깊이다. Cognito는 위의 두 풀 구분까지면 된다.

## ⑥ 실습 아이디어
API Gateway → Lambda → DynamoDB를 만들고, 예약된 동시성을 낮춰 스로틀링이 나는 것을 본 뒤 중간에 SQS를 넣어 비교한다. 예약은 "미예약 동시성 − 100"까지만 되므로([문서](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)), 한도가 낮은 새 계정은 먼저 계정 동시성 한도를 확인한다.

## ⑦ 미확인
- SAA-C03 시험이 30분 변경을 언제 반영하는지(공식 안내를 찾지 못함).

## 검수 기록 (2027-01-01)
고친 것
- API Gateway 제한 시간: "기본 29초"를 API 전체 값처럼 적음 → REST API 29초(리전·프라이빗만 증가 가능), HTTP API 최대 30초(증가 불가). [REST](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html), [HTTP](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html)
- 첫 응답 지연: "없애야 함" → "요건이 엄격함(수십 밀리초)". 프로비저닝된 동시성도 콜드 스타트가 생길 수 있고, 단순히 줄이는 것이면 SnapStart도 답이 된다. [SnapStart](https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html), [동시성](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html)
- Lambda 제한 시간: 30분 확인. 관리형 인스턴스의 90분 예외 추가. [문서](https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html)
- 문제 작성 권고: "몇 시간" → "중단 없이 몇 시간 연속 계산". 내구성 함수는 여러 번 나눠 실행하며 최대 1년까지 이어진다. [비교 가이드](https://docs.aws.amazon.com/decision-guides/latest/decision-guides/fargate-or-lambda.html)
- 실습: 새 계정은 동시성 한도가 낮아 예약이 막힐 수 있다는 전제 조건을 추가. [문서](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)
- Cognito 3줄 추가(과제 1.2). [Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html), [API 로그인](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-integrate-with-cognito.html)
- 미확인에서 해제: 예약된 동시성은 추가 요금 없음, 프로비저닝된 동시성은 있음. [동시성](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html)

확인하지 못한 것: 시험의 30분 반영 시점.

### 보충 (2027-01-02)
- 대상 서비스 목록의 Serverless Application Repository·Amplify·Device Farm을 ②에 한 줄씩 추가.
