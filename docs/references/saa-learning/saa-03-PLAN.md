# SAA 03 · CloudFormation 학습 경험 기획서

[자료 목록](README.md) · [스택 실습 구현](../../../content/labs/saa-13-stack/) · [제작 당시 결정](HANDOFF-ASTRA-2026-12-21.md)

> 2026-12-21 초안. 03은 세 번째 시제품을 뜻하며 강의에서는 섹션 13에 해당한다. 아래의 범위, 시간, 미결 사항, AWS 문서 확인 결과는 기획 당시 기록이다. 강의 쪽수는 원자료의 위치를 표시한다.

## 1. 한눈에 보기

| 항목 | 내용 |
|---|---|
| 제목 | **03 함께 지워진 구매 내역** |
| 사건 | 공연이 끝난 밤, 요금을 줄이려고 공연용 스택을 지웠다. 아침에 환불 창구가 말한다. “어젯밤까지 되던 구매 조회가 안 돼요.” |
| 내가 할 일 | 판매 서버는 지우고 구매 내역 DB는 지킨다 |
| 핵심 판단 | 스택을 지운 뒤에도 **계속 써야 하는 DB라면 `Retain`** 을 고른다. 조회할 곳이 없고 **나중에 되살릴 사본이면 충분하다면 `Snapshot`** 을 고른다 |
| 분량 | 8장면, 이동 칸 13개. 처음부터 요약까지 **약 5분 30초**, 그중 새 내용(1~6장)은 약 4분 20초. 선택 심화는 별도 1분 30초. 모두 실측 전 추정 |
| 시험 연결 | SAA-C03 과제 2.2 “인프라 무결성을 보장하기 위한 자동화 전략 결정” |

제목은 01 “사라진 티켓”, 02 “같은 주소, 다른 포스터”처럼 사건만 말하고 답은 말하지 않는다.

### 왜 이 사건인가

CloudFormation에서 한 편으로 만들 만한 후보를 견줬다.

| 후보 | 판단 | 배치 |
|---|---|---|
| **스택 삭제와 `DeletionPolicy`** | 템플릿·스택·리소스가 서로 다른 것임을 한 번에 보여 준다. 스택이 사라져도 리소스는 남을 수 있고, 파일을 고쳐도 스택은 그대로다. 결과가 눈에 보이고 조건에 따라 답이 갈린다 | **본편** |
| 같은 정책, 다른 조건 | “계속 조회”가 “사본만 보관”으로 바뀌면 답이 뒤집힌다 | **시험 연습** |
| 변경 세트와 `Replacement: True` | 시험에 쓸모가 크지만 “지울 때”가 아니라 “바꿀 때”의 판단이다. 본편에 넣으면 핵심이 둘이 된다 | **선택 심화** |
| 드리프트, 자동 롤백, 중첩 스택·StackSets | 각각 한 문장으로 구분되면 충분하다. 강의도 드리프트와 StackSets를 1쪽씩 다룬다 | **요약집 “더 알아 둘 것”** (회상 문제로 묻지 않음) |

### 01·02와 다른 점

| 수업 | 움직이는 것 | 학습자가 확인하는 것 |
|---|---|---|
| 01 RDS | 시간에 따라 복제되는 값 | 어느 DB가 지금 최신인가 |
| 02 CloudFront | 요청이 지나가는 길 | 어디서 답했나 |
| **03 CloudFormation** | **관리 테두리와 연결 고리** | **무엇이 스택에 묶여 있고, 묶음이 풀리면 무엇이 남나** |

## 2. 범위

| 강의 | 쪽 | 쓰는 곳 |
|---|---|---|
| 13-1 인프라를 코드로 관리하기 | p3~6 | 1·2장 |
| 13-2 템플릿과 스택 | p3~10 | 2장 |
| 13-4 리소스 속성, 삭제 시 보존 | p5 | 3~7장 |
| 13-7 스택 생성·업데이트·삭제 | p3~11 | 2·3·5·6장, 심화 |
| 13-8 중첩 스택, 여러 계정·리전 | p6 | 요약집 |
| 13-10 설정 변경 감지(Drift) | p5 | 요약집 |

