#!/usr/bin/env node
// Taiwan PASS 頁加速：把約 14 MB 的整包資料拆成小檔，需要時才下載。
// public/taiwan-pass/ 由另一個試算專案產生，儲存庫裡保留它的原始版本；每次部署時（build-site.js 在 GitHub Actions 上執行）才就地改寫。
// 所以每月照常放入新的班表檔即可，不必改試算專案。原始檔的寫法若大改而對不上，就保留原版不動，網站照常可用。
//
// 本機測試：node optimize-taiwan-pass.js [資料夾]（會直接改寫該資料夾；還原用 git checkout public/taiwan-pass）
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const applyPrices = require('./pass-prices.js');

const DETAIL = ['description', 'traffic', 'hoursText', 'hours', 'hoursUpdated', 'feesText', 'fees', 'feesUpdated', 'website', 'phone', 'status', 'reservations'];

// 每個取代都必須剛好找到一處，找不到就整個放棄
function patch(text, pairs) {
  for (const [from, to] of pairs) {
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error(`找到 ${n} 處「${from.slice(0, 50)}」，預期 1 處`);
    text = text.replace(from, () => to);
  }
  return text;
}

function split(d) {
  const files = {};
  // 票價：每個出發站一檔，票價組合重新編號
  const byFrom = {};
  for (const [from, to, dir, km, v] of d.fares.rows) {
    const f = (byFrom[from] ||= { v: [], r: [], idx: new Map() });
    if (!f.idx.has(v)) { f.idx.set(v, f.v.length); f.v.push(d.fares.vectors[v]); }
    f.r.push([to, dir, km, f.idx.get(v)]);
  }
  for (const [from, { v, r }] of Object.entries(byFrom)) files[`fares-${from}.json`] = { v, r };
  // 景點：清單先載入，介紹、營業時間、費用依縣市分檔
  const cityFiles = {}, detail = [];
  const attractions = d.attractions.map((a) => {
    if (!(a.city in cityFiles)) { cityFiles[a.city] = detail.length; detail.push({}); }
    const light = {}, more = {};
    for (const [k, v] of Object.entries(a)) (DETAIL.includes(k) ? more : light)[k] = v;
    detail[cityFiles[a.city]][a.id] = more;
    return light;
  });
  detail.forEach((x, i) => { files[`attractions-${i}.json`] = x; });
  files['places.json'] = { attractions, shuttles: d.shuttles, cityFiles };
  files['core.json'] = { ...d, attractions: [], shuttles: [], fares: { ...d.fares, vectors: [], rows: [], from: Object.keys(byFrom) } };
  return files;
}

