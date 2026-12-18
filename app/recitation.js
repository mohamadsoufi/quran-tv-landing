'use strict';

// MP3Quran pairs each complete recording with millisecond offsets for its ayat.
const {openRecitation, selectPassage} = (() => {
  const panel = $('#player'), reciter = $('#reciter'), status = $('#trackStatus');
  const first = $('#rangeStart'), last = $('#rangeEnd'), repeats = $('#repeatCount');
  const play = $('#playRange'), stop = $('#stopAudio'), download = $('#downloadAudio');
  const audio = new Audio();
  const folders = {221:'raad-kurdi', 92:'yasser-dosari'};
  const saved = store.get('reciter', '221');
  if (Object.hasOwn(folders, saved)) reciter.value = saved;

  let surah, selected, scope, count = 1, track, times, localUrl, timer, pass, current;
  let mode = 'idle', generation = 0;
  const downloading = new Set();
  const cache = async () => window.caches.open('qtv-audio-v1');

  $('#headphones').innerHTML = mi('listen');
  const shade = $('#playerShade');
  function layout(compact = false){
    panel.classList.toggle('compact', compact);
    shade.hidden = compact || panel.hidden;
    document.documentElement.classList.toggle('listening', !panel.hidden);
    document.documentElement.style.setProperty('--player-height', compact ? panel.offsetHeight + 'px' : '0px');
    state.f2 = state.f2cap = 0;
    render();
    if (!panel.hidden) hideChrome();
  }
  function controls(next, message){
    mode = next;
    const playing = mode === 'playing';
    const target = scope === 'all' ? 'السورة كاملة' : first.value === last.value ?
      'الآية ' + arNum(first.value) : 'الآيات من ' + arNum(first.value) + ' إلى ' + arNum(last.value);
    const label = playing ? 'إيقاف مؤقت' : mode === 'paused' ? 'متابعة' :
      mode === 'loading' ? 'جارٍ التحميل…' : 'تشغيل ' + target;
    play.innerHTML = mi(playing ? 'pause' : 'play') + '<span>' + label + '</span>';
    play.setAttribute('aria-label', label);
    play.disabled = mode === 'loading';
    stop.disabled = mode === 'idle';
    status.textContent = message || (track.offline ? 'السورة محفوظة على الجهاز' : 'تشغيل عبر الإنترنت · MP3Quran');
    $('#trackVoice').textContent = reciter.selectedOptions[0].text + (count === 1 ? '' : ' · ×' + (count ? arNum(count) : '∞'));
    if (mode === 'idle' && panel.classList.contains('compact')){
      $('#trackName').textContent = SURAH_TITLE[surah-1] + ' · ' + (scope === 'all' ? 'كاملة' :
        arNum(first.value) + (first.value === last.value ? '' : ' إلى ' + arNum(last.value)));
    }
  }
  function chooseScope(value, end){
    scope = value;
    for (const button of $('#scope').children) button.setAttribute('aria-pressed', button.value === value);
    $('#rangeFields').hidden = value !== 'range';
    first.value = value === 'all' ? 1 : selected;
    last.value = value === 'all' ? track.count : value === 'range' ? (end ?? Math.min(selected + 1,track.count)) : selected;
    reset();
  }
  $('#scope').onclick = e => {
    if (e.target.value && e.target.value !== scope) chooseScope(e.target.value);
  };
  repeats.onclick = e => {
    if (!e.target.value) return;
    count = +e.target.value;
    for (const button of repeats.querySelectorAll('button')) button.setAttribute('aria-pressed', button === e.target);
    controls(mode);
  };
  $('#track').onclick = () => layout();
  function highlight(ayah){
    if (current === ayah) return;
    current = ayah;
    recitingRef = ayah ? surah + ':' + ayah : null;
    $('#trackName').textContent = SURAH_TITLE[surah-1] + (ayah ? ' · ' + arNum(ayah) : '');
    if (ayah){
      const page = ayahPage(SURAH_FIRST[surah-1] + ayah - 1);
      if (!shownPages().includes(page)) goPage(page);
      if (phoneScroll()) reading.querySelector('[data-r="' + recitingRef + '"]')?.scrollIntoView({block:'nearest'});
    }
    paintSavedAyahs();
  }
  function reset(message){
    generation++;
    clearInterval(timer);
    audio.pause();
    highlight(null);
    controls('idle', message);
    // After saving or deleting a recording, reopen it from the correct source.
    if (times && !!localUrl !== track.offline) unload();
  }
  function unload(){
    audio.removeAttribute('src');
    audio.load();
    if (localUrl) URL.revokeObjectURL(localUrl);
    localUrl = times = null;
  }

  function downloadState(){
    const busy = downloading.has(track.url);
    download.disabled = busy || !window.caches;
    download.innerHTML = busy ? 'جارٍ التحميل…' : track.offline ? mi('remove') + 'حذف التنزيل' : mi('install') + 'تحميل السورة';
    download.title = busy ? 'جارٍ التحميل' : track.offline ? 'حذف السورة من الجهاز' : 'تحميل السورة للاستماع دون إنترنت';
    download.setAttribute('aria-label', download.title);
  }
  async function selectTrack(){
    unload();
    const id = reciter.value;
    const item = track = {
      surah,
      url:'https://cdn.mp3quran.net/audio/' + folders[id] + '/r1/' + String(surah).padStart(3,'0') + '.mp3',
      timing:'https://www.mp3quran.net/api/v3/ayat_timing?surah=' + surah + '&read=' + id,
      count:SURAH_COUNT[surah-1], offline:false
    };
    downloadState();
    try {
      const storage = await cache();
      item.offline = !!(await storage.match(item.url) && await storage.match(item.timing));
    } catch { /* Streaming still works when storage is disabled. */ }
    if (item !== track) return;
    downloadState();
    if (mode === 'idle') controls('idle');
  }
  async function request(url){
    const res = await fetch(url);
    if (res.status !== 200) throw Error('MP3Quran ' + res.status);
    return res;
  }
  async function cachedResponse(url){
    try { return await (await cache()).match(url); }
    catch { return null; }
  }
  async function timings(item){
    const cached = await cachedResponse(item.timing);
    const rows = await (cached || await request(item.timing)).json();
    if (rows.length !== item.count || rows.some((r,i) => r.ayah !== i+1 ||
        !(r.start_time >= 0 && r.end_time > r.start_time))) throw Error('Invalid ayah timings');
    return rows;
  }
  download.onclick = async () => {
    const item = track;
    const removing = item.offline;
    downloading.add(item.url);
    downloadState();
    try {
      const storage = await cache();
      if (removing){
        await storage.delete(item.url);
        await storage.delete(item.timing);
      } else {
        const rows = await timings(item);
        const file = await request(item.url);
        await storage.put(item.timing, Response.json(rows));
        await storage.put(item.url, file);
      }
      if (track.url === item.url){
        track.offline = !removing;
        if (mode === 'idle') reset();
      }
      ayahNotice(removing ? 'حُذفت التلاوة من الجهاز' : 'حُفظت التلاوة للاستماع دون إنترنت');
    } catch {
      ayahNotice('تعذّر تحديث التنزيل. تحقق من الاتصال والمساحة المتاحة.');
    } finally {
      downloading.delete(item.url);
      downloadState();
    }
  };

  function failed(error){
    console.warn('Recitation unavailable', error);
    reset('تعذّر التشغيل');
    unload();
    ayahNotice('تعذّر تشغيل التلاوة. تحقق من الاتصال وحاول مجددًا.');
  }
  function sync(){
    if (mode !== 'playing' || audio.seeking) return;
    const ms = audio.currentTime * 1000;
    if (audio.ended || (scope !== 'all' && ms >= times[last.value-1].end_time)){
      if (count && pass >= count) return reset('اكتملت التلاوة');
      pass++;
      audio.currentTime = scope === 'all' ? 0 : times[first.value-1].start_time / 1000;
      highlight(+first.value);
      if (audio.paused) resume();
      return;
    }
    let ayah = +first.value;
    while (ayah < +last.value && times[ayah].start_time <= ms) ayah++;
    highlight(ayah);
  }
  async function resume(){
    const token = generation;
    controls('playing', 'جارٍ التشغيل…');
    try {
      await audio.play();
      if (token !== generation || mode !== 'playing') return;
      clearInterval(timer);
      timer = setInterval(sync, 50);
      controls('playing', track.offline ? 'من الجهاز' : 'عبر الإنترنت');
      sync();
    } catch (error){
      if (token !== generation || mode !== 'playing') return;
      if (error.name === 'NotAllowedError') controls('paused', 'اضغط للمتابعة');
      else failed(error);
    }
  }
  // Also observe media events when the browser throttles background timers.
  audio.ontimeupdate = audio.onended = sync;
  audio.onerror = () => {
    if (audio.error && mode !== 'idle' && audio.hasAttribute('src')) failed(audio.error);
  };
  audio.onpause = () => {
    if (!audio.paused || audio.ended || mode !== 'playing') return;
    clearInterval(timer);
    controls('paused', 'متوقف مؤقتًا');
  };
  async function start(at = +first.value){
    const token = ++generation, item = track;
    controls('loading', 'جارٍ التحميل…');
    try {
      if (!times){
        const rows = await timings(item);
        const file = await cachedResponse(item.url);
        const blob = file && await file.blob();
        if (token !== generation) return;
        times = rows;
        if (blob) localUrl = URL.createObjectURL(blob);
        audio.src = localUrl || item.url;
      }
      pass = 1;
      audio.currentTime = scope === 'all' && at === 1 ? 0 : times[at-1].start_time / 1000;
      layout(true);
      highlight(at);
      resume();
    } catch (error){
      if (token === generation) failed(error);
    }
  }

  play.onclick = () => {
    if (mode === 'playing') audio.pause();
    else if (mode === 'paused'){ layout(true); resume(); }
    else start();
  };
  stop.innerHTML = mi('stop') + 'إيقاف';
  stop.onclick = () => reset();
  $('#miniClose').onclick = () => dismiss();
  first.onchange = () => {
    if (+last.value < +first.value) last.value = first.value;
    reset();
  };
  last.onchange = () => {
    if (+first.value > +last.value) first.value = last.value;
    reset();
  };
  reciter.onchange = async () => {
    const at = current, restart = mode === 'playing' || mode === 'loading';
    store.set('reciter', reciter.value);
    reset();
    const token = generation;
    const ready = selectTrack();
    controls('idle');
    await ready;
    if (restart && token === generation && mode === 'idle' && !panel.hidden) start(at || +first.value);
  };
  function dismiss(){
    if (mode !== 'idle'){
      layout(true);
      return;
    }
    generation++;
    unload();
    panel.hidden = true;
    layout();
    wakeUI();
  }
  shade.onclick = dismiss;
  $('#playerClose').onclick = () => { reset(); dismiss(); };
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !shade.hidden){ e.stopPropagation(); dismiss(); }
  });
  window.addEventListener('resize', () => {
    if (panel.classList.contains('compact')) document.documentElement.style.setProperty('--player-height', panel.offsetHeight + 'px');
  });
  // Preserve the first endpoint across page turns. A tap or hold moves the other end.
  let anchor, startAyah, endAyah;
  function selectPassage(ref){
    const [s,a] = ref.split(':').map(Number);
    if (!selectedRefs.size){
      if (track) reset();
      anchor = {s,a};
      panel.hidden = false;
      panel.classList.add('selecting');
    }
    if (s !== anchor.s){
      ayahNotice('اختر آية من سورة ' + SURAH_TITLE[anchor.s-1]);
      return;
    }
    startAyah = Math.min(anchor.a,a);
    endAyah = Math.max(anchor.a,a);
    selectedRefs.clear();
    for (let i=startAyah; i<=endAyah; i++) selectedRefs.add(s + ':' + i);
    $('#selectionLabel').textContent = SURAH_TITLE[s-1] + ' · ' + arNum(startAyah) +
      (startAyah === endAyah ? '' : ' إلى ' + arNum(endAyah));
    layout(true);
  }
  function clearSelection(){
    panel.classList.remove('selecting');
    selectedRefs.clear();
  }
  $('#cancelSelection').onclick = () => {
    clearSelection();
    dismiss();
  };
  $('#listenSelection').onclick = () => {
    clearSelection();
    openRecitation(anchor.s + ':' + startAyah, endAyah);
  };
  function openRecitation(ref, end){
    closeAyahActions();
    if (track) reset();
    const [s,a] = ref.split(':').map(Number);
    surah = s;
    selected = a;
    $('#playerTitle').textContent = 'سورة ' + SURAH_TITLE[s-1];
    $('#trackName').textContent = SURAH_TITLE[s-1];
    first.innerHTML = last.innerHTML = Array.from({length:SURAH_COUNT[s-1]}, (_,i) =>
      '<option value="' + (i+1) + '">' + arNum(i+1) + '</option>').join('');
    if (!track || track.surah !== s || panel.hidden) selectTrack();
    chooseScope(end > a ? 'range' : 'one', end);
    panel.scrollTop = 0;
    panel.hidden = false;
    layout();
    play.focus({preventScroll:true});
  }
  return {openRecitation, selectPassage};
})();
