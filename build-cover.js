#!/usr/bin/env node
// 臉書／LINE 分享首頁時的封面圖，畫面取自首頁主題列車（home-scenes.js、public/home.css）
//   node build-cover.js →  public/home-cover.png（1200×630）
// 需要 playwright；不在每日流程內，只有想換封面時才手動執行。
// 換圖時請改用新檔名並保留舊檔：已分享的舊貼文仍會抓舊圖網址，刪掉會變空白。
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const scenes = require('./home-scenes.js');

const pub = (f) => path.join(__dirname, 'public', f);
const FONTS = path.join(__dirname, '.cache', 'fonts');
const FONT_URL = 'https://raw.githubusercontent.com/google/fonts/main/ofl/';
const font = (file, remote) => {
  const f = path.join(FONTS, file);
  if (!fs.existsSync(f)) { fs.mkdirSync(FONTS, { recursive: true }); execFileSync('curl', ['-fsSL', '-o', f, FONT_URL + remote]); }
  return `data:font/ttf;base64,${fs.readFileSync(f).toString('base64')}`;
};

// 封面上的字要在手機縮圖也看得清楚，所以用短名稱
const NAMES = { '/events/': '活動快查', '/taiwan-pass/': 'Taiwan PASS', '/market-map/': '市場美食' };
const COVER = ['/events/', '/taiwan-pass/', '/market-map/']; // 封面圖放得下三節

const tools = JSON.parse(fs.readFileSync(pub('tools.json'), 'utf8'));
const loco = fs.readFileSync(pub('index.html'), 'utf8').match(/<li class="tr-loco"[\s\S]*?<\/li>/)[0];
const bogie = '<span class="tr-bogie"><i></i><i></i></span>';
const car = (t) => {
  const s = scenes[t.path] || {};
  const art = s.art ? `<svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice">${s.art}</svg>` : `<span class="tr-icon">${t.icon}</span>`;
  return `<li class="tr-car on" style="--c:${s.color || '#0b6e69'}"><a><span class="tr-win">${art}</span><b class="cv-name">${NAMES[t.path] || t.title}</b></a>${bogie}${bogie}</li>`;
};

function page() {
  const list = COVER.map((p) => tools.find((t) => t.path === p)).filter(Boolean);
  const train = loco + list.map(car).join('');
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Dela; src: url(${font('DelaGothicOne-Regular.ttf', 'delagothicone/DelaGothicOne-Regular.ttf')}); }
@font-face { font-family: Noto; font-weight: 100 900; src: url(${font('NotoSansTC.ttf', 'notosanstc/NotoSansTC%5Bwght%5D.ttf')}); }
* { box-sizing: border-box; }
${fs.readFileSync(pub('home.css'), 'utf8')}
body { margin: 0; width: 100vw; height: 100vh; overflow: hidden; position: relative; font-family: Noto, sans-serif; background: linear-gradient(#8fd6f2, #d5f0ee 48%, #fff0c4 72%); }
.cv-sun { position: absolute; inset: 0; background: repeating-conic-gradient(from 0deg at var(--sx) var(--sy), rgba(255,255,255,.34) 0 7deg, transparent 7deg 15deg); -webkit-mask: radial-gradient(circle at var(--sx) var(--sy), #000, transparent 78%); }
.cv-top { position: absolute; z-index: 2; left: 0; right: 0; }
.cv-brand { display: flex; align-items: center; gap: .5em; font-weight: 900; color: #0a4a47; }
.cv-brand img { width: 2.3em; height: 2.3em; border-radius: 50%; border: 3px solid #fff; background: #fff; }
.cv-head { margin: 0; font: 400 72px/1.15 Dela, Noto; color: #d9400f; white-space: nowrap; paint-order: stroke; -webkit-text-stroke: 12px #fffdf6; filter: drop-shadow(0 4px 0 rgba(10,74,71,.32)); }
.cv-head em { font-style: normal; color: #0a4a47; }
.tr { position: absolute; left: 0; right: 0; }
.tr-scroll { animation: none; overflow: visible; }
.tr-track { padding: 0; width: max-content; }
.tr-loco { position: relative; right: auto; flex: 0 0 var(--lw); width: auto; align-self: flex-end; }
.tr-car { flex-basis: var(--w); }
.cv-name { display: block; text-align: center; font-weight: 900; line-height: 1; white-space: nowrap; }
.tr-view { overflow: hidden; }
:root { --sx: 50%; --sy: 60%; } .tr { --w: 195px; --lw: 168px; --gap: 8px; bottom: 0; height: 250px; }
.tr-scroll { position: absolute; left: 12px; bottom: 12px; } .tr-view { inset: 0; } .tr-rail { position: absolute; bottom: 0; left: 0; right: 0; }
.tr-hill { bottom: 78px; } .tr-sea { bottom: 40px; } .tr-near { height: 58px; }
.cv-top { top: 22px; left: 32px; right: 32px; } .cv-brand { font-size: 25px; margin-bottom: 7px; } .cv-head { font-size: 97px; margin-left: 2px; }
.cv-go { margin-left: auto; padding: .42em 1em .48em; border-radius: 99px; background: #0a4a47; color: #fff; font-size: 22px; }
.tr-loco .tr-bogie { left: 7%; gap: 5px; } .tr-loco .tr-bogie ~ .tr-bogie { left: auto; right: 7%; }
.tr-car a { border-width: 9px 9px 0; } .cv-name { font-size: 25px; padding: 12px 0 20px; }
</style>
<div class="cv-sun"></div>
<div class="cv-top"><div class="cv-brand"><img src="data:image/png;base64,${fs.readFileSync(pub('avatar.png')).toString('base64')}">Michael的台灣旅遊攻略<span class="cv-go">點圖進網站 →</span></div>
<h1 class="cv-head"><em>搭火車，</em>玩遍台灣</h1></div>
<div class="tr"><div class="tr-view"><i class="tr-hill"></i><i class="tr-sea"></i><i class="tr-near"></i></div>
<div class="tr-scroll"><ul class="tr-track">${train}</ul></div><div class="tr-rail"></div></div>`;
}

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 800, height: 420 }, deviceScaleFactor: 1.5 });
  await p.setContent(page());
  await p.evaluate(() => document.fonts.ready);
  // 窗景動畫定格在固定位置，每次產生的圖才會一樣
  await p.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); const end = a.effect.getComputedTiming().endTime; a.currentTime = end === Infinity ? 700 : end; }));
  await p.screenshot({ path: pub('home-cover.png') });
  await browser.close();
  console.log('已輸出 public/home-cover.png');
})();
