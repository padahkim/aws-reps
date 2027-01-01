# 섹션 15 컨테이너: 시험 핵심 조사

과제: 2.1(컨테이너로 이전, 오케스트레이션), 3.2(컴퓨팅 선택과 확장), 4.2(컨테이너로 비용 최적화). 확인일 2027-01-01.
출제 빈도는 공식 수치가 없다. 아래 선정은 시험 가이드를 기준으로 한 판단이다.

## ① 핵심 개념
- **컨테이너**: 앱과 실행에 필요한 것을 한 묶음(이미지)으로 만들어 어디서나 똑같이 실행하는 방식.
- **오케스트레이션**: 컨테이너를 어디에 몇 개 띄울지, 죽으면 다시 띄울지를 자동으로 관리하는 일.
- **Amazon ECR**: 컨테이너 이미지를 보관하는 저장소. 취약점 스캔, 수명 주기 정책, 리전 간 복제를 지원한다.
- **Amazon ECS**: AWS가 만든 오케스트레이션 서비스. AWS 서비스와 쉽게 연결된다.
- **Amazon EKS**: 오픈소스 표준인 쿠버네티스(Kubernetes)를 AWS가 운영해 주는 서비스.
- **AWS Fargate**: 서버(EC2)를 관리하지 않고 컨테이너를 실행하는 컴퓨팅 방식. ECS·EKS와 함께 쓴다.
- **태스크 정의 / 태스크 / 서비스**(ECS): 실행 설계도 / 설계도로 띄운 실행 단위 / 태스크 개수를 유지하고 로드 밸런서에 연결하는 관리자.
- **태스크 역할**: 컨테이너 안의 앱이 S3 같은 AWS 서비스를 부를 때 쓰는 IAM 역할.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 컨테이너를 쓰되 서버 관리는 최소 | ECS + Fargate |
| 이미 쿠버네티스를 쓰거나 그 도구를 유지해야 함 | EKS |
| GPU나 특정 인스턴스 유형이 필요 | EC2 기반 ECS 또는 EKS(Fargate는 둘 다 GPU 불가). 문제에 "서버 관리 최소"를 함께 넣지 않는다: ECS Managed Instances도 답이 된다 |
| 꾸준히 높은 사용량, 인스턴스를 직접 최적화 | EC2 기반 + 예약 인스턴스·Savings Plans 검토 |
| 중단돼도 되는 작업을 싸게 | Fargate Spot(ECS) 또는 EC2 Spot |
| 여러 태스크가 파일을 공유하고 계속 보관 | EFS 마운트 |
| 컨테이너마다 권한을 다르게 | ECS 태스크 역할 / EKS Pod Identity 또는 IRSA |
| 큐가 쌓이면 처리 컨테이너 증가 | ECS 서비스 자동 확장(태스크당 대기 메시지 수) |
| 이미지 취약점 확인 | ECR 이미지 스캔 |
| 오래된 이미지 자동 정리 | ECR 수명 주기 정책 |
| 인터넷 없이 프라이빗 서브넷에서 이미지 받기 | ECR 인터페이스 엔드포인트 + S3 게이트웨이 엔드포인트 |
| 온프레미스 서버에서 컨테이너 관리 | ECS로 관리하면 ECS Anywhere / 쿠버네티스면 EKS Anywhere |
| 대량 배치 작업 | AWS Batch |

## ③ 헷갈리는 짝
- **ECS / EKS**: AWS 방식, 단순함 / 쿠버네티스 호환이 필요할 때.
- **ECS·EKS / Fargate**: 무엇을 어떻게 배치할지 관리 / 어디서 실행할지. 경쟁 관계가 아니라 함께 쓴다.
- **Fargate / EC2 시작 유형**: 서버 관리 없음·태스크 자원만큼 과금 / 인스턴스를 직접 관리·제어 폭 넓음.
- **태스크 역할 / 태스크 실행 역할**: 앱이 쓰는 권한 / ECS가 이미지를 받고, 로그를 보내고, 태스크 정의에 적힌 Secrets Manager 비밀 값을 가져올 때 쓰는 권한.
- **EFS / 임시 스토리지**: 태스크가 사라져도 남고 공유됨 / 태스크와 함께 사라짐.
- **Fargate / Lambda**: 오래 실행, 시간 한도 없음 / 이벤트마다 짧게(현재 최대 30분, 섹션 14 참고).

