# 8. 백업과 재해 복구 (자료 조사, 확인일 2027-01-01)

관련 과제: 1.3 · 2.2 · 4.1 · 4.3. 과제 2.2는 RPO·RTO와 DR 전략 4가지를 이름으로 명시한다.

## ① 핵심 개념
1. **RPO(복구 시점 목표)**: 데이터를 최대 얼마 동안의 분량까지 잃어도 되는가. 백업·복제 주기를 정한다.
2. **RTO(복구 시간 목표)**: 멈춘 뒤 얼마 안에 다시 서비스해야 하는가. 미리 켜 둘 자원의 양을 정한다.
3. **백업 및 복원**: 백업만 다른 리전에 두고, 재해가 나면 인프라를 새로 만들고 데이터를 되살린다. 가장 싸고 느리다.
4. **파일럿 라이트(pilot light)**: 데이터는 계속 복제하고 앱 서버는 꺼 두거나 만들지 않는다. 추가 조치 전에는 요청을 못 받는다.
5. **웜 스탠바이(warm standby, 공식 한국어 문서 표기는 "웜 대기")**: 작은 규모의 전체 시스템이 늘 돌아간다. 즉시 일부 트래픽을 받고, 규모만 키우면 된다.
6. **다중 사이트 액티브/액티브**: 여러 리전이 동시에 실제 트래픽을 처리한다. 가장 빠르고 비싸고 복잡하다.
7. **AWS Backup**: 여러 서비스의 백업 일정·보존·복사를 한곳에서 관리하는 서비스. 리전 간·계정 간 복사를 지원한다.
8. **시점 복구(PITR)**: 연속 백업으로 원하는 시각의 상태를 새 리소스로 되살리는 기능.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 몇 시간 손실·중단 허용, 비용 최소 | 백업 및 복원 |
| RPO 수 분, RTO 수십 분, 평소 비용 절감 | 파일럿 라이트 |
| RPO 수 초, RTO 수 분, 축소판이 늘 켜져 있어 즉시 요청을 받아야 함 | 웜 스탠바이 |
| 중단이 거의 없어야 하고 비용 감수 | 다중 사이트 액티브/액티브 |
| EBS·RDS·DynamoDB·EFS 백업을 한 정책으로 | AWS Backup(백업 플랜 + 태그) |
| 조직의 모든 계정에 백업 정책 강제 | AWS Backup + Organizations |
| 관리자·루트 사용자도 백업을 못 지우게 | Backup Vault Lock compliance 모드(유예 기간 최소 3일이 지나야 확정) |
| 온프레미스·EC2 서버를 통째로 AWS에 DR, RPO 수 초·RTO 수 분이면서 평소 비용은 낮게 | AWS Elastic Disaster Recovery(DRS, 파일럿 라이트 방식. RDS 같은 관리형 DB는 대상 아님) |
| 관계형 DB의 리전 장애 대비, 복제 지연 최소 | Aurora Global Database |
| DynamoDB를 여러 리전에서 읽고 쓰기 | DynamoDB 글로벌 테이블 |
| 리전 장애 시 트래픽 전환 | Route 53 장애 조치 또는 Global Accelerator(섹션 7) |
| 예비 리전에서 서버를 늘리다 한도에 걸리지 않게 | 예비 리전의 서비스 할당량(계정이 쓸 수 있는 자원의 상한)을 평소에 확인하고 미리 증가 요청(Service Quotas) |

문제를 푸는 순서: RPO·RTO를 만족하는 전략을 추린 뒤 **그중 가장 싼 것**을 고른다.

