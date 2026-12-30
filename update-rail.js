#!/usr/bin/env node
// 台鐵班表自動更新：每天部署前下載台鐵公開班表（約 60 天），換掉 Taiwan PASS 頁資料檔裡的班表。
// 只換班表；票價、車站、景點、台灣好行維持原本的快照。結果只用在部署，不存回儲存庫。
//
// 抓不到時依序退回：上次成功的班表（.cache/tra/rail.json，GitHub Actions 會保留）→ 儲存庫裡的快照，頁面不會壞掉。
//
// 用法：node update-rail.js [資料夾]     會直接改寫該資料夾；還原用 git checkout public/taiwan-pass
//       node update-rail.js --check      只測試能不能下載，不改檔案；失敗時結束代碼為 1
'use strict';
const fs = require('fs');
const path = require('path');

const LIST = 'https://ods.trc.com.tw/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list';
const CACHE = path.join(__dirname, '.cache', 'tra', 'rail.json');
const MIN_TRAINS = 500; // 平常每天約 900 班，少於這個數字視為檔案不完整
const PARALLEL = 6;
const LIMIT_MS = 8 * 60e3; // 最多花 8 分鐘下載，剩下的沿用舊資料

const slash = (ymd) => `${ymd.slice(0, 4)}/${+ymd.slice(4, 6)}/${+ymd.slice(6)}`;
const dash = (ymd) => ymd.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
const taipeiDay = (offset = 0) => new Date(Date.now() + 8 * 36e5 + offset * 864e5).toISOString().slice(0, 10).replaceAll('-', '');

async function get(url, type, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45e3) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r[type]();
    } catch (e) {
      if (i >= tries) throw new Error(`${e.message}${e.cause ? `（${e.cause.code || e.cause.message}）` : ''}`);
      await new Promise((ok) => setTimeout(ok, i * 2000));
    }
  }
}

// 下載頁的每一列：<a href="…/檔案代碼">20270227.json</a>
function parseList(html) {
  const days = {};
  for (const [, href, day] of html.matchAll(/<a\s+href="([^"]+)"[^>]*>\s*(\d{8})\.json\s*<\/a>/g)) days[day] ||= new URL(href, LIST).href;
  if (!Object.keys(days).length) throw new Error('下載頁裡找不到班表檔，可能改版了');
  return days;
}

function seconds(t) {
  const m = /^(\d\d):(\d\d):(\d\d)$/.exec(t);
  if (!m) throw new Error(`看不懂的時間「${t}」`);
  return m[1] * 3600 + m[2] * 60 + +m[3];
}

// 台鐵一班車 → 網頁用的格式；時間是始發日 0 點起算的秒數，過午夜後繼續往上加
function convert(t) {
  let last = 0;
  const next = (s) => { while (s < last) s += 86400; return (last = s); };
  const stops = [...t.TimeInfos].sort((a, b) => a.Order - b.Order).map((s) => [s.Station, next(seconds(s.ARRTime)), next(seconds(s.DEPTime))]);
  if (stops.length < 2 || stops.at(-1)[2] - stops[0][1] > 86400) throw new Error(`${t.Train} 次的停靠時間不合理`);
  return { n: t.Train, c: t.CarClass, t: t.Type, d: t.LineDir, l: t.Line, note: t.Note, wheelchair: t.Cripple === 'Y', bike: t.Bike === 'Y', stops };
}

function convertDay(json, source) {
  const trains = json.TrainInfos.map(convert);
  if (trains.length < MIN_TRAINS) throw new Error(`只有 ${trains.length} 班車，檔案可能不完整`);
  return { updated: json.UpdateTime, source, trains };
}

const expand = (rail) => Object.fromEntries(Object.entries(rail.days).map(([day, d]) => [day, { updated: d.updated, source: d.source, trains: d.ids.map((i) => rail.patterns[i]) }]));

// 每天的班次大多相同，相同的只存一份
function pack(days, classes) {
  const patterns = [], index = new Map(), out = {};
  for (const day of Object.keys(days).sort()) {
    const { updated, source, trains } = days[day];
    out[day] = { updated, source, ids: trains.map((t) => {
      const key = JSON.stringify(t);
      if (!index.has(key)) { index.set(key, patterns.length); patterns.push(t); }
      return index.get(key);
    }) };
  }
  return { classes, patterns, days: out };
}

// 回傳成功下載的日子；檔案代碼沒變的直接沿用 known，不重複下載
async function download(first, known = {}) {
  const queue = Object.entries(parseList(await get(LIST, 'text'))).filter(([day]) => day >= first).sort();
  const total = queue.length, days = {}, errors = [], stop = Date.now() + LIMIT_MS;
  let reused = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length && Date.now() < stop) {
      const [day, url] = queue.shift();
      if (known[day]?.source === url) { days[day] = known[day]; reused++; continue; }
      try { days[day] = convertDay(await get(url, 'json'), url); } catch (e) { errors.push(`${day}：${e.message}`); }
    }
  }));
  if (queue.length) errors.push(`時間用完，還有 ${queue.length} 天沒下載`);
  return { days, errors, total, reused };
}

