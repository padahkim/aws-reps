# 시험 가이드와 비교해 빠진 내용 (2027-01-01)

시험 가이드 도메인 1~4와 대상 서비스 목록을 조사 파일 20개, 공개된 섹션 2·13과 비교한 결과다. **2027-01-02: 아래 "중요한 것" 11개는 공식 문서를 확인해 각 섹션 파일에 넣었다.** 섹션 2는 [02-iam-additions.md](02-iam-additions.md)에 있다. 중요도는 가이드 문구를 근거로 한 판단이며 출제 빈도는 공식 수치가 없다. "이름과 용도 한 줄"도 같은 날 모두 넣었다.

## 문제를 틀릴 만큼 중요한 것 (모두 반영함)
| 과제 | 빠진 내용 | 넣을 섹션 | 분량 |
|---|---|---|---|
| 1.1 | [공동 책임 모델](https://aws.amazon.com/compliance/shared-responsibility-model/): EC2는 OS 패치가 고객 몫, S3·DynamoDB는 OS까지 AWS 몫 | 2 | 3줄 |
| 1.1 | [외부 로그인 연동](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers.html) 고르기: 여러 계정의 직원은 IAM Identity Center, 단일 계정은 IAM 연동, 앱 사용자는 Cognito | 2 (14와 연결) | 3줄 |
| 1.1·1.2 | [EC2 안의 앱에는 액세스 키 대신 역할](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html)(인스턴스 프로파일) | 3 | 2줄 |
| 1.1 | [AWS RAM](https://docs.aws.amazon.com/ram/latest/userguide/what-is.html): 서브넷·Transit Gateway 등을 다른 계정과 공유 | 2 (12에서 참조) | 2줄 |
| 2.2 | [서비스 할당량](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_manage_service_limits_suff_buffer_limits.html): 예비 리전의 할당량도 미리 올린다 | 8 | 2줄 |
| 2.2 | [불변 인프라](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_tracking_change_management_immutable_infrastructure.html): 켜진 서버를 고치지 않고 새로 만들어 교체 | 4 | 2줄 |
| 2.1·4.2 | [Elastic Beanstalk](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html): 코드만 올리면 서버·로드 밸런서·확장을 준비 | 4 | 1줄 |
| 3.3·4.3 | MySQL과 PostgreSQL 선택 기준. 일반 비교 문서는 섹션 6의 ⑦에 있음 | 6 | 2줄 |
| 4.1 | [RDS 스토리지 자동 확장](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html) | 6 | 1줄 |
| 4.1 | S3에 작은 파일을 하나씩 올리기와 묶어 올리기의 비용 비교. [근거](https://aws.amazon.com/blogs/storage/analyzing-request-and-data-retrieval-charges-to-optimize-amazon-s3-cost/) | 5 | 1줄 |
| 4.4 | [AZ 간·리전 간 전송 요금](https://aws.amazon.com/blogs/architecture/overview-of-data-transfer-costs-for-common-architectures/)을 줄이는 경로 | 1 | 2줄 |

## 이름과 용도 한 줄이면 되는 것 (모두 반영함)
AWS Auto Scaling(4), Wavelength(3), VMware Cloud on AWS(17, AWS 판매는 2024-04-30 종료), Serverless Application Repository·Amplify·Device Farm(14), Well-Architected Tool·License Manager·Managed Grafana·Managed Service for Prometheus(21).

## 기존 기록에서 고칠 곳 (2027-01-02 별도 PR에서 수정)
- `docs/VERIFIED_FACTS.md`: Lambda 15분 → 30분, SQS 256KB → 1MiB, Aurora 128TiB → 엔진 버전별 최대 256TiB, 등록 취소 지연 1~3600초 → 0~3600초.
- DVA 챕터 `content/chapters/ch1-2/`: Lambda 15분 설명과 퀴즈.
