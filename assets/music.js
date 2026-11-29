/* 背景音乐：《Why Baby Why》（MyKey）完整版，单曲循环。音频在 assets/audio/why-baby-why.mp3。
   访客自己生成的页面（?me）不放背景音乐。
   浏览器不允许有声音的自动播放，所以第一次点击或按键时淡入；暂停后会记住，不再自动响起；
   在主页和年度报告之间切换时从原来的位置接着放。 */
(() => {
  if (window.MJ_LOCAL) return;
  const HERE = document.currentScript && document.currentScript.src;
  if (!HERE) return;
  const SONG = { t: 'Why Baby Why', by: 'MyKey', id: 509531185, mp3: new URL('audio/why-baby-why.mp3?v=2', HERE).href };
  const top = ((window.MUSIC || {}).allTime || []).find(s => s.id === SONG.id);
  const zh = top && top.pc ? `你循环最多的一首 · 放了 ${top.pc.toLocaleString('en-US')} 遍` : '你循环最多的一首';
  const VOL = .32, KEY = 'mj:music', POS = 'mj:bgm-pos';
  const a = new Audio(); a.preload = 'none'; a.volume = 0; a.loop = true;
  let fade = null, wanted = localStorage.getItem(KEY) !== 'off', start = 0;
  try { const p = JSON.parse(sessionStorage.getItem(POS)); if (p && p.t > 0) start = p.t; } catch (e) {}

  /* ---------- 控件 ---------- */
  const el = document.createElement('div'); el.className = 'bgm'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '背景音乐');
  el.innerHTML = `<button class="bgm-btn" aria-label="播放背景音乐"><span class="bgm-arm"></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>
    <div class="bgm-info"><span class="bgm-hint">点一下页面任意处，音乐会轻轻响起</span>
      <b class="bgm-t">${SONG.by} — ${SONG.t}</b><span class="bgm-zh">${zh}</span><span class="bgm-meta"><a class="bgm-src" href="https://music.163.com/#/song?id=${SONG.id}" target="_blank" rel="noopener">在网易云听 ↗</a></span></div>`;
  document.body.appendChild(el);
  const btn = el.querySelector('.bgm-btn');
  const state = on => { el.classList.toggle('on', on); btn.setAttribute('aria-label', on ? '暂停背景音乐' : '播放背景音乐'); };

  const ramp = (to, ms, done) => { clearInterval(fade); const from = a.volume, t0 = performance.now();
    fade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = from + (to - from) * k * k * (3 - 2 * k); if (k >= 1) { clearInterval(fade); done && done(); } }, 40); };
  const play = async () => {
    if (!a.src) { a.src = SONG.mp3; if (start) a.addEventListener('loadedmetadata', () => { a.currentTime = start % (a.duration || Infinity); }, { once: true }); }
    try { await a.play(); state(true); el.classList.remove('wait'); el.classList.add('heard'); ramp(VOL, 4000); return true; } catch (e) { return false; }
  };
  const pause = () => { state(false); ramp(0, 900, () => a.pause()); };

  btn.onclick = e => { e.stopPropagation();
    if (el.classList.contains('on')) { wanted = false; localStorage.setItem(KEY, 'off'); pause(); }
    else { wanted = true; localStorage.removeItem(KEY); play(); } };
  addEventListener('pagehide', () => sessionStorage.setItem(POS, JSON.stringify({ t: a.currentTime || start || 0 })));

  // 先试着直接播放；被浏览器拦下就等第一次点击或按键
  if (wanted) play().then(ok => { if (ok) return;
    el.classList.add('wait');
    const go = e => { if (el.contains(e.target)) return; ['pointerdown', 'keydown'].forEach(t => removeEventListener(t, go, true));
      el.classList.remove('wait'); if (wanted) play(); };
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, go, true)); });
})();
