# 섹션 1 · VPC 기본: 시험 핵심

확인일 2027-01-01. 관련 과제 1.2 · 2.2 · 3.4 · 4.4. 출제 빈도는 공식 수치가 없다.
시험 가이드 4.4는 "NAT 인스턴스와 NAT 게이트웨이의 비용", "NAT 하나 공유와 AZ마다 하나"를 직접 적었다([도메인 4](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain4.html)).

## ① 핵심 개념 (가르칠 순서)
1. **VPC와 서브넷**: VPC는 리전 안에 만드는 내 전용 네트워크, 서브넷은 그 주소 범위를 나눈 조각. 서브넷은 가용 영역(AZ, 서로 떨어진 데이터센터 구역) 하나에만 있다.
2. **라우팅 테이블**: 목적지 주소마다 어디로 보낼지 적은 표. 가장 구체적인 줄이 이긴다.
3. **인터넷 게이트웨이**: VPC와 인터넷을 잇는 문. 여기로 가는 경로가 있으면 퍼블릭 서브넷, 없으면 프라이빗 서브넷이다.
4. **보안 그룹**: 서버 같은 리소스에 붙는 방화벽. 허용만 적고, 응답은 자동으로 통과한다.
5. **네트워크 ACL**: 서브넷 경계의 방화벽. 허용과 거부를 적고, 응답도 따로 허용해야 한다.
6. **NAT 게이트웨이**: 프라이빗 서버가 밖으로 먼저 연결하게 하고, 밖에서 먼저 들어오는 연결은 막는다.
7. **VPC 엔드포인트**: 인터넷 게이트웨이나 NAT 없이 AWS 서비스로 가는 길.

