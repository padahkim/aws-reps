"use client";

/**
 * 출퇴근 복습의 그림 셋. 조작은 전부 탭이다(끌기 없음 — 그림 위에서 스크롤이 먹어야 한다).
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
  return <Remove cond={cond} live={live} picked={picked} />;
}
