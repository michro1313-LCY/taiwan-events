#!/usr/bin/env node
// 產生「金質好客民宿快查」頁的資料 public/bnb/data.json
// 得獎名單（主題＋旅宿 ID）在 data/golden-bnb-2026.json；
// 地址、電話、介紹、網站、照片從交通部觀光署旅宿開放資料即時抓取，跟著每日排程更新。
//
// 用法：node build-bnb.js

const fs = require('fs');
const path = require('path');
const { download, unzipEntry } = require('./tw-events.js');

const HOTEL_URL = 'https://media.taiwan.net.tw/XMLReleaseAll_public/v2.0/Zh_tw/Hotel-json.zip';
const LIST = path.join(__dirname, 'data', 'golden-bnb-2026.json');
const OUT = path.join(__dirname, 'public', 'bnb', 'data.json');
const THEMES = {
  自然生態: '走進山海秘境，感受自然療癒',
  特色建築: '欣賞獨特設計，發現建築之美',
  文化漫遊: '深度探索生活，體驗文化風情',
  親子寵物: '家人旅伴同行，創造歡樂回憶',
  美食饗宴: '品嚐在地美味，開啟味蕾旅行',
};

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const httpUrl = (u) => { u = clean(u); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u) ? u : ''; };

(async () => {
  const list = JSON.parse(fs.readFileSync(LIST, 'utf8'));
  let hotels;
  try {
    const d = JSON.parse(unzipEntry(await download(HOTEL_URL), 'HotelList.json').toString('utf8').replace(/^\uFEFF/, ''));
    hotels = new Map(d.Hotels.map((h) => [h.HotelID, h]));
    console.error(`旅宿資料 ${d.Hotels.length} 筆（更新 ${d.UpdateTime}）`);
  } catch (e) {
    // 下載失敗就保留上一版 data.json，不讓整個網站更新失敗
    if (fs.existsSync(OUT)) { console.error(`⚠ 旅宿資料下載失敗（${e.message}），沿用舊的 ${OUT}`); return; }
    throw e;
  }

  const items = list.items.map((it) => {
    const h = hotels.get(it.id);
    if (!h) { console.error(`⚠ 找不到 ${it.name}（${it.id}），可能已歇業或改 ID`); return { theme: it.theme, name: it.name, missing: 1 }; }
    const a = h.PostalAddress || {};
    const desc = clean(h.Description);
    const r = {
      theme: it.theme,
      name: it.name,
      city: a.City || '',
      town: a.Town || '',
      address: `${a.City || ''}${a.Town || ''}${clean(a.StreetAddress)}`,
      tel: (h.Telephones || []).map((t) => clean(t.Tel)).filter(Boolean),
      desc: /^位於\S{2,12}的民宿。?$/.test(desc) ? '' : desc.length > 600 ? desc.slice(0, 600) + '…' : desc,
      web: httpUrl(h.WebsiteURL),
      img: (h.Images || []).map((i) => httpUrl(i.URL)).find(Boolean) || '',
      lat: h.PositionLat || 0,
      lon: h.PositionLon || 0,
      low: h.LowestPrice || 0,
      high: h.CeilingPrice || 0,
      rooms: h.TotalRooms || 0,
      svc: [...new Set(String(h.ServiceInfo || '').split(',').map(clean).filter(Boolean))],
      license: clean(h.HotelLicenseNumber),
    };
    if (it.name !== h.HotelName) r.alt = h.HotelName;
    for (const k of Object.keys(r)) if (r[k] === '' || r[k] === 0 || (Array.isArray(r[k]) && !r[k].length)) delete r[k];
    return r;
  });

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    title: list.title,
    note: list.note,
    themes: THEMES,
    updated: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }),
    items,
  }));
  console.log(`已輸出 ${OUT}（${items.length} 家，${(fs.statSync(OUT).size / 1024).toFixed(0)} KB）`);
})().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
