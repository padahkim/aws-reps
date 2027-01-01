# 섹션 20 · 데이터 수집과 분석

관련 과제 3.2(EMR) · 3.5. 가이드가 직접 언급: Athena, Lake Formation, Quick, Glue, Kinesis, EMR, .csv를 .parquet로 변환, 데이터 레이크 보안. 용도 구분이 목표다. 확인일 2027-01-01.

## ① 핵심 개념

전체 흐름: **수집**(Kinesis, Firehose) → **저장**(S3) → **정리·변환**(Glue) → **분석**(Athena, Redshift, EMR) → **시각화**(Quick). 권한은 Lake Formation이 관리한다.

1. **데이터 레이크**: 여러 형식의 원본 데이터를 S3 한곳에 모아 두고 여러 도구로 분석하는 저장소.
2. **Kinesis Data Streams**: 실시간 데이터를 보관하는 통로. 순서는 샤드 안에서 지켜지므로, 순서가 필요한 데이터는 같은 파티션 키로 보낸다. 여러 소비자가 같은 데이터를 읽고, 보존 기간 안에서 다시 읽을 수 있다.
3. **Amazon Data Firehose**: 스트리밍 데이터를 S3, Redshift, OpenSearch 등으로 배달하는 서비스. 소비자 코드를 짤 필요가 없다.
4. **AWS Glue**: 서버리스 ETL(추출·변환·적재). 크롤러가 데이터 구조를 알아내 Data Catalog(데이터 목록)에 등록한다.
5. **Athena**: S3 파일을 옮기지 않고 SQL로 조회하는 서버리스 서비스. 기본 요금은 스캔한 데이터양 기준이다.
6. **Redshift**: 대량 데이터를 복잡한 SQL로 반복 분석하는 데이터 웨어하우스(분석 전용 DB).
7. **EMR**: Spark, Hadoop 같은 오픈소스 빅데이터 도구를 돌리는 관리형 클러스터.
8. **Lake Formation / AWS Quick**: 앞은 데이터 레이크의 세밀한 접근 권한, 뒤는 대시보드(QuickSight → Amazon Quick → 2026-11부터 AWS Quick, 대시보드 기능명은 Quick Sight). 시험 가이드 표기는 아직 Amazon Quick이다.

## ② 이런 요구면 이 선택

| 요구 | 선택 |
|---|---|
| 실시간 처리, 순서 유지, 여러 소비자, 다시 읽기 | Kinesis Data Streams |
| 생산자가 보낸 스트리밍 데이터를 소비자 코드 없이 S3, Redshift, OpenSearch에 적재 | Amazon Data Firehose |
| 기존 Kafka 앱을 그대로 옮김 | Amazon MSK (관리형 Kafka) |
| 흐르는 데이터를 실시간으로 집계·분석 | Managed Service for Apache Flink |
| S3 로그를 가끔 SQL로 조회, 서버 관리 없음 | Athena |
| 복잡한 조인, 많은 사용자의 반복 보고서 | Redshift |
| Redshift에서 S3 데이터를 적재하지 않고 조회 | Redshift Spectrum |
| CSV를 Parquet로 변환, 데이터 목록 자동 생성 | Glue |
| Spark·Hadoop 코드를 쓰고 클러스터를 직접 제어 | EMR |
| 열·행 단위로 데이터 레이크 접근 제한 | Lake Formation |
| 대시보드로 시각화 | AWS Quick(가이드 표기 Amazon Quick) |
| Athena 비용 절감 | 열 기반 형식(Parquet, ORC) + 압축 + 파티션(날짜 등으로 나누기) |

## ③ 헷갈리는 짝

