/* 지도 조각을 그리는 함수. data-at 은 요청이 지나가는 곳의 이름이다. */
window.Pic = (() => {
  "use strict";
  const at = k => ` data-at="${k}" data-k="${k}"`;
  /* here = { at, say, good }. good 이면 막은 것이 바라던 일이다. */
  const stop = (here, k) => here && here.at === k ? (here.good ? "stop good" : "stop") : "";
  const mark = (here, k) => stop(here, k) ? `<span class="mark ${here.good ? "good" : ""}">${here.say}</span>` : "";
  return {
    at, mark, stop,
    who: (k, name, sub, tone, note) => `<div class="who ${tone || ""}"${at(k)}>${name}<small>${sub}</small>${note ? `<em>${note}</em>` : ""}</div>`,
    /** 줄 = [목적지, 보낼 곳, 모양] */
    table: (k, name, rows, here, extra = "") => `<div class="rt ${stop(here, k)}"${at(k)}><b>${name}</b><table><thead><tr><th>목적지</th><th>보낼 곳</th></tr></thead><tbody>${rows.map(r => `<tr class="${r[2] || ""}"><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</tbody></table>${extra}${mark(here, k)}</div>`,
    server: (k, o, here) => `<div class="sg ${stop(here, k)}"${at(k)}><p><b>보안 그룹</b> ${o.rule}</p><div class="srv">${o.name}${o.run ? "<i>실행 중</i>" : ""}<code>${o.ip}</code>${o.pub ? `<code class="pubip">${o.pub}</code>` : ""}</div>${o.extra || ""}${mark(here, k)}</div>`,
    subnet: (tone, name, cidr, body) => `<section class="sn ${tone}"><p class="sub-n"><b>${name}</b><code>${cidr}</code></p>${body}</section>`
  };
})();
