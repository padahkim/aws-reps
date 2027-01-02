import type { Metadata } from "next";
import { GamePicker } from "./game-picker";

export const metadata: Metadata = {
  title: "놀기방 — AWS 자격증 학습",
  description: "AWS로 서비스를 지켜 내는 게임 두 개. 골라서 하는 놀 거리이고 공부 진도에는 들어가지 않아요.",
};

export default function PlayPage() {
  return (
    <>
      <header style={{ marginBottom: "1.25rem" }}>
        <h1 style={{ fontSize: "1.5rem" }}>놀기방</h1>
        <p style={{ color: "var(--muted)" }}>쉬고 싶을 때 골라서 하는 게임이에요. 공부 진도에는 들어가지 않아요.</p>
      </header>
      <GamePicker />
      <p style={{ marginTop: "1.25rem", fontSize: "0.82rem", color: "var(--muted)" }}>
        게임 속 손님 수, 요금, 걸리는 시간은 게임용으로 정한 숫자예요. 소리는 게임 안에서 끌 수 있어요.
      </p>
    </>
  );
}
