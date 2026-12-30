#!/usr/bin/env node
// 鐵道圖文專區：把 data/*.md 的系列圖文專冊轉成靜態網頁，海報圖共用海報牆的 public/guides/posters/img/。
//   /rail-history/   臺鐵歷史演進 1887–2026（data/rail-history.md，海報 rh01〜rh10）
//   /train-numbers/  臺鐵車次解密（data/train-numbers.md，海報 td01〜td07）
// Markdown 寫法：「## 篇次｜標題（年代）」為一集，集內放 ![說明](海報 id)；「## 目錄」會換成縮圖目錄；
// 「# 大標」為系列分隔。修改後執行 node build-series.js
'use strict';
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const IMG = '/guides/posters/img/';

const SERIES = [
  {
    slug: 'rail-history', md: 'rail-history.md', cat: '臺鐵歷史',
    title: '臺鐵歷史演進 1887–2026',
    sub: '十集圖文專冊：從清代鐵路到臺鐵公司化，附年表、勘誤與史料來源',
    desc: '從清代騰雲號到臺鐵公司化，十集圖文帶你看臺灣鐵路 139 年：日治路網、柴油化、自強號與電氣化、環島鐵路、高鐵與新世代列車，附年表、勘誤與史料來源。',
    intro: /^EP\.01–/, // 這個標題下的文字當作前言
    tocTitle: '十集目錄', wallText: '在海報牆一張張翻看十張海報',
    footNote: '歷史事件的典禮、試行、正式營運等日期可能各有記載；2026 年工程進度是有日期的資料快照，請以主管機關最新公告為準。',
    figNote: '點圖看原尺寸・海報為歷史意象插畫，以正文勘誤為準',
  },
  {
    slug: 'train-numbers', md: 'train-numbers.md', cat: '車次解密',
    title: '臺鐵車次怎麼看？單雙號方向與車種編號一次看懂',
    modified: '2026-12-29',
    sub: '七篇圖文：尾數看方向、首碼看分類、前兩碼看運用',
    desc: '臺鐵車次單號、雙號差在哪？西部幹線單號南下、雙號北上，東部幹線相反。七張圖文教你從尾數看方向、首碼看車種，區間車、支線與特殊車次也有實例對照。',
    skip: [/^離線閱讀/],
    tocTitle: '七篇目錄', wallText: '在海報牆一張張翻看七張海報',
    footNote: '車次編碼只提供初步線索，不代表完整行駛路線、固定車型或停靠站；搭車前請查臺鐵當日時刻與公告。',
    figNote: '點圖看原尺寸・班次為海報整理時的觀察範例，以臺鐵最新公告為準',
  },
];

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 行內語法：**粗體**、[文字](https 連結)、行尾兩個空白換行
const inline = (s) => h(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (m, t, u) => `<a href="${u.replace(/&amp;/g, '&').replace(/"/g, '%22').replace(/&/g, '&amp;')}" target="_blank" rel="noopener">${t} ↗</a>`)
  .replace(/ {2}$/, '<br>');

