'use strict';

// MP3Quran pairs each complete recording with millisecond offsets for its ayat.
const {openRecitation, selectPassage, restorePlace, keepsPlayer} = (() => {
  const panel = $('#player'), reciter = $('#reciter'), status = $('#trackStatus');
  const first = $('#rangeStart'), last = $('#rangeEnd'), repeats = $('#repeatCount'), sleepTimer = $('#sleepTimer'), speeds = $('#speedRate');
  const play = $('#playRange'), stop = $('#stopAudio'), download = $('#downloadAudio');
  const seek = $('#seek'), elapsed = $('#elapsed'), total = $('#duration'), skipBack = $('#skipBack'), skipFwd = $('#skipFwd');
  const audio = new Audio();
  const folders = {
    1:'ibrahim-akhdar/r1', 164:'ibrahim-jormy/r1', 3:'ibrahim-asiri/r1', 6:'ahmad-hawashi/r1', 252:'ahmad-suwailem/r1', 201:'ahmad-tarabulsi/r2',
    259:'ahmad-nufais/r1', 5:'ahmad-ajmi/r1', 256:'ahmad-shaheen/r1', 265:'ahmad-deeban/r1', 8:'ahmad-saber/r1', 203:'ahmad-amer/r1',
    9:'ahmad-naina/r1', 12:'idrees-abkar/r1', 10:'akram-alaqmi/r1', 254:'badr-turki/r1', 217:'bandar-baleela/r1', 268:'peshawa-kurdi/r1',
    17:'tawfeeq-sayegh/r1', 18:'jamal-abdullah/r1', 181:'jamaan-osaimi/r1', 163:'hatem-waer/r1', 20:'khalid-jalil/r1', 21:'khalid-qahtani/r1',
    159:'khalid-mohanna/r1', 22:'khalid-abdulkafi/r1', 24:'khalifa-tunaiji/r1', 25:'dawood-hamza/r1', 230:'rami-duais/r1', 221:'raad-kurdi/r1',
    33:'zaki-daghistani/r1', 13:'zain-ahmad/r1', 30:'saad-ghamdi/r1', 32:'sahl-yassin/r1', 4:'abubakr-shatri/r1', 38:'shirzad-taher/r1',
    39:'saber-abdulhakam/r1', 40:'saleh-sahood/r1', 42:'saleh-habdan/r1', 43:'salah-budair/r1', 44:'salah-hashim/r1', 46:'salah-bukhatir/r1',
    160:'adel-kalbani/r1', 48:'adel-rayyan/r1', 136:'abdulelah-aoun/r1', 49:'abdulbari-thubaiti/r1', 50:'abdulbari-muhammad/r1', 51:'abdulbasit-abdulsamad/r1',
    54:'abdulrahman-sudais/r1', 225:'abdulrahman-oosi/r1', 236:'abdulrahman-majed/r1', 55:'abdulaziz-ahmad/r1', 56:'abdulaziz-zahrani/r1', 58:'abdullah-buaijan/r1',
    244:'abdullah-khalaf/r1', 202:'abdullah-kandari/r1', 59:'abdullah-matrood/r1', 243:'abdullah-mousa/r1', 60:'abdullah-basfar/r1', 61:'abdullah-khayyat/r1',
    267:'abdullah-kamel/r1', 66:'abdulmohsen-harthi/r1', 69:'abdulmohsen-obaikan/r1', 70:'abdulhadi-kanakeri/r1', 71:'abdulwadood-haneef/r1', 72:'abdulwali-arkani/r1',
    76:'ali-jaber/r1', 77:'ali-souissi/r1', 78:'imad-hafez/r1', 260:'omar-duraiwiz/r1', 81:'fares-abbad/r1', 139:'majed-zamil/r1',
    102:'maher-muaiqly/r1', 149:'maher-shakhashiro/r1', 250:'muhammad-bukhait/r1', 106:'muhammad-tablawi/r1', 107:'muhammad-luhaidan/r1', 108:'muhammad-muhaisni/r1',
    109:'muhammad-ayyub/r1', 111:'muhammad-jibreel/r1', 229:'muhammad-khalil/r1', 198:'muhammad-shareef/r1', 110:'muhammad-shah/r1', 112:'muhammad-minshawi/r1',
    115:'muhammad-abdulkareem/r1', 206:'muhammad-khan/r1', 165:'mahmoud-rifai/r1', 118:'mahmoud-husary/r1', 277:'mahmoud-abdulhakam/r1', 121:'mahmoud-banna/r1',
    123:'mishary-alafasy/r1', 125:'mustafa-ismail/r1', 126:'mustafa-lahouni/r1', 127:'mustafa-azzawi/r1', 197:'moeedh-harthi/r1', 245:'mansour-salimi/r1',
    161:'musa-bilal/r1', 248:'nasser-asfour/r1', 86:'nasser-qatami/r1', 87:'nabil-rifai/r1', 271:'nadhir-maliki/r1', 88:'neama-hassan/r1',
    89:'hani-rifai/r1', 219:'wadee-yamani/r1', 92:'yasser-dosari/r1', 93:'yasser-qurashi/r1', 152:'yasser-salama/r1', 96:'yahya-hawwa/r1',
    97:'yousef-shoaey/r1', 193:'yousef-ahmad/r1'
  };
  const saved = store.get('reciter', '221');
  // Older webOS engines do not support Object.hasOwn.
  if (Object.prototype.hasOwnProperty.call(folders, saved)) reciter.value = saved;

  let surah, selected, scope, count = 1, track, times, localUrl, timer, pass, current;
  let resumeState = null;
  let mode = 'idle', generation = 0, sleepMinutes = 0, sleepTimeout = null, rate = 1;
  const downloading = new Set();
  const cache = async () => window.caches.open('qtv-audio-v1');

  // the chosen speed survives reopening like the reciter does, and load() pulls
  // playbackRate back to defaultPlaybackRate, so both carry the rate
  const savedRate = +store.get('rate', 1);
  if ([1, 1.25, 1.5, 2].includes(savedRate)) rate = savedRate;
  function applyRate(){
    audio.defaultPlaybackRate = audio.playbackRate = rate;
    // recitation must keep its pitch at speed, whatever the engine calls it
    if ('preservesPitch' in audio) audio.preservesPitch = true;
    if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
  }
  // the speed pill: one button cycling 1 → 1.25 → 1.5 → 2, shown the way the
  // MP3Quran player shows it ("1.0×")
  const RATES = [1, 1.25, 1.5, 2];
  function paintSpeed(){
    speeds.textContent = (rate % 1 ? rate : rate.toFixed(1)) + '×';
    speeds.title = t('سرعة التلاوة');
  }
  applyRate();
  paintSpeed();
  speeds.onclick = () => {
    rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    applyRate();
    paintSpeed();
    store.set('rate', rate);
  };
  // save the passage the player is set to, so it can be opened and played later
  const save = $('#playlistSave');
  const saveFull = $('#playlistSaveFull');
  save.innerHTML = mi('heartAdd');       // a heart with a plus: add to my playlist
  saveFull.insertAdjacentHTML('afterbegin', mi('heartAdd'));
  // a saved passage says so on both save buttons; changing surah, ayah range,
  // or reciter re-checks whether that exact passage is already in the list
  function paintSaveState(){
    if (!surah) return;
    const on = playlist().some(it => it.s === surah && it.a === +first.value &&
      it.e === +last.value && it.r === +reciter.value);
    // the words stay «احفظ في قائمتي»; the saved state speaks through the same red,
    // filled heart the dock wears, with the ring kept for sighted and screen-reader alike
    const words = t('احفظ في قائمتي');
    const spoken = t(on ? 'محفوظ في قائمتي' : 'احفظ في قائمتي');
    for (const b of [save, saveFull]){ b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', spoken); }
    save.title = spoken;
    save.innerHTML = mi(on ? 'heartFill' : 'heartAdd');
    saveFull.innerHTML = mi(on ? 'heartFill' : 'heartAdd') + '<span>' + words + '</span>';
  }

  addEventListener('qtv-playlist-changed', paintSaveState);   // deleting a row unlights the pill
  const title = $('#playerTitle');
  title.insertAdjacentHTML('beforeend', mi('expand'));
  title.onclick = () => showIndex(surah, s => {
    closeOverlay();
    if (s !== surah) {
      openRecitation(s + ':1');
      chooseScope('all');
    }
  });
  save.onclick = saveFull.onclick = () => {
    if (!surah) return;
    const list = store.get('playlist', []);
    const fresh = list.filter(it => !(it.s === surah && it.a === +first.value &&
      it.e === +last.value && it.r === +reciter.value));
    fresh.unshift({s: surah, a: +first.value, e: +last.value, r: +reciter.value});
    store.set('playlist', fresh.slice(0, 50));
    if (window.qtvPlaylistChanged) window.qtvPlaylistChanged();
    paintSaveState();
    ayahNotice('حُفظ المقطع في قائمتي');
  };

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
    if (window.qtvPaintTabs) window.qtvPaintTabs();
  }
  // the slim seek indicator under the transport: elapsed and total times around a
  // gold progress line, clamped to the chosen passage so it always shows what plays
  function fmt(sec){
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function bounds(){
    return scope === 'all' || !times ? null :
      [times[first.value-1].start_time / 1000, times[last.value-1].end_time / 1000];
  }
  let scrubTimer = 0;
  // the bar covers the passage window, not the whole file: clicking mid-bar then
  // seeks to the middle of what actually plays, never past the passage edge
  function window_(){
    const dur = isFinite(audio.duration) ? audio.duration : 0;
    const lim = bounds();
    if (!lim || lim[1] <= lim[0]) return [0, dur];
    return [lim[0], Math.max(0, Math.min(lim[1], dur) - lim[0])];
  }
  function paintProgress(){
    const ready = !!times && !!audio.src && mode !== 'idle' && isFinite(audio.duration);
    seek.parentElement.hidden = !ready;
    skipBack.disabled = skipFwd.disabled = !ready;
    if (panel.classList.contains('compact') && !panel.hidden)
      document.documentElement.style.setProperty('--player-height', panel.offsetHeight + 'px');
    if (!ready || scrubTimer) return;
    const [start, span] = window_();
    let pos = Math.min(Math.max(audio.currentTime, start), start + span);
    const pct = span > 0 ? (pos - start) / span * 100 : 0;
    seek.value = Math.round(pct * 10);
    // the fill grows from the slider's own start: the right in Arabic, the left in English and Turkish
    const to = getComputedStyle(seek).direction === 'rtl' ? 'left' : 'right';
    seek.style.backgroundImage = 'linear-gradient(to ' + to + ',#edcb83 ' + pct + '%,#232c36 ' + pct + '%)';
    elapsed.textContent = fmt(pos - start);
    total.textContent = fmt(span);
  }
  seek.addEventListener('keydown', e => e.stopPropagation());   // native arrows steer the slider, never the pages
  seek.addEventListener('input', () => {
    if (!times || mode === 'idle' || !isFinite(audio.duration)) return;
    clearTimeout(scrubTimer);
    scrubTimer = setTimeout(() => { scrubTimer = 0; paintProgress(); }, 400);
    const [start, span] = window_();
    audio.currentTime = start + seek.value / 1000 * span;
  });
  skipBack.innerHTML = mi('rewind');
  skipFwd.innerHTML = mi('forward');
  function nudge(e){
    if (!times || mode === 'idle' || !isFinite(audio.duration)) return;
    let pos = audio.currentTime + (e.currentTarget === skipFwd ? 10 : -10);
    const lim = bounds();
    if (lim) pos = Math.min(Math.max(pos, lim[0]), lim[1]);
    audio.currentTime = Math.min(Math.max(pos, 0), audio.duration);
    paintProgress();
  }
  skipBack.onclick = skipFwd.onclick = nudge;
  audio.onloadedmetadata = audio.ondurationchange = paintProgress;
  function controls(next, message){
    mode = next;
    if (window.qtvStats) window.qtvStats('player', {m: next, done: message === 'اكتملت التلاوة', sc: scope, n: count});
    const playing = mode === 'playing';
    const target = scope === 'all' ? t('السورة كاملة') : first.value === last.value ?
      ayahLabel(first.value) : t('الآيات ') + uiNum(first.value) + ' – ' + uiNum(last.value);
    const label = playing ? t('إيقاف مؤقت') : mode === 'paused' ? t('متابعة') :
      mode === 'loading' ? t('جارٍ التحميل…') : t('تشغيل') + ' ' + target;
    play.innerHTML = mi(playing ? 'pause' : 'play');   // the transport is icon-only, like the MP3Quran bar
    play.setAttribute('aria-label', label);
    play.disabled = mode === 'loading';
    stop.disabled = mode === 'idle';
    status.textContent = t(message) || (track && track.offline ? t('السورة محفوظة على الجهاز') : t('تشغيل عبر الإنترنت · MP3Quran'));
    $('#trackVoice').textContent = reciter.selectedOptions[0].text + (count === 1 ? '' : ' · ×' + (count ? uiNum(count) : '∞'));
    const rb = $('#reciterBtn'); if (rb) rb.textContent = reciter.selectedOptions[0].text;
    if (mode === 'idle' && surah && panel.classList.contains('compact')){
      $('#trackName').textContent = surahName(surah) + ' · ' + (scope === 'all' ? t('السورة كاملة') :
        uiNum(first.value) + (first.value === last.value ? '' : ' – ' + uiNum(last.value)));
    }
    paintProgress();
    // the Android app keeps a player running, so the recitation outlives the screen
    if (!lockScreen() && window.QtvPlayerNative) QtvPlayerNative.state(mode, surah ? surahName(surah) : '', reciter.selectedOptions[0].text);
  }
  // the optional lock-screen tool (tools/lock-screen-controls.js) answers true when it has told the phone itself
  function lockScreen(){
    return !!window.qtvLockScreen && window.qtvLockScreen({mode, surah: surah ? surahName(surah) : '',
      ayah: current, voice: reciter.selectedOptions[0].text});
  }
  // its buttons: one ayah back (-1), on (1) or the same one again (0), inside the chosen passage
  function goAyah(by){
    if (!times || !current || (mode !== 'playing' && mode !== 'paused')) return;
    const at = current + by;
    if (at < +first.value || at > +last.value) return;
    audio.currentTime = scope === 'all' && at === 1 ? 0 : times[at-1].start_time / 1000;
    highlight(at);
    paintProgress();
    if (!by && mode === 'paused') resume();
    else savePlace(true);
  }
  // the buttons of that player: the notification, the lock screen, a headset
  window.qtvPlayerKey = key => {
    if (key === 'prev' || key === 'next' || key === 'repeat') goAyah({prev: -1, repeat: 0, next: 1}[key]);
    else if (key === 'stop') stop.click();
    else if (mode === (key === 'play' ? 'paused' : 'playing')) play.click();
  };
  function chooseScope(value, end){
    scope = value;
    for (const button of $('#scope').children) button.setAttribute('aria-pressed', button.value === value);
    $('#rangeFields').hidden = value !== 'range';
    first.value = value === 'all' ? 1 : selected;
    last.value = value === 'all' ? track.count : value === 'range' ? (end == null ? Math.min(selected + 1,track.count) : end) : selected;
    reset();
    paintSaveState();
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
  const sleepMini = $('#sleepMini');
  const SLEEP_STEPS = [30, 60, 120, 180];
  const sleepLabel = minutes => minutes >= 60 ? minutes / 60 + 'h' : minutes + 'm';
  function paintSleepMini(){
    sleepMini.querySelector('.num').textContent = sleepMinutes ? sleepLabel(sleepMinutes) : '';
    sleepMini.classList.toggle('asleep', !!sleepMinutes);
    sleepMini.setAttribute('aria-label',
      sleepMinutes ? t('مؤقت النوم') + ': ' + sleepLabel(sleepMinutes) : t('مؤقت النوم'));
    sleepMini.title = sleepMini.getAttribute('aria-label');
  }
  sleepMini.querySelector('.zzz').innerHTML = mi('zzz');
  function setSleep(minutes){
    sleepMinutes = minutes;
    for (const button of sleepTimer.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(+button.value === minutes));
    paintSleepMini();
  }
  sleepMini.onclick = () => {
    const at = SLEEP_STEPS.indexOf(sleepMinutes);
    const next = SLEEP_STEPS[at + 1] || 0;      // the last step turns the timer off
    setSleep(next);
    armSleep();
    if (next) ayahNotice(t('مؤقت النوم') + ': ' + sleepLabel(next));
  };
  function armSleep(){
    clearTimeout(sleepTimeout);
    sleepTimeout = null;
    if (!sleepMinutes || mode === 'idle') return;
    sleepTimeout = setTimeout(() => {
      sleepTimeout = null;
      setSleep(0);
      reset('انتهى مؤقت النوم');
    }, sleepMinutes * 60000);
  }
  sleepTimer.onclick = e => {
    if (!e.target.value) return;
    setSleep(+e.target.value);
    armSleep();
  };
  $('#track').onclick = () => layout();
  function highlight(ayah){
    if (current === ayah) return;
    current = ayah;
    recitingRef = ayah ? surah + ':' + ayah : null;
    if (window.qtvStats) window.qtvStats('read', {v: recitingRef});
    $('#trackName').textContent = surahName(surah) + (ayah ? ' · ' + uiNum(ayah) : '');
    if (ayah){
      const page = ayahPage(SURAH_FIRST[surah-1] + ayah - 1);
      if (continuousReading() && typeof followStudyAyah === 'function') followStudyAyah(page, recitingRef);
      else if (!shownPages().includes(page)) goPage(page);
      // the TV pages drop the phone layout, and phoneScroll with it
      if (!continuousReading() && typeof phoneScroll === 'function' && phoneScroll()){
        const word = reading.querySelector('[data-r="' + recitingRef + '"]');
        if (word) word.scrollIntoView({block:'nearest'});
      }
    }
    paintSavedAyahs();
    if (ayah) lockScreen();
  }
  function reset(message){
    generation++;
    clearInterval(timer);
    clearTimeout(sleepTimeout);
    sleepTimeout = null;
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
    download.innerHTML = busy ? t('جارٍ التحميل…') : track.offline ? mi('remove') + t('حذف التنزيل') : mi('install') + t('تحميل السورة');
    download.title = busy ? t('جارٍ التحميل…') : track.offline ? t('حذف السورة من الجهاز') : t('تحميل السورة للاستماع دون إنترنت');
    download.setAttribute('aria-label', download.title);
  }
  async function selectTrack(){
    unload();
    const id = reciter.value;
    const item = track = {
      surah, reciter: +reciter.value,
      url:'https://cdn.mp3quran.net/audio/' + folders[id] + '/' + String(surah).padStart(3,'0') + '.mp3',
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
    // Some reciters include a leading basmalah entry (ayah 0) before ayah 1.
    const ayat = rows[0] && rows[0].ayah === 0 ? rows.slice(1) : rows;
    if (ayat.length !== item.count || ayat.some((r,i) => r.ayah !== i+1 ||
        !(r.start_time >= 0 && r.end_time > r.start_time))) throw Error('Invalid ayah timings');
    return ayat;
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
    if (window.qtvStats) window.qtvStats('download', {r: removing ? 'removed' : 'ok', k: 'audio'});
    } catch {
    if (window.qtvStats) window.qtvStats('download', {r: 'fail', k: 'audio'});
      ayahNotice('تعذّر تحديث التنزيل. تحقق من الاتصال والمساحة المتاحة.');
    } finally {
      downloading.delete(item.url);
      downloadState();
    }
  };

  function failed(error){
    console.warn('Recitation unavailable', error);
    if (window.qtvStats) window.qtvStats('audio', {r: 'fail'});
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
    paintProgress();
  }
  /* The place we last played, kept on the device: a refresh drops the dock back onto
     it instead of losing the surah and the minute we were in. */
  const PLACE_KEY = 'player';
  let placeSaved = 0;
  function savePlace(force){
    if (!track || !times || !audio.src || !['playing', 'paused'].includes(mode)) return;
    const now = Date.now();
    if (!force && now - placeSaved < 1000) return;
    placeSaved = now;
    store.set(PLACE_KEY, {s: track.surah, r: track.reciter, scope, first: +first.value, last: +last.value,
      position: audio.currentTime, ayah: current || +first.value});
  }
  addEventListener('pagehide', () => savePlace(true));

  async function resume(){
    const token = generation;
    document.dispatchEvent(new CustomEvent('qtv-play'));
    controls('playing', 'جارٍ التشغيل…');
    try {
      await audio.play();
      if (token !== generation || mode !== 'playing') return;
      if (sleepMinutes && !sleepTimeout) armSleep();
      clearInterval(timer);
      timer = setInterval(sync, 50);
      controls('playing', track.offline ? 'من الجهاز' : 'عبر الإنترنت');
      if (window.qtvStats) window.qtvStats('audio', {r: 'ok'});
      sync();
      savePlace();
    } catch (error){
      if (token !== generation || mode !== 'playing') return;
      if (error.name === 'NotAllowedError'){
        if (window.qtvStats) window.qtvStats('audio', {r: 'blocked'});
        controls('paused', 'اضغط للمتابعة');
      }
      else failed(error);
    }
  }
  // Also observe media events when the browser throttles background timers.
  audio.ontimeupdate = () => { sync(); savePlace(); };
  audio.onended = sync;
  audio.onerror = () => {
    if (audio.error && mode !== 'idle' && audio.hasAttribute('src')) failed(audio.error);
  };
  audio.onpause = () => {
    if (!audio.paused || audio.ended || mode !== 'playing') return;
    clearInterval(timer);
    controls('paused', 'متوقف مؤقتًا');
    savePlace(true);
  };
  async function start(at = +first.value, play = true, atSeconds = null){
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
      const from = atSeconds != null ? atSeconds
        : scope === 'all' && at === 1 ? 0 : times[at-1].start_time / 1000;
      audio.currentTime = Math.max(0, from);
      layout(true);
      highlight(at);
      if (play) resume();
      else { controls('paused', 'اضغط للمتابعة'); paintProgress(); }
    } catch (error){
      if (token === generation) failed(error);
    }
  }

  // the adhan speaks over nothing: it pauses whatever is being recited
  window.qtvPauseRecitation = () => { if (mode === 'playing') audio.pause(); };
  window.qtvPlaying = () => mode === 'playing';
  window.qtvReciting = () => mode === 'playing' || mode === 'loading';
  play.onclick = () => {
    if (mode === 'playing') audio.pause();
    else if (mode === 'paused'){ layout(true); resume(); }
    else start();
  };
  stop.innerHTML = mi('stop');
  stop.setAttribute('aria-label', t('إيقاف'));
  stop.onclick = () => { store.set(PLACE_KEY, null); reset(); };
  $('#miniClose').onclick = () => dismiss();
  // the header chevron folds the sheet into the slim dock and keeps the recitation going;
  // the ✕ still closes it outright and remembers where playback stopped
  $('#playerCollapse').onclick = () => layout(true);
  first.onchange = () => {
    if (+last.value < +first.value) last.value = first.value;
    reset();
    paintSaveState();
  };
  last.onchange = () => {
    if (+first.value > +last.value) first.value = last.value;
    reset();
    paintSaveState();
  };
  reciter.onchange = async () => {
    const at = current, restart = mode === 'playing' || mode === 'loading';
    store.set('reciter', reciter.value);
    reset();
    paintSaveState();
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
  function rememberResume(){
    if (!track || !times || !audio.src || !['playing', 'paused'].includes(mode)) return;
    resumeState = {
      ref: surah + ':' + selected,
      scope,
      first: +first.value,
      last: +last.value,
      position: audio.currentTime,
      ayah: current || +first.value
    };
  }
  function closePreserving(){
    rememberResume();
    if (mode === 'playing') audio.pause();
    if (mode !== 'idle') controls('paused', 'متوقف مؤقتًا');
    panel.hidden = true;
    layout();
    wakeUI();
  }
  shade.onclick = dismiss;
  $('#playerClose').onclick = closePreserving;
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
      anchor = {s,a};
      panel.hidden = false;
      panel.classList.add('selecting');
    }
    if (s !== anchor.s){
      ayahNotice(t('اختر آية من سورة ') + surahName(anchor.s));
      return;
    }
    startAyah = Math.min(anchor.a,a);
    endAyah = Math.max(anchor.a,a);
    selectedRefs.clear();
    for (let i=startAyah; i<=endAyah; i++) selectedRefs.add(s + ':' + i);
    $('#selectionLabel').textContent = surahName(s) + ' · ' + uiNum(startAyah) +
      (startAyah === endAyah ? '' : ' – ' + uiNum(endAyah));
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
  function openRecitation(ref, end, autoplay, passageScope){
    if (typeof closeAyahActions === 'function') closeAyahActions();
    const resume = resumeState && resumeState.ref === ref ? resumeState : null;
    resumeState = null;
    if (track) reset();
    openedRef = ref;
    const [s,a] = ref.split(':').map(Number);
    surah = s;
    selected = a;
    paintTitle(s);
    $('#trackName').textContent = surahName(s);
    first.innerHTML = last.innerHTML = Array.from({length:SURAH_COUNT[s-1]}, (_,i) =>
      '<option value="' + (i+1) + '">' + arNum(i+1) + '</option>').join('');
    // the reciter is part of the recording: a passage saved with another voice reloads it
    if (!track || track.surah !== s || track.reciter !== +reciter.value) selectTrack();
    // a single tapped ayah opens on the whole surah; only a chosen span plays as a range
    chooseScope((resume && resume.scope) || passageScope || (end > a ? 'range' : 'all'),
      (resume && resume.last) || end);
    if (resume && resume.scope === 'range'){
      first.value = String(resume.first);
      last.value = String(resume.last);
    }
    panel.scrollTop = 0;
    panel.hidden = false;
    layout();
    if (resume && times && audio.src){
      audio.currentTime = resume.position;
      highlight(resume.ayah);
      controls('paused', 'متوقف مؤقتًا');
    }
    paintSaveState();
    play.focus({preventScroll:true});
    // opening a saved passage from my playlist starts it, which is what the tap asked for
    if (autoplay) start();
  }
  // a refreshed page puts the dock back where the voice stopped, paused at that second
  // the Listen tab swaps in another surah only over a player that is idle or paused
  function keepsPlayer(ref){
    return mode === 'playing' || mode === 'loading' || panel.classList.contains('selecting') ||
      +ref.split(':')[0] === surah;
  }
  function restorePlace(){
    const saved = store.get(PLACE_KEY);
    if (!saved || !SURAH_COUNT[saved.s - 1] || !(saved.position > 0)) return;
    const r = String(saved.r);
    if (!Array.from(reciter.options).some(option => option.value === r)) return;
    reciter.value = r;
    openRecitation(saved.s + ':' + saved.first, saved.last, false, saved.scope);
    start(saved.ayah || saved.first, false, saved.position);
  }
  function paintTitle(s){
    title.querySelector('span').textContent = surahLabel(s);
    title.setAttribute('aria-label', t('تغيير السورة') + ': ' + surahLabel(s));
  }
  // the interface language changed under the open player: re-read every label
  document.addEventListener('qtv-lang', () => {
    controls(mode);
    paintSpeed();
    paintSaveState();
    if (track) downloadState();
    if (surah) paintTitle(surah);
    if (surah) $('#trackName').textContent = surahName(surah) + (current ? ' · ' + uiNum(current) : '');
    if (anchor && startAyah){
      $('#selectionLabel').textContent = surahName(anchor.s) + ' · ' + uiNum(startAyah) +
        (startAyah === endAyah ? '' : ' – ' + uiNum(endAyah));
    }
    trNode(panel);
  });
  return {openRecitation, selectPassage, restorePlace, keepsPlayer};
})();
