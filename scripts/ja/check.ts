// 일본어 사전 검사와 진행 보고.
//   npm run ja:check              잘못이 있으면 실패. 번역이 덜 된 것은 알려만 준다
//   npm run ja:check -- saa-02    그 단위에서 아직 번역이 없는 글을 사전 모양으로 내놓는다 (번역할 목록)
import { gaps, problems, readSources, status, unused } from "./dict.ts";

const all = readSources();
const want = process.argv.slice(2).find((a) => a !== "--");
if (want) {
  const left = new Set(all.filter((s) => s.unit === want).flatMap(gaps));
  console.log(JSON.stringify(Object.fromEntries([...left].map((k) => [k, ""])), null, 2));
  process.exit(0);
}

const stale = unused(all);
for (const unit of Object.keys(status)) {
  const mine = all.filter((s) => s.unit === unit);
  const total = new Set(mine.flatMap((s) => s.keys)).size;
  const left = new Set(mine.flatMap(gaps)).size;
  console.log(`일본어 ${unit} [${status[unit]}]: ${total - left}/${total} 번역` + (stale[unit].length ? `, 원문이 바뀐 줄 ${stale[unit].length}` : ""));
  for (const k of stale[unit]) console.log(`  원문이 바뀜: ${k.slice(0, 70)}`);
  if (status[unit] === "live" && left) console.log(`  ⚠ 공개 중인데 빠진 글이 ${left}개 — 그 화면은 채울 때까지 한국어판으로 안내된다`);
}
const bad = problems(all);
if (bad.length) {
  console.error(`\n일본어 사전에 고칠 것이 ${bad.length}건 있습니다:\n- ${bad.join("\n- ")}`);
  process.exit(1);
}
