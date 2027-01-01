# 섹션 7 자료: Route 53 · CloudFront · Global Accelerator

확인일 2027-01-01 · 관련 과제 2.1(CDN·엣지 가속) · 2.2(Route 53·장애 조치) · 3.4(CloudFront·Global Accelerator) · 4.4(DNS·CDN·전송 비용)
한 줄 요약: Route 53은 **주소를 알려 주고**, CloudFront는 **HTTP 응답을 가까이서 대신 주고**, Global Accelerator는 **고정 IP로 받아 AWS 망으로 실어 나른다**.

## ① 핵심 개념
1. **Route 53 · 호스팅 영역**: 도메인 이름을 IP 등으로 바꿔 주는 DNS 서비스와, 한 도메인의 레코드를 담는 통. 퍼블릭은 인터넷용, 프라이빗은 연결한 VPC 안에서만 답한다. [R1]
2. **별칭(Alias) 레코드**: ALB·CloudFront·S3 웹사이트 같은 AWS 리소스를 가리키는 Route 53 전용 레코드. `example.com`처럼 앞에 아무것도 없는 루트 도메인에도 쓸 수 있다. [R2]
3. **라우팅 정책**: 같은 이름을 물었을 때 어떤 답을 줄지 정하는 규칙. [R3]
4. **상태 확인과 장애 조치**: 대상이 살아 있는지 주기적으로 확인하고, 죽은 대상은 DNS 답에서 뺀다. [R4]
5. **CloudFront 배포 · 오리진 · TTL**: 세계 곳곳의 엣지 로케이션에 사본(캐시)을 두는 CDN. 오리진은 원본이 있는 곳(S3, ALB 등), TTL은 사본의 유효 시간. [C1][C2]
6. **OAC(오리진 액세스 제어)**: S3 버킷을 비공개로 두고 지정한 CloudFront 배포만 읽게 하는 설정. [C3]
7. **서명된 URL · 서명된 쿠키**: 허락한 사람만 CloudFront 콘텐츠를 보게 하는 기한부 입장권. [C4]
8. **Global Accelerator**: 고정 IP를 입구로 주고, TCP/UDP 트래픽을 가까운 엣지에서 받아 AWS 망을 통해 정상인 리전으로 보낸다. 캐시는 하지 않는다. [G1]

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 평소엔 주 사이트, 죽으면 예비 사이트 | Route 53 장애 조치(Failover) + 상태 확인 |
| 여러 리전 중 지연이 가장 짧은 곳 | 지연 시간(Latency) |
| 사용자 국가·대륙별로 다른 콘텐츠나 언어 | 지리적 위치(Geolocation) + 기본 레코드 |
| 리소스와의 거리 기준, 특정 쪽으로 더 끌어오기 | 지리 근접(Geoproximity) |
| 새 버전에 트래픽 10%만 | 가중치(Weighted) |
| 로드 밸런서 없이 정상 IP 여러 개를 답하기 | 다중값 응답(Multivalue) + 상태 확인 |
| 루트 도메인을 ALB·CloudFront에 연결 | 별칭 레코드 (CNAME은 불가) |
| VPC 안에서만 쓰는 도메인 이름 | 프라이빗 호스팅 영역 |
| 전 세계에 정적 파일·웹을 빠르게, 오리진 부하와 전송비 감소 | CloudFront |
| S3를 공개하지 않고 CloudFront로만 제공 | CloudFront + OAC |
| 유료 회원용 파일 여러 개 / 파일 하나 | 서명된 쿠키 / 서명된 URL |
| 사용자와 CloudFront 사이를 HTTPS로 강제 | 뷰어 프로토콜 정책(HTTP를 HTTPS로 리디렉션 또는 HTTPS만) |
| 특정 국가 접속 차단 | CloudFront 지리적 제한(더 세밀하면 AWS WAF) |
| 오리진이 오류를 내면 다른 오리진으로 | CloudFront 오리진 그룹(GET·HEAD·OPTIONS만) |
| 게임(UDP)·VoIP·MQTT, 방화벽 허용용 고정 IP, 빠른 리전 전환 | Global Accelerator |

## ③ 헷갈리는 짝
- **CloudFront vs Global Accelerator**: 캐시할 HTTP 콘텐츠면 앞, 비HTTP(TCP/UDP)·고정 IP·빠른 리전 전환이면 뒤. 둘 다 AWS 엣지와 Shield를 쓴다. 동적 HTTP도 CloudFront로 빨라지므로 "동적이면 무조건 Global Accelerator"는 틀리다. [G1]
- **Route 53 장애 조치 vs Global Accelerator**: DNS는 클라이언트가 옛 답을 캐시하면 전환이 늦다. Global Accelerator는 입구 IP가 그대로라 DNS 캐시에 기대지 않는다. [G1]
- **지연 시간 vs 지리적 위치**: 앞은 "가장 빠른 곳", 뒤는 "사용자가 있는 곳". 가까운 리전이 늘 가장 빠른 것은 아니다. [R5][R6]
- **지리적 위치 라우팅 vs 지리적 제한**: 앞은 DNS 답을 나누고, 뒤는 HTTP 요청을 403으로 막는다. [C5]
- **별칭 vs CNAME**: 별칭은 루트 도메인 가능, AWS 리소스로의 조회 무료. CNAME은 루트 도메인 불가, 대신 외부 이름도 가리킨다. [R2]
- **무효화 vs 파일 이름 버전 관리**: 급히 지우면 무효화, 평소 배포는 `app.v2.js`처럼 이름을 바꾼다. [C6]

