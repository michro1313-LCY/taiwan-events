// 本站查詢工具導覽：讀 /tools.json 畫出每個查詢頁的卡片。
// 新增查詢頁時，只要在 tools.json 加一筆，並在新頁面放 <nav class="hub" id="hub"></nav> 與這支程式。
(() => {
  'use strict';
  // 社群連結：改這裡，所有頁面一起更新
  const SOCIAL = [{ name: 'Facebook', label: '追蹤我的 Facebook', url: 'https://www.facebook.com/linchenyin.lin' }];
  const foot = document.querySelector('.foot-in');
  if (foot) {
    const p = document.createElement('p');
    p.className = 'social';
    SOCIAL.forEach((s) => {
      const a = document.createElement('a');
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'fb-follow'; a.textContent = s.label;
      p.appendChild(a);
    });
    foot.prepend(p);
  }
  const el = document.getElementById('hub');
  if (!el) return;
  const h = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (p) => (p.endsWith('/') ? p : p.replace(/\/index\.html$/, '/'));
  const here = norm(location.pathname);
  fetch('/tools.json').then((r) => r.json()).then((tools) => {
    if (!Array.isArray(tools) || tools.length < 2) return; // 只有一個查詢時不顯示
    el.innerHTML = '<div class="hub-in"><span class="hub-t">本站查詢工具</span>' + tools
      .filter((t) => /^\/[\w\-/]*$/.test(t.path || ''))
      .map((t) => `<a class="hub-c" href="${h(t.path)}"${norm(t.path) === here ? ' aria-current="page"' : ''}>` +
        `<span class="hub-i">${h(t.icon)}</span><span><b>${h(t.title)}</b><small>${h(t.desc)}</small></span></a>`)
      .join('') + SOCIAL.map((s) => `<a class="hub-c hub-fb" href="${h(s.url)}" target="_blank" rel="noopener"><span class="hub-i fb-logo" aria-hidden="true">f</span><span><b>${h(s.label)}</b><small>旅遊攻略與新功能都在這裡發布</small></span></a>`).join('') + '</div>';
  }).catch(() => {});
})();
