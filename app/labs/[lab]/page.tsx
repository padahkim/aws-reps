import { languageLinks } from "@/lib/language-links";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { labs, loadLabHtml } from "@/lib/content";
import { CardDeckView } from "./card-deck";
import { CommuteReview } from "./commute-review";
import { LabFrame } from "./lab-frame";

export const dynamicParams = false;

export function generateStaticParams() {
  return labs.map((l) => ({ lab: l.id }));
}

type Props = { params: Promise<{ lab: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lab: id } = await params;
  const lab = labs.find((l) => l.id === id);
  return lab ? { ...languageLinks(`/labs/${id}`), title: `${lab.title} — AWS 자격증 학습`, description: lab.summary } : {};
}

/** 실습 화면은 앱바 아래 남은 영역 전체를 독립 HTML 실습이 쓰고, 복습은 앱 화면이다. */
export default async function LabPage({ params }: Props) {
  const { lab: id } = await params;
  const lab = labs.find((l) => l.id === id);
  if (!lab) notFound();
  if (lab.kind === "today") return <CommuteReview />;
  if (lab.kind === "review") return <CommuteReview deckId={lab.id} />;
  const review = labs.find((l) => l.kind === "review" && l.sectionId === lab.sectionId);
  if (lab.kind === "cards") return <CardDeckView deckId={lab.id} next={review && { id: review.id, title: review.title }} />;

  return (
    <div className="lab-shell" data-kind={lab.kind}>
      {lab.kind === "practice" && (
        <p className="lab-narrow-note">
          큰 화면(가로 1180px 이상)용 실습이에요. 좌우로 밀어 볼 수 있어요.
          {review && (
            <>
              {" "}
              <Link href={`/labs/${review.id}`} prefetch={false}>
                휴대폰이라면 {review.title}
              </Link>
            </>
          )}
        </p>
      )}
      <div className="lab-scroll">
        <LabFrame html={loadLabHtml(lab.id)} title={lab.title} />
      </div>
    </div>
  );
}
