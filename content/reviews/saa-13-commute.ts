/**
 * SAA 출퇴근 복습 — CloudFormation 3문제의 문제·해설·용어. 화면은 app/labs/[lab]/commute-review.tsx,
 * 채점·간격 규칙은 lib/review/commute-core.ts 가 소유한다. 검증기(Node)가 직접 로드하므로
 * React·앱 모듈을 import 하지 않는 순수 TS 로 유지한다.
 *
 * 표시 문법: `[[보이는 말|용어키]]` = 눌러서 풀이 보기, `{핵심 구절}` = 채점 뒤 밑줄.
 * 문제는 모두 직접 쓴 연습문제다.
 */

/** 조건 하나 — 처음 조건(base)이거나 바꾼 조건(flip). */
export interface ReviewCase {
  answer: string;
  /** 답을 가른 구절 — 결과·바뀐 문제의 "처음 조건" 줄에 쓴다. */
  key: string;
  text: string;
  ask: string;
  lead: string;
  body: string;
  /** 정답을 뺀 선택지마다 하나씩. */
  why: Record<string, string>;
  /** 덧붙임 문장. 없으면 빈 문자열. */
  more: string;
  /** DOC 아래 경로. */
  doc: string;
}

export interface ReviewQuestion {
  id: string;
  stop: string;
  topic: string;
  /** 선택지 id → [이름, 부제] */
  choices: Record<string, readonly [name: string, sub: string]>;
  base: ReviewCase;
  flip: ReviewCase;
  fig: "lens" | "spread" | "remove";
}

