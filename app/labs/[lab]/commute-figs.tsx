"use client";

/**
 * 출퇴근 복습의 문제별 그림. 조작은 전부 탭이다(끌기 없음 — 그림 위에서 스크롤이 먹어야 한다).
 * `live=false` 는 답하기 전의 "지금 상황" 그림이라 컨트롤을 내지 않는다.
 * 내 상태만 갖고, 문제·단계가 바뀌면 부모가 `key` 로 새로 만든다.
 */
import { useState } from "react";
import type { Choice, Cond, ReviewQuestion } from "@/lib/review/commute-core";

function Find({ title, body }: { title: string; body: string }) {
  return (
    <div className="rv-find" aria-live="polite">
      <b>{title}</b>
      <br />
      {body}
    </div>
  );
}

/* ── q1: 비교 렌즈 ── */
const LENS_VALUES: Record<Cond, string[][]> = {
  base: [["켬", "443만"], ["끔", "443만"], ["끔", "443만"]],
  flip: [["없음", "없음"], ["끔", "443만"], ["끔", "443, 22"]],
};
const LENS_COLUMNS = ["새 템플릿", "지금 템플릿", "실제 자원"];
const LENS_ROWS = ["DB 암호화", "허용 포트"];
const LENS_PAIRS = ["새 ↔ 지금 템플릿", "지금 템플릿 ↔ 실제"];
const LENS_FIND: Record<Cond, [string, string][]> = {
  base: [
    ["변경 세트: DB가 교체될 예정", "반영하면 새 DB를 만들고 지금 DB를 지워요. 백업해 두지 않으면 데이터를 잃어요."],
    ["드리프트 감지: 차이 없음", "아직 반영하지 않았으니 실제 DB는 지금 템플릿과 같아요."],
  ],
  flip: [
    ["변경 세트: 비교할 새 템플릿이 없음", "배포하려는 변경이 없어서 미리 볼 것도 없어요."],
    ["드리프트 감지: 허용 포트가 다름", "템플릿은 443만 허용하는데, 실제로는 22도 열려 있어요."],
  ],
};

