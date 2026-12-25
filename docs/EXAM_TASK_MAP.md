# EXAM_TASK_MAP — DVA-C03 시험 가이드 Task ↔ 커리큘럼 챕터 매핑

> 작성: 2026-12-12, #305. C02판(`docs/_frozen/EXAM_TASK_MAP.md`)을 대체하는 **활성** 매핑이다. 형식은 C02판을 따른다.
> 챕터 id는 `docs/CURRICULUM.md` §2 기준. 공개된 챕터는 ch0-1·ch0-2·ch1-1·ch1-2·ch3-1이고, 나머지는 커리큘럼상 담당 예정이다.
>
> **근거 — AWS 공식 시험 가이드 (DVA-C03)**:
> - 개요: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html
> - Domain 1~4: `https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03-domain{1..4}.html`
> - C02 대비 변경: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/dva-03-comparison.html
> - 서비스 목록: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/dva-03-in-scope-services.html
>
> 시험 메타 (개요 페이지 확인값): 도메인 비중 30/26/22/22% · 채점 50 + 비채점 15문항 · 합격 720/1000 (스케일 100–1000). C03 접수 2026-10-27 시작, C02 마지막 응시일 2026-11-30.

## C02 → C03 변화 요약

| 구분 | 내용 |
|---|---|
| 비중 | Domain 1 32→30%, Domain 3 24→22%(이름이 Deployment → **Testing and Deployment**), Domain 4 18→22%. Domain 2는 26% 그대로 |
| 신설 Task | **2.3 AI 서비스 사용·통합의 보안 위험 식별·완화** (Skill 5개) |
| Skill 추가 | 1.1.9 AI 보조 개발 도구 · 1.1.10 관리형 AI 서비스 통합 · 2.1.4 presigned URL(S3·CloudFront) · 3.1.2 컨테이너 이미지 빌드·관리 · 3.2.5 AI 도구로 테스트 · 3.3.2 컨테이너 오케스트레이션 배포(ECS·EKS·Fargate) · 3.3.9 AI 도구로 CI/CD · 4.1.5 AI 도구로 오류 분석 · 4.3.6 AI 도구로 최적화 |
| 재배치 | SAM 단위 테스트 1.1→3.2 · Lambda 성능 튜닝 1.2→4.3 · 직렬화 1.3→1.1 · API GW 스테이지·커스텀 도메인 3.4→3.1 |
| 통합 | DynamoDB 4 Skill→1(1.3.4) · C02 2.2+2.3(암호화+민감 데이터)→C03 2.2 · C02 3.2+3.3(테스트+자동화)→C03 3.2 · 관측성 8→5 · 최적화 9→6 |
| AI 서비스 | 서비스 목록의 Machine Learning and AI = Amazon Bedrock · Bedrock AgentCore · Amazon Quick · Kiro. C02판의 Amazon Q Developer는 목록에 없다 |
| 범위 밖 (가이드 명시) | 아키텍처 설계, CI/CD 파이프라인 설계·생성, IAM 사용자·그룹 관리, FM 선택·프롬프트 엔지니어링·RAG 설계, AI 안전 프레임워크·가드레일 설계, ETL 설계, 네트워크 인프라 설계 |

## Task 매핑표

