#!/usr/bin/env node
// 台灣宗教活動快速查詢
// 合併三個來源：
//   1. 內政部「全國宗教資訊網—慶(祭)典」開放資料：全國寺廟、教會登記的年度慶典（多為農曆日期，自動換算成國曆）
//      https://data.gov.tw/dataset/8209
//   2. 交通部觀光署活動資料中與宗教相關的活動（遶境、進香、建醮、王船祭等，有確切日期）
//   3. 文化部藝文活動資料中與宗教相關的活動
//
// 用法：
//   node tw-religion.js                     近 30 天的宗教活動
//   node tw-religion.js 媽祖                神明別名會自動展開（媽祖＝天上聖母／天后…，土地公＝福德正神…）
//   node tw-religion.js 遶境 --days 180     往後看 180 天
//   node tw-religion.js --city 臺南,嘉義    指定縣市（可用「台」或「臺」，逗號分隔）
//   node tw-religion.js --big               只看觀光署／文化部公告的大型活動（排除寺廟登記的例行慶典）
//   node tw-religion.js --gods              列出可用的神明別名
//   node tw-religion.js --md religion.md    輸出 Markdown 清單
//   node tw-religion.js --html religion.html 輸出可即時篩選的網頁
//   node tw-religion.js --refresh           強制重新下載資料
//   node tw-religion.js --json              以 JSON 輸出

const fs = require('fs');
const path = require('path');
const tour = require('./tw-events.js');
const culture = require('./tw-culture.js');
const { CACHE_DIR, norm } = tour;

const FESTIVAL_URL = 'https://religion.moi.gov.tw/Report/Festival.xml';
const FESTIVAL_FILE = path.join(CACHE_DIR, 'festival.xml');
const FESTIVAL_DAYS = 7; // 內政部資料不定期更新，快取 7 天

// 神明與節日別名：查詢任一個詞，就會比對同組所有名稱
const GODS = {
  媽祖: ['媽祖', '天上聖母', '天后', '天妃', '湄洲', '聖母巡安'],
  土地公: ['土地公', '福德正神', '福德', '伯公'],
  觀音: ['觀音', '觀世音', '大士'],
  關公: ['關公', '關聖帝君', '關帝', '恩主公', '協天大帝', '文衡聖帝'],
  王爺: ['王爺', '千歲', '王船', '代天巡狩'],
  三太子: ['三太子', '中壇元帥', '太子爺', '哪吒'],
  玄天上帝: ['玄天上帝', '上帝爺', '北極'],
  保生大帝: ['保生大帝', '大道公', '吳真人'],
  清水祖師: ['清水祖師', '祖師公'],
  城隍: ['城隍'],
  玉皇大帝: ['玉皇', '天公', '玉帝'],
  註生娘娘: ['註生娘娘', '臨水夫人', '順天聖母'],
  文昌帝君: ['文昌'],
  神農大帝: ['神農', '五穀先帝'],
  廣澤尊王: ['廣澤尊王', '聖王公'],
  開漳聖王: ['開漳聖王'],
  佛誕: ['佛誕', '浴佛', '釋迦', '佛祖'],
  中元: ['中元', '普渡', '普度', '盂蘭', '搶孤', '放水燈'],
  建醮: ['建醮', '設醮', '醮'],
  遶境: ['遶境', '繞境', '巡境', '進香', '刈香', '出巡', '迎神'],
  元宵: ['元宵', '上元', '炮炸寒單', '蜂炮'],
  耶誕: ['耶誕', '聖誕節', '耶穌', '復活節', '平安夜'],
};
// 觀光／文化活動中判斷「與宗教有關」：活動名稱含這些字，或說明含 STRONG 的字
const RELIGIOUS = new RegExp(
  [...new Set(Object.values(GODS).flat()), '廟', '宮', '寺', '神明', '祭典', '法會', '宗教', '信仰', '朝聖', '祈安', '平安祭', '香火']
    .filter((w) => !['北極', '醮', '出巡', '上元', '大士'].includes(w)).join('|'),
);
const STRONG = /遶境|繞境|進香|建醮|王船祭|廟會|平安祭|神明生/;
const NOT_RELIGIOUS = /故宮|宮崎|子宮|迷宮|天宮|龍宮|元神宮|宮廷|皇宮|寺山|觀音・聽時|萬聖/;
const CHURCH = /基督|天主|浸信|長老|聖公會|福音|禮拜堂|真耶穌|聚會所|(?<!道)教會/;

// ---------- 內政部慶典資料 ----------
async function loadFestivals(refresh) {
  const fresh = fs.existsSync(FESTIVAL_FILE) && Date.now() - fs.statSync(FESTIVAL_FILE).mtimeMs < FESTIVAL_DAYS * 864e5;
  if (refresh || !fresh) {
    process.stderr.write('下載內政部宗教慶典資料中…\n');
    try {
      const buf = await tour.download(FESTIVAL_URL);
      if (!buf.toString('utf8').includes('<OpenData_8>')) throw new Error('資料格式不符');
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFileSync(FESTIVAL_FILE, buf);
    } catch (e) {
      if (!fs.existsSync(FESTIVAL_FILE)) throw e;
      process.stderr.write(`⚠ ${e.message}，改用舊的快取資料\n`);
    }
  }
  const xml = fs.readFileSync(FESTIVAL_FILE, 'utf8');
  const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const field = (block, f) => {
    const m = block.match(new RegExp(`<${f}>([\\s\\S]*?)</${f}>`));
    return m ? unescape(m[1].trim()) : '';
  };
  return [...xml.matchAll(/<OpenData_8>([\s\S]*?)<\/OpenData_8>/g)].map(([, b]) => ({
    name: field(b, '慶祭典名稱'),
    temple: field(b, '宗教團體'),
    date: field(b, '日期'),
    district: field(b, '區別'),
    address: field(b, '地址'),
  }));
}