쪽수는 `LECTURES.md`에서 가져왔다. 강의 PDF 본문은 이번에 열어 보지 않았다.

**제외**: 템플릿 문법 전체(13-3), 생성 완료 대기(13-5), 사용자 지정 리소스(13-6), 파라미터(13-9), 실전 템플릿(13-11). `LECTURES.md`에서 모두 “참고”로 분류된 강의다.

### 단순화 약속 (개념 노트 “이 모형의 단순화”에 그대로 싣는다)

- 시각, 걸린 시간, 리소스 ID는 가상 값이다.
- 템플릿은 두 리소스만 줄여 적었다. 실제로는 네트워크, 접속 계정, 디스크 크기 같은 속성이 더 필요하다.
- DB가 쓰는 네트워크와 보안 그룹은 스택 밖에 이미 있다고 가정한다. 같은 스택에 있으면 남긴 DB가 쓰고 있어 삭제가 막힐 수 있다.
- 이벤트는 핵심 줄만 보여 준다. 실제 콘솔에는 진행 중 이벤트가 더 있고 최신 줄이 위에 온다.
- DB는 Aurora 클러스터에 속하지 않은 RDS DB 하나다. 클러스터에 속한 DB는 기본 동작이 다르다.
- DB 자체의 삭제 방지 설정과 자동 백업 보존은 다루지 않는다.

## 3. 본편 장면표

| 장 | 직전 결과 | 지금 할 행동 | 화이트보드 변화 | 다음 질문 |
|---|---|---|---|---|
| **1 사건** 20초 | - | 읽고 되돌아가기 | 빈 스택 테두리, 지워진 서버와 DB, 조회 실패한 환불 창구. 남은 것은 “3장에서 확인”으로 가린다 | 스택을 지웠을 뿐인데 DB는 왜? |
| **2 세 가지 구분** 65초 | 공연 전 10:00으로 돌아옴 | ① 템플릿으로 스택 만들기 ② 템플릿 → 스택 → 실제 리소스를 하나씩 켜 보기 | 종이 한 장에서 테두리, 서버, DB가 생긴다. 이어서 한 층씩만 밝아진다 | 묶음을 지우면 안의 것은? |
| **3 삭제 예측** 50초 | 공연 끝 23:00, 서버는 이제 필요 없음 | DB의 운명을 예상하고 스택 삭제 | 이벤트가 한 줄 늘 때마다 같은 이름의 카드가 사라진다. DB 아래에 스냅샷이 떨어진다 | 사본이 있는데 왜 조회가 안 될까? |
| **4 방법 고르기** 55초 | 지우기 전으로 복원 | 세 방법 중 고르고 바로 시험 | 조건 카드 두 줄이 ✓/✗로 바뀐다 | DB에만 적으려면 어디에? |
| **5 템플릿 반영** 40초 | 보존 정책을 고름 | ① `DeletionPolicy` 값 고르기 ② 스택 업데이트 | 종이는 v2, 스택은 v1. 업데이트하면 스택의 규칙이 “남겨 두기”로 바뀐다 | 이제 지우면 달라질까? |
| **6 스택 삭제** 30초 | 스택에 v2 적용 | 다시 삭제 | 테두리와 서버는 사라지고 DB는 그 자리에 남는다. 고리가 끊기고 환불 조회는 이어진다 | 늘 `Retain`이 답일까? |
| **7 시험 연습** 35초 | 조건이 바뀐 부산 공연 | 정책 고르기 | 고른 정책으로 지운 결과가 바로 나온다 | 무엇을 기억할까? |
| **8 요약** 45초 | - | 표 읽기 → 세 칸 회상 | 표로 전환 | - |

장면별 예상 시간의 합계는 340초(5분 40초)다. 1절의 개요는 약 5분 30초로 잡았다. 읽기 속도에 따라 4분 30초~6분으로 본다. 3~5분 가설의 위쪽 끝이므로, 실측이 길면 4장의 “스냅샷 복원” 보기부터 줄인다. 3장에서 같은 상태를 이미 보기 때문이다.