- **Data Streams / Firehose**: 보관하고 직접 소비, 다시 읽기 가능 / 목적지로 배달, 보통 모았다가 전달.
- **Kinesis / SQS**: 같은 데이터를 여러 소비자 앱이 쓰고 다시 읽음 / 다른 앱 하나가 메시지를 처리하고 삭제(섹션 10). [공식 비교](https://aws.amazon.com/kinesis/data-streams/faqs/)
- **Athena / Redshift**: 가끔 하는 즉석 조회 / 계속 쓰는 웨어하우스.
- **Glue / EMR**: 서버리스 ETL / 도구와 클러스터를 세밀하게 제어.
- **Glue Data Catalog / Lake Formation**: 무슨 데이터가 어디 있는지 / 누가 어디까지 볼 수 있는지.

## ④ 꼭 필요한 수치

| 사실 | 값 | 공식 URL |
|---|---|---|
| 샤드(스트림의 처리 단위) 1개 | 쓰기 1MB/초 또는 1,000건/초, 읽기 2MB/초 | https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html |
| Data Streams 보존 | 최소 24시간(기본), 최대 365일 | 위와 같음 · https://docs.aws.amazon.com/streams/latest/dev/kinesis-extended-retention.html |
| Firehose의 S3 버퍼 | 1~128MB 또는 0~900초, 먼저 찬 쪽에 전달. Parquet 변환이나 동적 파티셔닝을 켜면 64~128MB | https://aws.amazon.com/firehose/faqs/ |

샤드 수치는 "부족하면 샤드를 늘리거나 온디맨드 모드" 판단에만 쓴다.

그 밖의 근거: [분석 서비스 고르기](https://docs.aws.amazon.com/decision-guides/latest/decision-guides/analytics-on-aws-how-to-choose.html) · [Athena FAQ](https://aws.amazon.com/athena/faqs/) · [Kinesis와 MSK](https://aws.amazon.com/compare/kinesis-and-msk/) · [Firehose](https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html) · [Firehose 형식 변환](https://docs.aws.amazon.com/firehose/latest/dev/record-format-conversion.html) · [Glue](https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html) · [Lake Formation](https://docs.aws.amazon.com/lake-formation/latest/dg/what-is-lake-formation.html) · [Spectrum](https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html)

**제작 시 주의**
- Firehose는 버퍼 0초 설정이 생겨 "최소 60초 지연"은 옛 설명이다.
- Firehose 자체 변환은 JSON → Parquet/ORC다. CSV는 Lambda로 먼저 JSON으로 바꿔야 한다.
- 옛 이름: Kinesis Data Firehose → Amazon Data Firehose, Kinesis Data Analytics → Managed Service for Apache Flink, Amazon Quick → AWS Quick. 병기를 권한다.
- Kinesis Data Streams에도 큐 소비와 S3 직접 전달이 새로 생겼다(온디맨드 모드). ③의 구분은 기본 용도 기준이며, 시험 반영 여부는 미확인이다. S3 직접 전달은 원본 형식 그대로 보내므로, "이미 Data Streams에 있는 데이터를 S3에 저장"만 조건으로 걸면 Firehose와 답이 둘이 된다. 변환이나 OpenSearch 전달 같은 조건을 함께 준다.

## ⑤ 빼도 되는 것

샤드 분할·병합, KCL, 향상된 팬아웃, Redshift 분산·정렬 키, EMR 노드 구성, Glue 작업 코드, Flink 문법. 한 줄이면 충분: OpenSearch Service(검색·로그 분석), Data Exchange(다른 조직의 데이터를 구독·공유. 2027-01-15 이후 [신규 구독자를 받지 않고](https://docs.aws.amazon.com/data-exchange/latest/userguide/what-is.html) 2028-02-28 종료), Kinesis Video Streams(영상 수집). Data Pipeline은 목록에 있지만 [신규 고객을 받지 않는다](https://docs.aws.amazon.com/datapipeline/latest/DeveloperGuide/what-is-datapipeline.html).

## ⑥ 실습 아이디어

S3에 작은 CSV를 올려 Athena로 조회하고, Parquet로 바꾼 뒤 같은 쿼리의 스캔량을 비교한다. 새 작업 그룹은 지원 리전에서 미리 보기인 DuckDB 엔진이 기본이므로, Athena 엔진 버전 3을 골라 진행한다([FAQ](https://aws.amazon.com/athena/faqs/)).

## ⑦ 미확인

- 시험 문항이 옛 이름과 새 이름 중 무엇을 쓰는지. 가이드에는 "Amazon Kinesis"와 "Amazon Quick"으로만 적혀 있다.
- Kinesis Data Streams의 큐 소비와 S3 직접 전달이 시험에 언제 반영되는지.

## 검수 기록 (2027-01-01)

고친 것(전 → 후, 근거):
- 대시보드 서비스의 현재 이름 Amazon Quick → AWS Quick(가이드 표기 병기). https://aws.amazon.com/about-aws/whats-new/2026/11/amazon-quick-aws-quick/
- "데이터를 순서대로 보관" → 순서는 샤드(같은 파티션 키) 안에서만 지켜짐. https://aws.amazon.com/kinesis/data-streams/faqs/
- Firehose 행 "가장 적은 운영 부담으로 S3나 Redshift" → "생산자가 보낸 데이터를 소비자 코드 없이 S3, Redshift, OpenSearch에". Data Streams의 S3 직접 전달이 생겨 답이 둘이 될 수 있다. https://aws.amazon.com/about-aws/whats-new/2026/08/kinesis/data-delivery-general-purpose-s3-buckets/ · https://aws.amazon.com/kinesis/data-streams/faqs/
- Firehose 버퍼 1~128MB만 적음 → Parquet 변환이나 동적 파티셔닝이면 64~128MB 추가. https://aws.amazon.com/firehose/faqs/
- Kinesis와 SQS 공식 비교를 찾아 ③을 맞추고 링크 추가. https://aws.amazon.com/kinesis/data-streams/faqs/
- Data Exchange 설명과 종료 일정 추가, OpenSearch 설명 확인. https://docs.aws.amazon.com/data-exchange/latest/userguide/what-is.html · https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html
- 실습에 Athena 엔진 버전 3 조건 추가. https://aws.amazon.com/athena/faqs/

확인하지 못한 것: ⑦에 적은 것 외에는 없음. Kinesis Video Streams의 한 줄 설명은 비교 페이지에서 "Video streams" 용도로만 확인했다.