// 農曆「月/日」→ 查詢期間內對應的國曆日期
const LUNAR = new Intl.DateTimeFormat('en-u-ca-chinese', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
function lunarTable(from, days) {
  const table = {};
  const lastDay = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.parse(from) + i * 864e5);
    const p = Object.fromEntries(LUNAR.formatToParts(d).map((x) => [x.type, x.value]));
    if (/bis/.test(p.month)) continue; // 閏月不重複過節
    const key = `${+p.month}/${+p.day}`;
    const iso = d.toISOString().slice(0, 10);
    (table[key] ||= []).push(iso);
    if (+p.day >= 29) lastDay[+p.month] = iso;
  }
  // 小月沒有三十日：三十日的慶典改在該月最後一天
  for (const [m, iso] of Object.entries(lastDay)) if (!table[`${m}/30`]) table[`${m}/30`] = [iso];
  return table;
}

function festivalRows(recs, from, days) {
  const lunar = lunarTable(from, days);
  const until = new Date(Date.parse(from) + days * 864e5).toISOString().slice(0, 10);
  const rows = [];
  for (const r of recs) {
    const city = tour.CITIES.find((c) => norm(r.district).startsWith(c)) || '';
    const church = CHURCH.test(r.temple + r.name);
    const base = {
      name: r.name && r.name !== '.' ? r.name : '祭典',
      city,
      address: r.address || r.district,
      gov: false,
      free: false,
      org: r.temple,
      url: '',
      image: '',
      desc: `${r.temple} ${r.district}`,
    };
    let m;
    if ((m = r.date.match(/^(\d{4})\/(\d{2})\/(\d{2})$/))) {
      // 有年份的是單次活動（國曆）
      const iso = `${m[1]}-${m[2]}-${m[3]}`;
      if (iso >= from && iso <= until) rows.push({ ...base, start: iso, end: iso, source: '寺廟慶典' });
    } else if ((m = r.date.match(/^(\d{2})\/(\d{2})$/))) {
      const md = `${+m[1]}/${+m[2]}`;
      if (church) {
        // 教會登記的日期為國曆
        for (const y of new Set([from.slice(0, 4), until.slice(0, 4)])) {
          const iso = `${y}-${m[1]}-${m[2]}`;
          if (iso >= from && iso <= until) rows.push({ ...base, start: iso, end: iso, source: '教會節日' });
        }
      } else {
        for (const iso of lunar[md] || []) rows.push({ ...base, start: iso, end: iso, source: `寺廟慶典・農曆${md}` });
      }
    }
  }
  return rows;
}

// ---------- 主程式 ----------
const isReligious = (e) => !NOT_RELIGIOUS.test(e.name) && (RELIGIOUS.test(e.name) || STRONG.test(e.desc));
module.exports = { GODS, isReligious, loadFestivals, festivalRows };

if (require.main === module) (async () => {
  let argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 22).join('\n').replace(/^\/\/ ?/gm, ''));
    return;
  }
  if (argv.includes('--gods')) {
    for (const [k, v] of Object.entries(GODS)) console.log(`${k}：${v.join('、')}`);
    return;
  }
  const big = argv.includes('--big');
  argv = argv.filter((a) => a !== '--big');
  const o = tour.parseArgs(argv);
  const keywords = o.keywords;
  o.keywords = []; // 關鍵字改由下方以別名展開後比對
  o.gov = false;

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const [t, c, f] = await Promise.all([tour.loadEvents(o.refresh), culture.loadCulture(o.refresh), big ? [] : loadFestivals(o.refresh)]);

  const tourRows = t.events.map(tour.simplify).filter(isReligious).map((e) => ({ ...e, org: e.source, source: '觀光活動' }));
  const cultureRows = c.events.flatMap(culture.simplify).filter(isReligious).map((e) => ({ ...e, source: `文化・${e.source}` }));
  const festRows = big ? [] : festivalRows(f, today, o.days + 1);

  // 每個關鍵字展開成同義詞組，各組都要符合
  const groups = keywords.map((k) => {
    const g = Object.entries(GODS).find(([name, alias]) => name === norm(k) || alias.includes(norm(k)));
    return (g ? g[1] : [k]).map(norm);
  });
  // 只比對名稱、主辦、地點；說明文字常順帶提到其他神明或地名（如「馬祖」）造成誤判
  const match = (e) => groups.every((g) => g.some((w) => norm(`${e.name} ${e.org} ${e.city} ${e.address}`).includes(w)));

  const list = tour
    .filter([...tourRows, ...cultureRows, ...festRows].filter(match).sort((a, b) => !!b.url - !!a.url), o)
    .sort((a, b) => a.city.localeCompare(b.city, 'zh-Hant') || a.start.localeCompare(b.start));

  o.keywords = keywords;
  o.profile = {
    title: '台灣宗教活動',
    sourceCol: '類型',
    sourceName: '內政部、交通部觀光署、文化部開放資料',
    sourceUrl: 'https://data.gov.tw/dataset/8209',
    sourceMd:
      (big ? '' : '[內政部 全國宗教資訊網 慶(祭)典](https://data.gov.tw/dataset/8209)（農曆已換算國曆）、') +
      '[交通部觀光署 觀光資訊資料庫](https://data.gov.tw/dataset/7778)、[文化部 文化藝術活動](https://cloud.culture.tw/)',
  };
  tour.output(list, o, t.updated);
})().catch((e) => { console.error('錯誤：' + e.message); process.exit(1); });
