import {normalizeWord, locateRecitation} from './prayer-follow.js?v=175';

const reader = window.prayerReader;
if (reader){
  const dialog = document.createElement('dialog');
  dialog.id = 'prayerSetup';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'prayerTitle');
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const browserAvailable = window.isSecureContext && typeof BrowserRecognition === 'function';
  dialog.innerHTML = `<form method="dialog">
    <h2 id="prayerTitle">وضع الصلاة</h2>
    <p>يتابع قراءتك ويقلب الصفحة عند تأكيد آخر كلماتها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.</p>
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
  control.title = 'وضع الصلاة';
  control.setAttribute('aria-label', 'وضع الصلاة');
  control.setAttribute('aria-pressed', 'false');
  control.setAttribute('aria-haspopup', 'dialog');
  control.innerHTML = '<span class="prayer-mic" aria-hidden="true"></span>';
  const announcement = document.createElement('span');
  announcement.id = 'prayerStatus';
  announcement.setAttribute('role', 'status');
  document.body.append(dialog, control, announcement);
  const $ = selector => document.querySelector(selector);
  let session = null, turning = false;
  const status = text => { $('#prayerStatus').textContent = text; };
  const error = text => { $('#prayerError').textContent = text; };
  const targets = page => reader.words(page).map(word => ({...word, normalized:normalizeWord(word.text)}));

  const consent = $('#prayerConsent');
  consent.onchange = () => { if (!consent.checked) reader.saveConsent(false); };
  consent.disabled = $('#prayerStart').disabled = !browserAvailable;

  function show(){
    if (session) stop();
    reader.closeMenu();
    error(browserAvailable ? '' : 'التعرّف على الصوت غير متاح. افتح القارئ عبر HTTPS في متصفح يدعم التعرّف على الكلام.');
    consent.checked = reader.savedConsent();
    dialog.showModal();
  }
  function clearHighlight(){
    document.querySelectorAll('.prayer-word').forEach(el => {
      el.classList.remove('prayer-word');
      el.removeAttribute('aria-current');
    });
    document.querySelectorAll('.prayer-ayah').forEach(el => el.classList.remove('prayer-ayah'));
  }
  function paint(word){
    clearHighlight();
    reader.highlight(word.ref);
    for (const verse of document.querySelectorAll('.v[data-r="' + word.ref + '"], [data-tr="' + word.ref + '"]'))
      verse.classList.add('prayer-ayah');
    const element = reader.findWord(word.ref, word.index);
    if (element){
      element.classList.add('prayer-word');
      element.setAttribute('aria-current', 'true');
    }
    return element;
  }
  function stop(message = ''){
    const old = session;
    session = null;
    if (old){
      clearTimeout(old.restartTimeout);
      old.recognition?.abort();
    }
    document.documentElement.classList.remove('prayer-listening');
    control.setAttribute('aria-pressed', 'false');
    status('');
    clearHighlight();
    reader.highlight(null);
    if (message){ show(); error(message); }
  }
  function accept(s, data, final = true){
    if (session !== s) return;
    if (typeof data.text !== 'string' || data.text.length > 4000) throw Error('Invalid recognition response');
    if (data.text === s.lastText && final === s.lastFinal) return;
    s.lastText = data.text;
    s.lastFinal = final;
    const heard = data.text.trim().split(/\s+/);
    const search = s.cursor === null ? s.target.filter(w => reader.pages().includes(w.page)) : s.target;
    // The decoder's last subword may still be changing. Try one earlier word for highlighting only.
    const confirmed = locateRecitation(search, heard, s.cursor);
    const found = confirmed ?? locateRecitation(search, heard.slice(0, -1), s.cursor);
    if (found === null){
      status('الميكروفون يعمل — بانتظار عبارة واضحة');
      return;
    }
    const position = s.target.indexOf(search[found]);
    // Recognition may revise or repeat a phrase. Repeated results never turn twice.
    s.cursor = position;
    const word = s.target[position];
    const continuous = reader.continuous();
    if (!continuous && !reader.pages().includes(word.page)) return;
    if (continuous && word.page < s.page) return;
    if (continuous) reader.follow(word.page, word.ref);
    const element = paint(word);
    element?.scrollIntoView({block:'nearest', inline:'nearest'});
    status('يتابع القراءة');
    const last = continuous ? word.page : Math.max(...reader.pages());
    if (continuous && last > s.page){
      s.page = last;
      s.target = targets(last);
      s.cursor = s.target.findIndex(w => w.ref === word.ref && w.index === word.index);
    }
    if (final && confirmed !== null && word.page === last &&
        (s.cursor === s.target.length - 1 || s.target[s.cursor + 1]?.page > last)){
      if (last === reader.pageCount){ stop(); return; }
      turning = true;
      try {
        if (continuous){
          s.page = last + 1;
          reader.follow(s.page);
        } else reader.goPage(last + 1);
      } finally { turning = false; }
      // Include the previous page for the overlapping audio window and repeated phrases.
      s.target = targets(continuous ? s.page : undefined);
      s.cursor = s.target.findIndex(w => w.ref === word.ref && w.index === word.index);
      status('تم تقليب الصفحة — تابع القراءة');
    }
  }
  function beginSession(){
    stop();
    reader.stopPlayback();
    const s = {target:targets(), cursor:null, page:Math.min(...reader.pages())};
    session = s;
    dialog.close();
    document.documentElement.classList.add('prayer-listening');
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
        status('الميكروفون يعمل — اقرأ من الصفحة الظاهرة');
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
  control.onclick = () => { if (session) stop(); else show(); };
  // Reader shortcuts must not cancel native dialog/input behavior (especially Escape).
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => control.focus());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) stop();
  });
  addEventListener('pagehide', () => stop());
  $('#playRange').addEventListener('click', () => stop(), {capture:true});
  // A re-render (fonts, resize, paper choice) must not leave the highlight on a detached node.
  new MutationObserver(() => {
    if (!session || session.cursor === null) return;
    const word = session.target[session.cursor];
    const element = word && reader.findWord(word.ref, word.index);
    if (element && !element.classList.contains('prayer-word')) paint(word);
  }).observe(document.querySelector('#spread'), {childList:true, subtree:true});
  window.prayerMode = {
    enabled: reader.showControl,
    setEnabled(enabled){
      reader.saveControl(enabled);
      control.hidden = !enabled;
      if (!enabled) stop();
    },
    onNavigate(){ if (!turning) stop(); }
  };
}
