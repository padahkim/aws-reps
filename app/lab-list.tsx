import Link from "next/link";
import type { LabKind } from "@/content/labs";

export interface TrackLabView {
  id: string;
  sectionId: string | null;
  kind: LabKind;
  title: string;
  summary: string;
}

/**
 * 홈의 실습 목록 — 시험 섹션 하나. `prefetch={false}` — 실습 페이로드가 개당 100KB 안팎이라 홈을 열 때마다
 * 전부 받으면 안 된다 (오프라인용은 서비스 워커가 설치 때 챙긴다).
 */
export function LabList({ title, labs }: { title: string; labs: TrackLabView[] }) {
  if (labs.length === 0) return null;
  const muted = { color: "var(--muted)", fontSize: "0.85rem" };

  return (
    <section style={{ marginBottom: "2rem" }}>
      <h2
        style={{
          fontSize: "1.1rem",
          paddingBottom: "0.4rem",
          marginBottom: "0.8rem",
          borderBottom: "1px solid var(--border)",
        }}
      >
        {title}
      </h2>
      {labs.some((l) => l.kind === "practice") && (
        <p style={{ ...muted, marginBottom: "0.6rem" }}>실습은 큰 화면용이에요 (가로 1180px 이상).</p>
      )}
      <ul style={{ listStyle: "none", display: "grid", gap: "0.5rem" }}>
        {labs.map((lab) => (
          <li key={lab.id}>
            <Link href={`/labs/${lab.id}`} prefetch={false}>
              {lab.title}
            </Link>
            <div style={muted}>
              {lab.kind !== "practice" && <strong>휴대폰 가능 · </strong>}
              {lab.summary}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
