(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const n = (s) => String(s || '').replace(/台/g, '臺').toLowerCase();
  const h = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
  const money = (v) => v.toLocaleString('zh-TW');
  const telHref = (t) => 'tel:' + t.replace(/[^\d+#]/g, '').replace('#', ',');
  // 分享連結：網址帶上民宿名稱，朋友點開就直接看到這家
  const shareUrl = (name) => { const u = new URL(location.origin + location.pathname); u.searchParams.set('q', name); return encodeURIComponent(u.href); };
  let DATA = null;
  const st = { t: '', q: '', city: '' };

  function card(e) {
    if (e.missing) return `<article class="ev" data-t="${h(e.theme)}"><div class="body"><div class="d">${h(e.theme)}</div><h2>${h(e.name)}</h2><p>目前查不到這家民宿的官方登記資料。</p></div></article>`;
    const img = safeUrl(e.img), web = safeUrl(e.web);
    const map = e.lat && e.lon
      ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lon}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address || e.name)}`;
    const nav = `https://www.google.com/maps/dir/?api=1&destination=${e.lat && e.lon ? `${e.lat},${e.lon}` : encodeURIComponent(e.address || e.name)}`;
    const tags = [
      `<span class="tag k">${h(e.theme)}</span>`,
      `<span class="tag">${h(e.city)}${h(e.town || '')}</span>`,
      e.low ? `<span class="tag">💰 ${money(e.low)}${e.high && e.high !== e.low ? ` ~ ${money(e.high)}` : ''} 元/晚</span>` : '',
      e.rooms ? `<span class="tag">🛏 ${e.rooms} 間房</span>` : '',
      ...(e.svc || []).slice(0, 6).map((s) => `<span class="tag">${h(s)}</span>`),
    ].join('');
    const tels = (e.tel || []).map((t) => `<a href="${h(telHref(t))}">${h(t)}</a>`).join('、');
    const info = `<div class="info">` +
      (e.address ? `<div>📍 <a href="${h(map)}" target="_blank" rel="noopener">${h(e.address)}</a></div>` : '') +
      (tels ? `<div>📞 ${tels}</div>` : '') + `</div>`;
    const desc = e.desc ? `<p title="點一下看完整介紹">${h(e.desc)}</p>` + (e.desc.length > 60 ? '<div class="hint">點介紹看全文</div>' : '') : '';
    const acts = `<div class="acts"><a href="${h(nav)}" target="_blank" rel="noopener">🧭 導航</a>` +
      (web ? `<a href="${h(web)}" target="_blank" rel="noopener">🌐 官網</a>` : '') +
      `<a href="https://www.google.com/search?q=${encodeURIComponent(e.name + ' ' + (e.city || ''))}" target="_blank" rel="noopener">🔎 搜尋評價</a>` +
      `<a class="fb" href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl(e.name)}" target="_blank" rel="noopener">分享到 FB</a>` +
      `<a class="line" href="https://social-plugins.line.me/lineit/share?url=${shareUrl(e.name)}" target="_blank" rel="noopener">分享到 LINE</a></div>`;
    const title = web ? `<a href="${h(web)}" target="_blank" rel="noopener">${h(e.name)}</a>` : h(e.name);
    return `<article class="ev" data-t="${h(e.theme)}">${img ? `<img loading="lazy" src="${h(img)}" alt="" referrerpolicy="no-referrer">` : ''}` +
      `<div class="body"><h2>${title}</h2><div class="tags">${tags}</div>${info}${desc}${acts}` +
      (e.license ? `<div class="hint" style="color:var(--mute)">登記證：${h(e.license)}</div>` : '') + `</div></article>`;
  }

  function apply() {
    const words = n(st.q).split(/\s+/).filter(Boolean);
    const rows = DATA.items.filter((e) => (!st.t || e.theme === st.t) && (!st.city || e.city === st.city) &&
      words.every((w) => n(`${e.name} ${e.alt || ''} ${e.theme} ${e.address || e.city || ''} ${(e.svc || []).join(' ')} ${e.desc || ''}`).includes(w)));
    $('list').innerHTML = rows.length ? rows.map(card).join('') : '<p class="empty">沒有符合的民宿，試試換個關鍵字或縣市。</p>';
    $('meta').innerHTML = `共 <b>${rows.length}</b> 家` + (st.t ? `｜${h(st.t)}：${h(DATA.themes[st.t])}` : '');
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(st)) if (v) p.set(k, v);
    history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
  }

  function setTab(t) {
    st.t = t;
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  }

  function init(d) {
    DATA = d;
    const p = new URLSearchParams(location.search);
    const themes = Object.keys(d.themes);
    $('tabs').innerHTML = `<button role="tab" data-t="">全部</button>` + themes.map((t) => `<button role="tab" data-t="${h(t)}">${h(t)}</button>`).join('');
    const cc = {};
    d.items.forEach((e) => { if (e.city) cc[e.city] = (cc[e.city] || 0) + 1; });
    Object.entries(cc).sort((a, b) => b[1] - a[1]).forEach(([c, k]) => $('city').add(new Option(`${c} ${k}`, c)));
    st.t = themes.includes(p.get('t')) ? p.get('t') : '';
    st.city = cc[n(p.get('city'))] ? n(p.get('city')) : '';
    st.q = p.get('q') || '';
    $('q').value = st.q; $('city').value = st.city;
    setTab(st.t);
    $('intro').textContent = d.note || '';
    $('src').innerHTML = `資料來源：交通部觀光署「好客民宿金質獎」得獎名單；地址、電話、房價與介紹取自觀光署旅宿開放資料，每天自動更新（${h(d.updated)}）。房價與服務以民宿公告為準，出發前請先電話確認。`;

    let timer;
    $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { st.q = $('q').value.trim(); apply(); }, 150); });
    $('city').addEventListener('change', () => { st.city = $('city').value; apply(); });
    $('tabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { setTab(b.dataset.t); apply(); } });
    $('list').addEventListener('click', (ev) => {
      if (ev.target.closest('a')) return;
      const p = ev.target.closest('.ev p');
      if (p) p.closest('.ev').classList.toggle('open');
    });
    // 照片連不上就隱藏，避免出現破圖
    $('list').addEventListener('error', (ev) => { if (ev.target.tagName === 'IMG') ev.target.remove(); }, true);
    apply();
  }

  fetch('data.json').then((r) => r.json()).then(init).catch(() => { $('meta').textContent = '資料載入失敗，請重新整理。'; });
})();