| Task | 동사 | 기술 키워드 (가이드 Skill에서 추출) | 담당 챕터 |
|---|---|---|---|
| 1.1 AWS 호스팅 앱 코드 개발 | 개발·작성 | 강결합 vs 느슨한 결합과 분리, 동기 vs 비동기(API GW·SQS·EventBridge), 내결함·복원력(백오프 재시도·우아한 성능 저하), API 생성·확장(요청/응답 변환·검증 규칙), SDK/API 호출, 스트리밍 데이터, 직렬화/역직렬화, 이벤트 기반 패턴(EventBridge·S3 이벤트 알림·SQS·SNS), **AI 보조 개발 도구**, **관리형 AI 서비스 통합** | 0-1(SDK·백오프), 1-1(S3 이벤트 알림), 1-4(API), 2-1~2-5(메시징·이벤트·스트리밍) · **AI 2건: 갭 → #306** |
| 1.2 Lambda 코드 개발 | 개발·구성·통합 | VPC 내 프라이빗 리소스 접근, 환경 변수·파라미터(메모리/동시성/타임아웃/런타임/핸들러/레이어/익스텐션), 이벤트 수명 주기·오류 처리(Destinations·DLQ), 코드·이벤트 소스 매핑·Destinations로 서비스 통합 | 1-2 |
| 1.3 데이터 스토어 활용 | 관리·선택·구성 | 데이터 수명 주기(S3 수명 주기·TTL·보존 기간), 접근 패턴별 스토어 선택(ElastiCache·DynamoDB·S3·RDS), 스토어에 맞는 캐싱, DynamoDB 구성(고카디널리티 파티션 키·읽기 일관성·Query/Scan·키·속성·인덱스) | 1-3, 1-1(수명 주기), 5-4(캐싱·RDS) |
| 2.1 인증·인가 구현 | 구현·구성 | 자격 증명 페더레이션, 접근 제어(세분화 권한·보안 토큰·MFA), 프로그래매틱 액세스, **presigned URL(S3·CloudFront)**, 인증된 AWS 호출, IAM 주체·리소스 권한 정의, IAM 역할 수임 | 0-1(프로그래매틱 액세스·SigV4), 0-2, 3-1, 1-1(S3 presigned URL) · **CloudFront 서명 URL: 갭(5-4 담당 예정, #29 코멘트)** |
| 2.2 암호화·민감 데이터 관리 | 적용·관리 | 저장/전송 중 암호화, 인증서 관리(ACM·Private CA), 클라이언트 vs 서버 측 암호화, 암호화 키 사용, 개발용 인증서·SSH 키, 민감 데이터(PII/PHI) 식별·마스킹·접근 제한, 시크릿 관리 서비스 | 3-2, 3-3, 1-1(S3 암호화), 1-2(환경 변수 암호화) |
| **2.3 AI 서비스 보안 (신설)** | 식별·완화 | AI 서비스 접근 요청·관리, 데이터 프라이버시 통제(VPC 엔드포인트·입출력 학습 미사용), 입출력 필터링(콘텐츠 필터·민감 정보 탐지·PII/PHI 가림·거부 주제·프롬프트 인젝션 방어), AI 에이전트 상호작용 보안(도구 사용 인가·세션 격리·human-in-the-loop 승인), 모니터링 로그의 민감 정보 보호 | **갭 → #306** |
| 3.1 배포 아티팩트 준비 | 준비·관리 | 의존성 관리(환경 변수·구성 파일·컨테이너 이미지), **컨테이너 이미지 빌드·관리(ECR·Dockerfile·태깅·수명 주기 정책)**, 코드 리포지토리, 환경별 구성(AppConfig·Parameter Store·Secrets Manager·API GW·Lambda), API GW 스테이지별 URL·엔드포인트 | 4-1, 4-5, 3-3, 1-4 · **AppConfig: 갭** |
| 3.2 테스트 구현·자동화 | 개발·생성·구성 | 테스트 개발·검증(SAM·CDK·CloudFormation), 외부 의존성 mock API(API GW), 테스트 이벤트(JSON 페이로드), 앱 환경 구성(Lambda 별칭·이미지 태그·Amplify 브랜치·Copilot 환경·API GW), **AI 도구로 테스트 생성·자동화** | 4-3, 4-4, 1-2(별칭), 1-4 · **Amplify·Copilot: 갭** · **AI 도구: 갭 → #306** |
| 3.3 CI/CD로 코드 배포 | 배포·구현 | Lambda 배포 패키징(.zip·컨테이너 이미지·레이어), **컨테이너 오케스트레이션 배포(ECS 태스크 정의·EKS 매니페스트·Fargate·롤링 업데이트)**, IaC 템플릿, CodeDeploy, CodePipeline(리포지토리 연동·다중 환경 진행), 배포 전략(블루/그린·카나리·롤링), 자동/수동 롤백(CloudFormation·CodeDeploy), 소스 제어 라벨·브랜치, **AI 도구로 CI/CD 보조** | 4-5, 4-1, 4-2(배포 전략), 4-3, 4-4, 1-2(패키징·레이어) · **EKS: 갭(4-1 담당 예정)** · **AI 도구: 갭 → #306** |
| 4.1 근본 원인 분석 | 디버깅·해석 | 코드·서비스 통합 이슈 디버깅, 지표·로그·트레이스 해석, 로그 쿼리, 배포 실패 출력 로그, **AI 도구로 오류 분석** | 5-1, 5-2, 4-5(배포 로그) · **AI 도구: 갭 → #306** |
| 4.2 로깅·모니터링·관측성 | 구현 | 구조화 로깅 전략, 커스텀 지표 방출 코드, 알림(쿼터·배포 완료), 트레이싱, 워크로드 헬스(헬스체크·liveness/readiness 프로브) | 5-1, 5-2 · **헬스체크/프로브: 부분 갭(4-0·4-1에 명시 필요)** |
| 4.3 애플리케이션 최적화 | 적용·최적화 | 동시성(Lambda 프로비저닝된 동시성·EC2 Auto Scaling·스레드 풀·커넥션 풀링), 메모리·컴퓨팅 최적화(Lambda 성능 튜닝 포함), 메시징 최적화(SQS·SNS 팬아웃), 캐싱(ElastiCache·DAX·CloudFront), 병목 탐지(CloudWatch), **AI 도구로 최적화 기회 탐지** | 1-2(동시성·메모리), 1-3(DAX), 2-1·2-2(메시징), 5-4(ElastiCache·CloudFront·RDS Proxy), 5-1, 4-0(Auto Scaling) · **AI 도구: 갭 → #306** |

## 역인덱스 (챕터 → 담당 Task)

| 챕터 | 관련 Task |
|---|---|
| 0-1 AWS 기초 | 1.1(SDK·백오프), 2.1(프로그래매틱 액세스·인증된 호출) |
| 0-2 IAM | 2.1 |
| 1-1 S3 | 1.1(이벤트 알림), 1.3(수명 주기), 2.1(presigned URL), 2.2(암호화) |
| 1-2 Lambda | 1.2, 2.2(환경 변수 암호화), 3.2(별칭), 3.3(패키징·레이어), 4.3(동시성·메모리·성능 튜닝) |
| 1-3 DynamoDB | 1.3, 4.3(DAX) |
| 1-4 API Gateway | 1.1(API), 3.1(스테이지 URL), 3.2(mock·테스트 이벤트), 4.3(캐싱) |
| 2-1 SQS / 2-2 SNS / 2-3 EventBridge / 2-4 Kinesis / 2-5 Step Functions | 1.1(결합도·동기/비동기·이벤트·스트리밍), 4.3(메시징 최적화) |
| 3-1 Cognito | 2.1 |
| 3-2 KMS | 2.2 |
| 3-3 Secrets Manager·Parameter Store·ACM | 2.2, 3.1(환경별 구성) |
| 4-0 컴퓨팅 기초 | 4.2(헬스체크) 보조, 4.3(EC2 Auto Scaling) |
| 4-1 컨테이너 | 3.1(이미지 빌드·ECR), 3.2(이미지 태그), 3.3(ECS·EKS·Fargate) |
| 4-2 Beanstalk | 3.3(배포 전략) |
| 4-3 CloudFormation / 4-4 SAM·CDK | 3.2(테스트), 3.3(IaC·롤백) |
| 4-5 CI/CD | 3.1, 3.3, 4.1(배포 실패 로그) |
| 5-1 CloudWatch / 5-2 X-Ray / 5-3 CloudTrail | 4.1, 4.2, 4.3(병목 탐지) |
| 5-4 ElastiCache·CloudFront·RDS | 1.3(캐싱·스토어 선택), 2.1(CloudFront 서명 URL), 4.3 |
| (신설 예정) AI 영역 — #306 | 1.1.9, 1.1.10, 2.3, 3.2.5, 3.3.9, 4.1.5, 4.3.6 |

## 커리큘럼 갭 보고

시험 가이드에는 있으나 `docs/CURRICULUM.md` §2에 담당 챕터가 없거나 항목이 빠진 것. 잔여 챕터 쪽 보강 메모는 #29 코멘트에 있다.

1. **AI 영역 전체** (1.1.9·1.1.10·2.3·3.2.5·3.3.9·4.1.5·4.3.6, 서비스: Bedrock·AgentCore·Amazon Quick·Kiro) — 커리큘럼 전무 → #306
2. **EKS** (3.3.2, 서비스 목록에 있음) — 4-1 컨테이너 항목에 없음
3. **CloudFront 서명 URL** (2.1.4) — 5-4 항목에 없음 (S3 presigned URL은 ch1-1에 있음)
4. **AWS AppConfig** (3.1.4) — 커리큘럼 전무 (C02판부터 이어진 갭)
5. **AWS Amplify 브랜치 · AWS Copilot 환경** (3.2.4) — 커리큘럼 전무 (C02판부터 이어진 갭)
6. 부분 갭 (기존 챕터에 흡수 가능하나 명시 필요): ECR 수명 주기 정책(3.1.2), 앱 헬스체크·레디니스 프로브(4.2.5), AWS Private CA(2.2.2), 커넥션 풀링·스레드 풀(4.3.1)
7. 참고: Amazon OpenSearch Service는 C03 Task 1.3의 Skill 예시에서 빠졌지만 서비스 목록(Analytics)에는 남아 있다 — 우선순위는 낮고 범위 밖은 아니다
