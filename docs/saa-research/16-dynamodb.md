# 섹션 16 · DynamoDB와 목적별 DB

관련 과제 3.3 · 4.3. 가이드가 직접 언급: 용량 단위, 관계형과 비관계형 비교, 서버리스, 인메모리, DynamoDB와 RDS의 비용 비교. 대상 서비스 목록에 DynamoDB, DocumentDB, Keyspaces, Neptune이 있다. 확인일 2027-01-01.

## ① 핵심 개념

1. **DynamoDB**: 서버를 관리하지 않는 키-값 NoSQL DB. 규모가 커져도 대부분 한 자릿수 밀리초로 응답한다.
2. **파티션 키와 정렬 키**: 데이터를 나누고 찾는 기준. 키로 조회하는 방식이 정해져 있을 때 잘 맞는다.
3. **용량 모드**: 온디맨드는 요청한 만큼, 프로비저닝은 미리 정한 초당 읽기·쓰기 용량만큼 낸다.
4. **DAX**: DynamoDB 전용 메모리 캐시. 반복 읽기를 마이크로초로 줄이고, API가 호환되어 코드 변경이 적다.
5. **글로벌 테이블**: 여러 리전의 복제본 모두에서 읽고 쓸 수 있는(다중 활성) 테이블.
6. **특정 시점 복구(PITR)와 TTL**: 앞은 실수로 지운 데이터를 과거 시점의 새 테이블로 되살린다. 뒤는 만료된 항목을 자동으로 지운다.
7. **목적별 DB**: 데이터 모양에 맞춰 고르는 DB. 문서는 DocumentDB, 관계망은 Neptune, Cassandra는 Keyspaces.

## ② 이런 요구면 이 선택

| 요구 | 선택 |
|---|---|
| 키로 조회, 큰 규모, 서버 관리 없음 | DynamoDB |
| 조인과 복잡한 SQL이 필요한 업무 데이터 | RDS 또는 Aurora (섹션 6) |
| 트래픽을 예측할 수 없거나 새 서비스 | DynamoDB 온디맨드 |
| 꾸준하고 예측 가능, 비용을 낮추고 싶다 | 프로비저닝 + Auto Scaling, 장기 약정이면 예약 용량 |
| DynamoDB 읽기를 마이크로초로, 인기 항목에 읽기 집중 | DAX |
| 여러 리전에서 로컬로 읽고 쓰기 | 글로벌 테이블(기본 모드 MREC) |
| 위 조건에 더해 다른 리전에서도 항상 최신 값을 읽거나, 리전 장애 때 데이터 손실이 없어야 함(RPO 0) | 글로벌 테이블의 MRSC 모드 |
| 세션처럼 시간이 지나면 지울 데이터 | TTL |
| 거의 안 읽고 저장 비용이 대부분인 테이블 | Standard-IA 테이블 클래스 |
| MongoDB 앱 이전 | DocumentDB |
| 친구의 친구, 사기 탐지, 추천처럼 관계를 따라감 | Neptune |
| Cassandra 앱 이전 | Keyspaces |

## ③ 헷갈리는 짝

- **DAX / ElastiCache**: DynamoDB 전용, 기존 API 유지 / 여러 DB에 쓰는 범용, 캐시 조회 코드를 직접 작성.
- **글로벌 테이블 / Aurora Global Database**: 모든 리전에서 쓰기, NoSQL / 쓰기는 주 리전이 처리, 관계형.
- **MREC / MRSC(글로벌 테이블의 일관성 모드)**: 기본값, 비동기 복제, 빠른 쓰기, 같은 항목을 동시에 고치면 마지막 쓰기가 남음 / 다른 리전 1곳 이상에 복제한 뒤 쓰기 완료, 리전 간 강력한 일관성 읽기 가능, 대신 쓰기와 강력한 읽기가 느림.
- **온디맨드 / 프로비저닝**: 쓴 만큼 / 정한 만큼(안 써도 과금).
- **DynamoDB / DocumentDB**: 둘 다 JSON 형태를 담지만, MongoDB 호환이 조건이면 DocumentDB.
- **최종적 일관성 / 강력한 일관성**: 잠깐 옛 값이 보일 수 있음, 비용 절반 / 최신 값 보장(MREC 글로벌 테이블에서는 다른 리전의 최신 쓰기까지 보장하지 않음). DAX는 강력한 일관성이 필요한 앱에 맞지 않는다.

