import Link from "next/link";

export interface TrackLabView {
  id: string;
  kind: "practice" | "review";
  title: string;
  summary: string;
}

/**
 * 홈의 실습 목록. `prefetch={false}` — 실습 페이로드가 개당 100KB 안팎이라 홈을 열 때마다
 * 전부 받으면 안 된다 (오프라인용은 서비스 워커가 설치 때 챙긴다).
 */
export function LabList({ title, labs }: { title: string; labs: TrackLabView[] }) {
  const practice = labs.filter((l) => l.kind === "practice");
  const review = labs.filter((l) => l.kind === "review");
  const muted = { color: "var(--muted)", fontSize: "0.85rem" };

  const list = (items: TrackLabView[]) => (
    <ul style={{ listStyle: "none", display: "grid", gap: "0.5rem" }}>
      {items.map((lab) => (
        <li key={lab.id}>
          <Link href={`/labs/${lab.id}`} prefetch={false}>
            {lab.title}
          </Link>
          <div style={muted}>{lab.summary}</div>
        </li>
      ))}
    </ul>
  );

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
      <p style={{ ...muted, marginBottom: "0.6rem" }}>실습은 큰 화면용이에요 (가로 1180px 이상).</p>
      {/* 좁은 화면에서도 DOM 순서(=키보드 순서)는 그대로 두고, 복습으로 가는 지름길만 낸다 */}
      {review.map((r) => (
        <p key={r.id} className="lab-phone-hint" style={{ marginBottom: "0.8rem" }}>
          휴대폰이라면{" "}
          <Link href={`/labs/${r.id}`} prefetch={false}>
            {r.title}
          </Link>
          부터 풀어 보세요.
        </p>
      ))}
      {list(practice)}
      {review.length > 0 && (
        <div
          style={{
            marginTop: "1.25rem",
            padding: "0.8rem 1rem",
            border: "1px solid var(--border)",
            borderRadius: "10px",
          }}
        >
          <h3 style={{ fontSize: "0.95rem" }}>출퇴근 복습</h3>
          <p style={{ ...muted, marginBottom: "0.5rem" }}>휴대폰에서 풀기 좋아요.</p>
          {list(review)}
        </div>
      )}
    </section>
  );
}
