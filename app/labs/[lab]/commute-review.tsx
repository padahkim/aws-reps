"use client";

/**
 * SAA 출퇴근 복습 화면. 섹션 하나(`/labs/saa-13-commute` 등, deckId 있음)와 시작한 섹션을 섞는
 * 오늘의 복습(`/labs/saa-review`, deckId 없음)이 같은 화면과 저장값을 쓴다. 문서 자체가 스크롤하고
 * 아래 답 줄만 sticky 다.
 * 규칙은 lib/review/commute-core.ts, 저장은 commute-store.ts 가 소유한다.
 *
 * 히스토리: 문제 단위로는 쌓지 않는다. 풀이 중인 칸만 `history.state.__saaRun` 으로 표시해
 * 새로고침·뒤로에서 같은 자리를 되살린다. **기존 state 를 펼쳐 담고 URL 은 주지 않는다** —
 * Next 의 `__NA` 와 앱바의 `__dvaDepth` 를 보존하기 위해서다.
 */
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  byId,
  cardState,
  choose,
  deckOf,
  DECKS,
  dueIds,
  dueNote,
  freshCount,
  grade,
  idsOf,
  iso,
  mark,
  nextStop,
  parseText,
  sessionIds,
  startDueOrAll,
  startRun,
  toFlip,
  weakIds,
  when,
  worst,
  type Cond,
  type Mark,
  type ReviewDeck,
  type ReviewQuestion,
  type Run,
  type Saved,
} from "@/lib/review/commute-core";
import { KEY, loadSaved, wipeSaved, writeSaved } from "@/lib/review/commute-store";
import { Figure } from "./figs";
import "./review.css";

const HOME = "/?track=saa";
const GLYPH: Record<Mark, string> = { solid: "✓", guess: "?", wrong: "✕" };
const LABEL: Record<Mark, string> = { solid: "이유까지 맞음", guess: "찍어서 맞음", wrong: "틀림" };
const NO_SAVE =
  "이 브라우저는 저장이 막혀 있어요. 풀 수는 있지만 창을 닫거나 새로고침하면 결과와 복습 날짜가 사라져요.";

type Term = readonly [name: string, description: string] | null;

const inRun = () => Boolean(window.history.state?.__saaRun);
const today = () => iso(new Date());

