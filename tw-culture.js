#!/usr/bin/env node
// 台灣各縣市政府文化單位藝文活動快速搜尋
// 資料來源：文化部「文化藝術活動」開放資料（各單位登錄於文化部藝文活動平台的展演、展覽、講座等）
// https://cloud.culture.tw/
//
// 預設只列出縣市政府文化單位（文化局／文化處、市立縣立館所、鄉鎮公所與圖書館等）主辦或演出的活動。
//
// 用法：
//   node tw-culture.js                      近 30 天內縣市文化單位的活動
//   node tw-culture.js 布袋戲               關鍵字搜尋（名稱、說明、地點、主辦單位）
//   node tw-culture.js --city 高雄,彰化     指定縣市（可用「台」或「臺」，逗號分隔）
//   node tw-culture.js --type 展覽,音樂     指定類別：音樂 戲劇 舞蹈 親子 獨立音樂 展覽 講座 電影 綜藝 競賽 徵選 其他 演唱會 研習課程 閱讀
//   node tw-culture.js --days 60            往後看 60 天
//   node tw-culture.js --all                包含中央機關、國立館所與民間團體的活動
//   node tw-culture.js --html culture.html  輸出可即時篩選的網頁
//   node tw-culture.js --md culture.md      輸出 Markdown 活動清單
//   node tw-culture.js --refresh            強制重新下載資料（預設快取 12 小時）
//   node tw-culture.js --json               以 JSON 輸出

const fs = require('fs');
const path = require('path');
const { CITIES, CACHE_DIR, norm, parseArgs, download, filter, output } = require('./tw-events.js');

const DATA_URL = 'https://cloud.culture.tw/frontsite/trans/SearchShowAction.do?method=doFindTypeJ&category=all';
const CACHE_FILE = path.join(CACHE_DIR, 'culture.json');
const CACHE_HOURS = 12;

const CATEGORIES = {
  1: '音樂', 2: '戲劇', 3: '舞蹈', 4: '親子', 5: '獨立音樂', 6: '展覽', 7: '講座', 8: '電影',
  11: '綜藝', 13: '競賽', 14: '徵選', 15: '其他', 16: '其他', 17: '演唱會', 19: '研習課程', 200: '閱讀',
};

// 縣市簡稱（新竹、嘉義有市有縣，不用簡稱）
const SHORT = CITIES.filter((c) => !/^(新竹|嘉義)/.test(c)).map((c) => [c.slice(0, 2), c]);
function findCity(text) {
  const t = norm(text);
  return CITIES.find((c) => t.includes(c)) || (SHORT.find(([s]) => t.includes(s)) || [])[1] || '';
}

// 判斷是否為縣市政府體系的文化單位
const cleanUnit = (u) => String(u || '').replace(/^(\((中華民國|指導|合辦|協辦|主辦|承辦)\))+/, '').trim();
function isLocalGov(unit) {
  const u = norm(unit);
  if (!u || /^國立|^國家|^財團法人|^社團法人/.test(u)) return false;
  if (/(鄉|鎮|市|區)立|公所/.test(u)) return true;
  return CITIES.some((c) => u.startsWith(c)) && /政府|局|處|中心|文化館|藝文館|演藝廳|圖書館|美術館|博物館|藝術館/.test(u)
    && !/奇美/.test(u); // 奇美博物館為私立
}

async function loadCulture(refresh) {
  const fresh = fs.existsSync(CACHE_FILE) && Date.now() - fs.statSync(CACHE_FILE).mtimeMs < CACHE_HOURS * 3600e3;
  if (refresh || !fresh) {
    process.stderr.write('下載最新藝文活動資料中…\n');
    try {
      const buf = await download(DATA_URL);
      JSON.parse(buf.toString('utf8')); // 確認內容完整再覆蓋快取
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFileSync(CACHE_FILE, buf);
    } catch (e) {
      if (!fs.existsSync(CACHE_FILE)) throw e;
      process.stderr.write(`⚠ ${e.message}，改用舊的快取資料\n`);
    }
  }
  return {
    updated: fs.statSync(CACHE_FILE).mtime.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }),
    events: JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8').replace(/^﻿/, '')),
  };
}

const ymd = (s) => (s ? s.slice(0, 10).replace(/\//g, '-') : '');

// 一個活動在多個縣市巡演時，每個縣市各列一筆
function simplify(e) {
  const units = [...(e.masterUnit || []), e.showUnit, ...(e.subUnit || []), ...(e.otherUnit || [])].map(cleanUnit).filter(Boolean);
  const local = units.find(isLocalGov);
  const org = local || units[0] || '';
  const base = {
    name: e.title,
    source: CATEGORIES[e.category] || '其他',
    gov: !!local,
    org,
    url: e.sourceWebPromote || e.webSales || '',
    image: e.imageUrl || '',
    desc: (e.descriptionFilterHtml || '').replace(/\s+/g, ' ').trim().slice(0, 500),
  };
  const byCity = {};
  for (const s of e.showInfo || []) {
    const city = findCity(`${s.location} ${s.locationName}`) || findCity(org);
    const r = (byCity[city] ||= { ...base, city, address: '', start: '', end: '', free: false, price: '' });
    const st = ymd(s.time), en = ymd(s.endTime) || st;
    if (st && (!r.start || st < r.start)) r.start = st;
    if (en && en > r.end) r.end = en;
    if (!r.address) r.address = [...new Set([s.locationName, s.location].map((x) => String(x || '').replace(/=+$/, '').trim()))].filter(Boolean).join('｜');
    if (!r.price) r.price = s.price || '';
    r.free ||= /免費|免票|自由入場|自由參加|不收費/.test(s.price || '');
  }
  const rows = Object.values(byCity);
  if (!rows.length) rows.push({ ...base, city: findCity(org), address: '', free: false, price: '' });
  for (const r of rows) {
    r.start ||= ymd(e.startDate);
    r.end ||= ymd(e.endDate) || r.start;
  }
  return rows;
}

module.exports = { loadCulture, simplify };

if (require.main === module) {
  (async () => {
    let argv = process.argv.slice(2);
    if (argv.includes('-h') || argv.includes('--help')) {
      console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 20).join('\n').replace(/^\/\/ ?/gm, ''));
      return;
    }
    const all = argv.includes('--all');
    let types = [];
    const ti = argv.findIndex((a) => a === '--type' || a === '-t');
    if (ti >= 0) {
      types = (argv[ti + 1] || '').split(/[,，、]/).filter(Boolean);
      argv = argv.filter((_, i) => i !== ti && i !== ti + 1);
    }
    argv = argv.filter((a) => a !== '--all');

    const o = parseArgs(argv);
    o.gov = !all;
    o.profile = {
      title: all ? '各縣市藝文活動' : '各縣市政府文化單位活動',
      govLabel: '僅縣市政府文化單位',
      sourceName: '文化部 文化藝術活動開放資料',
      sourceUrl: 'https://cloud.culture.tw/',
      sourceCol: '類別',
    };
    const { updated, events } = await loadCulture(o.refresh);
    let list = filter(events.flatMap(simplify).sort((a, b) => !!b.url - !!a.url), o);
    if (types.length) list = list.filter((e) => types.some((t) => e.source.includes(t)));
    output(list, o, updated);
  })().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
}