function readCache() {
  try { return expand(JSON.parse(fs.readFileSync(CACHE, 'utf8'))); } catch { return {}; }
}

function apply(data, days) {
  const rail = pack(days, data.rail.classes), keys = Object.keys(rail.days);
  const first = keys[0], last = keys.at(-1), today = dash(taipeiDay());
  const stations = new Set(data.stations.map((s) => s.id));
  const unknown = new Set(rail.patterns.flatMap((p) => p.stops.map((s) => s[0])).filter((id) => !stations.has(id)));
  if (unknown.size) console.error(`⚠ 班表出現車站清單沒有的代碼：${[...unknown].join('、')}，請更新車站資料`);
  data.rail = rail;
  Object.assign(data.meta.coverage, { railDates: keys.length, railFirst: first, railLast: last, railServiceDays: keys.reduce((n, k) => n + rail.days[k].ids.length, 0), railPatterns: rail.patterns.length });
  data.meta.sourceUpdates.railSourceUpdates = [...new Set(keys.map((k) => rail.days[k].updated))].sort();
  data.meta.limits = data.meta.limits.map((s) => s.replace(/^班表為[\d-]+擷取的公開快照；/, `班表由網站每天自動更新，本次為${today}；`));
  const src = data.meta.sources.find((s) => s.name === '臺鐵每日公開班表');
  if (src) src.url = LIST;
  return { first, last };
}

// 頁面上寫死的班表日期；找不到就略過，只影響說明文字
function applyHtml(html, { first, last }) {
  const today = taipeiDay(), range = `${slash(first < today && today <= last ? today : first)}～${slash(last)}`, D = String.raw`\d{4}\/\d+\/\d+`;
  for (const [from, to] of [
    [new RegExp(`公開資料快照：(${D})。台鐵班表範圍：${D}～${D}。`), (_, d) => `台鐵班表每天自動更新，可查${range}。其他資料為${d}快照。`],
    [new RegExp(`目前已匯入60天快照</td><td>範圍為${D}～${D}。`), () => `每天自動更新，約可查60天</td><td>目前範圍為${range}。`],
    [new RegExp(`資料擷取日：(${D})。本頁使用當次官方公開資料快照，`), (_, d) => `台鐵班表每天自動更新，其他資料擷取日：${d}。`],
  ]) {
    if (!from.test(html)) console.error(`⚠ 頁面說明文字沒換到：${from.source.slice(0, 20)}`);
    html = html.replace(from, to);
  }
  return html;
}

async function update(dir) {
  const htmlFile = path.join(dir, 'index.html');
  const html = fs.readFileSync(htmlFile, 'utf8');
  const ref = (html.match(/assets\/mainland-public-data-\w+\.json/) || [])[0];
  if (!ref) throw new Error('找不到 Taiwan PASS 頁的資料檔');
  const dataFile = path.join(dir, ref), data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  // 多留昨天：昨晚始發、過午夜才到站的車，查今天時才找得到
  const first = taipeiDay(-1);
  const old = { ...expand(data.rail), ...readCache() };
  let fresh = {};
  try {
    const r = await download(first, old);
    fresh = r.days;
    r.errors.slice(0, 5).forEach((e) => console.error('⚠ 班表 ' + e));
    console.log(`台鐵班表：${r.total} 天中取得 ${Object.keys(fresh).length} 天（${r.reused} 天沒變、不必重抓）`);
  } catch (e) { console.error(`⚠ 台鐵班表下載失敗（${e.message}），沿用上次的班表`); }
  const days = Object.fromEntries(Object.entries({ ...old, ...fresh }).filter(([day]) => day >= first));
  if (!Object.keys(days).length) { console.error('⚠ 沒有可用的新班表，頁面維持原樣'); return false; }
  const range = apply(data, days);
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(data.rail));
  fs.writeFileSync(dataFile, JSON.stringify(data));
  fs.writeFileSync(htmlFile, applyHtml(html, range));
  console.log(`台鐵班表：可查 ${slash(range.first)}～${slash(range.last)}`);
  return true;
}

module.exports = { parseList, convert, convertDay, pack, expand, apply, applyHtml, update };
if (require.main === module) (async () => {
  if (process.argv.includes('--check')) {
    const { days, errors, total } = await download(taipeiDay());
    errors.forEach((e) => console.error('⚠ ' + e));
    const keys = Object.keys(days).sort();
    console.log(`下載成功 ${keys.length}／${total} 天：${keys[0]}～${keys.at(-1)}`);
    if (keys.length < 30 || errors.length) process.exit(1);
  } else await update(path.resolve(process.argv[2] || path.join(__dirname, 'public', 'taiwan-pass')));
})().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