### 오답 체험과 재시도

**3장 예상** (틀려도 진행. “예상 없이 보기” 있음)

| 예상 | 결과에서 말해 줄 것 |
|---|---|
| DB는 그대로 남는다 | 스택을 지우면 안의 리소스도 지우는 것이 기본이에요 |
| **DB는 지워지고 사본만 남는다** | 맞음. 이 RDS DB는 정책을 안 적으면 스냅샷을 만든 뒤 삭제한다 |
| DB도 사본도 모두 사라진다 | EC2 서버는 그렇지만 이 RDS DB는 기본값이 달라요 |

**4장 방법** (고르면 바로 시험, 틀리면 그 자리에서 다시 고름)

| 방법 | 서버 요금 멈춤 | 환불 조회 유지 | 배우는 것 |
|---|---|---|---|
| 스택에 종료 방지 켜기 | ✗ | ✓ | 삭제 요청이 거부된다. 스택 **전체**를 지키는 설정이다 |
| 지운 뒤 스냅샷으로 복원하기 | ✓ | ✗ | 복원은 새 DB를 만드는 일이라 끝날 때까지 조회가 끊긴다 |
| **DB에만 보존 정책 적기** | ✓ | ✓ | 정책은 **리소스마다** 적는다 |

### 시험 연습 (7장)

> **부산 공연은 환불까지 끝났어요.** 구매 내역을 조회하는 앱은 없어요. 5년 보관 의무가 있어 필요하면 되살릴 수만 있으면 돼요. DB 요금은 멈춰야 해요. TicketDB의 `DeletionPolicy`로 알맞은 것은?

| 답 | DB 요금 멈춤 | 되살릴 수 있음 | 해설 |
|---|---|---|---|
| Retain | ✗ | ✓ | 조회할 앱이 없는데 DB가 계속 켜져 있다 |
| **Snapshot** | ✓ | ✓ | DB는 지우고, 필요할 때 사본으로 새 DB를 만든다. 스냅샷 보관 요금은 남는다 |
| Delete | ✓ | ✗ | 되살릴 사본이 없다 |

정답 뒤에 한 줄을 붙인다. “시험 문장에서 ‘계속 사용’은 Retain, ‘나중에 복원’은 Snapshot을 가리키는 단서예요.” 출제 단서는 알려 주기만 하고 묻지 않는다.

## 4. 요약집과 회상

**본 표 (수업에서 직접 본 것)**

| 상황 | 답 | 돌아갈 장면 |
|---|---|---|
| 템플릿 / 스택 / 실제 리소스 | 만들 것을 적은 파일 / 한 묶음으로 관리하는 단위 / 돌아가며 요금이 나오는 서버와 DB | 2 |
| 스택을 지우면 안의 리소스는? | 정책이 없으면 함께 삭제. 단, 클러스터 밖 RDS DB는 스냅샷을 만든 뒤 삭제 | 3 |
| 스택은 지우고 DB는 **계속 써야** 한다 ★ | 그 리소스에 `DeletionPolicy: Retain`. 스택 밖에 남고 요금도 계속 나온다 | 6 |
| DB는 필요 없고 **되살릴 사본**만 있으면 된다 ★ | `DeletionPolicy: Snapshot` (지원하는 리소스만) | 7 |
| 스택 **전체**를 실수로 못 지우게 하고 싶다 | 종료 방지(Termination protection) | 4 |
| 템플릿 파일을 고쳤는데 동작이 그대로다 ★ | 스택 업데이트로 반영해야 적용된다 | 5 |

★ 세 칸을 회상에 쓴다. 답을 가리고 → 떠올리고 → 열어 보고 → “알았어요 / 다시 볼래요”.

**더 알아 둘 것 (읽기만, 회상에 쓰지 않음)**

