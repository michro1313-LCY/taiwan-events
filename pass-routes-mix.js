// Taiwan PASS 頁的「自由配」：訪客自選每天的地點、車次、景點與過夜地，費用即時計算。
// 這個函式由 build-pass-routes.js 整段放進頁面，在訪客的瀏覽器執行，不能引用外面的變數。
'use strict';
/* eslint-env browser */
module.exports = function mix(R, h) {
  const $ = (id) => document.getElementById(id), C = window.TaiwanPublicCore, { esc, money, md, verdict } = h;
  const KEY = 'pass-mix', away = new Map(R.away.map((a) => [a.id, a]));
  let D, S, seq = 0, view = null, byName, byId;
  const blank = () => ({ origin: '', date: '', days: [[], [], []], home: '', metro: 'none', scenic: 'none' });
  const known = (id) => byId.has(id) || away.has(id);
  const name = (id) => (away.get(id) || byId.get(id)).name;
  const pos = (id) => (away.get(id) || byId.get(id)).position;
  const hm = (s) => { const n = ((s % 86400) + 86400) % 86400; return String(Math.floor(n / 3600)).padStart(2, '0') + ':' + String(Math.floor(n % 3600 / 60)).padStart(2, '0') + (s >= 86400 ? '（隔天）' : ''); };
  const kind = (c) => (/^113/.test(c) ? [6, '區間車'] : /^111/.test(c) ? [4, '莒光號'] : [3, '自強號']);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無痕模式等無法儲存時略過 */ } };
  // 讀回上次的行程；格式不對或車站已不存在就從空白開始
  function load() {
    try {
      const x = JSON.parse(localStorage.getItem(KEY));
      const ok = x && known(x.origin) && x.days.length === 3 && x.days.every((d) => Array.isArray(d) && d.length < 9 && d.every((s) => known(s.p) && Array.isArray(s.s) && s.s.every((t) => typeof t === 'string')));
      return ok ? { ...blank(), ...x } : null;
    } catch (e) { return null; }
  }
  const byPrice = (code, from, to) => { const r = C.fares(D, from, to)[0], p = r && r.prices[D.fares.codes.indexOf(code)]; return p && p[0] != null ? p[0] : null; };

  // 自動挑車：能趕上的班次裡，三小時內出發、最早抵達的一班
  function pick(trains, after) {
    const can = trains.filter((t) => t.departure >= after), soon = can.filter((t) => t.departure <= after + 10800);
    return (soon.length ? soon : can).sort((a, b) => a.arrival - b.arrival || b.departure - a.departure)[0];
  }
  function hub(from, to, date) {
    return R.hubs.map((n) => byName.get(n)).filter((x) => x && x !== from && x !== to).map((x) => {
      const a = pick(C.direct(D, { from, to: x, date }), 25200), b = a && pick(C.direct(D, { from: x, to, date }), a.arrival + 600);
      return b && { id: x, arrival: b.arrival };
    }).filter(Boolean).sort((a, b) => a.arrival - b.arrival)[0];
  }
  function plan() {
    const first = C.iso(R.first), last = C.iso(R.last), base = S.date || C.shift(C.todayTaipei(), 1);
    const inRange = base >= first && C.shift(base, 2) <= last, ref = inRange ? base : first;
    const out = { ref, inRange, rail: [0, 0, 0], days: [], bad: 0, places: new Set([S.origin]) };
    let cur = S.origin;
    S.days.forEach((stops, d) => {
      const date = C.shift(ref, d), legs = [];
      let ready = 0;
      const list = stops.map((s) => ({ to: s.p, no: s.no || '', stop: s }));
      if (d === 2 && ((stops.length ? stops[stops.length - 1].p : cur) !== S.origin)) list.push({ to: S.origin, no: S.home || '', home: true });
      list.forEach((x, k) => {
        const g = { from: cur, to: x.to, home: x.home, stop: x.stop, trains: [], price: 0, note: '' };
        if (cur === x.to) g.same = true;
        else if (away.has(cur) || away.has(x.to)) {
          g.bus = true;
          const a = away.get(cur) || away.get(x.to), other = away.has(cur) ? x.to : cur;
          g.note = away.has(cur) && away.has(x.to) ? '這兩地之間沒有台鐵，交通請自行安排。' : a.via.includes(name(other)) ? a.how : name(other) + '和' + a.name + '之間沒有直接接駁，請先加一站' + a.via.join('或') + '。';
          if (!(away.has(cur) && away.has(x.to)) && !a.via.includes(name(other))) { g.warn = true; out.bad++; g.hub = { id: byName.get(a.via[0]) }; }
        } else {
          g.trains = C.direct(D, { from: cur, to: x.to, date });
          if (x.no === 'none') { g.none = true; g.note = '不搭台鐵，車資不列入比較。'; }
          else {
            const after = Math.max(ready && ready + (k && list[k - 1].stop.t ? 600 : 7200), x.home && !(k && list[k - 1].stop.t) ? 54000 : k ? 0 : d ? 32400 : 25200);
            // 'local'：現成路線裡沒有指定車次的短程，照原路線用區間車估價
            const only = x.no === 'local' ? g.trains.filter((t) => kind(t.carClass)[0] === 6) : [], auto = only.length ? only : g.trains;
            g.train = (x.no && g.trains.find((t) => t.train === x.no)) || pick(auto, after) || pick(auto, ready ? ready + 600 : 0);
            g.auto = !x.no || !g.train || g.train.train !== x.no;
            if (x.no && x.no !== 'local' && g.auto) g.note = '原本選的 ' + x.no + ' 次這天沒有行駛，已改挑其他班次。';
            if (g.train) {
              g.price = byPrice(kind(g.train.carClass)[0], cur, x.to);
              if (ready && g.train.departure < ready) { g.warn = true; g.note = '這班車在你到達前就開了，請改選晚一點的班次。'; out.bad++; }
              ready = g.train.arrival;
            } else {
              g.hub = g.trains.length ? null : hub(cur, x.to, date);
              g.price = byPrice(6, cur, x.to); g.warn = true; out.bad++;
              g.note = g.trains.length ? '接不上今天的車，請刪掉一站或移到隔天。' : '沒有直達車，請在中間加一個轉車站。車資先以區間車估算。';
            }
            if (g.price === null) { g.price = 0; g.warn = true; g.note = '查不到這段票價，沒有計入。'; out.bad++; }
          }
        }
        out.rail[d] += g.price; cur = x.to; out.places.add(cur); legs.push(g);
      });
      out.days.push({ date, legs, night: cur });
    });
    out.empty = !S.days.some((d) => d.length);
    out.extras = ['scenic', 'metro'].map((k) => S[k] !== 'none' && { id: S[k], ...R.extras[S[k]] }).filter(Boolean);
    out.total = out.rail.reduce((a, b) => a + b, 0) + out.extras.reduce((a, x) => a + x.price, 0);
    return out;
  }

  const opt = (v, t, cur) => '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>';
  let stationOpts = '';
  function placeOptions(label) {
    if (!stationOpts) {
      const city = new Map();
      D.stations.forEach((s) => { const c = (s.address.match(/^..[縣市]/) || ['其他'])[0]; if (!city.has(c)) city.set(c, []); city.get(c).push(s); });
      stationOpts = '<optgroup label="熱門地點">' + R.popular.map((n) => opt(byName.get(n), n)).join('') + '</optgroup><optgroup label="要轉接駁車的景區">' + R.away.map((a) => opt(a.id, a.name)).join('') + '</optgroup>' +
        [...city].map(([c, l]) => '<optgroup label="' + esc(c) + '">' + l.map((s) => opt(s.id, s.name)).join('') + '</optgroup>').join('');
    }
    return opt('', label) + stationOpts;
  }
  function spotOptions(s) {
    const mine = (R.spots[name(s.p)] || []).filter((x) => !s.s.includes(x)), at = pos(s.p);
    const near = at && D.attractions.length ? D.attractions.filter((a) => a.position && Math.abs(a.position[0] - at[0]) < 0.1 && Math.abs(a.position[1] - at[1]) < 0.1).map((a) => [a.name, C.distance(at, a.position)])
      .filter((a) => a[1] < 10 && !s.s.includes(a[0]) && !mine.includes(a[0])).sort((a, b) => a[1] - b[1]).slice(0, 40) : [];
    return opt('', '加景點…') + (mine.length ? '<optgroup label="推薦">' + mine.map((x) => opt(x, x)).join('') + '</optgroup>' : '') +
      (near.length ? '<optgroup label="附近景點（直線距離）">' + near.map((x) => opt(x[0], x[0] + '　' + x[1].toFixed(1) + ' 公里')).join('') + '</optgroup>' : D.attractions.length ? '' : '<option disabled>附近景點載入中…</option>');
  }
  function legHtml(g, d, k) {
    const id = 'data-d="' + d + '" data-k="' + k + '"', stop = g.stop;
    let pickHtml = '';
    if (!g.same && !g.bus) pickHtml = '<select data-mix="train" ' + id + ' aria-label="' + esc(name(g.from) + '到' + name(g.to)) + '的班次">' + (g.train ? '' : opt('', '沒有可搭的班次')) +
      g.trains.map((t) => opt(t.train, hm(t.departure) + ' → ' + hm(t.arrival) + '　' + kind(t.carClass)[1] + ' ' + t.train, g.none ? 'none' : g.train && g.train.train)).join('') + opt('none', '不搭台鐵（公車、接駁或步行）', g.none ? 'none' : '') + '</select>';
    return '<li class="mx-stop"><div class="mx-head"><strong>' + (g.home ? '回家：' : '') + esc(name(g.from)) + ' → ' + esc(name(g.to)) + '</strong>' + (g.price ? '<span>' + money(g.price) + '</span>' : '') + (stop ? '<button type="button" data-mix="del" ' + id + ' aria-label="刪除' + esc(name(g.to)) + '">✕</button>' : '') + '</div>' + pickHtml +
      (g.note ? '<p class="helper' + (g.warn ? ' warning' : '') + '">' + esc(g.note) + (g.hub ? ' <button type="button" data-mix="hub" data-id="' + esc(g.hub.id) + '" ' + id + '>在' + esc(name(g.hub.id)) + '轉車</button>' : '') + '</p>' : '') +
      (stop ? '<div class="mx-spots">' + stop.s.map((x, i) => '<button type="button" data-mix="unspot" data-i="' + i + '" ' + id + ' aria-label="移除' + esc(x) + '">' + esc(x) + ' ✕</button>').join('') + '</div><select data-mix="spot" ' + id + ' aria-label="在' + esc(name(g.to)) + '加景點">' + spotOptions(stop) + '</select>' : '') + '</li>';
  }
  function extraSelect(k, label, places) {
    const all = Object.entries(R.extras).filter((x) => x[1].kind === k), near = all.filter((x) => x[1].near.some((n) => places.has(n))), rest = all.filter((x) => !near.includes(x));
    const o = (l) => l.map(([id, x]) => opt(id, x.name + '　' + money(x.price), S[k])).join('');
    return '<label class="field">' + label + '<select data-mix="' + k + '">' + opt('none', '不使用', S[k]) + (near.length ? '<optgroup label="這趟會經過">' + o(near) + '</optgroup>' : '') + '<optgroup label="其他">' + o(rest) + '</optgroup></select></label>';
  }
  function notes(v) {
    const out = [], day = (n) => C.shift(S.date, n);
    if (!S.date) out.push('還沒選出發日，先用 ' + md(v.ref) + ' 起的班表估算。');
    else {
      if (C.blockedRailDate(S.date)) out.push('2027/2/2～2/11 台鐵三日券停用，這個出發日不能用 PASS。');
      if (!v.inRange) out.push('出發日超出目前收錄的班表（' + R.first + '～' + R.last + '），車次先以 ' + md(v.ref) + ' 起的班表估算。');
    }
    v.extras.forEach((x) => {
      if (!x.near.some((n) => [...v.places].map(name).includes(n))) out.push('行程沒有經過' + x.name + '的搭乘地點（' + x.near.join('、') + '），確定用得到再選。');
      if (x.book) out.push(x.book);
    });
    if (v.days.some((d) => d.legs.some((g) => g.train && kind(g.train.carClass)[0] === 3))) out.push('自強號先到車站窗口劃位，騰雲座艙不適用。');
    return out;
  }
  async function render() {
    const my = ++seq, box = $('mx-body');
    save();
    const ids = [S.origin, ...S.days.flat().map((s) => s.p)].filter((x) => byId.has(x));
    if (window.TaiwanPublicData.needFares) try { await window.TaiwanPublicData.needFares(ids); } catch (e) { if (my === seq) box.innerHTML = '<p class="warning">' + esc(e.message) + ' <button type="button" data-mix="retry">重試</button></p>'; return; }
    if (my !== seq) return;
    const v = view = plan(), places = new Set([...v.places].map(name));
    $('mx-origin').value = S.origin; $('mx-date').value = S.date;
    const f = box.contains(document.activeElement) && document.activeElement.dataset, sel = f && f.mix ? '[data-mix="' + f.mix + '"]' + (f.d ? '[data-d="' + f.d + '"]' : '') + (f.k ? '[data-k="' + f.k + '"]' : '') : '';
    box.innerHTML = v.days.map((x, d) => '<div class="mx-day"><h3>第' + (d + 1) + '天' + (S.date ? ' ' + md(C.shift(S.date, d)) : '') + '</h3><ul>' + x.legs.map((g, k) => legHtml(g, d, k)).join('') + '</ul>' +
      (S.days[d].length < 6 ? '<select data-mix="add" data-d="' + d + '" aria-label="第' + (d + 1) + '天加一站">' + placeOptions(S.days[d].length ? '＋ 再加一站…' : d === 0 ? '＋ 第一站去哪裡…' : '＋ 加一站…') + '</select>' : '') +
      (d < 2 && !v.empty ? '<p class="pr-stay">住：' + esc(name(x.night)) + (d && !x.legs.length ? '（續住，當天在附近玩）' : '') + '</p>' : '') + '</div>').join('') +
      '<div class="pr-pick spaced">' + extraSelect('scenic', '景區交通（任選 1 項）', places) + extraSelect('metro', '都會交通（任選 1 項）', places) + '</div>' +
      (v.empty ? '<p class="rule">先在第1天選一個地點，車次和費用就會自動帶出來。</p>' :
        '<div class="mx-sum rule" role="status"><p>分開買共 <strong>' + money(v.total) + '</strong>：台鐵 ' + money(v.rail.reduce((a, b) => a + b, 0)) + v.extras.map((e) => '＋' + esc(e.name) + ' ' + money(e.price)).join('') + '</p><div class="pr-price">' + verdict('定價票 ' + money(R.prices.full), v.total - R.prices.full) + verdict('已有五折票 ' + money(R.prices.half), v.total - R.prices.half) + '</div>' +
        (v.bad ? '<p class="warning">還有 ' + v.bad + ' 段要調整，調好後金額才準。</p>' : '') + '</div><ul class="pr-notes">' + notes(v).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul><div class="row spaced"><button type="button" data-mix="use" data-type="full">用定價票帶入試算</button><button type="button" data-mix="use" data-type="half">用五折票帶入試算</button><button type="button" data-mix="clear">全部清除</button></div>');
    if (sel) { const el = box.querySelector(sel); if (el) el.focus({ preventScroll: true }); }
  }

  // 把現成路線轉成可以改的行程
  function fromRoute(r, date) {
    const n = { ...blank(), origin: byName.get(r.origin), date };
    let cur = r.origin;
    r.days.forEach((day, d) => {
      const list = n.days[d];
      let early = [];
      const go = (to, no) => { list.push({ p: away.has(to) ? to : byName.get(to), no, s: [] }); cur = to; };
      if (day.goto) go(day.goto, '');
      day.plan.forEach((x) => {
        if (Array.isArray(x)) { const t = /^\d/.test(x[0]) ? x[0] + ' ' + x[1] : x[1]; if (list.length) list[list.length - 1].s.push(t); else early.push(t); return; }
        if (x.from !== cur) go(x.from, away.has(cur) ? '' : 'none');
        if (d === 2 && x.to === r.origin) n.home = x.no || ''; else go(x.to, x.no || 'local');
      });
      if (early.length) { if (!list.length) list.push({ p: away.has(cur) ? cur : byName.get(cur), no: '', s: [] }); list[0].s.unshift(...early); }
    });
    r.extras.forEach((x) => { n[x.kind] = x.id; });
    return n;
  }
  function on(type, fn) { $('pr-mix').addEventListener(type, (e) => { const el = e.target.closest('[data-mix]'); if (el && S) fn(el, el.dataset, S.days[el.dataset.d] || []); }); }
  on('change', (el, a, day) => {
    const s = day[a.k], v = el.value;
    if (a.mix === 'add') { if (!v) return; day.push({ p: v, no: '', s: [] }); }
    else if (a.mix === 'train') { if (s) s.no = v; else S.home = v; }
    else if (a.mix === 'spot') { if (!v) return; s.s.push(v); }
    else if (a.mix === 'metro' || a.mix === 'scenic') S[a.mix] = v;
    else if (a.mix === 'date') S.date = v;
    else if (a.mix === 'origin') { S.origin = v; S.home = ''; if (S.days[0][0]) S.days[0][0].no = ''; }
    else return;
    render();
  });
  on('click', (el, a, day) => {
    if (a.mix === 'del') { day.splice(a.k, 1); if (day[a.k]) day[a.k].no = ''; else if (S.days[Number(a.d) + 1]) { const n = S.days[Number(a.d) + 1][0]; if (n) n.no = ''; else S.home = ''; } else S.home = ''; }
    else if (a.mix === 'unspot') day[a.k].s.splice(a.i, 1);
    else if (a.mix === 'hub') { const s = day[a.k]; day.splice(a.k, 0, { p: a.id, no: '', s: [], t: 1 }); if (s) s.no = ''; else S.home = ''; }
    else if (a.mix === 'clear') S = { ...blank(), origin: S.origin, date: S.date };
    else if (a.mix === 'use') { h.use({ rail: view.rail, extras: view.extras }, a.type, S.date); return; }
    else if (a.mix !== 'retry') return;
    render();
  });

  // 班表與票價由頁面稍後載入，等到了才啟動；景點更晚到，到了再補上選單
  let waiting = null;
  function start(then) {
    if (S) { then(); return; }
    const first = !waiting; waiting = then;
    if (!first) return;
    $('mx-body').innerHTML = '<p class="helper">正在載入班表與票價…</p>';
    const timer = setInterval(() => {
      if (!window.TaiwanPublicData) return;
      clearInterval(timer);
      D = window.TaiwanPublicData.getData();
      byName = new Map(D.stations.map((s) => [s.name, s.id])); byId = new Map(D.stations.map((s) => [s.id, s]));
      $('mx-origin').innerHTML = placeOptions('選出發站').replace(/<optgroup label="要轉接駁車的景區">.*?<\/optgroup>/, '');
      S = load() || { ...blank(), origin: byName.get($('pr-origin').value), date: $('pr-date').value };
      waiting();
      const more = setInterval(() => { if (D.attractions.length) { clearInterval(more); render(); } }, 500);
    }, 200);
  }
  return { open: () => start(render), edit: (r, date) => start(() => { S = fromRoute(r, date); render(); }) };
};