function Lens({ cond, live }: { cond: Cond; live: boolean }) {
  // 처음 값 = 지금 상황이 답으로 삼는 비교 (base: 지금↔실제, flip: 새↔지금)
  const [pair, setPair] = useState(cond === "base" ? 1 : 0);
  const v = LENS_VALUES[cond];
  const off = (i: number) => live && i !== pair && i !== pair + 1;
  const diff = (i: number, j: number) =>
    live && !off(i) && v[pair][j] !== v[pair + 1][j] && v[pair][j] !== "없음";
  return (
    <>
      {live && (
        <>
          <p className="rv-do">비교할 두 칸을 골라 어디가 다른지 찾아보세요.</p>
          <div className="rv-seg" role="group" aria-label="비교할 두 칸">
            {LENS_PAIRS.map((label, n) => (
              <button key={label} type="button" aria-pressed={pair === n} onClick={() => setPair(n)}>
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="rv-grid3">
        {LENS_COLUMNS.map((t, i) => (
          <b key={t} className={off(i) ? "rv-off" : undefined}>
            {t}
          </b>
        ))}
        {LENS_ROWS.map((row, j) =>
          LENS_COLUMNS.map((t, i) => (
            <div key={`${t}-${row}`} className={off(i) ? "rv-cell rv-off" : "rv-cell"} data-d={diff(i, j) || undefined}>
              {row}
              <b>{v[i][j]}</b>
            </div>
          )),
        )}
      </div>
      {live && <Find title={LENS_FIND[cond][pair][0]} body={LENS_FIND[cond][pair][1]} />}
    </>
  );
}

/* ── q2 처음: 계정 × 리전 ── */
const REGIONS = ["서울", "도쿄", "싱가포르"];
const ACCOUNTS = ["계정 A", "계정 B"];

function AccountMap({ live }: { live: boolean }) {
  const [regions, setRegions] = useState([true, false, false]);
  const [accounts, setAccounts] = useState([true, false]);
  const [version, setVersion] = useState(1);
  const count = regions.filter(Boolean).length * accounts.filter(Boolean).length;
  const toggle = (set: typeof setRegions, i: number) => set((list) => list.map((on, n) => (n === i ? !on : on)));
  const head = (label: string, on: boolean, press: () => void) =>
    live ? (
      <button type="button" className="rv-head" aria-pressed={on} onClick={press}>
        {label}
      </button>
    ) : (
      <span className="rv-head">
        {label}
      </span>
    );

  let find: [string, string];
  if (!count) find = ["배포할 곳이 없어요", "리전과 계정을 하나 이상 골라 주세요."];
  else if (version === 2)
    find = [
      `템플릿을 한 번 고쳐 ${count}곳에 반영`,
      count < 6 ? "리전과 계정을 더 켜면 그곳에도 같은 스택이 생겨요." : "곳마다 따로 배포하지 않아도 돼요.",
    ];
  else
    find = [
      `템플릿 1개로 스택 ${count}개`,
      count === 6 ? "계정 2개 × 리전 3곳이에요. 이제 템플릿을 고쳐 보세요." : "계정과 리전이 만나는 칸마다 스택이 하나씩 생겨요.",
    ];

  return (
    <>
      {live && <p className="rv-do">리전과 계정 이름을 눌러 배포할 곳을 넓혀 보세요.</p>}
      <div className="rv-map">
        <span />
        {REGIONS.map((label, i) => (
          <div key={label}>{head(label, regions[i], () => toggle(setRegions, i))}</div>
        ))}
        {ACCOUNTS.map((label, y) => (
          <div key={label} className="rv-row">
            <div>{head(label, accounts[y], () => toggle(setAccounts, y))}</div>
            {REGIONS.map((region, x) => {
              // 답하기 전에는 아무 데도 배포돼 있지 않다 — 켜 두면 답을 미리 알려 준다
              const on = live && regions[x] && accounts[y];
              return (
                <span key={region} className="rv-spot" data-on={on || undefined} data-v2={(on && version === 2) || undefined}>
                  {on ? `스택 v${version}` : live ? "" : "·"}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {live && (
        <>
          <button type="button" className="rv-btn rv-gap" data-v="line" disabled={!count} onClick={() => setVersion(3 - version)}>
            {version === 1 ? "템플릿을 v2로 고치기" : "템플릿을 v1로 되돌리기"}
          </button>
          <Find title={find[0]} body={find[1]} />
        </>
      )}
    </>
  );
}

/* ── q2 바뀐: 스택 사이 연결선 ── */
function Cable({ live }: { live: boolean }) {
  const [tokyo, setTokyo] = useState(false);
  return (
    <>
      {live && (
        <>
          <p className="rv-do">결제 스택을 도쿄로 옮겨 보세요. 연결이 어떻게 될까요?</p>
          <div className="rv-seg" role="group" aria-label="결제 스택 위치">
            {["결제 스택: 서울", "도쿄"].map((label, n) => (
              <button key={label} type="button" aria-pressed={tokyo === Boolean(n)} onClick={() => setTokyo(Boolean(n))}>
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="rv-lanes">
        <span className="rv-lane">서울</span>
        <span className="rv-lane">도쿄</span>
        <div className="rv-node">
          네트워크 스택<small>VPC ID를 만듦</small>
        </div>
        {/* 답하기 전에는 두 상자의 간격만 둔다 — 선을 그리면 이미 전달된 것처럼 보인다 */}
        <div className="rv-wire" data-ok={!tokyo || undefined}>
          {live && (
            <>
              <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                {tokyo ? (
                  <>
                    <path d="M25 0C25 24 75 16 75 40" vectorEffect="non-scaling-stroke" />
                    {/* 점선이 상자 앞에서 끊기지 않게 양 끝은 이어 긋는다 */}
                    <path className="rv-end" d="M25 0C25 24 75 16 75 40" vectorEffect="non-scaling-stroke" />
                    <path className="rv-end" d="M75 40C75 16 25 24 25 0" vectorEffect="non-scaling-stroke" />
                  </>
                ) : (
                  <path d="M25 0L25 40" vectorEffect="non-scaling-stroke" />
                )}
              </svg>
              <b>{tokyo ? "연결 안 됨" : "VPC ID 전달"}</b>
            </>
          )}
        </div>
        <div className="rv-node rv-pay" data-to={tokyo || undefined}>
          결제 스택<small>VPC ID가 필요함</small>
        </div>
      </div>
      {live &&
        (tokyo ? (
          <Find
            title="Export 연결이 끊겨요"
            body="Export와 Fn::ImportValue는 같은 계정, 같은 리전에서만 이어져요. 리전을 넘을 때는 Fn::GetStackOutput이라는 다른 함수가 있어요."
          />
        ) : (
          <Find title="연결됐어요" body="네트워크 스택이 내보낸 VPC ID를 결제 스택이 가져와요." />
        ))}
    </>
  );
}

/* ── q3: 스택 삭제 ── */
const SETTINGS: Record<string, string> = { retain: "Retain", snap: "Snapshot", prot: "종료 방지" };

function Remove({ cond, live, picked }: { cond: Cond; live: boolean; picked: Choice | null }) {
  const [setting, setSetting] = useState(picked ?? "retain");
  const [state, setState] = useState<"on" | "gone" | "fail">("on");
  const gone = state === "gone";
  const db = !gone
    ? (["", "DB", "켜져 있음"] as const)
    : setting === "retain"
      ? (["live", "DB", "켜져 있음 · 요금 계속"] as const)
      : (["snap", "DB 스냅샷", "DB는 삭제 · 보관 요금"] as const);

  let find: [string, string];
  if (state === "on") find = [`설정: ${SETTINGS[setting]}`, "스택을 삭제하면 DB가 어떻게 될까요?"];
  else if (setting === "retain")
    find = ["DB가 켜진 채 남았어요", cond === "base" ? "정산팀이 계속 접속할 수 있어요. 요금도 계속 나와요." : "접속할 사람이 없는데도 DB 요금이 계속 나와요."];
  else if (setting === "snap")
    find = ["백업만 남았어요", cond === "flip" ? "DB 요금은 멈췄어요. 필요하면 스냅샷으로 새 DB를 만들어요." : "DB가 사라져 정산팀이 접속할 수 없어요."];
  else find = ["아무것도 지워지지 않았어요", "종료 방지가 켜져 있으면 스택 삭제가 실패해요."];

  return (
    <>
      {live && (
        <>
          <p className="rv-do">설정을 고르고 스택을 삭제해 보세요.</p>
          <div className="rv-seg" role="group" aria-label="삭제 설정">
            {Object.entries(SETTINGS).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={setting === id}
                onClick={() => {
                  setSetting(id);
                  setState("on");
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="rv-stack" data-state={state}>
        <span>{gone ? "스택 삭제됨" : state === "fail" ? "서버 스택 · 삭제 실패" : "서버 스택"}</span>
        <div className="rv-res" data-r={gone ? "dead" : undefined}>
          웹 서버<small>{gone ? "삭제됨" : "켜져 있음"}</small>
        </div>
        <div className="rv-res" data-r={db[0] || undefined}>
          {db[1]}
          <small>{db[2]}</small>
        </div>
      </div>
      {live && (
        <>
          <button
            type="button"
            className="rv-btn rv-gap"
            data-v="line"
            onClick={() => setState(state !== "on" ? "on" : setting === "prot" ? "fail" : "gone")}
          >
            {state === "on" ? "스택 삭제" : "삭제 전으로 되돌리기"}
          </button>
          <Find title={find[0]} body={find[1]} />
        </>
      )}
    </>
  );
}

/* ── q4~q8 공용 조각 ── */
function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="rv-seg" role="group" aria-label={label}>
      {(Object.entries(options) as [T, string][]).map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** 자원 한 칸 — [이름, 상태, 모양]. 모양은 review.css 의 `.rv-res[data-r]`. */
type Res = readonly [name: string, note: string, look?: "dead" | "live" | "warn" | "bad"];
type StackState = "on" | "gone" | "fail";

function StackBox({ title, state = "on", items }: { title: string; state?: StackState; items: readonly Res[] }) {
  return (
    <div className="rv-stack" data-state={state}>
      <span>{title}</span>
      {items.map(([name, note, look]) => (
        <div key={name} className="rv-res" data-r={look}>
          {name}
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}

/** 설정을 고르고 → 실행해 보는 그림(q4·q8)의 한 장면. */
interface Scene {
  title: string;
  state?: StackState;
  items: readonly Res[];
  find: [title: string, body: string];
}

/** 설정 하나를 고르고 버튼으로 결과를 본다. `after` 에 없는 설정은 고를 수 없는 옵션이다. */
function TryIt<T extends string>({
  live,
  hint,
  options,
  initial,
  before,
  after,
  run,
  undo,
  ask,
  blocked,
}: {
  live: boolean;
  hint: string;
  options: Record<T, string>;
  initial: T;
  before: Omit<Scene, "find">;
  after: Partial<Record<T, Scene>>;
  run: string;
  undo: string;
  ask: string;
  blocked?: [string, string];
}) {
  const [setting, setSetting] = useState<T>(initial);
  const [ran, setRan] = useState(false);
  const result = after[setting];
  const scene = ran && result ? result : before;
  const find: [string, string] = !result && blocked ? blocked : ran && result ? result.find : [`설정: ${options[setting]}`, ask];
  return (
    <>
      {live && (
        <>
          <p className="rv-do">{hint}</p>
          <Seg
            label="설정"
            options={options}
            value={setting}
            onChange={(id) => {
              setSetting(id);
              setRan(false);
            }}
          />
        </>
      )}
      <StackBox title={scene.title} state={scene.state} items={scene.items} />
      {live && (
        <>
          <button type="button" className="rv-btn rv-gap" data-v="line" disabled={!result} onClick={() => setRan(!ran)}>
            {ran ? undo : run}
          </button>
          <Find title={find[0]} body={find[1]} />
        </>
      )}
    </>
  );
}

/* ── q4: 실패한 뒤 남는 것 ── */
const FAIL_OPTIONS = { back: "전체 롤백", keep: "성공한 것 유지", del: "스택까지 삭제" };
type FailOption = keyof typeof FAIL_OPTIONS;
const FAIL_BEFORE: Record<Cond, Omit<Scene, "find">> = {
  base: { title: "새 공연장 스택 · 만들기 전", items: [["서버", "아직 없음", "dead"], ["DB", "아직 없음", "dead"]] },
  flip: { title: "운영 스택 · v1", items: [["서버", "v1 · 켜져 있음"], ["DB", "v1 · 켜져 있음"]] },
};
const FAIL_AFTER: Record<Cond, Partial<Record<FailOption, Scene>>> = {
  base: {
    back: {
      title: "빈 스택만 남음",
      state: "gone",
      items: [["서버", "만들었다가 삭제", "dead"], ["DB", "만들지 못함", "dead"]],
      find: ["성공한 서버까지 지웠어요", "빈 스택을 지우고 처음부터 다시 만들어야 해요. 서버도 40분을 다시 기다려요."],
    },
    keep: {
      title: "스택 · DB에서 멈춤",
      state: "fail",
      items: [["서버", "그대로 남음", "live"], ["DB", "실패", "bad"]],
      find: ["DB부터 이어서 만들 수 있어요", "원인을 고치고 다시 시도하면 돼요. 서버는 다시 만들지 않아요."],
    },
    del: {
      title: "스택도 삭제됨",
      state: "gone",
      items: [["서버", "만들었다가 삭제", "dead"], ["DB", "만들지 못함", "dead"]],
      find: ["아무것도 남지 않았어요", "빈 스택을 따로 지울 일은 없지만, 이어서 만들 것도 없어요."],
    },
  },
  flip: {
    back: {
      title: "운영 스택 · v1로 돌아옴",
      items: [["서버", "v1 · 되돌림", "live"], ["DB", "v1 · 그대로", "live"]],
      find: ["저절로 예전 모습이 됐어요", "먼저 v2로 바뀐 서버도 함께 되돌렸어요. 사람이 누를 일은 없어요."],
    },
    keep: {
      title: "운영 스택 · 멈춤",
      state: "fail",
      items: [["서버", "v2 · 바뀐 채 남음", "warn"], ["DB", "v1 · 실패", "bad"]],
      find: ["v1과 v2가 섞인 채 멈췄어요", "사람이 롤백을 눌러야 업데이트 전으로 돌아가요."],
    },
  },
};

function Rollback({ cond, live, picked }: { cond: Cond; live: boolean; picked: Choice | null }) {
  return (
    <TryIt
      live={live}
      hint="옵션을 고르고 DB를 실패시켜 보세요."
      options={FAIL_OPTIONS}
      initial={(picked as FailOption | null) ?? "back"}
      before={FAIL_BEFORE[cond]}
      after={FAIL_AFTER[cond]}
      run={cond === "base" ? "만들다가 DB에서 실패" : "v2로 업데이트하다가 DB에서 실패"}
      undo="시작 전으로 되돌리기"
      ask="서버는 성공하고 DB에서 실패하면 무엇이 남을까요?"
      blocked={["업데이트에는 없는 옵션이에요", "‘스택까지 삭제’는 스택을 처음 만들 때만 고를 수 있어요."]}
    />
  );
}

/* ── q5 처음: 리전으로 찾는 표 ── */
const SIZE_BY_REGION = [
  ["서울", "t3.large"],
  ["도쿄", "t3.large"],
  ["오사카", "t3.small"],
  ["싱가포르", "t3.medium"],
  ["시드니", "t3.small"],
  ["뭄바이", "t3.medium"],
] as const;

function SizeTable({ live }: { live: boolean }) {
  const [at, setAt] = useState(0);
  const [region, size] = SIZE_BY_REGION[at];
  return (
    <>
      {live ? (
        <p className="rv-do">스택을 만들 리전을 눌러 보세요.</p>
      ) : (
        <p className="rv-do">리전마다 정해 둔 서버 크기</p>
      )}
      <div className="rv-pick">
        {SIZE_BY_REGION.map(([name, value], n) =>
          live ? (
            <button key={name} type="button" className="rv-head" aria-pressed={n === at} onClick={() => setAt(n)}>
              {name}
              <small>{value}</small>
            </button>
          ) : (
            <span key={name} className="rv-head">
              {name}
              <small>{value}</small>
            </span>
          ),
        )}
      </div>
      {live && (
        <Find
          title={`${region}에 만들면 ${size}`}
          body={`매핑 표에서 ‘${region}’ 줄을 찾아 크기를 꺼냈어요. 사람은 크기를 입력하지 않았어요.`}
        />
      )}
    </>
  );
}

/* ── q5 바뀐: 있고 없고 ── */
const WHEN_OPTIONS = { none: "조건 없음", prod: "운영일 때만", dev: "개발일 때만" };
type When = keyof typeof WHEN_OPTIONS;
const WHEN_FIND: Record<When, [string, string]> = {
  none: ["두 곳 모두 만들어졌어요", "템플릿에 적은 자원은 조건이 없으면 항상 만들어요."],
  prod: ["운영에만 만들어졌어요", "‘운영인가요?’의 답이 개발에서는 ‘아니요’라서 만들지 않아요."],
  dev: ["반대로 됐어요", "질문을 바꾸면 만들어지는 곳도 바뀌어요. 필요한 곳은 운영이에요."],
};

function OnlyWhen({ live }: { live: boolean }) {
  const [when, setWhen] = useState<When>("none");
  const archive = (env: "dev" | "prod"): Res => {
    if (!live) return ["보관함", env === "prod" ? "필요함" : "없어야 함", env === "prod" ? undefined : "dead"];
    const made = when === "none" || when === env;
    if (!made) return ["보관함", "만들지 않음", "dead"];
    return ["보관함", "만들어짐", env === "prod" ? "live" : "warn"];
  };
  return (
    <>
      {live && (
        <>
          <p className="rv-do">보관함에 조건을 붙여 보세요.</p>
          <Seg label="보관함에 붙일 조건" options={WHEN_OPTIONS} value={when} onChange={setWhen} />
        </>
      )}
      <div className="rv-two">
        <StackBox title="개발 스택" items={[["서버", "켜져 있음"], archive("dev")]} />
        <StackBox title="운영 스택" items={[["서버", "켜져 있음"], archive("prod")]} />
      </div>
      {live && <Find title={WHEN_FIND[when][0]} body={WHEN_FIND[when][1]} />}
    </>
  );
}

/* ── q6: 암호가 보이는 곳 ── */
const SECRET_OPTIONS = { ref: "동적 참조", echo: "NoEcho", def: "기본값" };
type SecretOption = keyof typeof SECRET_OPTIONS;
const SECRET_PLACES = ["템플릿 파일", "입력칸", "콘솔"];
const SECRET_WANT: Record<Cond, string[]> = {
  base: ["적지 않기", "적지 않기", "안 보이기"],
  flip: ["적지 않기", "직접 넣기", "안 보이기"],
};
const SECRET_CELLS: Record<SecretOption, string[]> = {
  ref: ["꺼낼 곳만", "없음", "암호 없음"],
  echo: ["암호 없음", "직접 넣음", "*****"],
  def: ["암호 그대로", "채워져 있음", "암호 그대로"],
};
const SECRET_FIND: Record<Cond, Record<SecretOption, [string, string]>> = {
  base: {
    ref: ["세 곳 모두 암호가 없어요", "템플릿에는 꺼낼 곳만 적혀 있어요. DB를 만들 때 CloudFormation이 값을 꺼내 넣어요."],
    echo: ["사람이 암호를 넣어야 해요", "콘솔에서는 별표로 가려지지만, 입력칸에는 누군가 암호를 적어야 해요."],
    def: ["템플릿에 암호가 적혀요", "입력하지 않아도 되는 대신, 파일을 보는 사람은 암호도 봐요."],
  },
  flip: {
    ref: ["꺼내 올 암호가 없어요", "보관 서비스에 암호를 먼저 넣어 뒀을 때 쓸 수 있어요."],
    echo: ["넣은 암호를 콘솔에서 가려요", "만드는 사람이 정한 암호를 받고, 콘솔에는 별표로 보여 줘요."],
    def: ["콘솔에 암호가 보여요", "미리 적어 둔 값이라 템플릿 파일에도 암호가 남아요."],
  },
};

function Secret({ cond, live, picked }: { cond: Cond; live: boolean; picked: Choice | null }) {
  const [way, setWay] = useState<SecretOption>((picked as SecretOption | null) ?? "ref");
  const cells = live ? SECRET_CELLS[way] : SECRET_WANT[cond];
  const find = SECRET_FIND[cond][way];
  return (
    <>
      {live ? (
        <>
          <p className="rv-do">방법을 바꾸며 암호가 어디에 나타나는지 보세요.</p>
          <Seg label="암호를 넣는 방법" options={SECRET_OPTIONS} value={way} onChange={setWay} />
        </>
      ) : (
        <p className="rv-do">암호를 이렇게 다루고 싶어요</p>
      )}
      <div className="rv-grid3">
        {SECRET_PLACES.map((place) => (
          <b key={place}>{place}</b>
        ))}
        {cells.map((value, i) => (
          <div key={SECRET_PLACES[i]} className="rv-cell rv-tall" data-d={(live && value === "암호 그대로") || undefined}>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {live && <Find title={find[0]} body={find[1]} />}
    </>
  );
}

/* ── q7 처음: 완료로 보는 때 ── */
const SIGNAL_OPTIONS = { off: "CreationPolicy 없음", on: "있음" };
const INSTALL_OPTIONS = { doing: "설치 중", ok: "설치 성공", bad: "설치 실패" };
type Install = keyof typeof INSTALL_OPTIONS;
const SIGNAL_VIEW: Record<keyof typeof SIGNAL_OPTIONS, Record<Install, { stack: Res; find: [string, string] }>> = {
  off: {
    doing: { stack: ["스택", "완료", "warn"], find: ["설치 중인데 벌써 완료예요", "서버가 켜지면 만들기가 끝났다고 봐요."] },
    ok: { stack: ["스택", "완료", "live"], find: ["이번에는 맞았어요", "설치를 기다린 것은 아니에요. 서버가 켜졌을 때 이미 완료였어요."] },
    bad: { stack: ["스택", "완료", "warn"], find: ["설치가 실패했는데 완료예요", "스택은 서버 안에서 무슨 일이 있었는지 몰라요."] },
  },
  on: {
    doing: { stack: ["스택", "만드는 중"], find: ["신호를 기다리고 있어요", "성공 신호가 올 때까지 완료로 바꾸지 않아요."] },
    ok: { stack: ["스택", "완료", "live"], find: ["신호를 받고 완료했어요", "설치가 끝난 뒤 cfn-signal이 성공 신호를 보냈어요."] },
    bad: { stack: ["스택", "실패 · 롤백", "bad"], find: ["설치 실패를 스택도 알아요", "실패 신호를 받아서 만들기를 실패로 끝내고 롤백해요."] },
  },
};

function Signal({ live }: { live: boolean }) {
  const [policy, setPolicy] = useState<keyof typeof SIGNAL_OPTIONS>("off");
  const [install, setInstall] = useState<Install>("bad");
  const view = SIGNAL_VIEW[policy][install];
  return (
    <>
      {live && (
        <>
          <p className="rv-do">두 줄을 바꿔 가며 스택 표시를 비교해 보세요.</p>
          <Seg label="CreationPolicy" options={SIGNAL_OPTIONS} value={policy} onChange={setPolicy} />
          <Seg label="예매 프로그램 설치" options={INSTALL_OPTIONS} value={install} onChange={setInstall} />
        </>
      )}
      <div className="rv-two">
        <div className="rv-res" data-r={install === "bad" ? "bad" : install === "ok" ? "live" : undefined}>
          예매 프로그램<small>{INSTALL_OPTIONS[install]}</small>
        </div>
        <div className="rv-res" data-r={view.stack[2]}>
          {view.stack[0]}
          <small>{view.stack[1]}</small>
        </div>
      </div>
      {live && <Find title={view.find[0]} body={view.find[1]} />}
    </>
  );
}

/* ── q7 바뀐: 만드는 순서 ── */
const ORDER_OPTIONS = { off: "DependsOn 없음", on: "DependsOn 있음" };

function Order({ live }: { live: boolean }) {
  const [dep, setDep] = useState<keyof typeof ORDER_OPTIONS>("off");
  const after = dep === "on";
  return (
    <>
      {live && (
        <>
          <p className="rv-do">서버에 DependsOn을 붙여 언제 시작하는지 보세요.</p>
          <Seg label="DependsOn" options={ORDER_OPTIONS} value={dep} onChange={setDep} />
        </>
      )}
      <div className="rv-time">
        <b>DB</b>
        <div>
          <span data-r="db">만드는 중</span>
        </div>
        <b>서버</b>
        <div>
          <span data-r={after ? "ok" : "early"}>{after ? "만들기" : "DB가 없음"}</span>
        </div>
        <small aria-hidden="true">시간 →</small>
      </div>
      {live &&
        (after ? (
          <Find title="DB 다음에 서버를 만들어요" body="DB가 다 만들어진 뒤에 시작해서, 서버가 켜질 때는 DB가 있어요." />
        ) : (
          <Find
            title="서버가 먼저 켜졌어요"
            body="서로 가리키지 않는 자원은 가능하면 동시에 만들어요. 서버가 DB를 찾지 못해요."
          />
        ))}
    </>
  );
}

/* ── q8: 무엇을 막는 자물쇠인가 ── */
const GUARD_OPTIONS = { prot: "종료 방지", policy: "스택 정책", retain: "Retain" };
type GuardOption = keyof typeof GUARD_OPTIONS;
const GUARD_ON: readonly Res[] = [["서버", "켜져 있음"], ["DB", "켜져 있음"]];
const GUARD_SAFE: readonly Res[] = [["서버", "켜져 있음", "live"], ["DB", "켜져 있음", "live"]];
const GUARD_SWAP: readonly Res[] = [["서버", "켜져 있음"], ["DB", "새 DB로 교체됨", "warn"]];
const GUARD_AFTER: Record<Cond, Record<GuardOption, Scene>> = {
  base: {
    prot: {
      title: "운영 스택 · 삭제 실패",
      state: "fail",
      items: GUARD_SAFE,
      find: ["하나도 지워지지 않았어요", "종료 방지를 끄기 전에는 스택을 지울 수 없어요."],
    },
    policy: {
      title: "스택 삭제됨",
      state: "gone",
      items: [["서버", "삭제됨", "dead"], ["DB", "삭제됨", "dead"]],
      find: ["통째로 지워졌어요", "스택 정책은 업데이트만 막아요. 스택 삭제는 그대로 진행돼요."],
    },
    retain: {
      title: "스택 삭제됨",
      state: "gone",
      items: [["서버", "삭제됨", "dead"], ["DB", "켜진 채 남음", "live"]],
      find: ["DB만 남았어요", "서버가 지워져서 서비스는 멈춰요."],
    },
  },
  flip: {
    prot: {
      title: "운영 스택 · 업데이트됨",
      items: GUARD_SWAP,
      find: ["DB가 교체됐어요", "종료 방지는 스택 삭제만 막아요. 업데이트는 그대로 진행돼요."],
    },
    policy: {
      title: "운영 스택 · 업데이트 거부됨",
      state: "fail",
      items: GUARD_SAFE,
      find: ["DB를 지켰어요", "DB를 막아 둬서 교체하지 못해요. 서버만 고치는 업데이트는 할 수 있어요."],
    },
    retain: {
      title: "운영 스택 · 업데이트됨",
      items: GUARD_SWAP,
      find: ["DB가 교체됐어요", "DeletionPolicy는 새 DB로 교체되면서 없어지는 옛 DB에는 적용되지 않아요."],
    },
  },
};

function Guard({ cond, live, picked }: { cond: Cond; live: boolean; picked: Choice | null }) {
  return (
    <TryIt
      live={live}
      hint={cond === "base" ? "설정을 고르고 운영 스택을 지워 보세요." : "설정을 고르고 DB가 바뀌는 업데이트를 해 보세요."}
      options={GUARD_OPTIONS}
      initial={(picked as GuardOption | null) ?? "prot"}
      before={{ title: "운영 스택", items: GUARD_ON }}
      after={GUARD_AFTER[cond]}
      run={cond === "base" ? "스택 삭제" : "DB가 교체되는 업데이트"}
      undo="실행 전으로 되돌리기"
      ask={cond === "base" ? "스택을 지우면 어떻게 될까요?" : "업데이트하면 DB가 어떻게 될까요?"}
    />
  );
}

export function Figure({
  fig,
  cond,
  live,
  picked,
}: {
  fig: ReviewQuestion["fig"];
  cond: Cond;
  live: boolean;
  picked: Choice | null;
}) {
  if (fig === "lens") return <Lens cond={cond} live={live} />;
  if (fig === "spread") return cond === "base" ? <AccountMap live={live} /> : <Cable live={live} />;
  if (fig === "remove") return <Remove cond={cond} live={live} picked={picked} />;
  if (fig === "rollback") return <Rollback cond={cond} live={live} picked={picked} />;
  if (fig === "values") return cond === "base" ? <SizeTable live={live} /> : <OnlyWhen live={live} />;
  if (fig === "secret") return <Secret cond={cond} live={live} picked={picked} />;
  if (fig === "wait") return cond === "base" ? <Signal live={live} /> : <Order live={live} />;
  return <Guard cond={cond} live={live} picked={picked} />;
}
