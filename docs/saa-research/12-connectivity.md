# 섹션 12 자료: 네트워크 연결

확인일 2027-01-01 · 관련 과제 1.2(VPN·Direct Connect로 외부 연결 보호) · 3.4(연결 방식 선택·확장) · 4.4(Direct Connect·VPN·인터넷 비교, Transit Gateway·피어링 비용)
전제: 서브넷·라우팅 테이블·보안 그룹·VPC 엔드포인트 기초는 섹션 1에서 배운다.
한 줄 요약: **무엇과 무엇을 잇나**를 먼저 본다. VPC끼리면 피어링·Transit Gateway, 서비스 하나만이면 PrivateLink, 회사 데이터센터면 VPN·Direct Connect.

## ① 핵심 개념
1. **VPC 피어링**: VPC 두 개를 사설 IP로 잇는 1:1 연결. 다른 계정·다른 리전도 된다. 양쪽 라우팅 테이블에 경로를 넣어야 통한다. [P1]
2. **전이적 라우팅 불가**: A-B, A-C가 이어져도 B는 A를 거쳐 C로 갈 수 없다. A의 NAT·인터넷 게이트웨이·VPN도 빌려 쓸 수 없다. [P1]
3. **Transit Gateway**: 여러 VPC와 온프레미스(회사 자체 전산실)를 한곳에 모으는 리전 단위 중앙 라우터. 자체 라우팅 테이블로 누구끼리 통할지 나눈다. 다른 리전과는 Transit Gateway끼리 피어링한다. [T1][T2]
4. **Site-to-Site VPN**: 회사 네트워크와 AWS를 잇는 암호화(IPsec) 연결. 연결 하나에 터널이 2개다. [V1]
5. **가상 프라이빗 게이트웨이 · 고객 게이트웨이**: VPN의 AWS 쪽 끝(VPC 하나에 연결)과, 회사 쪽 장비 정보를 AWS에 등록한 리소스. [V1]
6. **Direct Connect**: 인터넷을 거치지 않는 전용 회선. 대역폭과 지연이 일정하지만 **기본으로 암호화하지 않는다**. [D1][D2]
7. **Direct Connect 게이트웨이**: 회선 하나로 여러 리전·계정의 VPC에 닿게 하는 글로벌 리소스. [D3]
8. **PrivateLink**: 네트워크 전체가 아니라 **서비스 하나만** 내 VPC 안의 사설 IP처럼 쓰게 하는 기술. 제공자는 NLB 뒤에 서비스를 두고, 소비자는 인터페이스 엔드포인트를 만든다. [L1][L2]

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| VPC 2~3개를 단순하고 싸게 연결 | VPC 피어링 |
| VPC 수십 개 + 온프레미스를 한곳에서 관리 | Transit Gateway |
| Transit Gateway 하나를 여러 계정이 함께 사용 | AWS RAM으로 공유([섹션 2 보충](02-iam-additions.md)) |
| 다른 계정 수백 곳에 내 서비스 하나만 비공개 제공 | PrivateLink(엔드포인트 서비스) |
| 두 VPC의 CIDR(IP 대역)이 겹치는데 서비스 하나에 접근 | PrivateLink |
| 며칠 안에, 낮은 비용으로 온프레미스를 암호화 연결 | Site-to-Site VPN |
| 큰 데이터를 꾸준히, 일정한 성능으로, 인터넷을 피해서 | Direct Connect |
| 전용 회선이면서 암호화도 필요 | Direct Connect + Site-to-Site VPN(IPsec). MACsec은 지원 회선에서 회사 장비↔Direct Connect 로케이션 구간을 암호화할 때 |
| Direct Connect 장애에 대비한 저렴한 예비 경로 | Site-to-Site VPN |
| Direct Connect의 복원력을 최대로 | 둘 이상의 Direct Connect 로케이션, 각각 별도 장비로 이중화 |
| VPN 대역폭이 터널 하나로 부족해 여러 VPN을 합침 | Transit Gateway + VPN 여러 개 + ECMP(같은 비용의 경로에 나눠 보내기) |
| 먼 지점의 VPN이 인터넷 품질 탓에 불안정 | 가속 Site-to-Site VPN(Transit Gateway 필요) |
| 재택 직원의 노트북을 사설 네트워크에 접속 | AWS Client VPN |
| 회선 하나로 여러 리전의 VPC에 접근 | Direct Connect 게이트웨이 |
| 온프레미스와 VPC가 서로의 사설 도메인 이름을 조회 | Route 53 Resolver 인바운드·아웃바운드 엔드포인트 |

## ③ 헷갈리는 짝
- **피어링 vs Transit Gateway**: 피어링은 연결을 만드는 요금이 없고 같은 AZ 안 전송은 무료지만, VPC가 늘면 연결 수가 급증한다(전부 이으면 n(n-1)/2개). Transit Gateway는 연결당 시간 요금과 처리량 요금을 내고 관리를 단순하게 한다. [P2][B1][T1]
- **피어링 vs PrivateLink**: 피어링은 네트워크끼리 양방향이고 CIDR이 겹치면 안 된다. PrivateLink는 소비자 쪽에서만 연결을 시작하고 CIDR이 겹쳐도 된다. [P1][B2]
- **VPN vs Direct Connect**: VPN = 빠른 개통, 인터넷 경유, 암호화됨. Direct Connect = 긴 개통, 전용선, 기본 암호화 없음. "전용선이니 암호화됐다"는 오해다. [D2][D4]
- **Site-to-Site VPN vs Client VPN**: 앞은 사무실 네트워크 전체, 뒤는 사람의 기기 한 대씩. [V1][V3]
- **게이트웨이 엔드포인트 vs PrivateLink**: S3·DynamoDB용 게이트웨이 엔드포인트는 추가 요금이 없고 PrivateLink를 쓰지 않는다. 피어링한 VPC에서 빌려 쓸 수도 없다. [L3][P1]
- **가상 인터페이스(VIF) 3종**: 프라이빗=VPC, 퍼블릭=S3 같은 공용 서비스, 트랜짓=Transit Gateway(Direct Connect 게이트웨이를 거쳐 연결). [D1]