## ④ 꼭 필요한 수치·사실과 출처 (모두 2027-01-01 확인)
- 상태 확인 간격 30초(기본) 또는 10초(추가 요금), 실패 임계값 기본 3회. [R4]
- 다중값 응답은 정상 레코드 최대 8개. 로드 밸런서를 대신하지는 않는다. [R7]
- 지리적 위치에 기본 레코드가 없으면, 위치를 모르는 조회에는 "답 없음"이 돌아간다. [R5]
- CloudFront 기본 TTL 24시간(캐시 정책을 쓰지 않을 때). [C2] AWS 오리진 → CloudFront 전송은 무료. [C1]
- CloudFront 커스텀 도메인용 ACM 인증서는 **us-east-1**에 있어야 한다. [C7]
- OAC는 S3 **웹사이트 엔드포인트**에는 쓸 수 없다(일반 버킷 오리진만). [C3]
- Global Accelerator: 고정 IPv4 2개, 비정상 엔드포인트를 1분 안에 제외. 대상은 ALB·NLB·EC2·탄력적 IP. [G1]

R1 https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/hosted-zones-private.html · R2 같은 경로 `resource-record-sets-choosing-alias-non-alias.html` · R3 `routing-policy.html` · R4 `health-checks-creating-values.html`, 기본값은 https://docs.aws.amazon.com/Route53/latest/APIReference/API_HealthCheckConfig.html , `dns-failover-determining-health-of-endpoints.html` · R5 `routing-policy-geo.html` · R6 `routing-policy-latency.html` · R7 `routing-policy-multivalue.html`
C1 https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html · C2 같은 경로 `Expiration.html` · C3 `private-content-restricting-access-to-s3.html` · C4 `private-content-choosing-signed-urls-cookies.html` · C7 `cnames-and-https-requirements.html` · HTTPS 강제 `using-https-viewers-to-cloudfront.html` · 오리진 그룹 `high_availability_origin_failover.html`
C5 https://docs.aws.amazon.com/whitepapers/latest/amazon-cloudfront-media/security.html · C6 https://aws.amazon.com/blogs/networking-and-content-delivery/cost-optimizing-your-aws-architectures-by-utilizing-amazon-cloudfront-features/
G1 https://aws.amazon.com/global-accelerator/faqs/

## ⑤ 빼도 되는 것
IP 기반·AZ 선호도 라우팅, DNSSEC, 도메인 이전 절차, 캐시 정책 세부 필드, Lambda@Edge와 CloudFront Functions의 한도 비교, 사용자 지정 라우팅 액셀러레이터, BYOIP, OAI(옛 방식이라 "지금은 OAC" 한 줄만), 요금 단가.

## ⑥ 실습 아이디어
비공개 S3 버킷 + CloudFront + OAC를 만들어 S3 직접 주소는 403, CloudFront 주소는 200인 것과, 두 번째 요청의 `x-cache: Hit`을 확인한다(도메인 구매 불필요).

## ⑦ 미확인
- 섹션 7 주제별 출제 빈도: 공식 수치 없음.
- 정책 이름의 한국어 콘솔 표기(지리 근접, 다중값 응답 등)는 대조하지 않았다.
- ⑥의 실습 비용은 문서로 확인하지 않았다. `x-cache: Hit from cloudfront` 값은 [AWS 블로그](https://aws.amazon.com/blogs/networking-and-content-delivery/manage-caches-with-precision-using-amazon-cloudfront-invalidation-by-cache-tag/)에서 확인했다.

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거):
- ② 다중값 응답 → "+ 상태 확인"(연결하지 않으면 죽은 서버도 정상으로 보고 답함). https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-multivalue.html
- ② 전송 중 암호화 행 없음 → 뷰어 프로토콜 정책 추가. https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-https-viewers-to-cloudfront.html
- ④ 실패 임계값 기본 3회: 옆 문서(R4)에 기본값이 없어 근거 링크 추가. https://docs.aws.amazon.com/Route53/latest/APIReference/API_HealthCheckConfig.html
- ⑦ `x-cache` 값: 미확인 → 확인.

확인하지 못한 것: 한국어 콘솔 표기, 실습 비용(⑦).
