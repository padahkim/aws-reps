# 17. 데이터 이전 (자료 조사, 확인일 2027-01-01)

관련 과제: 2.1 · 3.1 · 3.3 · 3.5 · 4.1 · 4.3. DataSync, Storage Gateway, Transfer Family, DMS, Snow Family, Application Migration Service가 대상 서비스 목록에 있다.

## ① 핵심 개념
1. **온프레미스**: 회사가 직접 운영하는 서버실·데이터 센터. 이 섹션은 대부분 여기서 AWS로 옮기는 이야기다.
2. **DataSync**: 파일·객체를 네트워크로 빠르게 **복사**하는 서비스. 암호화·무결성 검증·예약을 대신 해 준다.
3. **Storage Gateway**: 온프레미스 앱이 기존 방식(NFS·SMB·iSCSI·테이프) 그대로 AWS 저장소를 **계속 쓰게** 하는 연결 장치.
4. **Transfer Family**: 외부 거래처가 SFTP·FTPS·FTP·AS2로 S3나 EFS에 파일을 주고받게 하는 관리형 서버.
5. **DMS(Database Migration Service)**: 데이터베이스를 옮기는 서비스. 전체 복사 뒤 변경분을 계속 복제(CDC)해 중단을 줄인다.
6. **스키마 변환**: 엔진이 바뀔 때(이기종, 예: Oracle → PostgreSQL) 테이블·코드를 새 엔진에 맞게 바꾸는 단계. DMS Schema Conversion 또는 SCT.
7. **오프라인 이전**: 회선이 너무 느릴 때 물리 장치로 나른다. 시험 목록에는 Snow Family가 있으나 **신규 고객은 주문할 수 없다**.
8. **MGN(Application Migration Service)**: 서버를 통째로 복제해 수정 없이 EC2로 옮긴다. 현재 공식 이름은 AWS Transform MGN.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| NFS·SMB 파일을 S3·EFS·FSx로 한 번 또는 주기적으로 복사 | DataSync |
| AWS 저장소끼리 대량 파일 복사 | DataSync |
| 온프레미스 앱이 파일 공유처럼 쓰되 실제 저장은 S3 | S3 File Gateway |
| 온프레미스에 블록 볼륨, 자주 쓰는 것만 로컬에 | Volume Gateway 캐시 볼륨 |
| 전체 데이터를 로컬에 두고 AWS에 비동기 백업 | Volume Gateway 저장 볼륨 |
| 백업 소프트웨어는 그대로, 물리 테이프만 제거 | Tape Gateway |
| 거래처의 SFTP 클라이언트 설정을 바꾸지 않음 | Transfer Family |
| 운영 중인 DB를 중단을 최소화해 이전 | DMS(전체 로드 + CDC) |
| Oracle → Aurora PostgreSQL | 스키마 변환 + DMS |
| 서버를 고치지 않고 EC2로 | MGN |
| 대용량인데 회선이 느리고 기한이 짧음 | 시험: Snowball Edge / 현행 신규 고객: Data Transfer Terminal |
| 회사의 VMware 환경을 그대로 AWS로 옮기기 | 시험 대상 목록의 이름은 VMware Cloud on AWS. 2024-04-30부터 AWS는 팔지 않고 Broadcom이 제공한다([공지](https://aws.amazon.com/vmware/vmwarecloudonaws/)). AWS가 지금 안내하는 것은 [Amazon EVS](https://aws.amazon.com/vmware/) |

## ③ 헷갈리는 짝
- **DataSync와 Storage Gateway**: 데이터를 옮기는 일이면 DataSync, 옮긴 뒤에도 온프레미스에서 계속 쓰면 Storage Gateway. 함께 쓰기도 한다.
- **DataSync와 Transfer Family**: 내가 관리하는 저장소 사이의 복사와, 외부인이 표준 프로토콜로 접속하는 창구의 차이.
- **DataSync와 DMS**: 파일은 DataSync, 데이터베이스는 DMS.
- **동종과 이기종 DB 이전**: 엔진이 같으면 스키마 변환 불필요, 다르면 필요.
- **캐시 볼륨과 저장 볼륨**: 원본이 S3면 캐시, 로컬이면 저장.
- **Snowball Edge와 Data Transfer Terminal**: 앞은 AWS 장치를 받아 담아 보내고, 뒤는 내 저장 장치를 지정 시설로 들고 간다.

## ④ 꼭 필요한 수치
- 전송 시간 어림: 데이터(비트) ÷ 회선 속도(bps). 예: 100 TB를 100 Mbps로 보내면 약 93일(회선 100% 사용 가정, 직접 계산). 기한을 넘으면 오프라인을 검토한다.
- Snowball Edge 신규 고객 제공 종료(2025-11-07, [발표](https://aws.amazon.com/about-aws/whats-new/2025/10/aws-service-availability/)), Snow 장치 전체 신규 주문 불가. [공지](https://docs.aws.amazon.com/snowball/latest/developer-guide/snowball-edge-availability-change.html) · [Data Transfer Terminal](https://aws.amazon.com/data-transfer-terminal/)
- FSx File Gateway는 2024-10-28부터 신규 고객 불가. [이력](https://docs.aws.amazon.com/filegateway/latest/filefsxw/DocumentHistory.html)
- DataSync 에이전트: 온프레미스와 오갈 때 필요, 같은 계정의 AWS 저장소끼리는 불필요. [문서](https://docs.aws.amazon.com/datasync/latest/userguide/do-i-need-datasync-agent.html)
- DataSync 재실행: 기본값은 바뀐 데이터와 메타데이터만 전송. "모두 전송"으로 바꿀 수 있다. [문서](https://docs.aws.amazon.com/datasync/latest/userguide/configure-metadata.html)
- 근거: [DataSync](https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html) · [DataSync FAQ](https://aws.amazon.com/datasync/faqs/) · [Volume Gateway](https://docs.aws.amazon.com/storagegateway/latest/vgw/WhatIsStorageGateway.html) · [S3 File Gateway](https://docs.aws.amazon.com/filegateway/latest/files3/file-gateway-concepts.html) · [Transfer Family](https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html) · [DMS](https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html) · [MGN](https://aws.amazon.com/application-migration-service/)

## ⑤ 빼도 되는 것
Snow 장치별 용량·사양, DMS 복제 인스턴스 크기, DMS Fleet Advisor(2026-05-20 지원 종료됨), FSx File Gateway 상세, DataSync 작업 모드, AS2 상세, Application Discovery Service(이름만. 2025-11-07부터 신규 고객 불가, 2027년 초 종료 예정), 터미널 예약 절차.

## ⑥ 실습 아이디어
같은 계정의 S3 버킷 두 개를 DataSync 작업으로 복사하고, 파일 하나를 바꿔 재실행해 무엇이 전송되는지 본다.

## ⑦ 미확인
- Snow Family는 시험 대상 목록에 남아 있다. 실제 시험이 신규 제공 종료를 어떻게 다루는지는 확인하지 못했다. 본문에는 "시험 지식"과 "현행 상태"를 나눠 적기를 권장.
- MGN의 새 이름이 시험에 반영됐는지 미확인(대상 목록은 옛 이름).
- Application Discovery Service의 정확한 종료일: [문서](https://docs.aws.amazon.com/migrationhub/latest/ug/migrationhub-availability-change.html)는 2027-03-31, [AWS 블로그](https://aws.amazon.com/blogs/migration-and-modernization/moving-from-aws-migration-hub-and-aws-application-discovery-service-to-aws-transform/)는 2027-01-31로 서로 다르다.

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거)
- Fleet Advisor "지원 종료 예고" → 이미 종료됨. https://docs.aws.amazon.com/dms/latest/userguide/dms_fleet.advisor-end-of-support.html
- Application Discovery Service에 신규 고객 불가와 종료 예정 추가. https://aws.amazon.com/about-aws/whats-new/2025/10/aws-service-availability/ · https://docs.aws.amazon.com/migrationhub/latest/ug/migrationhub-availability-change.html
- Snowball Edge 신규 제공 종료일(2025-11-07) 추가. https://aws.amazon.com/about-aws/whats-new/2025/10/aws-service-availability/
- 미확인 "DataSync 변경분만 전송" → 확인됨(기본값 CHANGED). 수치 절로 옮김. https://docs.aws.amazon.com/datasync/latest/userguide/configure-metadata.html

확인하지 못한 것: ⑦의 세 항목(시험 반영 여부 둘, Application Discovery Service 종료일).

### 보충 (2027-01-02)
- 대상 서비스 목록의 VMware Cloud on AWS를 ②에 추가하고 판매 상태를 확인. 둘 중 하나를 고르는 문제는 만들지 않는 편이 안전하다(판단).