// 區塊：標題、表格、清單（含 - [ ] 確認清單）、引言、圖片、段落
function render(lines, figNote) {
  const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim() || l.trim() === '---') { i++; continue; }
    let m;
    if ((m = l.match(/^(#{2,4}) (.*)$/))) { const n = Math.max(3, m[1].length); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if ((m = l.match(/^!\[(.*)\]\(([a-z]+\d+)\)$/))) {
      out.push(`<figure class="rh-poster"><a href="${IMG}${m[2]}.webp" target="_blank" rel="noopener"><img src="${IMG}${m[2]}.webp" alt="${h(m[1])} 海報" loading="lazy"></a><figcaption>${h(figNote)}</figcaption></figure>`);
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
      const check = it.every((t) => t.startsWith('[ ] '));
      out.push(`<ul${check ? ' class="rh-check"' : ''}>${it.map((t) => `<li>${inline(check ? t.slice(4) : t)}</li>`).join('')}</ul>`); continue;
    }
    if (l.startsWith('>')) {
      const q = []; while (i < lines.length && lines[i].startsWith('>')) q.push(inline(lines[i++].replace(/^> ?/, '')));
      out.push(`<blockquote>${q.join('')}</blockquote>`); continue;
    }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#|\||!\[|- |>|---)/.test(lines[i])) p.push(inline(lines[i++]));
    out.push(`<p>${p.join('')}</p>`);
  }
  return out.join('\n');
}

// 切成區塊：{ level, head, body }；第一行「# 書名」不算
function parse(md) {
  const blocks = []; let cur = { level: 0, head: '', body: [] };
  md.replace(/\r/g, '').split('\n').forEach((l, n) => {
    const m = l.match(/^(#{1,2}) (.*)$/);
    if (m && n > 0) { blocks.push(cur); cur = { level: m[1].length, head: m[2].trim(), body: [] }; } else if (n > 0) cur.body.push(l);
  });
  blocks.push(cur);
  return blocks;
}

function episodesOf(s) {
  const md = fs.readFileSync(path.join(ROOT, 'data', s.md), 'utf8');
  const eps = []; const rest = [];
  for (const b of parse(md)) {
    const img = b.body.map((l) => l.match(/^!\[.*\]\(([a-z]+\d+)\)$/)).find(Boolean);
    const m = b.head.match(/^(.+?)｜(.+?)(?:（(.+?)）)?$/);
    if (b.level === 2 && img && m) {
      const e = { badge: m[1], title: m[2], years: m[3] || '', img: img[1], body: b.body, id: 'ep' + String(eps.length + 1).padStart(2, '0') };
      eps.push(e); rest.push({ ep: e });
    } else rest.push(b);
  }
  return { eps, rest };
}

function build(s) {
  const { eps, rest } = episodesOf(s);
  const url = `${SITE_URL}/${s.slug}/`;
  let intro = [];
  const toc = eps.map((e) => {
    return `<a class="rh-ep" href="#${e.id}"><img src="${IMG}${e.img}-s.webp" alt="" loading="lazy" width="64"><span><small>${h(e.badge)}${e.years ? '・' + h(e.years) : ''}</small><b>${h(e.title)}</b></span></a>`;
  }).join('\n');
  const tocHtml = `<section id="toc">
    <h2>${h(s.tocTitle)}</h2>
    <div class="rh-toc">
${toc}
    </div>
    <p class="rh-more"><a href="/guides/posters/?c=${encodeURIComponent(s.cat)}">🖼 ${h(s.wallText)} →</a></p>
  </section>`;
  const parts = [];
  for (const b of rest) {
    if (b.ep) {
      const e = b.ep, k = eps.indexOf(e);
      parts.push(`<section class="rh-sec" id="${e.id}">
  <h2><span class="rh-no">${h(e.badge)}</span>${h(e.title)}${e.years ? `<small>${h(e.years)}</small>` : ''}</h2>
  <div class="rh-grid">${render(e.body, s.figNote)}</div>
  <p class="rh-nav">${k ? `<a href="#${eps[k - 1].id}">‹ ${h(eps[k - 1].badge)}</a>` : ''}<a href="#toc">目錄</a>${k < eps.length - 1 ? `<a href="#${eps[k + 1].id}">${h(eps[k + 1].badge)} ›</a>` : ''}</p>
</section>`);
      continue;
    }
    if (b.level === 0 || (s.intro && s.intro.test(b.head))) { intro = intro.concat(b.body); continue; }
    if (b.head === '目錄') { parts.push(tocHtml); continue; }
    if ((s.skip || []).some((r) => r.test(b.head))) continue;
    const body = render(b.body, s.figNote);
    if (b.level === 1) parts.push(`<h2 class="rh-part">${inline(b.head)}</h2>${body ? `\n<section class="rh-sec rh-sum">${body}</section>` : ''}`);
    else parts.push(`<section class="rh-sec rh-sum"><h2>${inline(b.head)}</h2>\n${body}</section>`);
  }
  if (!parts.includes(tocHtml)) parts.unshift(tocHtml);
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.desc, url, image: `${SITE_URL}${IMG}${eps[0].img}.webp`,
    author: { '@type': 'Person', name: 'Michael' }, inLanguage: 'zh-Hant', dateModified: s.modified || '2026-12-19' };
  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(s.title)}｜Michael的台灣旅遊攻略</title>
<meta name="description" content="${h(s.desc)}">
<link rel="icon" href="/avatar.png">
<link rel="apple-touch-icon" href="/avatar.png">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0b5e5a">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Michael的台灣旅遊攻略">
<meta property="og:title" content="${h(s.title)}｜圖文專冊">
<meta property="og:description" content="${h(s.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}${IMG}${eps[0].img}.webp">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/guides/guides.css">
<link rel="stylesheet" href="/guides/series.css">
</head>
<body>
<nav class="hub" id="hub" aria-label="本站查詢工具"></nav>
<header class="top">
  <div class="top-in">
    <div class="title">
      <h1>${h(s.title)}</h1>
      <p class="sub">${h(s.sub)}</p>
    </div>
    <a class="badge" href="/" aria-label="Michael的台灣旅遊攻略 首頁">
      <img src="/avatar.png" alt="Michael 頭像" width="48" height="48">
      <span>Michael的台灣旅遊攻略</span>
    </a>
  </div>
</header>
<main class="detail rh">
  <section class="rh-intro">${render(intro, s.figNote)}</section>
${parts.join('\n')}
  <p class="share"><a class="btn ghost" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">分享到 Facebook</a>
  <a class="btn ghost" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}">分享到 LINE</a></p>
</main>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<footer class="foot">
  <div class="foot-in">
    <p>${h(s.footNote)}</p>
    <p><a href="/guides/">← 鐵道與不開車旅遊攻略</a>・<a href="/events/">台灣各縣市活動快查</a></p>
  </div>
</footer>
<script src="/hub.js" defer></script>
</body>
</html>
`;
  fs.mkdirSync(path.join(ROOT, 'public', s.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'public', s.slug, 'index.html'), html);
  console.log(`已輸出 public/${s.slug}/：${eps.length} 篇`);
}

SERIES.forEach(build);
