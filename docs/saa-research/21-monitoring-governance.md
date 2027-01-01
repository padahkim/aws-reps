# 섹션 21 모니터링과 거버넌스 (자료 조사)

관련 과제 2.2 · 3.2 / 확인일 2027-01-01. 가이드가 과제에 직접 적은 것은 X-Ray(2.2)이고, 나머지는 대상 서비스 목록에 있다.

## ① 핵심 개념
1. **CloudWatch**: 지표(숫자)와 로그를 모으고, 기준을 넘으면 경보를 울리는 서비스.
2. **CloudTrail**: 누가 언제 어떤 API를 호출했는지 남기는 감사 기록.
3. **AWS Config**: 리소스 설정이 어떻게 바뀌어 왔는지 기록하고 규칙에 맞는지 평가하는 서비스.
4. **X-Ray**: 요청 하나가 여러 서비스를 지나는 경로를 추적해 느린 곳과 오류를 찾는 서비스.
5. **Systems Manager**: 서버 여러 대를 원격으로 관리하는 도구 모음. Session Manager(접속), Run Command(명령), Patch Manager(패치), Parameter Store(설정값).
6. **AWS Health Dashboard**: AWS 쪽 장애나 예정된 작업이 내 계정에 주는 영향을 알려 주는 화면.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| CPU가 80%를 넘으면 알리거나 서버를 늘린다 | CloudWatch 경보 → SNS 또는 Auto Scaling |
| EC2의 메모리·디스크 사용률을 본다 | CloudWatch 에이전트 설치 (기본 지표에 없음) |
| 누가 보안 그룹을 바꿨는지 찾는다 | CloudTrail |
| 특정 API 호출이나 루트 로그인이 생기면 바로 알린다 | CloudTrail 추적 → EventBridge 규칙 → SNS |
| 보안 그룹이 지난달에 어떤 상태였는지, 규정에 맞는지 본다 | Config (그때 기록을 켜 두었어야 함) |
| 규정을 어긴 리소스를 자동으로 고친다 | Config 규칙 + Systems Manager Automation |
| 마이크로서비스 중 어디서 느려지는지 찾는다 | X-Ray |
| SSH 포트와 배스천 호스트(중계 서버) 없이 EC2에 접속한다 | Session Manager (SSM Agent, 인스턴스의 IAM 권한, 443 아웃바운드 또는 VPC 엔드포인트 필요) |
| 서버 수백 대에 패치를 적용한다 | Patch Manager |
| S3 객체를 누가 읽었는지 기록한다 | CloudTrail 데이터 이벤트 (따로 켜야 함) |
| 승인된 구성만 직원이 직접 배포하게 한다 | Service Catalog |
| 감사에 낼 AWS의 규정 준수 보고서를 받는다 | AWS Artifact |
| 설계를 AWS 모범 사례 질문에 답하며 점검하고 개선 목록 받기 | [AWS Well-Architected Tool](https://docs.aws.amazon.com/wellarchitected/latest/userguide/well-architected.html) |
| Microsoft·Oracle 등의 소프트웨어 라이선스 사용량을 추적하고 초과를 제한 | [AWS License Manager](https://docs.aws.amazon.com/license-manager/latest/userguide/license-manager.html) |
| 여러 출처의 지표·로그를 Grafana 대시보드로 보기 | [Amazon Managed Grafana](https://docs.aws.amazon.com/grafana/latest/userguide/what-is-Amazon-Managed-Service-Grafana.html) |
| Prometheus 방식으로 컨테이너 지표를 모으고 조회 | [Amazon Managed Service for Prometheus](https://docs.aws.amazon.com/prometheus/latest/userguide/what-is-Amazon-Managed-Service-Prometheus.html) |

## ③ 헷갈리는 짝
- **CloudWatch ↔ CloudTrail ↔ Config**: 성능이 어떤가 ↔ 누가 했나 ↔ 설정이 무엇이었고 맞나.
- **Config ↔ SCP**: Config는 평가해 알릴 뿐 막지 않는다(배포 전 평가 기능도 차단은 하지 않음). 미리 막는 것은 SCP(섹션 2)다.
- **이벤트 기록 ↔ 추적(trail)**: 리전별로 관리 이벤트만 자동으로 90일 보이는 기록 ↔ S3에 계속 저장하도록 만든 것.

## ④ 꼭 필요한 수치와 사실 (모두 2027-01-01 확인)
- CloudTrail 이벤트 기록은 관리 이벤트 90일, 장기 보관은 추적으로 S3에 — https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
- 데이터 이벤트는 기본 꺼짐, 추가 요금 — https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html
- CloudTrail 이벤트를 EventBridge로 받으려면 추적이 필요 — https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-service-event-cloudtrail.html
- CloudTrail Lake 신규 고객 불가 — https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-lake-service-availability-change.html
- EC2 기본 모니터링 5분(상태 검사 지표는 1분), 세부 모니터링 1분(유료) — https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/manage-detailed-monitoring.html
- 메모리·디스크 지표는 에이전트 필요 — https://repost.aws/knowledge-center/cloudwatch-memory-metrics-ec2
- 로그는 기본 무기한 보관, 기간 설정 가능 — https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Working-with-log-groups-and-streams.html
- Config — https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html · 자동 수정 — https://docs.aws.amazon.com/config/latest/developerguide/remediation.html · 배포 전 평가 — https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config_components.html
- Session Manager — https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html · 사전 조건 — https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-prerequisites.html · X-Ray — https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html
- Patch Manager — https://docs.aws.amazon.com/systems-manager/latest/userguide/patch-manager.html · Service Catalog — https://docs.aws.amazon.com/servicecatalog/latest/adminguide/introduction.html · Artifact — https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html · Health — https://docs.aws.amazon.com/health/latest/ug/what-is-aws-health.html

## ⑤ 빼도 되는 것
X-Ray SDK와 세그먼트 구조, Logs Insights 문법, CloudTrail Lake(2026-05-31부터 신규 고객 불가), Managed Grafana·Prometheus·Proton·License Manager의 상세.

## ⑥ 실습 아이디어
"어제 밤 서비스가 느려졌다"는 사건에서 질문마다 CloudWatch·CloudTrail·Config·X-Ray 중 어디를 열지 고르는 조사 실습.

## ⑦ 미확인
- Trusted Advisor는 공개된 대상 서비스 목록에 없다. 목록이 전부는 아니라고 적혀 있어 출제 여부는 알 수 없다.

## 검수 기록 (2027-01-01)
고친 것 (전 → 후, 근거)
- 빠진 경계: "특정 API 호출 시 즉시 알림" 행 추가(CloudTrail 추적 → EventBridge → SNS). https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-service-event-cloudtrail.html
- Session Manager: 조건 없음 → SSM Agent·IAM 권한·443 아웃바운드 추가. https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-prerequisites.html
- "Config는 바뀐 뒤 평가" → 배포 전 평가도 있으나 차단하지 않음. https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config_components.html
- Config 과거 상태: 기록을 켠 기간만 가능하다는 조건 추가. https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html
- 이벤트 기록: 90일 → 리전별·관리 이벤트만. https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
- 기본 모니터링 5분 → 상태 검사 지표는 1분. https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/manage-detailed-monitoring.html
- 출처가 없던 CloudTrail Lake·Patch Manager·Service Catalog·Artifact·Health에 링크 추가. CloudTrail Lake 주장(2026-05-31부터 신규 불가)은 맞음.

확인하지 못한 것: Trusted Advisor의 출제 여부(⑦). 대상 서비스 목록에 없다는 점은 확인함.

### 보충 (2027-01-02)
- 대상 서비스 목록의 Well-Architected Tool·License Manager·Managed Grafana·Managed Service for Prometheus를 ②에 한 줄씩 추가.
