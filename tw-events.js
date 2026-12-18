#!/usr/bin/env node
// 台灣各縣市觀光活動快速搜尋
// 資料來源：交通部觀光署「觀光資訊資料庫—活動」開放資料（彙整各縣市政府與國家風景區發布的活動，每日更新）
// https://data.gov.tw/dataset/7778
//
// 用法：
//   node tw-events.js                       近 30 天內所有活動
//   node tw-events.js 煙火                  關鍵字搜尋（名稱、說明、地點）
//   node tw-events.js --city 臺中,高雄      指定縣市（可用「台」或「臺」，逗號分隔）
//   node tw-events.js --days 60             往後看 60 天
//   node tw-events.js --gov                 只看縣市政府發布的活動（排除觀光署/國家風景區）
//   node tw-events.js --html events.html    輸出可即時篩選的網頁
//   node tw-events.js --md events.md        輸出 Markdown 活動清單
//   node tw-events.js --refresh             強制重新下載資料（預設快取 12 小時）
//   node tw-events.js --json                以 JSON 輸出（方便串接其他程式）

const fs = require('fs');
const path = require('path');
const https = require('https');
const zlib = require('zlib');

const DATA_URL = 'https://media.taiwan.net.tw/XMLReleaseAll_public/v2.0/Zh_tw/Event-json.zip';
const CACHE_DIR = path.join(__dirname, '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'EventList.json');
const CACHE_HOURS = 12;

// 各縣市官方觀光網站（資料庫沒收錄的活動可到這裡查）
const CITY_SITES = {
  '臺北市': 'https://www.travel.taipei/', '新北市': 'https://newtaipei.travel/',
  '桃園市': 'https://travel.tycg.gov.tw/', '臺中市': 'https://travel.taichung.gov.tw/',
  '臺南市': 'https://www.twtainan.net/', '高雄市': 'https://khh.travel/',
  '基隆市': 'https://travel.klcg.gov.tw/', '新竹市': 'https://tourism.hccg.gov.tw/',
  '新竹縣': 'https://travel.hsinchu.gov.tw/', '苗栗縣': 'https://www.miaolitravel.net/',
  '彰化縣': 'https://tourism.chcg.gov.tw/', '南投縣': 'https://travel.nantou.gov.tw/',
  '雲林縣': 'https://tour.yunlin.gov.tw/', '嘉義市': 'https://travel.chiayi.gov.tw/',
  '嘉義縣': 'https://www.cyhg.gov.tw/', '屏東縣': 'https://www.i-pingtung.com/',
  '宜蘭縣': 'https://travel.yilan.gov.tw/', '花蓮縣': 'https://hualien.travel/',
  '臺東縣': 'https://tour.taitung.gov.tw/', '澎湖縣': 'https://www.penghu.gov.tw/',
  '金門縣': 'https://kinmen.travel/', '連江縣': 'https://www.matsu.gov.tw/',
};
const CITIES = Object.keys(CITY_SITES);

// ---------- 參數 ----------
function parseArgs(argv) {
  const o = { keywords: [], cities: [], days: 30, gov: false, html: null, md: null, refresh: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--city' || a === '-c') o.cities.push(...argv[++i].split(/[,，、]/));
    else if (a === '--days' || a === '-d') o.days = Number(argv[++i]);
    else if (a === '--gov') o.gov = true;
    else if (a === '--html') o.html = argv[++i] || 'events.html';
    else if (a === '--md') o.md = argv[++i] || 'events.md';
    else if (a === '--refresh') o.refresh = true;
    else if (a === '--json') o.json = true;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 15).join('\n').replace(/^\/\/ ?/gm, '')); process.exit(0); }
    else o.keywords.push(a);
  }
  o.cities = [...new Set(o.cities.flatMap(normCity))];
  if (!(o.days > 0)) o.days = 30;
  return o;
}

const norm = (s) => String(s || '').replace(/台/g, '臺').toLowerCase();
function normCity(s) {
  const n = norm(s).trim();
  if (!n) return [];
  const hit = CITIES.filter((c) => c.startsWith(n)); // 「新竹」→ 新竹市、新竹縣
  if (!hit.length) console.error(`⚠ 找不到縣市「${s}」，可用：${CITIES.join('、')}`);
  return hit;
}

