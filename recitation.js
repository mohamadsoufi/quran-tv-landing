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
  const mediaKeys = {play: 'play', pause: 'pause', stop: 'stop', previoustrack: 'prev', nexttrack: 'next'};
  let ownsMediaSession = false;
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
  title.insertAdjacentHTML('beforeend', mi('index'));   // a surah picker glyph, not the collapse chevron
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
    seek.style.backgroundImage = 'linear-gradient(to ' + to + ',var(--gold,#edcb83) ' + pct + '%,var(--line,#232c36) ' + pct + '%)';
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
    updateLockScreen();
  }
  function updateLockScreen(ayahChanged = false){
    const native = window.QtvPlayerNative;
    const name = surah ? surahName(surah) : '';
    const voice = reciter.selectedOptions[0].text;
    const title = current ? name + ' · ' + ayahLabel(current) : name;
    if (native){
      // The phone's native player keeps the recitation running with the screen locked.
      if (window.QTV_WEB && typeof native.steps === 'function') native.steps(mode, title, voice);
      else if (!ayahChanged) native.state(mode, name, voice);
      return;
    }

    if (!window.QTV_WEB || !navigator.mediaSession || !window.MediaMetadata || mode === 'loading') return;
    const media = navigator.mediaSession;
    const active = mode !== 'idle';
    if (!active && !ownsMediaSession) return;
    if (active !== ownsMediaSession){
      for (const action in mediaKeys){
        try { media.setActionHandler(action, active ? () => window.qtvPlayerKey(mediaKeys[action]) : null); }
        catch (unsupported) { /* Some browsers omit individual actions. */ }
      }
      ownsMediaSession = active;
    }
    media.metadata = active ? new MediaMetadata({title, artist: voice,
      artwork: [{src: 'icons/quran-launch.png', sizes: '512x512', type: 'image/png'}]}) : null;
    media.playbackState = active ? mode : 'none';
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
  // the watch remote: one command in, what the player is doing out
  function remoteState(){
    return {open: true, mode, s: surah || 0, name: surah ? surahName(surah) : '', a: current || 0,
      pos: Math.floor(audio.currentTime) || 0, len: Math.floor(audio.duration) || 0,
      rid: +reciter.value, voice: reciter.selectedOptions[0].text, loop: count !== 1};
  }
  function remoteStart(){
    if (surah){
      panel.hidden = false;
      layout(true);
      start();
      return;
    }
    const flat = PAGE_START[state.page - 1];
    let s = 1;
    while (s < SURAH_COUNT.length && SURAH_FIRST[s] <= flat) s++;
    openRecitation(s + ':' + (flat - SURAH_FIRST[s-1] + 1), undefined, true, 'all');
    layout(true);
  }
  function remoteStep(by){
    if (!times || (mode !== 'playing' && mode !== 'paused')) return;
    const low = scope === 'all' ? 1 : +first.value;
    const high = scope === 'all' ? track.count : +last.value;
    const to = Math.min(high, Math.max(low, (current || low) + by));
    // a hair past the start, so rounding never lands on the ayah before
    audio.currentTime = times[to-1].start_time / 1000 + 0.001;
    highlight(to);
    paintProgress();
  }
  window.qtvRemote = command => {
    const [word, value] = command.split(':');
    if (word === 'surahs') return {open: true, list: SURAH_COUNT.map((_, i) => [i+1, surahName(i+1)])};
    if (word === 'reciters') return {open: true, list: Array.from(reciter.options, o => [+o.value, o.text])};
    if (word === 'play'){
      if (mode === 'paused') play.click();
      else if (mode === 'idle') remoteStart();
    } else if (word === 'pause'){
      if (mode === 'playing') audio.pause();
    } else if (word === 'stop') stop.click();
    else if (word === 'next') remoteStep(1);
    else if (word === 'prev') remoteStep(-1);
    else if (word === 'repeat') repeats.querySelector('button[value="' + (value === 'on' ? 0 : 1) + '"]').click();
    else if (word === 'surah' && SURAH_COUNT[value - 1]){
      openRecitation(value + ':1', undefined, true, 'all');
      layout(true);
    } else if (word === 'reciter' && Array.from(reciter.options).some(o => o.value === value)){
      reciter.value = value;
      reciter.onchange();
    }
    return remoteState();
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
    $('#trackName').textContent = surahName(surah) + (ayah ? numGap() + uiNum(ayah) : '');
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
    if (ayah) updateLockScreen(true);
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
      if (count && pass >= count){
        store.set(PLACE_KEY, null);
        return reset('اكتملت التلاوة');
      }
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
  window.qtvPauseRecitation = () => {
    if (mode === 'loading') reset();
    else if (mode === 'playing') audio.pause();
  };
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
    $('#selectionLabel').textContent = surahName(s) + numGap() + uiNum(startAyah) +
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
    if (surah) $('#trackName').textContent = surahName(surah) + (current ? numGap() + uiNum(current) : '');
    if (anchor && startAyah){
      $('#selectionLabel').textContent = surahName(anchor.s) + numGap() + uiNum(startAyah) +
        (startAyah === endAyah ? '' : ' – ' + uiNum(endAyah));
    }
    trNode(panel);
  });
  return {openRecitation, selectPassage, restorePlace, keepsPlayer};
})();