## ③ 헷갈리는 짝
- **파일럿 라이트와 웜 스탠바이**: 지금 당장 요청을 처리할 수 있으면 웜 스탠바이, 먼저 켜야 하면 파일럿 라이트.
- **RPO와 RTO**: 장애 시점에서 뒤로 본 데이터 손실이 RPO, 앞으로 본 복구 시간이 RTO.
- **복제와 백업**: 복제는 빠르지만 잘못된 변경·삭제도 따라갈 수 있다. 데이터 손상에는 시점 백업이 필요하다.
- **다중 AZ와 다중 리전**: AZ 장애 대비는 다중 AZ, 리전 전체 장애 대비는 다중 리전.
- **할당량 증가와 용량 예약**: 앞은 만들어도 되는 상한을 올릴 뿐 자리를 잡아 주지 않는다. 뒤는 실제 서버 자리를 확보한다(섹션 3). 할당량은 대부분 계정·리전마다 따로라 주 리전에서 올려도 예비 리전은 그대로다.
- **RDS 자동 백업과 수동 스냅샷**: 앞은 기간 제한이 있고 시점 복구 가능, 뒤는 직접 지울 때까지 남는다.
- **DRS와 이전 서비스(MGN)**: 둘 다 서버 블록 복제. 계속 대기하면 DRS, 한 번 옮기면 MGN(섹션 17).

## ④ 꼭 필요한 수치
| 전략 | RPO | RTO |
|---|---|---|
| 백업 및 복원 | 시간 단위 | 24시간 이내 |
| 파일럿 라이트 | 분 단위 | 수십 분 |
| 웜 스탠바이 | 초 단위 | 분 단위 |
| 액티브/액티브 | 0에 가까움 | 0일 수 있음 |

- 출처: [Well-Architected REL13-BP02](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_planning_for_recovery_disaster_recovery.html). 보장값이 아닌 일반 범위이며, AWS의 다른 페이지는 범위를 더 넓게 적는다. 숫자보다 순서를 가르친다.
- RDS 자동 백업 보존 0~35일(0이면 꺼짐). [문서](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html) · 수동 스냅샷은 만료되지 않는다. [문서](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_CreateSnapshot.html)
- AWS Backup 연속 백업은 최대 35일. 더 오래 보관하려면 스냅샷 규칙을 함께 둔다. [문서](https://docs.aws.amazon.com/aws-backup/latest/devguide/point-in-time-recovery.html)
- 할당량: 리전마다 관리하고 장애 조치 몫까지 여유를 둔다. 증가 요청은 처리에 시간이 걸릴 수 있다. [계정·리전별 관리](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_manage_service_limits_limits_considered.html) · [장애 조치 여유분](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_manage_service_limits_suff_buffer_limits.html)
- 근거: [DR 백서](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html) · [AWS Backup](https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html) · [Vault Lock](https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html) · [DRS](https://docs.aws.amazon.com/drs/latest/userguide/CloudEndure-Concepts.html)

## ⑤ 빼도 되는 것
컨트롤 플레인/데이터 플레인 심화, ARC 라우팅 제어, Resilience Hub, Backup Audit Manager, 콜드 스토리지 전환 상세, 서비스별 지원표, DRS 설치 절차.

## ⑥ 실습 아이디어
태그가 붙은 작은 EBS 볼륨을 AWS Backup으로 백업하고 새 볼륨으로 복원하며, 걸린 시간(RTO)과 잃은 변경분(RPO)을 적는다.

## ⑦ 미확인
- 없음.

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거)
- 웜 스탠바이 행 "RPO 수 초, RTO 수 분" → "축소판이 늘 켜져 있어 즉시 요청을 받아야 함" 추가. DRS도 RPO 수 초·RTO 수 분이라 답이 둘이었다. https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_planning_for_recovery_disaster_recovery.html
- DRS 행에 RPO·RTO, 파일럿 라이트 방식, 관리형 DB 제외 조건 추가. https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
- Vault Lock compliance: 유예 기간(최소 3일)이 지나야 확정된다는 조건 추가. https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html
- 미확인 "수동 스냅샷은 직접 지울 때까지 남는다" → 확인됨(만료 없음). https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_CreateSnapshot.html
- 미확인 "전략 이름의 한국어 표기" → 백업 및 복원, 파일럿 라이트, 웜 대기, 다중 사이트 액티브/액티브로 확인. https://docs.aws.amazon.com/ko_kr/wellarchitected/latest/reliability-pillar/rel_planning_for_recovery_disaster_recovery.html

확인하지 못한 것: 없음.

### 보충 (2027-01-02)
- 과제 2.2의 서비스 할당량을 ②③④에 추가. https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_manage_service_limits_limits_considered.html · https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_manage_service_limits_suff_buffer_limits.html