// ---------- 下載與解壓 ----------
function download(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'tw-events/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(download(new URL(res.headers.location, url).href, redirects - 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`下載失敗 HTTP ${res.statusCode}`)); }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

// 只用 Node 內建 zlib 讀出 zip 中的單一檔案
function unzipEntry(buf, name) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('不是有效的 zip 檔');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const fname = buf.toString('utf8', p + 46, p + 46 + nlen);
    if (fname === name) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + csize);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }
    p += 46 + nlen + xlen + clen;
  }
  throw new Error(`zip 中找不到 ${name}`);
}

async function loadEvents(refresh) {
  const fresh = fs.existsSync(CACHE_FILE) && Date.now() - fs.statSync(CACHE_FILE).mtimeMs < CACHE_HOURS * 3600e3;
  if (refresh || !fresh) {
    process.stderr.write('下載最新活動資料中…\n');
    try {
      const json = unzipEntry(await download(DATA_URL), 'EventList.json');
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFileSync(CACHE_FILE, json);
    } catch (e) {
      if (!fs.existsSync(CACHE_FILE)) throw e;
      process.stderr.write(`⚠ ${e.message}，改用舊的快取資料\n`);
    }
  }
  const d = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8').replace(/^﻿/, ''));
  return { updated: d.UpdateTime, events: d.Events };
}

// ---------- 整理 ----------
function source(e) {
  const code = e.EventID.split('_')[1] || '';
  if (code === 'A15010000H') return '交通部觀光署';
  if (/^A1501/.test(code)) return '國家風景區';
  return '縣市政府';
}

const day = (s) => (s ? s.slice(0, 10) : '');
function simplify(e) {
  const a = e.PostalAddress || {};
  return {
    name: e.EventName,
    city: norm(a.City) || '',
    town: a.Town || '',
    address: [a.Town, a.StreetAddress].filter(Boolean).join(' '),
    start: day(e.StartDateTime),
    end: day(e.EndDateTime),
    source: source(e),
    gov: source(e) === '縣市政府',
    free: e.IsAccessibleForFree === 1,
    tel: (e.Telephones || []).map((t) => t.Tel).join(' / '),
    url: e.WebsiteURL || (e.SameAsURLs || [])[0] || (e.SocialMediaURLs || [])[0] || '',
    image: ((e.Images || [])[0] || {}).URL || '',
    desc: (e.Description || '').replace(/\s+/g, ' ').trim(),
  };
}

function filter(list, o) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const until = new Date(Date.parse(today) + o.days * 864e5).toISOString().slice(0, 10);
  const kws = o.keywords.map(norm);
  return list
    .filter((e) => (e.end || '9999') >= today && (e.start || '0000') <= until)
    .filter((e) => !o.cities.length || o.cities.includes(e.city))
    .filter((e) => !o.gov || e.gov)
    .filter((e) => kws.every((k) => norm(`${e.name} ${e.desc} ${e.city} ${e.address} ${e.org || ''}`).includes(k)))
    .filter((e, i, arr) => arr.findIndex((x) => x.name === e.name && x.city === e.city && x.start === e.start) === i)
    .sort((a, b) => a.city.localeCompare(b.city, 'zh-Hant') || a.start.localeCompare(b.start));
}

// ---------- 輸出 ----------
// 輸出用的標題與資料來源（tw-culture.js 會換成文化部的）
const PROFILE = {
  title: '各縣市觀光活動',
  govLabel: '僅縣市政府發布',
  sourceName: '交通部觀光署 觀光資訊資料庫',
  sourceUrl: 'https://data.gov.tw/dataset/7778',
  sourceCol: '來源',
};