export const TERMS: Record<string, readonly [name: string, description: string]> = {
  tpl:["템플릿","만들고 싶은 AWS 자원을 적어 둔 설계도 파일이에요."],
  stack:["스택","템플릿 한 장으로 함께 만들고, 고치고, 지우는 AWS 자원 묶음이에요."],
  sg:["보안 그룹","서버나 DB로 들어오고 나가는 통신을 포트별로 허용하는 규칙이에요."],
  acct:["계정","AWS 자원과 요금, 권한을 나누는 단위예요. 회사는 용도별로 여러 개를 쓰기도 해요."],
  region:["리전","서울, 도쿄처럼 AWS 자원이 실제로 놓이는 지역이에요."],
  vpc:["VPC ID","VPC는 AWS 안에 만드는 나만의 네트워크예요. VPC ID는 그 네트워크를 가리키는 이름표예요."],
  console:["콘솔","브라우저에서 AWS 자원을 눌러서 관리하는 화면이에요."],
};
export const DOC = "https://docs.aws.amazon.com/AWSCloudFormation/latest/";
export const QUESTIONS: ReviewQuestion[] = [
 {id:"q1", stop:"배포 전날", topic:"운영 DB가 걱정되는 업데이트",
  choices:{cs:["변경 세트","Change set"], drift:["드리프트 감지","Drift detection"], policy:["스택 정책","Stack policy"]},
  base:{answer:"cs", key:"반영하기 전에",
    text:"티켓 예매 [[스택|stack]]의 [[템플릿|tpl]]에서 DB 암호화를 켜도록 고쳤어요. {반영하기 전에}, 운영 DB가 새 DB로 교체되는지 먼저 보고 싶어요.", ask:"무엇을 쓸까요?",
    lead:"‘반영하기 전에’가 답을 정해요.",
    body:"변경 세트는 새 템플릿을 지금 스택과 비교해서 무엇이 바뀌고 교체되는지 보여 줘요. 실행하기 전까지 실제 자원은 그대로예요.",
    why:{drift:"이미 달라진 것을 찾는 도구예요. 앞으로 바뀔 것은 알려 주지 않아요.", policy:"업데이트를 막는 자물쇠예요. 무엇이 교체될지 보여 주지는 않아요."},
    more:"변경 세트가 업데이트 성공까지 보장하지는 않아요.", doc:"UserGuide/using-cfn-updating-stacks-changesets.html"},
  flip:{answer:"drift", key:"콘솔에서 직접 바꾼",
    text:"새로 배포할 것은 없어요. 그런데 어젯밤 누가 [[보안 그룹|sg]]을 {[[콘솔|console]]에서 직접 바꾼} 것 같아요. 템플릿과 실제가 어디서 달라졌는지 찾고 싶어요.", ask:"이번엔 무엇을 쓸까요?",
    lead:"‘콘솔에서 직접 바꾼’이 답을 바꿨어요.",
    body:"드리프트 감지는 템플릿에 적힌 값과 실제 값을 비교해요. 다른 곳을 찾아 줄 뿐, 되돌리는 일은 따로 해야 해요.",
    why:{cs:"배포할 변경이 있을 때 쓰는 미리보기예요. 지금은 새 템플릿이 없어요.", policy:"스택을 업데이트할 때만 작동해요. 콘솔에서 직접 바꾼 것은 막지도 찾지도 못해요."},
    more:"새로 배포할 때 실제 상태까지 함께 비교하는 ‘드리프트 인식 변경 세트’도 있어요. 여기서는 달라진 곳만 찾으면 돼요.", doc:"UserGuide/using-cfn-stack-drift.html"},
  fig:"lens"},
 {id:"q2", stop:"해외 오픈", topic:"여러 곳에 똑같이 만들기",
  choices:{sets:["스택 세트","StackSets"], exp:["출력값 내보내기","Export · Fn::ImportValue"], nest:["중첩 스택","Nested stacks"]},
  base:{answer:"sets", key:"계정 2개, 리전 3곳",
    text:"티켓 서비스가 해외로 나가요. 똑같은 로그 저장 구성을 {[[계정|acct]] 2개, [[리전|region]] 3곳}에 만들고, 고칠 때도 한 번에 고치고 싶어요.", ask:"무엇을 쓸까요?",
    lead:"‘계정 2개, 리전 3곳’이 답을 정해요.",
    body:"스택 세트는 템플릿 하나로 여러 계정과 리전의 스택을 한 번의 작업으로 만들고, 고치고, 지워요.",
    why:{exp:"스택끼리 값을 건네는 기능이에요. 스택을 여러 곳에 만들어 주지는 않아요.", nest:"큰 템플릿을 부품으로 나눠 부모 스택 아래 묶는 기능이에요. 여러 계정과 리전에 퍼뜨리는 도구가 아니에요."},
    more:"", doc:"UserGuide/what-is-cfnstacksets.html"},
  flip:{answer:"exp", key:"따로 관리하는 결제 스택",
    text:"이번엔 같은 계정, 같은 리전이에요. {따로 관리하는 결제 스택}이 네트워크 스택에서 만든 [[VPC ID|vpc]]를 가져다 써야 해요.", ask:"이번엔 무엇을 쓸까요?",
    lead:"‘따로 관리하는’ 스택끼리 값만 빌려 쓰는 상황이에요.",
    body:"네트워크 스택이 VPC ID를 Export로 내보내면, 결제 스택이 Fn::ImportValue로 가져와요.",
    why:{sets:"같은 구성을 여러 곳에 만들 때 써요. 값 하나를 빌려 쓰는 일과는 달라요.", nest:"한 부모 스택 아래에서 함께 관리할 때 어울려요. 따로 관리한다는 조건과 맞지 않아요."},
    more:"다른 스택이 가져다 쓰는 동안에는 그 출력값을 바꾸거나, 내보낸 스택을 지울 수 없어요.", doc:"UserGuide/using-cfn-stack-exports.html"},
  fig:"spread"},
 {id:"q3", stop:"공연 종료", topic:"스택은 지우고 DB는?",
  choices:{retain:["DeletionPolicy: Retain","DB에 설정"], snap:["DeletionPolicy: Snapshot","DB에 설정"], prot:["종료 방지","Termination protection · 스택에 설정"]},
  base:{answer:"retain", key:"같은 DB에 계속 접속",
    text:"공연이 끝나 서버 [[스택|stack]]을 삭제해요. 그런데 정산팀은 다음 주까지 {같은 DB에 계속 접속}해서 조회해야 해요.", ask:"지우기 전에 무엇을 설정할까요?",
    lead:"‘같은 DB에 계속 접속’이 답을 정해요.",
    body:"Retain은 스택이 지워져도 DB를 켜진 채로 남겨요. 대신 요금이 계속 나오고, 다 쓴 뒤에는 직접 지워야 해요.",
    why:{snap:"백업을 만든 뒤 DB를 지워요. 백업에는 바로 접속해서 조회할 수 없어요.", prot:"스택 삭제 자체가 실패해요. 서버를 정리할 수 없어요."},
    more:"DB가 쓰는 네트워크도 남아 있어야 접속할 수 있어요. 이 문제에서는 네트워크를 다른 스택이 관리한다고 가정했어요.", doc:"TemplateReference/aws-attribute-deletionpolicy.html"},
  flip:{answer:"snap", key:"백업만",
    text:"정산이 일찍 끝나 DB에 접속할 사람이 없어요. DB 요금은 멈추고, 나중에 되살릴 수 있게 {백업만} 남기고 싶어요.", ask:"이번엔 무엇을 설정할까요?",
    lead:"‘백업만’이 답을 바꿨어요.",
    body:"Snapshot은 DB를 지우기 전에 백업을 만들어요. DB는 사라지고 스냅샷 보관 요금만 남아요.",
    why:{retain:"DB가 켜진 채 남아서 DB 요금이 멈추지 않아요.", prot:"스택도 DB도 그대로 남아요. 요금이 멈추지 않아요."},
    more:"DeletionPolicy를 적지 않으면 대부분의 자원은 그냥 삭제돼요. 단독 RDS DB 인스턴스는 기본값이 Snapshot이에요.", doc:"TemplateReference/aws-attribute-deletionpolicy.html"},
  fig:"remove"},
];