export function CommuteReview({ deckId }: { deckId?: string }) {
  const deck = DECKS.find((d) => d.id === deckId);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [data, setData] = useState<Saved>({ v: 1, recs: {}, run: null });
  const [canSave, setCanSave] = useState(true);
  const [date, setDate] = useState("");
  const [term, setTerm] = useState<Term>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);

  const run = data.run;
  // 같은 브라우저에서 한국어로 풀던 다른 섹션이 ?go=1로 열리지 않도록 한다.
  const canResume = process.env.SITE_LANG !== "ja" || !deck || run?.ids.every((id) => deckOf[id] === deck);
  const view = !ready ? "loading" : running && run && canResume ? run.phase : "intro";
  const screen = `${view}:${run?.i ?? 0}`;

  function commit(next: Saved) {
    setData(next);
    setCanSave(writeSaved(next));
  }

  useEffect(() => {
    const loaded = loadSaved();
    const now = today();
    setData(loaded.data);
    setCanSave(loaded.canSave);
    setDate(now);
    if (inRun() && loaded.data.run) setRunning(true);
    else if (new URLSearchParams(window.location.search).get("go") === "1") {
      if (!loaded.data.run || loaded.data.run.phase === "done") {
        const ids = sessionIds(loaded.data.recs, now);
        const next = deck ? startDueOrAll(loaded.data, now, idsOf(deck)) : ids.length ? startRun(loaded.data, ids) : null;
        if (next) {
          setData(next);
          setCanSave(writeSaved(next));
          openRun();
        }
      } else openRun();
    }
    setReady(true);

    function openRun() {
      window.history.replaceState({ ...window.history.state, __saaRun: 1 }, "");
      setRunning(true);
    }
  }, [deck]);

  useEffect(() => {
    const path = window.location.pathname;
    const onPop = () => {
      if (window.location.pathname === path) setRunning(inRun());
    };
    const refreshDate = () => {
      if (document.visibilityState === "visible") setDate(today());
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("pageshow", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pageshow", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);

  // 첫 화면은 다른 탭의 기록 변화를 따라간다 (풀이 중인 화면은 건드리지 않는다)
  useEffect(() => {
    if (view !== "intro") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) setData(loadSaved().data);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [view]);

  // 앱바의 "뒤로"는 경로 변화만 센다. 여기서 쌓은 칸에서는 앱바 뒤로도 브라우저 뒤로와 같아야
  // 하므로(주소 직접 진입이면 앱바는 홈으로 갈아끼운다) 그 칸에서만 history.back() 으로 바꾼다.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!window.history.state?.__saaPushed) return;
      if (!(e.target as Element).closest?.(".app-bar button.app-bar-btn")) return;
      e.preventDefault();
      e.stopPropagation();
      window.history.back();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // 화면이 바뀌면 맨 위에서 그 화면의 제목부터 읽는다
  useEffect(() => {
    if (!ready) return;
    window.scrollTo(0, 0);
    root.current?.querySelector<HTMLElement>("[data-head]")?.focus({ preventScroll: true });
  }, [screen, ready]);

  useEffect(() => {
    if (term && !dialog.current?.open) dialog.current?.showModal();
  }, [term]);

  function enterRun(next?: Saved) {
    if (next) commit(next);
    if (!inRun()) window.history.pushState({ ...window.history.state, __saaRun: 1, __saaPushed: 1 }, "");
    setRunning(true);
  }
  const start = (ids: readonly string[]) => enterRun(startRun(data, ids));
  const wipe = () => {
    wipeSaved();
    setData({ v: 1, recs: {}, run: null });
  };

  return (
    <div className="review" data-view={view === "loading" ? undefined : view} aria-busy={!ready} ref={root}>
      {view === "loading" ? (
        <div className="rv-body">
          <h1>출퇴근 복습{deck && ` · ${deck.name}`}</h1>
          <noscript>
            <p className="rv-fine">이 복습은 자바스크립트가 켜져 있어야 움직입니다.</p>
          </noscript>
        </div>
      ) : view === "intro" ? (
        deck ? (
          <Intro deck={deck} data={data} date={date} canSave={canSave} onStart={start} onResume={() => enterRun()} />
        ) : (
          <TodayIntro
            data={data}
            date={date}
            canSave={canSave}
            onStart={start}
            onResume={() => enterRun()}
            onWipe={wipe}
          />
        )
      ) : view === "done" ? (
        <Result deck={deck} data={data} date={date} canSave={canSave} onStart={start} />
      ) : (
        <Stage
          key={`${run!.i}:${run!.phase}`}
          run={run!}
          canSave={canSave}
          onTerm={setTerm}
          onPick={(c) => commit(choose(data, c))}
          onGrade={(sure) => commit(grade(data, sure, today()))}
          onFlip={() => commit(toFlip(data))}
          onNext={() => commit(nextStop(data))}
        />
      )}
      <dialog
        ref={dialog}
        className="rv-sheet"
        aria-label={term ? `${term[0]} 뜻` : "용어 뜻"}
        onClose={() => setTerm(null)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        {term && (
          <form method="dialog">
            <h3>{term[0]}</h3>
            <p>{term[1]}</p>
            <button className="rv-btn">알겠어요</button>
          </form>
        )}
      </dialog>
    </div>
  );
}

/* ── 문제 글 ── */
function CaseText({
  q,
  text,
  highlight,
  onTerm,
}: {
  q: ReviewQuestion;
  text: string;
  highlight: boolean;
  onTerm: (t: Term) => void;
}) {
  return (
    <p>
      {parseText(text).map((seg, n) => {
        const body = seg.parts.map((part, i) =>
          typeof part === "string" ? (
            <Fragment key={i}>{part}</Fragment>
          ) : (
            <button
              key={i}
              type="button"
              className="rv-term"
              aria-label={`${part.label} 뜻 보기`}
              onClick={() => onTerm(deckOf[q.id].terms[part.term])}
            >
              {part.label}
            </button>
          ),
        );
        return seg.key && highlight ? (
          <mark key={n} className="rv-key">
            {body}
          </mark>
        ) : (
          <Fragment key={n}>{body}</Fragment>
        );
      })}
    </p>
  );
}

/* ── 첫 화면 (섹션 하나) ── */
interface IntroProps {
  data: Saved;
  date: string;
  canSave: boolean;
  onStart: (ids: readonly string[]) => void;
  onResume: () => void;
}

const openRunOf = (data: Saved) => (data.run && data.run.phase !== "done" ? data.run : null);

function Intro({ deck, data, date, canSave, onStart, onResume }: IntroProps & { deck: ReviewDeck }) {
  const ids = idsOf(deck);
  const total = ids.length;
  const unfinished = openRunOf(data);
  // 저장된 풀이는 하나뿐이다 — 다른 섹션 문제가 든 풀이는 여기서 잇지 않고, 덮인다고만 알린다
  const resume = unfinished?.ids.every((id) => deckOf[id] === deck) ? unfinished : null;
  const due = dueIds(data.recs, date, ids);
  const any = ids.some((id) => data.recs[id]);
  const [title, sub] = resume
    ? ["풀던 문제가 있어요", `${resume.ids.length}문제 중 ${resume.i + 1}번째에서 멈췄어요.`]
    : !any
      ? [
          `${deck.name} ${total}문제`,
          "답을 고르고, 그림을 눌러 이유를 확인하고, 조건을 바꿔 한 번 더 판단해요. 풀다가 내려도 그 자리부터 이어서 풀 수 있어요.",
        ]
      : due.length
        ? [`오늘은 ${due.length}문제예요`, dueNote(due.length, freshCount(data.recs, due))]
        : ["오늘 볼 문제는 없어요", "미리 풀어도 괜찮아요. 맞히면 복습 날짜는 그대로 두고, 틀리거나 찍으면 내일로 당겨요."];

  return (
    <>
      <div className="rv-body">
        <div>
          <h1 tabIndex={-1} data-head>
            {title}
          </h1>
          <p className="rv-sub">{sub}</p>
        </div>
        <ol className="rv-stops">
          {deck.questions.map((q) => {
            const rec = data.recs[q.id];
            return (
              <li key={q.id}>
                <span className="rv-ico" aria-hidden="true">
                  •
                </span>
                <strong>{q.stop}</strong>
                <small>{q.topic}</small>
                {rec && (
                  <small className="rv-next">
                    {rec.stage === 4 ? "정기 복습 끝 · 시험 전에만 훑어보기" : `다음 복습: ${when(rec.due, date)}`}
                  </small>
                )}
              </li>
            );
          })}
        </ol>
        {!canSave && (
          <p className="rv-warn" id="nosave">
            {NO_SAVE}
          </p>
        )}
        {unfinished && !resume && (
          <p className="rv-warn">
            다른 복습에서 {unfinished.ids.length}문제 중 {unfinished.i + 1}번째를 풀던 중이에요. 여기서 새로 시작하면 그
            자리는 사라져요. 이미 끝낸 문제의 복습 날짜는 그대로 남아요.
          </p>
        )}
        <p className="rv-fine">{deck.about}</p>
      </div>
      <div className="rv-dock">
        {resume ? (
          <>
            <button type="button" className="rv-btn" data-act="resume" onClick={onResume}>
              이어서 풀기
            </button>
            <button type="button" className="rv-btn" data-v="line" data-act="all" onClick={() => onStart(ids)}>
              {total}문제 처음부터
            </button>
          </>
        ) : due.length ? (
          <>
            <button type="button" className="rv-btn" data-act="due" onClick={() => onStart(due)}>
              {due.length}문제 시작하기
            </button>
            {due.length < total && (
              <button type="button" className="rv-btn" data-v="line" data-act="all" onClick={() => onStart(ids)}>
                {total}문제 모두 풀기
              </button>
            )}
          </>
        ) : (
          <button type="button" className="rv-btn" data-act="all" onClick={() => onStart(ids)}>
            {total}문제 미리 풀기
          </button>
        )}
      </div>
    </>
  );
}

/* ── 첫 화면 (오늘의 복습: 시작한 섹션을 섞는다) ── */
function TodayIntro({ data, date, canSave, onStart, onResume, onWipe }: IntroProps & { onWipe: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const state = cardState(data, date);
  const next = sessionIds(data.recs, date);
  const [title, sub] =
    state.kind === "resume"
      ? ["풀던 문제가 있어요", `${state.total}문제 중 ${state.at}번째에서 멈췄어요.`]
      : state.kind === "fresh"
        ? ["어느 섹션부터 풀까요?", "공부한 섹션을 골라 한 번 풀면, 그다음부터는 복습 날이 된 문제를 섞어서 내요."]
        : state.kind === "due"
          ? [
              `오늘은 ${state.count}문제예요`,
              state.count > next.length
                ? `복습 날이 오래된 것부터 ${next.length}문제씩 풀어요.`
                : dueNote(state.count, state.fresh),
            ]
          : ["오늘 볼 문제는 없어요", "미리 풀어도 괜찮아요. 맞히면 복습 날짜는 그대로 두고, 틀리거나 찍으면 내일로 당겨요."];

  return (
    <>
      <div className="rv-body">
        <div>
          <h1 tabIndex={-1} data-head>
            {title}
          </h1>
          <p className="rv-sub">{sub}</p>
        </div>
        <ul className="rv-decks">
          {DECKS.map((d) => {
            const ids = idsOf(d);
            const begun = ids.some((id) => data.recs[id]);
            const due = dueIds(data.recs, date, ids).length;
            return (
              <li key={d.id}>
                <Link href={`/labs/${d.id}`} prefetch={false}>
                  <strong>{d.name}</strong>
                  <small>
                    {!begun ? `아직 시작하지 않음 · ${ids.length}문제` : due ? `오늘 ${due}문제` : "오늘 볼 문제 없음"}
                  </small>
                </Link>
              </li>
            );
          })}
        </ul>
        {!canSave && (
          <p className="rv-warn" id="nosave">
            {NO_SAVE}
          </p>
        )}
        <p className="rv-fine">직접 만든 연습문제예요. 실제 시험 문제가 아니에요.</p>
        {state.kind !== "fresh" && (
          <button
            type="button"
            className="rv-link"
            data-act="wipe"
            onClick={() => {
              if (!armed) return setArmed(true);
              setArmed(false);
              onWipe();
            }}
          >
            {armed ? "한 번 더 누르면 모든 섹션의 기록을 지워요" : "모든 섹션의 복습 기록 지우기"}
          </button>
        )}
      </div>
      {state.kind !== "fresh" && (
        <div className="rv-dock">
          {state.kind === "resume" ? (
            <button type="button" className="rv-btn" data-act="resume" onClick={onResume}>
              이어서 풀기
            </button>
          ) : (
            <button type="button" className="rv-btn" data-act="due" onClick={() => onStart(next)}>
              {next.length}문제 {state.kind === "due" ? "시작하기" : "미리 풀기"}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/* ── 진행 줄 ── */
function Progress({ run, flipped }: { run: Run; flipped: boolean }) {
  const q = byId[run.ids[run.i]];
  return (
    <div className="rv-step">
      <span>
        <b>
          {run.i + 1}/{run.ids.length}
        </b>{" "}
        {q.stop}
        {flipped && " · 조건 바꾸기"}
      </span>
      <ol className="rv-bars" aria-hidden="true">
        {run.ids.map((id, n) => {
          const a = run.ans[id];
          const state = a?.base && a.flip ? worst(byId[id], a) : n === run.i ? "now" : undefined;
          return <li key={id} data-s={state} />;
        })}
      </ol>
    </div>
  );
}

/* ── 문제와 해설 ── */
function Stage({
  run,
  canSave,
  onTerm,
  onPick,
  onGrade,
  onFlip,
  onNext,
}: {
  run: Run;
  canSave: boolean;
  onTerm: (t: Term) => void;
  onPick: (c: string) => void;
  onGrade: (sure: boolean) => void;
  onFlip: () => void;
  onNext: () => void;
}) {
  const q = byId[run.ids[run.i]];
  const cond: Cond = run.phase === "flip" || run.phase === "flipWhy" ? "flip" : "base";
  const asking = run.phase === "ask" || run.phase === "flip";
  const heading = `${run.ids.length}문제 중 ${run.i + 1}번째, ${q.stop}${cond === "flip" ? ", 바뀐 조건" : ""}`;

  return (
    <>
      <div className="rv-body">
        <h1 className="rv-sr" tabIndex={-1} data-head>
          {heading}
        </h1>
        <Progress run={run} flipped={cond === "flip"} />
        {!canSave && (
          <p className="rv-warn" id="nosave">
            {NO_SAVE}
          </p>
        )}
        {asking ? (
          <Ask q={q} cond={cond} run={run} onTerm={onTerm} onPick={onPick} />
        ) : (
          <Why q={q} cond={cond} run={run} onTerm={onTerm} />
        )}
      </div>
      <div className="rv-dock">
        {asking ? (
          <div className="rv-sure" aria-live="polite">
            {run.pick ? (
              <>
                <button type="button" className="rv-btn" data-v="guess" data-sure="0" onClick={() => onGrade(false)}>
                  찍었어요
                </button>
                <button type="button" className="rv-btn" data-sure="1" onClick={() => onGrade(true)}>
                  이유까지 알아요
                </button>
              </>
            ) : (
              <p>답을 고르면 얼마나 확실한지 물어볼게요</p>
            )}
          </div>
        ) : run.phase === "why" ? (
          <button type="button" className="rv-btn" data-act="toFlip" onClick={onFlip}>
            조건 하나 바꿔 풀기
          </button>
        ) : (
          <button type="button" className="rv-btn" data-act="next" onClick={onNext}>
            {run.i + 1 < run.ids.length ? "다음 문제" : "결과 보기"}
          </button>
        )}
      </div>
    </>
  );
}

function Ask({
  q,
  cond,
  run,
  onTerm,
  onPick,
}: {
  q: ReviewQuestion;
  cond: Cond;
  run: Run;
  onTerm: (t: Term) => void;
  onPick: (c: string) => void;
}) {
  const c = q[cond];
  return (
    <>
      {cond === "flip" && (
        <details className="rv-was">
          <summary>
            처음 조건: ‘{q.base.key}’ → {q.choices[q.base.answer][0]}
          </summary>
          <CaseText q={q} text={q.base.text} highlight onTerm={onTerm} />
        </details>
      )}
      <section className="rv-case">
        <CaseText q={q} text={c.text} highlight={cond === "flip"} onTerm={onTerm} />
        <h2 className="rv-ask">{c.ask}</h2>
      </section>
      <fieldset className="rv-choices">
        <legend className="rv-sr">{c.ask}</legend>
        {run.order[q.id][cond].map((id) => {
          const [name, sub] = q.choices[id];
          return (
            <label key={id} className="rv-choice">
              <input
                type="radio"
                name={`rv-${q.id}-${cond}`}
                data-c={id}
                checked={run.pick === id}
                onChange={() => onPick(id)}
              />
              <span>
                <b>{name}</b> <small>{sub}</small>
              </span>
            </label>
          );
        })}
      </fieldset>
      <figure className="rv-panel" aria-label="지금 상황">
        <Figure q={q} cond={cond} live={false} picked={null} />
      </figure>
    </>
  );
}

function Why({
  q,
  cond,
  run,
  onTerm,
}: {
  q: ReviewQuestion;
  cond: Cond;
  run: Run;
  onTerm: (t: Term) => void;
}) {
  const a = run.ans[q.id][cond]!;
  const m = mark(q, cond, a);
  const c = q[cond];
  const answer = q.choices[c.answer][0];
  const [title, msg] =
    m === "solid"
      ? ["맞았어요", "이유가 그림과 같은지 확인해 보세요."]
      : m === "guess"
        ? ["맞았지만 찍은 답이에요", "이유를 확인하고, 내일 한 번 더 봐요."]
        : a.sure
          ? ["확신했는데 틀렸어요", `답은 ${answer}. 지금 바로잡으면 돼요.`]
          : ["틀렸어요", `답은 ${answer}. 이유를 그림으로 볼게요.`];
  const others = Object.keys(q.choices).filter((x) => x !== c.answer && !(m === "wrong" && x === a.pick));

  return (
    <>
      <section className="rv-verdict" data-m={m}>
        <h2>
          <span aria-hidden="true">{GLYPH[m]} </span>
          {title}
        </h2>
        <p>
          {m === "wrong" ? (
            msg
          ) : (
            <>
              <b>{answer}</b> · {msg}
            </>
          )}
        </p>
      </section>
      <section className="rv-why">
        <h3>{c.lead}</h3>
        <p>{c.body}</p>
      </section>
      {m === "wrong" && (
        <p className="rv-mine">
          <b>내가 고른 {q.choices[a.pick][0]}</b>
          <br />
          {c.why[a.pick]}
        </p>
      )}
      <details className="rv-fold">
        <summary>문제 다시 보기</summary>
        <div className="rv-case">
          <CaseText q={q} text={c.text} highlight onTerm={onTerm} />
          <p className="rv-ask">{c.ask}</p>
        </div>
      </details>
      {cond === "flip" && (
        <section className="rv-panel">
          <h3>조건이 답을 갈랐어요</h3>
          <ul className="rv-pair">
            {(["base", "flip"] as const).map((k) => (
              <li key={k}>
                <span>{q[k].key}</span>
                <span aria-hidden="true">→</span>
                <b>{q.choices[q[k].answer][0]}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="rv-panel">
        <h3>그림으로 확인하기</h3>
        <Figure q={q} cond={cond} live picked={a.pick} />
      </section>
      <details className="rv-fold">
        <summary>나머지 답은 왜 아닐까요?</summary>
        <ul className="rv-others">
          {others.map((x) => (
            <li key={x}>
              <b>{q.choices[x][0]}</b>
              <br />
              {c.why[x]}
            </li>
          ))}
        </ul>
      </details>
      <div className="rv-fine">
        {c.more && <p>{c.more}</p>}
        <a className="rv-doc" href={deckOf[q.id].docBase + c.doc} target="_blank" rel="noopener noreferrer">
          AWS 공식 문서 보기 (인터넷 필요)
        </a>
      </div>
    </>
  );
}

/* ── 결과 ── */
function Result({
  deck,
  data,
  date,
  canSave,
  onStart,
}: {
  deck?: ReviewDeck;
  data: Saved;
  date: string;
  canSave: boolean;
  onStart: (ids: readonly string[]) => void;
}) {
  const run = data.run!;
  const again = deck ? idsOf(deck) : run.ids;
  const weak = weakIds(run);
  const total = run.ids.length;
  const solid = total - weak.length;

  return (
    <>
      <div className="rv-body">
        <h1 tabIndex={-1} data-head>
          {solid === total ? `${total}문제 모두 이유까지 맞혔어요` : `${total}문제 중 ${solid}문제를 이유까지 맞혔어요`}
        </h1>
        <ol className="rv-stops">
          {run.ids.map((id) => {
            const q = byId[id];
            const a = run.ans[id];
            const rec = data.recs[id] ?? { stage: 4 as const, due: null };
            const m = worst(q, a);
            const notes = (["base", "flip"] as const).flatMap((k) => {
              const km = mark(q, k, a[k]!);
              if (km === "solid") return [];
              const label = km === "wrong" && a[k]!.sure ? "확신했지만 틀림" : LABEL[km];
              return [`${k === "base" ? "처음 조건" : "바뀐 조건"}: ${label}`];
            });
            if (!notes.length) notes.push("두 조건 모두 이유까지 맞음");
            if (run.moved[id] === false && rec.stage !== 4) notes.push("복습 날 전이라 날짜 그대로");
            return (
              <li key={id} data-q={id}>
                <span className="rv-ico" data-m={m}>
                  <span aria-hidden="true">{GLYPH[m]}</span>
                  <span className="rv-sr">{LABEL[m]}</span>
                </span>
                <strong>{q.stop}</strong>
                <span className="rv-when">{rec.stage === 4 ? "정기 복습 끝" : when(rec.due, date)}</span>
                <small>{[...(deck ? [] : [deckOf[id].name]), ...notes].join(" · ")}</small>
              </li>
            );
          })}
        </ol>
        <button type="button" className="rv-btn" data-v="line" data-act="all" onClick={() => onStart(again)}>
          {again.length}문제 모두 다시 풀기
        </button>
        {weak.length > 0 && (
          <Link className="rv-link" href={HOME} prefetch={false}>
            SAA 홈으로
          </Link>
        )}
        {canSave ? (
          <p className="rv-fine" id="saved">
            결과와 복습 날짜는 이 브라우저에만 저장돼요. 알림은 오지 않아요.
          </p>
        ) : (
          <p className="rv-warn" id="nosave">
            {NO_SAVE}
          </p>
        )}
      </div>
      <div className="rv-dock">
        {weak.length ? (
          <button type="button" className="rv-btn" data-act="weak" onClick={() => onStart(weak)}>
            틀리거나 찍은 {weak.length}문제 다시 풀기
          </button>
        ) : (
          <Link className="rv-btn" href={HOME} prefetch={false}>
            SAA 홈으로
          </Link>
        )}
      </div>
    </>
  );
}
