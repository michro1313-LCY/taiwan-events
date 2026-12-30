#!/usr/bin/env node
// 把 data/guides.json（從舊站 taiwan-travel-guide 搬來的走讀攻略）產生成靜態網頁：
//   public/guides/index.html          攻略清單（可依分類、縣市、關鍵字篩選）
//   public/guides/<id>/index.html     每篇攻略的完整行程頁
// 新增或修改攻略：編輯 data/guides.json，海報圖放 public/guides/img/，再執行 node build-guides.js
'use strict';
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://michaeltravel.net';
const ROOT = __dirname;
const OUT = path.join(ROOT, 'public', 'guides');
const guides = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'guides.json'), 'utf8'));
// Michael 以前做的旅遊海報：data/posters.json，圖檔在 public/guides/posters/img/（<id>.webp 大圖、<id>-s.webp 縮圖）
// 海報可用 guide（攻略 id）或 link（[網址, 按鈕文字]）在大圖下方連到相關頁面
const posters = fs.existsSync(path.join(ROOT, 'data', 'posters.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'posters.json'), 'utf8')) : [];
const postersOf = (id) => posters.filter((p) => p.guide === id);
const PCATS = ['臺鐵歷史', '車次解密', '元旦三天兩夜', '鐵道', '寺廟美食', '一日遊', '多日行程', '交通資訊'];
const PICON = { 臺鐵歷史: '📜', 車次解密: '🔢', 元旦三天兩夜: '🎆', 鐵道: '🚂', 寺廟美食: '🏮', 一日遊: '🌿', 多日行程: '🧳', 交通資訊: '🚌' };

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const city = (g) => g.location.split('·')[0].trim();
const usesRail = (g) => g.rail || g.transport.some((t) => /臺鐵|台鐵/.test(t));
const cats = (g) => {
  const c = [];
  if (g.rail) c.push('鐵道車站');
  if (usesRail(g)) c.push('搭火車去');
  if (/歷史|文化|驛站|媽祖|陶瓷|走讀/.test(g.type + g.title)) c.push('歷史文化');
  if (/一日遊|交通|步道|美食/.test(g.type + g.title)) c.push('一日遊');
  return c;
};
const CHIPS = [['', '全部'], ['鐵道車站', '🚂 鐵道車站'], ['搭火車去', '🚆 搭火車去'], ['歷史文化', '🏯 歷史文化'], ['一日遊', '🌿 一日遊']];

const head = ({ title, desc, url, image, css }) => `<!doctype html>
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
<meta property="og:title" content="${h(title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="${css}">
</head>
<body>
<nav class="hub" id="hub" aria-label="本站查詢工具"></nav>`;

const top = (title, sub, extra = '') => `
<header class="top">
  <div class="top-in">
    <div class="title">
      <h1>${h(title)}</h1>
      <p class="sub">${h(sub)}</p>
    </div>
    <a class="badge" href="/" aria-label="Michael的台灣旅遊攻略 首頁">
      <img src="/avatar.png" alt="Michael 頭像" width="48" height="48">
      <span>Michael的台灣旅遊攻略</span>
    </a>
  </div>${extra}
</header>`;

const foot = (back) => `
<footer class="foot">
  <div class="foot-in">
    <p>攻略內容為 Michael 實地規劃與查證；交通班次、開放時間會變動，出發前請再查官方公告。</p>
    <p>${back}</p>
  </div>
</footer>
<script src="/hub.js" defer></script>
</body>
</html>
`;

// ── 清單頁 ──
const cities = [...new Set(guides.map(city))];
const cards = guides.map((g) => {
  const img = g.image ? `<img src="${h(g.image)}" alt="" loading="lazy" width="112" height="140">` : '<span class="noimg" aria-hidden="true">🚉</span>';
  const np = postersOf(g.id).length;
  const tags = [g.type, g.duration, usesRail(g) ? '搭火車可到' : '', np ? `🖼 ${np} 張海報` : ''].filter(Boolean).map((t) => `<span class="tag">${h(t)}</span>`).join('');
  const search = [g.title, g.location, g.type, g.intro, ...g.stops.map((s) => s[0])].join(' ');
  return `<a class="ev gd" href="${h(g.id)}/" data-c="${h(cats(g).join(' '))}" data-city="${h(city(g))}" data-s="${h(search)}">
  ${img}<div class="body"><div class="d">📍 ${h(g.location)}</div><h2>${h(g.title)}</h2><div class="tags">${tags}</div><p>${h(g.intro)}</p></div></a>`;
}).join('\n');

const listHtml = head({
  title: '鐵道與不開車旅遊攻略',
  desc: `Michael 的 ${guides.length} 篇台灣不開車走讀攻略：百年車站、平溪線、老街、廟宇與一日遊，附完整行程順序、交通方式、地圖與查證來源。`,
  url: `${SITE_URL}/guides/`,
  image: `${SITE_URL}/og.png`,
  css: '/guides/guides.css',
}) + top('鐵道與不開車旅遊攻略', `${guides.length} 篇搭火車、捷運就能去的走讀路線，附交通、行程順序與查證來源`,
  `\n  <nav class="tabs" id="tabs" role="tablist">${CHIPS.map(([v, t], i) => `<button type="button" role="tab" data-v="${v}" aria-selected="${i === 0}">${t}</button>`).join('')}${posters.length ? `<a class="tab-link" href="posters/">🖼 海報牆（${posters.length}）</a>` : ''}</nav>`) + `
<section class="filters" aria-label="篩選">
  <div class="filters-in">
    <input type="search" id="q" placeholder="搜尋地點、車站、景點…（例：平溪、媽祖、老街）" autocomplete="off">
    <select id="city" aria-label="縣市"><option value="">全部縣市</option>${cities.map((c) => `<option>${h(c)}</option>`).join('')}</select>
  </div>
  <div class="meta" id="meta" aria-live="polite">共 ${guides.length} 篇攻略</div>
</section>
${posters.length ? `<a class="wall-cta" href="posters/"><span>🖼</span><span><b>Michael 的旅遊海報牆</b><small>${posters.length} 張臺鐵歷史、車次解密、鐵道、寺廟美食、一日遊與多日行程海報，點開看大圖</small></span><span class="go">看海報 →</span></a>` : ''}
<main id="list" class="list grid">
${cards}
<p class="empty" id="empty" hidden>找不到符合的攻略，換個關鍵字試試。</p>
</main>
<script>
(() => {
  const cards = [...document.querySelectorAll('.gd')], q = document.getElementById('q'), city = document.getElementById('city');
  const tabs = [...document.querySelectorAll('#tabs button')], meta = document.getElementById('meta'), empty = document.getElementById('empty');
  let cat = new URLSearchParams(location.search).get('c') || '';
  const run = () => {
    const k = q.value.trim().toLowerCase(); let n = 0;
    cards.forEach((c) => {
      const ok = (!cat || c.dataset.c.split(' ').includes(cat)) && (!city.value || c.dataset.city === city.value) && (!k || c.dataset.s.toLowerCase().includes(k));
      c.hidden = !ok; if (ok) n++;
    });
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === cat)));
    meta.textContent = '共 ' + n + ' 篇攻略'; empty.hidden = n > 0;
  };
  tabs.forEach((b) => b.addEventListener('click', () => { cat = b.dataset.v; run(); }));
  q.addEventListener('input', run); city.addEventListener('change', run); run();
})();
</script>` + foot('<a href="/">← 回 Michael的台灣旅遊攻略 首頁</a>・<a href="/events/">台灣各縣市活動快查</a>');

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), listHtml);

