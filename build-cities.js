#!/usr/bin/env node
// 產生各縣市活動頁 public/events/<英文縣市名>/index.html（內容直接寫進網頁，搜尋引擎看得到）
// build-site.js 產生 data.json 後會自動執行；也可單獨執行 node build-cities.js（用現有的 public/data.json）
// 產生的頁面不放進儲存庫（見 .gitignore），每日部署時重新產生
'use strict';
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const OUT = path.join(ROOT, 'public', 'events');
const BRAND = 'Michael的台灣旅遊攻略';
const MIN_INDEX = 3; // 少於這個筆數的縣市頁不給搜尋引擎收錄，避免空頁
// [data.json 的縣市名, 網址, 標題用的常見說法]；北中南東離島順序
const CITIES = [
  ['臺北市', 'taipei', '台北'], ['新北市', 'new-taipei', '新北'], ['基隆市', 'keelung', '基隆'], ['桃園市', 'taoyuan', '桃園'],
  ['新竹市', 'hsinchu-city', '新竹市'], ['新竹縣', 'hsinchu-county', '新竹縣'], ['苗栗縣', 'miaoli', '苗栗'], ['臺中市', 'taichung', '台中'],
  ['彰化縣', 'changhua', '彰化'], ['南投縣', 'nantou', '南投'], ['雲林縣', 'yunlin', '雲林'], ['嘉義市', 'chiayi-city', '嘉義市'],
  ['嘉義縣', 'chiayi-county', '嘉義縣'], ['臺南市', 'tainan', '台南'], ['高雄市', 'kaohsiung', '高雄'], ['屏東縣', 'pingtung', '屏東'],
  ['宜蘭縣', 'yilan', '宜蘭'], ['花蓮縣', 'hualien', '花蓮'], ['臺東縣', 'taitung', '台東'], ['澎湖縣', 'penghu', '澎湖'],
  ['金門縣', 'kinmen', '金門'], ['連江縣', 'matsu', '馬祖'],
];
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const KIND = { 觀光: '觀光活動', 文化: '藝文展演' };
const last = (e) => e.end || e.start;
const span = (e) => (e.start === last(e) ? e.start : `${e.start} ~ ${last(e)}`);

function months(today) {
  const [y, m] = today.split('-').map(Number);
  return m === 12 ? `${y}年12月～${y + 1}年1月` : `${y}年${m}～${m + 1}月`;
}

function card(e) {
  const url = safeUrl(e.url), img = safeUrl(e.image);
  const tags = [`<span class="tag k">${KIND[e.k]}</span>`, e.k === '文化' ? `<span class="tag">${h(e.cat)}</span>` : '', e.free ? '<span class="tag free">免費</span>' : '',
    e.address ? `<span class="tag">📍 ${h(e.address)}</span>` : ''].join('');
  return `<article class="ev" data-k="${h(e.k)}" data-end="${h(last(e))}">${img ? `<img loading="lazy" src="${h(img)}" alt="" referrerpolicy="no-referrer">` : ''}<div class="body"><div class="d">${h(span(e))}</div>` +
    `<h3>${url ? `<a href="${h(url)}" target="_blank" rel="noopener">${h(e.name)}</a>` : h(e.name)}</h3><div class="tags">${tags}</div>${e.desc ? `<p>${h(e.desc.slice(0, 160))}</p>` : ''}</div></article>`;
}

function build(data) {
  const today = data.today;
  const guides = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'guides.json'), 'utf8'));
  const paths = [];
  for (const [city, slug, name] of CITIES) {
    const all = data.items.filter((e) => e.city === city && last(e) >= today);
    const acts = all.filter((e) => e.k !== '宗教');
    const soon = acts.filter((e) => e.start >= today).sort((a, b) => a.start.localeCompare(b.start) || last(a).localeCompare(last(b)));
    const now = acts.filter((e) => e.start < today).sort((a, b) => last(a).localeCompare(last(b)));
    const fest = all.filter((e) => e.k === '宗教').sort((a, b) => a.start.localeCompare(b.start));
    const url = `${SITE_URL}/events/${slug}/`;
    const h1 = `${name}活動`;
    const title = `${name}活動 ${months(today)}｜${acts.length ? '近期展覽、節慶、廟會' : '近期廟會慶典'}查詢`;
    const parts = [soon.length && `即將舉行 ${soon.length} 筆`, now.length && `進行中 ${now.length} 筆`, fest.length && `寺廟慶典 ${fest.length} 筆`].filter(Boolean);
    const desc = `${city}近期活動一次看：${parts.join('、') || '目前沒有登錄的活動'}。列出日期、地點與官方連結，資料來自政府開放資料，每天自動更新。`;
    const index = all.length >= MIN_INDEX;
    if (index) paths.push({ path: `/events/${slug}/`, changefreq: 'daily' });
    const gs = guides.filter((g) => {
      const c = g.location.split('·')[0].trim();
      return city.startsWith(c) && !(city === '新竹縣');
    });
    const sec = (t, id, body) => `<section class="cs" id="${id}"><h2>${t}</h2>${body}</section>`;
    const jump = [soon.length && ['soon', `即將舉行 ${soon.length}`], now.length && ['now', `進行中 ${now.length}`], fest.length && ['fest', `廟會慶典 ${fest.length}`]].filter(Boolean);
    const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['首頁', '/'], ['各縣市活動快查', '/events/'], [h1, `/events/${slug}/`]].map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE_URL + p })) };
    const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}｜${BRAND}</title>
