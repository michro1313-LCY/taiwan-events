(() => {
  'use strict';
  const PAGE = 40;
  const $ = (id) => document.getElementById(id);
  const n = (s) => String(s || '').replace(/台/g, '臺').toLowerCase();
  const h = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
  const TODAY = window.PREVIEW_TODAY || new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const addDays = (iso, d) => new Date(Date.parse(iso) + d * 864e5).toISOString().slice(0, 10);
  const KIND = { 觀光: '觀光活動', 文化: '藝文展演', 宗教: '廟會慶典' };
  // 分享連結：網址帶上活動名稱，朋友點開就直接看到這筆活動
  const share = (q, tab) => {
    const u = new URL(location.origin + location.pathname);
    if (tab) u.searchParams.set('tab', tab);
    u.searchParams.set('q', q);
    const url = encodeURIComponent(u.href);
    return '<div class="share">' +
      `<a href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener" aria-label="分享到 Facebook">分享到 FB</a>` +
      `<a href="https://social-plugins.line.me/lineit/share?url=${url}" target="_blank" rel="noopener" aria-label="分享到 LINE">分享到 LINE</a></div>`;
  };

  let DATA = null, rows = [], shown = 0;
  const st = { tab: '', q: '', city: '', when: '', cat: '', free: false };

  // 分頁中的類別：宗教分頁把「寺廟慶典・農曆3/23」歸成「寺廟慶典」，觀光／文化的宗教活動標成來源
  const catOf = (e, tab) => {
    if (tab === '宗教') return e.k === '宗教' ? e.cat.split('・')[0] : e.k === '觀光' ? '觀光活動' : '藝文活動';
    return e.cat;
  };
  // 「全部」只放觀光與藝文活動；寺廟例行慶典數量多，只在廟會慶典分頁出現
  const inTab = (e, tab) => (tab ? e.k === tab || (tab === '宗教' && e.rel) : e.k !== '宗教');

  function range(when) {
    if (when === 'today') return [TODAY, TODAY];
    if (when === 'weekend') {
      const dow = new Date(TODAY + 'T00:00:00Z').getUTCDay(); // 0=日
      if (dow === 0) return [TODAY, TODAY];
      return [addDays(TODAY, Math.max(0, 6 - dow)), addDays(TODAY, 7 - dow)];
    }
    if (when) return [TODAY, addDays(TODAY, +when)];
    return [TODAY, '9999'];
  }

  // 關鍵字：神明別名自動展開（媽祖＝天上聖母、天后…）
  function terms(q) {
    return n(q).split(/\s+/).filter(Boolean).map((k) => {
      const g = Object.entries(DATA.gods).find(([name, alias]) => n(name) === k || alias.map(n).includes(k));
      return g ? g[1].map(n) : [k];
    });
  }

  function apply() {
    const [from, to] = range(st.when);
    const groups = terms(st.q);
    rows = DATA.items.filter((e) =>
      inTab(e, st.tab) &&
      (!st.city || e.city === st.city) &&
      (!st.cat || catOf(e, st.tab) === st.cat) &&
      (!st.free || e.free) &&
      (e.end || e.start) >= from && e.start <= to &&
      groups.every((g) => { const t = n(`${e.name} ${e.org} ${e.city} ${e.address} ${e.desc}`); return g.some((w) => t.includes(w)); }));
    rows.sort((a, b) => (a.start < TODAY ? TODAY : a.start).localeCompare(b.start < TODAY ? TODAY : b.start) ||
      (a.end || '').localeCompare(b.end || '') || a.city.localeCompare(b.city, 'zh-Hant'));
    shown = 0;
    $('list').innerHTML = '';
    more();
    const site = st.city && DATA.sites[st.city];
    $('meta').innerHTML = `共 <b>${rows.length}</b> 筆` + (st.tab ? '' : '（寺廟例行慶典請看「廟會慶典」）') +
      (site ? `｜<a href="${h(site)}" target="_blank" rel="noopener">${h(st.city)}官方觀光網站</a>` : '');
    if (!rows.length) $('list').innerHTML = '<p class="empty">沒有符合的活動，試試放寬日期或換個關鍵字。</p>';
    save();
  }

  function card(e) {
    const date = e.start === (e.end || e.start) ? e.start : `${e.start} ~ ${e.end}`;
    const now = e.start <= TODAY && e.start !== e.end ? '<span class="now">進行中</span>' : '';
    const url = safeUrl(e.url), img = safeUrl(e.image);
    const lunar = (e.cat.match(/農曆[\d/]+/) || [])[0];
    const tags = [
      `<span class="tag k">${h(KIND[e.k])}</span>`,
      `<span class="tag">${h(e.city || '未標示縣市')}</span>`,
      e.k === '宗教' ? (lunar ? `<span class="tag">${h(lunar)}</span>` : '') : `<span class="tag">${h(e.cat)}</span>`,
      e.free ? '<span class="tag free">免費</span>' : '',
      e.address ? `<span class="tag" title="${h(e.address)}">📍 ${h(e.address)}</span>` : '',
      e.org && e.org !== e.cat && e.k !== '宗教' ? `<span class="tag" title="${h(e.org)}">🏛 ${h(e.org)}</span>` : '',
    ].join('');
    const title = e.k === '宗教' && e.org ? `${e.org}・${e.name}` : e.name;
    const name = url ? `<a href="${h(url)}" target="_blank" rel="noopener">${h(title)}</a>` : h(title);
    const desc = e.k === '宗教' ? '' : e.desc;
    return `<article class="ev" data-k="${h(e.k)}">${img ? `<img loading="lazy" src="${h(img)}" alt="" referrerpolicy="no-referrer">` : ''}` +
      `<div class="body"><div class="d">${h(date)}${now}</div><h2>${name}</h2><div class="tags">${tags}</div>` +
      (desc ? `<p>${h(desc)}</p>` + (desc.length > 60 ? '<div class="hint">點一下看完整說明</div>' : '') : '') +
      share(title, e.k === '宗教' ? '宗教' : '') + '</div></article>';
  }

  function more() {
    const next = rows.slice(shown, shown + PAGE);
    $('list').insertAdjacentHTML('beforeend', next.map(card).join(''));
    shown += next.length;
    $('more').hidden = shown >= rows.length;
    $('more').textContent = `顯示更多（還有 ${rows.length - shown} 筆）`;
  }

  function fillCats() {
    const sel = $('cat');
    sel.hidden = !st.tab;
    const counts = {};
    DATA.items.filter((e) => inTab(e, st.tab)).forEach((e) => { const c = catOf(e, st.tab); counts[c] = (counts[c] || 0) + 1; });
    const label = st.tab === '觀光' ? '全部發布單位' : '全部類別';
    sel.innerHTML = `<option value="">${label}</option>` +
      Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, k]) => `<option value="${h(c)}">${h(c)}（${k}）</option>`).join('');
    if (!counts[st.cat]) st.cat = '';
    sel.value = st.cat;
  }

  function setTab(tab) {
    st.tab = tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    fillCats();
  }

  // 篩選條件寫進網址，方便分享
  function save() {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(st)) if (v) p.set(k, v === true ? '1' : v);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }
  function load() {
    const p = new URLSearchParams(location.search);
    st.tab = KIND[p.get('tab')] ? p.get('tab') : '';
    st.q = p.get('q') || '';
    st.city = DATA.sites[n(p.get('city'))] ? n(p.get('city')) : '';
    st.when = ['today', 'weekend', '7', '30'].includes(p.get('when')) ? p.get('when') : '';
    st.cat = p.get('cat') || '';
    st.free = p.get('free') === '1';
  }

  function init(data) {
    DATA = data;
    load();
    const cityCount = {};
    DATA.items.forEach((e) => { cityCount[e.city] = (cityCount[e.city] || 0) + 1; });
    Object.keys(DATA.sites).forEach((c) => $('city').add(new Option(`${c} ${cityCount[c] || 0}`, c)));
    $('q').value = st.q; $('city').value = st.city; $('when').value = st.when; $('free').checked = st.free;
    setTab(st.tab);

    let timer;
    $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { st.q = $('q').value.trim(); apply(); }, 150); });
    $('city').addEventListener('change', () => { st.city = $('city').value; apply(); });
    $('when').addEventListener('change', () => { st.when = $('when').value; apply(); });
    $('cat').addEventListener('change', () => { st.cat = $('cat').value; apply(); });
    $('free').addEventListener('change', () => { st.free = $('free').checked; apply(); });
    $('more').addEventListener('click', more);
    $('list').addEventListener('click', (ev) => { if (ev.target.closest('a')) return; const c = ev.target.closest('.ev'); if (c) c.classList.toggle('open'); });
    $('list').addEventListener('error', (ev) => { if (ev.target.tagName === 'IMG') ev.target.remove(); }, true);
    $('tabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { setTab(b.dataset.tab); apply(); } });

    const u = DATA.updated;
    $('sources').innerHTML = `資料來源：<a href="https://data.gov.tw/dataset/7778" target="_blank" rel="noopener">交通部觀光署 觀光資訊資料庫</a>（更新 ${h(u.tour)}）、` +
      `<a href="https://cloud.culture.tw/" target="_blank" rel="noopener">文化部 文化藝術活動</a>（更新 ${h(u.culture)}）、` +
      `<a href="https://data.gov.tw/dataset/8209" target="_blank" rel="noopener">內政部 全國宗教資訊網 慶(祭)典</a>（${u.festival ? '下載 ' + h(u.festival) : '本次未取得'}）。` +
      `依<a href="https://data.gov.tw/license" target="_blank" rel="noopener">政府資料開放授權條款－第 1 版</a>使用。本站資料產生於 ${h(DATA.generated.slice(0, 10))}。`;
    $('sites').innerHTML = Object.entries(DATA.sites).map(([c, url]) => `<a href="${h(url)}" target="_blank" rel="noopener">${h(c)}</a>`).join('');
    apply();
  }

  if (window.PREVIEW_DATA) return init(window.PREVIEW_DATA);
  fetch('/data.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => { $('meta').textContent = '資料載入失敗，請稍後重新整理。'; });
})();
