"use client";

/** 섹션 2 IAM 복습의 문제별 그림 — 전부 "설정을 적용해 보고 결과 확인" 이라 데이터뿐이다. */
import type { Saa02Fig } from "@/content/reviews/saa-02-commute";
import type { Cond } from "@/lib/review/commute-core";
import { SceneFigure, type FigureProps, type Res, type TryScene } from "./fig-parts";

const DENIED = "fail" as const;
const ON: readonly Res[] = [["읽기·올리기", "할 수 있음", "live"]];

const TEAM = { group: "그룹", role: "역할", shared: "함께 쓰기" };
const BLOCKED = { allow: "지우기 허용 추가", undeny: "거부 줄 빼기", again: "다시 로그인" };
const PAPERS = { nothing: "그대로", user: "서연 쪽 허용", open: "모두에게 공개" };
const MFA = { cond: "MFA 없으면 거부", always: "언제나 거부", pw: "긴 비밀번호" };
const GUEST = { role: "교차 계정 역할", key: "액세스 키", sso: "Identity Center" };
const CEILING = { scp: "SCP 거부", user: "유저 정책 허용", tower: "Control Tower" };
const WHO = { mgmt: "관리 계정 관리자", mroot: "멤버 루트 사용자", reader: "읽기 담당 유저" };
const DESK = { tower: "Control Tower", adc: "AD Connector", mad: "Managed AD" };