| 상황 | 답 |
|---|---|
| 업데이트 전에 무엇이 바뀔지 보고 싶다 | 변경 세트. 실행하기 전에는 스택이 바뀌지 않는다 |
| 업데이트로 DB가 새것으로 **교체**될 때 옛 DB를 남기고 싶다 | `UpdateReplacePolicy`. `DeletionPolicy`는 이때 적용되지 않는다 |
| 누군가 콘솔에서 손으로 설정을 바꿨는지 알고 싶다 | 드리프트 감지. 찾아서 보여 줄 뿐, 감지만으로 되돌리지는 않는다 |
| 스택을 만들다 중간에 실패했다 | 기본값은 자동 롤백. 이미 만든 리소스를 지운다 |
| 공통 구성을 여러 템플릿에서 다시 쓰고 싶다 | 중첩 스택 |
| 같은 구성을 **여러 계정·리전**에 한 번에 배포한다 | StackSets |
| 파일이 든 S3 버킷이 스택에 있다 | 비어 있지 않으면 삭제에 실패한다(`DELETE_FAILED`). 비우거나 `Retain`을 적는다 |

## 5. 선택 심화 · 지우지 않았는데 DB가 바뀐다

8장 회상 뒤에만 연다. `Retain`이 적용된 상태로 되돌려 시작하고 본 진도는 바꾸지 않는다.

| 단계 | 행동 | 보이는 것 |
|---|---|---|
| d1 | “DB 저장 암호화를 켜 주세요” 요청 읽기 | 템플릿에 `StorageEncrypted: true` 한 줄. 스택은 그대로 |
| d2 | 변경 세트 만들기 | `Modify · TicketDB · Replacement: True`. 아직 아무것도 바뀌지 않음 |
| d3 | `UpdateReplacePolicy` 없음 / `Retain` 중 골라 실행 | 없음: 새 DB는 비어 있고 옛 DB는 삭제. `Retain`: 옛 DB가 스택 밖에 남음 |
| d4 | 두 정책 비교표 | 스택이나 정의를 **지울 때** `DeletionPolicy`, 업데이트로 **교체될 때** `UpdateReplacePolicy` |

d3 결과에 “새 DB로 데이터가 저절로 옮겨 가지 않아요. 실무에서는 먼저 스냅샷을 만들고 복원 계획을 세워요”를 붙인다.

## 6. AWS 공식 문서 확인 결과

2026-12-21에 공식 문서 원문을 받아 대조했다.

| 확인한 동작 | 근거 | 설계 반영 |
|---|---|---|
| 정책이 없으면 기본은 삭제. 예외로 `AWS::RDS::DBCluster`와 `DBClusterIdentifier`를 지정하지 않은 `AWS::RDS::DBInstance`는 `Snapshot` | [1] [2] | 3장 결과. “RDS면 무조건 스냅샷”이라고 쓰지 않는다 |
| `Retain`이면 스택은 `DELETE_COMPLETE`, 리소스는 계속 있고 요금도 계속 나온다. 콘솔에서 상태는 `DELETE_SKIPPED` | [1] [3] | 6장 이벤트와 경고 문장 |
| **삭제 정책만 바꾸면 업데이트로 인식하지 않는다.** 리소스의 `Metadata`를 함께 바꾸라고 안내한다 | [4] | 5장 템플릿에 `Metadata` 줄을 넣고 이유를 적었다 |
| 종료 방지는 기본 꺼짐. 켜면 삭제가 실패하고 스택과 상태가 그대로 남는다 | [5] | 4장 오답. 새 이벤트를 지어내지 않고 “거부됨”만 표시 |
| 스냅샷은 기존 DB로 복원할 수 없고 새 DB를 만든다 | [6] | 4장 오답, 7장 해설 |
| `DeletionPolicy`는 업데이트로 리소스가 **교체**될 때 적용되지 않는다. 이때는 `UpdateReplacePolicy`이고 기본은 삭제 | [1] [7] | 심화 d3·d4 |
| `StorageEncrypted` 변경은 `Replacement` | [2] | 심화 d1의 소재 |
| 변경 세트는 실행 전까지 스택을 바꾸지 않고, 성공을 보장하지도 않는다 | [8] | 심화 d2, 요약집 |
| 객체가 있는 S3 버킷은 삭제가 실패한다. `DELETE_FAILED` 뒤 실패한 리소스를 남기고 스택만 지울 수 있다 | [1] [3] | 요약집 |
| 리소스 생성에 실패하면 기본은 롤백이고 만든 리소스를 지운다 | [9] | 요약집 |
| 드리프트 감지는 차이를 찾는다. 수정은 별도 조치다 | [10] | 요약집 |
| 중첩 스택은 템플릿 재사용, StackSets는 여러 계정·리전에 한 번에 배포 | [11] [12] | 요약집 |