// ── 每篇攻略頁 ──
// 選填欄位：seoTitle／seoDesc（搜尋結果用的標題與說明，沒填就用 title／intro）、
// sections（行程前的補充專段：h 標題、p 段落、list 清單、tables 表格 {cap, head, rows}、links [[文字, 網址]]）
const section = (s) => `<section class="extra">
    <h2>${h(s.h)}</h2>
    ${(s.p || []).map((t) => `<p>${h(t)}</p>`).join('')}${s.list ? `<ul>${s.list.map((t) => `<li>${h(t)}</li>`).join('')}</ul>` : ''}${(s.tables || []).map((t) => `<div class="tw"><table>${t.cap ? `<caption>${h(t.cap)}</caption>` : ''}<thead><tr>${t.head.map((c) => `<th scope="col">${h(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}${s.links ? `<ul>${s.links.map(([t, u]) => `<li><a target="_blank" rel="noopener" href="${h(u)}">${h(t)} ↗</a></li>`).join('')}</ul>` : ''}
  </section>`;
for (const g of guides) {
  const url = `${SITE_URL}/guides/${g.id}/`;
  const route = 'https://www.google.com/maps/dir/' + g.stops.map((s) => encodeURIComponent(s[0])).join('/');
  const poster = g.image ? `<figure class="poster"><img src="../${h(g.image)}" alt="${h(g.title)} 海報"></figure>` : '';
  const stops = g.stops.map((s, i) => `<li><span class="no">${String(i + 1).padStart(2, '0')}</span><div><h3>${h(s[0])}</h3><p>${h(s[1])}</p>
<dl><div><dt>移動／抵達</dt><dd>${h(s[2])}</dd></div><div><dt>建議停留</dt><dd>${h(s[3])}</dd></div></dl>
<a class="pin" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(s[0])}">開啟地圖 ↗</a></div></li>`).join('\n');
  const sources = g.sources.map((s) => `<li><a target="_blank" rel="noopener" href="${h(s[1])}">${h(s[0])} ↗</a></li>`).join('');
  const ld = { '@context': 'https://schema.org', '@type': 'TouristTrip', name: g.title, description: g.intro, url,
    itinerary: { '@type': 'ItemList', itemListElement: g.stops.map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'TouristAttraction', name: s[0] } })) },
    provider: { '@type': 'Person', name: 'Michael' } };
  const html = head({ title: g.seoTitle || g.title, desc: g.seoDesc || g.intro, url, image: g.image ? `${SITE_URL}/guides/${g.image}` : `${SITE_URL}/og.png`, css: '/guides/guides.css' })
    + top(g.title, `${g.location}・${g.type}`) + `
<main class="detail">
  <a class="back" href="../">← 全部攻略</a>
  <section class="hero">
    <div>
      <p class="lead">${h(g.intro)}</p>
      <div class="facts"><span>📍 ${h(g.location)}</span><span>⏱ ${h(g.duration)}</span><span>✓ 查證日期 ${h(g.verified)}</span></div>
      <section class="box">
        <h2>交通方式</h2>
        <ul>${g.transport.map((t) => `<li>${h(t)}</li>`).join('')}</ul>
        <a class="btn" target="_blank" rel="noopener" href="${route}">開啟完整 Google 地圖路線 ↗</a>
      </section>
    </div>
    ${poster}
  </section>
${(g.sections || []).map((x) => `  ${section(x)}\n`).join('')}  <section>
    <h2>完整行程順序</h2>
    <ol class="stops">
${stops}
    </ol>
  </section>
  ${postersOf(g.id).length ? `<section>
    <h2>相關海報</h2>
    <div class="wall mini">${postersOf(g.id).map((p) => `<a class="pc" href="../posters/?p=${p.id}"><img src="../posters/img/${p.id}-s.webp" alt="${h(p.title)}" loading="lazy" width="360" height="${Math.round(p.h * 360 / p.w)}"><span>${h(p.series ? p.series + '・' : '')}${h(p.title)}</span></a>`).join('')}</div>
  </section>` : ''}
  <section class="box note">
    <h2>查證說明</h2>
    <p>${h(g.note)}</p>
    <p class="small">標示「約」的距離與時間為官方資料、公開路線或地圖步行估算；入口、施工、天候與交通都可能造成差異。</p>
  </section>
  <section>
    <h2>查證來源</h2>
    <ol class="src">${sources}</ol>
  </section>
  <p class="share"><a class="btn ghost" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">分享到 Facebook</a>
  <a class="btn ghost" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}">分享到 LINE</a></p>
</main>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` + foot('<a href="../">← 全部攻略</a>・<a href="/events/">台灣各縣市活動快查</a>');
  fs.mkdirSync(path.join(OUT, g.id), { recursive: true });
  fs.writeFileSync(path.join(OUT, g.id, 'index.html'), html);
}