const SCENES: Record<Saa02Fig, Record<Cond, TryScene>> = {
  team: {
    base: {
      hint: "방법을 고르고, 한 명이 퇴사한 날을 살펴보세요.",
      options: TEAM,
      before: { title: "분석팀 5명", items: [["5명", "매일 보고서를 읽음"], ["정책", "보고서 읽기 허용"]] },
      run: "한 명이 퇴사한 날",
      ask: "한 명이 나가면 무엇을 해야 할까요?",
      after: {
        group: { title: "그룹에서 한 명을 뺌", items: [["남은 4명", "그대로 읽음", "live"], ["나간 사람", "읽을 수 없음", "dead"]], find: ["정책은 고치지 않아도 돼요", "그룹에서 사람만 뺐어요. 퇴사했다면 그 사람의 유저도 지워야 해요."] },
        role: { title: "신뢰 정책에서 한 명을 뺌", items: [["남은 4명", "매일 역할을 빌림", "warn"], ["나간 사람", "빌릴 수 없음", "dead"]], find: ["되기는 하지만 번거로워요", "매일 하는 일인데 그때마다 역할을 빌려야 해요."] },
        shared: { title: "비밀번호를 바꿔야 함", state: DENIED, items: [["남은 4명", "새 비밀번호를 받음", "warn"], ["나간 사람", "바꾸기 전까지 읽음", "bad"]], find: ["모두의 비밀번호를 바꿔야 해요", "그동안 누가 무엇을 읽었는지도 구분할 수 없어요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 배포가 끝난 다음 날을 살펴보세요.",
      options: TEAM,
      before: { title: "배포하는 한 시간", items: [["준호", "배포하는 중", "live"], ["배포 권한", "지금 필요함"]] },
      run: "다음 날이 되면",
      ask: "다음 날에도 배포 권한이 남아 있을까요?",
      after: {
        group: { title: "다음 날", items: [["준호", "아직 그룹에 있음"], ["배포 권한", "남아 있음", "bad"]], find: ["권한이 그대로 남았어요", "누군가 그룹에서 빼 줘야 없어져요."] },
        role: { title: "다음 날", items: [["준호", "평소 권한만 있음"], ["배포 권한", "만료됨", "live"]], find: ["저절로 못 쓰게 됐어요", "또 배포하려면 역할을 다시 빌리면 돼요."] },
        shared: { title: "다음 날", items: [["준호", "비밀번호를 기억함"], ["배포 권한", "언제든 씀", "bad"]], find: ["언제든 다시 들어올 수 있어요", "비밀번호를 바꿀 때까지 언제든 배포할 수 있어요."] },
      },
    },
  },
  blocked: {
    base: {
      hint: "정책을 한 군데 고치고, 다시 지워 보세요.",
      options: BLOCKED,
      before: { title: "준호의 정책", items: [["S3 모든 행동", "허용"], ["파일 지우기", "거부", "bad"]] },
      run: "보고서 지우기",
      ask: "이렇게 고치면 지울 수 있을까요?",
      after: {
        allow: { title: "거부됨", state: DENIED, items: [["S3 모든 행동", "허용"], ["파일 지우기", "허용 + 거부", "bad"]], find: ["여전히 막혀요", "허용을 몇 줄 더해도 거부 줄 하나를 이기지 못해요."] },
        undeny: { title: "통과", items: [["S3 모든 행동", "허용", "live"], ["거부 줄", "없어짐", "dead"]], find: ["이제 지워져요", "막고 있던 것은 거부 줄이었어요."] },
        again: { title: "거부됨", state: DENIED, items: [["S3 모든 행동", "허용"], ["파일 지우기", "거부", "bad"]], find: ["여전히 막혀요", "로그인 문제가 아니었어요. 정책은 그대로예요."] },
      },
    },
    flip: {
      hint: "정책을 한 군데 고치고, 다시 지워 보세요.",
      options: BLOCKED,
      before: { title: "민지의 정책", items: [["보고서 읽기", "허용"], ["보고서 지우기", "적혀 있지 않음"]] },
      run: "보고서 지우기",
      ask: "이렇게 고치면 지울 수 있을까요?",
      after: {
        allow: { title: "통과", items: [["보고서 읽기", "허용", "live"], ["보고서 지우기", "허용", "live"]], find: ["이제 지워져요", "없던 허용이 생겼어요."] },
        undeny: { title: "거부됨", state: DENIED, items: [["보고서 읽기", "허용"], ["보고서 지우기", "적혀 있지 않음", "bad"]], find: ["뺄 거부 줄이 없어요", "적혀 있지 않은 것만으로도 거부예요."] },
        again: { title: "거부됨", state: DENIED, items: [["보고서 읽기", "허용"], ["보고서 지우기", "적혀 있지 않음", "bad"]], find: ["여전히 막혀요", "로그인 문제가 아니었어요. 허용이 없어요."] },
      },
    },
  },
  twoPapers: {
    base: {
      hint: "한 가지를 고르고, 서연이 급여 파일을 읽어 보게 하세요.",
      options: PAPERS,
      before: { title: "같은 계정", items: [["서연의 정책", "이 버킷 이야기 없음"], ["버킷 정책", "서연 읽기 허용"]] },
      run: "급여 파일 읽기",
      ask: "서연이 읽을 수 있을까요?",
      after: {
        nothing: { title: "통과", items: [["서연의 정책", "이 버킷 이야기 없음"], ["버킷 정책", "서연 읽기 허용", "live"]], find: ["한쪽으로 충분해요", "같은 계정이라 버킷 정책의 허용만으로 통과해요."] },
        user: { title: "통과", items: [["서연의 정책", "읽기 허용", "live"], ["버킷 정책", "서연 읽기 허용", "live"]], find: ["통과하지만 꼭 필요하지는 않았어요", "더하기 전에도 읽을 수 있었어요."] },
        open: { title: "누구나 통과", state: DENIED, items: [["서연", "읽음"], ["모르는 사람", "함께 읽음", "bad"]], find: ["급여 파일이 모두에게 열렸어요", "서연에게 필요 없는 공개였어요."] },
      },
    },
    flip: {
      hint: "한 가지를 고르고, 다른 계정의 서연이 읽어 보게 하세요.",
      options: PAPERS,
      before: { title: "서로 다른 계정", items: [["개발 계정", "서연의 정책에 허용 없음"], ["운영 계정", "버킷 정책이 서연 허용"]] },
      run: "급여 파일 읽기",
      ask: "서연이 읽을 수 있을까요?",
      after: {
        nothing: { title: "거부됨", state: DENIED, items: [["개발 계정", "허용 없음", "bad"], ["운영 계정", "버킷 정책이 서연 허용"]], find: ["한쪽만으로는 안 돼요", "서연이 속한 계정에서도 허용해야 해요."] },
        user: { title: "통과", items: [["개발 계정", "서연의 정책이 허용", "live"], ["운영 계정", "버킷 정책이 서연 허용", "live"]], find: ["양쪽이 모두 허용했어요", "계정이 다르면 이렇게 두 허용이 모두 필요해요."] },
        open: { title: "누구나 읽을 수 있음", state: DENIED, items: [["모르는 사람", "로그인 없이 읽음", "bad"], ["서연의 유저로 요청", "여전히 거부됨", "bad"]], find: ["급여 파일이 모두에게 열렸어요", "서연의 정책에는 여전히 허용이 없어서, 자기 유저로 요청하면 거부돼요."] },
      },
    },
  },
  mfa: {
    base: {
      hint: "더할 것을 고르고, MFA를 한 사람과 안 한 사람이 지워 보게 하세요.",
      options: MFA,
      before: { title: "팀의 정책: S3 모든 행동 허용", items: [["MFA 안 함", "지울 수 있음"], ["MFA 함", "지울 수 있음"]] },
      run: "두 사람이 파일 지우기",
      ask: "누가 지울 수 있을까요?",
      after: {
        cond: { title: "조건에 따라 달라짐", items: [["MFA 안 함", "거부됨", "bad"], ["MFA 함", "지움", "live"]], find: ["한 번 더 확인한 사람만 지워요", "MFA를 하면 조건이 맞지 않아서 거부 줄이 효력을 잃어요."] },
        always: { title: "둘 다 거부됨", state: DENIED, items: [["MFA 안 함", "거부됨", "bad"], ["MFA 함", "거부됨", "bad"]], find: ["MFA를 한 사람까지 막혔어요", "조건이 없으면 거부 줄은 언제나 효력이 있어요."] },
        pw: { title: "둘 다 지움", items: [["MFA 안 함", "지움", "bad"], ["MFA 함", "지움"]], find: ["달라진 것이 없어요", "로그인한 뒤에는 누구나 지울 수 있어요."] },
      },
    },
    flip: {
      hint: "더할 것을 고르고, MFA를 한 사람이 일해 보게 하세요.",
      options: MFA,
      before: { title: "팀의 정책: S3 모든 행동 허용", items: [["읽기·올리기", "해야 함"], ["지우기", "막아야 함"]] },
      run: "MFA를 하고 일하기",
      ask: "MFA를 한 사람도 지우지 못할까요?",
      after: {
        cond: { title: "지우기가 됨", state: DENIED, items: [...ON, ["지우기", "할 수 있음", "bad"]], find: ["MFA를 하면 지울 수 있어요", "조건이 맞지 않으면 거부 줄은 없는 것과 같아요."] },
        always: { title: "지우기만 막힘", items: [...ON, ["지우기", "거부됨", "live"]], find: ["지우기만 막혔어요", "거부 줄에 적은 행동만 막고, 나머지 일은 그대로 할 수 있어요."] },
        pw: { title: "지우기가 됨", state: DENIED, items: [...ON, ["지우기", "할 수 있음", "bad"]], find: ["그대로 지울 수 있어요", "로그인만 까다로워졌어요."] },
      },
    },
  },
  guest: {
    base: {
      hint: "방법을 고르고, 감사가 끝난 뒤 예전 자격 증명이 새어 나갔다고 해 보세요.",
      options: GUEST,
      before: { title: "감사하는 동안", items: [["업체의 계정", "우리 기록을 읽어야 함"], ["우리 계정", "기록이 있음"]] },
      run: "며칠 뒤, 예전 자격 증명이 새어 나감",
      ask: "훔친 사람이 우리 기록을 읽을 수 있을까요?",
      after: {
        role: { title: "만료된 자격 증명", items: [["훔친 사람", "만료돼서 못 씀", "live"], ["우리 기록", "안전함", "live"]], find: ["오래 쓰는 비밀이 없어요", "만료되기 전에 새어 나가면 그때까지는 쓸 수 있어요. 하지만 액세스 키와 달리 시간이 지나면 저절로 막혀요."] },
        key: { title: "살아 있는 키", state: DENIED, items: [["훔친 사람", "키로 들어옴", "bad"], ["우리 기록", "읽힘", "bad"]], find: ["키를 지울 때까지 열려 있어요", "새어 나간 것을 모르면 계속 읽혀요."] },
        sso: { title: "맞지 않는 도구", state: DENIED, items: [["업체의 직원", "우리 직원 명부에 넣어야 함", "warn"], ["업체의 프로그램", "자기 계정으로 못 들어옴", "bad"]], find: ["우리 직원용 입구예요", "이미 있는 업체의 AWS 계정을 쓰지 못해요."] },
      },
    },
    flip: {
      hint: "방법을 고르고, 직원 300명이 출근하게 해 보세요.",
      options: GUEST,
      before: { title: "출근 전", items: [["직원 300명", "맡은 계정이 저마다 다름"], ["AWS 계정", "40개"]] },
      run: "300명 출근",
      ask: "한 번 로그인해서 맡은 계정에 들어갈 수 있을까요?",
      after: {
        role: { title: "역할만 있음", items: [["직원 300명", "로그인은 따로 준비", "warn"], ["계정 40개", "역할을 저마다 만듦", "warn"]], find: ["로그인을 모아 주지는 않아요", "누가 어느 계정을 맡는지도 직접 관리해야 해요."] },
        key: { title: "키가 너무 많음", state: DENIED, items: [["직원 300명", "키를 여러 개 보관", "bad"], ["계정 40개", "유저를 저마다 만듦", "bad"]], find: ["지킬 키가 수백 개예요", "퇴사할 때마다 모두 찾아 지워야 해요."] },
        sso: { title: "한 번 로그인", items: [["직원 300명", "한 번 로그인", "live"], ["계정 40개", "배정된 곳만 열림", "live"]], find: ["맡은 계정만 보여요", "퇴사하면 한곳에서 막으면 돼요."] },
      },
    },
  },
  ceiling: {
    base: {
      hint: "한 가지를 고르고, 멤버 계정의 관리자가 기록을 꺼 보게 하세요.",
      options: CEILING,
      before: { title: "멤버 계정", items: [["관리자", "모든 행동 허용"], ["활동 기록", "켜져 있음"]] },
      run: "관리자가 기록 끄기",
      ask: "관리자를 막을 수 있을까요?",
      after: {
        scp: { title: "거부됨", items: [["관리자", "SCP에 막힘"], ["활동 기록", "켜져 있음", "live"]], find: ["관리자도 못 꺼요", "계정 안의 어떤 허용도 SCP의 거부를 넘지 못해요."] },
        user: { title: "꺼짐", state: DENIED, items: [["관리자", "모든 행동 허용"], ["활동 기록", "꺼짐", "bad"]], find: ["막지 못했어요", "허용을 더하는 것으로는 아무것도 막을 수 없어요."] },
        tower: { title: "일이 커짐", items: [["환경 전체", "새로 꾸려야 함", "warn"], ["활동 기록", "그다음에 지켜짐"]], find: ["할 수는 있지만 일이 커요", "막을 행동이 하나라면 SCP 한 줄로 끝나요."] },
      },
    },
    flip: {
      hint: "한 가지를 고르고, 서연이 서버를 만들어 보게 하세요.",
      options: CEILING,
      before: { title: "멤버 계정", items: [["SCP", "모든 행동 허용"], ["서연의 정책", "보고서 읽기만"]] },
      run: "서버 만들기",
      ask: "서연이 서버를 만들 수 있을까요?",
      after: {
        scp: { title: "거부됨", state: DENIED, items: [["SCP", "더 좁아짐", "bad"], ["서연의 정책", "보고서 읽기만"]], find: ["더 막히기만 했어요", "SCP는 권한을 주지 않아요."] },
        user: { title: "통과", items: [["SCP", "상한선 안", "live"], ["서연의 정책", "서버 만들기 허용", "live"]], find: ["둘 다 허용해서 통과해요", "상한선 안에 있고, 권한도 생겼어요."] },
        tower: { title: "거부됨", state: DENIED, items: [["SCP", "모든 행동 허용"], ["서연의 정책", "보고서 읽기만", "bad"]], find: ["서연의 권한은 그대로예요", "한 사람의 권한을 주는 도구가 아니에요."] },
      },
    },
  },
  whoStops: {
    base: {
      hint: "사람을 고르고, 기록을 꺼 보세요.",
      options: WHO,
      before: { title: "SCP: 기록 끄기 거부", items: [["SCP", "조직 전체에 붙음"], ["활동 기록", "켜져 있음"]] },
      run: "활동 기록 끄기",
      ask: "이 사람은 기록을 끌 수 있을까요?",
      after: {
        mgmt: { title: "꺼짐", state: DENIED, items: [["SCP", "관리 계정에는 적용 안 됨", "dead"], ["활동 기록", "꺼짐", "bad"]], find: ["그대로 꺼졌어요", "관리 계정에는 SCP가 닿지 않아요."] },
        mroot: { title: "거부됨", items: [["SCP", "거부", "live"], ["활동 기록", "켜져 있음", "live"]], find: ["루트 사용자도 막혔어요", "SCP는 멤버 계정의 루트 사용자에게도 적용돼요."] },
        reader: { title: "거부됨", items: [["SCP", "거부", "live"], ["유저의 정책", "허용 없음"]], find: ["두 군데에서 막혔어요", "SCP도 거부하고, 자기 정책에도 허용이 없어요."] },
      },
    },
    flip: {
      hint: "사람을 고르고, SCP를 뗀 뒤 기록을 꺼 보세요.",
      options: WHO,
      before: { title: "SCP를 떼기 전", items: [["SCP", "곧 뗄 예정"], ["활동 기록", "켜져 있음"]] },
      run: "SCP를 떼고 기록 끄기",
      ask: "떼기 전에는 어땠고, 뗀 뒤에는 어떨까요?",
      after: {
        mgmt: { title: "꺼짐", state: DENIED, items: [["떼기 전", "끌 수 있음"], ["뗀 뒤", "끌 수 있음"]], find: ["전에도 끌 수 있었어요", "SCP가 처음부터 적용되지 않았어요."] },
        mroot: { title: "꺼짐", state: DENIED, items: [["떼기 전", "못 끔"], ["뗀 뒤", "끌 수 있음", "bad"]], find: ["SCP만 막고 있었어요", "루트 사용자는 계정의 모든 것을 할 수 있어요."] },
        reader: { title: "거부됨", items: [["떼기 전", "못 끔"], ["뗀 뒤", "못 끔", "live"]], find: ["떼도 그대로예요", "자기 정책에 허용이 없으면 거부예요."] },
      },
    },
  },
  desk: {
    base: {
      hint: "도구를 고르고, 새 팀의 계정을 만들어 보세요.",
      options: DESK,
      before: { title: "새 팀이 생김", items: [["새 계정", "아직 없음"], ["보안 기준", "계정마다 필요함"]] },
      run: "새 계정 만들기",
      ask: "기준을 갖춘 계정이 나올까요?",
      after: {
        tower: { title: "기준을 갖춘 계정", items: [["새 계정", "만들어짐", "live"], ["보안 기준", "처음부터 적용됨", "live"]], find: ["같은 기준으로 만들어져요", "로그 보관과 보안 기준을 손으로 맞추지 않아도 돼요."] },
        adc: { title: "로그인 연결만 생김", items: [["새 계정", "직접 만들어야 함", "bad"], ["회사 명부", "로그인에 이어짐"]], find: ["계정은 그대로 없어요", "로그인을 이어 주는 도구예요."] },
        mad: { title: "명부만 생김", items: [["새 계정", "직접 만들어야 함", "bad"], ["새 명부", "AWS 안에 생김"]], find: ["계정은 그대로 없어요", "직원 명부를 두는 서비스예요."] },
      },
    },
    flip: {
      hint: "도구를 고르고, 직원이 원격 데스크톱에 로그인하게 해 보세요.",
      options: DESK,
      before: { title: "로그인 전", items: [["회사 서버", "직원 명부가 있음"], ["AWS", "명부를 두면 안 됨"]] },
      run: "회사 아이디로 로그인",
      ask: "명부는 어디에 있고, 로그인은 될까요?",
      after: {
        tower: { title: "로그인 안 됨", state: DENIED, items: [["회사 서버", "이어지지 않음", "bad"], ["AWS", "계정 환경만 꾸려짐"]], find: ["회사 명부와 이어지지 않았어요", "계정 환경을 꾸리는 도구예요."] },
        adc: { title: "로그인됨", items: [["회사 서버", "명부로 확인해 줌", "live"], ["AWS", "저장한 명부 없음", "live"]], find: ["물어보기만 해요", "로그인할 때마다 회사 명부에 확인해요."] },
        mad: { title: "AWS에 명부가 생김", state: DENIED, items: [["회사 서버", "명부가 있음"], ["AWS", "새 명부가 생김", "bad"]], find: ["조건과 어긋나요", "AWS 안에 명부를 두는 서비스예요."] },
      },
    },
  },
};

export function Saa02Figure({ fig, cond, live, picked }: FigureProps<Saa02Fig>) {
  return <SceneFigure scene={SCENES[fig][cond]} live={live} picked={picked} />;
}
