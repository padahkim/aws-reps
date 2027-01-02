# 섹션 2 · IAM과 다중 계정 (시험 핵심)

확인일 2027-01-02 · 과제 1.1(중심) · 1.2 · 1.3 일부 · 출제 빈도는 공식 수치가 없어 적지 않음. "(추론)"은 문서에서 이끌어 낸 판단.
공동 책임 모델, 외부 로그인 연동, AWS RAM은 [02-iam-additions.md](02-iam-additions.md)에 있다. 여기서는 되풀이하지 않는다.

## ① 핵심 개념 (가르칠 순서)
1. **계정과 루트 사용자**: AWS 계정은 자원을 담는 그릇이자 요금과 권한의 경계다. 계정을 만들 때 생기는 루트 사용자는 그 계정에서 모든 것을 할 수 있어서, MFA를 걸고 꼭 필요한 일에만 쓴다.
2. **유저, 그룹, 역할(Role)**: 유저는 오래 쓰는 비밀번호나 액세스 키를 가진 신원, 그룹은 유저 여럿에게 같은 권한을 주는 묶음, 역할은 맡은 동안만 쓰는 임시 자격 증명을 주는 신원이다.
3. **정책(JSON)**: 누가(Principal), 무엇을(Action), 어디에(Resource), 어떤 조건에서(Condition) 허용(Allow)하거나 거부(Deny)하는지 적은 문서. 처음에는 모두 거부이고, 허용이 있어야 열리며, 명시적 거부 하나가 모든 허용을 이긴다.
4. **신원 쪽 정책과 리소스 쪽 정책**: 유저·그룹·역할에 붙이는 것 / S3 버킷, SQS 대기열, KMS 키, 역할의 신뢰 정책처럼 리소스에 붙이는 것.
5. **같은 계정과 다른 계정**: 같은 계정이면 대개 어느 한쪽의 허용으로 충분하다. 다른 계정이면 양쪽이 모두 허용해야 한다.
6. **역할을 맡기(AssumeRole)**: 역할에는 정책이 둘이다. 신뢰 정책은 누가 맡을 수 있는지, 권한 정책은 맡으면 무엇을 할 수 있는지 정한다. 맡는 동안 원래 권한은 쓰지 못한다.
7. **외부 ID**: 여러 고객의 계정에 들어가는 외부 회사에 역할을 내줄 때, 다른 고객의 부탁으로 우리 역할을 맡는 일을 막는 조건(혼동된 대리인 문제).
8. **권한의 상한**: SCP(조직이 계정에 건다), RCP(조직이 계정의 리소스에 건다), 권한 경계(유저나 역할 하나에 건다), 세션 정책(맡을 때 넘긴다). 어느 것도 권한을 주지 않는다. 줄이기만 한다.
9. **Organizations, OU, Control Tower**: 계정 여럿을 묶고 한 번에 상한을 거는 틀 / 모범 구성을 빠르게 차려 주는 서비스.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| EC2나 Lambda의 앱이 S3를 읽어야 함. 키를 코드에 넣지 않음 | IAM 역할. EC2는 인스턴스 프로파일에 담아 붙인다 [7] |
| 개발자가 다른 계정에서 가끔 작업 | 그 계정에 역할을 만들고 맡는다(AssumeRole) [3][6] |
| 다른 계정의 버킷과 우리 계정의 자원을 한 번에 함께 씀(계정 사이 복사) | 리소스 쪽 정책. 역할을 맡으면 원래 권한을 쓰지 못한다 [3] |
| 리소스 쪽 정책을 지원하지 않는 서비스를 다른 계정에 열기 | 역할 [3] |
| 외부 회사가 여러 고객의 계정에 들어감 | 역할 + 신뢰 정책의 외부 ID 조건 [4][5] |
| 계정 관리자라도 특정 서비스나 리전을 못 쓰게, 여러 계정에 한꺼번에 | 그 계정들의 OU에 SCP [8][9] |
| 새 계정이 늘어도 조직의 모든 계정에 버킷 열기 | 리소스 쪽 정책에 `aws:PrincipalOrgID` 조건 [10] |
| 조직 밖의 계정이 우리 리소스에 접근하는 것을 조직 전체에서 막기 | RCP [11] |
| 개발자가 역할을 직접 만들게 하되, 자기보다 센 역할은 못 만들게 | 권한 경계 [2] |
| 삭제 같은 위험한 일은 MFA를 한 사람만 | 정책의 `aws:MultiFactorAuthPresent` 조건 [12] |
| 직원이 회사 로그인으로 여러 계정에 들어감 | IAM Identity Center의 권한 세트 [13] |
| 회사의 Active Directory를 그대로 두고 AWS와 연결 | AD Connector(정보를 복제하지 않고 전달만) [14] |
| AWS 안에 진짜 Microsoft AD가 필요하고 회사 AD와 신뢰 관계를 맺음 | AWS Managed Microsoft AD [14] |
| 여러 계정의 환경을 모범 구성으로 빨리 차림 | AWS Control Tower [15] |
| 프로젝트가 늘어도 정책을 고치지 않고, 태그가 같은 자원만 쓰게 | 태그로 나누는 권한(ABAC) [16] |
| 같은 일을 하는 유저 여럿에게 같은 권한 | 그룹에 정책 [17] |
| 정책 하나를 여러 신원에 쓰고 내가 고침 | 고객 관리형 정책 [18] |

