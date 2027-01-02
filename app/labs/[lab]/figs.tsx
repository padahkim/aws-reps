"use client";

/** 문제가 든 묶음을 보고 섹션의 그림을 고른다. 새 섹션은 여기 한 줄을 더한다. */
import type { ComponentType } from "react";
import { deckOf, type Choice, type Cond, type ReviewQuestion } from "@/lib/review/commute-core";
import { Saa01Figure } from "./figs-saa-01";
import { Saa02Figure } from "./figs-saa-02";
import { Saa05Figure } from "./figs-saa-05";
import { Saa13Figure } from "./figs-saa-13";

const FIGURES: Record<string, ComponentType<any>> = {
  "saa-01-commute": Saa01Figure,
  "saa-02-commute": Saa02Figure,
  "saa-05-commute": Saa05Figure,
  "saa-13-commute": Saa13Figure,
};

export function Figure({ q, ...rest }: { q: ReviewQuestion; cond: Cond; live: boolean; picked: Choice | null }) {
  const Section = FIGURES[deckOf[q.id].id];
  return <Section fig={q.fig} {...rest} />;
}
