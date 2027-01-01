/**
 * SAA 출퇴근 복습 — CloudFormation 상황 문제·해설·용어. 화면은 app/labs/[lab]/commute-review.tsx,
 * 채점·간격 규칙은 lib/review/commute-core.ts 가 소유한다. 검증기(Node)가 직접 로드하므로
 * React·앱 모듈을 import 하지 않는 순수 TS 로 유지한다.
 *
 * 표시 문법: `[[보이는 말|용어키]]` = 눌러서 풀이 보기, `{핵심 구절}` = 채점 뒤 밑줄.
 * 문제는 모두 직접 쓴 연습문제다. `id` 는 저장 기록의 열쇠라 바꾸거나 다시 쓰지 않는다 — 새 문제는
 * 새 id 로 뒤에 붙인다. 화면에 나오는 문제 수는 이 배열의 길이에서 계산한다.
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
  fig: "lens" | "spread" | "remove" | "rollback" | "values" | "secret" | "wait" | "guard";
}

export const TERMS: Record<string, readonly [name: string, description: string]> = {
  tpl:["템플릿","만들고 싶은 AWS 자원을 적어 둔 설계도 파일이에요."],
  stack:["스택","템플릿 한 장으로 함께 만들고, 고치고, 지우는 AWS 자원 묶음이에요."],
  sg:["보안 그룹","서버나 DB로 들어오고 나가는 통신을 포트별로 허용하는 규칙이에요."],
  acct:["계정","AWS 자원과 요금, 권한을 나누는 단위예요. 회사는 용도별로 여러 개를 쓰기도 해요."],
  region:["리전","서울, 도쿄처럼 AWS 자원이 실제로 놓이는 지역이에요."],
  vpc:["VPC ID","VPC는 AWS 안에 만드는 나만의 네트워크예요. VPC ID는 그 네트워크를 가리키는 이름표예요."],
  console:["콘솔","브라우저에서 AWS 자원을 눌러서 관리하는 화면이에요."],
  size:["서버 크기","서버의 CPU와 메모리 크기예요. t3.small, t3.large처럼 정해진 이름 가운데 골라요."],
  bucket:["보관함","파일을 모아 두는 저장 공간이에요. AWS에서는 S3 버킷이라고 불러요."],
  input:["입력칸","스택을 만들거나 고칠 때 값을 넣는 칸이에요. 템플릿의 파라미터(Parameters)로 만들어요."],
  vault:["암호 보관 서비스","암호를 암호화해서 맡겨 두고, 허락된 사람과 프로그램만 꺼내 쓰는 곳이에요. AWS에는 Secrets Manager가 있어요."],
  boot:["시작 스크립트","서버가 처음 켜질 때 자동으로 실행할 명령을 적어 둔 거예요. EC2에서는 UserData에 적어요."],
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
    more:"DeletionPolicy를 적지 않으면 대부분의 자원은 그냥 삭제돼요. RDS(AWS가 관리해 주는 DB 서비스)의 DB는 달라요. 여러 대를 묶은 클러스터에 속하지 않으면 기본값이 Snapshot이에요.", doc:"TemplateReference/aws-attribute-deletionpolicy.html"},
  fig:"remove"},
 {id:"q4", stop:"새 공연장 준비", topic:"만들다가 실패하면",
  choices:{back:["전체 롤백","Roll back all · 기본값"], keep:["성공한 리소스 유지","Preserve successfully provisioned resources"], del:["스택까지 삭제","OnFailure: DELETE"]},
  base:{answer:"keep", key:"DB부터 이어서",
    text:"새 공연장용 [[스택|stack]]을 처음 만들어요. 앞에서 만드는 서버는 준비에 40분이 걸려요. 뒤에서 DB가 실패하면, 원인을 고치고 {DB부터 이어서} 만들고 싶어요.", ask:"만들기 전에 무엇을 고를까요?",
    lead:"‘DB부터 이어서’가 답을 정해요.",
    body:"성공한 리소스 유지를 고르면 실패한 곳에서 멈추고, 먼저 만든 서버는 그대로 둬요. 원인을 고친 뒤 다시 시도하면 DB부터 이어서 만들어요.",
    why:{back:"성공한 서버까지 지워요. 40분을 처음부터 다시 기다려야 해요.", del:"실패하면 만든 것과 스택을 모두 지워요. 이어서 만들 것이 남지 않아요."},
    more:"멈춰 있는 동안에도 남은 서버의 요금은 나와요.", doc:"UserGuide/stack-failure-options.html"},
  flip:{answer:"back", key:"사람이 누르지 않아도",
    text:"이번엔 손님이 쓰고 있는 스택을 업데이트해요. 도중에 실패하면 {사람이 누르지 않아도} 업데이트 전 모습으로 돌아가야 해요.", ask:"이번엔 무엇을 고를까요?",
    lead:"‘사람이 누르지 않아도’가 답을 바꿨어요.",
    body:"전체 롤백은 실패하면 스택을 마지막으로 정상이던 모습으로 자동으로 되돌려요. 이미 바뀐 서버도 함께 돌아가요.",
    why:{keep:"바뀐 서버와 예전 DB가 섞인 채 멈춰요. 사람이 롤백을 눌러야 돌아가요.", del:"스택을 처음 만들 때만 고를 수 있어요. 업데이트에는 없는 옵션이에요."},
    more:"여기서는 일반 배포를 가정했어요. 빠른 배포(Express) 모드는 반대로 자동 롤백이 기본으로 꺼져 있어요.", doc:"UserGuide/stack-failure-options.html"},
  fig:"rollback"},
 {id:"q5", stop:"공연장 안내 서버", topic:"템플릿 하나를 여러 상황에 쓰기",
  choices:{param:["파라미터","Parameters"], map:["매핑","Mappings"], cond:["조건","Conditions"]},
  base:{answer:"map", key:"크기를 입력하지 않아도",
    text:"안내 서버를 [[리전|region]] 6곳에 만들어요. 리전마다 쓸 [[서버 크기|size]]는 이미 정해져 있어요. 담당자가 {크기를 입력하지 않아도} 리전에 맞는 크기가 들어가야 해요.", ask:"템플릿에서 무엇을 쓰면 가장 간단할까요?",
    lead:"‘크기를 입력하지 않아도’가 답을 정해요.",
    body:"매핑은 템플릿 안에 적어 두는 표예요. 리전 이름으로 줄을 찾아 정해 둔 크기를 꺼내요. 지금 리전이 어디인지는 AWS가 알려 줘요.",
    why:{param:"만들 때 값을 받는 입력칸이에요. 담당자가 리전마다 맞는 크기를 알고 넣어야 해요.", cond:"네, 아니요로 갈라요. 6곳의 크기를 고르려면 조건을 여러 겹으로 써야 해서 복잡해요."},
    more:"표에는 미리 정한 값만 적을 수 있어요. 만들 때 정해지는 값은 파라미터로 받아요.", doc:"UserGuide/mappings-section-structure.html"},
  flip:{answer:"cond", key:"운영에만 만들고",
    text:"이번엔 같은 템플릿으로 개발용과 운영용 스택을 만들어요. 구매 기록 [[보관함|bucket]]은 {운영에만 만들고}, 개발에는 아예 없어야 해요.", ask:"보관함에 무엇을 붙일까요?",
    lead:"값이 아니라 ‘있고 없고’의 문제로 바뀌었어요.",
    body:"조건은 ‘운영인가요?’처럼 네, 아니요로 답하는 질문이에요. 보관함에 붙이면 답이 ‘네’일 때만 만들어요.",
    why:{param:"개발인지 운영인지 입력받을 수는 있어요. 그 값으로 보관함을 만들지 말지 정하는 것은 조건이에요.", map:"이름으로 값을 찾아 줄 뿐이에요. 자원을 만들지 말지는 정하지 못해요."},
    more:"업데이트할 때마다 조건을 다시 물어봐요. 답이 ‘아니요’로 바뀌면 이미 만든 자원도 지워요. 단, 보관함(S3 버킷)은 비어 있어야 지워져요.", doc:"UserGuide/conditions-section-structure.html"},
  fig:"values"},
 {id:"q6", stop:"DB 암호 정하기", topic:"템플릿에 적으면 안 되는 것",
  choices:{ref:["동적 참조","Dynamic reference"], echo:["NoEcho 파라미터","입력한 값을 별표로 가림"], def:["파라미터 기본값","Default"]},
  base:{answer:"ref", key:"입력칸에도 적지 않고",
    text:"운영 DB의 암호를 [[암호 보관 서비스|vault]]에 넣어 뒀어요. 템플릿에도 {[[입력칸|input]]에도 적지 않고}, DB를 만들 때만 꺼내 쓰고 싶어요.", ask:"DB 암호 자리에 무엇을 쓸까요?",
    lead:"템플릿에도 입력칸에도 ‘적지 않고’가 답을 정해요.",
    body:"동적 참조는 암호 대신 ‘어디에서 꺼내 올지’만 템플릿에 적어요. CloudFormation이 필요할 때 보관 서비스에서 값을 꺼내 DB에 넣어요.",
    why:{echo:"화면에서 가려 줄 뿐이에요. 누군가 암호를 알고 입력칸에 넣어야 해요.", def:"입력하지 않아도 되지만, 템플릿 파일에 암호가 그대로 적혀요."},
    more:"보관 서비스에서 암호만 바꾼다고 DB 암호가 저절로 바뀌지는 않아요. CloudFormation은 DB를 만들거나 고칠 때만 값을 다시 꺼내요.", doc:"UserGuide/dynamic-references-secretsmanager.html"},
  flip:{answer:"echo", key:"만드는 사람이 그때 정해서",
    text:"이번엔 하루만 쓸 연습용 DB예요. 암호는 따로 보관하지 않고 {만드는 사람이 그때 정해서} 넣어요. 대신 스택 [[콘솔|console]]에 암호가 그대로 보이면 안 돼요.", ask:"이번엔 무엇을 쓸까요?",
    lead:"‘만드는 사람이 그때 정해서’가 답을 바꿨어요.",
    body:"파라미터에 NoEcho를 켜면 입력은 그대로 받고, 콘솔에서 스택 정보를 볼 때는 값을 별표로 가려요.",
    why:{ref:"보관해 둔 값을 꺼내 오는 방법이에요. 이번에는 꺼내 올 암호가 없어요.", def:"템플릿에 미리 적어 두는 값이에요. 파일에도 콘솔에도 암호가 그대로 보여요."},
    more:"NoEcho가 모든 곳을 가려 주지는 않아요. 출력값(Outputs)이나 메타데이터에 넣은 암호는 그대로 보여요. AWS는 비밀 값을 동적 참조로 가져오는 방법을 권해요.", doc:"UserGuide/parameters-section-structure.html"},
  fig:"secret"},
 {id:"q7", stop:"너무 빠른 완료", topic:"스택은 완료, 서비스는 아직",
  choices:{create:["CreationPolicy","성공 신호를 기다림"], dep:["DependsOn","만드는 순서를 정함"], upd:["UpdatePolicy","업데이트하는 방식을 정함"]},
  base:{answer:"create", key:"설치까지 끝나야",
    text:"서버가 켜지면 [[시작 스크립트|boot]]가 예매 프로그램을 설치해요. 그런데 설치가 실패해도 스택은 ‘완료’로 끝나요. {설치까지 끝나야} 완료로 보이게 하고 싶어요.", ask:"서버에 무엇을 붙일까요?",
    lead:"‘설치까지 끝나야’가 답을 정해요.",
    body:"CreationPolicy를 붙이면 성공 신호를 받을 때까지 서버를 완료로 보지 않아요. 신호는 설치가 끝난 뒤 서버 안에서 cfn-signal이라는 명령으로 보내요.",
    why:{dep:"무엇을 먼저 만들지 정할 뿐이에요. 서버 안의 설치가 끝났는지는 알지 못해요.", upd:"이미 있는 자원을 업데이트하는 방식을 정해요. 지금은 처음 만들 때의 일이에요."},
    more:"실패 신호가 오거나 정한 시간 안에 신호가 오지 않으면 만들기가 실패해요. 시간을 따로 적지 않으면 5분을 기다려요.", doc:"TemplateReference/aws-attribute-creationpolicy.html"},
  flip:{answer:"dep", key:"DB가 다 만들어진 다음에",
    text:"이번엔 설치할 프로그램이 없어요. 대신 서버가 켜지자마자 DB를 찾아서, {DB가 다 만들어진 다음에} 서버를 만들어야 해요. 템플릿에서 서버와 DB는 서로를 가리키지 않아요.", ask:"이번엔 서버에 무엇을 붙일까요?",
    lead:"기다릴 대상이 ‘설치’에서 ‘다른 자원’으로 바뀌었어요.",
    body:"서버에 DependsOn으로 DB를 적으면, DB가 만들어진 뒤에 서버를 만들기 시작해요.",
    why:{create:"서버를 완료로 보는 때를 늦춰요. 서버를 만들기 시작하는 때는 그대로예요.", upd:"업데이트할 때 쓰는 설정이에요. 처음 만들 때의 순서는 정하지 못해요."},
    more:"서버가 !Ref나 !GetAtt로 DB를 가리키면 CloudFormation이 순서를 알아서 맞춰요. 그때는 DependsOn을 적지 않아도 돼요.", doc:"TemplateReference/aws-attribute-dependson.html"},
  fig:"wait"},
 {id:"q8", stop:"아찔한 정리 시간", topic:"운영 스택을 실수에서 지키기",
  choices:{prot:["종료 방지","Termination protection · 스택에 설정"], policy:["스택 정책","Stack policy · 스택에 설정"], retain:["DeletionPolicy: Retain","DB에 설정"]},
  base:{answer:"prot", key:"통째로 지울 뻔",
    text:"연습용 [[스택|stack]]을 정리하다가 이름이 비슷한 운영 스택을 {통째로 지울 뻔}했어요. 서버도 DB도 하나도 지워지면 안 돼요.", ask:"운영 스택에 무엇을 해 둘까요?",
    lead:"‘통째로 지울 뻔’이 답을 정해요.",
    body:"종료 방지를 켜면 누가 스택을 지우려고 해도 삭제가 실패하고 스택은 그대로 남아요. 기본값은 꺼짐이라 직접 켜야 해요.",
    why:{policy:"스택을 업데이트할 때만 작동해요. 스택 삭제는 막지 못해요.", retain:"DB는 남지만 스택은 지워져요. 서버가 사라져요."},
    more:"종료 방지를 켜도 업데이트는 평소처럼 할 수 있어요.", doc:"UserGuide/using-cfn-protect-stacks.html"},
  flip:{answer:"policy", key:"업데이트하다가",
    text:"삭제는 이제 막아 뒀어요. 이번엔 서버를 고치려고 스택을 {업데이트하다가} DB까지 새 DB로 교체될까 봐 걱정이에요. 서버는 계속 고칠 수 있어야 해요.", ask:"이번엔 무엇을 해 둘까요?",
    lead:"‘업데이트하다가’가 답을 바꿨어요.",
    body:"스택 정책은 업데이트할 때 무엇을 바꿔도 되는지 정해요. DB는 막고 서버는 허용하면, DB를 교체하려는 업데이트가 거부돼요.",
    why:{prot:"스택 삭제만 막아요. 업데이트로 DB가 바뀌는 것은 막지 못해요.", retain:"스택을 지우거나 템플릿에서 DB를 뺄 때 써요. 새 DB로 교체되면서 없어지는 옛 DB에는 적용되지 않아요."},
    more:"스택 정책을 걸면 모든 자원이 기본으로 막혀요. 서버처럼 고칠 자원은 허용한다고 적어야 해요.", doc:"UserGuide/protect-stack-resources.html"},
  fig:"guard"},
];