## ③ 헷갈리는 짝
- **신뢰 정책 / 권한 정책**: 누가 이 역할을 맡을 수 있나 / 맡으면 무엇을 할 수 있나. 둘 다 있어야 한다. [3][6]
- **같은 계정의 요청 / 다른 계정의 요청**: 신원 쪽이나 리소스 쪽 한 곳의 허용 / 양쪽 모두의 허용. 예외로 역할의 신뢰 정책과 KMS 키 정책은 같은 계정에서도 리소스 쪽의 허용이 있어야 한다. [1]
- **역할 맡기 / 리소스 쪽 정책**: 원래 권한을 잠시 내려놓고 그 계정의 권한으로 바뀜 / 원래 권한을 그대로 가진 채 상대 리소스도 씀. [3]
- **묵시적 거부 / 명시적 거부**: 허용한 곳이 없어서 막힘(허용을 더하면 열린다) / 거부라고 적혀서 막힘(허용을 더해도 안 열린다. 그 거부를 고쳐야 한다). 오류 글도 `because no … policy allows`와 `with an explicit deny in …`로 다르다. [19]
- **SCP / 권한 경계**: 조직이 계정 전체에 거는 상한(루트 사용자 포함) / 유저나 역할 하나에 거는 상한. 둘 다 권한을 주지 않는다. [2][8]
- **SCP / RCP**: 우리 계정의 유저와 역할이 하는 일 / 우리 계정의 리소스가 받는 일(밖의 계정이 와도). [8][11]
- **SCP / IAM 정책**: 상한만 긋는다 / 실제로 허용한다. SCP가 모두 허용해도 IAM 허용이 없으면 못 쓴다. [8]
- **관리 계정 / 멤버 계정**: SCP와 RCP가 걸리지 않음 / 걸림. 그래서 관리 계정에서는 일을 돌리지 않는다. [8]
- **Organizations / Control Tower**: 계정을 묶고 정책을 거는 바탕 / 그 위에 계정 구성, 로그, 통제를 차려 주는 서비스. [15]
- **예방 통제 / 탐지 통제 / 선제 통제**: SCP·RCP로 못 하게 / AWS Config 규칙으로 알려 줌 / CloudFormation으로 만들기 전에 검사. [15]
- **AD Connector / AWS Managed Microsoft AD**: 회사의 AD로 전달만 / AWS에 둔 진짜 AD. 가벼운 Simple AD는 새 고객을 받지 않는다. [14]
- **RBAC / ABAC**: 하는 일마다 정책을 만듦 / 태그가 맞는지로 허용. [16]
- **관리형 정책 / 인라인 정책**: 여러 신원에 붙이고 한 곳에서 고침 / 신원 하나에만 딸리고 신원을 지우면 함께 사라짐. [18]

