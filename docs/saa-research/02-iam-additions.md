# 섹션 2 · IAM과 다중 계정: 보충 (확인일 2027-01-02)

섹션 2는 조사 파일 없이 실습 `content/labs/saa-02-gate/`로 먼저 만들었다. 이 파일은 시험 가이드와 비교해 빠진 3개만 적는다. 실습에는 아직 넣지 않았다.

## ① 핵심 개념
1. **공동 책임 모델**: 보안을 AWS와 고객이 나눠 맡는 기준. AWS는 건물·하드웨어·가상화 계층 등 클라우드 자체를, 고객은 그 위에 올린 데이터·권한·설정을 지킨다.
2. **외부 로그인 연동(페더레이션)**: 회사 계정이나 구글처럼 AWS 밖에 있는 로그인으로 들어오게 하고, 장기 액세스 키 없이 임시 자격 증명을 주는 것.
3. **AWS RAM(Resource Access Manager)**: 한 계정의 자원을 복사하지 않고 다른 계정도 쓰게 공유하는 서비스.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| EC2의 운영체제 보안 패치는 누가? | 고객 |
| S3·DynamoDB의 운영체제 패치는 누가? | AWS. 데이터 암호화 선택과 접근 권한은 고객 |
| 직원이 회사 로그인 하나로 여러 AWS 계정에 접속 | IAM Identity Center |
| 독립된 계정 하나에 회사 로그인을 직접 연결(소규모·단기), 또는 GitHub Actions 같은 외부 프로그램이 접속 | IAM의 SAML 2.0·OIDC 연동 |
| 모바일·웹 앱의 사용자가 로그인한 뒤 S3 등을 직접 사용 | Cognito 자격 증명 풀(섹션 14) |
| 네트워크 담당 계정의 서브넷을 같은 조직의 다른 계정이 사용 | AWS RAM으로 서브넷 공유 |
| Transit Gateway 하나를 여러 계정이 사용 | AWS RAM으로 공유(섹션 12) |

## ③ 헷갈리는 짝
- **EC2 / S3·DynamoDB의 책임**: 서버를 직접 빌리면 운영체제부터 고객 몫 / AWS가 운영하는 서비스는 데이터와 권한이 고객 몫. 어느 쪽이든 데이터와 권한은 고객이 맡는다.
- **IAM Identity Center / Cognito**: 우리 직원이 AWS 계정에 들어감 / 우리 앱의 손님이 앱에 들어감.
- **AWS RAM / 역할 전환**: 다른 계정의 자원을 내 계정의 자원처럼 사용 / 다른 계정의 역할로 바꿔 그 계정 안에서 작업.
- **서브넷 공유 / Transit Gateway 공유**: 같은 조직(AWS Organizations) 안에서만 / 조직 밖의 계정과도 가능.
- **서브넷 공유 / VPC 연결**: 여러 계정이 VPC 하나를 함께 사용 / 따로 있는 VPC끼리 잇기(피어링·Transit Gateway, 섹션 12). 공유받은 계정은 자기 자원만 보고 고칠 수 있다.

## ④ 근거
- [공동 책임 모델](https://aws.amazon.com/compliance/shared-responsibility-model/)
- [연동 방법 비교표](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers.html)
- [AWS RAM](https://docs.aws.amazon.com/ram/latest/userguide/what-is.html) · [서브넷 공유](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-sharing.html) · [서브넷 공유 조건](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-share-prerequisites.html) · [조직 밖 Transit Gateway 공유](https://docs.aws.amazon.com/prescriptive-guidance/latest/integrate-third-party-services/architecture-3-1.html)

## ⑤ 빼도 되는 것
통제 항목의 세부 분류, SAML·OIDC 메시지 형식, IAM Roles Anywhere 설정, AWS RAM 관리형 권한, 공유 가능한 자원 전체 목록.

## ⑦ 미확인
- 한국어 콘솔의 표기.
