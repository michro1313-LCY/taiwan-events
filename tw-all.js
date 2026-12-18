#!/usr/bin/env node
// 台灣各縣市觀光＋文化活動合併查詢
// 合併 tw-events.js（交通部觀光署觀光活動）與 tw-culture.js（文化部藝文活動中縣市政府文化單位的活動），依縣市整理
//
// 用法：
//   node tw-all.js --md all.md              輸出合併的 Markdown 清單（近 30 天）
//   node tw-all.js 音樂 --city 高雄         關鍵字、縣市篩選（可用「台」或「臺」，逗號分隔）
//   node tw-all.js --days 60                往後看 60 天
//   node tw-all.js --gov                    觀光活動也只留縣市政府發布的（排除觀光署/國家風景區）
//   node tw-all.js --all                    文化活動包含中央機關、國立館所與民間團體
//   node tw-all.js --html all.html          輸出可即時篩選的網頁
//   node tw-all.js --refresh                強制重新下載兩份資料
//   node tw-all.js --json                   以 JSON 輸出

const fs = require('fs');
const tour = require('./tw-events.js');
const culture = require('./tw-culture.js');

(async () => {
  let argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 14).join('\n').replace(/^\/\/ ?/gm, ''));
    return;
  }
  const all = argv.includes('--all');
  argv = argv.filter((a) => a !== '--all');
  const o = tour.parseArgs(argv);

  const [t, c] = await Promise.all([tour.loadEvents(o.refresh), culture.loadCulture(o.refresh)]);
  const tourList = tour
    .filter(t.events.map(tour.simplify).sort((a, b) => !!b.url - !!a.url), o)
    .map((e) => ({ ...e, org: e.source, source: '觀光' }));
  const cultureList = tour
    .filter(c.events.flatMap(culture.simplify).sort((a, b) => !!b.url - !!a.url), { ...o, gov: !all })
    .map((e) => ({ ...e, source: `文化・${e.source}` }));

  const list = [...tourList, ...cultureList].sort(
    (a, b) => a.city.localeCompare(b.city, 'zh-Hant') || a.start.localeCompare(b.start) || a.source.localeCompare(b.source, 'zh-Hant'),
  );
  o.gov = false; // 篩選已各自做完，標題不再加註
  o.profile = {
    title: '各縣市觀光＋文化活動',
    sourceCol: '類型',
    sourceName: '交通部觀光署、文化部開放資料',
    sourceUrl: 'https://data.gov.tw/dataset/7778',
    sourceMd: `[交通部觀光署 觀光資訊資料庫](https://data.gov.tw/dataset/7778)（觀光 ${tourList.length} 筆${argv.includes('--gov') ? '，僅縣市政府' : ''}）、` +
      `[文化部 文化藝術活動](https://cloud.culture.tw/)（文化 ${cultureList.length} 筆${all ? '' : '，僅縣市政府文化單位'}）`,
  };
  tour.output(list, o, t.updated > c.updated ? t.updated : c.updated);
})().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
