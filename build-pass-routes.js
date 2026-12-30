#!/usr/bin/env node
// Taiwan PASS 頁的「三天兩夜路線」區塊：讀 data/taiwan-pass-routes.json，用該頁自己的班表與票價算好每條路線，插進頁面。
// public/taiwan-pass/ 每月由另一個試算專案重新產生，所以不直接改那一頁，而是每次部署時（build-site.js）才插入；
// 車次時刻與票價會跟著新班表自動更新。要在 optimize-taiwan-pass.js 拆檔之前執行。
//
// 本機測試：node build-pass-routes.js [資料夾]（會直接改寫該資料夾；還原用 git checkout public/taiwan-pass）
'use strict';
const fs = require('fs');
const path = require('path');
const mix = require('./pass-routes-mix.js');

const at = (v, origin) => (v && typeof v === 'object' ? v[origin] : v);
const clock = (s) => { const n = ((s % 86400) + 86400) % 86400; return `${String(Math.floor(n / 3600)).padStart(2, '0')}:${String(Math.floor((n % 3600) / 60)).padStart(2, '0')}`; };
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

function reader(d) {
  const ids = new Map(d.stations.map((s) => [s.name, s.id]));
  const id = (name) => { if (!ids.has(name)) throw new Error(`找不到車站「${name}」`); return ids.get(name); };
  const days = Object.keys(d.rail.days).sort();
  // 自強號或區間車全票；同一起訖站有兩種走法時取里程較短、較便宜的，不高估 PASS 省下的錢
  function fare(from, to, code) {
    const row = d.fares.rows.filter((r) => r[0] === id(from) && r[1] === id(to)).sort((a, b) => a[3] - b[3])[0];
    const pair = row && d.fares.vectors[row[4]][d.fares.codes.indexOf(code)];
    if (!pair || pair[0] == null) throw new Error(`查不到 ${from}→${to} 票價`);
    return pair[0];
  }
  // 指定車次在班表期間最常見的時刻，以及沒有照這個時刻行駛的日期
  function train(no, from, to) {
    const seen = new Map();
    for (const day of days) for (const p of d.rail.days[day].ids) {
      const t = d.rail.patterns[p];
      if (t.n !== no) continue;
      const i = t.stops.findIndex((s) => s[0] === id(from)), j = t.stops.findIndex((s, k) => k > i && s[0] === id(to));
      if (i < 0 || j < 0) continue;
      const key = `${clock(t.stops[i][2])},${clock(t.stops[j][1])}`;
      if (!seen.has(key)) seen.set(key, { days: new Set(), local: /^11(3|4)/.test(t.c) });
      seen.get(key).days.add(day);
    }
    const best = [...seen].sort((a, b) => b[1].days.size - a[1].days.size)[0];
    if (!best) return null;
    const [dep, arr] = best[0].split(',');
    return { dep, arr, local: best[1].local, off: days.filter((x) => !best[1].days.has(x)).map(iso) };
  }
  return { fare, train, first: iso(days[0]), last: iso(days[days.length - 1]) };
}

function compute(data, src) {
  const r = reader(data), out = [], warn = [];
  for (const route of src.routes) for (const origin of route.from) {
    try {
      const rail = [0, 0, 0];
      const days = route.days.map((day, i) => ({ title: day.title, stay: day.stay || '', ...(day.goto ? { goto: day.goto } : {}), plan: day.plan.filter((x) => !x.only || x.only.includes(origin)).map((x) => {
        if (Array.isArray(x)) return x;
        const [from, to] = x.leg.map((s) => (s === '@' ? origin : s)), no = at(x.train, origin);
        const t = no && r.train(no, from, to);
        if (no && !t) warn.push(`${route.id}：班表裡沒有 ${no} 次 ${from}→${to}`);
        const local = t ? t.local : !no, price = r.fare(from, to, local ? 6 : 3);
        rail[i] += price;
        return { from, to, price, ...(no ? { no } : {}), ...(t ? { dep: t.dep, arr: t.arr, local, ...(t.off.length ? { off: t.off } : {}) } : {}) };
      }) }));
      const extras = ['scenic', 'metro'].filter((k) => route[k]).map((k) => ({ id: route[k], ...src.extras[route[k]] }));
      out.push({ id: route.id, origin, title: route.title, poster: route.poster, book: route.book || [], closed: route.closed || [], days, rail, extras,
        total: rail.reduce((a, b) => a + b, 0) + extras.reduce((a, x) => a + x.price, 0) });
    } catch (e) { warn.push(`${route.id}（${origin}出發）略過：${e.message}`); }
  }
  if (!out.length) throw new Error('沒有任何路線算得出來');
  return { routes: out, warn, first: r.first, last: r.last };
}

