# 섹션 11 암호화와 비밀값 (자료 조사)

관련 과제 1.2 · 1.3 · 2.1 / 확인일 2027-01-01. 가이드가 직접 적은 것: KMS(저장 암호화), ACM(전송 암호화), 키 접근 정책, 키 교체와 인증서 갱신, Secrets Manager. CloudHSM은 대상 서비스 목록에만 있다.

## ① 핵심 개념
1. **저장 암호화 / 전송 암호화**: 디스크에 있는 데이터를 암호화하는 것(KMS) / 네트워크를 지나는 데이터를 TLS로 암호화하는 것(ACM).
2. **KMS(Key Management Service)**: 암호화 키를 만들고 보관하며 누가 쓸 수 있는지 통제하는 관리형 서비스. 키 원본은 암호화되지 않은 채로 밖에 나오지 않는다.
3. **키 세 종류**: 고객 관리형(내가 정책·교체·삭제를 통제, 월 요금) / AWS 관리형(내 계정에 있지만 변경 불가) / AWS 소유(내 계정에 없고 감사도 불가, 무료).
4. **봉투 암호화**: 데이터는 데이터 키로 암호화하고, 그 데이터 키를 다시 KMS 키로 암호화하는 방식.
5. **키 정책**: KMS 키에 반드시 하나 붙는 리소스 정책. 키 정책이 허용하지 않으면 IAM 정책의 허용은 효력이 없다.
6. **키 교체(rotation)**: 키의 내용물만 새것으로 바꾸는 것. 키 ID는 그대로이고 옛 데이터도 계속 복호화된다. 기존 데이터를 다시 암호화하지는 않는다.
7. **ACM(Certificate Manager)**: TLS 인증서를 발급·갱신하고 로드 밸런서나 CloudFront에 붙여 주는 서비스.
8. **Secrets Manager**: DB 비밀번호·API 키를 암호화해 보관하고 자동으로 교체하는 서비스.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 키 정책·교체 주기·삭제를 직접 통제해야 한다 | KMS 고객 관리형 키 |
| 암호화한 EBS 스냅샷을 다른 계정과 공유한다 | 고객 관리형 키 + 키 정책에서 상대 계정 허용 + 상대 계정의 IAM 정책 (AWS 관리형 키로는 불가) |
| DB 비밀번호를 코드에서 빼고 자동 교체한다 | Secrets Manager |
| 일반 설정값을 보관하고 자동 교체는 필요 없다 | Systems Manager Parameter Store (민감한 값은 SecureString) |
| 전용 HSM(키를 다루는 보안 하드웨어)을 단독으로 쓰고 직접 통제한다 | CloudHSM |
| 전용 HSM이 필요하지만 AWS 서비스와의 KMS 연동도 쓰고 싶다 | KMS 사용자 지정 키 스토어(CloudHSM 연결) |
| ALB·CloudFront로 서비스하는 웹사이트에 HTTPS를 붙이고 갱신을 자동화한다 | ACM 인증서 + DNS 검증 (EC2에는 바로 붙일 수 없다. 내보내기 가능한 인증서나 ACME로 받아 직접 설치한다) |
| 한 리전에서 암호화하고 다른 리전에서 그대로 복호화한다 | KMS 다중 리전 키 |
| 암호화되지 않은 RDS를 암호화한다 | 스냅샷 → 암호화하며 복사 → 새 인스턴스로 복원 (복원할 때 바로 암호화해도 된다. 중단을 줄여야 하면 블루/그린 배포나 암호화한 읽기 전용 복제본 승격) |
| 앞으로 만드는 EBS 볼륨을 모두 암호화한다 | EBS 기본 암호화 켜기 (리전별 설정, 기존 볼륨은 그대로) |

## ③ 헷갈리는 짝
- **Secrets Manager ↔ Parameter Store**: 둘 다 비밀값을 암호화해 보관할 수 있다(Parameter Store는 SecureString일 때만). 자동 교체와 리전 간 복제가 필요하면 Secrets Manager.
- **KMS ↔ CloudHSM**: KMS는 여러 고객이 함께 쓰는 관리형, CloudHSM은 내 VPC의 네트워크 인터페이스로 접속하는 전용 장비(장비 자체는 AWS 쪽 VPC에 있음)이며 가용성도 내가 챙긴다. KMS와 현행 CloudHSM(hsm2m.medium, FIPS 모드)이 모두 FIPS 140-3 레벨 3이므로 "레벨 3이면 무조건 CloudHSM"은 현재 사실과 다르다. 구분점은 **전용·직접 통제**다.
- **키 정책 ↔ IAM 정책**: 다른 계정에 키를 열어 줄 때는 양쪽이 모두 필요하다.
- **ACM 발급 ↔ 가져온 인증서**: ACM이 발급하고 DNS 검증을 쓴 사용 중 인증서는 자동 갱신된다. 외부에서 가져온 인증서는 자동 갱신 대상이 아니다.
- **키 종류별 교체**: KMS가 만든 대칭 고객 관리형 키는 자동 교체를 켤 수 있다. 내가 가져온 키 자료는 자동 교체가 안 되고 즉시 교체(on-demand)나 수동 교체를 한다. 비대칭·HMAC·사용자 지정 키 스토어의 키는 수동 교체(새 키를 만들고 별칭을 옮김)만 된다.
- **키 비활성화 ↔ 삭제**: 비활성화는 되돌릴 수 있다. 삭제가 끝나면 그 키로 암호화한 데이터를 복구할 수 없다.

