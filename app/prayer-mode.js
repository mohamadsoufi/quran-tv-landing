import {normalizeWord, locateRecitation} from './prayer-follow.js?v=f48a64c5a55aaaea';

const reader = window.prayerReader;
if (reader){
  const dialog = document.createElement('dialog');
  dialog.id = 'prayerSetup';
  dialog.setAttribute('aria-labelledby', 'prayerTitle');
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const browserAvailable = window.isSecureContext && typeof BrowserRecognition === 'function';
  dialog.innerHTML = `<form method="dialog">
    <h2 id="prayerTitle">وضع الصلاة</h2>
    <p id="prayerAbout">يتابع قراءتك ويمرّر النص إلى الصفحة التالية عند تأكيد آخر كلماتها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.</p>
    <label for="prayerConsent" class="prayer-consent"><input id="prayerConsent" type="checkbox" required>
      <span>أوافق على استخدام الميكروفون. قد يرسل المتصفح الصوت إلى مزود خدمة التعرّف؛ لا يُرسل الصوت إلى خادم تطبيق القرآن.</span></label>
    <p id="prayerError" role="alert"></p>
    <div class="prayer-buttons"><button id="prayerStart" type="button">ابدأ الاستماع</button>
      <button value="cancel">إلغاء</button></div>
  </form>`;
  const control = document.createElement('button');
  control.id = 'prayerToggle';
  control.type = 'button';
  control.hidden = !reader.showControl();
  control.title = 'ميكروفون وضع الصلاة';
  control.setAttribute('aria-label', 'ميكروفون وضع الصلاة');
  control.setAttribute('aria-pressed', 'false');
  control.setAttribute('aria-haspopup', 'dialog');
  control.innerHTML = '<span class="prayer-mic" aria-hidden="true"><span class="prayer-mic-capsule"></span>' +
    '<span class="prayer-mic-cradle"></span><span class="prayer-mic-mute"></span></span>';
  const announcement = document.createElement('span');
  announcement.id = 'prayerStatus';
  announcement.setAttribute('role', 'status');
  const bar = document.createElement('div');
  bar.id = 'prayerBar';
  bar.hidden = true;
  bar.innerHTML = '<span class="prayer-now">' + reader.micIcon + '<b id="prayerSurah"></b>' +
    '<span id="tasmeeStatus" role="status" aria-live="polite"></span></span>' +
    '<button id="prayerStop" type="button">إيقاف الميكروفون</button>';
  document.body.append(dialog, control, announcement, bar);
  // built after the page was translated; the interface language decides its direction
  window.trNode?.(dialog);
  if (window.t) for (const name of ['title', 'aria-label'])   // trNode skips its root's own attributes
    control.setAttribute(name, window.t(control.getAttribute(name)));
  window.trNode?.(bar);
  const $ = selector => document.querySelector(selector);
  let session = null, turning = false, hiding = false;   // hiding: تسميع
  const tr = text => window.t ? window.t(text) : text;
  const status = text => { $(session?.tasmee ? '#tasmeeStatus' : '#prayerStatus').textContent = tr(text); };
  const error = text => { $('#prayerError').textContent = tr(text); };
  const targets = page => reader.words(page).map(word => ({...word, normalized:normalizeWord(word.text)}));

  const consent = $('#prayerConsent');
  consent.onchange = () => { if (!consent.checked) reader.saveConsent(false); };
  consent.disabled = $('#prayerStart').disabled = !browserAvailable;

  function show(tasmee = false){
    if (session) stop();
    hiding = tasmee;
    reader.closeMenu();
    $('#prayerTitle').textContent = tr(hiding ? 'التسميع' : 'وضع الصلاة');
    $('#prayerAbout').textContent = tr(hiding
      ? 'اقرأ من حفظك، وتظهر كل آية بعد أن تتمّها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.'
      : 'يتابع قراءتك ويمرّر النص إلى الصفحة التالية عند تأكيد آخر كلماتها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.');
    error(browserAvailable ? '' : 'التعرّف على الصوت غير متاح. افتح القارئ عبر HTTPS في متصفح يدعم التعرّف على الكلام.');
    consent.checked = reader.savedConsent();
    dialog.showModal();
  }
  function stop(message = ''){
    const old = session;
    session = null;
    if (old){
      clearTimeout(old.restartTimeout);
      clearTimeout(old.turnTimeout);
      old.recognition?.abort();
    }
    if (old?.tasmee){
      reader.veil(null);
      document.documentElement.classList.remove('prayer-listening');
      bar.hidden = true;
      control.hidden = !reader.showControl();
      reader.refit();
    }
    $('#tasmeeStatus').textContent = '';
    control.setAttribute('aria-pressed', 'false');
    status('');
    reader.highlight(null);
    if (message) reader.notice(message);
  }
  function accept(s, data, final = true){
    if (session !== s) return;
    if (typeof data.text !== 'string' || data.text.length > 4000) throw Error('Invalid recognition response');
    if (data.text === s.lastText && final === s.lastFinal) return;
    s.lastText = data.text;
    s.lastFinal = final;
    const heard = data.text.trim().split(/\s+/);
    if (s.tasmee) return reveal(s, heard, final);
    const visible = reader.visiblePages();
    const nearby = s.cursor === null ? [] : s.target;
    const visibleWords = visible.flatMap(page => targets(page).filter(word => word.page === page));
    function match(words, cursor = null){
      const confirmed = locateRecitation(words, heard, cursor);
      const index = confirmed ?? locateRecitation(words, heard.slice(0, -1), cursor);
      return index === null ? null : {word:words[index], confirmed:confirmed !== null};
    }
    const local = nearby.length && match(nearby, s.cursor);
    const result = local?.confirmed ? local : match(visibleWords) || local;
    if (!result){
      status('الميكروفون يعمل — بانتظار عبارة واضحة');
      return;
    }
    const {word, confirmed} = result;
    if (word.page < s.page && !visible.includes(word.page)) return;
    if (word.page !== s.page){
      s.page = word.page;
      s.target = targets(s.page);
    }
    s.cursor = s.target.findIndex(w => w.ref === word.ref && w.index === word.index);
    if (s.ref !== word.ref){
      s.ref = word.ref;
      reader.follow(word.page, word.ref);
      reader.highlight(word.ref);
    }
    status('يتابع القراءة');
    const next = s.target[s.cursor + 1];
    if (final && confirmed && s.preparedPage !== s.page && (!next || next.page > s.page)){
      if (s.page === reader.pageCount){ stop(); return; }
      s.preparedPage = s.page;
      reader.prepare(s.page + 1);
      status('الصفحة التالية جاهزة — تابع القراءة');
    }
  }
  // تسميع: show each ayah once it is recited; the page turns, or the continuous view follows
  function reveal(s, heard, final){
    const confirmed = locateRecitation(s.target, heard, s.cursor);
    const position = confirmed ?? locateRecitation(s.target, heard.slice(0, -1), s.cursor);
    if (position === null){ status('الميكروفون يعمل — بانتظار عبارة واضحة'); return; }
    s.cursor = position;
    const word = s.target[position];
    $('#prayerSurah').textContent = reader.surahAt(word.flat);
    // an ayah appears once its last word is reached; never hide one again
    const done = s.target[position + 1]?.ref !== word.ref;
    s.revealed = Math.max(s.revealed, word.flat + (done ? 1 : 0));
    reader.veil(s.revealed);
    status('يتابع القراءة');
    const retarget = page => {
      const at = s.target[s.cursor];
      s.target = targets(page);
      const next = s.target.findIndex(w => w.ref === at.ref && w.index === at.index);
      s.cursor = next < 0 ? null : next;
    };
    if (reader.showControl()){           // the continuous view
      if (s.ref !== word.ref){
        s.ref = word.ref;
        reader.follow(word.page, word.ref);
        retarget(word.page);
      }
      return;
    }
    const last = Math.max(...reader.pages());
    const turn = page => {
      if (session !== s) return;
      s.turnTimeout = null;
      turning = true;
      try { reader.goPage(page); } finally { turning = false; }
      retarget();
      status('تم تقليب الصفحة — تابع القراءة');
    };
    if (!reader.pages().includes(word.page)){
      // the last words of the page were missed: follow the reader onto the next one
      if (word.page > last && final && confirmed !== null && !s.turnTimeout) turn(word.page);
      return;
    }
    if (final && confirmed !== null && word.page === last &&
        (position === s.target.length - 1 || s.target[position + 1].page > last)){
      if (last === reader.pageCount){ stop(); return; }
      // hold the page long enough to see its last ayah appear
      if (!s.turnTimeout) s.turnTimeout = setTimeout(turn, 1500, last + 1);
    }
  }
  function beginSession(){
    stop();
    reader.stopPlayback();
    if (hiding) reader.closePlayer();     // تسميع is the microphone alone: no player on screen
    const s = {target:targets(), cursor:null, page:Math.min(...reader.pages()),
      tasmee:hiding, revealed:reader.firstFlat()};
    session = s;
    if (dialog.open) dialog.close();
    reader.keepAwake();
    if (s.tasmee){
      control.hidden = true;                // the bar carries the stop button
      document.documentElement.classList.add('prayer-listening');
      bar.hidden = false;
      $('#prayerSurah').textContent = reader.surahAt(s.revealed);
      reader.refit();
      reader.veil(s.revealed);
    } else control.setAttribute('aria-pressed', 'true');
    status('بانتظار إذن الميكروفون…');
    return s;
  }
  function startBrowser(s){
    const failBrowser = code => {
      if (session !== s) return;
      console.warn('[prayer] Browser speech recognition stopped:', code);
      const message = {
        'not-allowed':'لم يأذن المتصفح باستخدام الميكروفون. تحقق من إذن الميكروفون.',
        'audio-capture':'تعذّر تشغيل الميكروفون. تحقق من توفره وإذنه.',
        'network':'تعذّر الاتصال بخدمة التعرّف في المتصفح. تحقق من اتصال الإنترنت.',
        'language-not-supported':'خدمة التعرّف في هذا المتصفح لا تدعم اللغة العربية.'
      }[code];
      stop(message || 'توقّف التعرّف عبر المتصفح. أعد المحاولة.');
    };
    try {
      const recognition = s.recognition = new BrowserRecognition();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.onaudiostart = () => {
        if (session !== s) return;
        if (!s.started){
          reader.saveConsent(true);
          s.started = true;
        }
        status(s.tasmee ? 'الميكروفون يعمل — اقرأ من حفظك' : 'الميكروفون يعمل — اقرأ من الصفحة الظاهرة');
      };
      recognition.onresult = ({results, resultIndex}) => {
        let text = '';
        for (let i = 0; i < results.length && session === s; i++){
          const result = results[i], segment = result[0]?.transcript?.trim();
          if (!segment) continue;
          text = `${text} ${segment}`.slice(-4000);
          if (i >= resultIndex) accept(s, {text}, result.isFinal);
        }
      };
      recognition.onerror = ({error:code}) => {
        if (session === s && code !== 'no-speech') failBrowser(code);
      };
      recognition.onend = () => {
        if (session !== s) return;
        status('جارٍ استئناف الاستماع…');
        s.restartTimeout = setTimeout(() => {
          if (session !== s) return;
          s.lastText = undefined;
          try { recognition.start(); } catch { failBrowser('start'); }
        }, 400);
      };
      recognition.start();
    } catch { failBrowser('start'); }
  }
  function start(){
    if (!browserAvailable || !dialog.querySelector('form').reportValidity()) return;
    startBrowser(beginSession());
  }
  $('#prayerStart').onclick = start;
  function startListening(){
    if (session?.tasmee) stop();
    if (session) return;
    hiding = false;
    if (browserAvailable && reader.savedConsent()){
      reader.closeMenu();
      startBrowser(beginSession());
    }
    else show();
  }
  $('#prayerStop').onclick = () => stop();
  // the menu switch: with consent already given it opens the microphone at once
  function toggleTasmee(){
    if (session?.tasmee){ stop(); return; }
    if (!browserAvailable || !reader.savedConsent()){ show(true); return; }
    hiding = true;
    reader.closeMenu();
    startBrowser(beginSession());
  }
  control.onclick = () => {
    if (session) stop();
    else startListening();
  };
  // Reader shortcuts must not cancel native dialog/input behavior (especially Escape).
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => control.focus({preventScroll:true}));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) stop();
  });
  addEventListener('pagehide', () => stop());
  // any playback, from the dock or an ayah, would be heard as the reader's own voice
  document.addEventListener('qtv-play', () => { if (session) stop(); });
  window.prayerMode = {
    enabled: reader.showControl,
    startListening,
    setEnabled(enabled){
      reader.saveControl(enabled);
      control.hidden = !enabled;
      if (!enabled) stop();
    },
    toggleTasmee, tasmeeOn:() => !!session?.tasmee,
    onNavigate(){ if (!turning) stop(); }
  };
}