const CSS = `.pr-pick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.pr-card{border:1px solid var(--border);border-radius:12px;padding:16px;margin-top:14px}.pr-card h3{margin:0 0 4px}.pr-price{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.pr-price span{padding:5px 11px;border-radius:8px;background:var(--soft);font-size:15px;font-variant-numeric:tabular-nums}.pr-price .no{background:var(--bg);color:var(--warn)}.pr-card details{margin-top:10px}.pr-card h4{margin:18px 0 6px}.pr-plan{list-style:none;margin:0;padding:0}.pr-plan li{display:grid;grid-template-columns:3.6em minmax(0,1fr);gap:10px;padding:5px 0}.pr-plan time{color:var(--brand);font-weight:650;font-variant-numeric:tabular-nums}.pr-plan small{display:block;color:var(--muted);font-size:14px}.pr-stay{margin:6px 0 0;color:var(--muted)}.pr-notes{margin:8px 0;padding-left:1.3em}.pr-tabs{display:flex;gap:8px;margin:14px 0}.pr-tabs button[aria-pressed=true]{background:var(--brand);color:var(--panel);border-color:var(--brand)}.mx-day{border:1px solid var(--border);border-radius:12px;padding:16px;margin-top:14px}.mx-day h3{margin:0 0 8px}.mx-day ul{list-style:none;margin:0;padding:0}.mx-stop{padding:0 0 14px;margin-bottom:14px;border-bottom:1px solid var(--border)}.mx-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}.mx-head strong{flex:1;min-width:0}.mx-head span{font-variant-numeric:tabular-nums}.mx-spots{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.mx-spots button{background:var(--soft);border-color:transparent;font-size:14px;padding:4px 11px;text-align:left}.mx-spots:empty{margin:4px 0}.mx-sum{margin-top:16px}.mx-sum strong{font-size:22px}@media(max-width:650px){.mx-day{padding:14px}.pr-tabs button{flex:1}.pr-pick{grid-template-columns:1fr}.pr-card{padding:14px}.pr-card .row button{flex:1 1 100%}}`;