const uiPatches = (base) => [
  ["const $=id=>document.getElementById(id),", `const jsonCache=new Map();
function getJson(name){if(!jsonCache.has(name))jsonCache.set(name,fetch('${base}'+name).then(r=>{if(!r.ok)throw new Error('資料下載失敗');return r.json();}).catch(()=>{jsonCache.delete(name);throw new Error('資料下載失敗，請確認網路後再試一次。');}));return jsonCache.get(name);}
const faresReady=new Set();
async function needFares(ids){await Promise.all([...new Set(ids)].filter(id=>D.fares.from.includes(id)).map(async id=>{const f=await getJson('fares-'+id+'.json');if(faresReady.has(id))return;faresReady.add(id);const at=D.fares.vectors.length;f.v.forEach(v=>D.fares.vectors.push(v));f.r.forEach(r=>D.fares.rows.push([id,r[0],r[1],r[2],r[3]+at]));}));}
const $=id=>document.getElementById(id),`],
  ["function searchRail(){\n try{", "let railSeq=0;\nasync function searchRail(){\n const seq=++railSeq;\n try{"],
  ["const plan=C.planningDateInfo(date);", "const plan=C.planningDateInfo(date);\n  await needFares([from]);if(seq!==railSeq)return;"],
  ["}catch(e){$('rail-status').textContent=e.message;railRows=[]", "}catch(e){if(seq!==railSeq)return;$('rail-status').textContent=e.message;railRows=[]"],
  ["function renderAttractionDetail(id){\n const a=D.attractions.find(x=>x.id===id),", `async function renderAttractionDetail(id){
 const el=$('detail-'+id),base=D.attractions.find(x=>x.id===id);let more;el.innerHTML='<p class="helper">載入中…</p>';
 try{more=(await getJson('attractions-'+D.cityFiles[base.city]+'.json'))[id];}catch(e){el.innerHTML='<p class="warning">'+esc(e.message)+'收合後再展開可重試。</p>';delete el.closest('details').dataset.loaded;return;}
 const a={...base,...more},`],
  ["$('detail-'+id).innerHTML='<p class=\"preserve\">'", "el.innerHTML='<p class=\"preserve\">'"],
  ["$('attraction-city').innerHTML=options(cities(D.attractions.map(a=>a.city)),'全部19縣市');\n$('shuttle-city').innerHTML=options(cities(D.shuttles.map(r=>r.cityName)),'全部已收錄縣市');",
    `async function loadPlaces(){Object.assign(D,await getJson('places.json'));
 $('attraction-city').innerHTML=options(cities(D.attractions.map(a=>a.city)),'全部19縣市');
 $('shuttle-city').innerHTML=options(cities(D.shuttles.map(r=>r.cityName)),'全部已收錄縣市');
 updateTowns();updateRoutes('R0071');}`],
  ["function runQuick(){\n const s=passState(),", `let quickSeq=0;
async function runQuick(){
 const seq=++quickSeq;
 try{await needFares(legs.slice(0,passState().n).flat().map(x=>stationId(x.from)).filter(Boolean));}catch(e){if(seq!==quickSeq)return;qfDone=false;$('qf-result').hidden=false;$('qf-result').innerHTML='<p class="warning">'+esc(e.message)+'</p>';return;}
 if(seq!==quickSeq)return;
 const s=passState(),`],
  ["syncBudgetDays();updateTowns();updateRoutes('R0071');searchRail();", "syncBudgetDays();searchRail();"],
  ["window.TaiwanPublicData={", "window.TaiwanPublicData={loadPlaces,needFares,"],
];

// 分兩段開放：車資與班次先可用，景點與台灣好行隨後載入
const loader = (core, ui) => `function load(){
  if(busy)return;busy=true;retry.hidden=true;status.setAttribute('role','status');
  var first=window.TaiwanPublicData?Promise.resolve():(disable(true),status.textContent='PASS試算已可使用，正在載入班次與票價資料…',fetch('${core}').then(function(response){if(!response.ok)throw new Error('資料下載失敗');return response.text();}).then(function(text){
   document.getElementById('public-data').textContent=text;
   return new Promise(function(resolve,reject){var script=document.createElement('script');script.src='${ui}';script.onload=resolve;script.onerror=function(){reject(new Error('查詢介面載入失敗'));};document.body.appendChild(script);});
  }).then(function(){if(!window.TaiwanPublicData)throw new Error('查詢介面尚未啟動');}));
  first.then(function(){
   disable(false,['quick-fare','rail-search']);status.textContent='可查車資與台鐵班次，正在載入景點與台灣好行…';
   return window.TaiwanPublicData.loadPlaces();
  }).then(function(){
   disable(false);status.textContent='已就緒：可查台鐵、台灣好行、景點與PASS試算。';document.getElementById('web-data-loader').classList.remove('loading');busy=false;
  }).catch(function(){
   busy=false;status.textContent=window.TaiwanPublicData?'景點與台灣好行資料暫時無法載入，車資與班次仍可查詢。請確認網路後重新載入。':'交通與景點資料暫時無法載入，PASS試算仍可使用。請確認網路後重新載入。';status.setAttribute('role','alert');retry.hidden=false;
  });
 }
 retry.addEventListener('click',load);load();`;