**함정 세 가지**

1. **공식 문서끼리 다르다.** 업데이트 동작 안내[13]는 RDS `Port` 변경을 교체의 예로 들지만, 속성 문서[2]는 `Port`를 “Some interruptions”로 적었다. 그래서 교체 예제는 `Port` 대신 두 문서가 충돌하지 않는 `StorageEncrypted`를 썼다.
2. **드리프트는 “절대 고칠 수 없다”가 아니다.** 감지 기능은 탐지만 한다. 하지만 지금은 드리프트를 반영하는 변경 세트(drift-aware change set)를 실행해 템플릿 값으로 맞출 수 있다[14]. 요약집은 “감지만으로 되돌리지는 않는다”로 적는다.
3. **`Snapshot`은 아무 리소스에나 쓰지 못한다.** EC2 서버(`AWS::EC2::Instance`)는 지원 목록에 없다. 7장은 정책 대상을 DB로만 한정한다.

당시 대조한 AWS 공식 문서

1. [AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html)
2. [AWSCloudFormation/latest/TemplateReference/aws-resource-rds-dbinstance.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-rds-dbinstance.html)
3. [AWSCloudFormation/latest/UserGuide/cfn-console-delete-stack.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/cfn-console-delete-stack.html)
4. [AWSCloudFormation/latest/UserGuide/troubleshooting.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/troubleshooting.html) (No updates to perform)
5. [AWSCloudFormation/latest/UserGuide/using-cfn-protect-stacks.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-protect-stacks.html)
6. [AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html)
7. [AWSCloudFormation/latest/TemplateReference/aws-attribute-updatereplacepolicy.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-updatereplacepolicy.html)
8. [AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html)
9. [AWSCloudFormation/latest/UserGuide/stacks.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/stacks.html), [AWSCloudFormation/latest/APIReference/API_CreateStack.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/APIReference/API_CreateStack.html)
10. [AWSCloudFormation/latest/UserGuide/using-cfn-stack-drift.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-stack-drift.html)
11. [AWSCloudFormation/latest/UserGuide/using-cfn-nested-stacks.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-nested-stacks.html)
12. [AWSCloudFormation/latest/UserGuide/what-is-cfnstacksets.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/what-is-cfnstacksets.html)
13. [AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-update-behaviors.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-update-behaviors.html)
14. [AWSCloudFormation/latest/UserGuide/drift-aware-change-sets.html](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/drift-aware-change-sets.html)

## 7. 구현 전에 정하면 좋은 것

1. **변경 세트의 위치.** 권장은 지금처럼 선택 심화다. 본편을 판단 하나로 유지하고 길이도 늘지 않는다. 시험 대비를 우선해 7장 두 번째 문제로 올리면 약 40초가 늘고 핵심 판단이 둘이 된다.
2. **5장의 `Metadata` 설명.** 권장은 유지다. 빼면 화면은 단순해지지만 그대로 따라 했을 때 업데이트가 안 되는 템플릿을 가르치게 된다.

## 8. 아직 확인하지 않은 것

- 실제 AWS 계정에서 돌려 보지 않았다. 동작 근거는 공식 문서다.
- 체험 시간은 추정이다. 구현 뒤 초심자 관찰표로 잰다.
- 8장과 심화 d1~d4는 시안에 없다. 배치는 설계서에 글로 정했다.
