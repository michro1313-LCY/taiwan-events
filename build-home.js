#!/usr/bin/env node
// 網站封面 public/index.html（michaeltravel.net/）：品牌、各專區卡片（public/tools.json）、最新海報（data/posters.json）
// 新增專區只要改 tools.json，再執行 node build-home.js
'use strict';
const fs = require('fs');
const path = require('path');

const scenes = require('./home-scenes.js');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'tools.json'), 'utf8')).filter((t) => /^\/[\w\-/]*$/.test(t.path || ''));
const posters = fs.existsSync(path.join(ROOT, 'data', 'posters.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'posters.json'), 'utf8')) : [];
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TITLE = 'Michael的台灣旅遊攻略';
const DESC = '搭火車、不開車也能玩台灣：各縣市活動與廟會每日更新、鐵道走讀攻略與旅遊海報牆、臺鐵歷史與車次解密圖文，還有金質好客民宿快查。';
const FB = 'https://www.facebook.com/linchenyin.lin';

const cards = tools.map((t) => `<a class="hm-card" href="${h(t.path)}"><span class="hm-i" aria-hidden="true">${h(t.icon)}</span><span><b>${h(t.title)}</b><small>${h(t.desc)}</small></span><span class="hm-go" aria-hidden="true">→</span></a>`).join('\n');
// 主題列車：每個專區一節車廂，停靠站（圓點）與車廂一一對應；互動在 public/home-train.js
const PALETTE = ['#0b6e69', '#1c64a3', '#86521c', '#6a4596'];
const wheels = '<span class="tr-bogie" aria-hidden="true"><i></i><i></i></span>';
const cars = tools.map((t, i) => {
  const s = scenes[t.path] || {};
  const art = s.art ? `<svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${s.art}</svg>` : `<span class="tr-icon" aria-hidden="true">${h(t.icon)}</span>`;
  return `<li class="tr-car" style="--c:${s.color || PALETTE[i % PALETTE.length]}"><a href="${h(t.path)}"><span class="tr-win">${art}</span><span class="tr-txt"><b>${h(t.title)}</b><small>${h(t.desc)}</small><span class="tr-go" aria-hidden="true">進入</span></span></a>${wheels}${wheels}</li>`;
}).join('\n');
const stops = tools.map((t, i) => `<li><button type="button" data-i="${i}" aria-label="看第 ${i + 1} 節車廂：${h(t.title)}"><span class="tr-dot" aria-hidden="true">${h(t.icon)}</span><span class="tr-name" aria-hidden="true">${h(t.title)}</span></button></li>`).join('');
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
<meta property="og:image" content="${SITE_URL}/home-cover.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="搭火車，玩遍台灣：首頁主題列車載著活動快查、Taiwan PASS 與市場美食">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<script>
// 舊的活動分享連結（michaeltravel.net/?q=…）轉到活動快查頁
(() => { const p = new URLSearchParams(location.search); if (['q', 'tab', 'city', 'when', 'cat', 'free'].some((k) => p.has(k))) location.replace('/events/' + location.search + location.hash); })();
</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/home.css?v=3">
</head>
<body>
<header class="hm-hero">
  <div class="hm-in">
    <img class="hm-av" src="/avatar.png" alt="Michael 頭像" width="96" height="96">
    <div>
      <h1>${TITLE}</h1>
      <p class="hm-tag">搭火車、不開車，也能玩遍台灣</p>
    </div>
    <a class="hm-btn fb" href="${FB}" target="_blank" rel="noopener">f 追蹤 Facebook</a>
  </div>
  <section class="tr" id="train" aria-label="主題列車，左右滑動選擇主題">
    <div class="tr-view" aria-hidden="true"><i class="tr-hill"></i><i class="tr-sea"></i><i class="tr-near"></i></div>
    <div class="tr-scroll">
      <ul class="tr-track">
        <li class="tr-loco" aria-hidden="true"><svg viewBox="0 0 300 236"><path d="M300 12H150C92 12 48 62 14 138C4 162 8 196 30 196H300Z" fill="#fffdf6"/><path d="M12 146H300V196H30C10 196 5 168 12 146Z" fill="#e2551d"/><path d="M12 146H300V156H8Z" fill="#f4b52e"/><path d="M144 34H176V102H62C88 64 112 38 144 34Z" fill="#23425c"/><path d="M144 34H156L110 102H62C88 64 112 38 144 34Z" fill="#4b7594"/><rect x="200" y="42" width="58" height="96" rx="8" fill="#e9e4d4"/><rect x="210" y="52" width="38" height="42" rx="5" fill="#23425c"/><path d="M150 0H300V13H138Z" fill="#8b949a"/><ellipse cx="32" cy="136" rx="13" ry="7" transform="rotate(-52 32 136)" fill="#fff2a8" stroke="#c9b45a" stroke-width="2"/><path d="M34 196H300V208H52Z" fill="#3b4247"/></svg>${wheels}${wheels}</li>
${cars}
      </ul>
    </div>
    <div class="tr-rail" aria-hidden="true"></div>
    <div class="tr-line">
      <button type="button" class="tr-ctl" data-go="-1" aria-label="上一節車廂">‹</button>
      <ol class="tr-stops">${stops}</ol>
      <button type="button" class="tr-ctl" data-go="1" aria-label="下一節車廂">›</button>
      <button type="button" class="tr-ctl tr-play" aria-label="暫停自動播放" hidden><span aria-hidden="true"></span></button>
    </div>
  </section>
</header>
<main class="hm-main">
  <section>
    <h2>全部專區</h2>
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
<script src="/home-train.js?v=2" defer></script>
<script src="/hub.js" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'public', 'index.html'), html);
console.log(`已輸出 public/index.html：${tools.length} 個專區、${Math.min(8, posters.length)} 張最新海報`);