/* The phone app as that TV's remote: the same code, relay and commands as the watch. It asks
   for the state every second or so while its sheet is up, and keeps nothing but the pairing. */
(() => {
  const relay = String(window.QTV_REMOTE_URL || 'wss://aldaffatain.com/relay/remote/');
  if (!/^wss?:/.test(relay)) return;
  const base = relay.replace(/^ws/, 'http');
  const KEY = 'tvRemote';
  let timer = null, playing = false;
  const saved = () => store.get(KEY, null);
  const up = () => ov.open && ov.mode === 'tvremote';
  // the watch remote's glyphs (wear/res/drawable), and the same hand for the rest
  const ICONS = {
    play: 'M8 5v14l11-7z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    next: 'M6 18l8.5-6L6 6zM16 6v12h2V6z', prev: 'M6 6h2v12H6zM9.5 12l8.5 6V6z',
    louder: 'M3 9v6h4l5 5V4L7 9zM18 8h2v3h3v2h-3v3h-2v-3h-3v-2h3z', quieter: 'M3 9v6h4l5 5V4L7 9zM15 11h8v2h-8z',
    pageNext: 'M15.4 7.4L14 6l-6 6 6 6 1.4-1.4L10.8 12z', pagePrev: 'M8.6 16.6L10 18l6-6-6-6-1.4 1.4L13.2 12z',
    two: 'M3 4h8v16H3zM13 4h8v16h-8z', bigger: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z', smaller: 'M5 11h14v2H5z',
    up: 'M12 8l-6 6 1.4 1.4 4.6-4.6 4.6 4.6L18 14z', down: 'M12 16l6-6-1.4-1.4-4.6 4.6-4.6-4.6L6 10z',
    left: 'M8 12l6 6 1.4-1.4-4.6-4.6 4.6-4.6L14 6z', right: 'M16 12l-6-6-1.4 1.4 4.6 4.6-4.6 4.6L10 18z',
    back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z', menu: 'M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z',
    mushaf: 'M12 6C10 4.5 7 4 2 4v14c5 0 8 .5 10 2 2-1.5 5-2 10-2V4c-5 0-8 .5-10 2z',
    listen: 'M12 3a9 9 0 0 0-9 9v7h6v-7H5a7 7 0 0 1 14 0h-4v7h6v-7a9 9 0 0 0-9-9z',
    athkar: 'M12 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-7 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z',
    reciter: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1a7 7 0 0 0 6-6.9z',
    prayer: 'M12 2a10 10 0 1 0 10 10c-1 1.3-2.6 2-4.4 2A7.6 7.6 0 0 1 10 6.400c0-1.800.7-3.400 2-4.400z'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
  const button = (act, name, label, kind) => '<button type="button" class="it' + (kind ? ' ' + kind : '') +
    '" data-tv="' + act + '">' + (name ? icon(name) : '') + '<span class="lbl">' + t(label) + '</span></button>';
  const row = (buttons, extra) => '<div class="tv-row' + (extra || '') + '">' + buttons + '</div>';
  // a two-ended key with its name in the middle: volume, text size
  const rocker = (label, more, less) => '<div class="tv-rock">' + more + '<span>' + t(label) + '</span>' + less + '</div>';
  const say = text => { const line = $('#tvSay'); if (line) line.textContent = text ? t(text) : ''; };
  let view = 'mushaf', last = null;    // what the layout is for, and what the TV said last

  // The app's own player, copied so it takes the player's styles as they are, driving the TV.
  // shortcut: the copy keeps the ids the styles hang on; the real one comes first in the page.
  function appPlayer(){
    const copy = $('#player').cloneNode(true);
    copy.className = 'compact';
    copy.hidden = true;
    copy.removeAttribute('style');
    // what a TV cannot be asked to do stays out: ten-second jumps, speed, sleep, playlist
    for (const out of copy.querySelectorAll('#selectionBar,.playerTop,.playerOptions,#trackStatus,#sleepMini,#playlistSave,#miniClose')) out.remove();
    for (const [sel, act, label, glyph] of [['#track', 'reciters', 'القارئ'], ['#speedRate', 'repeat', 'التكرار', 'repeat'],
        ['#skipBack', 'prev', 'الآية السابقة', 'prev'], ['#playRange', 'play', 'تشغيل'],
        ['#skipFwd', 'next', 'الآية التالية', 'next'], ['#stopAudio', 'stop', 'إيقاف']]){
      const b = copy.querySelector(sel);
      b.dataset.tv = act;
      b.disabled = false;
      b.setAttribute('aria-label', t(label));
      b.title = t(label);
      if (glyph) b.innerHTML = icon(glyph);
    }
    copy.querySelector('#stopAudio').innerHTML = mi('stop');
    for (const b of copy.querySelectorAll('#skipBack,#skipFwd')) b.classList.add('turn');
    const seek = copy.querySelector('#seek');
    seek.tabIndex = -1;                       // the TV has no command to move inside an ayah
    seek.setAttribute('aria-readonly', 'true');
    return copy;
  }
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');    // as the player writes it
  function paintPlayer(state){
    const box = $('.tv-remote-sheet #player'), on = !!state.s && state.mode !== 'idle';
    box.hidden = !on;
    $('.tv-remote-sheet').classList.toggle('playing', on);
    if (!on) return;
    box.querySelector('#trackName').textContent = state.name + numGap() + uiNum(state.a || 1);
    box.querySelector('#trackVoice').textContent = state.voice || '';
    const play = box.querySelector('#playRange'), label = t(playing ? 'إيقاف مؤقت' : 'تشغيل');
    play.innerHTML = mi(playing ? 'pause' : 'play');
    play.setAttribute('aria-label', label);
    play.title = label;
    box.querySelector('#speedRate').setAttribute('aria-pressed', String(!!state.loop));
    box.querySelector('#progressRow').hidden = !state.len;
    if (!state.len) return;
    const seek = box.querySelector('#seek'), pct = Math.min(100, state.pos / state.len * 100);
    seek.value = Math.round(pct * 10);
    const to = getComputedStyle(seek).direction === 'rtl' ? 'left' : 'right';
    seek.style.backgroundImage = 'linear-gradient(to ' + to + ',var(--gold,#edcb83) ' + pct + '%,var(--line,#232c36) ' + pct + '%)';
    box.querySelector('#elapsed').textContent = mmss(state.pos);
    box.querySelector('#duration').textContent = mmss(state.len);
  }
  const padHTML = () =>
        '<div id="tvPad" hidden><div class="tv-info"><div id="tvNow"><p id="tvOver"></p><p id="tvBig"></p></div>' +
          '<p id="tvSub"></p></div>' +
        // laid out as on the TV's own remote, whatever the language; it never moves between modes
        '<div class="tv-controls" dir="ltr">' +
          rocker('الصوت', button('louder', 'bigger', 'رفع الصوت'), button('quieter', 'smaller', 'خفض الصوت')) +
          '<div class="tv-cross">' + button('key:up', 'up', 'أعلى', 'u') + button('key:left', 'left', 'يسار', 'l') +
            button('key:ok', '', 'اختيار', 'ok') + button('key:right', 'right', 'يمين', 'r') +
            button('key:down', 'down', 'أسفل', 'd') + '</div>' +
          rocker('الخط', button('font:up', 'bigger', 'تكبير الخط'), button('font:down', 'smaller', 'تصغير الخط')) + '</div>' +
        row(button('key:back', 'back', 'رجوع') + button('menu', 'menu', 'القائمة') + button('view:two', 'two', 'صفحتان'), ' tv-keys') +
        // at the thumb: the pages, or the player while listening
        '<div class="tv-zone"><div class="tv-row" id="tvPages">' + button('page:prev', 'pagePrev', 'الصفحة السابقة') +
          button('page:next', 'pageNext', 'الصفحة التالية') + '</div>' +
          '<div id="tvPlayer"><div class="tv-row">' + button('repeat', 'repeat', 'التكرار', 'round side') +
            button('prev', 'prev', 'الآية السابقة', 'round turn') + button('play', 'play', 'تشغيل', 'round') +
            button('next', 'next', 'الآية التالية', 'round turn') + button('reciters', 'reciter', 'القارئ', 'round side') +
          '</div></div></div>' +
        '<div class="tv-modes">' + button('open:mushaf', 'mushaf', 'المصحف') + button('open:listen', 'listen', 'الاستماع') +
          button('open:athkar', 'athkar', 'الأذكار') + button('open:prayer', 'prayer', 'الصلاة') + '</div></div>';
  // the remote as it looks once paired: a picture to look at, so nothing in it can be pressed
  function peek(withAthkar){
    const box = document.createElement('div');
    box.innerHTML = padHTML();
    box.firstChild.removeAttribute('hidden');
    for (const b of box.querySelectorAll('button')){ b.removeAttribute('data-tv'); b.tabIndex = -1; }
    if (!withAthkar) box.querySelector('.tv-modes').children[2].remove();
    box.querySelector('#tvOver').textContent = surahName(2);
    box.querySelector('#tvBig').textContent = t('صفحة') + ' ' + uiNum(5);
    // the live remote finds its parts by id, so the picture must not carry the same ones
    for (const part of box.querySelectorAll('[id]')){ part.dataset.shot = part.id; part.removeAttribute('id'); }
    return '<div class="tv-peek" aria-hidden="true"><div class="menu tv-remote-sheet tv-shot">' + box.innerHTML + '</div></div>';
  }
  const step = (n, title, sub, art) => '<div class="tv-step"><b>' + uiNum(n) + '</b><p><strong>' + t(title) + '</strong><span>' +
    t(sub) + '</span></p>' + (art || '') + '</div>';
  window.qtvRemoteGuide = {peek, step};
  if (!window.QTV_APP) return;
  function draw(){
    clearTimeout(timer);
    last = null;
    const body = saved()
      ? '<div class="tv-top"><p id="tvSay" role="status"></p>' + button('ask', '', 'التلفاز', 'chip') + '</div>' +
        padHTML() +
        '<div class="tv-ask" role="dialog" aria-label="' + t('فصل التلفاز؟') + '" hidden><div><p>' + t('فصل التلفاز؟') + '</p>' +
          row(button('keep', '', 'إلغاء') + button('forget', '', 'فصل', 'main')) + '</div></div>' +
        '<div class="tv-ask tv-pick" role="dialog" aria-label="' + t('القارئ') + '" hidden><div><p>' + t('القارئ') + '</p>' +
          '<div class="tv-list"></div>' + button('unpick', '', 'إلغاء') + '</div></div>'
      : '<div class="tv-intro"><h3>' + t('اجعل هاتفك ريموتًا') + '</h3>' +
        '<p>' + t('للقارئ على التلفاز أو الموقع، من أي شبكة.') + '</p>' +
        step(1, 'على التلفاز أو الموقع', 'القائمة ← «ريموت الساعة والهاتف» ← «اعرض رمزًا»', '<i class="tv-screen" dir="ltr">482 715</i>') +
        step(2, 'اكتب الرمز هنا', 'ينتهي بعد ٥ دقائق') +
        step(3, 'اضغط «نعم» على الشاشة', 'مرة واحدة فقط، ثم يظهر الريموت') +
        peek(true) + '<p class="tv-after">' + t('الريموت بعد الاقتران') + '</p>' +
        '<input id="tvCode" inputmode="numeric" autocomplete="off" dir="ltr" aria-label="' + t('رمز التلفاز') + '">' +
        button('join', '', 'اتصال', 'main') + '<p id="tvSay" role="status"></p></div>';
    openOverlay('tvremote', t('ريموت التلفاز'), '<div class="about menu tv-remote-sheet' + (saved() ? '' : ' intro') + '">' + body + '</div>', '');
    if (saved()) $('#tvPad').appendChild(appPlayer());
    for (const b of $('#ovBody').querySelectorAll('[data-tv]')) b.onclick = () => press(b.dataset.tv);
    if (saved()){ paint(); poll(); }
  }
  // the solid button (play, while listening), what is dimmed, and what the top says: all follow the mode
  function paint(){
    const state = last || {}, reading = view === 'mushaf' || view === 'listen';
    $('.tv-remote-sheet').dataset.view = view;
    $('#tvPlayer [data-tv="play"]').classList.toggle('main', view === 'listen');
    for (const b of $('#ovBody').querySelectorAll('[data-tv^="open:"]'))
      b.setAttribute('aria-pressed', String(b.dataset.tv === 'open:' + view));
    for (const b of $('#ovBody').querySelectorAll('[data-tv^="page:"], [data-tv="view:two"]')) b.disabled = !reading;
    // the TV only sizes the text of a single page
    for (const b of $('#ovBody').querySelectorAll('[data-tv^="font:"]')) b.disabled = !!state.two;
    $('[data-tv="open:athkar"]').hidden = state.kind === 'tv';   // the TV apps have no adhkar
    $('[data-tv="view:two"]').setAttribute('aria-pressed', String(!!state.two));
    $('[data-tv="ask"] .lbl').textContent = t(state.kind === 'web' ? 'الموقع' : 'التلفاز');
    if (!last) return;
    const ayah = state.s ? t('الآية') + ' ' + uiNum(state.a || 1) : '';
    $('#tvOver').textContent = view === 'mushaf' ? state.at : view === 'listen' ? state.voice || '' : t('على التلفاز');
    $('#tvBig').textContent = view === 'mushaf' ? t('صفحة') + ' ' + uiNum(state.page) :
      view === 'listen' ? state.name || state.at : t(view === 'athkar' ? 'الأذكار' : 'الصلاة');
    // under the page, what the TV's own player has on
    const on = state.s ? state.name + ' · ' + uiNum(state.a || 1) + ' — ' + state.voice : '';
    $('#tvSub').textContent = view === 'mushaf' ? on : view === 'listen' ? ayah : t('تنقّل بالأسهم');
    $('#tvPlayer [data-tv="repeat"]').setAttribute('aria-pressed', String(!!state.loop));
    paintPlayer(state);
    const play = $('#tvPlayer [data-tv="play"]');
    play.querySelector('path').setAttribute('d', ICONS[playing ? 'pause' : 'play']);
    play.querySelector('.lbl').textContent = t(playing ? 'إيقاف مؤقت' : 'تشغيل');
  }
  const post = (path, body, token) => fetch(base + path, {method: 'POST', body, cache: 'no-store',
    headers: token ? {Authorization: 'Bearer ' + token} : {}});

  async function ask(command){
    const pair = saved();
    if (!pair) return;
    let state;
    try {
      const reply = await post(pair.room + '/cmd', command, pair.token);
      if (reply.status === 401){ store.set(KEY, null); if (up()){ draw(); say('أنهى التلفاز الاقتران.'); } return; }
      if (!reply.ok) throw Error('relay ' + reply.status);
      state = await reply.json();
    } catch (e){ console.warn('tv remote', e); if (up()) say('تعذّر الاتصال. حاول مجددًا.'); return; }
    if (!up() || !saved()) return;
    if (state.list) return reciters(state.list);
    $('#tvPad').hidden = !state.open;
    say(state.pending ? 'اقبل على التلفاز' : state.open ? '' : 'افتح القارئ على التلفاز');
    if (!state.open) return;
    playing = state.mode === 'playing' || state.mode === 'loading';
    last = state;
    paint();
  }
  function reciters(list){
    const box = $('.tv-pick .tv-list');
    box.textContent = '';
    for (const [id, name] of list){
      box.insertAdjacentHTML('beforeend', '<button type="button" class="it" data-tv="reciter:' + +id + '"><span class="lbl"></span></button>');
      const b = box.lastChild;
      b.textContent = name;
      b.setAttribute('aria-pressed', String(!!last && last.rid === id));
      b.onclick = () => press(b.dataset.tv);
    }
    $('.tv-pick').hidden = false;
  }
  async function poll(){
    await ask('state');
    clearTimeout(timer);
    if (up() && saved()) timer = setTimeout(poll, 1500);
  }
  async function join(){
    const code = $('#tvCode').value.replace(/\D/g, '');
    if (code.length !== 6) return say('الرمز غير صحيح');
    try {
      const reply = await post('join', code);
      if (!reply.ok) return say(reply.status === 429 ? 'محاولات كثيرة. انتظر قليلًا.' : 'الرمز غير صحيح');
      const {room, token} = await reply.json();
      store.set(KEY, {room, token});
      draw();
    } catch (e){ console.warn('tv remote', e); say('تعذّر الاتصال. حاول مجددًا.'); }
  }
  function press(act){
    if (act === 'join') return join();
    if (act === 'ask' || act === 'keep'){
      $('.tv-ask:not(.tv-pick)').hidden = act === 'keep';
      return $(act === 'ask' ? '[data-tv="keep"]' : '[data-tv="ask"]').focus({preventScroll: true});
    }
    if (act.startsWith('open:')){ view = act.slice(5); paint(); }
    if (act === 'forget'){
      const pair = saved();    // tell the relay, or this pairing keeps one of the screen's four places
      if (pair) post(pair.room + '/cmd', 'bye', pair.token).catch(e => console.warn('tv remote', e));
      store.set(KEY, null);
      return draw();
    }
    if (act === 'unpick' || act.startsWith('reciter:')) $('.tv-pick').hidden = true;
    if (act === 'unpick') return;
    if (act === 'repeat') return ask('repeat:' + (last && last.loop ? 'off' : 'on'));
    ask(act === 'play' && playing ? 'pause' : act);
  }
  window.qtvTvRemote = {open: draw};
})();

/* The watch remote on a TV or the website (relay/remote.mjs). The screen shows a code, says
   yes to the watch once, and from then on answers its commands. Nothing connects until a
   watch has been paired or a code is asked for. */
(() => {
  window.QTV_REMOTE_URL = window.QTV_REMOTE_URL || 'wss://aldaffatain.com/relay/remote/';
  const url = /^wss?:/.test(window.QTV_REMOTE_URL) ? window.QTV_REMOTE_URL : '';
  if (!url || window.QTV_APP){ window.QTV_REMOTE_URL = ''; return; }   // the phone app is reached directly
  const KEY = 'watch';
  const reader = state;                      // the page's own state
  let socket = null, retry = null, wait = 1000, beat = null;
  let view = {step: 'off'};
  const saved = () => store.get(KEY, null);
  const id = () => btoa(String.fromCharCode.apply(null, crypto.getRandomValues(new Uint8Array(16))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  function now(){
    const reply = window.qtvRemote('state');
    const flat = PAGE_START[reader.page - 1];
    let surah = 1;
    while (surah < SURAH_COUNT.length && SURAH_FIRST[surah] <= flat) surah++;
    return Object.assign(reply, {page: reader.page, at: surahName(surah), kind: window.QTV_WEB ? 'web' : 'tv', two: reader.mode === 'spread'});
  }
  let audioService = null;                     // held until the TV has answered
  // the TV's own volume; a browser has no way to reach it
  function loudness(up){
    if (window.QtvVolumeNative) window.QtvVolumeNative.step(up);
    else if (window.PalmServiceBridge){
      audioService = new window.PalmServiceBridge();
      audioService.call('luna://com.webos.service.audio/master/volume' + (up ? 'Up' : 'Down'), '{}');
    }
  }
  // the TV remote's own keys, so the phone can walk anything on the screen
  const KEYS = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Backspace'};
  function key(name){
    // saying yes to another remote stays with someone at the screen
    if (!KEYS[name] || (name === 'ok' && ov.open && ov.mode === 'watch')) return;
    const at = document.activeElement || document.body;
    const down = new KeyboardEvent('keydown', {key: KEYS[name], bubbles: true, cancelable: true});
    // a made-up key press does not click a focused button by itself
    if (at.dispatchEvent(down) && name === 'ok' && at.matches('button,a[href],summary')) at.click();
    at.dispatchEvent(new KeyboardEvent('keyup', {key: KEYS[name], bubbles: true}));
  }
  function run(command){
    const [word, value] = command.split(':');
    if (word === 'page') goPage(Math.min(NPAGES, Math.max(1, reader.page + (value === 'next' ? 1 : -1) * shownPages().length)));
    else if (word === 'open'){
      closeOverlay();
      if (value === 'athkar' && typeof showAthkar === 'function') showAthkar();
      else if (value === 'prayer') window.qtvAdhan && window.qtvAdhan.open(undefined, null);
      else if (value === 'listen') return Object.assign(window.qtvRemote('play'), {page: reader.page});
      else goPage(reader.page);
    } else if (word === 'louder' || word === 'quieter') loudness(word === 'louder');
    else if (word === 'key') key(value);
    else if (word === 'font') changeFont(value === 'up' ? 1 : -1);
    else if (word === 'menu'){ if (ov.open) closeOverlay(); else showMenu(); }
    else if (word === 'view'){
      closeOverlay();
      if (prayerView && window.prayerMode) window.prayerMode.setEnabled(false);
      toggleMode();
    }
    else if (word !== 'state'){
      const answer = window.qtvRemote(command);
      if (answer.list) return answer;
    }
    return now();
  }
  const send = message => { if (socket && socket.readyState === 1) socket.send(JSON.stringify(message)); };
  function connect(then){
    const pair = saved() || {room: id(), key: id(), paired: false};
    store.set(KEY, pair);
    clearTimeout(retry);
    if (socket && socket.readyState < 2){ if (then && socket.readyState === 1) then(); return; }
    socket = new WebSocket(url + pair.room + '/screen?key=' + pair.key);
    socket.onopen = () => {
      wait = 1000;
      clearInterval(beat);
      beat = setInterval(() => send({t: 'ping'}), 50000);       // idle sockets are dropped on the way
      if (then) then();
    };
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.t === 'cmd') send({t: 'reply', id: message.id, state: run(message.c)});
      else if (message.t === 'code') show({step: 'code', code: message.code});
      else if (message.t === 'ask') show({step: 'ask', watch: message.w, phone: message.phone}, true);
    };
    socket.onclose = () => {
      clearInterval(beat);
      if (view.step === 'wait' || view.step === 'code') show({step: 'fail'});
      if (saved() && saved().paired){
        retry = setTimeout(() => connect(), wait);
        wait = Math.min(wait * 2, 60000);
      }
    };
  }
  const button = (act, label) => '<button type="button" class="it" data-watch="' + act + '">' +
    '<span class="lbl">' + t(label) + '</span></button>';
  // before anything is paired: the three steps, and what the phone will show
  function guide(){
    const {peek, step} = window.qtvRemoteGuide;
    return '<div class="watch-guide"><p>' + t('اجعل هاتفك أو ساعتك ريموتًا لهذه الشاشة.') + '</p><div class="tv-steps">' +
      step(1, 'اضغط «اعرض رمزًا»', 'يظهر هنا رمز من ٦ أرقام') +
      step(2, 'اكتبه في هاتفك', 'تطبيق القرآن ← «ريموت التلفاز»، أو تطبيق الساعة') +
      step(3, 'اضغط «نعم» هنا', 'مرة واحدة، ثم يتصل مباشرة') + '</div>' +
      '<div class="tv-get">' + peek(!!window.QTV_WEB) + '<p><strong>' + t('ما ستجده في هاتفك') + '</strong><span>' +
        t('تقليب الصفحات، والتشغيل والإيقاف، واختيار القارئ، والصوت، وحجم الخط، والتنقّل في القوائم.') + '</span></p></div>' +
      button('new', 'اعرض رمزًا') + '</div>';
  }
  function show(next, open){
    view = next;
    if (!open && !(ov.open && ov.mode === 'watch')) return;
    const paired = saved() && saved().paired;
    const body = view.step === 'code'
      ? '<p>' + t('اكتب هذا الرمز في ساعتك أو هاتفك') + '</p><p id="watchCode" dir="ltr" style="font-size:2.6em;letter-spacing:.15em;text-align:center">' +
        view.code.slice(0, 3) + ' ' + view.code.slice(3) + '</p><p>' + t('ينتهي بعد ٥ دقائق') + '</p>'
      : view.step === 'ask' ? '<p>' + t(view.phone ? 'السماح لهاتف بالتحكم؟' : 'السماح لساعة بالتحكم؟') + '</p>' + button('yes', 'نعم') + button('no', 'لا')
      : view.step === 'wait' ? '<p>' + t('جارٍ التحضير…') + '</p>'
      : view.step === 'fail' ? '<p>' + t('تعذّر الاتصال. حاول مجددًا.') + '</p>' + button('new', 'رمز جديد')
      : view.step === 'off' && !paired ? guide()
      : (view.step === 'done' ? '<p>✓ ' + t(view.phone ? 'الهاتف متصل' : 'الساعة متصلة') + '</p>' : '') +
        button('new', paired ? 'إضافة جهاز آخر' : 'اعرض رمزًا') + (paired ? button('forget', 'إلغاء الاقتران') : '');
    openOverlay('watch', t('ريموت الساعة والهاتف'), '<div class="about menu watch-sheet">' + body + '</div>', '');
    for (const b of $('#ovBody').querySelectorAll('[data-watch]')) b.onclick = () => press(b.dataset.watch);
    collectItems('[data-watch]');        // the TV remote's arrows and OK walk these
    const first = $('#ovBody [data-watch]');
    if (first) first.focus({preventScroll: true});
  }
  function press(act){
    if (act === 'new'){
      show({step: 'wait'});
      connect(() => send({t: 'code'}));
    } else if (act === 'yes'){
      send({t: 'allow', w: view.watch});
      store.set(KEY, Object.assign(saved(), {paired: true}));
      show({step: 'done', phone: view.phone});
    } else if (act === 'no'){
      send({t: 'deny', w: view.watch});
      show({step: 'off'});
    } else if (act === 'forget'){
      send({t: 'forget'});
      store.set(KEY, null);
      if (socket) socket.close();
      socket = null;
      show({step: 'off'});
    }
  }
  window.qtvWatch = {open: () => { show({step: 'off'}, true); if (saved() && saved().paired) connect(); }};
  if (saved() && saved().paired) connect();
})();
