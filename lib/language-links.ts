import type { Metadata } from "next";

// 공개된 두 페이지가 서로와 자기 자신을 가리킨다. 초안과 준비 중 안내는 검색 대상에서 제외한다.
const open: Record<string, number> = JSON.parse(process.env.JA_OPEN || "{}");
const origin = "https://aws-reps.vercel.app";

// 일본어가 아직 없는 주소는 안내용 HTML만 있고 Next의 탐색용 파일은 없다.
export function availableHere(path: string): boolean {
  return process.env.SITE_LANG !== "ja" || path in open;
}

export function languageLinks(path: string): Metadata {
  if (open[path] !== 0) return {};
  return {
    alternates: {
      languages: {
        ko: origin + path,
        ja: origin + "/ja" + (path === "/" ? "" : path),
      },
    },
  };
}
