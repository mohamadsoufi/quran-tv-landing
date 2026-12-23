import {normalizeWord, locateRecitation, missedWords} from './prayer-follow.js?v=324c20a5d9a9ec8d';
import {listenToQuran} from './quran-listener.js?v=324c20a5d9a9ec8d';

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
    <label for="tasmeeModel" class="prayer-consent" hidden><input id="tasmeeModel" type="checkbox">
      <span>تدقيق أدق: يُنزَّل نموذج القرآن (نحو 110 ميغابايت) من Hugging Face وjsDelivr ويعمل على جهازك، فلا تُلوَّن الكلمة بالأحمر إلا إذا فاتته وفاتت متصفحك معًا.</span></label>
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
  quit.innerHTML = '<b>إيقاف التسميع</b><span aria-hidden="true"></span>';
  // the same ayahs from the top, hidden again
  const again = document.createElement('button');
  again.id = 'tasmeeAgain';
  again.type = 'button';
  again.hidden = true;
  again.title = 'إعادة التسميع';
  again.setAttribute('aria-label', 'إعادة التسميع');
  again.innerHTML = '<b>إعادة التسميع</b><span aria-hidden="true">↻</span>';
  const mute = document.createElement('button');
  mute.id = 'tasmeeMute';
  mute.type = 'button';
  mute.hidden = true;
  mute.title = 'كتم الميكروفون';
  mute.setAttribute('aria-label', 'كتم الميكروفون');
  mute.innerHTML = '<b>كتم الميكروفون</b><span aria-hidden="true">⏸</span>';
  document.body.append(dialog, control, quit, again, mute, announcement);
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
  const tr = text => window.t ? window.t(text) : text;
  const status = text => { $('#prayerStatus').textContent = tr(text); };
  const label = text => { control.title = tr(text); control.setAttribute('aria-label', tr(text)); };
  // the three choices behind the mic, worded for the mode that is running
  function choices(open){
    const tasmee = !!session?.tasmee, muted = !!session?.muted, idle = !session;
    for (const [button, text, icon] of [
      [quit, tasmee ? 'إيقاف التسميع' : 'إيقاف وضع الصلاة'],
      [again, tasmee ? 'إعادة التسميع' : idle ? 'ابدأ الاستماع' : 'ابدأ من هنا'],
      [mute, muted ? 'تشغيل الميكروفون' : 'كتم الميكروفون', muted ? '▶' : '⏸'],
    ]){
      button.querySelector('b').textContent = button.title = tr(text);
      button.setAttribute('aria-label', tr(text));
      if (icon) button.querySelector('span').textContent = icon;
      button.hidden = !open || button === mute && idle;   // nothing to mute before it listens
    }
    control.setAttribute('aria-expanded', String(open));
  }
  // muted keeps the session and what it has heard; only the microphone lets go
  function toggleMute(){
    const s = session;
    s.muted = !s.muted;
    if (s.muted){
      clearTimeout(s.restartTimeout);
      const recognition = s.recognition;
      recognition.onresult = recognition.onerror = recognition.onend = recognition.onaudiostart = () => {};
      recognition.abort();
      s.stopModel?.();
      s.before = `${s.before} ${s.lastText || ''}`.slice(-4000);
      s.lastText = undefined;
      status('الميكروفون مكتوم');
    } else startBrowser(s);
    control.setAttribute('aria-pressed', String(!s.muted));
    choices(true);
  }
  const error = text => { $('#prayerError').textContent = tr(text); };
  const targets = page => reader.words(page).map(word => ({...word, normalized:normalizeWord(word.text)}));

  const consent = $('#prayerConsent'), model = $('#tasmeeModel');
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
    model.parentElement.hidden = !hiding;
    model.checked = reader.savedModel() === true;       // a big download: opt in
    dialog.showModal();
  }
  function stop(message = ''){
    const old = session;
    session = null;
    if (old?.started) window.qtvStats?.('practice', {k:old.tasmee ? 'memory' : 'prayer',
      r:old.finished ? 'done' : 'stopped', s:Math.round((Date.now() - old.startedAt) / 1000)});
    if (old){
      clearTimeout(old.restartTimeout);
      clearTimeout(old.turnTimeout);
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
    reader.veil(s.revealed, s.end);
    preview(s, said);
    status('يتابع القراءة');
    const word = s.target[s.cursor], sure = final && (end !== null || confirmed !== null);
    if (s.revealed > s.end && !s.finished){
      s.finished = true;
      choices(true);                               // done: offer another go without hunting for it
      reader.notice('أتممت المقطع');
      setTimeout(summarize, 500, s);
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
  // after the last ayah: wait for the verdict on its last words, then show what went wrong
  function summarize(s, waited = 500){
    if (session !== s) return;
    const unsure = s.soFar.length || s.dualFrom !== null && [...s.phoneMissed].some(([id, word]) =>
      word.flat >= s.dualFrom && !s.modelMissed.has(id) && !s.modelHeard.has(id) && !s.overdue.has(id));
    if (waited < 2000 || (unsure || !s.lastFinal) && waited < MODEL_WAIT + 2000)
      return void setTimeout(summarize, 500, s, waited + 500);
    s.reviewed = true;
    const keys = reader.attempt();
    if (keys.length) reader.review(keys);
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
  function beginSession(){
    stop();
    reader.stopPlayback();
    if (hiding) reader.closePlayer();     // تسميع is the microphone alone: no player on screen
    const chosen = hiding ? passage : null;
    if (chosen) reader.openAyah(chosen.from);
    const s = {from:chosen ? chosen.from : 0, start:chosen ? chosen.from : reader.firstFlat(), cursor:null, page:Math.min(...reader.pages()),
      tasmee:hiding, revealed:chosen ? chosen.from : reader.firstFlat(), end:chosen ? chosen.to : Infinity,
      judged:null, before:'', spent:0,
      // red needs both listeners to miss a word, from dualFrom on
      phoneMissed:new Map(), modelMissed:new Set(), modelHeard:new Set(), overdue:new Set(), soFar:[], modelWords:[], modelAt:null, modelJudged:null, dualFrom:null};
    s.target = within(s);
    session = s;
    if (dialog.open) dialog.close();
    reader.keepAwake();
    control.hidden = false;
    label(s.tasmee ? 'خيارات التسميع' : 'خيارات وضع الصلاة');
    if (s.tasmee) reader.veil(s.revealed, s.end);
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
        if (!s.started){
          reader.saveConsent(true);
          s.started = true;
          s.startedAt = Date.now();
          window.qtvStats?.('practice', {k:s.tasmee ? 'memory' : 'prayer', r:'start', model:!!s.tasmee && reader.savedModel() === true});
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
    if (hiding) reader.saveModel(model.checked);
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
  // تسميع lets go of the microphone but stays on, so what was marked stays until the reader leaves
  function pause(message = ''){
    if (!session?.tasmee) return stop(message);
    if (!session.muted) toggleMute();
    if (message) reader.notice(message);
  }
  // a chosen passage: with consent already given it opens the microphone at once
  function startTasmee(from, to = Infinity){
    stop();
    passage = {from, to};
    if (!browserAvailable || !reader.savedConsent() || reader.savedModel() === null){ show(true); return; }
    hiding = true;
    reader.closeMenu();
    startBrowser(beginSession());
  }
  quit.onclick = () => {
    if (!session?.tasmee) return window.prayerMode.setEnabled(false);      // stop leaves prayer mode; mute only pauses it
    const keys = session.reviewed ? [] : reader.attempt();
    stop();
    if (keys.length) reader.review(keys);
  };
  again.onclick = () => {
    if (!session){ choices(false); return startListening(); }
    if (session.tasmee) return startTasmee(session.start, session.end);
    startBrowser(beginSession());                  // follow afresh from what is on screen
  };
  mute.onclick = toggleMute;
  control.onclick = () => choices(quit.hidden);
  // Reader shortcuts must not cancel native dialog/input behavior (especially Escape).
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => control.focus({preventScroll:true}));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) pause();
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
      if (!enabled){ stop(); choices(false); }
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