// ── 海報牆 ──
if (posters.length) {
  const gById = Object.fromEntries(guides.map((g) => [g.id, g]));
  const pcities = [...new Set(posters.map((p) => p.place.split(/[·・]/)[0].trim()))];
  const items = posters.map((p) => `<a class="pc" id="p-${p.id}" href="img/${p.id}.webp" data-id="${p.id}" data-c="${h(p.cat)}" data-city="${h(p.place.split(/[·・]/)[0].trim())}" data-s="${h([p.title, p.place, p.series, p.cat, p.text || ''].join(' '))}">
  <img src="img/${p.id}-s.webp" alt="${h(p.title)}" loading="lazy" width="360" height="${Math.round(p.h * 360 / p.w)}">
  <span>${p.series ? `<small>${h(p.series)}</small>` : ''}${h(p.title)}</span><em>${PICON[p.cat] || ''} ${h(p.place)}${p.text ? '・📝 附文字說明' : ''}</em></a>`).join('\n');
  const data = Object.fromEntries(posters.map((p) => [p.id, { t: (p.series ? p.series + '｜' : '') + p.title, pl: p.place, g: p.guide && gById[p.guide] ? ['../' + p.guide + '/', '看完整攻略：' + gById[p.guide].title] : p.link || null, x: p.text || '' }]));
  const html = head({ title: 'Michael 的旅遊海報牆', desc: `${posters.length} 張 Michael 親手整理的台灣旅遊海報：鐵道、寺廟美食散步、一日遊、三天兩夜行程與交通資訊，點開看大圖。`, url: `${SITE_URL}/guides/posters/`, image: `${SITE_URL}/og.png`, css: '/guides/guides.css' })
    + top('Michael 的旅遊海報牆', `${posters.length} 張臺鐵歷史、車次解密、鐵道、寺廟美食、一日遊與多日行程海報，點開看大圖`,
      `\n  <nav class="tabs" id="tabs" role="tablist"><a class="tab-link" href="../">← 旅遊攻略</a>${[['', '全部'], ...PCATS.map((c) => [c, PICON[c] + ' ' + c])].map(([v, t], i) => `<button type="button" role="tab" data-v="${v}" aria-selected="${i === 0}">${t}</button>`).join('')}</nav>`) + `
<section class="filters" aria-label="篩選">
  <div class="filters-in">
    <input type="search" id="q" placeholder="搜尋海報：地點、寺廟、車站…（例：媽祖、平溪、花蓮）" autocomplete="off">
    <select id="city" aria-label="地區"><option value="">全部地區</option>${pcities.map((c) => `<option>${h(c)}</option>`).join('')}</select>
  </div>
  <div class="meta" id="meta" aria-live="polite">共 ${posters.length} 張海報</div>
</section>
<main class="wall" id="list">
${items}
<p class="empty" id="empty" hidden>找不到符合的海報，換個關鍵字試試。</p>
</main>
<dialog id="lb" aria-label="海報大圖">
  <div class="lb-bar"><b id="lbT"></b><button type="button" id="lbX" aria-label="關閉">✕</button></div>
  <div class="lb-img" id="lbS"><img id="lbI" alt=""><div class="lb-txt" id="lbX2" hidden></div></div>
  <div class="lb-foot"><span id="lbP"></span><a id="lbG" hidden></a><button type="button" id="lbTx" hidden>📝 看文字說明</button><a id="lbO" target="_blank" rel="noopener">開新分頁看原尺寸 ↗</a><button type="button" id="lbPrev">‹ 上一張</button><button type="button" id="lbNext">下一張 ›</button></div>
</dialog>
<script>
(() => {
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  const cards = [...document.querySelectorAll('.pc')], q = document.getElementById('q'), city = document.getElementById('city');
  const tabs = [...document.querySelectorAll('#tabs button')], meta = document.getElementById('meta'), empty = document.getElementById('empty');
  const sp = new URLSearchParams(location.search); let cat = sp.get('c') || '';
  const run = () => {
    const k = q.value.trim().toLowerCase(); let n = 0;
    cards.forEach((c) => { const ok = (!cat || c.dataset.c === cat) && (!city.value || c.dataset.city === city.value) && (!k || c.dataset.s.toLowerCase().includes(k)); c.hidden = !ok; if (ok) n++; });
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === cat)));
    meta.textContent = '共 ' + n + ' 張海報'; empty.hidden = n > 0;
  };
  tabs.forEach((b) => b.addEventListener('click', () => { cat = b.dataset.v; run(); }));
  q.addEventListener('input', run); city.addEventListener('change', run); run();
  const lb = document.getElementById('lb'), I = document.getElementById('lbI'), T = document.getElementById('lbT'), P = document.getElementById('lbP'), G = document.getElementById('lbG'), O = document.getElementById('lbO'), X = document.getElementById('lbX2'), S = document.getElementById('lbS');
  let cur = null;
  const open = (id) => {
    const d = D[id]; if (!d) return; cur = id;
    I.src = 'img/' + id + '.webp'; I.alt = d.t; T.textContent = d.t; P.textContent = '📍 ' + d.pl; O.href = 'img/' + id + '.webp';
    X.replaceChildren(); X.hidden = !d.x; document.getElementById('lbTx').hidden = !d.x; S.scrollTop = 0;
    if (d.x) { const hd = document.createElement('h2'); hd.textContent = '📝 海報文字說明'; X.append(hd);
      d.x.split('\\n').forEach((l, i) => { l = l.trim(); if (!l) return; const e = document.createElement(l.startsWith('## ') ? 'h3' : 'p'); e.textContent = l.replace(/^## /, ''); if (i === 0) e.className = 'lead'; X.append(e); }); }
    if (d.g) { G.hidden = false; G.href = d.g[0]; G.textContent = d.g[1] + ' →'; } else G.hidden = true;
    if (!lb.open) lb.showModal();
    history.replaceState(null, '', '?p=' + id);
  };
  const step = (n) => { const vis = cards.filter((c) => !c.hidden); const i = vis.findIndex((c) => c.dataset.id === cur); const nx = vis[(i + n + vis.length) % vis.length]; if (nx) open(nx.dataset.id); };
  cards.forEach((c) => c.addEventListener('click', (e) => { e.preventDefault(); open(c.dataset.id); }));
  document.getElementById('lbX').addEventListener('click', () => lb.close());
  document.getElementById('lbTx').addEventListener('click', () => X.scrollIntoView({ behavior: 'smooth' }));
  document.getElementById('lbPrev').addEventListener('click', () => step(-1));
  document.getElementById('lbNext').addEventListener('click', () => step(1));
  lb.addEventListener('close', () => history.replaceState(null, '', location.pathname + (cat ? '?c=' + encodeURIComponent(cat) : '')));
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
  document.addEventListener('keydown', (e) => { if (!lb.open) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  if (sp.get('p')) open(sp.get('p'));
})();
</script>` + foot('<a href="../">← 鐵道與不開車旅遊攻略</a>・<a href="/events/">台灣各縣市活動快查</a>');
  fs.mkdirSync(path.join(OUT, 'posters'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'posters', 'index.html'), html);
}
console.log(`已輸出 public/guides/：清單 + ${guides.length} 篇攻略 + 海報牆 ${posters.length} 張`);
