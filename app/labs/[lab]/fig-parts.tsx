"use client";

/**
 * 복습 그림의 공용 조각. 섹션별 그림은 figs-saa-*.tsx 에 있고 ./figs.tsx 가 골라 그린다.
 * 조작은 전부 탭이다(끌기 없음 — 그림 위에서 스크롤이 먹어야 한다). `live=false` 는 답하기 전의
 * "지금 상황" 그림이라 컨트롤을 내지 않는다. 내 상태만 갖고, 문제·단계가 바뀌면 부모가 `key` 로 새로 만든다.
 */
import { useState } from "react";
import type { Choice, Cond } from "@/lib/review/commute-core";

export interface FigureProps<Fig extends string = string> {
  fig: Fig;
  cond: Cond;
  live: boolean;
  /** 내가 고른 답 — 그 설정부터 보여 준다. 답하기 전에는 null. */
  picked: Choice | null;
}

export function Find({ title, body }: { title: string; body: string }) {
  return (
    <div className="rv-find" aria-live="polite">
      <b>{title}</b>
      <br />
      {body}
    </div>
  );
}

export function Seg<T extends string>({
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
export type Res = readonly [name: string, note: string, look?: "dead" | "live" | "warn" | "bad"];
export type StackState = "on" | "gone" | "fail";

export function StackBox({ title, state = "on", items }: { title: string; state?: StackState; items: readonly Res[] }) {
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
export interface Scene {
  title: string;
  state?: StackState;
  items: readonly Res[];
  find: [title: string, body: string];
}

/** 설정 하나를 고르고 버튼으로 결과를 본다. `after` 에 없는 설정은 고를 수 없는 옵션이다. */
export function TryIt<T extends string>({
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

/** 설정을 하나씩 적용해 결과를 보는 그림 — 섹션이 데이터만 주면 된다. 내가 고른 답이 설정에 있으면 그것부터 보여 준다. */
export interface TryScene {
  hint: string;
  options: Record<string, string>;
  before: Omit<Scene, "find">;
  after: Record<string, Scene>;
  run: string;
  ask: string;
}

export function SceneFigure({ scene, live, picked }: { scene: TryScene; live: boolean; picked: Choice | null }) {
  const first = Object.keys(scene.options)[0];
  return (
    <TryIt
      live={live}
      hint={scene.hint}
      options={scene.options}
      initial={picked && Object.hasOwn(scene.options, picked) ? picked : first}
      before={scene.before}
      after={scene.after}
      run={scene.run}
      undo="처음으로 되돌리기"
      ask={scene.ask}
    />
  );
}
