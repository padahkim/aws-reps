import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { games } from "@/content/play";
import { GameFrame } from "./game-frame";

export const dynamicParams = false;

export function generateStaticParams() {
  return games.map((g) => ({ game: g.id }));
}

type Props = { params: Promise<{ game: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game: id } = await params;
  const game = games.find((g) => g.id === id);
  return game ? { title: `${game.title} — 놀기방`, description: game.summary } : {};
}

export default async function GamePage({ params }: Props) {
  const { game: id } = await params;
  const game = games.find((g) => g.id === id);
  if (!game) notFound();
  return <GameFrame id={game.id} title={game.title} />;
}
