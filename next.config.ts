import { existsSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";
import createMDX from "@next/mdx";

// output: "export" — 서버 런타임 없는 순수 정적 사이트 (호스트 비종속 배포).
// Route Handler·DB 등 서버 기능이 필요해지면 이 옵션만 제거한다.
// SITE_LANG=ja 는 일본어판 빌드(scripts/ja/build.ts)가 소스 사본 안에서만 켠다.
// open.json 은 그 스크립트가 적는 "일본어판이 있는 주소" 목록 — 언어 전환 버튼이 읽는다.
const isJa = process.env.SITE_LANG === "ja";
const openList = isJa ? "open.json" : ".ja/open.json";

const nextConfig: NextConfig = {
  output: "export",
  ...(isJa && { basePath: "/ja" }),
  env: {
    SITE_LANG: isJa ? "ja" : "ko",
    JA_OPEN: process.env.NODE_ENV === "production" && existsSync(openList) ? readFileSync(openList, "utf8") : "{}",
  },
};

// MDX (규약 v3, #40) — 본문 .mdx import 용. remark/rehype 플러그인 금지:
// Next 16 + Turbopack에서 플러그인 지원이 불안정하다 (#15 결정 코멘트 참조).
const withMDX = createMDX({});

export default withMDX(nextConfig);
