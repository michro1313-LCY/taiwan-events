// 首頁主題列車：自動逐節介紹、點停靠站切換、背景與車輪跟著捲動。沒有這支程式時仍可手動左右滑。
(() => {
  'use strict';
  const root = document.getElementById('train');
  if (!root) return;
  const view = root.querySelector('.tr-scroll');
  const cars = [...root.querySelectorAll('.tr-car')];
  const stops = [...root.querySelectorAll('.tr-stops button')];
  const play = root.querySelector('.tr-play');
  if (cars.length < 2) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const STAY = 3800; // 每節停留毫秒
  const N = cars.length;

  // 循環：整列車（含車頭）前後各複製一份。畫面平常停在中間那份，開過頭就悄悄搬回中間同一節，看起來一直往前
  const track = root.querySelector('.tr-track');
  cars[N - 1].classList.add('tr-tail');
  const copy = () => [...track.children].map((n) => {
    const c = n.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('a').forEach((x) => { x.tabIndex = -1; });
    return c;
  });
  const before = copy(), after = copy();
  track.prepend(...before);
  track.append(...after);
  root.classList.add('loop');
  const all = [...track.querySelectorAll('.tr-car')]; // 三份車廂，中間那份是 N 到 2N-1

  let cur = -1, at = N, raf = 0, timer = 0, playing = !calm.matches, hover = false, visible = true, touching = false;
  let lap = 0, moved = 0; // lap：一整列的長度；moved：搬回中間時累計的距離，讓背景與車輪不跳動
  let spots = [];

  function measure() {
    spots = all.map((c) => c.offsetLeft - (view.clientWidth - c.offsetWidth) / 2);
    lap = spots[N] - spots[0];
  }
  function paint() {
    const x = view.scrollLeft, run = x + moved - spots[N];
    const drift = (k) => (-(((run * k) % 1200) + 1200) % 1200).toFixed(1) + 'px'; // 背景圖每 1200px 重複
    root.style.setProperty('--hill', drift(0.027));
    root.style.setProperty('--sea', drift(0.05));
    root.style.setProperty('--near', drift(0.12));
    root.style.setProperty('--roll', (-run * 3.8).toFixed(0) + 'deg'); // 30px 車輪滾一圈約 94px
    at = spots.reduce((m, s, n) => (Math.abs(s - x) < Math.abs(spots[m] - x) ? n : m), 0);
    const i = at % N;
    if (i === cur) return;
    cur = i;
    all.forEach((c, n) => c.classList.toggle('on', n % N === i)); // 三份同步，搬動時窗景動畫才不會重來
    stops.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    // 主題多到一排放不下時，讓目前這一站保持在畫面內
    const line = stops[i].closest('ol'), li = stops[i].parentElement;
    line.scrollTo({ left: li.offsetLeft - line.offsetLeft - (line.clientWidth - li.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function recentre() {
    if (raf || touching) return;
    paint();
    const d = at < N ? lap : at >= 2 * N ? -lap : 0;
    if (!d) return;
    moved -= d;
    view.scrollLeft += d;
    paint();
  }
  function halt() { cancelAnimationFrame(raf); raf = 0; view.classList.remove('auto'); }
  function go(n) { // n：三份車廂裡的第幾節
    halt();
    const from = view.scrollLeft, to = spots[n], ms = Math.min(1700, 700 + Math.abs(to - from) * 0.35);
    if (calm.matches) { view.scrollLeft = to; recentre(); return; }
    view.classList.add('auto'); // 移動中先關掉吸附，才不會互相拉扯
    let t0 = 0;
    raf = requestAnimationFrame(function f(t) {
      t0 = t0 || t;
      const k = Math.min(1, (t - t0) / ms);
      view.scrollLeft = from + (to - from) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2);
      if (k < 1) raf = requestAnimationFrame(f); else { halt(); recentre(); }
    });
  }
  // 停在車頭（介於兩節之間）時，往前往後都先到最近的那一節
  const next = (d) => { halt(); recentre(); const off = view.scrollLeft - spots[at]; go(off * d < -40 ? at : at + d); };
  const pick = (i) => { halt(); recentre(); go([i, i + N, i + 2 * N].reduce((m, n) => (Math.abs(n - at) < Math.abs(m - at) ? n : m))); }; // 走最近的方向
  function plan(wait) {
    clearTimeout(timer);
    if (playing && !hover && visible && !document.hidden) timer = setTimeout(() => { next(1); plan(); }, wait || STAY);
  }
  function setPlay(on) {
    playing = on;
    play.classList.toggle('off', !on);
    play.setAttribute('aria-label', on ? '暫停自動播放' : '開始自動播放');
    plan(on ? 600 : 0);
  }

  let tick = 0, rest = 0;
  view.addEventListener('scroll', () => {
    if (!tick) tick = requestAnimationFrame(() => { tick = 0; paint(); });
    clearTimeout(rest);
    rest = setTimeout(recentre, 160); // 等手滑的慣性停了才搬
  }, { passive: true });
  view.addEventListener('touchstart', () => { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((t) => view.addEventListener(t, (e) => { touching = e.touches.length > 0; clearTimeout(rest); rest = setTimeout(recentre, 160); }, { passive: true }));
  // 訪客自己動手後就不再自動播放
  const take = () => { halt(); if (playing) setPlay(false); };
  view.addEventListener('pointerdown', take);
  view.addEventListener('touchstart', take, { passive: true });
  view.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) take(); }, { passive: true });
  view.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { take(); go(all.findIndex((c) => c.contains(e.target))); } });
  view.addEventListener('mouseenter', () => { hover = true; plan(); });
  view.addEventListener('mouseleave', () => { hover = false; plan(); });
  root.querySelector('.tr-line').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === play) { setPlay(!playing); return; }
    take();
    if (b.dataset.i) pick(+b.dataset.i); else next(+b.dataset.go);
  });
  document.addEventListener('visibilitychange', () => plan());
  new IntersectionObserver(([e]) => { if (e.isIntersecting !== visible) { visible = !visible; plan(); } }, { threshold: 0.35 }).observe(root);
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; const i = cur; halt(); measure(); view.scrollLeft = spots[N + i]; paint(); } });

  play.hidden = false;
  if (!calm.matches) { root.classList.add('tr-in'); setTimeout(() => root.classList.remove('tr-in'), 2000); }
  measure();
  // 螢幕窄到看不見車頭時，先讓車頭進站亮相，再開到第一節
  const loco = all[N].previousElementSibling;
  const nose = loco.offsetLeft - (view.clientWidth - loco.offsetWidth) / 2;
  const intro = playing && loco.offsetLeft < spots[N];
  view.scrollLeft = intro ? nose : spots[N];
  paint();
  if (playing) plan(intro ? 2500 : 2000 + STAY); else setPlay(false);
})();
