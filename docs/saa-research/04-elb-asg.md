# 섹션 4 · 로드 밸런서와 Auto Scaling (시험 핵심)

확인일 2027-01-01 · 과제 2.1 · 2.2 · 3.2 · 3.4 · 4.2 · 4.4 · 출제 빈도는 공식 수치가 없어 적지 않음. "(추론)"은 문서에서 이끌어 낸 판단.

## ① 핵심 개념 (가르칠 순서)
1. **로드 밸런서**: 요청을 먼저 받아 여러 서버에 나눠 보내는 창구. ALB는 HTTP 내용, NLB는 TCP·UDP 연결을 보고 나누고, GWLB는 트래픽을 방화벽 같은 검사 장비로 보낸다.
2. **대상 그룹과 상태 확인**: 요청을 받을 서버 묶음과, 그 서버가 제대로 답하는지 주기적으로 보는 일.
3. **등록 취소 지연(연결 드레이닝)**: 서버를 뺄 때 새 요청은 막고 처리 중인 요청은 끝낼 시간을 주는 것.
4. **고정 세션**: 같은 사용자를 계속 같은 서버로 보내는 설정.
5. **교차 영역 로드 밸런싱**: 다른 가용 영역(AZ, 한 리전 안에서 서로 떨어진 구역)의 서버에도 나눠 보내는 것.
6. **시작 템플릿과 Auto Scaling 그룹**: 새 서버의 설계서와, 최소~최대 안에서 대수를 유지하고 고장 난 서버를 바꾸는 관리자.
7. **조정 정책**: 서버를 언제 얼마나 늘리고 줄일지 정한 규칙.
8. **다중 AZ**: 로드 밸런서와 서버를 여러 AZ에 두어 하나가 멈춰도 버티는 구성.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| URL 경로·호스트별로 나누기, Lambda를 대상으로 | ALB |
| 고정 IP, UDP, 극단적 성능 | NLB |
| 한 리전 안에서 고정 IP와 경로별 라우팅 둘 다 | NLB 뒤에 ALB(여러 리전·전 세계 사용자면 Global Accelerator, 섹션 7) |
| 외부 회사의 방화벽·침입 탐지 장비를 거치게 | GWLB |
| 평균 CPU나 서버당 요청 수를 일정하게 | 대상 추적(첫 선택) |
| 기준을 많이 넘을수록 더 많이 늘리기 | 단계 조정 |
| 늘어날 시각과 규모를 이미 앎 | 예약 조정 |
| 매일·매주 반복되지만 시각·규모를 직접 정하기 어렵고, 서버가 늦게 켜짐 | 예측 조정 + 대상 추적 |
| 기본 대수는 안정적으로, 중단돼도 되는 나머지는 싸게 | 한 그룹에 온디맨드와 스팟 혼합(시작 템플릿 필요) |
| SQS 대기열을 처리하는 서버 | "인스턴스당 밀린 메시지 수"로 대상 추적 |
| 앱이 멈춘 서버를 자동 교체 | 그룹에서 ELB 상태 확인 켜기 |
| 웹 앱 코드만 올리고 서버·로드 밸런서·확장 준비는 맡김(만들어진 EC2는 내 계정에 남아 직접 볼 수 있음) | Elastic Beanstalk. 서비스 자체는 무료, 만든 자원만 요금 [11] |
| 서버마다 설정이 달라지는 것을 막고, 배포 실패 때 빨리 되돌림 | 불변 인프라: 켜진 서버를 고치지 않고 새 이미지로 새 서버를 만들어 교체 [12] |
| AZ 장애 중에도 6대 필요 | 3개 AZ에 9대(3+3+3). 2개 AZ면 12대 (추론) |
| EC2·ECS·DynamoDB·Aurora 복제본의 확장을 한 계획으로 묶어 설정 | [AWS Auto Scaling](https://docs.aws.amazon.com/autoscaling/plans/userguide/what-is-a-scaling-plan.html)(조정 계획). EC2만 늘리고 줄이면 EC2 Auto Scaling |

## ③ 헷갈리는 짝
- **수평 확장 / 수직 확장**: 서버 대수를 늘림(Auto Scaling) / 서버 한 대의 사양을 올림. EC2의 수직 확장은 서버를 멈춰야 해서 중단이 생긴다. [10]
- **켜진 서버를 고침 / 불변 인프라**: 서버마다 상태가 어긋날 수 있음 / 새 AMI(서버 이미지)와 시작 템플릿으로 새 서버를 띄우고 옛 서버를 뺌. 일부 요청만 먼저 보내면 카나리, 새 묶음을 통째로 만들어 옮기면 블루/그린 배포. [12] Auto Scaling 그룹에서 차례로 교체하는 기능은 인스턴스 새로 고침(instance refresh)이다. [13]
- **ELB 상태 확인 / 그룹의 상태 확인**: 앞은 요청을 보낼지, 뒤는 서버를 바꿀지 정한다. 그룹은 ELB 판정을 기본으로 무시한다. [3]
- **유예 기간 / 워밍업**: 막 켜진 서버를 바로 교체하지 않는 시간 / 그 서버의 지표를 평균에 넣지 않는 시간. [4][5]
- **워밍업 / 휴지 기간(Cooldown)**: 대상 추적·단계용 / 단순 조정용. AWS는 단순 조정을 권장하지 않는다. [6]
- **예약 / 예측**: 사람이 시각을 정함 / 기록에서 패턴을 찾음. 예측은 늘리기만 하고 줄이지 않는다. [7]
- **고정 세션 / 세션을 밖에 저장**: 고정해도 서버가 사라지면 그 안의 세션은 잃는다(추론). 저장소 선택은 섹션 6.

## ④ 꼭 필요한 수치와 사실
| 항목 | 값 | 출처 |
|---|---|---|
| 교차 영역 기본값 | ALB 켜짐(로드 밸런서에서는 못 끄고 대상 그룹에서만 끔) / NLB·GWLB 꺼짐(켤 수 있음) | [1] |
| 교차 영역의 AZ 간 전송 요금 | ALB 없음 / NLB·GWLB는 켜면 있음 | [2] |
| 최소 AZ | ALB 2개 / NLB·GWLB 1개 가능 | [1][2] |
| 등록 취소 지연 | 기본 300초 | [8] |
| 휴지 기간 | 기본 300초 | [6] |
| 예측 조정 | 24시간 이상의 기록 필요 | [7] |
| 새 계정의 시작 구성 | 2024-10-01 이후 계정은 못 만듦 → 시작 템플릿 | [9] |

시험 가이드: [도메인 2](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain2.html) · [3](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html) · [4](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain4.html)(4.2가 ALB·NLB·GWLB 비교를 직접 언급)
[1] https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html · [2] https://aws.amazon.com/elasticloadbalancing/faqs/
[3] https://docs.aws.amazon.com/autoscaling/ec2/userguide/health-checks-overview.html · [4] https://docs.aws.amazon.com/autoscaling/ec2/userguide/health-check-grace-period.html
[5] https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-default-instance-warmup.html · [6] https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-scaling-cooldowns.html
[7] https://docs.aws.amazon.com/autoscaling/ec2/userguide/predictive-scaling-policy-overview.html · [8] https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html · [9] https://docs.aws.amazon.com/autoscaling/ec2/userguide/launch-configurations.html · [10] https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/change-instance-type-of-ebs-backed-instance.html
[11] https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/Welcome.html · [12] https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_tracking_change_management_immutable_infrastructure.html · [13] https://docs.aws.amazon.com/autoscaling/ec2/userguide/instance-refresh-overview.html
②의 근거: 로드 밸런서 https://aws.amazon.com/elasticloadbalancing/features/ · 대상 추적 https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html · SQS https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html · 단계 https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-simple-step.html · 예약 https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-scheduled-scaling.html · 예측 https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-predictive-scaling.html · 혼합 https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html

## ⑤ 빼도 되는 것
- CLB 상세, 쿠키 이름, 상태 확인 횟수·간격, LCU 계산, QUIC, 웜 풀, 수명 주기 후크, 인스턴스 새로 고침의 세부 설정(이름과 용도만 ③에서 다룸).
- 다른 섹션: 구매 옵션(3), Route 53·Global Accelerator와 리전 장애 조치(7), ECS 연동(15), WAF(19).
- 옛 원본 `content/aws-dva-elb-asg.jsx`의 오류: NLB 프리 티어 제외(2013), 시작 템플릿에 로드 밸런서 정보 포함(2313), 휴지 기간을 모든 정책에 적용(2404), 등록 취소 지연 1~3600초(2259, 문서는 0~3600), CLB 지원 종료(1899, 문서는 "이전 세대").

## ⑥ 실습 아이디어
점심에 주문이 몰리는 가게의 하루를 시간 막대로 돌리며 조정 정책과 AZ 수를 바꾸고, 놓친 요청과 서버를 켠 시간을 비교한다.

## ⑦ 미확인
- NLB·ALB 지연 시간의 ms 수치(원본 2007의 100ms/400ms는 공식 근거를 못 찾음. 쓰지 않는다).
- 한국어 콘솔의 공식 표기(대상 추적, 등록 취소 지연, 휴지 기간 등). 제작 전에 대조한다.
- `docs/VERIFIED_FACTS.md:270`의 1~3600초가 오늘 본 문서(0~3600초)와 다른 이유. 고치지 않았다.

## 검수 기록 (2027-01-01)
고친 것 (전 → 후, 근거):
- "고정 IP와 경로별 라우팅 → NLB 뒤에 ALB"(Global Accelerator + ALB도 답이 됨) → "한 리전 안에서" 조건 추가. https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html
- 예측 조정 행이 예약 조정과 겹침 → "시각·규모를 직접 정하기 어렵고" 조건 추가. https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-predictive-scaling.html
- 교차 영역: 끄고 켤 수 있는 위치와 "켜면" 요금이 붙는다는 조건 추가. GWLB도 1개 AZ 가능. [1][2]
- 빠짐(과제 2.1·4.2가 이름을 든 것) → 수평·수직 확장. [10]
- 빠짐 → 한 그룹에 온디맨드와 스팟 혼합. https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html · 시작 템플릿 필요는 https://docs.aws.amazon.com/autoscaling/ec2/userguide/launch-templates.html
- 단계·예약·예측 조정 행에 근거 링크 추가.

확인하지 못한 것: ⑤의 CLB "이전 세대" 표기는 이번에 문서로 대조하지 않았다. ⑦의 항목은 그대로다. 등록 취소 지연 범위는 0~3600초로 다시 확인했다([8]).

### 보충 (2027-01-02)
- 과제 2.1·4.2의 Elastic Beanstalk [11], 과제 2.2의 불변 인프라 [12][13]를 ②③에 추가.
- Elastic Beanstalk는 이제 EC2 방식(Standard)과 EKS 방식(Cluster)이 있다. 시험 대비로는 "코드만 올리면 환경을 준비"까지면 된다(범위는 판단). [11]
- 대상 서비스 목록의 AWS Auto Scaling을 ②에 한 줄로 추가. 예측 조정만 쓰려면 AWS도 EC2 Auto Scaling 정책을 직접 쓰라고 권한다.
