#!/usr/bin/env node
// 臺鐵歷史演進 1887–2026 專區：把 data/rail-history.md（十集正文、年表、勘誤、資料來源）
// 轉成 public/rail-history/index.html。海報圖共用海報牆的 public/guides/posters/img/rh01〜rh10.webp。
// 修改內容：編輯 data/rail-history.md，再執行 node build-rail-history.js
'use strict';
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const OUT = path.join(ROOT, 'public', 'rail-history');
const IMG = '/guides/posters/img/';
const md = fs.readFileSync(path.join(ROOT, 'data', 'rail-history.md'), 'utf8').replace(/\r/g, '');

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 行內語法：**粗體**、[文字](https 連結)、行尾兩個空白換行
const inline = (s) => h(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (m, t, u) => `<a href="${u.replace(/&amp;/g, '&').replace(/"/g, '%22').replace(/&/g, '&amp;')}" target="_blank" rel="noopener">${t} ↗</a>`)
  .replace(/ {2}$/, '<br>');

// 把 Markdown 切成區塊：標題、表格、清單、圖片、分隔線、段落
function render(lines) {
  const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim() || l.trim() === '---') { i++; continue; }
    let m;
    if ((m = l.match(/^(#{2,4}) (.*)$/))) { const n = m[1].length; out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if ((m = l.match(/^!\[(.*)\]\((rh\d+)\)$/))) {
      out.push(`<figure class="rh-poster"><a href="${IMG}${m[2]}.webp" target="_blank" rel="noopener"><img src="${IMG}${m[2]}.webp" alt="${h(m[1])} 海報" loading="lazy"></a><figcaption>點圖看原尺寸・海報為歷史意象插畫，以正文勘誤為準</figcaption></figure>`);
      i++; continue;
    }
    if (l.startsWith('|')) {
      const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [hd, , ...body] = rows;
      out.push(`<div class="rh-tw"><table><thead><tr>${cells(hd).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (l.startsWith('- ')) {
      const it = []; while (i < lines.length && lines[i].startsWith('- ')) it.push(lines[i++].slice(2));
      out.push(`<ul>${it.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`); continue;
    }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#|\||!\[|- |---)/.test(lines[i])) p.push(inline(lines[i++]));
    out.push(`<p>${p.join('')}</p>`);
  }
  return out.join('\n');
}

// 依「## 」切段：前言（## EP.01–EP.10 歷史圖文專冊）、目錄（改用縮圖卡片，不輸出）、EP.01〜10、總結
const parts = md.split(/\n(?=## )/);
const intro = (parts.find((p) => /^## EP\.01–/.test(p)) || '').split('\n').slice(1); // 作者、查證日期、範圍、說明
const eps = parts.filter((p) => /^## EP\.\d+｜/.test(p)).map((p) => {
  const [, no, title, years] = p.match(/^## EP\.(\d+)｜(.+?)（(.+?)）/);
  return { no, title, years, id: 'ep' + no, img: 'rh' + no, body: p.split('\n').slice(1) };
});
const summary = parts.filter((p) => /^## 總結/.test(p)).join('\n').split('\n');
const sumTitle = (summary[0] || '').replace(/^## /, '');

const toc = eps.map((e) => `<a class="rh-ep" href="#${e.id}"><img src="${IMG}${e.img}-s.webp" alt="" loading="lazy" width="120" height="${['01', '02', '04', '05'].includes(e.no) ? 160 : 150}"><span><small>EP.${e.no}・${h(e.years)}</small><b>${h(e.title)}</b></span></a>`).join('\n');
const sections = eps.map((e, k) => `<section class="rh-sec" id="${e.id}">
  <h2><span class="rh-no">EP.${e.no}</span>${h(e.title)}<small>${h(e.years)}</small></h2>
  <div class="rh-grid">${render(e.body)}</div>
  <p class="rh-nav">${k ? `<a href="#${eps[k - 1].id}">‹ EP.${eps[k - 1].no}</a>` : ''}<a href="#toc">目錄</a>${k < eps.length - 1 ? `<a href="#${eps[k + 1].id}">EP.${eps[k + 1].no} ›</a>` : ''}</p>
</section>`).join('\n');

const title = '臺鐵歷史演進 1887–2026';
const desc = '從清代騰雲號到臺鐵公司化，十集圖文帶你看臺灣鐵路 139 年：日治路網、柴油化、自強號與電氣化、環島鐵路、高鐵與新世代列車，附年表、勘誤與史料來源。';
const url = `${SITE_URL}/rail-history/`;
const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc, url, image: `${SITE_URL}${IMG}rh01.webp`,
  author: { '@type': 'Person', name: 'Michael' }, inLanguage: 'zh-Hant', dateModified: '2026-12-19' };

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}｜Michael的台灣旅遊攻略</title>
<meta name="description" content="${h(desc)}">
<link rel="icon" href="/avatar.png">
<link rel="apple-touch-icon" href="/avatar.png">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0b5e5a">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Michael的台灣旅遊攻略">
<meta property="og:title" content="${h(title)}｜十集圖文專冊">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}${IMG}rh01.webp">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/guides/guides.css">
<link rel="stylesheet" href="/rail-history/rail-history.css">
</head>
<body>
<nav class="hub" id="hub" aria-label="本站查詢工具"></nav>
<header class="top">
  <div class="top-in">
    <div class="title">
      <h1>${h(title)}</h1>
      <p class="sub">十集圖文專冊：從清代鐵路到臺鐵公司化，附年表、勘誤與史料來源</p>
    </div>
    <a class="badge" href="/" aria-label="Michael的台灣旅遊攻略 首頁">
      <img src="/avatar.png" alt="Michael 頭像" width="48" height="48">
      <span>Michael的台灣旅遊攻略</span>
    </a>
  </div>
</header>
<main class="detail rh">
  <section class="rh-intro">${render(intro)}</section>
  <section id="toc">
    <h2>十集目錄</h2>
    <div class="rh-toc">
${toc}
    </div>
    <p class="rh-more"><a href="/guides/posters/?c=${encodeURIComponent('臺鐵歷史')}">🖼 在海報牆一張張翻看十張海報 →</a></p>
  </section>
${sections}
  <section class="rh-sec rh-sum" id="summary">
    <h2>${h(sumTitle)}</h2>
    ${render(summary.slice(1))}
  </section>
  <p class="share"><a class="btn ghost" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">分享到 Facebook</a>
  <a class="btn ghost" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}">分享到 LINE</a></p>
</main>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<footer class="foot">
  <div class="foot-in">
    <p>歷史事件的典禮、試行、正式營運等日期可能各有記載；2026 年工程進度是有日期的資料快照，請以主管機關最新公告為準。</p>
    <p><a href="/guides/">← 鐵道與不開車旅遊攻略</a>・<a href="/">台灣各縣市活動快查</a></p>
  </div>
</footer>
<script src="/hub.js" defer></script>
</body>
</html>
`;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`已輸出 public/rail-history/：${eps.length} 集`);