<meta name="description" content="${h(desc)}">
${index ? '' : '<meta name="robots" content="noindex">\n'}<link rel="icon" href="/avatar.png">
<link rel="apple-touch-icon" href="/avatar.png">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0b5e5a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${h(title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/og-events.png">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/events/city.css">
</head>
<body>
<nav class="hub" id="hub" aria-label="本站查詢工具"></nav>
<header class="top">
  <div class="top-in">
    <div class="title">
      <h1>${h(h1)}</h1>
      <p class="sub">${h(city)}近期觀光活動・藝文展演・廟會慶典，每天自動更新</p>
    </div>
    <a class="badge" href="/" aria-label="${BRAND} 首頁">
      <img src="/avatar.png" alt="Michael 頭像" width="48" height="48">
      <span>${BRAND}</span>
    </a>
  </div>
</header>
<main class="city">
  <p class="crumb"><a href="/events/">← 各縣市活動快查</a></p>
  <p class="lead">${parts.length ? `${h(city)}未來 ${data.days} 天的活動：${h(parts.join('、'))}。` : `政府開放資料目前沒有登錄${h(city)}未來 ${data.days} 天的活動，請看官方觀光網站。`}更新日期 ${h(today)}。</p>
  <p class="jump">${jump.map(([id, t]) => `<a href="#${id}">${h(t)}</a>`).join('')}<a href="/events/?city=${encodeURIComponent(city)}">🔍 用日期、關鍵字篩選</a></p>
${soon.length ? sec(`即將舉行的${h(name)}活動`, 'soon', `<div class="cl">${soon.map(card).join('\n')}</div>`) : ''}
${now.length ? sec('正在進行', 'now', `<div class="cl">${now.map(card).join('\n')}</div>`) : ''}
${fest.length ? sec('廟會慶典', 'fest', `<p class="small">由農曆換算國曆，實際辦理日期依各寺廟公告。</p><ul class="fl">${fest.map((e) => `<li data-end="${h(last(e))}"><b>${h(span(e))}</b> <span>${h([e.org, e.name].filter(Boolean).join('・'))}</span><small>${h(e.address)}</small></li>`).join('\n')}</ul>`) : ''}
${gs.length ? sec(`${h(name)}不開車旅遊攻略`, 'guides', `<ul class="gl">${gs.map((g) => `<li><a href="/guides/${h(g.id)}/">${h(g.title)}</a><small>${h(g.duration)}</small></li>`).join('')}</ul>`) : ''}
  <section class="cs"><h2>其他縣市活動</h2><nav class="cities" aria-label="各縣市活動">${CITIES.map(([c, s, n]) => (c === city ? `<b>${h(n)}</b>` : `<a href="/events/${s}/">${h(n)}</a>`)).join('')}</nav></section>
</main>
<footer class="foot">
  <div class="foot-in">
    <p>資料來源：<a href="https://data.gov.tw/dataset/7778" target="_blank" rel="noopener">交通部觀光署</a>、<a href="https://cloud.culture.tw/" target="_blank" rel="noopener">文化部</a>、<a href="https://data.gov.tw/dataset/8209" target="_blank" rel="noopener">內政部</a>開放資料，依<a href="https://data.gov.tw/license" target="_blank" rel="noopener">政府資料開放授權條款－第 1 版</a>使用。</p>
    <p>活動資訊以主辦單位公告為準，出發前請再確認。${safeUrl(data.sites[city]) ? `<a href="${h(data.sites[city])}" target="_blank" rel="noopener">${h(city)}官方觀光網站 ↗</a>` : ''}</p>
  </div>
</footer>
<script>
// 當天更新前，先藏起已經結束的活動；圖片載入失敗就移除
(() => { const t = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  document.querySelectorAll('[data-end]').forEach((e) => { if (e.dataset.end < t) e.hidden = true; });
  document.querySelectorAll('.ev img').forEach((i) => { const f = () => i.remove(); if (i.complete && !i.naturalWidth && i.currentSrc) f(); else i.addEventListener('error', f); }); })();
</script>
<script src="/hub.js" defer></script>
</body>
</html>
`;
    fs.mkdirSync(path.join(OUT, slug), { recursive: true });
    fs.writeFileSync(path.join(OUT, slug, 'index.html'), html);
  }
  console.log(`已輸出 public/events/<縣市>/：${CITIES.length} 頁（${paths.length} 頁列入網站地圖）`);
  return paths;
}

module.exports = { build, CITIES };
if (require.main === module) build(JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data.json'), 'utf8')));
