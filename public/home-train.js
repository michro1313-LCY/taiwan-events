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
  let cur = -1, raf = 0, timer = 0, playing = !calm.matches, hover = false, visible = true;

  const pos = (i) => cars[i].offsetLeft - (view.clientWidth - cars[i].offsetWidth) / 2;
  const step = () => cars[1].offsetLeft - cars[0].offsetLeft;

  function paint() {
    const x = view.scrollLeft;
    root.style.setProperty('--p', (x / (step() * (cars.length - 1))).toFixed(4));
    root.style.setProperty('--roll', (-x * 3.8).toFixed(0) + 'deg'); // 30px 車輪滾一圈約 94px
    const i = Math.max(0, Math.min(cars.length - 1, Math.round(x / step())));
    if (i === cur) return;
    cur = i;
    cars.forEach((c, n) => c.classList.toggle('on', n === i));
    stops.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    // 主題多到一排放不下時，讓目前這一站保持在畫面內
    const line = stops[i].closest('ol'), li = stops[i].parentElement;
    line.scrollTo({ left: li.offsetLeft - line.offsetLeft - (line.clientWidth - li.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function halt() { cancelAnimationFrame(raf); raf = 0; view.classList.remove('auto'); }
  function go(i) {
    halt();
    const from = view.scrollLeft, to = pos(i), ms = Math.min(1600, 800 + Math.abs(i - cur) * 130);
    if (calm.matches) { view.scrollLeft = to; return; }
    view.classList.add('auto'); // 移動中先關掉吸附，才不會互相拉扯
    let t0 = 0;
    raf = requestAnimationFrame(function f(t) {
      t0 = t0 || t;
      const k = Math.min(1, (t - t0) / ms);
      view.scrollLeft = from + (to - from) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2);
      if (k < 1) raf = requestAnimationFrame(f); else halt();
    });
  }
  function plan(wait) {
    clearTimeout(timer);
    if (playing && !hover && visible && !document.hidden) timer = setTimeout(() => { go((cur + 1) % cars.length); plan(); }, wait || STAY);
  }
  function setPlay(on) {
    playing = on;
    play.classList.toggle('off', !on);
    play.setAttribute('aria-label', on ? '暫停自動播放' : '開始自動播放');
    plan(on ? 600 : 0);
  }

  let tick = 0;
  view.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; paint(); }); }, { passive: true });
  // 訪客自己動手後就不再自動播放
  const take = () => { halt(); if (playing) setPlay(false); };
  view.addEventListener('pointerdown', take);
  view.addEventListener('touchstart', take, { passive: true });
  view.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) take(); }, { passive: true });
  view.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { take(); go(cars.findIndex((c) => c.contains(e.target))); } });
  view.addEventListener('mouseenter', () => { hover = true; plan(); });
  view.addEventListener('mouseleave', () => { hover = false; plan(); });
  root.querySelector('.tr-line').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === play) { setPlay(!playing); return; }
    take();
    go(b.dataset.i ? +b.dataset.i : (cur + +b.dataset.go + cars.length) % cars.length);
  });
  document.addEventListener('visibilitychange', () => plan());
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; plan(); }, { threshold: 0.35 }).observe(root);
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; const i = cur; halt(); view.scrollLeft = pos(i); paint(); } });

  play.hidden = false;
  if (!calm.matches) { root.classList.add('tr-in'); setTimeout(() => root.classList.remove('tr-in'), 2000); }
  paint();
  if (playing) plan(2000 + STAY); else setPlay(false);
})();
