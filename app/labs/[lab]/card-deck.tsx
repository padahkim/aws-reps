"use client";

/**
 * 그림 카드 화면 — 목록에서 시작해 한 장씩 넘긴다. 데이터는 content/cards/, 모양은 복습과 같은 review.css.
 * 본 카드는 `localStorage` 의 `saa-cards.<묶음 id>.v1` 에만 남는다 (채점이 없어서 복습 기록과 섞지 않는다).
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CARD_DECKS, type Card } from "@/content/cards";
import { Find, Seg, StackBox } from "./fig-parts";
import "./review.css";

const keyOf = (id: string) => `saa-cards.${id}.v1`;

function readSeen(id: string): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(keyOf(id)) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function CardDeckView({ deckId, next }: { deckId: string; next?: { id: string; title: string } }) {
  const { name, about, cards } = CARD_DECKS.find((d) => d.id === deckId)!;
  /** 보고 있는 카드. -1 = 목록. */
  const [at, setAt] = useState(-1);
  const [seen, setSeen] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => setSeen(readSeen(deckId)), [deckId]);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    root.current?.querySelector<HTMLElement>("[data-head]")?.focus({ preventScroll: true });
  }, [at]);

  function open(i: number) {
    moved.current = true;
    setAt(i);
    const id = cards[i]?.id;
    if (!id || seen.includes(id)) return;
    const list = [...seen, id];
    setSeen(list);
    try {
      window.localStorage.setItem(keyOf(deckId), JSON.stringify(list));
    } catch {
      /* 저장 없이 계속 */
    }
  }

  const firstNew = cards.findIndex((c) => !seen.includes(c.id));
  const count = cards.filter((c) => seen.includes(c.id)).length;

  return (
    <div className="review" ref={root}>
      {at < 0 ? (
        <>
          <div className="rv-body">
            <div>
              <h1 tabIndex={-1} data-head>
                {name} 카드 {cards.length}장
              </h1>
              <p className="rv-sub">{count ? `${cards.length}장 중 ${count}장을 봤어요.` : about}</p>
            </div>
            <ol className="rv-decks">
              {cards.map((c, i) => (
                <li key={c.id}>
                  <button type="button" onClick={() => open(i)}>
                    <strong>{c.title}</strong>
                    <small>{seen.includes(c.id) ? "봤어요" : "아직 안 봤어요"}</small>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="rv-dock">
            {firstNew < 0 && next ? (
              <Link className="rv-btn" href={`/labs/${next.id}`} prefetch={false}>
                {next.title}로 떠올려 보기
              </Link>
            ) : (
              <button type="button" className="rv-btn" onClick={() => open(Math.max(firstNew, 0))}>
                {firstNew < 0 ? "처음부터 다시 보기" : count ? "이어서 보기" : "첫 카드 보기"}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <CardBody key={cards[at].id} card={cards[at]} at={at} total={cards.length} />
          <div className="rv-dock" data-cols="2">
            <button type="button" className="rv-btn" data-v="line" onClick={() => open(at - 1)}>
              {at === 0 ? "목록" : "이전"}
            </button>
            <button type="button" className="rv-btn" onClick={() => open(at + 1 < cards.length ? at + 1 : -1)}>
              {at + 1 < cards.length ? "다음" : "다 봤어요"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function CardBody({ card, at, total }: { card: Card; at: number; total: number }) {
  const [pick, setPick] = useState(Object.keys(card.options)[0]);
  const view = card.views[pick];
  return (
    <div className="rv-body">
      <div className="rv-step">
        <span>
          <b>
            {at + 1}/{total}
          </b>
        </span>
        <ol className="rv-bars" aria-hidden="true">
          {Array.from({ length: total }, (_, n) => (
            <li key={n} data-s={n <= at ? "now" : undefined} />
          ))}
        </ol>
      </div>
      <h1 tabIndex={-1} data-head>
        {card.title}
      </h1>
      <section className="rv-why">
        <h2>{card.lead}</h2>
        <p>{card.body}</p>
      </section>
      {card.words.length > 0 && (
        <dl className="rv-words">
          {card.words.map(([word, text]) => (
            <div key={word}>
              <dt>{word}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="rv-panel" aria-label="눌러서 비교하기">
        <p className="rv-do">{card.hint}</p>
        <Seg label="비교할 것" options={card.options} value={pick} onChange={setPick} />
        <StackBox title={view.title} state={view.state} items={view.items} />
        <Find title={view.find[0]} body={view.find[1]} />
      </section>
      <p className="rv-exam">
        <b>시험에서는</b>
        {card.exam}
      </p>
      <div className="rv-fine">
        <a className="rv-doc" href={card.doc} target="_blank" rel="noopener noreferrer">
          AWS 공식 문서 보기 (인터넷 필요)
        </a>
      </div>
    </div>
  );
}
