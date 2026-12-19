#!/usr/bin/env node
// 網站封面 public/index.html（michaeltravel.net/）：品牌、各專區卡片（public/tools.json）、最新海報（data/posters.json）
// 新增專區只要改 tools.json，再執行 node build-home.js
'use strict';
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'tools.json'), 'utf8')).filter((t) => /^\/[\w\-/]*$/.test(t.path || ''));
const posters = fs.existsSync(path.join(ROOT, 'data', 'posters.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'posters.json'), 'utf8')) : [];
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TITLE = 'Michael的台灣旅遊攻略';
const DESC = '搭火車、不開車也能玩台灣：各縣市活動與廟會每日更新、鐵道走讀攻略與旅遊海報牆、臺鐵歷史與車次解密圖文，還有金質好客民宿快查。';
const FB = 'https://www.facebook.com/linchenyin.lin';

const cards = tools.map((t) => `<a class="hm-card" href="${h(t.path)}"><span class="hm-i" aria-hidden="true">${h(t.icon)}</span><span><b>${h(t.title)}</b><small>${h(t.desc)}</small></span><span class="hm-go" aria-hidden="true">→</span></a>`).join('\n');
const latest = posters.slice(0, 8).map((p) => `<a class="hm-pc" href="/guides/posters/?p=${h(p.id)}"><img src="/guides/posters/img/${h(p.id)}-s.webp" alt="${h(p.title)}" loading="lazy" width="360" height="${Math.round(p.h * 360 / p.w)}"><span>${h(p.series ? p.series + '・' : '')}${h(p.title)}</span></a>`).join('\n');
const ld = { '@context': 'https://schema.org', '@type': 'WebSite', name: TITLE, url: `${SITE_URL}/`, inLanguage: 'zh-Hant-TW', description: DESC,
  hasPart: tools.map((t) => ({ '@type': 'WebPage', name: t.title, url: SITE_URL + t.path })) };

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${TITLE}｜搭火車玩台灣・活動快查・鐵道攻略</title>
<meta name="description" content="${h(DESC)}">
<link rel="icon" href="/avatar.png">
<link rel="apple-touch-icon" href="/avatar.png">
<link rel="canonical" href="${SITE_URL}/">
<meta name="theme-color" content="#0b5e5a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${TITLE}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${h(DESC)}">
<meta property="og:url" content="${SITE_URL}/">
<meta property="og:image" content="${SITE_URL}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<script>
// 舊的活動分享連結（michaeltravel.net/?q=…）轉到活動快查頁
(() => { const p = new URLSearchParams(location.search); if (['q', 'tab', 'city', 'when', 'cat', 'free'].some((k) => p.has(k))) location.replace('/events/' + location.search + location.hash); })();
</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/home.css">
</head>
<body>
<header class="hm-hero">
  <div class="hm-in">
    <img class="hm-av" src="/avatar.png" alt="Michael 頭像" width="112" height="112">
    <div>
      <h1>${TITLE}</h1>
      <p class="hm-tag">搭火車、不開車，也能玩遍台灣</p>
      <p class="hm-sub">活動快查每天更新・鐵道走讀攻略・旅遊海報牆・臺鐵歷史與車次圖文</p>
      <p class="hm-cta"><a class="hm-btn" href="/events/">📅 查這週有什麼活動</a><a class="hm-btn ghost" href="/guides/">🚂 看鐵道攻略</a><a class="hm-btn fb" href="${FB}" target="_blank" rel="noopener">f 追蹤 Facebook</a></p>
    </div>
  </div>
</header>
<main class="hm-main">
  <section>
    <h2>本站專區</h2>
    <div class="hm-cards">
${cards}
    </div>
  </section>
  ${latest ? `<section>
    <h2>最新旅遊海報 <a class="hm-more" href="/guides/posters/">看全部 ${posters.length} 張 →</a></h2>
    <div class="hm-wall">
${latest}
    </div>
  </section>` : ''}
</main>
<footer class="foot">
  <div class="foot-in">
    <p>活動資料來自政府開放資料，每天台灣時間早上 5 點自動更新；交通與活動資訊以官方公告為準。</p>
  </div>
</footer>
<script src="/hub.js" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'public', 'index.html'), html);
console.log(`已輸出 public/index.html：${tools.length} 個專區、${Math.min(8, posters.length)} 張最新海報`);
