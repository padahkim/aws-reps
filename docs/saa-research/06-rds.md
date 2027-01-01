# 섹션 6 · RDS · Aurora · ElastiCache

관련 과제 2.1 · 2.2 · 3.3 · 4.3. 가이드가 직접 언급: 읽기 전용 복제본, RDS Proxy, 캐싱 전략, 서버리스 DB, 백업 보존 정책. 확인일 2027-01-01.

## ① 핵심 개념

1. **RDS**: MySQL·PostgreSQL 같은 관계형 DB의 서버 운영(백업, 장애 조치 등)을 AWS가 맡는 서비스.
2. **다중 AZ(Multi-AZ) DB 인스턴스**: 다른 가용 영역(AZ, 한 리전 안의 분리된 데이터센터 묶음)에 동기 복제한 대기본 1개. 장애 대비용이며 읽기는 못 받는다.
3. **읽기 전용 복제본(Read Replica)**: 비동기로 복제한 읽기용 사본. 읽기 부하를 나누고, 다른 리전에도 둘 수 있으며, 독립 DB로 승격할 수 있다.
4. **Aurora**: MySQL·PostgreSQL 호환 DB. 컴퓨팅과 저장소가 나뉘고, 데이터는 3개 AZ에 자동 복제된다. 복제본이 읽기와 장애 조치를 겸한다.
5. **Aurora Serverless / Global Database**: 앞은 부하에 따라 용량이 자동 조절된다. 뒤는 주 리전에서 쓰고 다른 리전은 읽기와 재해 복구를 맡는다.
6. **RDS Proxy**: 앱과 DB 사이에서 연결을 모아 재사용(연결 풀)하는 중계 계층.
7. **ElastiCache**: 자주 읽는 결과를 메모리에 두는 캐시. 엔진은 Valkey, Redis OSS, Memcached.
8. **자동 백업과 암호화**: 보존 기간 안의 원하는 시점으로 복원하면 새 DB가 생긴다. 저장 암호화는 KMS 키를 쓰며 기존 DB에서 켤 수 없다.

## ② 이런 요구면 이 선택

| 요구 | 선택 |
|---|---|
| AZ 장애에도 자동으로 계속 동작 | 다중 AZ |
| 읽기가 많아 주 DB가 느리다, 보고서 쿼리를 떼어 내고 싶다 | 읽기 전용 복제본 |
| 장애 조치와 읽기 분산을 한 구성으로 (RDS) | 다중 AZ DB 클러스터(읽기 가능한 대기본 2개) |
| 같은 데이터를 반복해서 읽는다 | ElastiCache (앱 코드가 캐시를 먼저 조회해야 함) |
| Lambda 등이 연결을 너무 많이 연다, 장애 조치 때 연결을 유지하고 싶다 | RDS Proxy |
| 사용량이 들쭉날쭉하거나 예측이 안 되는 관계형 DB | Aurora Serverless |
| 전 세계에서 빠른 읽기 + 리전 장애 대비 (관계형) | Aurora Global Database |
| DB 서버의 OS 관리자 권한이 필요 | RDS Custom (Oracle용은 종료 절차 중, SQL Server) |
| 쓰기 위주라 복제본으로 안 풀리고, 빠르고 일정한 디스크 I/O가 필요 (RDS) | Provisioned IOPS 스토리지 |
| 저장 공간이 언제 찰지 예측하기 어렵다 (RDS) | 스토리지 자동 확장. 상한(최대 스토리지 임계값)을 정해 둔다. 늘기만 하고 줄지는 않는다 |
| 새 DB 엔진: 동시 쓰기가 잦고 쿼리가 복잡 / 읽기 위주의 단순한 앱 | PostgreSQL / MySQL (AWS의 일반 비교 기준) |
| 암호화 안 된 RDS DB 인스턴스를 암호화 | 암호화한 새 DB로 교체: 스냅샷 복원, 같은 리전의 암호화된 읽기 전용 복제본 승격, 블루/그린 배포 |
| 암호화 안 된 Aurora 클러스터를 암호화 | 스냅샷을 복원하며 KMS 키 지정, 또는 블루/그린 배포. 복제본 방식은 안 됨 |

## ③ 헷갈리는 짝

- **다중 AZ DB 인스턴스 / 읽기 전용 복제본**: 가용성 · 동기 · 읽기 불가 / 읽기 확장 · 비동기 · 읽기 가능. 함께 쓸 수 있다.
- **다중 AZ DB 인스턴스 / 다중 AZ DB 클러스터**: 대기본 1개, 동기 복제, 읽기 불가 / 2개, 반동기 복제(대기본 1개 이상이 받으면 커밋), 읽기 가능. 클러스터는 RDS의 MySQL·PostgreSQL용이며 Aurora와 다른 것이다.
- **Aurora 클러스터 엔드포인트 / 리더 엔드포인트**: 쓰기용 주 인스턴스 접속 주소 / 복제본에 나눠 연결하는 읽기 주소.
- **스토리지 자동 확장 / 읽기 전용 복제본**: 디스크 공간이 모자랄 때 / 읽기 처리 능력이 모자랄 때.
- **MySQL / PostgreSQL**: 이미 쓰는 엔진이 있으면 그 엔진(또는 호환되는 Aurora)을 유지하는 편이 앱 변경이 적다(추론). 엔진을 바꾸는 이전은 섹션 17.
- **Valkey·Redis OSS / Memcached**: 복제, 자동 장애 조치, 정렬된 집합(순위표) / 단순 캐시, 멀티스레드, 복제 없음.
- **지연 로딩 / 쓰기 동시 반영(write-through)**: 읽다가 없으면 채움, 오래된 값 가능 / DB에 쓸 때 캐시도 갱신, 안 읽는 데이터까지 쌓임. TTL(만료 시간)로 보완한다.

