# 섹션 22 AI 서비스 구분 (자료 조사)

관련 과제 2.2 / 확인일 2027-01-01. 과제에 예로 적힌 것은 Comprehend와 Polly다. 대상 서비스 목록의 Machine Learning 8개만 다룬다. 입력과 출력으로 구분하면 된다.

## ① 핵심 개념 (미리 학습된 모델을 API로 쓴다. SageMaker AI는 모델을 직접 만드는 플랫폼)
1. **Comprehend**: 글(텍스트)을 읽고 감정·인물·장소·핵심 문구·개인정보를 찾는다.
2. **Textract**: 스캔 문서에서 글자·표·양식 값을 뽑는다.
3. **Rekognition**: 사진·영상에서 사물·얼굴·부적절한 내용을 찾는다.
4. **Transcribe**: 음성을 글로 바꾼다.
5. **Polly**: 글을 음성으로 바꾼다.
6. **Translate**: 글을 다른 언어로 번역한다.
7. **Lex**: 음성·글로 대화하는 챗봇을 만든다.
8. **SageMaker AI**: 내 데이터로 모델을 만들고 학습시켜 배포하는 플랫폼.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 고객 후기가 긍정인지 부정인지 분류한다 | Comprehend |
| 스캔한 영수증·신청서에서 항목 값을 뽑는다 | Textract |
| 올라온 사진에서 부적절한 이미지를 걸러낸다 | Rekognition |
| 상담 통화 녹음을 글로 남긴다 | Transcribe |
| 기사를 소리 내어 읽어 준다 | Polly |
| 통화 녹음의 감정을 분석한다 | Transcribe → Comprehend. 상담 통화 전용 기능인 Transcribe Call Analytics는 혼자서도 감정을 분석하므로 둘을 한 문제의 보기에 함께 넣지 않는다 |
| 종이 문서에서 인물·장소를 찾는다 | Textract → Comprehend |
| 예약을 받는 챗봇을 만든다 | Lex |
| 알고리즘이나 학습 코드를 직접 골라 전용 모델을 학습·배포한다 | SageMaker AI |

## ③ 헷갈리는 짝
- **Transcribe ↔ Polly**: 음성 → 글 ↔ 글 → 음성.
- **Textract ↔ Rekognition**: 문서의 글자·표·양식 ↔ 사진 속 사물과 얼굴. Rekognition도 사진 속 글자를 읽지만 문서 구조 추출은 Textract다.
- **Textract ↔ Comprehend**: 글자를 꺼낸다 ↔ 꺼낸 글의 뜻을 파악한다.
- **Comprehend ↔ Macie**: 글 속 개인정보 탐지 API ↔ S3 저장 데이터 전체의 민감 정보 점검(섹션 19).

## ④ 공식 URL (외울 수치 없음, 모두 2027-01-01 확인)
- https://docs.aws.amazon.com/comprehend/latest/dg/what-is.html · https://docs.aws.amazon.com/textract/latest/dg/what-is.html
- https://docs.aws.amazon.com/rekognition/latest/dg/what-is.html · https://docs.aws.amazon.com/transcribe/latest/dg/what-is.html
- https://docs.aws.amazon.com/polly/latest/dg/what-is.html · https://docs.aws.amazon.com/translate/latest/dg/what-is.html
- https://docs.aws.amazon.com/lexv2/latest/dg/what-is.html · https://docs.aws.amazon.com/sagemaker/latest/dg/whatis.html

## ⑤ 빼도 되는 것
모델 학습 방법, 지원 언어 목록, 요금, Bedrock·Kendra·Personalize 등 목록에 없는 서비스. 2026-04-30부터 신규 고객이 못 쓰는 기능(Comprehend 주제 모델링·이벤트 탐지·프롬프트 안전 분류, Rekognition 스트리밍 영상 분석·대량 이미지 유해 콘텐츠 검사)은 예시로 쓰지 않는다: https://aws.amazon.com/about-aws/whats-new/2026/03/aws-service-availability/ . 2026-07-30부터는 SageMaker AI의 Ground Truth·Clarify·Model Monitor 등과 Kendra도 신규 고객이 못 쓴다: https://aws.amazon.com/about-aws/whats-new/2026/06/aws-service-availability/ . Rekognition의 사람 동선 추적(people pathing)은 2025-10-31에 끝났다. Lex는 V2만 다룬다(V1은 API 문서에 deprecated로 표시됨). 2025-10~2026-12 공지에서 여기서 다루는 8개 서비스 자체의 중단은 찾지 못했다.

## ⑥ 실습 아이디어
입력(음성·문서·사진·글)과 원하는 출력을 보고 서비스를 하나 또는 둘 이어 붙이는 연결 퍼즐.

## ⑦ 미확인
- Kendra·Bedrock은 공개 목록에 없다. 목록이 전부는 아니라고 적혀 있어 출제 여부는 알 수 없다.
- Lex V1의 종료일. API 문서에서 deprecated 표시만 확인했다.

## 검수 기록 (2027-01-01)
주장 26개를 공식 문서와 대조했다. 링크는 모두 열린다. 8개 서비스의 입력·출력 구분은 모두 맞다.

고친 것
- 통화 감정 분석: Transcribe → Comprehend 하나만 답 → Call Analytics 단독도 답이 된다고 적음: https://docs.aws.amazon.com/transcribe/latest/dg/call-analytics-batch.html
- "우리 데이터로 전용 모델" → 알고리즘·학습 코드를 직접 고름. Comprehend Custom과 Rekognition Custom Labels도 내 데이터로 학습한다: https://docs.aws.amazon.com/comprehend/latest/dg/what-is.html · https://docs.aws.amazon.com/rekognition/latest/dg/what-is.html
- "SageMaker AI만 예외" → 같은 이유로 표현 수정
- 신규 가입이 막힌 기능: "대량 이미지 분석" → 대량 이미지 유해 콘텐츠 검사로 정확히, 빠진 Comprehend 2개와 SageMaker AI 기능·Kendra 추가(근거는 본문 링크)
- people pathing 종료 추가: https://aws.amazon.com/blogs/machine-learning/transitioning-from-amazon-rekognition-people-pathing-exploring-other-alternatives/

확인하지 못한 것: Lex V1의 정확한 종료일은 ⑦에 적었다.
