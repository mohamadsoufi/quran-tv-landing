import {normalizeWord, locateRecitation, missedWords} from './prayer-follow.js?v=bf276dbccaf3da5b';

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
  // تسميع's way out, named by its own button beside the mic
  const quit = document.createElement('button');
  quit.id = 'tasmeeStop';
  quit.type = 'button';
  quit.hidden = true;
  quit.title = 'إيقاف التسميع';
  quit.setAttribute('aria-label', 'إيقاف التسميع');
  quit.innerHTML = '<b>إيقاف التسميع</b><span aria-hidden="true"></span>';
  // the same ayahs from the top, hidden again
  const again = document.createElement('button');
  again.id = 'tasmeeAgain';
  again.type = 'button';
  again.hidden = true;
  again.title = 'إعادة التسميع';
  again.setAttribute('aria-label', 'إعادة التسميع');
  again.innerHTML = '<b>إعادة التسميع</b><span aria-hidden="true">↻</span>';
  document.body.append(dialog, control, quit, again, announcement);
  // built after the page was translated; the interface language decides its direction
  window.trNode?.(dialog);
  window.trNode?.(quit);
  window.trNode?.(again);
  if (window.t) for (const name of ['title', 'aria-label'])   // trNode skips its root's own attributes
    for (const button of [control, quit, again]) button.setAttribute(name, window.t(button.getAttribute(name)));
  const $ = selector => document.querySelector(selector);
  let session = null, turning = false, hiding = false;   // hiding: تسميع
  let passage = null;   // تسميع of chosen ayahs: flat indexes {from, to}; none means from this page on
  const tr = text => window.t ? window.t(text) : text;
  const status = text => { $('#prayerStatus').textContent = tr(text); };
  const label = text => { control.title = tr(text); control.setAttribute('aria-label', tr(text)); };
  const error = text => { $('#prayerError').textContent = tr(text); };
  const targets = page => reader.words(page).map(word => ({...word, normalized:normalizeWord(word.text)}));

  const consent = $('#prayerConsent');
  consent.onchange = () => { if (!consent.checked) reader.saveConsent(false); };
  consent.disabled = $('#prayerStart').disabled = !browserAvailable;

  function show(tasmee = false){
    if (session) stop();
    hiding = tasmee;
    if (!tasmee) passage = null;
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
      label('ميكروفون وضع الصلاة');
      control.hidden = !reader.showControl();
      control.classList.remove('docked');
      control.removeAttribute('aria-expanded');
      control.setAttribute('aria-haspopup', 'dialog');
      quit.hidden = again.hidden = true;
    }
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
  // nothing before the chosen ayah is matched or marked: the surah before may share its words
  const within = (s, page) => targets(page).filter(word => !s.tasmee || word.flat >= s.from);
  // The ayah being recited is finished once its last word is heard along with most of it, though no
  // run of three words lines up. After a pause, a misheard last word counts too. Its index, or null.
  function finishedAyah(s, said, final){
    if (s.revealed > s.end) return null;
    const from = s.target.findIndex(word => word.flat >= s.revealed);
    if (from < 0) return null;
    let to = from;
    while (s.target[to + 1]?.ref === s.target[from].ref) to++;
    const count = to - from + 1, tail = said.slice(s.spent).slice(-(count + 2));
    const missed = missedWords(s.target, tail, from, to), heard = count - missed.length;
    if (!missed.includes(to)) return heard >= Math.ceil(count * .6) ? to : null;
    const after = final && count > 2 && missed.length === 1 &&
      !missedWords(s.target, tail.slice(0, -1), to - 1, to - 1).length;    // something followed the word before
    return after ? to : null;
  }
  function reveal(s, heard, final){
    if (s.stale){       // the reader turned the page: listen to the words now on screen
      s.stale = false;
      s.target = within(s);
      const next = s.target.findIndex(word => word.flat >= s.revealed);
      s.cursor = next > 0 ? next - 1 : null;
      s.judged = null;
      s.before = '';
    }
    const confirmed = locateRecitation(s.target, heard, s.cursor);
    const position = confirmed ?? locateRecitation(s.target, heard.slice(0, -1), s.cursor);
    const said = `${s.before} ${s.lastText}`.trim().split(/\s+/);
    const before = s.revealed;
    if (position !== null){
      s.cursor = position;
      const word = s.target[position];
      if (final && confirmed !== null) judge(s, position);
      // an ayah appears once its last word is reached; never hide one again
      const done = s.target[position + 1]?.ref !== word.ref;
      s.revealed = Math.max(s.revealed, word.flat + (done ? 1 : 0));
      // these words are used up: they cannot also finish the next ayah
      if (done && s.revealed > before) s.spent = said.length - (confirmed === null ? 1 : 0);
    }
    const end = s.revealed === before ? finishedAyah(s, said, final) : null;
    if (end !== null){
      s.cursor = end;
      if (final) judge(s, end);
      s.revealed = s.target[end].flat + 1;
      s.spent = said.length;
    }
    if (position === null && end === null){ status('الميكروفون يعمل — بانتظار عبارة واضحة'); return; }
    reader.veil(s.revealed, s.end);
    status('يتابع القراءة');
    const word = s.target[s.cursor], sure = final && (end !== null || confirmed !== null);
    if (s.revealed > s.end && !s.finished){
      s.finished = true;
      quit.hidden = again.hidden = false;          // done: offer another go without hunting for it
      control.setAttribute('aria-expanded', 'true');
      reader.notice('أتممت المقطع');
    }
    const retarget = page => {
      const at = s.target[s.cursor];
      s.target = within(s, page);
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
      if (word.page > last && sure && !s.turnTimeout) turn(word.page);
      return;
    }
    if (sure && word.page === last &&
        (s.cursor === s.target.length - 1 || s.target[s.cursor + 1].page > last)){
      if (last === reader.pageCount){ stop(); return; }
      // hold the page long enough to see its last ayah appear
      if (!s.turnTimeout) s.turnTimeout = setTimeout(turn, 1500, last + 1);
    }
  }
  // after each confirmed phrase, mark what was skipped or said wrong since the last one
  function judge(s, to){
    const key = word => word.flat * 1000 + word.index;
    let from = s.judged === null ? Math.max(0, to - 31) : s.target.findIndex(word => key(word) > s.judged);
    if (from < 0 || from > to) return;
    let missed = missedWords(s.target, `${s.before} ${s.lastText}`.split(/\s+/), from, to);
    // where the reader started is unknown: nothing before their first matched word counts
    if (s.judged === null) while (missed[0] === from){ missed.shift(); from++; }
    s.judged = key(s.target[to]);
    // opening letters (الٓمٓ) are spelled out aloud, so they cannot be compared
    const letters = word => !word.index && /\u0653/.test(word.text) && word.normalized.length <= 5 &&
      +word.ref.split(':')[1] <= 2;
    reader.miss(missed.map(i => s.target[i]).filter(word => !letters(word)));
  }
  function beginSession(){
    stop();
    reader.stopPlayback();
    if (hiding) reader.closePlayer();     // تسميع is the microphone alone: no player on screen
    const chosen = hiding ? passage : null;
    if (chosen) reader.openAyah(chosen.from);
    const s = {from:chosen ? chosen.from : 0, start:chosen ? chosen.from : reader.firstFlat(), cursor:null, page:Math.min(...reader.pages()),
      tasmee:hiding, revealed:chosen ? chosen.from : reader.firstFlat(), end:chosen ? chosen.to : Infinity,
      judged:null, before:'', spent:0};
    s.target = within(s);
    session = s;
    if (dialog.open) dialog.close();
    reader.keepAwake();
    if (s.tasmee){
      // tucked into the screen's edge so it covers no ayah; a tap brings out the way to stop
      control.hidden = false;
      control.classList.add('docked');
      control.setAttribute('aria-expanded', 'false');
      control.removeAttribute('aria-haspopup');
      label('خيارات التسميع');
      reader.veil(s.revealed, s.end);
    }
    control.setAttribute('aria-pressed', 'true');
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
          s.before = `${s.before} ${s.lastText || ''}`.slice(-4000);   // a restart empties the transcript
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
  // a chosen passage: with consent already given it opens the microphone at once
  function startTasmee(from, to = Infinity){
    stop();
    passage = {from, to};
    if (!browserAvailable || !reader.savedConsent()){ show(true); return; }
    hiding = true;
    reader.closeMenu();
    startBrowser(beginSession());
  }
  quit.onclick = () => stop();
  again.onclick = () => startTasmee(session.start, session.end);
  control.onclick = () => {
    if (session?.tasmee){
      quit.hidden = again.hidden = !quit.hidden;
      control.setAttribute('aria-expanded', String(!quit.hidden));
    }
    else if (session) stop();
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
    startTasmee, stopTasmee:() => stop(), tasmeeOn:() => !!session?.tasmee,
    onNavigate(){
      if (turning) return;
      // تسميع outlives a page change, so its red words are still there on the way back
      if (!session?.tasmee) return stop();
      clearTimeout(session.turnTimeout);
      session.turnTimeout = null;
      session.stale = true;
    }
  };
}