## ④ 꼭 필요한 수치
| 항목 | 값 | 근거 |
|---|---|---|
| Fargate Spot 중단 알림 | 2분 전 | [Fargate 용량 공급자](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-capacity-providers.html) |
| Fargate의 GPU | ECS·EKS 모두 미지원 | [ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html), [EKS](https://docs.aws.amazon.com/eks/latest/userguide/fargate.html) |
| EKS의 Fargate에만 있는 제약 | Fargate Spot, EBS 마운트 미지원(ECS의 Fargate는 둘 다 지원). 데몬셋도 미지원 | [EKS Fargate](https://docs.aws.amazon.com/eks/latest/userguide/fargate.html) |
| 클러스터 요금 | EKS는 클러스터당 시간당 $0.10(표준 지원 버전 기준) + 컴퓨팅, ECS의 EC2 방식은 추가 요금 없음 | [ECS와 EKS 비교](https://aws.amazon.com/compare/ecs-and-eks/) |

암기할 숫자는 사실상 2분뿐이다. 나머지는 "가능/불가능"과 "요금 구조 차이"로만 다룬다.

그 밖의 근거: [Fargate 태스크 정의](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html) · [태스크 역할](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-iam-roles.html) · [큐 기반 확장](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-autoscaling-queue.html) · [ECR](https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html) · [컴퓨팅 선택 가이드](https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-compute-service.html)

## ⑤ 빼도 되는 것
Dockerfile 작성법, 태스크 정의 JSON 전체, 배치 전략(binpack 등), 쿠버네티스 오브젝트 상세, CNI, 서비스 메시, Fargate CPU·메모리 조합표, 블루/그린 배포, ECS Express Mode·Managed Instances, EKS Auto Mode. EKS Distro와 Proton은 대상 목록에 있지만 이름만 알면 된다.

## ⑥ 실습 아이디어
ECR에 올린 웹 이미지를 Fargate 서비스 2개 태스크로 ALB 뒤에 띄우고, 태스크 하나를 중지해 자동 복구를 본다.

## ⑦ 미확인
- 꾸준한 고사용량에서 EC2가 Fargate보다 싼지는 조건에 따라 다르다. 공식 처방 가이드의 한 사례만 Fargate가 약 20~30% 비싸다고 적어, 일반 수치로 쓰지 않는다.
- (검수에서 확인해 해소) ECR의 S3 게이트웨이 엔드포인트, EKS Anywhere의 기능. 근거는 아래 검수 기록.

## 검수 기록 (2027-01-01)
고친 것 (전 → 후, 근거):
- Fargate GPU 미지원을 EKS 제약으로만 적음(ECS는 된다고 오해) → ECS·EKS 모두 미지원. https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html · https://docs.aws.amazon.com/eks/latest/userguide/fargate.html
- Fargate Spot·EBS 미지원은 EKS만의 제약이라고 명시. https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-capacity-providers.html · https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ebs-volumes.html
- GPU 행 → "서버 관리 최소"를 붙이면 ECS Managed Instances도 답이 된다는 주의 추가. https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters-managed-instances.html
- "ECS Anywhere / EKS Anywhere"(고르는 기준 없음) → 쿠버네티스 여부로 구분. https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-anywhere.html · https://docs.aws.amazon.com/whitepapers/latest/overview-deployment-options/amazon-elastic-kubernetes-service.html
- 태스크 실행 역할에 비밀 값 가져오기 추가. https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_execution_IAM_role.html
- EKS $0.10 → 표준 지원 버전 기준(연장 지원은 $0.60). https://aws.amazon.com/blogs/containers/amazon-eks-extended-support-for-kubernetes-versions-pricing/
- ⑦에서 해소: ECR은 인터페이스 엔드포인트와 S3 게이트웨이 엔드포인트가 모두 필요. https://docs.aws.amazon.com/AmazonECR/latest/userguide/vpc-endpoints.html

확인하지 못한 것: ⑦의 EC2·Fargate 비용 차이 20~30%. 원문을 찾지 못했다.