## ④ 꼭 필요한 사실
| 항목 | 값 | 출처 |
|---|---|---|
| 판단의 순서 | 명시적 거부가 하나라도 있으면 거부 → 상한(RCP, SCP)의 허용이 있나 → 리소스 쪽, 신원 쪽, 권한 경계, 세션 정책 | [1] |
| SCP의 허용 | 루트부터 계정까지 모든 층에 허용이 있어야 한다. 그래서 `FullAWSAccess`가 기본으로 붙는다 | [9] |
| SCP의 거부 | 위쪽 어느 층이든 하나면 그 아래 모든 계정에서 거부 | [9] |
| SCP가 안 걸리는 것 | 관리 계정, 서비스 연결 역할, 조직 밖 계정의 유저와 역할 | [8] |
| SCP를 쓸 조건 | 조직의 "모든 기능"을 켜야 한다. 통합 결제만 켠 조직은 못 쓴다 | [8] |
| 역할을 맡으면 | 원래 권한을 내려놓고 역할의 권한만 쓴다 | [3] |
| 외부 ID | 비밀이 아니다. 외부 회사가 고객마다 다르게 정해서 알려 준다 | [4][5] |
| 그룹 | 정책의 Principal로 적을 수 없다. 그룹 안에 그룹을 넣을 수 없다 | [17] |
| EC2 인스턴스 | 역할은 한 번에 하나. 켜진 인스턴스에도 붙일 수 있다 | [7] |
| 루트 사용자 | 액세스 키를 만들지 않는다. MFA 기기를 8개까지 등록할 수 있고, 모든 종류의 계정에서 MFA가 필요하다 | [20] |
| 루트로는 | 역할로 전환할 수 없다 | [6] |
| 루트만 할 수 있는 일의 예 | 모든 사람을 거부하게 잘못 쓴 버킷 정책 지우기, 계정 이메일 바꾸기(독립 계정) | [21] |
| IAM의 위치 | 리전을 고르지 않는 글로벌 서비스. 바꾼 것이 퍼지는 데 시간이 걸릴 수 있다 | [22] |

시험 가이드: [도메인 1](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain1.html). 과제 1.1이 여러 계정의 접근 관리, 연동, 최소 권한, 공동 책임, MFA, 역할 전환과 계정 간 접근, Control Tower와 SCP, 리소스 정책, 디렉터리 연동을 직접 언급한다.
[1] https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html · 다른 계정 https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html
[2] https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html · [3] https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html
[4] https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html · [5] https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html · [6] https://docs.aws.amazon.com/IAM/latest/UserGuide/tutorial_cross-account-with-roles.html
[7] https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html · [8] https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html · [9] https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_evaluation.html
[10] https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html · [11] https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_rcps.html · [12] https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_mfa_configure-api-require.html
[13] https://docs.aws.amazon.com/singlesignon/latest/userguide/permissionsetsconcept.html · [14] https://docs.aws.amazon.com/directoryservice/latest/admin-guide/ad_connector_best_practices.html · https://docs.aws.amazon.com/directoryservice/latest/admin-guide/simple-ad-availability-change.html
[15] https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html · 통제 종류 https://docs.aws.amazon.com/prescriptive-guidance/latest/designing-control-tower-landing-zone/controls.html · [16] https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html
[17] https://docs.aws.amazon.com/IAM/latest/UserGuide/id_groups.html · [18] https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_managed-vs-inline.html · [19] https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html
[20] https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html · [21] https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html · [22] https://docs.aws.amazon.com/IAM/latest/UserGuide/disaster-recovery-resiliency.html · https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html

## ⑤ 빼도 되는 것
- 정책 JSON의 모든 연산자, 정책 크기와 개수의 한도, `NotPrincipal`과 `NotAction`의 세부, 역할 세션 ARN과 유저 ARN이 권한 경계를 피하는 차이, 세션 시간의 세부 값, IAM 경로, SAML·OIDC 메시지 형식, IAM Roles Anywhere 설정, 계정 접근 관리자(account access manager)의 설정, Control Tower의 지침 등급 세 가지.
- 다른 섹션: KMS 키 정책과 Secrets Manager(11), Access Analyzer·CloudTrail·Config 같은 탐지와 감사(19·21), 버킷 정책 쓰는 법과 퍼블릭 액세스 차단(5), 통합 결제와 비용(18), Cognito(14).

## ⑥ 실습 아이디어
권한 오류 글 한 줄에서 막은 곳을 찾아 고친다. 같은 오류가 계정이 달라지거나 조직의 상한이 걸리면 고칠 곳이 달라진다.

## ⑦ 미확인
- 한국어 콘솔의 표기(권한 경계, 신뢰 정책, 혼동된 대리인).
- 권한 오류 글의 형식은 서비스마다 다를 수 있다고 문서가 밝힌다. [19] 실제 화면의 글은 서비스별로 확인하지 않았다.
