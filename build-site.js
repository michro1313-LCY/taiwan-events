#!/usr/bin/env node
// 產生公開網站用的資料檔 public/data.json
// 合併觀光（交通部觀光署）、文化（文化部，縣市政府文化單位）、宗教（內政部寺廟慶典＋上面兩者中的宗教活動）
//
// 用法：
//   node build-site.js                 產生未來 90 天的資料
//   node build-site.js --days 120      往後看 120 天
//   node build-site.js --refresh       強制重新下載資料
//
// 產生後用瀏覽器打開 public/events/index.html 需透過本機伺服器，例如：npx serve public

const fs = require('fs');
const path = require('path');
const tour = require('./tw-events.js');
const culture = require('./tw-culture.js');
const religion = require('./tw-religion.js');
const cities = require('./build-cities.js');
const pass = require('./optimize-taiwan-pass.js');
const passRoutes = require('./build-pass-routes.js');

const OUT = path.join(__dirname, 'public', 'data.json');
const SITE_URL = process.env.SITE_URL || 'https://michaeltravel.net/';

(async () => {
  const o = tour.parseArgs(process.argv.slice(2));
  if (!process.argv.includes('--days') && !process.argv.includes('-d')) o.days = 90;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });

  const [t, c, f] = await Promise.all([
    tour.loadEvents(o.refresh),
    culture.loadCulture(o.refresh),
    // 內政部網站常擋海外連線（例如 GitHub Actions），下載失敗時改用 data/festival.xml 備份，再不行就略過寺廟慶典
    religion.loadFestivals(o.refresh).catch((e) => {
      const backup = path.join(__dirname, 'data', 'festival.xml');
      if (!fs.existsSync(backup)) { console.error(`⚠ 寺廟慶典資料下載失敗（${e.message}），本次略過`); return []; }
      console.error(`⚠ 寺廟慶典資料下載失敗（${e.message}），改用 data/festival.xml 備份`);
      fs.mkdirSync(tour.CACHE_DIR, { recursive: true });
      fs.copyFileSync(backup, path.join(tour.CACHE_DIR, 'festival.xml'));
      return religion.loadFestivals(false);
    }),
  ]);

  const byUrl = (a, b) => !!b.url - !!a.url; // 同名活動保留有網址的那筆
  const tourRows = tour
    .filter(t.events.map(tour.simplify).sort(byUrl), { ...o, gov: false })
    .map((e) => ({ ...e, k: '觀光', cat: e.source, org: e.source }));
  const cultureRows = tour
    .filter(c.events.flatMap(culture.simplify).sort(byUrl), { ...o, gov: true })
    .map((e) => ({ ...e, k: '文化', cat: e.source }));
  const festRows = tour
    .filter(religion.festivalRows(f, today, o.days + 1), { ...o, gov: false })
    .map((e) => ({ ...e, k: '宗教', cat: e.source }));

  const items = [...tourRows, ...cultureRows, ...festRows].map((e) => {
    const r = {
      k: e.k,
      name: e.name,
      city: e.city,
      address: e.address,
      start: e.start,
      end: e.end,
      cat: e.cat,
      org: e.org || '',
      free: e.free ? 1 : 0,
      url: e.url,
      image: e.image,
      desc: /^[無.\-－]?$/.test((e.desc || '').trim()) ? '' : e.desc.slice(0, 500),
    };
    if (e.k !== '宗教' && religion.isReligious(e)) r.rel = 1; // 觀光／文化活動中與宗教相關的，也列在宗教分頁
    if (e.price) r.price = String(e.price).slice(0, 80);
    if (e.tel) r.tel = e.tel;
    for (const key of Object.keys(r)) if (r[key] === '' || r[key] === 0) delete r[key];
    return r;
  });

  const data = {
    generated: new Date().toISOString(),
    today,
    days: o.days,
    updated: { tour: tour.day(t.updated), culture: c.updated, festival: f.length ? fs.statSync(path.join(tour.CACHE_DIR, 'festival.xml')).mtime.toISOString().slice(0, 10) : '' },
    count: { 觀光: tourRows.length, 文化: cultureRows.length, 宗教: festRows.length + items.filter((e) => e.rel).length },
    sites: tour.CITY_SITES,
    gods: religion.GODS,
    items,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(data));
  // 給搜尋引擎的網站地圖：列出 public/tools.json 裡的每個查詢頁
  const tools = JSON.parse(fs.readFileSync(path.join(path.dirname(OUT), 'tools.json'), 'utf8'));
  // 再加上每篇旅遊攻略的完整行程頁（data/guides.json）
  const gFile = path.join(__dirname, 'data', 'guides.json');
  const pages = [{ path: '/', changefreq: 'weekly' }, ...tools.filter((t) => t.path !== '/').map((t) => ({ path: t.path, changefreq: t.changefreq }))];
  if (fs.existsSync(gFile)) JSON.parse(fs.readFileSync(gFile, 'utf8')).forEach((g) => pages.push({ path: `/guides/${g.id}/`, changefreq: 'monthly' }));
  if (fs.existsSync(path.join(__dirname, 'data', 'posters.json'))) pages.push({ path: '/guides/posters/', changefreq: 'weekly' });
  pages.push(...cities.build(data)); // 各縣市活動頁
  const urls = pages.map((t) => `<url><loc>${new URL(t.path, SITE_URL).href}</loc><lastmod>${today}</lastmod><changefreq>${t.changefreq || 'weekly'}</changefreq></url>`).join('');
  fs.writeFileSync(path.join(path.dirname(OUT), 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`);
  // 部署時在 Taiwan PASS 頁加入三天兩夜路線，再把大資料檔拆小；失敗就用原版上線，不影響其他頁
  if (process.env.GITHUB_ACTIONS) {
    try { passRoutes.build(path.join(__dirname, 'public', 'taiwan-pass')); } catch (e) { console.error(`⚠ Taiwan PASS 路線沒有加入（${e.message}）`); }
    try { pass.optimize(path.join(__dirname, 'public', 'taiwan-pass')); } catch (e) { console.error(`⚠ Taiwan PASS 頁加速失敗（${e.message}），沿用原版`); }
  }
  const kb = (fs.statSync(OUT).size / 1024).toFixed(0);
  console.log(`已輸出 ${OUT}（${items.length} 筆，${kb} KB）｜觀光 ${data.count.觀光}、文化 ${data.count.文化}、宗教 ${data.count.宗教}`);
})().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