function printText(list, o, updated) {
  const byCity = {};
  list.forEach((e) => (byCity[e.city || '未標示'] ||= []).push(e));
  for (const [city, evs] of Object.entries(byCity)) {
    console.log(`\n■ ${city}（${evs.length}）`);
    for (const e of evs) {
      const date = e.start === e.end ? e.start : `${e.start} ~ ${e.end}`;
      console.log(`  ${date}  ${e.name}${e.free ? '  [免費]' : ''}  〔${e.source}〕`);
      if (e.address) console.log(`      📍 ${e.address}`);
      if (e.org) console.log(`      🏛 ${e.org}`);
      if (e.url) console.log(`      🔗 ${e.url}`);
    }
  }
  const scope = o.cities.length ? o.cities : CITIES;
  const empty = scope.filter((c) => !byCity[c]);
  console.log(`\n共 ${list.length} 筆｜未來 ${o.days} 天｜資料更新：${day(updated)}`);
  if (empty.length && !o.keywords.length) {
    console.log('\n以下縣市在資料庫中沒有符合的活動，可到官方觀光網站查詢：');
    empty.forEach((c) => console.log(`  ${c}  ${CITY_SITES[c]}`));
  }
}

const safeUrl = (u) => { try { u = encodeURI(decodeURI(u)); } catch {} return u.replace(/[()]/g, escape); };
function writeMd(file, list, o, updated) {
  const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  const byCity = {};
  list.forEach((e) => (byCity[e.city || '未標示'] ||= []).push(e));
  const p = { ...PROFILE, ...o.profile };
  const hasOrg = list.some((e) => e.org);
  const lines = [
    `# ${p.title}`,
    '',
    `未來 ${o.days} 天，共 ${list.length} 筆${o.keywords.length ? `，關鍵字「${o.keywords.join(' ')}」` : ''}${o.gov ? `，${p.govLabel}` : ''}。` +
      `資料更新：${day(updated)}｜來源：${p.sourceMd || `[${p.sourceName}](${p.sourceUrl})`}`,
    '',
    Object.entries(byCity).map(([c, evs]) => `[${c}（${evs.length}）](#${c})`).join('・'),
  ];
  for (const [city, evs] of Object.entries(byCity)) {
    lines.push('', `## ${city}`, '');
    if (CITY_SITES[city]) lines.push(`官方觀光網站：<${CITY_SITES[city]}>`, '');
    lines.push(`| 日期 | 活動 | 地點 | ${p.sourceCol} |${hasOrg ? ' 主辦 |' : ''} 免費 |`, `| --- | --- | --- | --- |${hasOrg ? ' --- |' : ''} :---: |`);
    for (const e of evs) {
      const date = e.start === e.end ? e.start : `${e.start} ~ ${e.end}`;
      const name = e.url ? `[${cell(e.name)}](${safeUrl(e.url)})` : cell(e.name);
      lines.push(`| ${date} | ${name} | ${cell(e.address)} | ${e.source} |${hasOrg ? ` ${cell(e.org)} |` : ''} ${e.free ? '✓' : ''} |`);
    }
  }
  const empty = (o.cities.length ? o.cities : CITIES).filter((c) => !byCity[c]);
  if (empty.length && !o.keywords.length) {
    lines.push('', '## 資料庫中沒有活動的縣市', '', '可到官方觀光網站查詢：', '');
    empty.forEach((c) => lines.push(`- ${c}：<${CITY_SITES[c]}>`));
  }
  fs.writeFileSync(file, lines.join('\n') + '\n');
  console.log(`已輸出 Markdown：${path.resolve(file)}（${list.length} 筆）`);
}

