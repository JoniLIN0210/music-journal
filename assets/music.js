/* 背景音乐：你播放次数最多的那首（数据里的 allTime[0]，现在是《Why Baby Why》），单曲循环。
   音源都是官方的，不转存音频：
   1. 网易云官方外链（完整版；部分地区 / 部分版权歌曲放不了）；
   2. 放不了时改用 Apple Music 官方 30 秒试听片段，循环播放（附 Apple Music 链接）；
   3. 都放不了时，放勃拉姆斯《第三交响曲》（Musopen，CC0，Wikimedia Commons）。
   访客自己生成的页面（?me）不放背景音乐。
   浏览器不允许有声音的自动播放，所以第一次点击或按键时淡入；暂停后会记住，不再自动响起；
   在主页和年度报告之间切换时从原来的位置接着放。 */
(() => {
  if (window.MJ_LOCAL) return;
  const C = 'https://upload.wikimedia.org/wikipedia/commons/';
  // Wikimedia 文件名里的空格要写成下划线
  const T = (path, name) => { const f = encodeURIComponent(name.replace(/ /g, '_')); return { ogg: `${C}${path}/${f}`, mp3: `${C}transcoded/${path}/${f}/${f}.mp3` }; };
  const TOP = ((window.MUSIC || {}).allTime || [])[0];
  // Apple Music 官方试听片段（iTunes Search API 查到的 previewUrl）
  const PREVIEW = { 509531185: { mp3: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ea/eb/ea/eaebea88-7ed7-78ae-fc82-9feb9747285e/mzaf_14644975225776326738.plus.aac.p.m4a',
    page: 'https://music.apple.com/hk/album/why-baby-why/1498499581?i=1498499869' } };
  const topInfo = TOP ? { top: true, t: TOP.n, by: TOP.a.join(' / '), zh: `你循环最多的一首${TOP.pc ? ` · 放了 ${TOP.pc.toLocaleString('en-US')} 遍` : ''}` } : null;
  const LIST = [
    ...(TOP ? [{ ...topInfo, mp3: `https://music.163.com/song/media/outer/url?id=${TOP.id}.mp3`, page: `https://music.163.com/#/song?id=${TOP.id}`, src: '网易云音乐 ↗' }] : []),
    ...(TOP && PREVIEW[TOP.id] ? [{ ...topInfo, ...PREVIEW[TOP.id], zh: topInfo.zh + ' · 试听片段', src: 'Apple Music ↗' }] : []),
    { t: 'Symphony No. 3 · III. Poco allegretto', zh: '勃拉姆斯 · 第三交响曲 · 第三乐章', note: '在你喜欢的音乐里', ...T('b/b9', 'Brahms, Symphony No. 3 in F Major, Op. 90 - III. Poco allegretto.ogg'),
      page: 'https://commons.wikimedia.org/wiki/File:Brahms,_Symphony_No._3_in_F_Major,_Op._90_-_III._Poco_allegretto.ogg' },
    { t: 'Symphony No. 3 · II. Andante', zh: '勃拉姆斯 · 第三交响曲 · 第二乐章', note: '同一部交响曲的慢板', ...T('2/2a', 'Brahms, Symphony No. 3 in F Major, Op. 90 - II. Andante.ogg'),
      page: 'https://commons.wikimedia.org/wiki/File:Brahms,_Symphony_No._3_in_F_Major,_Op._90_-_II._Andante.ogg' }
  ];
  const VOL = .32, KEY = 'mj:music', POS = 'mj:music-pos';
  const a = new Audio(); a.preload = 'none'; a.volume = 0;
  const canMp3 = !!a.canPlayType('audio/mpeg');
  let i = 0, fade = null, wanted = localStorage.getItem(KEY) !== 'off';
  try { const p = JSON.parse(sessionStorage.getItem(POS)); if (p && LIST[p.i]) { i = p.i; a.dataset.start = p.t || 0; } } catch (e) {}

  /* ---------- 控件 ---------- */
  const el = document.createElement('div'); el.className = 'bgm'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '背景音乐');
  el.innerHTML = `<button class="bgm-btn" aria-label="播放背景音乐"><span class="bgm-arm"></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>
    <div class="bgm-info"><span class="bgm-hint">点一下页面任意处，音乐会轻轻响起</span>
      <b class="bgm-t"></b><span class="bgm-zh"></span><span class="bgm-meta"><button class="bgm-next">下一首 →</button><a class="bgm-src" target="_blank" rel="noopener">Musopen · CC0 ↗</a></span></div>`;
  document.body.appendChild(el);
  const btn = el.querySelector('.bgm-btn');
  const show = () => { const s = LIST[i]; el.querySelector('.bgm-t').textContent = `${s.by || 'Brahms'} — ${s.t}`; el.querySelector('.bgm-zh').textContent = s.note ? `${s.zh} · ${s.note}` : s.zh;
    const src = el.querySelector('.bgm-src'); src.href = s.page; src.textContent = s.src || 'Musopen · CC0 ↗'; };
  const state = on => { el.classList.toggle('on', on); btn.setAttribute('aria-label', on ? '暂停背景音乐' : '播放背景音乐'); };
  show();

  const ramp = (to, ms, done) => { clearInterval(fade); const from = a.volume, t0 = performance.now();
    fade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = from + (to - from) * k * k * (3 - 2 * k); if (k >= 1) { clearInterval(fade); done && done(); } }, 40); };
  const load = () => { const s = LIST[i]; if (a.dataset.idx != i) { a.src = canMp3 || !s.ogg ? s.mp3 : s.ogg; a.dataset.idx = i; } };
  const play = async () => {
    load();
    if (a.dataset.start) { const t = +a.dataset.start; delete a.dataset.start; a.addEventListener('loadedmetadata', () => { a.currentTime = t; }, { once: true }); }
    try { await a.play(); state(true); el.classList.remove('wait'); el.classList.add('heard'); ramp(VOL, 4000); return true; } catch (e) { return false; }
  };
  const pause = () => { state(false); ramp(0, 900, () => a.pause()); };

  btn.onclick = e => { e.stopPropagation();
    if (el.classList.contains('on')) { wanted = false; localStorage.setItem(KEY, 'off'); pause(); }
    else { wanted = true; localStorage.removeItem(KEY); play(); } };
  el.querySelector('.bgm-next').onclick = e => { e.stopPropagation(); i = (i + 1) % LIST.length; show(); a.dataset.idx = ''; if (el.classList.contains('on')) { a.volume = 0; play(); } };
  // 第一名那首单曲循环；勃拉姆斯两首轮流
  a.addEventListener('ended', () => { if (!LIST[i].top) { do { i = (i + 1) % LIST.length; } while (LIST[i].top); show(); a.dataset.idx = ''; }
    a.currentTime = 0; a.volume = LIST[i].top ? VOL : 0; play(); });
  // 出错：维基的 mp3 转码失败就换 ogg；网易云外链放不了就跳到下一首
  a.addEventListener('error', () => { const s = LIST[i]; if (!a.src) return; if (s.ogg && a.src.endsWith('.mp3')) { a.src = s.ogg; play(); return; }
    s.bad = true; const n = LIST.findIndex((x, k) => k > i && !x.bad); if (n < 0) return;
    i = n; show(); a.dataset.idx = ''; if (el.classList.contains('on') || wanted) play(); });
  addEventListener('pagehide', () => sessionStorage.setItem(POS, JSON.stringify({ i, t: a.currentTime || +a.dataset.start || 0 })));

  // 先试着直接播放；被浏览器拦下就等第一次点击或按键
  if (wanted) play().then(ok => { if (ok) return;
    el.classList.add('wait');
    const go = e => { if (el.contains(e.target)) return; ['pointerdown', 'keydown'].forEach(t => removeEventListener(t, go, true));
      el.classList.remove('wait'); if (wanted) play(); };
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, go, true)); });
})();