## ④ 꼭 필요한 수치

| 사실 | 값 | 공식 URL |
|---|---|---|
| 항목 최대 크기 | 400KB | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Constraints.html |
| 읽기 용량 단위 1 | 4KB까지 초당 강력한 일관성 1회 또는 최종적 일관성 2회 | 위와 같음 |
| 쓰기 용량 단위 1 | 1KB까지 초당 1회 | 위와 같음 |
| 온디맨드가 더 싼 기준 | 프로비저닝 용량의 평균 사용률이 35% 미만 | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/CostOptimization_TableCapacityMode.html |
| PITR | 1~35일, 초 단위 | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Point-in-time-recovery.html |
| TTL 삭제 시점 | 만료 후 보통 며칠 이내, 만료가 일어난 리전에서는 쓰기 용량 미사용. MREC 글로벌 테이블은 삭제가 복제되는 다른 리전마다 복제 쓰기 용량을 쓰고 요금이 붙음 | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html |
| 글로벌 테이블 SLA | 99.999% | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html |

그 밖의 근거: [용량 모드](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html) · [용량 모드 비용 비교](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/CostOptimization_TableCapacityMode.html) · [예약 용량](https://aws.amazon.com/dynamodb/features/) · [DAX](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html) · [테이블 클래스](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.TableClasses.html) · [DocumentDB와 Neptune](https://aws.amazon.com/compare/documentdb-and-neptune/) · [Keyspaces](https://docs.aws.amazon.com/keyspaces/latest/devguide/what-is-keyspaces.html)

**제작 시 주의**: 글로벌 테이블의 기본은 비동기 복제(최종적 일관성)지만, 지금은 리전 간 강력한 일관성 모드(MRSC)도 있다. MRSC는 정확히 3개 리전을 쓰며, 복제본 3개 또는 복제본 2개와 증인(witness, 읽고 쓸 수 없는 보조) 1개로 구성한다. "항상 최종적 일관성"이라고 쓰지 않는다.

## ⑤ 빼도 되는 것

용량 단위 계산 연습, 트랜잭션·배치 한도, LSI·GSI 설계 상세, 조건식 문법, DAX 노드 구성(개발자 시험인 DVA에서 더 깊게 다룸). Streams는 "변경 내용을 Lambda로 흘려보낸다" 한 줄이면 된다. Timestream과 MemoryDB는 대상 서비스 목록에 없다. QLDB도 목록에 없다.

## ⑥ 실습 아이디어

온디맨드 테이블에 항목 몇 개를 넣고 PITR을 켠 뒤, 하나를 지우고 지우기 전 시점의 새 테이블로 복원한다.

## ⑦ 미확인

- 가이드 4.3이 예로 든 시계열 형식에 대응할 서비스. 목록에 시계열 DB가 없고, Timestream for LiveAnalytics는 2025-06-20부터 [신규 고객을 받지 않는다](https://docs.aws.amazon.com/timestream/latest/developerguide/AmazonTimestreamForLiveAnalytics-availability-change.html). 용어만 언급하는 것을 제안.

## 검수 기록 (2027-01-01)

고친 것(전 → 후, 근거):
- 글로벌 테이블 한 가지로만 안내 → MREC(기본)와 MRSC를 고르는 행과 비교를 추가. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html
- "강력한 일관성: 최신 값 보장" → MREC 글로벌 테이블에서는 다른 리전의 쓰기까지 보장하지 않는다는 조건 추가. 위 문서
- "MRSC, 3개 리전" → 정확히 3개 리전, 복제본 3개 또는 복제본 2개 + 증인 1개. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-global-table-design.html
- 비용이 뒤집히는 사용률 미확인 → 평균 사용률 35% 미만이면 온디맨드가 더 싸다. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/CostOptimization_TableCapacityMode.html

확인하지 못한 것: ⑦에 적은 것 외에는 없음.

### 보충 (2027-01-02)
- TTL "쓰기 용량 미사용" → 만료가 일어난 리전으로 한정하고 글로벌 테이블의 복제 삭제 요금을 추가. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