// 頁面名稱與說明：試算專案每月重新產生頁面時會變回舊名稱，每次部署都在這裡統一改成現在的名稱。要改名改這裡和 public/tools.json
const NAME = 'Taiwan PASS 省錢玩台灣';
const TITLE = `${NAME}：三天兩夜路線、自由配與台鐵三日券試算｜Michael 的台灣旅遊攻略`;
const DESC = '用 Taiwan PASS 玩台灣：挑三天兩夜路線或自由配，馬上試算台鐵三日券划不划算，還能查台鐵班次、台灣好行與景點。';
const INTRO = '挑三天兩夜路線，或用自由配排自己的行程，再試算 Taiwan PASS 划不划算；也能查台鐵班表、景點與台灣好行。';
function rename(html) {
  for (const [re, to] of [
    [/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`],
    [/(<meta property="og:title" content=")[^"]*/, `$1${TITLE}`],
    [/(<meta name="description" content=")[^"]*/, `$1${DESC}`],
    [/(<meta property="og:description" content=")[^"]*/, `$1${DESC}`],
    [/<h1>[^<]*<\/h1><p>[^<]*<\/p>/, `<h1>${NAME}</h1><p>${INTRO}</p>`],
  ]) {
    if (!re.test(html)) console.error(`⚠ Taiwan PASS 頁找不到名稱位置：${re}`);
    html = html.replace(re, to);
  }
  return html;
}

function optimize(dir) {
  const htmlFile = path.join(dir, 'index.html');
  let html = fs.readFileSync(htmlFile, 'utf8');
  const dataRef = (html.match(/assets\/mainland-public-data-\w+\.json/) || [])[0];
  if (!dataRef) { console.log('Taiwan PASS 頁：已經拆分過，略過'); return false; }
  const uiRef = (html.match(/assets\/public-ui-\w+\.js/) || [])[0];
  if (!uiRef) throw new Error('找不到查詢介面程式');
  const raw = fs.readFileSync(path.join(dir, dataRef), 'utf8');
  const files = split(JSON.parse(raw));
  // 檔名帶內容代碼：資料或這支程式一改，網址就換，不會讀到舊快取
  const hash = crypto.createHash('sha256').update(raw).update(fs.readFileSync(__filename)).update(fs.readFileSync(path.join(__dirname, 'pass-prices.js'))).digest('hex').slice(0, 12);
  const base = `assets/d-${hash}/`;
  let rawUi = fs.readFileSync(path.join(dir, uiRef), 'utf8').replace(/\r\n/g, '\n');
  [html, rawUi] = applyPrices(html, rawUi);
  const ui = patch(rawUi, uiPatches(base));
  const from = html.indexOf('function load(){'), endMark = "retry.addEventListener('click',load);load();", to = html.indexOf(endMark, from);
  if (from < 0 || to < 0) throw new Error('找不到資料載入程式');
  html = html.slice(0, from) + loader(base + 'core.json', base + 'ui.js') + html.slice(to + endMark.length);
  html = patch(html, [["function disable(value){publicSections.forEach(", "function disable(value,only){(only||publicSections).forEach("]]);
  html = rename(html);
  // 手機選單高度在重新產生後會變回舊版，這裡補回來（已是新版就不變）
  if (!html.includes('.hub,.hub:empty{')) html = html.replace('.hub:empty{display:none}', '.hub:empty{display:none}@media (max-width:650px){.hub,.hub:empty{display:block;box-sizing:border-box;min-height:53px;padding:4px 0}}');
  // 全部成功才寫檔
  const out = path.join(dir, base);
  fs.mkdirSync(out, { recursive: true });
  for (const [name, v] of Object.entries(files)) fs.writeFileSync(path.join(out, name), JSON.stringify(v));
  fs.writeFileSync(path.join(out, 'ui.js'), ui);
  fs.writeFileSync(htmlFile, html);
  fs.unlinkSync(path.join(dir, dataRef));
  fs.unlinkSync(path.join(dir, uiRef));
  const kb = (n) => Math.round(fs.statSync(path.join(out, n)).size / 1024);
  console.log(`Taiwan PASS 頁：已拆成 ${Object.keys(files).length} 個檔（先載 core ${kb('core.json')} KB、places ${kb('places.json')} KB）`);
  return true;
}

module.exports = { optimize, split, rename };
if (require.main === module) optimize(path.resolve(process.argv[2] || path.join(__dirname, 'public', 'taiwan-pass')));
