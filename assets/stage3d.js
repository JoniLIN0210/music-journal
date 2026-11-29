/* 主页的滚动动效（第一部分“歌”），只用浏览器自带的 3D 变换，不引入外部库。
   参考 premotio 这类动效网站的做法：
   - 全局平滑滚动：滚轮的每一下都被缓动成连续的滚动（只在电脑上，触屏保留系统自带的惯性）。
   - 一屏一个场景：场景固定在屏幕上，用一长段滚动距离来“播放”它，画面里只放这一件事。
   1. 平滑滚动。
   3. mountTunnel：第三部分的时间隧道，滚动时穿过每一年喜欢上的歌。
   0. mountHero：首屏的封面墙，从深处飞来，滚动时推进到第一名。
   2. mountCrate：唱片箱场景。滚轮一格翻一张；停下来，黑胶自己从封套里滑出来转。也可以拖动、点、用 ← →。
   系统开了“减少动态效果”时，平滑滚动关闭，场景直接停在最终状态。 */
(() => {
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const inout = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const damp = (k, dt) => 1 - Math.pow(1 - k, dt / 16.67);       // 与帧率无关的缓动系数
  const docTop = el => el.getBoundingClientRect().top + scrollY;

  /* ---------- 1. 平滑滚动 ---------- */
  let goTo = y => scrollTo({ top: y, behavior: REDUCE ? 'auto' : 'smooth' });
  if (!REDUCE && FINE) {
    let target = scrollY, cur = scrollY, anim = false, last = 0;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const step = now => {
      const dt = Math.min(50, now - (last || now)); last = now;
      cur += (target - cur) * damp(.085, dt);
      if (Math.abs(target - cur) < .4) { cur = target; anim = false; }
      scrollTo(0, cur);
      if (anim) requestAnimationFrame(step); else last = 0;
    };
    const start = () => { if (!anim) { anim = true; cur = scrollY; requestAnimationFrame(step); } };
    addEventListener('wheel', e => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.documentElement.classList.contains('ln-open') || e.target.closest('.ln, .cardv, [data-native-scroll]')) return;
      e.preventDefault();
      if (!anim) target = scrollY;
      target = clamp(target + (e.deltaMode === 1 ? e.deltaY * 36 : e.deltaY), 0, max()); start();
    }, { passive: false });
    // 拖滚动条、按键盘、点锚点时，以系统滚动为准
    addEventListener('scroll', () => { if (!anim) target = cur = scrollY; }, { passive: true });
    goTo = y => { target = clamp(y, 0, max()); start(); };
  }
  window.mjScrollTo = y => goTo(y);

  // 只在场景出现在屏幕上时才跑每帧的计算
  const loop = (el, frame) => {
    let on = false, ticking = false, last = 0;
    const tick = now => { const dt = Math.min(50, now - (last || now)); last = now; const busy = frame(dt);
      if (on && busy) requestAnimationFrame(tick); else { ticking = false; last = 0; } };
    const kick = () => { if (!ticking && on) { ticking = true; requestAnimationFrame(tick); } };
    new IntersectionObserver(es => { on = es[0].isIntersecting; kick(); }, { rootMargin: '100px 0px' }).observe(el);
    addEventListener('scroll', kick, { passive: true });
    return kick;
  };


  /* ---------- 0. 首屏：封面墙 ----------
     入场：几百张封面从很远的深处迎面飞来，旋转着落成一整面墙（按播放排名，越靠前离中心越近）。
     往下滚：镜头朝墙推进，封面向四周炸开、带着不同的深度从身边掠过；大数字迎面放大穿过镜头；
     最后正中间第一名的封面放大到铺满整屏。 */
  window.mountHero = ({ el, pics, small, mid, big, onStart }) => {
    const space = el.querySelector('.hx-space'), shade = el.querySelector('.hx-shade'), title = el.querySelector('.hx-title'),
      focus = el.querySelector('.hx-focus'), hint = el.querySelector('.hx-hint');
    const PERS = 1000;
    const rnd = (i, k) => { const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return a - Math.floor(a); };
    let items = [], els = [], S = 120, cell = 128, zEnd = 900;
    const build = () => {
      const W = innerWidth, H = innerHeight, narrow = W < 720;
      S = narrow ? Math.max(64, W / 5.2) : clamp(W / 12, 96, 168); cell = S * 1.07;
      let cols = Math.ceil(W / cell) + 3, rows = Math.ceil(H / cell) + 3; cols += 1 - cols % 2; rows += 1 - rows % 2;
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = (c - (cols - 1) / 2) * cell, y = (r - (rows - 1) / 2) * cell; cells.push({ x, y, d: Math.hypot(x, y * 1.15) }); }
      cells.sort((a, b) => a.d - b.d);
      items = cells.map((c, i) => ({ ...c, i, pic: pics[i % pics.length],
        jz: i ? -900 + rnd(i, 3) * 1500 : 0,                       // 推进时每张封面各自的深度
        z0: -2600 - rnd(i, 4) * 6000,                              // 入场时从多深的地方飞来
        sp: (rnd(i, 5) - .5) * 1.2,                                // 入场时的旋转
        delay: rnd(i, 6) * .75 + Math.min(1, c.d / Math.max(W, H)) * .55 }));
      // 推进到第一名铺满整屏需要的镜头位置
      const need = Math.max(W, H) / S * 1.04;
      zEnd = PERS - PERS / need;
      // 浏览器按元素本身的尺寸栅格化 3D 图层，放大后会糊：
      // 正中间那张按“铺满整屏”的尺寸排版再缩小；离中心最近的一圈按两倍尺寸排版。
      items.forEach((t, i) => { t.sz = i === 0 ? S * need : i < 25 ? S * 2 : S; t.f = S / t.sz; t.sc = t.f === 1 ? '' : ` scale(${t.f.toFixed(5)})`; });
      space.innerHTML = items.map((t, i) => `<img class="hx-c" src="${i === 0 ? big(t.pic) : i < 25 ? mid(t.pic) : small(t.pic)}" alt="" decoding="async" draggable="false" data-k="${i}" style="width:${t.sz.toFixed(1)}px;height:${t.sz.toFixed(1)}px;left:${(-t.sz / 2).toFixed(1)}px;top:${(-t.sz / 2).toFixed(1)}px">`).join('');
      els = [...space.children];
      // 加载失败的封面换成另一张，不露出破图
      els.forEach((e, i) => e.addEventListener('error', () => { const alt = pics[(i * 7 + 3) % pics.length]; if (e.dataset.alt !== alt) { e.dataset.alt = alt; e.src = small(alt); } else e.style.background = '#1a1a1a'; }, { once: false }));
      if (REDUCE) items.forEach((t, i) => { els[i].style.transform = `translate3d(${t.x}px,${t.y}px,0)${t.sc}`; els[i].style.opacity = 1; });
    };
    build();
    if (!pics.length) return;
    if (REDUCE) { onStart && onStart(); return; }

    let t0 = 0, sp = 0, mx = 0, my = 0, tmx = 0, tmy = 0, introDone = false;
    const len = () => Math.max(1, el.offsetHeight - innerHeight);
    const frame = dt => {
      if (!t0) return false;
      const t = (performance.now() - t0) / 1000;
      const p = clamp((scrollY - el.offsetTop) / len(), 0, 1);
      sp += (p - sp) * damp(.16, dt); if (Math.abs(p - sp) < .0004) sp = p;
      mx += (tmx - mx) * damp(.05, dt); my += (tmy - my) * damp(.05, dt);
      // 镜头：先慢后快地推进
      const zp = inout(clamp(sp / .92, 0, 1)), cam = zp * zEnd, ex = ease(clamp(sp / .55, 0, 1));
      const swirl = (1 - ease(clamp(t / 2.6, 0, 1))) * -14;
      space.style.transform = `translateZ(${cam.toFixed(1)}px) rotateX(${(my * 6 * (1 - zp)).toFixed(2)}deg) rotateY(${(mx * -8 * (1 - zp)).toFixed(2)}deg) rotateZ(${(swirl + sp * 6).toFixed(2)}deg)`;
      let busy = false;
      items.forEach((it, i) => {
        const k = clamp((t - it.delay) / 1.7, 0, 1), e = 1 - Math.pow(1 - k, 4);
        if (k < 1) busy = true;
        const z = lerp(it.z0, 0, e) + it.jz * ex, zz = z + cam;
        // 贴到镜头上的封面淡出，避免整屏糊满
        let o = clamp(k * 2.4, 0, 1);
        if (i) { if (zz > PERS - 40) o = 0; else if (zz > PERS * .7) o *= 1 - (zz - PERS * .7) / (PERS * .3 - 40); }
        if (it.o !== o) { els[i].style.opacity = o.toFixed(3); if ((it.o > 0) !== (o > 0)) els[i].style.visibility = o > 0 ? '' : 'hidden'; it.o = o; }
        if (o > 0) els[i].style.transform = `translate3d(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px,${z.toFixed(1)}px) rotateZ(${(it.sp * (1 - e) * 180).toFixed(1)}deg)${it.sc}`;
      });
      if (!busy && !introDone) introDone = true;
      // 暗角：推进时打开，看见封面原色
      shade.style.opacity = (1 - ease(clamp(sp / .35, 0, 1)) * .85).toFixed(3);
      // 大数字迎面放大、穿过镜头
      const tp = clamp(sp / .3, 0, 1);
      title.style.transform = `scale(${(1 + Math.pow(tp, 1.6) * 5).toFixed(3)})`;
      title.style.opacity = (1 - clamp((tp - .35) / .55, 0, 1)).toFixed(3);
      hint.style.opacity = (.6 * (1 - clamp(sp * 12, 0, 1))).toFixed(3);
      const fo = clamp((sp - .8) / .14, 0, 1);
      focus.style.opacity = fo.toFixed(3); focus.style.transform = `translate3d(0,${((1 - fo) * 30).toFixed(1)}px,0)`;
      return busy || sp !== p || Math.abs(tmx - mx) > .001 || Math.abs(tmy - my) > .001;
    };
    const kick = loop(el, frame);
    const begin = () => { if (!t0) { t0 = performance.now(); onStart && onStart(); kick(); } };
    const first = els[0];
    if (first.complete && first.naturalWidth) requestAnimationFrame(begin); else { first.addEventListener('load', begin, { once: true }); first.addEventListener('error', begin, { once: true }); }
    setTimeout(begin, 1200);
    let rw = innerWidth;
    addEventListener('resize', () => { if (Math.abs(innerWidth - rw) < 80) return; rw = innerWidth; build(); items.forEach(it => it.o = -1); kick(); });
    if (FINE) el.addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; kick(); });
  };

  /* ---------- 2. 唱片箱 ---------- */
  window.mountCrate = ({ el, songs, cover, info }) => {
    const n = songs.length; if (n < 3) { el.remove(); return; }
    const stage = el.querySelector('.crate-stage'), bar = el.querySelector('.crate-track i'), cnt = el.querySelector('.crate-n'), box = el.querySelector('.crate-info');
    stage.innerHTML = songs.map((s, i) => `<div class="rk" data-i="${i}"><div class="vin"><span class="spin vinyl-face"><span class="lbl" style="background-image:url('${cover(s, 160)}')"></span></span><span class="sheen"></span></div>
      <img class="slv" src="${cover(s, 600)}" alt="${(s.n || '').replace(/"/g, '')}" crossorigin="anonymous" draggable="false"></div>`).join('');
    const cards = [...stage.children], zs = [];
    // 每翻一张要滚动的距离；整段高度 = 一屏 + 翻完所有唱片的距离
    const STEP = innerWidth < 720 ? 90 : 120;
    el.style.height = `calc(100vh + ${(n - 1) * STEP}px)`;
    let top = 0, size = 300, pos = 0, active = -1, out = false, ov = 0, fan = REDUCE ? 1 : 0;
    const measure = () => { top = docTop(el); size = cards[0].getBoundingClientRect().width || 300; };
    const at = i => top + clamp(i, 0, n - 1) * STEP;
    const show = i => { active = i; cnt.textContent = `${String(i + 1).padStart(2, '0')} / ${n}`; bar.style.width = `${(i + 1) / n * 100}%`; box.innerHTML = info(songs[i], i); };
    const setOut = v => { if (v === out) return; out = v; cards.forEach((c, i) => c.classList.toggle('out', v && i === active)); el.classList.toggle('is-out', v);
      const pb = box.querySelector('[data-pull]'); if (pb) pb.textContent = v ? '收回黑胶 ◑' : '抽出黑胶 ◐'; kick(); };
    const go = i => mjScrollTo(at(Math.round(i)));

    const frame = dt => {
      const pt = clamp((scrollY - top) / STEP, 0, n - 1);
      pos += (pt - pos) * (REDUCE ? 1 : damp(.2, dt)); if (Math.abs(pt - pos) < .001) pos = pt;
      const vis = scrollY > top - innerHeight * .7;
      const ft = REDUCE || vis || fan > .5 ? 1 : 0; fan += (ft - fan) * damp(.055, dt); if (Math.abs(ft - fan) < .002) fan = ft;
      const ot = out ? 1 : 0; ov += (ot - ov) * (REDUCE ? 1 : damp(.1, dt)); if (Math.abs(ot - ov) < .002) ov = ot;
      const r = Math.round(pt); if (r !== active) { setOut(false); show(r); }   // 以滚动位置为准，不等动画追上
      const fe = inout(fan);
      cards.forEach((c, i) => {
        const d = i - pos, ad = Math.abs(d), sg = Math.sign(d), near = Math.min(ad, 1), far = Math.max(ad - 1, 0);
        if (ad > 9) { if (c.style.visibility !== 'hidden') c.style.visibility = 'hidden'; return; } if (c.style.visibility) c.style.visibility = '';
        let x = sg * (near * .62 + far * .16) * size, z = -(near * .48 + far * .035) * size, ry = -sg * near * 62;
        if (i === active) x -= size * .26 * ov;
        if (i > active) x += size * .5 * ov;
        const y = (1 - fe) * (ad * size * .02 - size * .08);           // 入场：先叠成一摞，再扇形展开
        x *= fe; ry *= fe; z = lerp(-ad * 6, z, fe);
        c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
        const zi = out && i === active ? 200 : 100 - Math.round(ad * 4); if (zs[i] !== zi) { c.style.zIndex = zi; zs[i] = zi; }
        c.style.opacity = ad > 7 ? (9 - ad) / 2 : 1;
      });
      return pos !== pt || ov !== ot || fan !== ft;
    };

    // 停下来：先对齐到最近的一张，再过一会儿让黑胶自己滑出来
    let idle = null, rest = null;
    const settle = () => {
      clearTimeout(idle); clearTimeout(rest);
      if (out && Math.abs((scrollY - top) / STEP - active) > .2) setOut(false);
      if (scrollY < top - 2 || scrollY > top + (n - 1) * STEP + 2) return;
      idle = setTimeout(() => {
        const i = Math.round((scrollY - top) / STEP);
        if (Math.abs(scrollY - at(i)) > 2) go(i);
        rest = setTimeout(() => { const k = Math.round((scrollY - top) / STEP);
          if (Math.abs(scrollY - at(k)) < 3) { if (k !== active) show(clamp(k, 0, n - 1)); setOut(true); } }, 700);
      }, 160);
    };
    addEventListener('scroll', settle, { passive: true });

    // 鼠标拖动 = 滚动；点正中那张 = 抽出/收回；点别的 = 翻到那张
    const tap = e => { const c = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest('.rk')).find(Boolean);
      if (!c) return; const i = +c.dataset.i; if (i === active) setOut(!out); else go(i); };
    let sx = null, sy0 = 0, moved = false;
    stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; sx = e.clientX; sy0 = scrollY; moved = false; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', e => { if (sx === null) return; const dx = e.clientX - sx; if (Math.abs(dx) > 6) moved = true;
      if (moved) scrollTo(0, clamp(sy0 - dx / (size * .32) * STEP, top, top + (n - 1) * STEP)); });
    stage.addEventListener('pointerup', e => { if (sx === null) return; sx = null; if (moved) settle(); else tap(e); });
    // 触屏：手指横滑翻唱片，竖滑照常滚页面，轻点同鼠标
    let tx = null, ty = null;
    stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', e => { if (tx === null) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; tx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(active + (dx < 0 ? 1 : -1) * Math.max(1, Math.round(Math.abs(dx) / 120)));
      else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) tap(t); }, { passive: true });
    // 触控板横向滑动也能翻
    let acc = 0, wt = null;
    stage.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); acc += e.deltaX;
      clearTimeout(wt); wt = setTimeout(() => { if (Math.abs(acc) > 30) go(active + Math.sign(acc) * Math.max(1, Math.round(Math.abs(acc) / 160))); acc = 0; }, 60); }, { passive: false });
    stage.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOut(!out); } });
    el.querySelector('[data-prev]').onclick = () => go(active - 1);
    el.querySelector('[data-next]').onclick = () => go(active + 1);
    el.querySelector('.crate-track').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); go((e.clientX - r.left) / r.width * n - .5); };
    box.addEventListener('click', e => { if (e.target.closest('[data-pull]')) setOut(!out); });

    measure(); show(0);
    const kick = loop(el, frame); frame(16);
    addEventListener('resize', () => { measure(); kick(); });
    addEventListener('load', () => { measure(); kick(); });
    // 页面上方的内容（比如 Top 100 展开、图片加载）会改变唱片箱的位置
    new ResizeObserver(() => { measure(); kick(); }).observe(document.body);
  };

  /* ---------- 3. 时间隧道（第三部分“这些年”）----------
     整屏变黑并钉住；往下滚，镜头沿着时间往前走，每一年喜欢上的歌从远处迎面飞过，中间是那一年的大字。
     只移动“镜头”这一层（一个 transform），封面本身不动，所以很省。 */
  window.mountTunnel = ({ el, years, card }) => {
    const Y = years.length;
    if (REDUCE || Y < 2) { el.remove(); return; }
    const narrow = innerWidth < 720, per = narrow ? 9 : 20, D = 1500, PERS = 760;     // 每一年在隧道里占的深度；PERS 与 CSS 的 perspective 一致
    const space = el.querySelector('.tn-space'), yEl = el.querySelector('.tn-y'), sEl = el.querySelector('.tn-s'), lab = el.querySelector('.tn-label'), bar = el.querySelector('.tn-bar i'), ticks = el.querySelector('.tn-ticks');
    const rnd = (i, k) => { const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return a - Math.floor(a); };
    const items = [];
    years.forEach((yr, k) => yr.songs.slice(0, per).forEach((s, j, arr) => items.push({ s, k, z: -(k * D + D * .12 + (j / Math.max(1, arr.length)) * D * .76), i: items.length })));
    space.innerHTML = items.map(t => card(t.s)).join('');
    const els = [...space.children];
    ticks.innerHTML = years.map(y => `<span>${y.y}</span>`).join('');
    el.style.height = `calc(100vh + ${Y * (narrow ? 55 : 65)}vh)`;
    let top = 0, len = 1, W = 0;
    const place = () => {
      W = Math.min(innerWidth, innerHeight * 1.7);
      items.forEach((t, n) => { const a = rnd(t.i, 1) * Math.PI * 2, r = (narrow ? .3 : .24) * W + rnd(t.i, 2) * (narrow ? .2 : .26) * W;   // 中间留空给年份大字
        t.x = Math.cos(a) * r; t.y = Math.sin(a) * r * (narrow ? 1.9 : .62);   // 竖屏把圈拉高，封面从字的上下方经过
        els[n].style.transform = `translate3d(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px,${t.z.toFixed(1)}px)`; });
    };
    const measure = () => { top = docTop(el); len = Math.max(1, el.offsetHeight - innerHeight); };
    let cam = 0, mx = 0, my = 0, tmx = 0, tmy = 0, cur = -1;
    const START = -700, END = Y * D - D * .55;
    const frame = dt => {
      const p = clamp((scrollY - top) / len, 0, 1), target = lerp(START, END, p);
      cam += (target - cam) * damp(.12, dt); if (Math.abs(target - cam) < .5) cam = target;
      mx += (tmx - mx) * damp(.06, dt); my += (tmy - my) * damp(.06, dt);
      space.style.transform = `translateZ(${cam.toFixed(1)}px) rotateX(${(my * 5).toFixed(2)}deg) rotateY(${(mx * 7).toFixed(2)}deg) rotateZ(${(cam * .006).toFixed(2)}deg)`;
      // 远处淡入；迎面飞来时一直放大到原来的好几倍，快贴到镜头时才淡出
      items.forEach((t, n) => { const d = t.z + cam, near = PERS * .62, gone = PERS * .9;
        const o = d > gone || d < -5200 ? 0 : d > near ? 1 - (d - near) / (gone - near) : d < -3400 ? (d + 5200) / 1800 : 1;
        if (t.o !== o) { const e = els[n]; e.style.opacity = o.toFixed(3); if ((t.o > 0) !== (o > 0)) e.style.visibility = o > 0 ? '' : 'hidden'; t.o = o; } });
      // 现在走到哪一年
      const k = clamp(Math.floor((cam + D * .55) / D), 0, Y - 1);
      if (k !== cur) { cur = k; const yr = years[k]; lab.classList.remove('in'); void lab.offsetWidth;
        yEl.textContent = yr.y; sEl.textContent = yr.say; lab.classList.add('in');
        [...ticks.children].forEach((t, i) => t.classList.toggle('on', i === k)); }
      bar.style.width = (p * 100).toFixed(2) + '%';
      return cam !== target || Math.abs(tmx - mx) > .001 || Math.abs(tmy - my) > .001;
    };
    place(); measure();
    const kick = loop(el, frame); frame(16);
    addEventListener('resize', () => { place(); measure(); kick(); });
    addEventListener('load', () => { measure(); kick(); });
    new ResizeObserver(() => { measure(); kick(); }).observe(document.body);
    if (FINE) el.addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; kick(); });
  };
})();
