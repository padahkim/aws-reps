# 섹션 10 느슨한 결합: 시험 핵심 조사

과제: 2.1(느슨한 결합, 큐·게시/구독, 워크플로 조율), 3.2(독립적으로 확장되게 분리). 확인일 2027-01-01.
출제 빈도는 공식 수치가 없다. 아래 선정은 시험 가이드의 과제와 대상 서비스 목록을 기준으로 한 판단이다.

## ① 핵심 개념
- **느슨한 결합**: 서비스끼리 직접 호출하지 않고 사이에 중개자를 둬, 한쪽이 느리거나 죽어도 다른 쪽이 계속 일하게 하는 설계.
- **Amazon SQS**: 메시지를 쌓아 두는 큐. 받는 쪽(소비자)이 자기 속도로 꺼내 가고, 처리 후 삭제한다.
- **가시성 타임아웃**: 한 소비자가 꺼낸 메시지를 다른 소비자에게 잠시 숨기는 시간. 그 안에 삭제하지 않으면 다시 나타난다.
- **배달 못한 편지 대기열(DLQ)**: 정해진 횟수(`maxReceiveCount`)만큼 받아도 처리되지 않은 메시지를 따로 옮겨 두는 큐.
- **Amazon SNS**: 주제(Topic)에 한 번 게시하면 모든 구독자에게 밀어 보내는 게시/구독 서비스. 기본적으로 메시지를 보관하지 않는다. 예외로 FIFO 주제는 보관 정책을 켜면 1~365일 보관했다가 다시 보낼 수 있다([문서](https://docs.aws.amazon.com/sns/latest/dg/message-archiving-and-replay-topic-owner.html)).
- **Amazon EventBridge**: 이벤트 내용을 규칙과 대조해 맞는 대상으로 보내는 이벤트 버스. AWS 서비스와 외부 SaaS 이벤트를 받는다.
- **AWS Step Functions**: 여러 단계의 순서, 분기, 재시도를 상태 머신으로 관리하는 워크플로 서비스.
- **Amazon MQ**: ActiveMQ·RabbitMQ를 AWS가 운영해 주는 메시지 브로커. 표준 프로토콜을 쓰는 기존 앱용이다.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 요청이 몰려도 잃지 않고 처리 서버가 천천히 소화 | SQS 표준 큐 + 인스턴스당 밀린 메시지 수(큐 길이 ÷ 실행 중 인스턴스 수) 기준 자동 확장 |
| 순서를 지키고 중복이 없어야 함 | SQS FIFO 큐(순서는 같은 메시지 그룹 안에서 보장) |
| 메시지 하나를 여러 시스템이 각자 처리 | SNS → 시스템별 SQS 큐(팬아웃) |
| 이메일·SMS·모바일 푸시 알림 | SNS |
| AWS 서비스 상태 변화나 SaaS 이벤트를 내용별로 라우팅 | EventBridge 규칙 |
| 정해진 시각이나 주기로 실행 | EventBridge Scheduler |
| 여러 단계, 분기, 재시도, 사람 승인 대기 | Step Functions Standard |
| 5분 안에 끝나는 처리를 대량으로 실행, 중복 실행돼도 안전 | Step Functions Express |
| JMS·AMQP·MQTT를 쓰는 기존 앱을 코드 수정 없이 이전 | Amazon MQ |
| 계속 실패하는 메시지를 격리해 분석 | DLQ |
| 같은 메시지가 처리 도중 다시 처리됨 | 가시성 타임아웃을 처리 시간보다 길게 |
| 빈 응답이 많아 SQS 요청 비용이 큼 | 롱 폴링 |

## ③ 헷갈리는 짝
- **SQS / SNS**: 꺼내 감(pull)·보관함 / 밀어 줌(push)·기본은 보관 안 함(FIFO 주제의 보관 정책은 예외). 둘을 합친 것이 팬아웃이다.
- **SNS / EventBridge**: 단순 대량 전파와 사람에게 알림 / AWS·SaaS 이벤트를 내용으로 골라 라우팅. SNS도 구독 필터로 일부만 받을 수 있다. 규칙을 쓰는 EventBridge 버스(기본 버스·Classic)는 순서를 보장하지 않는다. 2026-09에 나온 새 사용자 지정 버스는 이벤트 그룹 안에서 순서 전달을 지원하므로, "순서가 필요하니 EventBridge는 오답"만으로 갈리는 문제는 만들지 않는다.
- **EventBridge / Step Functions**: 이벤트를 전달하고 끝 / 여러 단계의 진행 상태를 끝까지 관리.
- **표준 큐 / FIFO 큐**: 거의 무제한 처리량·최소 1회 전달·순서는 최선 노력 / 메시지 그룹 안 순서 보장·정확히 1회 처리·처리량 제한. FIFO는 5분 안에 다시 보낸 같은 메시지를 걸러 주지만, 가시성 타임아웃 안에 삭제하지 않은 메시지는 FIFO에서도 다시 나타난다.
- **Step Functions Standard / Express**: 최대 1년·정확히 1회 실행·결제처럼 중복되면 안 되는 작업·콜백(승인 대기) 지원 / 최대 5분·비동기는 최소 1회(동기는 최대 1회) 실행·대량 처리·콜백 미지원.
- **SQS / Amazon MQ**: 새로 만드는 앱 / 표준 프로토콜에 묶인 기존 앱.
- **SQS / Kinesis**: 작업을 나눠 처리하고 삭제 / 여러 소비자 앱이 같은 데이터를 각자 읽고 다시 읽음. 상세는 섹션 20.

## ④ 꼭 필요한 수치
| 항목 | 값 | 근거 |
|---|---|---|
| SQS 보존 기간 | 기본 4일, 최대 14일 | [메시지 할당량](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html) |
| 가시성 타임아웃 | 기본 30초, 최대 12시간 | 위와 같음 |
| SQS 메시지 크기 | 최대 1MiB. 더 크면 S3에 두고 참조 전달 | 위와 같음, [2025-08 발표](https://aws.amazon.com/about-aws/whats-new/2025/08/amazon-sqs-max-payload-size-1mib/) |
| FIFO 기본 처리량 | 초당 300건, 배치 3,000건. 고처리량 모드는 더 높음 | 위와 같음 |
| 롱 폴링 | 최대 20초 | [SQS·SNS·EventBridge 비교](https://docs.aws.amazon.com/decision-guides/latest/decision-guides/sns-or-sqs-or-eventbridge.html) |
| Step Functions | Standard 최대 1년 / Express 최대 5분 | [워크플로 유형](https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html) |

그 밖의 근거: [DLQ](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html) · [FIFO](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html) · [SNS 팬아웃](https://docs.aws.amazon.com/sns/latest/dg/welcome.html) · [Scheduler](https://docs.aws.amazon.com/eventbridge/latest/userguide/using-eventbridge-scheduler.html) · [FIFO 중복 제거](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html) · [큐 기준 자동 확장](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html) · [SNS 필터](https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html) · [EventBridge 버스 비교](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-what-is.html) · [AppFlow](https://docs.aws.amazon.com/appflow/latest/userguide/what-is-appflow.html) · [MQ와 SQS 비교](https://aws.amazon.com/compare/mq-and-sqs/)

주의: `docs/VERIFIED_FACTS.md` 209행은 SQS 최대 크기를 256KB로 적고 있다. 현재 공식 값은 1MiB다.

## ⑤ 빼도 되는 것
메시지 그룹 ID 설계, 공정 큐, 지연 큐 세부, FIFO 고처리량의 리전별 수치, SNS 필터 문법, EventBridge Pipes·스키마 레지스트리, ASL 문법, MQ 브로커 튜닝. AppFlow는 대상 목록에 있으므로 "SaaS와 AWS 간 데이터 이동" 한 줄이면 된다.

## ⑥ 실습 아이디어
주문 1건을 SNS → SQS 2개로 퍼뜨리고, 한쪽 소비자를 일부러 실패시켜 메시지가 DLQ로 가는 것을 본다.

## ⑦ 미확인
- 시험이 SQS 크기를 새 값(1MiB)으로 묻는지, 옛 값(256KB)으로 묻는지. 크기 숫자를 정답 근거로 삼는 문제는 피하는 편이 안전하다.
- 시험이 2026-09의 새 EventBridge 사용자 지정 버스(순서 전달·보존 지원)를 언제 반영하는지.

## 검수 기록 (2027-01-01)
고친 것
- EventBridge 순서: "순서를 보장하지 않는다" → 규칙을 쓰는 버스(기본·Classic)에만 해당. 새 사용자 지정 버스는 이벤트 그룹 안 순서를 지원. [비교](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-what-is.html), [2026-09 발표](https://aws.amazon.com/about-aws/whats-new/2026/09/eventbridge-relaunches-custom-event-buses/)
- FIFO: "순서 보장·정확히 1회" → 순서는 메시지 그룹 단위, 중복 제거는 5분 안의 재전송, 삭제하지 않으면 다시 나타남. [전달 방식](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-understanding-logic.html), [중복 제거](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html), [가시성 타임아웃](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)
- Step Functions: 표의 "짧은 처리" → "5분 안에 끝나는 처리". 짝 목록에 없던 Standard / Express 차이 추가. [워크플로 유형](https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html)
- 자동 확장: "큐 길이 기준" → "인스턴스당 밀린 메시지 수 기준". 큐 길이만 보면 필요보다 많이 늘릴 수 있다. [문서](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html)
- SNS / EventBridge: SNS도 구독 필터로 골라 받을 수 있음을 추가. [문서](https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html)
- 미확인에서 해제: AppFlow(SaaS와 AWS 간 데이터 교환, [문서](https://docs.aws.amazon.com/appflow/latest/userguide/what-is-appflow.html)), 사람 승인 대기 = Standard(콜백은 Standard만 지원, [문서](https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html))

확인하지 못한 것: 시험의 반영 시점 2건(⑦).

### 보충 (2027-01-02)
- SNS "보관하지 않는다" → 기본 동작으로 한정하고 FIFO 주제의 보관·재전송 예외를 추가. 문제에서는 "표준 주제"라고 밝히거나 보관 여부만으로 SNS를 탈락시키지 않는다. [문서](https://docs.aws.amazon.com/sns/latest/dg/message-archiving-and-replay-topic-owner.html)