function writeHtml(file, list, o, updated) {
  const esc = (s) => JSON.stringify(s).replace(/</g, '\\u003c');
  const p = { ...PROFILE, ...o.profile };
  const srcOpts = [...new Set(list.map((e) => e.source))].map((s) => `<option>${s}</option>`).join('');
  const html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${p.title}</title>
<style>
:root{--bg:#f7f6f2;--card:#fff;--fg:#1d1d1b;--mute:#6b6a65;--line:#e4e2db;--acc:#0b6e69}
@media (prefers-color-scheme:dark){:root{--bg:#161615;--card:#21211f;--fg:#ecebe6;--mute:#a3a29b;--line:#34332f;--acc:#5cc2bb}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 system-ui,"Noto Sans TC","Microsoft JhengHei",sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:14px 16px;z-index:1}
h1{margin:0 0 10px;font-size:20px}.bar{display:flex;flex-wrap:wrap;gap:8px}
input,select{font:inherit;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg)}
input[type=search]{flex:1 1 220px}.meta{color:var(--mute);font-size:13px;margin-top:8px}
main{max-width:980px;margin:0 auto;padding:12px 16px 40px;display:grid;gap:10px}
.ev{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;display:flex;gap:12px}
.ev img{width:96px;height:72px;object-fit:cover;border-radius:6px;flex:none;background:var(--line)}
.ev h2{margin:0;font-size:16px}.ev .d{color:var(--acc);font-weight:600;font-size:13px}
.ev p{margin:4px 0 0;color:var(--mute);font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tag{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:99px;padding:0 8px;margin-right:4px;color:var(--mute)}
a{color:var(--acc)}@media (max-width:520px){.ev img{display:none}}
</style></head><body>
<header><h1>${p.title}</h1><div class="bar">
<input type="search" id="q" placeholder="搜尋活動名稱、地點、主辦、說明…">
<select id="city"><option value="">全部縣市</option></select>
<select id="src"><option value="">全部${p.sourceCol}</option>${srcOpts}</select>
<label style="align-self:center"><input type="checkbox" id="free"> 只看免費</label></div>
<div class="meta" id="meta"></div></header><main id="list"></main>
<script>
const EV=${esc(list)},SITES=${esc(CITY_SITES)},UPD=${esc(day(updated))},DAYS=${o.days};
const $=id=>document.getElementById(id),n=s=>String(s||'').replace(/台/g,'臺').toLowerCase();
const h=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
Object.keys(SITES).forEach(c=>$('city').add(new Option(c+'（'+EV.filter(e=>e.city===c).length+'）',c)));
function render(){const q=n($('q').value).split(/\\s+/).filter(Boolean),c=$('city').value,s=$('src').value,f=$('free').checked;
const r=EV.filter(e=>(!c||e.city===c)&&(!s||e.source===s)&&(!f||e.free)&&q.every(k=>n(e.name+' '+e.desc+' '+e.city+' '+e.address+' '+(e.org||'')).includes(k)));
$('meta').innerHTML='共 '+r.length+' 筆｜未來 '+DAYS+' 天｜資料更新 '+UPD+(c?'｜<a href="'+SITES[c]+'" target="_blank" rel="noopener">'+c+'官方觀光網站</a>':'');
$('list').innerHTML=r.map(e=>'<div class="ev">'+(e.image?'<img loading="lazy" src="'+h(e.image)+'" alt="">':'')+'<div><div class="d">'+(e.start===e.end?e.start:e.start+' ~ '+e.end)+'</div><h2>'+(e.url?'<a href="'+h(e.url)+'" target="_blank" rel="noopener">'+h(e.name)+'</a>':h(e.name))+'</h2><div><span class="tag">'+h(e.city)+'</span><span class="tag">'+h(e.source)+'</span>'+(e.free?'<span class="tag">免費</span>':'')+(e.address?'<span class="tag">📍 '+h(e.address)+'</span>':'')+(e.org?'<span class="tag">🏛 '+h(e.org)+'</span>':'')+'</div><p>'+h(e.desc)+'</p></div></div>').join('')||'<p>沒有符合的活動。</p>';}
['q','city','src','free'].forEach(id=>$(id).addEventListener('input',render));render();
</script></body></html>`;
  fs.writeFileSync(file, html);
  console.log(`已輸出網頁：${path.resolve(file)}（${list.length} 筆）`);
}

function output(list, o, updated) {
  if (o.json) console.log(JSON.stringify(list, null, 2));
  else if (o.html) writeHtml(o.html, list, o, updated);
  else if (o.md) writeMd(o.md, list, o, updated);
  else printText(list, o, updated);
}

module.exports = { CITIES, CITY_SITES, CACHE_DIR, norm, day, parseArgs, download, unzipEntry, filter, output, loadEvents, simplify };

// ---------- 主程式 ----------
if (require.main === module) {
  (async () => {
    const o = parseArgs(process.argv.slice(2));
    const { updated, events } = await loadEvents(o.refresh);
    output(filter(events.map(simplify).sort((a, b) => !!b.url - !!a.url), o), o, updated);
  })().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
}
