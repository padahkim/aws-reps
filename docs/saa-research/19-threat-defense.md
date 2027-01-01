# 섹션 19 위협 방어 (자료 조사)

관련 과제 1.2 / 확인일 2027-01-01. 가이드가 직접 적은 것: GuardDuty, Macie, Shield, WAF, 외부 위협(DDoS, SQL 인젝션). Cognito도 적혀 있지만 로그인 서비스라 여기서 다루지 않는다.

## ① 핵심 개념
1. **WAF**: HTTP 요청 내용을 검사해 SQL 인젝션·XSS 같은 웹 공격을 막는 방화벽.
2. **Shield**: DDoS(대량 요청으로 서비스를 마비시키는 공격)를 막는 서비스. Standard는 자동·무료, Advanced는 유료.
3. **GuardDuty**: CloudTrail·VPC 흐름 로그·DNS 로그를 분석해 수상한 활동을 **탐지**하는 서비스.
4. **Inspector**: EC2·ECR 이미지·Lambda의 소프트웨어 취약점과 의도치 않은 네트워크 노출을 검사하는 서비스.
5. **Macie**: S3에서 개인정보 같은 민감한 데이터를 찾는 서비스.
6. **Security Hub**: 여러 보안 서비스의 발견 결과를 모으고 보안 기준 준수를 점검하는 곳.
7. **Firewall Manager**: 여러 계정의 WAF·Shield Advanced·보안 그룹 규칙을 한곳에서 적용하는 서비스.
8. **Network Firewall**: VPC를 드나드는 트래픽을 검사하는 관리형 방화벽.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| ALB 앞에서 SQL 인젝션을 막는다 / 특정 IP의 과도한 요청을 제한한다 | WAF |
| 대규모 DDoS에 전담 대응팀 지원이나 공격으로 늘어난 요금의 보전(크레딧)까지 받는다 | Shield Advanced (대응팀을 쓰려면 Business 또는 Enterprise Support도 필요) |
| 유출된 자격 증명이나 암호화폐 채굴 징후를 찾는다 | GuardDuty |
| EC2에 알려진 취약점(CVE)이 있는지 계속 검사한다 | Inspector |
| S3에 개인정보가 있는지 찾는다 | Macie |
| 조직의 모든 계정에 같은 WAF 규칙을 강제한다 | Firewall Manager |
| VPC에서 나가는 트래픽을 허용한 도메인으로 제한한다 | Network Firewall |
| 발견된 위협의 원인을 추적 조사한다 | Detective |

## ③ 헷갈리는 짝
- **WAF ↔ Shield**: 요청 내용이 나쁜 경우 ↔ 양으로 밀어붙이는 경우. WAF의 속도 제한은 7계층 공격 완화에도 쓴다.
- **GuardDuty ↔ Inspector**: 지금 벌어지는 수상한 행동 ↔ 아직 공격받지 않은 약점.
- **GuardDuty ↔ WAF**: 탐지해 알림 ↔ 요청을 직접 차단. GuardDuty 결과로 자동 대응하려면 EventBridge를 잇는다.
- **WAF ↔ Network Firewall**: 웹 요청(CloudFront·ALB·API Gateway REST API 등. NLB는 보호 대상 목록에 없다) ↔ VPC 경계의 네트워크 트래픽.

## ④ 꼭 필요한 사실 (모두 2027-01-01 확인)
- WAF 보호 대상, Shield Standard와 Advanced, Firewall Manager — https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html
- Shield Standard는 자동·무료 — https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html
- Shield Advanced의 대응팀·비용 보호 — https://docs.aws.amazon.com/waf/latest/developerguide/ddos-advanced-summary-capabilities.html
- GuardDuty 결과를 EventBridge로 보내 자동 대응 — https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html
- GuardDuty 기본 데이터 소스는 켜면 자동 수집 — https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html
- Inspector — https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html · Macie — https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html
- Security Hub — https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html · Detective — https://docs.aws.amazon.com/detective/latest/userguide/what-is-detective.html
- Network Firewall — https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html · 도메인 허용 목록 — https://docs.aws.amazon.com/network-firewall/latest/developerguide/stateful-rule-groups-domain-names.html · WAF와 비교 — https://aws.amazon.com/compare/network-firewall-and-waf/

## ⑤ 빼도 되는 것
WAF 규칙 문법, GuardDuty 보호 플랜 목록, Shield Advanced 요금, 보안 표준 목록. Security Hub는 현재 둘로 나뉜다. 보안 기준 점검은 "Security Hub CSPM", 결과를 모아 우선순위를 정하는 통합 화면은 새 "Security Hub"(https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub-v2.html)다. 가이드는 "Security Hub"로만 적는다. Firewall Manager는 후속 서비스 Network Security Manager로 대체될 예정이지만 아직 쓸 수 있고 가이드 목록에도 있다(https://docs.aws.amazon.com/network-security-manager/latest/devguide/firewall-manager.html).

## ⑥ 실습 아이디어
사건 카드(로그인 이상, 취약한 패키지, S3의 개인정보, 요청 폭주)를 보고 맡길 서비스를 고르는 분류 실습.

## ⑦ 미확인
- 시험의 "Security Hub"가 CSPM과 새 Security Hub 중 어느 쪽을 뜻하는지는 가이드에 적혀 있지 않다.

## 검수 기록 (2027-01-01)
고친 것 (전 → 후, 근거)
- Security Hub: "현재 문서명은 Security Hub CSPM" → CSPM과 새 Security Hub가 따로 있음. https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub-v2.html
- WAF 대상: "API Gateway" → "API Gateway REST API", NLB는 목록에 없음을 추가. https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html
- Shield Advanced: 비용 보호와 대응팀 이용 조건(Support 플랜) 추가. https://docs.aws.amazon.com/waf/latest/developerguide/ddos-advanced-summary-capabilities.html
- GuardDuty → EventBridge: 미확인 → 확인됨, ④로 옮김. https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html
- Firewall Manager: 대체 예정 사실 추가. https://docs.aws.amazon.com/network-security-manager/latest/devguide/firewall-manager.html

확인하지 못한 것: 시험이 말하는 Security Hub의 범위(⑦).