인터넷에서 서버로 들어올 때의 순서: 인터넷 게이트웨이 → 라우팅 테이블(어느 서브넷인지) → 네트워크 ACL → 보안 그룹 → 서버. 네트워크 ACL은 서브넷을 드나들 때만 보므로, 같은 서브넷 안의 통신은 보안 그룹만 막을 수 있다.
응답이 나갈 때의 순서: 서버 → 보안 그룹 → 네트워크 ACL → 라우팅 테이블 → 인터넷 게이트웨이([Reachability Analyzer 예시 출력의 ReturnPathComponents](https://docs.aws.amazon.com/vpc/latest/reachability/getting-started-cli.html)).

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 서브넷 전체에서 특정 IP를 차단 | 네트워크 ACL의 거부 규칙(허용보다 낮은 번호). CloudFront·ALB로 온 웹 요청을 거르는 것은 AWS WAF(섹션 19) |
| DB는 웹 서버에서만 접속 | DB 보안 그룹의 출발지를 웹 서버의 보안 그룹으로 |
| 프라이빗 서버가 인터넷에서 업데이트를 받음 | 퍼블릭 서브넷의 NAT 게이트웨이 |
| AZ 하나가 멈춰도 인터넷으로 나감 | AZ마다 NAT 게이트웨이, 같은 AZ의 NAT로 라우팅 |
| 개발용이라 비용이 우선, AZ 장애 때 끊겨도 되고 서버 관리는 싫음 | NAT 게이트웨이 하나를 공유 |
| IPv6 서버가 밖으로만 연결하고 밖에서 먼저 들어오는 연결은 막음 | 이그레스 전용 인터넷 게이트웨이(NAT 게이트웨이는 IPv4용 답) |
| 어떤 트래픽이 허용·거부됐는지 기록 | VPC 흐름 로그(Flow Logs) |
| 같은 리전의 S3·DynamoDB로 보내는 NAT 비용 절감 | 게이트웨이형 엔드포인트 |
| 서버끼리 주고받는 AZ 간 전송 요금을 줄임 | 통신이 많은 서버를 같은 AZ에 두고, 같은 AZ의 자원을 먼저 쓰게 함. 단 고가용성이 요구되면 여러 AZ를 유지 |
| 리전 간 전송 요금을 줄임 | 꼭 필요하지 않은 리전 간 통신을 없애고 같은 리전의 자원을 씀 |
| 그 밖의 AWS 서비스에 인터넷 없이 접근 | 인터페이스형 엔드포인트 |
| 회사 전산실에서 VPN·Direct Connect로, 사설 IP를 써서 S3에 접근 | 인터페이스형 엔드포인트 |

## ③ 헷갈리는 짝
| 짝 | 구분 |
|---|---|
| 보안 그룹 / 네트워크 ACL | 리소스 단위, 모든 규칙을 합쳐 판단 / 서브넷 단위, 낮은 번호부터 보고 처음 맞으면 끝 |
| 퍼블릭 서브넷 / 인터넷 연결 | 경로만으로는 부족하다. IPv4는 퍼블릭 IP와 허용 규칙도 필요 |
| NAT 게이트웨이 / NAT 인스턴스 | AWS가 관리, 보안 그룹을 못 붙임 / 직접 관리, 보안 그룹과 포트 포워딩 가능 |
| 게이트웨이형 / 인터페이스형 | S3·DynamoDB만, 라우팅 테이블에 경로, 추가 요금 없음, 그 VPC 안에서만 사용 / 많은 서비스(S3·DynamoDB 포함), 서브넷에 프라이빗 IP와 보안 그룹, 시간과 GB 요금, 온프레미스나 피어링한 VPC에서도 사용 |
| 기본 ACL / 직접 만든 ACL | 모두 허용 / 규칙을 넣기 전까지 모두 거부 |
| 같은 AZ / 다른 AZ / 다른 리전 사이 EC2 통신 | 전송 요금 없음 / 보통 있음(나가는 쪽과 들어오는 쪽 모두) / 보통 있음. RDS 다중 AZ의 주 DB와 대기본 사이 복제는 무료지만, 다른 AZ의 앱이 DB에 접속하는 통신은 유료 |

## ④ 꼭 필요한 수치와 출처
- VPC와 서브넷 크기는 `/16`~`/28`. 서브넷마다 IP 5개는 못 쓴다: [서브넷](https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html) · [VPC](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html)
- VPC에 연결하는 인터넷 게이트웨이는 1개: [할당량](https://docs.aws.amazon.com/vpc/latest/userguide/amazon-vpc-limits.html)
- 응답용 임시 포트는 1024-65535를 열면 여러 클라이언트를 포괄한다: [사용자 지정 ACL](https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html)
- 전송 요금이 붙는 구간(금액은 외우지 않음): [전송 비용 개요](https://aws.amazon.com/blogs/architecture/overview-of-data-transfer-costs-for-common-architectures/) · [AZ 간 전송 FAQ](https://aws.amazon.com/about-aws/global-infrastructure/global-network/faqs/)
- 그 밖의 근거: [ACL 동작](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) · [기본 ACL](https://docs.aws.amazon.com/vpc/latest/userguide/default-network-acl.html) · [이그레스 전용](https://docs.aws.amazon.com/vpc/latest/userguide/egress-only-internet-gateway.html) · [흐름 로그](https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html) · [보안 그룹과 ACL 비교](https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html) · [NAT 기본](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html) · [NAT 비교](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-comparison.html) · [NAT 요금 절감](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html) · [게이트웨이형](https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html) · [인터페이스형](https://docs.aws.amazon.com/vpc/latest/privatelink/create-interface-endpoint.html) · [S3의 두 유형](https://docs.aws.amazon.com/AmazonS3/latest/userguide/privatelink-interface-endpoints.html)

## ⑤ 빼도 되는 것
- 요금 금액, 세부 한도, NAT 대역폭, IPv6 상세, 프라이빗 NAT, VPC Block Public Access
- 섹션 12로: VPC 피어링, Transit Gateway, VPN, Direct Connect, 내 서비스를 PrivateLink로 제공하기

이미 찾은 원본 오류(`content/aws-vpc-guide.jsx`, 전수 대조 아님):
- 2353-2355: VPN·DX로는 엔드포인트에 접근 불가 → 게이트웨이형만 그렇다.
- 1071: 엔드포인트가 없으면 S3까지 퍼블릭 인터넷 경유 → 인터넷 게이트웨이를 거쳐도 AWS 네트워크 안이다.
- 2150: NAT 인스턴스는 거의 출제 안 됨 → 근거가 없고, 과제 4.4가 직접 언급한다.
- 2155-2157: NAT는 반드시 퍼블릭 서브넷, 단일 AZ → 2025-11에 나온 [리전형](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html)은 서브넷이 필요 없고 여러 AZ로 확장된다.

## ⑥ 실습 아이디어
막힌 패킷이 멈춘 자리를 보고 라우팅 테이블, 보안 그룹, ACL, NAT, 엔드포인트를 고쳐 길을 잇는다.

## ⑦ 미확인
- 리전형 NAT 게이트웨이가 시험에 나오는지(가이드에 언급 없음). 본문은 "공유 하나와 AZ마다 하나"를 중심으로 쓰기를 권한다.
- 한국어 콘솔의 표기(게이트웨이형·인터페이스형, 리전형 NAT 등).

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거):
- ① 통과 순서 설명 없음 → 들어오는 순서와 "같은 서브넷 안은 ACL을 안 거침" 추가. https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html · https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
- ② "특정 IP를 차단" → "서브넷 전체에서"로 조건 추가(웹 요청이면 WAF도 답이 됨). https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html
- ② "개발용이라 비용이 우선" → AZ 장애 허용·관리 부담 조건 추가(없으면 NAT 인스턴스도 답이 됨). https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-comparison.html
- ② "S3에 비공개 접근" → "사설 IP를 써서"(Direct Connect 퍼블릭 VIF로도 인터넷 없이 S3에 가지만 공인 IP를 씀). https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html
- ② 빠진 행 추가: 이그레스 전용 인터넷 게이트웨이, VPC 흐름 로그. https://docs.aws.amazon.com/vpc/latest/userguide/egress-only-internet-gateway.html · https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html
- ③ 엔드포인트 두 유형의 접근 범위 없음 → 추가. https://docs.aws.amazon.com/AmazonS3/latest/userguide/privatelink-interface-endpoints.html · https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html

- ⑦ 나가는 순서 미확인 → 확인해 ①에 추가. https://docs.aws.amazon.com/vpc/latest/reachability/getting-started-cli.html

확인하지 못한 것: 한국어 콘솔 표기, 리전형 NAT의 출제 여부(⑦).

### 보충 (2027-01-02)
- 과제 4.4의 AZ 간·리전 간 전송 요금을 ②③④에 추가. https://aws.amazon.com/blogs/architecture/overview-of-data-transfer-costs-for-common-architectures/ · https://aws.amazon.com/about-aws/global-infrastructure/global-network/faqs/