## ④ 꼭 필요한 수치·사실과 출처 (모두 2027-01-01 확인)
- VPN 터널당 표준 최대 1.25Gbps. Transit Gateway·Cloud WAN에서는 최대 5Gbps인 대용량 터널도 고를 수 있다. ECMP는 동적 라우팅(BGP) VPN에서만 된다. [V2]
- Direct Connect 전용 연결 1·10·100·400Gbps, 파트너를 통한 호스팅 연결 50Mbps~25Gbps. [D5]
- 개통 기간(AWS 백서의 관찰값, 보장 아님): 인터넷 기반 몇 시간~며칠, 신규 전용 연결 몇 주~몇 달. [D4]
- 피어링과 Transit Gateway 모두 CIDR이 겹치지 않는 설계가 기본이다. 단 **Transit Gateway에 1:1 NAT 기능이 생겨** "겹치면 Transit Gateway는 절대 불가"라고 쓰면 틀리다. 본문은 PrivateLink를 기본 답으로 두고 이 기능은 각주로만 다룬다. [P1][T3]

P1 https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html · P2 같은 경로 `what-is-vpc-peering.html`
T1 https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html · T2 같은 경로 `how-transit-gateways-work.html` · T3 `tgw-nat-how-it-works.html`
V1 https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html · V2 같은 경로 `vpn-limits.html` · 가속 VPN `accelerated-vpn.html` · V3 https://docs.aws.amazon.com/vpn/latest/clientvpn-admin/what-is.html
D1 https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html · D2 같은 경로 `encryption-in-transit.html`, `MACsec.html` · D3 `direct-connect-gateways-intro.html` · D5 `connection_options.html` · D4 https://docs.aws.amazon.com/whitepapers/latest/hybrid-connectivity/time-to-deploy.html
복원력·VPN 예비 경로 https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_planning_network_topology_ha_conn_private_networks.html
L1 https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html · L2 같은 경로 `privatelink-share-your-services.html` · L3 `gateway-endpoints.html`
B1 https://aws.amazon.com/blogs/architecture/overview-of-data-transfer-costs-for-common-architectures/ · B2 https://aws.amazon.com/blogs/networking-and-content-delivery/connecting-networks-with-overlapping-ip-ranges/
Resolver https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver-overview-DSN-queries-to-vpc.html

## ⑤ 빼도 되는 것
BGP 속성·ASN, IKE 설정, MTU, LOA-CFA 절차, 회선 물리 규격, VPN Concentrator, Transit Gateway Connect, Cloud WAN, VPC Lattice, 어플라이언스 모드, 할당량 표, 요금 단가.

## ⑥ 실습 아이디어
VPC 세 개를 A-B, A-C로 피어링해 B→C가 막히는 것을 보고, B-C 피어링과 양쪽 경로를 추가해 통하게 만든다(Direct Connect·VPN은 그림으로만).

## ⑦ 미확인
- 섹션 12 주제별 출제 빈도: 공식 수치 없음.
- Transit Gateway 1:1 NAT와 5Gbps 터널이 시험에 반영됐는지. 1:1 NAT는 2026-10에 나왔고 Transit Gateway가 있는 모든 상용 리전에서 된다([발표](https://aws.amazon.com/about-aws/whats-new/2026/10/aws-transit-gateway-cloud-wan-1-1-nat/)).
- PrivateLink의 "소비자만 연결을 시작한다"는 AWS 블로그 근거다. 새 리소스 엔드포인트 유형에도 같은지는 확인하지 않았다.

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거):
- ② 전용 회선 암호화: VPN과 MACsec을 같은 답처럼 적음 → MACsec은 회사 장비↔Direct Connect 로케이션 구간만이라고 구분. https://docs.aws.amazon.com/directconnect/latest/UserGuide/MACsec.html · https://docs.aws.amazon.com/directconnect/latest/UserGuide/encryption-in-transit.html
- ② "터널 하나로 부족" → "여러 VPN을 합침"(조건이 없으면 5Gbps 대용량 터널도 답이 됨). https://docs.aws.amazon.com/vpn/latest/s2svpn/vpn-limits.html
- ③ 피어링 "시간당 요금 안내가 없고" → "연결을 만드는 요금이 없고". ⑦의 같은 항목은 해결돼 뺌. https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html
- ① Transit Gateway의 리전 간 연결(서로 피어링) 추가. https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html
- ③ 트랜짓 VIF는 Direct Connect 게이트웨이를 거친다고 보충. https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html
- ⑦ 1:1 NAT 출시 시기와 지원 리전: 미확인 → 확인. https://aws.amazon.com/about-aws/whats-new/2026/10/aws-transit-gateway-cloud-wan-1-1-nat/

확인하지 못한 것: 새 기능의 출제 여부, 리소스 엔드포인트의 연결 방향(⑦).

### 보충 (2027-01-02)
- Transit Gateway를 여러 계정이 쓰는 행을 ②에 추가. https://docs.aws.amazon.com/prescriptive-guidance/latest/integrate-third-party-services/architecture-3-1.html