## ④ 꼭 필요한 수치와 사실 (모두 2027-01-01 확인)
| 사실 | 출처 |
|---|---|
| 자동 교체: 고객 관리형은 선택(기본 365일), AWS 관리형은 매년 필수. AWS 소유 키는 소유한 서비스가 정함. 자동 교체는 KMS가 만든 대칭 키만 가능 | https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html |
| 키 종류별 통제·감사·요금 비교 | https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html |
| 삭제 대기 기간 7~30일, 기본 30일 | https://docs.aws.amazon.com/kms/latest/developerguide/deleting-keys.html |
| 키 정책이 허용해야 IAM 허용이 통한다 | https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html |
| 교차 계정은 키 정책과 IAM 정책 모두 필요 | https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html |
| 봉투 암호화, KMS HSM은 FIPS 140-3 레벨 3 | https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html |
| CloudHSM hsm2m.medium은 FIPS 140-3 레벨 3 | https://docs.aws.amazon.com/cloudhsm/latest/userguide/fips-validation.html |
| 사용자 지정 키 스토어 | https://docs.aws.amazon.com/kms/latest/developerguide/key-store-overview.html |
| 다중 리전 키 | https://docs.aws.amazon.com/kms/latest/developerguide/multi-region-keys-overview.html |
| ACM 인증서를 바로 붙일 수 있는 서비스 / 내보내기 가능한 인증서 | https://docs.aws.amazon.com/acm/latest/userguide/acm-services.html · https://docs.aws.amazon.com/acm/latest/userguide/acm-exportable-certificates.html |
| CloudFront용 ACM 인증서는 버지니아 북부(us-east-1). 로드 밸런서는 같은 리전 | https://docs.aws.amazon.com/acm/latest/userguide/acm-overview.html |
| 갱신 대상과 제외 대상 | https://docs.aws.amazon.com/acm/latest/userguide/managed-renewal.html |
| CloudHSM은 서로 다른 가용 영역에 최소 2대 권장 | https://docs.aws.amazon.com/cloudhsm/latest/userguide/cluster-high-availability-load-balancing.html |
| Parameter Store는 자동 교체를 제공하지 않음 | https://docs.aws.amazon.com/secretsmanager/latest/userguide/integrating_parameterstore.html |
| 시크릿의 리전 간 복제와 교체값 전파 | https://docs.aws.amazon.com/secretsmanager/latest/userguide/replicate-secrets.html |
| S3 새 객체는 SSE-S3로 자동 암호화 (자세한 것은 섹션 5) | https://docs.aws.amazon.com/AmazonS3/latest/userguide/serv-side-encryption.html |
| EBS 기본 암호화는 리전별, 기존 볼륨에 영향 없음 | https://docs.aws.amazon.com/ebs/latest/userguide/encryption-by-default.html |
| 기존 RDS는 그 자리에서 암호화 불가, 새 인스턴스를 만드는 방법들 | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html · https://repost.aws/knowledge-center/encrypt-rds-snapshots |
| 공유 가능한 스냅샷은 고객 관리형 키로 암호화한 것뿐 | https://repost.aws/knowledge-center/share-ebs-volume |

## ⑤ 빼도 되는 것
KMS 요청 쿼터 수치, 비대칭·HMAC 키의 상세, grant, 외부 키 스토어(XKS), 암호 알고리즘 이름, 인증서 유효 일수(최근 바뀌었고 암기 가치 낮음), ACME, 교체용 Lambda 코드, CloudHSM 운영 절차.

## ⑥ 실습 아이디어
암호화한 스냅샷을 다른 계정에 공유하는 상황에서 키 종류·키 정책·IAM 정책을 바꿔 가며 어디서 막히는지 맞히는 판정 실습.

## ⑦ 미확인
- 시험이 KMS의 FIPS 레벨을 현행(레벨 3)으로 다루는지 알 수 없다. 본문은 현행 사실로 쓰고 구분점을 전용 여부에 둔다.
- Aurora는 스냅샷을 복사하면서 암호화할 수 없고 복원할 때 암호화한다. RDS는 둘 다 된다. 다룬다면 섹션 6에서 정한다.

## 검수 기록 (2027-01-01)
고친 것 (전 → 후, 근거)
- 키 교체: 자동 교체 가능 조건만 있음 → 가져온 키·비대칭·HMAC·사용자 지정 키 스토어·AWS 소유 키의 교체 방식 추가. https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html
- ACM 선택 행: "웹사이트에 HTTPS" → ALB·CloudFront 조건과 EC2 직접 설치의 예외 추가. https://docs.aws.amazon.com/acm/latest/userguide/acm-exportable-certificates.html
- RDS 암호화: 스냅샷 복사만 답 → 복원 시 암호화, 블루/그린, 읽기 전용 복제본 추가. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html
- "둘 다 암호화해 보관" → Parameter Store는 SecureString일 때만. https://docs.aws.amazon.com/systems-manager/latest/userguide/secure-string-parameter-kms-encryption.html
- "둘 다 FIPS 140-3 레벨 3" → CloudHSM은 hsm2m.medium의 FIPS 모드라는 조건 추가(비FIPS 모드도 있음). https://docs.aws.amazon.com/cloudhsm/latest/userguide/fips-validation.html
- CloudHSM 위치: "내 VPC 안의 전용 장비" → 내 VPC에는 네트워크 인터페이스만 있음. https://docs.aws.amazon.com/cloudhsm/latest/userguide/cluster-architecture.html
- 출처가 없던 사용자 지정 키 스토어·다중 리전 키에 링크 추가.

확인하지 못한 것: 시험이 KMS의 FIPS 레벨을 어떻게 다루는지(⑦).
