import {normalizeWord, locateRecitation, missedWords} from './prayer-follow.js?v=1f0ef32a27cf5fca';
import {listenToQuran} from './quran-listener.js?v=1f0ef32a27cf5fca';
import {listenForTilawa, tasmeeMode} from './tilawa-tasmee.js?v=1f0ef32a27cf5fca';
import {listenForJudgement, judgeAvailable} from './quranlab-judge.js?v=1f0ef32a27cf5fca';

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
    <p id="prayerConsentNote">بالضغط على «أوافق وأبدأ» توافق على استخدام الميكروفون. قد يرسل المتصفح الصوت إلى مزود خدمة التعرّف؛ لا يُرسل الصوت إلى خادم تطبيق القرآن.</p>
    <button id="prayerWithdraw" type="button" hidden>سحب موافقة الميكروفون</button>
    <p id="prayerError" role="alert"></p>
    <div class="prayer-buttons"><button id="prayerStart" type="button">ابدأ الاستماع</button>
      <button value="cancel">إلغاء</button></div>
  </form>`;
  const control = document.createElement('button');
  control.id = 'prayerToggle';
  control.type = 'button';
  control.hidden = !reader.showControl();
  control.className = 'docked';                  // tucked into the screen's edge so it covers no ayah
  control.title = 'خيارات وضع الصلاة';
  control.setAttribute('aria-label', 'خيارات وضع الصلاة');
  control.setAttribute('aria-pressed', 'false');
  control.setAttribute('aria-expanded', 'false');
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
  quit.innerHTML = '<b>إيقاف التسميع</b><span data-icon="stop" aria-hidden="true"></span>';
  // the same ayahs from the top, hidden again
  const again = document.createElement('button');
  again.id = 'tasmeeAgain';
  again.type = 'button';
  again.hidden = true;
  again.title = 'إعادة التسميع';
  again.setAttribute('aria-label', 'إعادة التسميع');
  again.innerHTML = '<b>إعادة التسميع</b><span data-icon="retry" aria-hidden="true"></span>';
  const mute = document.createElement('button');
  mute.id = 'tasmeeMute';
  mute.type = 'button';
  mute.hidden = true;
  mute.title = 'كتم الميكروفون';
  mute.setAttribute('aria-label', 'كتم الميكروفون');
  mute.innerHTML = '<b>كتم الميكروفون</b><span data-icon="mic-off" aria-hidden="true"></span>';
  // shows or hides the ayat: a second tab, just above the mic, while تسميع runs
  const eye = document.createElement('button');
  eye.id = 'tasmeeEye';
  eye.type = 'button';
  eye.hidden = true;
  document.body.append(dialog, control, eye, quit, again, mute, announcement);
  // built after the page was translated; the interface language decides its direction
  window.trNode?.(dialog);
  window.trNode?.(quit);
  window.trNode?.(again);
  window.trNode?.(mute);
  if (window.t) for (const name of ['title', 'aria-label'])   // trNode skips its root's own attributes
    for (const button of [control, quit, again, mute]) button.setAttribute(name, window.t(button.getAttribute(name)));
  const $ = selector => document.querySelector(selector);
  let session = null, turning = false, hiding = false;   // hiding: تسميع
  let passage = null;   // تسميع of chosen ayahs: flat indexes {from, to}; none means from this page on
  let retryPassage = null; // a failed local recitation setup, never a request to send voice elsewhere
  const tr = text => window.t ? window.t(text) : text;
  const status = text => { $('#prayerStatus').textContent = tr(text); };
  const label = text => { control.title = tr(text); control.setAttribute('aria-label', tr(text)); };
  // the three choices behind the mic, worded for the mode that is running
  function choices(open){
    const tasmee = !!session?.tasmee, muted = !!session?.muted, idle = !session;
    for (const [button, text, icon] of [
      [quit, tasmee ? 'إيقاف التسميع' : 'إيقاف وضع الصلاة'],
      [again, tasmee ? 'إعادة التسميع' : idle ? 'ابدأ الاستماع' : 'ابدأ من هنا'],
      [mute, muted ? 'تشغيل الميكروفون' : 'كتم الميكروفون', muted ? 'mic' : 'mic-off'],
    ]){
      button.querySelector('b').textContent = button.title = tr(text);
      button.setAttribute('aria-label', tr(text));
      if (icon) button.querySelector('span').dataset.icon = icon;
      button.hidden = !open || button === mute && idle;   // nothing to mute before it listens
    }
    control.setAttribute('aria-expanded', String(open));
  }
  // muted keeps the session and what it has heard; only the microphone lets go
  function toggleMute(){
    const s = session;
    s.muted = !s.muted;
    if (s.muted){
      judging(s.tasmee ? 'muted' : null);
      if (s.now) reader.now(s.now, true);   // greyed: nothing is listening
      clearTimeout(s.restartTimeout);
      const recognition = s.recognition;
      if (recognition){
        recognition.onresult = recognition.onerror = recognition.onend = recognition.onaudiostart = () => {};
        recognition.abort();
      }
      s.stopModel?.();
      s.stopTilawa?.();
      s.before = `${s.before} ${s.lastText || ''}`.slice(-4000);
      s.lastText = undefined;
      status('الميكروفون مكتوم');
    } else startBrowser(s);
    control.setAttribute('aria-pressed', String(!s.muted));
    choices(true);
  }
  const error = text => { $('#prayerError').textContent = tr(text); };
  const targets = page => reader.words(page).map(word => ({...word, normalized:normalizeWord(word.text)}));

  // starting is the agreement; whoever agreed before can take it back here
  function consentLine(){
    const agreed = reader.savedConsent();
    $('#prayerStart').textContent = tr(agreed ? 'ابدأ الاستماع' : 'أوافق وأبدأ');
    $('#prayerWithdraw').hidden = !agreed;
  }
  $('#prayerWithdraw').onclick = () => { reader.saveConsent(false); consentLine(); };
  $('#prayerStart').disabled = !browserAvailable;

  function show(tasmee = false){
    if (session) stop();
    retryPassage = null;
    $('#prayerAbout').hidden = false;
    $('#prayerConsentNote').hidden = false;
    $('#prayerStart').disabled = !browserAvailable;
    hiding = tasmee;
    if (!tasmee) passage = null;
    reader.closeMenu();
    $('#prayerTitle').textContent = tr(hiding ? 'التسميع' : 'وضع الصلاة');
    $('#prayerAbout').textContent = tr(hiding
      ? 'اقرأ من حفظك، وتظهر كل آية بعد أن تتمّها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.'
      : 'يتابع قراءتك ويمرّر النص إلى الصفحة التالية عند تأكيد آخر كلماتها. قد يتأخر أو يخطئ؛ ليس لتصحيح التجويد.');
    error(browserAvailable ? '' : 'التعرّف على الصوت غير متاح. افتح القارئ عبر HTTPS في متصفح يدعم التعرّف على الكلام.');
    consentLine();
    dialog.showModal();
  }
  function recitationLoadFailed(s, quota){
    // Keep the entire chosen range and the mode/reciter already saved by the setup form.
    // Retry is a fresh local attempt; do not silently enable browser speech recognition.
    const chosen = {from:s.start, to:s.end};
    stop();
    retryPassage = chosen;
    $('#prayerTitle').textContent = tr('تعذّر تشغيل ملاحظات التلاوة');
    $('#prayerAbout').hidden = true;
    $('#prayerConsentNote').hidden = true;
    $('#prayerWithdraw').hidden = true;
    error(quota
      ? 'تجاوز نموذج التلاوة حصة التخزين أو الاستخدام. تحقّق من مساحة تخزين المتصفح، أو أعد المحاولة لاحقًا.'
      : 'تعذّر تشغيل ملاحظات التلاوة');
    $('#prayerStart').textContent = tr('إعادة المحاولة');
    $('#prayerStart').disabled = false;
    if (!dialog.open) dialog.showModal();
  }
  function stop(message = ''){
    const old = session;
    session = null;
    eye.hidden = true;
    if (old?.started){
      const event = {k:old.tasmee ? 'memory' : 'prayer',
        r:old.finished ? 'done' : 'stopped', s:Math.round((Date.now() - old.startedAt) / 1000)};
      if (old.tasmee) event.mode = old.mode;
      window.qtvStats?.('practice', event);
    }
    if (old){
      clearTimeout(old.restartTimeout);
      clearTimeout(old.turnTimeout);
      clearTimeout(old.lastTimeout);
      clearTimeout(old.passTimeout);
      reader.label(null);
      old.recognition?.abort();
      old.stopModel?.();
    }
    if (old){
      if (old.tasmee) reader.veil(null);
      label('خيارات وضع الصلاة');
      control.hidden = !reader.showControl();
      control.setAttribute('aria-expanded', 'false');
      quit.hidden = again.hidden = mute.hidden = true;
    }
    control.setAttribute('aria-pressed', 'false');
    status('');
    reader.highlight(null);
    old?.stopTilawa?.();
    dropWord();
    judging();
    progress();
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
  // run of three words lines up. After a pause, one or two misheard words at its end count too, when
  // as many words followed as were left to say. Its index, or null.
  function finishedAyah(s, said, final){
    if (s.revealed > s.end) return null;
    const from = s.target.findIndex(word => word.flat >= s.revealed);
    if (from < 0) return null;
    let to = from;
    while (s.target[to + 1]?.ref === s.target[from].ref) to++;
    const count = to - from + 1, tail = said.slice(s.spent).slice(-(count + 2));
    const missed = missedWords(s.target, tail, from, to), heard = count - missed.length;
    if (heard < Math.ceil(count * .6)) return null;
    let last = to;                                             // the last word of it that was heard
    while (missed.includes(last)) last--;
    const left = to - last;
    if (!left) return to;
    // cut off in a long stretch (نَعِيمٍ arrives as «نع», then «يم»): wait for the rest of the word
    const rest = normalizeWord(tail.at(-1) || '');
    if (left === 1 && rest && s.target[to].normalized.startsWith(rest)) return null;
    const followed = final && left <= 2 && !missedWords(s.target, tail.slice(0, -left), from, to).includes(last);
    return followed ? to : null;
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
    cover(s);
    preview(s, said);
    status('يتابع القراءة');
    follow(s, final && (end !== null || confirmed !== null));
  }
  // تسميع driven by Tilawa: it names the word being recited, so the ayahs up to it appear
  function followTilawa(s, {surah, ayah, word}){
    if (session !== s || s.muted || s.held || s.deaf) return;
    const flat = reader.flat(surah, ayah);
    if (flat < s.from || flat > s.end) return;
    const done = word >= reader.words().filter(w => w.flat === flat).length;
    s.revealed = Math.max(s.revealed, flat + (done ? 1 : 0));
    cover(s);
    reader.now(s.now = reader.words().filter(w => w.flat === flat)[word - 1]);   // the word being recited; hidden words stay hidden
    // where the reader really began, then: an ayah still unjudged this far on is let go; short ones outrun the check by one
    if (s.judging && !s.positioned){ s.positioned = true; s.judgeAt = flat; }
    if (s.judging && s.revealed - s.judgeAt >= 3){ s.judgeAt = s.revealed; progress(); judging('listening'); }
    status('يتابع القراءة');
    let at = s.target.findLastIndex(w => w.flat === flat);
    if (!done) at = s.target.findIndex(w => w.flat === flat) + word - 1;
    if (!s.target[at]) return;
    s.cursor = at;
    follow(s, done);
  }
  function follow(s, sure){
    const word = s.target[s.cursor];
    if (s.revealed > s.end && !s.finished){
      // Quran Lab has the last word on the last ayah; if it never gets a whole take of it, finish anyway
      if (!s.judging) complete(s);
      else s.lastTimeout ??= setTimeout(() => { if (session === s && !s.held) complete(s); }, 8000);
    }
    const retarget = page => {
      const at = s.target[s.cursor];
      s.target = within(s, page);
      const next = s.target.findIndex(w => w.ref === at.ref && w.index === at.index);
      s.cursor = next < 0 ? null : next;
    };
    // the page stays until the judge is done with the ayah that ends on it
    const unjudged = s.judging ? reader.words().findLast(w => w.flat === s.judgeAt)?.page : undefined;
    if (reader.showControl()){           // the continuous view
      if (s.ref !== word.ref && !(word.page > unjudged)){
        s.ref = word.ref;
        reader.follow(word.page, word.ref);
        retarget(word.page);
      }
      return;
    }
    const last = Math.max(...reader.pages());
    if (unjudged <= last) return;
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
    const next = s.target[s.cursor + 1];
    // a picked passage stays put once nothing of it is left to turn to
    if (sure && word.page === last && (!next || next.page > last) && !(s.tasmee && next?.flat > s.end)){
      if (last === reader.pageCount){ stop(); return; }
      // hold the page long enough to see its last ayah appear
      if (!s.turnTimeout) s.turnTimeout = setTimeout(turn, 1500, last + 1);
    }
  }
  // after the last ayah: wait for the verdict on its last words, then show what went wrong
  // Tilawa decides its last words as it stops, so that comes first
  async function summarize(s, waited = 500){
    if (session !== s) return;
    if (s.stopTilawa){
      await s.stopTilawa();
      if (session !== s) return;
      return report(s);
    }
    const unsure = s.soFar.length || s.dualFrom !== null && [...s.phoneMissed].some(([id, word]) =>
      word.flat >= s.dualFrom && !s.modelMissed.has(id) && !s.modelHeard.has(id) && !s.overdue.has(id));
    if (waited < 2000 || (unsure || !s.lastFinal) && waited < MODEL_WAIT + 2000)
      return void setTimeout(summarize, 500, s, waited + 500);
    report(s);
  }
  // the ayat this try covered, for its summary
  const run = s => ({from:s.start, to:s.finished ? s.end : Math.min(s.end, s.revealed - 1), done:!!s.finished});
  function report(s){
    s.reviewed = true;
    const keys = reader.attempt(), slips = reader.slips();
    if (keys.length || slips.length) reader.review(keys, slips, run(s));
    else reader.notice('ما شاء الله، بلا أخطاء');
  }
  // after each confirmed phrase, mark what was skipped or said wrong since the last one
  const key = word => word.flat * 1000 + word.index;
  const MODEL_WAIT = 12000;     // longer than a phrase takes the model on a slow phone
  // opening letters (الٓمٓ) are spelled out aloud, so they cannot be compared
  const spelled = word => !word.index && /\u0653/.test(word.text) && word.normalized.length <= 5 &&
    +word.ref.split(':')[1] <= 2;
  // by voice typing, or by the model with its own words and its own place
  function judge(s, to, by){
    const words = by?.words || s.target, mark = by?.mark || 'judged';
    let from = s[mark] === null ? Math.max(0, to - 31) : words.findIndex(word => key(word) > s[mark]);
    if (from < 0 || from > to) return;
    let missed = missedWords(words, by?.said || `${s.before} ${s.lastText}`.split(/\s+/), from, to);
    // where the reader started is unknown: nothing before their first matched word counts
    // part of the passage's first ayah was heard, so the wrong words at its start were said wrong
    const opening = words[from]?.flat === s.start && !words[from].index &&
      words.some((word, i) => i <= to && word.flat === s.start && !missed.includes(i));
    if (s[mark] === null && !opening) while (missed[0] === from){ missed.shift(); from++; }
    s[mark] = key(words[to]);
    const found = missed.map(i => words[i]).filter(word => !spelled(word));
    if (by){
      by.missed(found);
      // what the model judged and did not miss, it heard said right
      words.slice(from, to + 1).filter(word => !found.includes(word)).forEach(word => s.modelHeard.add(key(word)));
    }
    else found.forEach(word => {
      s.phoneMissed.set(key(word), word);
      // the model may never make this spot out: after a while voice typing decides alone
      if (s.dualFrom !== null) setTimeout(() => {
        if (session !== s) return;
        s.overdue.add(key(word));
        paintMissed(s);
      }, MODEL_WAIT);
    });
    paintMissed(s);
  }
  // one word alone, from Quran.com's word recordings (a real reciter); swap the source here
  const wordAudio = (surah, ayah, word) =>
    'https://audio.qurancdn.com/wbw/' + [surah, ayah, word].map(n => String(n).padStart(3, '0')).join('_') + '.mp3';
  // several words are one stretch of the chosen reciter's ayah, cut at Quran.com's word timings
  const timings = new Map();
  const ayahAudio = verse => {
    const key = verse + '?audio=' + reader.corrector() + '&words=false';
    if (!timings.has(key)) timings.set(key, fetch('https://api.quran.com/api/v4/verses/by_key/' + key)
      .then(response => response.json()).then(({verse}) => verse.audio)
      .catch(() => { timings.delete(key); return null; }));
    return timings.get(key);
  };
  const hear = document.createElement('div');      // the small window for one marked word
  hear.id = 'hearWord';
  hear.hidden = true;
  hear.setAttribute('role', 'dialog');
  const ACTS = {listen:'اسمع الكلمة', again:'حاول مرة أخرى', next:'تابع', right:'قرأتها صحيحة'};
  hear.innerHTML = '<b></b><small></small><em role="status"></em><p lang="ar" dir="rtl"></p><span></span>' + Object.keys(ACTS).map(act =>
    '<button type="button" data-act="' + act + '"></button>').join('');
  document.body.append(hear);
  let heard = null;                             // the word now playing
  let opened = null;                            // the session, word and number the window is for
  // whether the held reader is being heard right now
  const STATES = {reciter:'استمع للقارئ…', listening:'أستمع إليك…', checking:'أتحقق…', unjudged:'لم أتمكن من الحكم، أعد الكلمة أو الآية'};
  const hearing = state => {
    const line = hear.querySelector('em');
    line.textContent = state ? tr(STATES[state]) : '';
    line.dataset.state = state || '';
  };
  // تسميع: one bar at the bottom says whether to read on, wait or repeat; the mode and place stay on top
  const bar = document.createElement('div');
  bar.id = 'judgeBar';
  const unmute = document.createElement('button');
  unmute.type = 'button';
  unmute.hidden = true;
  // the whole bar unmutes; the button is what a keyboard or screen reader finds
  bar.onclick = () => { if (session?.muted && !session.held) toggleMute(); };
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<i aria-hidden="true"></i><b></b><span></span>';
  unmute.textContent = tr('تشغيل الميكروفون');
  bar.append(unmute);
  const top = document.createElement('div');
  top.id = 'tasmeeTop';
  top.hidden = true;
  top.innerHTML = '<b></b><span></span><button type="button"></button><i aria-hidden="true"></i>';
  top.querySelector('button').textContent = tr('إنهاء');
  top.querySelector('button').onclick = () => quit.onclick();
  // open eye: the ayat show; struck through: they are hidden until recited. Remembered for each mode.
  const look = shown => {
    eye.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/>' +
      '<circle cx="12" cy="12" r="3"/>' + (shown ? '' : '<path d="M4 4l16 16"/>') + '</svg>';
    eye.title = tr(shown ? 'إخفاء الآيات' : 'إظهار الآيات');
    eye.setAttribute('aria-label', eye.title);
  };
  eye.onclick = () => {
    const s = session;
    if (!s?.tasmee) return;
    s.shown = !s.shown;
    try { localStorage.setItem('qtv.shown.' + s.mode, s.shown ? '1' : '0'); } catch {}
    look(s.shown);
    cover(s);
  };
  const shownFor = mode => {
    let saved = null;
    try { saved = localStorage.getItem('qtv.shown.' + mode); } catch {}
    return saved ? saved === '1' : mode === 'tilawa';
  };
  document.body.append(bar, top);
  // on a phone the تسميع panels have room of their own: the page is fitted between
  // them, never under them. The mistake window takes more, so the page shrinks further.
  const panels = new ResizeObserver(() => {
    const root = document.documentElement;
    root.classList.toggle('reciting', !top.hidden);
    root.style.setProperty('--recite-top', top.offsetHeight + 'px');
    if (hear.hidden) root.style.removeProperty('--recite-bottom');
    else root.style.setProperty('--recite-bottom', hear.offsetHeight + 'px');
    reader.refit?.();
  });
  for (const panel of [top, hear]) panels.observe(panel);
  const BAR = {listening:['أستمع إليك…', 'اقرأ الآية ثم قف قليلًا'], checking:['أتحقق…', ''],
    muted:['الميكروفون متوقف', 'اضغط هنا للمتابعة'],
    loading:['يُجهَّز التسميع…', 'أول مرة يُنزَّل نحو 70 ميغابايت'],
    preparing:['يُجهَّز التجويد…', 'انتظر قبل القراءة'],
    passed:['صحيحة، تابع', ''], unjudged:['لم أتمكن من الحكم', 'أعد الآية كاملة']};
  let barTimeout = null;
  const judging = (state, progress) => {
    clearTimeout(barTimeout);
    const flat = session?.judgeAt;
    reader.tint(state === 'checking' || state === 'passed' ? flat : null, state);
    bar.hidden = !BAR[state];
    if (bar.hidden) return;
    bar.dataset.state = state === 'preparing' ? 'loading' : state;   // the same spinner
    const [title, hint] = BAR[state];
    bar.querySelector('b').textContent = tr(title);
    bar.querySelector('span').textContent = state === 'loading' ? progress ? tr(hint) + ' · ' + progress : ''
      : hint && (state === 'muted' || state === 'preparing' || session?.judging) ? tr(hint) : '';   // no judge, no pause to make
    // the ayah being checked, and after a pass the one to read next
    if (session && (state === 'checking' || state === 'passed' && flat < session.end)){
      const next = flat + (state === 'passed'), number = (window.uiNum || String)(next - reader.place(next).first + 1);
      if (state === 'checking') bar.querySelector('b').textContent = tr('أتحقق من الآية') + ' ' + number + '…';
      else bar.querySelector('span').textContent = tr('اقرأ الآية') + ' ' + number;
    }
    unmute.hidden = state !== 'muted';
    if (state === 'passed' || state === 'unjudged') barTimeout = setTimeout(judging, state === 'passed' ? 2500 : 4000, 'listening');
  };
  function progress(){
    const s = session;
    top.hidden = !s?.tasmee;
    if (top.hidden) return;
    const at = s.held?.flat ?? (s.judging ? s.judgeAt : s.revealed);
    const place = reader.place(Math.min(at, s.end)), number = window.uiNum || String;
    const first = Math.max(s.start, place.first), last = Math.min(s.end, place.last), count = last - first + 1;
    const now = Math.max(first, Math.min(at, last));
    top.querySelector('b').textContent = reader.modeName(s.mode);
    top.querySelector('span').textContent = place.name + ' · ' + tr('الآية') + ' ' + number(now - place.first + 1) + ' ' + tr('من') + ' ' + number(place.last - place.first + 1);
    const done = flat => flat < (s.finished ? last + 1 : now);
    // one segment an ayah; a long passage is one filling line
    top.querySelector('i').innerHTML = count > 30
      ? '<u style="flex:' + (now - first) + '" data-done="ok"></u><u style="flex:' + (last + 1 - now) + '"></u>'
      : Array.from({length:count}, (_, i) => '<u data-done="' + (s.bad?.has(first + i) ? 'bad' : done(first + i) ? 'ok' : '') + '"></u>').join('');
  }
  const escape = text => String(text).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  function openWord(s, found, number, play){
    dropWord();
    const kind = hear.querySelector('b'), shown = reader.describe(s.held ? [s.held.queue[0].kind] : reader.kinds(found));
    kind.textContent = shown.text;
    kind.dataset.sort = shown.sort;
    const held = s.held, item = held?.queue[0], phrase = item && item.to > item.from ? item : null;
    opened = {s, found, number};
    hear.setAttribute('aria-label', tr('اسمع الكلمة'));
    const told = reader.explain(found);              // the letter marked in the word, what was heard, what is right
    const shownWords = phrase ? phrase.words.map(word => phrase.marked.includes(word) ? reader.explain(word) : {word:escape(word.text)}) : [told];
    hear.querySelector('p').innerHTML = shownWords.map(part => part.word).join(' ');
    hear.querySelector('span').innerHTML = shownWords.flatMap(part => part.pairs || []).map(({right, heard, count}) =>
      '<span class="pair"><span class="right"><i>' + tr('الصحيح') + '</i><b lang="ar" dir="rtl"' + (count ? ' class="count"' : '') + '>' + escape(right) + '</b></span>' +
      '<span class="heard"><i>' + tr(heard ? 'سمعنا' : 'لم يُسمع الحرف') + '</i><b lang="ar" dir="rtl"' + (count ? ' class="count"' : '') + '>' + escape(heard || '—') + '</b></span></span>').join('');
    // held on a mistake: read the ayah again, or move on and keep it for later
    hear.querySelector('small').textContent = held ? tr(phrase ? 'أعد هذه الكلمات معًا' : 'أعد الكلمة أو الآية') + ' · ' + tr('محاولة') + ' ' +
      (window.uiNum || String)(held.queue[0].tries + 1) + '/' + (window.uiNum || String)(TRIES) : '';
    for (const [act, text] of Object.entries(ACTS)){
      const button = hear.querySelector('[data-act=' + act + ']');
      button.textContent = tr(held && act === 'listen' ? (phrase ? 'اسمع الكلمات ثم أعدها' : 'اسمع الكلمة ثم أعدها') : held && act === 'next' ? 'تخطَّ الآن' : text);
      button.hidden = act === 'again' && !!held || act === 'next' && !held;
    }
    hearing(held && s.judging ? 'listening' : null);
    hear.hidden = false;
    if (play) playWord();
  }
  let echo;
  // the reciter says words from..to as one stretch of the ayah, cut at Quran.com's word timings;
  // Quran.com's single-word clips if that will not load
  function recite(surah, ayah, from, to, over){
    let audio, at = from, stopped = false;
    const end = failed => { if (!stopped) over(failed); };
    function clips(){
      if (stopped) return;
      const one = audio = new Audio(wordAudio(surah, ayah, at));
      const next = failed => { if (audio === one && !stopped){ if (at++ < to) clips(); else end(failed); } };
      one.onended = () => next(false);
      one.onerror = () => next(true);
      one.play().catch(() => next(true));
    }
    ayahAudio(surah + ':' + ayah).then(found => {
      if (stopped) return;
      const parts = (found?.segments || []).filter(part => part[1] >= from && part[1] <= to);
      if (parts.length <= to - from) return clips();                   // a word without a timing
      const start = Math.min(...parts.map(part => part[2])) / 1000, stop = Math.max(...parts.map(part => part[3])) / 1000;
      const one = audio = new Audio(new URL(found.url, 'https://verses.quran.com/').href);
      let watch;
      const close = failed => {
        clearInterval(watch);
        if (audio !== one || stopped) return;
        if (failed) return clips();
        one.pause();
        end(false);
      };
      one.onloadedmetadata = () => {
        if (stopped || audio !== one) return;
        one.currentTime = start;
        one.play().catch(() => close(true));
        watch = setInterval(() => {
          if (stopped || audio !== one) clearInterval(watch);
          else if (one.currentTime >= stop) close(false);
        }, 30);
      };
      one.onended = () => close(false);
      one.onerror = () => close(true);
      one.load();
    });
    return {pause(){ stopped = true; audio?.pause(); }};
  }
  // what the mistakes list is playing: one thing at a time, and it stops with the list
  let listed = null;
  function hush(){
    const old = listed;
    listed = null;
    old?.audio.pause();
    old?.over?.();
  }
  function say(ref, from, to, over){
    hush();
    const [surah, ayah] = ref.split(':').map(Number), now = listed = {over};
    now.audio = recite(surah, ayah, from, to, failed => {
      if (listed !== now) return;
      listed = null;
      over?.();
      if (failed) reader.notice('تعذّر تشغيل الكلمة');
    });
  }
  // nothing is judged while the reciter speaks
  function playWord(){
    const {s, found, number} = opened;
    if (session !== s || heard) return;
    const [surah, ayah] = found.ref.split(':').map(Number);
    clearTimeout(echo);                             // an earlier word's echo timer would cut this one short
    s.deaf = true;
    if (s.held && s.judging) hearing('reciter');
    s.deafen?.(true);                              // neither model hears the reciter
    const item = s.held?.queue[0]?.number === number ? s.held.queue[0] : null;
    const said = heard = recite(surah, ayah, item?.from ?? number, item?.to ?? number, failed => {
      if (heard !== said) return;
      heard = null;
      if (session !== s) return;
      if (failed) reader.notice('تعذّر تشغيل الكلمة');
      echo = setTimeout(() => {
        if (heard) return;
        s.deaf = false;
        s.deafen?.(false);
        if (s.held && s.judging) hearing('listening');
      }, 300);       // its echo dies first
    });
  }
  function dropWord(){
    clearTimeout(echo);
    hear.hidden = true;
    if (opened){ opened.s.deaf = false; opened.s.deafen?.(false); }
    opened = null;
    heard?.pause();
    heard = null;
  }
  hear.onclick = e => {
    e.stopPropagation();
    const act = e.target.dataset.act;
    if (!act || !opened) return;
    if (act === 'listen') return playWord();
    const {s, found} = opened;
    if (act === 'next' && s.held) s.held.failed = true;       // moved on without saying it right
    if (act === 'right'){                                              // Quran Lab or Tilawa was wrong: forget these
      for (const word of s.held?.queue[0].marked || [found]) reader.unslip(word);
      reader.label(null);
    }
    dropWord();
    if (!s.held || act === 'again') return;
    s.held.queue.shift();                          // «تابع» leaves it on the list as wrong
    if (s.held.queue.length) ask(s); else release(s);
  };
  // a marked word opens its window instead of the ayah's menu
  function openMarked(el){
    if (!el || !session?.tasmee) return false;
    if (session.held) return true;                    // its window is already open
    const words = reader.words().filter(word => word.ref === el.dataset.wr);
    const at = words.findIndex(word => word.index === +el.dataset.w);
    if (at >= 0) openWord(session, words[at], at + 1);
    return at >= 0;
  }
  // تسميع hides what is not yet recited; تلاوة practice reads from the open page
  const cover = s => { reader.veil(s.shown ? Infinity : s.revealed, s.end); progress(); };
  let fallback = false;                 // Tilawa could not run: this session is voice typing's
  function beginSession(){
    stop();
    reader.stopPlayback();
    if (hiding) reader.closePlayer();     // تسميع is the microphone alone: no player on screen
    const chosen = hiding ? passage : null;
    if (chosen) reader.openAyah(chosen.from);
    const s = {from:chosen ? chosen.from : 0, start:chosen ? chosen.from : reader.firstFlat(), cursor:null, page:Math.min(...reader.pages()),
      tasmee:hiding, revealed:chosen ? chosen.from : reader.firstFlat(), end:chosen ? chosen.to : Infinity,
      judged:null, before:'', spent:0, held:null, noTilawa:fallback,
      // red needs both listeners to miss a word, from dualFrom on
      phoneMissed:new Map(), modelMissed:new Set(), modelHeard:new Set(), overdue:new Set(), soFar:[], modelWords:[], modelAt:null, modelJudged:null, dualFrom:null};
    s.target = within(s);
    s.judgeAt = s.revealed;
    fallback = false;
    session = s;
    if (dialog.open) dialog.close();
    reader.keepAwake();
    control.hidden = false;
    label(s.tasmee ? 'خيارات التسميع' : 'خيارات وضع الصلاة');
    s.mode = s.tasmee ? tasmeeMode() : 'hifz';
    s.shown = shownFor(s.mode);
    look(s.shown);
    eye.hidden = !s.tasmee;
    if (s.tasmee) cover(s);
    control.setAttribute('aria-pressed', 'true');
    status('بانتظار إذن الميكروفون…');
    return s;
  }
  function startModel(s){
    s.stopModel?.();
    s.stopModel = null;
    if (!s.tasmee || s.noModel || reader.savedModel() !== true) return;
    let told = 0;
    s.stopModel = listenToQuran({
      onProgress: percent => {
        if (session !== s || percent < told) return;
        reader.notice(`${tr('يتم تنزيل نموذج القرآن')} ${percent}%`);
        told = percent + 20;
      },
      onReady: () => {
        if (session !== s) return;
        s.dualFrom ??= s.revealed + 1;      // the ayah under way may be half heard
        if (told) reader.notice(tr('التدقيق الأدق يعمل الآن'));
      },
      onText: text => { if (session === s) judgeByModel(s, text); },
      onFail: () => {
        if (session !== s) return;
        dropModel(s);
        reader.notice(tr('تعذّر تشغيل نموذج القرآن؛ يستمر التسميع بمتصفحك'));
      },
    });
  }
  // Tilawa follows the reader in every تسميع, alone on the microphone: Android silences voice typing while
  // a page holds it. In the تلاوة modes Quran Lab judges each ayah from the same stream, where it can.
  function startTilawa(s){
    s.stopTilawa?.();
    s.stopTilawa = null;
    if (!s.tasmee || s.noTilawa || !window.QTV_TILAWA) return false;
    const at = flat => { const [surah, ayah] = reader.ref(flat); return {surah, ayah}; };
    s.judging = s.mode !== 'hifz' && judgeAvailable();
    // the bar says «loading» until everything this mode listens with is ready
    const ready = {follow:false, judge:!s.judging};
    const readied = part => {
      if (session !== s) return;
      ready[part] = true;
      if (ready.follow && ready.judge && !s.held) judging('listening');
      else if (ready.follow && !ready.judge && !s.held) judging('preparing');   // following is ready, tajweed is not yet
    };
    judging('loading');
    let stopJudge = null;
    const stopListening = listenForTilawa({passage:{from:at(s.held?.flat ?? s.revealed), to:at(s.end)},
      pronunciation:s.mode !== 'hifz' && !s.judging,
      notice:text => { if (session === s) reader.notice(text); },
      onStream:s.judging ? stream => {
        stopJudge = listenForJudgement({stream,
          target:() => {
            const flat = s.held?.flat ?? s.judgeAt;
            if (session !== s || s.muted || s.deaf || flat > s.end) return null;
            const [surah, ayah] = reader.ref(flat);
            // checking follows the words: soon after the ayah's last one, later while the reader is still in it
            // the follower names a word late, so one short of the end counts as there
            const ayahWords = reader.words().filter(w => w.flat === flat);
            const near = s.revealed > flat || s.now?.ref === ayahWords[0]?.ref &&
              ayahWords.findIndex(w => w.index === s.now.index) >= ayahWords.length - 2;
            // words said together may have a stop between them, as the reciter makes one
            const pause = s.held ? s.held.queue[0]?.to > s.held.queue[0]?.from ? 1.8 : 1 : near ? .7 : 1.3;
            const at = !s.held && s.now?.ref === ayahWords[0]?.ref ? ayahWords.findIndex(w => w.index === s.now.index) : 0;
            return {flat, surah, ayah, pause, at, count:ayahWords.length, joined:!s.held && s.now?.flat > flat, word:s.held?.queue[0] && s.held.queue[0].from - 1,
              to:s.held?.queue[0] && s.held.queue[0].to - 1,
              wasl:s.held?.queue[0]?.words[0].text.startsWith('ٱ')};
          },
          onReady:() => readied('judge'),
          onState:state => {
            if (session !== s || s.held?.passing) return;
            clearTimeout(s.partialTimeout);
            // a long stop between words said together: the rest may still be coming, so give it time
            if (s.held?.queue[0]?.to > s.held?.queue[0]?.from && state === 'partial'){
              hearing('listening');
              s.partialTimeout = setTimeout(() => { if (session === s && s.held) hearing('unjudged'); }, 3000);
              return;
            }
            if (s.held) hearing(state === 'partial' ? 'unjudged' : state);
            else judging(state === 'partial' ? 'listening' : state);
          },
          onVerdict:(flat, verdict) => judged(s, flat, verdict),
          notice:text => { if (session === s) reader.notice(text); },
          onFail:() => { s.judging = false; readied('judge'); }});
      } : undefined,
      onListening:() => {
        if (session !== s) return;
        began(s);
        readied('follow');
        // lit as soon as the microphone listens, before anything is said
        reader.now(s.now ??= reader.words().find(w => w.flat === s.revealed));
      },
      // a saved model reports 100 at once: that is not a download
      onProgress:percent => { if (session === s) judging('loading', percent < 100 ? (window.uiNum || String)(percent) + '٪' : ''); },
      onWord:word => followTilawa(s, word),
      // a wrong, missing or added word is حفظ; a wrong sound on the right word is تلاوة
      onMistake:({surah, ayah, word}, kind) => {
        const flat = reader.flat(surah, ayah);
        const found = reader.words().filter(w => w.flat === flat)[word - 1];
        if (session !== s || s.held || s.deaf || !found) return;
        if (/^(wrong_word|omitted_word|added_word|skipped_passage)$/.test(kind)){
          if (s.mode !== 'tilawa') reader.miss([found]);    // practice reads from the page: تلاوة only
          return;
        }
        if (s.mode === 'hifz' || s.judging) return;          // Quran Lab's call, where it listens
        reader.slip(found, kind);
        reader.label(found, [kind]);
        reader.notice('أعد الكلمة المعلَّمة');
      },
      onFail:failure => {
        if (session !== s) return;
        // The SDK can wrap QuotaExceededError as a generic load error. Its text does
        // not identify whether the quota belongs to browser storage or the provider.
        const quota = /quota/i.test([failure?.name, failure?.message, failure?.cause?.name, failure?.cause?.message].join(' '));
        if (s.mode === 'tilawa' || (s.mode === 'both' && quota))
          return recitationLoadFailed(s, quota);   // never silently downgrade a tajweed quota failure
        reader.now(s.now = null);
        stopJudge?.();
        s.noTilawa = true;
        s.judging = false;
        if (browserAvailable && reader.savedConsent()) return startBrowser(s);
        // voice typing may send the voice off the device: ask before it starts
        const chosen = {from:s.start, to:s.end};
        stop();
        passage = chosen;
        show(true);
        fallback = true;
      }});
    s.deafen = stopListening.deafen;
    s.stopTilawa = () => { stopJudge?.(); return stopListening(); };
    return true;
  }
  // Quran Lab's verdict on one ayah. A mistake holds the reader on it: the word is played, and the ayah
  // read again, until it passes or has had three more judged tries. One word at a time.
  const TRIES = 3;
  function judged(s, flat, verdict){
    if (session !== s || s.deaf && !verdict.more) return;
    const words = reader.words().filter(w => w.flat === flat);
    const lone = words.length === 1;                      // الم is one word here and three letters' names to the judge
    const fits = lone || words.length === verdict.words;  // otherwise a mark could land on another word
    const number = flag => lone ? 1 : flag.word + 1;
    // at a pause mark the reader may stop, so what joining would have done there is not a mistake
    const stop = n => /[\u06D6-\u06D8\u06DA\u06DB]/.test(words[n - 1]?.text || '');
    const flags = fits ? verdict.flags.filter(flag => lone || !(flag.closing && stop(number(flag))) &&
      !(flag.opening && flag.kind === 'ghunna' && stop(number(flag) - 1))) : [];
    const wrong = new Map(flags.map(flag => [number(flag), flag.kind]));
    const details = new Map();                            // every sound judged wrong in each word
    for (const flag of flags) if (flag.detail)
      details.set(number(flag), [...details.get(number(flag)) || [], flag.detail]);
    // a rule between two words is read with both
    // so is a mistake at the start of a word that follows a long vowel: «فِى قُلُوبِهِم» is one sound
    const joins = flag => flag.with ?? (flag.opening && !stop(number(flag) - 1) && /[اىيوۥۦ]\u0653?$/.test(words[number(flag) - 2]?.text) ? number(flag) - 2 : undefined);
    const partner = new Map(!lone ? flags.filter(flag => joins(flag) !== undefined).map(flag => [number(flag), joins(flag) + 1]) : []);
    // a mistake in such a rule is on the two words, not on the one the judge named
    const wordsOf = numbers => [...new Set(numbers.flatMap(n => partner.has(n) ? [n, partner.get(n)] : [n]))]
      .sort((a, b) => a - b).map(n => words[n - 1]);
    const mark = number => {
      reader.slip(words[number - 1], wrong.get(number), details.get(number));
      if (partner.has(number)) reader.slip(words[partner.get(number) - 1], wrong.get(number));
    };
    const first = numbers => Math.min(...numbers.flatMap(n => [n, partner.get(n) ?? n]));
    // close mistakes are one phrase of four words at most; a word it is read into (a letter left bare in
    // this script: غنة, إدغام, إخفاء) comes with it
    const linked = n => /[بتثجحخدذرزسشصضطظعغفقكلمنه]$|[\u0656\u0657\u065E\u06E2\u06ED][اى]?$/.test(words[n - 1].text);
    const phrases = numbers => {
      const out = [];
      for (const n of [...numbers].sort((a, b) => a - b)){
        const from = Math.min(n, partner.get(n) ?? n), to = Math.max(n, partner.get(n) ?? n), last = out.at(-1);
        if (last && Math.max(last.to, to) - last.from < 4){ last.to = Math.max(last.to, to); last.numbers.push(n); }
        else out.push({from, to, numbers:[n]});
      }
      for (const item of out){
        if (item.from > 1 && linked(item.from - 1)) item.from--;
        if (item.to < words.length && linked(item.to)) item.to++;
      }
      return out.map(({from, to, numbers}) => ({from, to, number:first(numbers), word:words[first(numbers) - 1], words:words.slice(from - 1, to),
        marked:wordsOf(numbers), tries:0, kind:wrong.get(numbers[0])}));
    };
    const held = s.held;
    if (verdict.more){                                    // the rest of an ayah whose correction has begun
      if (held?.flat !== flat) return wrong.forEach((kind, n) => mark(n));   // done already: kept in the list
      const unseen = [...wrong.keys()].filter(n => !held.seen.has(n));
      unseen.forEach(n => { held.seen.add(n); mark(n); });
      held.queue.push(...phrases(unseen));
      return;
    }
    if (!held){
      if (wrong.size) (s.bad ??= new Set()).add(flat);
      judging(wrong.size ? null : 'passed');
      if (!wrong.size){ if (fits) reader.passed(words); return advance(s, flat); }
      clearTimeout(s.turnTimeout);
      s.turnTimeout = null;
      s.revealed = flat + 1;                              // it was recited: shown, the ones after it are not
      cover(s);
      wrong.forEach((kind, n) => mark(n));
      s.held = {flat, queue:phrases(wrong.keys()), seen:new Set(wrong.keys())};
      reader.tint(flat, 'wrong');
      return ask(s);
    }
    if (held.flat !== flat || !fits || held.passing) return;
    const current = held.queue[0];
    // a phrase said alone judges only itself
    if (verdict.only && (verdict.only !== current.from || (verdict.to ?? verdict.only) !== current.to)) return;
    const wrongIn = item => [...wrong.keys()].filter(n => n >= item.from && n <= item.to);
    held.queue = held.queue.filter(item => {
      if (verdict.only && item !== current) return true;
      const still = wrongIn(item);
      const marked = wordsOf(still);
      for (const word of item.marked) if (!marked.includes(word)) reader.fixed(word);
      if (!still.length) return false;
      still.forEach(mark);
      still.forEach(n => held.seen.add(n));
      item.marked = marked;
      item.number = first(still);
      item.word = words[first(still) - 1];
      item.kind = wrong.get(still[0]);
      const stays = item !== current || ++item.tries < TRIES;
      if (!stays) held.failed = true;
      return stays;                                       // out of tries: it stays on the list as wrong
    });
    const fresh = [...wrong.keys()].filter(n => !held.seen.has(n));
    fresh.forEach(n => { held.seen.add(n); mark(n); });
    held.queue.push(...phrases(fresh));
    const go = () => { if (held.queue.length) ask(s); else release(s); };
    if (held.queue.includes(current) || wrongIn(current).length) return go();
    // said right: a green check on the word before moving on
    held.passing = true;
    dropWord();
    showWord(current.word);
    reader.label(current.word, [], true);
    hearing(null);
    s.passTimeout = setTimeout(() => {
      if (session !== s || s.held !== held) return;
      held.passing = false;
      reader.label(null);
      go();
    }, 1200);
  }
  function showWord(word){
    if (reader.showControl()) return reader.follow(word.page, word.ref);
    if (reader.pages().includes(word.page)) return;
    turning = true;
    try { reader.goPage(word.page); } finally { turning = false; }
  }
  function ask(s){
    const item = s.held.queue[0];
    showWord(item.word);
    reader.now(s.now = item.word);
    reader.label(item.word, [item.kind]);
    openWord(s, item.word, item.number, true);
  }
  function release(s){
    const {flat, failed} = s.held;
    if (!failed) reader.passed(reader.words().filter(w => w.flat === flat));
    s.held = null;
    reader.label(null);
    dropWord();
    advance(s, flat);
    const next = flat < s.end && reader.words().find(w => w.flat === flat + 1);
    if (next){
      showWord(next);
      reader.now(s.now = next);
    }
  }
  // the ayah is done with: on to the next
  function advance(s, flat){
    reader.tint(null, 'wrong');
    s.judgeAt = flat + 1;
    progress();
    if (flat >= s.end) return complete(s);
    if (s.judging && s.cursor !== null) follow(s, true);      // the turn held back for this verdict
  }
  function complete(s){
    if (s.finished) return;
    s.finished = true;
    progress();
    judging();
    choices(true);                               // done: offer another go without hunting for it
    reader.notice('أتممت المقطع');
    setTimeout(summarize, 500, s);
  }
  function began(s){
    if (!s.started){
      reader.saveConsent(true);
      s.started = true;
      s.startedAt = Date.now();
      const event = {k:s.tasmee ? 'memory' : 'prayer', r:'start', model:!!s.tasmee && reader.savedModel() === true};
      if (s.tasmee) event.mode = s.mode;
      window.qtvStats?.('practice', event);
    }
    status(s.tasmee ? 'الميكروفون يعمل — اقرأ من حفظك' : 'الميكروفون يعمل — اقرأ من الصفحة الظاهرة');
  }
  // voice typing alone decides again
  function dropModel(s){
    s.noModel = true;
    s.stopModel?.();
    s.stopModel = null;
    s.dualFrom = null;
    paintMissed(s);
  }
  function judgeByModel(s, text){
    // a phone that cannot share its microphone: the model hears, voice typing stays silent
    if (s.lastText === undefined && !s.before && (s.unanswered = (s.unanswered || 0) + 1) >= 3) return dropModel(s);
    s.modelWords = [...s.modelWords, ...text.split(/\s+/)].slice(-80);
    // the page before too: the model finishes an ayah after voice typing has turned the page
    const words = targets().filter(word => word.flat >= s.from);      // the pages around those shown
    const at = locateRecitation(words, s.modelWords, s.modelAt === null ? null : words.findIndex(w => key(w) === s.modelAt))
      ?? locateRecitation(words, s.modelWords.slice(0, -1));
    if (at === null) return;
    s.modelAt = key(words[at]);
    judge(s, at, {words, said:s.modelWords, mark:'modelJudged', missed:found => found.forEach(w => s.modelMissed.add(key(w)))});
  }
  function paintMissed(s){
    const red = [], unsure = [];                  // unsure: voice typing missed it, the model has not said
    for (const [id, word] of s.phoneMissed){
      if (s.dualFrom === null || word.flat < s.dualFrom || s.modelMissed.has(id) ||
          s.overdue.has(id) && !s.modelHeard.has(id)) red.push(word);
      else if (!s.modelHeard.has(id)) unsure.push(word);
    }
    reader.miss(red);
    reader.doubt([...unsure, ...s.soFar]);
  }
  // what looks wrong so far, before voice typing has finished the phrase: shown in amber at once
  function preview(s, said){
    const ahead = s.target.findIndex(word => word.flat >= s.revealed);
    const to = Math.max(s.cursor ?? -1, (ahead < 0 ? s.target.length : ahead) - 1);
    let from = s.judged === null ? Math.max(0, to - 31) : s.target.findIndex(word => key(word) > s.judged);
    let missed = from < 0 || from > to ? [] : missedWords(s.target, said, from, to);
    const opening = s.target[from]?.flat === s.start && !s.target[from].index;
    if (s.judged === null && !opening) while (missed[0] === from){ missed.shift(); from++; }
    s.soFar = missed.map(i => s.target[i]).filter(word => !spelled(word) && !s.modelHeard.has(key(word)));
    paintMissed(s);
  }
  function startBrowser(s){
    if (startTilawa(s)) return;
    startModel(s);
    const failBrowser = code => {
      if (session !== s) return;
      console.warn('[prayer] Browser speech recognition stopped:', code);
      // the model holds the microphone too; let it go and voice typing restarts by itself
      if (code === 'audio-capture' && s.stopModel) return dropModel(s);
      const message = {
        'not-allowed':'لم يأذن المتصفح باستخدام الميكروفون. تحقق من إذن الميكروفون.',
        'audio-capture':'تعذّر تشغيل الميكروفون. تحقق من توفره وإذنه.',
        'network':'تعذّر الاتصال بخدمة التعرّف في المتصفح. تحقق من اتصال الإنترنت.',
        'language-not-supported':'خدمة التعرّف في هذا المتصفح لا تدعم اللغة العربية.'
      }[code];
      // one that never started has nothing to keep
      (s.started ? pause : stop)(message || 'توقّف التعرّف عبر المتصفح. أعد المحاولة.');
    };
    try {
      const recognition = s.recognition = new BrowserRecognition();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.onaudiostart = () => {
        if (session !== s) return;
        began(s);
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
    if (!browserAvailable) return;
    startBrowser(beginSession());
  }
  $('#prayerStart').onclick = () => {
    if (!retryPassage) return start();
    const chosen = retryPassage;
    retryPassage = null;
    startTasmee(chosen.from, chosen.to);
  };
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
  // تسميع lets go of the microphone but stays on, so what was marked stays until the reader leaves
  function pause(message = ''){
    if (!session?.tasmee) return stop(message);
    if (!session.muted) toggleMute();
    if (message) reader.notice(message);
  }
  // a chosen passage opens the microphone at once: Tilawa hears it on the device. Only voice typing,
  // which may send the voice off it, asks first
  function startTasmee(from, to = Infinity){
    hush();
    stop();
    passage = {from, to};
    fallback = false;
    if (!window.QTV_TILAWA && (!browserAvailable || !reader.savedConsent())){ show(true); return; }
    hiding = true;
    reader.closeMenu();
    startBrowser(beginSession());
  }
  quit.onclick = async () => {
    if (!session?.tasmee) return window.prayerMode.setEnabled(false);      // stop leaves prayer mode; mute only pauses it
    const s = session;
    if (s.stopTilawa){
      await s.stopTilawa();
      if (session !== s) return;
    }
    const keys = s.reviewed ? [] : reader.attempt(), slips = s.reviewed ? [] : reader.slips();
    stop();
    if (keys.length || slips.length) reader.review(keys, slips, run(s));
  };
  again.onclick = () => {
    if (!session){ choices(false); return startListening(); }
    if (session.tasmee){
      if (!session.left) return startTasmee(session.start, session.end);
      const here = reader.firstFlat();          // the reader moved on: start over where they are
      return startTasmee(here, here >= session.start && here <= session.end ? session.end : Infinity);
    }
    startBrowser(beginSession());                  // follow afresh from what is on screen
  };
  mute.onclick = toggleMute;
  control.onclick = () => choices(quit.hidden);
  // Reader shortcuts must not cancel native dialog/input behavior (especially Escape).
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => {
    if (!dialog.open) retryPassage = null;
    control.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) pause();
  });
  addEventListener('pagehide', () => { hush(); stop(); });
  // any playback, from the dock or an ayah, would be heard as the reader's own voice
  document.addEventListener('qtv-play', () => { hush(); if (session) stop(); });
  window.prayerMode = {
    enabled: reader.showControl,
    startListening,
    setEnabled(enabled){
      reader.saveControl(enabled);
      control.hidden = !enabled;
      if (!enabled){ stop(); choices(false); }
    },
    startTasmee, openMarked,
    // the reciter's word from the mistakes list
    hearWord(key){
      const [ref, index] = key.split(' ');
      const number = reader.ayahWords(ref).indexOf(+index) + 1;
      if (number) say(ref, number, number);
    },
    // and the whole ayah above it; `over` is called once it ends or is stopped
    hearAyah(ref, over){
      say(ref, 1, reader.ayahWords(ref).length, over);
    },
    hush, stopTasmee:() => stop(), tasmeeOn:() => !!session?.tasmee,
    onNavigate(){
      if (turning) return;
      // تسميع outlives a page change, so its red words are still there on the way back
      if (!session?.tasmee) return stop();
      clearTimeout(session.turnTimeout);
      session.turnTimeout = null;
      session.stale = true;
      session.left = true;
    }
  };
}