// 以下整段在訪客的瀏覽器執行
/* eslint-env browser */
function client(R, mix) {
  const $ = (id) => document.getElementById(id), C = window.TaiwanPublicCore, M = window.TaiwanPassModel;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => n.toLocaleString('zh-TW') + ' 元', md = (d) => Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) + '（' + '日一二三四五六'[new Date(d + 'T00:00:00Z').getUTCDay()] + '）';
  const verdict = (label, diff) => '<span' + (diff < 0 ? ' class="no"' : '') + '>' + label + '：' + (diff > 0 ? '省 ' + money(diff) : diff < 0 ? '多付 ' + money(-diff) : '一樣') + '</span>';
  function notes(r, date) {
    const list = [];
    if (date) {
      const day = (n) => C.shift(date, n - 1), last = day(3);
      if (C.blockedRailDate(date)) list.push('2027/2/2～2/11 台鐵三日券停用，這個出發日不能用 PASS。');
      if (date < R.first || last > R.last) list.push('這幾天超出目前收錄的班表（' + R.first + '～' + R.last + '），車次時刻只供參考。');
      r.closed.forEach((x) => { if (new Date(day(x[0]) + 'T00:00:00Z').getUTCDay() === x[1]) list.push('第' + x[0] + '天是' + md(day(x[0])) + '：' + x[2] + '。'); });
      r.days.forEach((d, i) => d.plan.forEach((x) => { if (x.off && x.off.includes(day(i + 1))) list.push('第' + (i + 1) + '天 ' + x.no + ' 次當天沒有照這個時刻行駛，請改查其他班次。'); }));
      r.book.forEach((x) => list.push(md(C.shift(day(x[0]), -x[1])) + ' ' + x[2] + ' 前：' + x[3] + '。'));
    } else {
      r.book.forEach((x) => list.push('第' + x[0] + '天的' + x[1] + '天前 ' + x[2] + ' 前：' + x[3] + '。'));
      r.closed.forEach((x) => list.push('第' + x[0] + '天留意：' + x[2] + '。'));
    }
    list.push('自強號先到車站窗口劃位，騰雲座艙不適用。');
    return list;
  }
  const leg = (x) => '<li><time>' + (x.dep || '台鐵') + '</time><div><strong>' + esc(x.from) + ' → ' + esc(x.to) + (x.arr ? '　' + x.arr + ' 到' : '') + '</strong><small>' + (x.dep ? (x.local ? '區間車 ' : '自強號 ') + esc(x.no) + ' 次・' : x.no ? '原訂車次目前班表查不到，請改查其他班次・' : '區間車・') + '原價 ' + money(x.price) + '</small></div></li>';
  function card(r, date) {
    const rail = r.rail.reduce((a, b) => a + b, 0);
    return '<article class="pr-card"><h3>' + esc(r.title) + '</h3><p class="helper">分開買共 ' + money(r.total) + '：台鐵 ' + money(rail) + r.extras.map((x) => '＋' + esc(x.name) + ' ' + money(x.price)).join('') + '</p><div class="pr-price">' + verdict('定價票 ' + money(R.prices.full), r.total - R.prices.full) + verdict('已有五折票 ' + money(R.prices.half), r.total - R.prices.half) + '</div><details data-route="' + esc(r.id) + '"><summary>看三天怎麼走</summary>' +
      r.days.map((d, i) => '<h4>第' + (i + 1) + '天' + (date ? ' ' + md(C.shift(date, i)) : '') + '｜' + esc(d.title) + '</h4><ul class="pr-plan">' + d.plan.map((x) => (Array.isArray(x) ? '<li><time>' + esc(x[0]) + '</time><div>' + esc(x[1]) + '</div></li>' : leg(x))).join('') + '</ul>' + (d.stay ? '<p class="pr-stay">住：' + esc(d.stay) + '</p>' : '')).join('') +
      '<h4>出發前先處理</h4><ul class="pr-notes">' + notes(r, date).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul><p><a href="/guides/posters/?p=' + esc(r.poster) + '">看這條路線的海報</a></p></details><div class="row spaced"><button type="button" data-use="full">用定價票帶入試算</button><button type="button" data-use="half">用五折票帶入試算</button><button type="button" data-edit>改成我的版本</button></div></article>';
  }
  let shown = [];
  function render() {
    const origin = $('pr-origin').value, date = $('pr-date').value, open = [...document.querySelectorAll('#pr-list details[open]')].map((x) => x.dataset.route);
    shown = R.routes.filter((r) => r.origin === origin).sort((a, b) => b.total - a.total);
    $('pr-list').innerHTML = shown.map((r) => card(r, date)).join('');
    document.querySelectorAll('#pr-list details').forEach((x) => { x.open = open.includes(x.dataset.route); });
  }
  // 帶入頁面原有的「完整試算」，之後仍可自行修改每一格
  function use(r, type, date) {
    const set = (el, value) => { el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
    if (date) set($('journey-date'), date);
    set($('trip-days'), 3); set($('pass-count'), 1);
    const price = String(type === 'half' ? R.prices.half : R.prices.full), known = [...$('pass-type').options].some((o) => o.value === price);
    set($('pass-type'), known ? price : 'custom');
    if (!known) set($('pass-price'), price);
    ['metro', 'scenic'].forEach((k) => {
      const x = r.extras.find((e) => e.kind === k), field = (key) => document.querySelector('#packs [data-index="0"] [data-key="' + key + '"]');
      set(field(k), x ? x.id : 'none');
      if (x) set(field(k + 'Value'), x.price);
    });
    M.fillFares(r.rail);
    $('totals').closest('section').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const M2 = mix(R, { esc, money, md, verdict, use });
  function tab(own) {
    $('pr-ready').hidden = own; $('pr-mix').hidden = !own;
    document.querySelectorAll('.pr-tabs button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.tab === 'mix') === own)));
  }
  document.querySelector('.pr-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; tab(b.dataset.tab === 'mix'); if (b.dataset.tab === 'mix') M2.open(); });
  $('pr-origin').addEventListener('change', render);
  $('pr-date').addEventListener('change', render);
  $('pr-list').addEventListener('click', (e) => { const b = e.target.closest('[data-use],[data-edit]'); if (!b) return;
    const r = shown[[...$('pr-list').children].indexOf(b.closest('.pr-card'))], date = $('pr-date').value;
    if (b.dataset.use) use(r, b.dataset.use, date); else { tab(true); M2.edit(r, date); $('pass-routes').scrollIntoView({ behavior: 'smooth' }); }
  });
  render();
}

function section(src) {
  return `<section class="panel" id="pass-routes"><h2>三天兩夜路線：划不划算直接看</h2><p>挑現成路線照著走，或自己搭配每天的地點、車次和景點，馬上比較分開買票和 Taiwan PASS 的價差。</p><div class="pr-tabs"><button type="button" data-tab="ready" aria-pressed="true">現成路線</button><button type="button" data-tab="mix" aria-pressed="false">自由配</button></div><div id="pr-ready"><div class="pr-pick"><label class="field">從哪裡出發<select id="pr-origin">${src.origins.map((o) => `<option>${o}</option>`).join('')}</select></label><label class="field">出發日（選填，會檢查車次與休館日）<input id="pr-date" type="date"></label></div><div id="pr-list"></div></div><div id="pr-mix" hidden><div class="pr-pick"><label class="field">從哪裡出發<select id="mx-origin" data-mix="origin"></select></label><label class="field">出發日（選填）<input id="mx-date" data-mix="date" type="date"></label></div><p class="helper">每天加上想去的地方，最後一站就是當晚過夜的地方；第3天會自動排回程。</p><div id="mx-body"></div></div><p class="helper">以成人一人計，只算路線中用得到的台鐵、都會與景區交通；不含住宿、門票和標示自付的車資。五折票已售完，適用已買到並在 2026/12/31 前完成開通的人。景點與接駁資訊查證：${src.checked}，出發前請再看官方公告。</p></section>\n`;
}

function insert(text, anchor, add) {
  if (text.split(anchor).length !== 2) throw new Error(`頁面裡找不到唯一的「${anchor.slice(0, 40)}」`);
  return text.replace(anchor, () => add + anchor);
}

function build(dir, src = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'taiwan-pass-routes.json'), 'utf8'))) {
  const file = path.join(dir, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes('id="pass-routes"')) { console.log('Taiwan PASS 路線：已經加過，略過'); return false; }
  const ref = (html.match(/assets\/mainland-public-data-\w+\.json/) || [])[0];
  if (!ref) throw new Error('找不到班表與票價資料');
  const { warn, ...data } = compute(JSON.parse(fs.readFileSync(path.join(dir, ref), 'utf8')), src);
  warn.forEach((w) => console.error('⚠ Taiwan PASS 路線 ' + w));
  const payload = JSON.stringify({ ...data, prices: src.prices, extras: src.extras, popular: src.popular, hubs: src.hubs, away: src.away, spots: src.spots }).replace(/</g, '\\u003c');
  html = insert(html, '</head>', `<style>${CSS}</style>`);
  html = insert(html, '<a href="#rail-search">查台鐵班次</a>', '<a href="#pass-routes">三天兩夜路線</a>');
  html = insert(html, '<a href="#packs-panel">都會／景區交通</a>', '<a href="#pass-routes">三天兩夜路線</a>');
  html = insert(html, '<section class="panel" id="horizon-guide">', section(src));
  html = insert(html, '</body>', `<script>(${client.toString()})(${payload},${mix.toString()});</script>`);
  fs.writeFileSync(file, html);
  console.log(`Taiwan PASS 路線：已加入 ${new Set(data.routes.map((r) => r.id)).size} 條路線（${data.routes.length} 種出發版本）`);
  return true;
}

module.exports = { build, compute };
if (require.main === module) build(path.resolve(process.argv[2] || path.join(__dirname, 'public', 'taiwan-pass')));