## ④ 꼭 필요한 수치

| 사실 | 값 | 공식 URL |
|---|---|---|
| 자동 백업 보존 | 0~35일, 0은 끔. 다중 AZ 클러스터는 1~35일 | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html |
| RDS 다중 AZ 인스턴스 장애 조치 | 보통 60~120초 | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html |
| RDS 다중 AZ 클러스터 장애 조치 | 보통 35초 미만 | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/multi-az-db-clusters-concepts-failover.html |
| Aurora 장애 조치(복제본 있음) | 보통 60초 미만, 흔히 30초 미만 | https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html |
| Aurora 복제본 | 클러스터당 최대 15개 | 위와 같음 |
| Aurora Global Database | 보조 리전 최대 10개, 복제 지연 보통 1초 미만 | https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html |
| Aurora Serverless | 0~384 ACU(용량 단위, 1 ACU = 메모리 약 2GiB), 0까지 축소 가능(엔진 버전에 따라 범위 다름) | https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.how-it-works.html |

그 밖의 근거: [스토리지 자동 확장](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html) · [MySQL과 PostgreSQL 비교](https://aws.amazon.com/compare/the-difference-between-mysql-vs-postgresql/) · [읽기 전용 복제본](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html) · [RDS Proxy](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html) · [RDS 암호화](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html) · [Aurora 암호화](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Overview.Encryption.html) · [RDS 스토리지](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html) · [다중 AZ 클러스터](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/multi-az-db-clusters-concepts.html) · [RDS Custom](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-custom.html) · [캐시 엔진 비교](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/SelectEngine.html) · [캐싱 전략](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html)

**제작 시 주의**: 암호화 안 된 RDS DB 인스턴스에서도 같은 리전이면 암호화된 읽기 전용 복제본을 만들 수 있다(다중 AZ DB 클러스터는 제외). Aurora는 다르다. 암호화 안 된 클러스터의 복제본은 암호화되지 않고, 스냅샷도 복사가 아니라 복원할 때 암호화한다. 2026-02-18 이후 새로 만든 Aurora 클러스터는 기본으로 암호화된다. RDS에서 "스냅샷을 복사해 복원하는 방법뿐"이라고 쓰면 현행 문서와 다르다.

## ⑤ 빼도 되는 것

파라미터·옵션 그룹, 인스턴스 클래스 목록, 승격 우선순위, Backtrack, Aurora I/O-Optimized 계산, Valkey 버전별 기능, 복제본의 복제본. 엔진 간 이전(DMS)은 섹션 17, DR 전략 전체는 섹션 8에서 다룬다.

## ⑥ 실습 아이디어

다중 AZ RDS를 장애 조치와 함께 재부팅해, 접속 주소는 그대로인데 AZ가 바뀌는 것을 본다. 콘솔의 AZ 표시는 몇 분 늦을 수 있으니 완료는 `failover completed` 이벤트로 확인한다(비용 발생, 끝나면 삭제).

## ⑦ 미확인

- MySQL과 PostgreSQL을 시험이 어떤 기준으로 묻는지는 공식 자료가 없다. ②의 기준은 AWS의 일반 비교이므로, 둘 중 하나가 유일한 정답인 문제는 만들지 않기를 권장.
- `docs/VERIFIED_FACTS.md`의 Aurora 저장소 상한 128TiB는 현행 [RDS 할당량 문서](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Limits.html)의 "엔진 버전에 따라 최대 256TiB"와 다르다. 갱신 여부 판단 필요.

## 검수 기록 (2027-01-01)

고친 것(전 → 후, 근거):
- 암호화 방법을 "DB" 하나로 묶음 → RDS 인스턴스와 Aurora 클러스터로 나눔. Aurora는 복제본으로 암호화할 수 없다. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html · https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Overview.Encryption.html
- "다중 AZ: 읽기 불가" → "다중 AZ DB 인스턴스: 읽기 불가". 클러스터는 읽기가 된다. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/multi-az-db-clusters-concepts.html
- 클러스터의 복제 방식과 엔진 조건 없음 → 반동기 복제, MySQL·PostgreSQL용을 추가. 위 문서 · https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RDS_Fea_Regions_DB-eng.Feature.MultiAZDBClusters.html
- 클러스터 장애 조치 시간 미확인 → 보통 35초 미만. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/multi-az-db-clusters-concepts-failover.html
- 빠진 핵심 추가: Provisioned IOPS(가이드 3.3이 직접 언급). https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html
- 실습: 콘솔 AZ 표시가 늦다는 점 추가. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html
- MySQL과 PostgreSQL 비교 문서를 찾아 ⑦에 반영.
- RDS Custom for Oracle: 현행 선택지로 적음 → 2026-03-31 종료 절차 발표를 표시. https://aws.amazon.com/about-aws/whats-new/2026/03/aws-service-availability/

확인하지 못한 것: ⑦에 적은 것 외에는 없음.

### 보충 (2027-01-02)
- 과제 4.1의 스토리지 자동 확장을 ②③에 추가. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html
- 과제 3.3·4.3의 엔진 선택을 ⑦에서 ②③으로 옮김. https://aws.amazon.com/compare/the-difference-between-mysql-vs-postgresql/
