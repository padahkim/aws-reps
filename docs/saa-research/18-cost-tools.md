# 섹션 18 비용 관리 도구 (자료 조사)

관련 과제 4.1 · 4.2 · 4.3 · 4.4 / 확인일 2027-01-01. 네 과제 모두 Cost Explorer, Budgets, 비용 및 사용 보고서, 비용 할당 태그, 다중 계정 결제를 예로 든다.

## ① 핵심 개념
1. **Cost Explorer**: 지난 비용을 그래프로 보고 앞으로의 비용을 예측하는 분석 화면.
2. **AWS Budgets**: 예산을 정해 두고 넘었거나 넘을 것 같으면 알리는 도구. 정해 둔 조치도 실행할 수 있다.
3. **비용 및 사용 보고서(CUR)**: 가장 상세한 비용 원본 데이터를 S3 버킷에 파일로 보내는 기능.
4. **비용 할당 태그**: 리소스에 붙인 이름표로 비용을 팀·프로젝트별로 나누는 기능. 결제 콘솔에서 활성화해야 보인다.
5. **통합 결제**: Organizations의 여러 계정 요금을 관리 계정이 한 번에 내는 기능. 사용량을 합쳐 할인을 공유한다.
6. **Compute Optimizer**: 사용량을 분석해 알맞은 크기와 유휴 리소스를 알려 주는 서비스.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 지난 몇 달의 비용 추세와 예측을 본다 | Cost Explorer |
| 예산의 80%에 닿으면 메일이나 SNS로 알린다 | Budgets |
| 예산을 넘으면 새 리소스 생성을 막는다 | Budgets 작업(IAM 정책 또는 SCP 적용) |
| 시간별·리소스별 상세 내역을 Athena로 조회한다 | 비용 및 사용 보고서 |
| 리소스에 붙인 부서 태그로 비용을 나눈다 | 비용 할당 태그 활성화 |
| 계정이 여럿인데 청구서와 할인을 합친다 | Organizations 통합 결제 |
| EC2·EBS·Lambda 등이 과하게 큰지 사용량을 분석해 추천받는다 | Compute Optimizer |

## ③ 헷갈리는 짝
- **Cost Explorer ↔ Budgets**: 살펴보는 도구 ↔ 기준을 넘으면 알리는 도구.
- **Cost Explorer ↔ CUR**: 화면에서 바로 분석 ↔ 원본 파일을 받아 직접 분석.
- **Budgets ↔ Cost Anomaly Detection**: 내가 정한 금액 기준 ↔ 기계 학습이 찾은 평소와 다른 지출. 후자는 가이드 목록에 이름이 없어 한 줄이면 된다. https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html

## ④ 꼭 필요한 수치와 사실 (모두 2027-01-01 확인)
- Cost Explorer: 기본으로 과거 13개월(설정을 켜면 월 단위로 최대 38개월), 예측 최대 18개월 — https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html
  (예전 자료의 "12개월 예측"과 다르다. 숫자보다 용도를 가르친다.)
- Budgets: 실제·예측 금액 모두 알림 가능, 실시간 아님(하루 최대 3회 갱신, 새로 생긴 AI 비용 예산만 몇 분 안에 갱신) — https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- CUR: S3로 전달, 하루 1회 이상 갱신 — https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html
- 현재 권장 방식은 AWS Data Exports의 CUR 2.0이고, 기존 CUR은 문서에서 Legacy로 부른다 — https://docs.aws.amazon.com/cur/latest/userguide/what-is-data-exports.html · https://docs.aws.amazon.com/cur/latest/userguide/cur-overview.html
- 태그는 관리 계정(또는 단독 계정)에서 활성화 — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
- 활성화 이전 달은 소급(backfill)을 요청해야 하며 최대 12개월. 리소스에 태그가 없던 기간은 소급해도 나뉘지 않는다 — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-allocation-backfill.html
- 통합 결제는 추가 요금 없음, RI·Savings Plans 할인 공유 — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/consolidated-billing.html
- Compute Optimizer — https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html

## ⑤ 빼도 되는 것
CUR 열 구조, API 요금, 예산 종류별 세부 설정, 청구 이전. Savings Plans와 예약 인스턴스 자체는 섹션 3에서 다룬다.

## ⑥ 실습 아이디어
요구 카드 8장을 네 도구(Cost Explorer·Budgets·CUR·태그)에 배정하는 분류 실습.

## ⑦ 미확인
- 시험이 CUR 2.0이라는 이름을 쓰는지 알 수 없다(가이드는 "AWS Cost and Usage Report").

## 검수 기록 (2027-01-01)
주장 24개를 공식 문서와 대조했다. 링크는 모두 열린다. 예측 18개월은 맞다.

고친 것
- 과거 "최대 13개월" → 기본 13개월, 켜면 월 단위 최대 38개월: https://docs.aws.amazon.com/help-panel/cost-management/latest/console/hp-ce-preferences.html
- "EC2가 과하게 큰지" → EC2·EBS·Lambda 등. EC2만이면 Cost Explorer의 크기 조정 추천도 답이 된다: https://docs.aws.amazon.com/cost-management/latest/userguide/ce-rightsizing.html
- "부서별로" → 부서 태그로. 태그가 있다는 조건이 빠져 있었다: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
- Budgets 작업 "IAM 정책 적용 등" → IAM 정책 또는 SCP: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html
- "예산 6종" → 종류 수 삭제(현재 7종), AI 비용 예산의 갱신 예외 추가: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- CUR의 현재 이름 보충, 태그 소급 규칙과 Cost Anomaly Detection 링크 추가(근거는 본문 링크)

확인하지 못한 것: ⑦ 외에 없음.
