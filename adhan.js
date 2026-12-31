'use strict';
/* Prayer times and adhan: the menu card, the settings, the alarm while the reader is
   open, the hand-off to the background adhan of Android and LG and the full-screen prayer screen.
   Shared by every build. LG runs Chrome 68 and Tizen 4 Chrome 56: no ?. or ??,
   no object spread. Times are computed on the device; only the optional weather
   line sends anything (the place's coordinates, to Open-Meteo). */
window.qtvAdhan = (() => {
  const NAMES = {fajr:'الفجر', sunrise:'الشروق', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء'};
  const ALL = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const CALLS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const METHODS = [
    ['MuslimWorldLeague', 'رابطة العالم الإسلامي'], ['UmmAlQura', 'أم القرى'],
    ['Egyptian', 'الهيئة المصرية للمساحة'], ['Turkey', 'رئاسة الشؤون الدينية التركية'],
    ['Karachi', 'جامعة العلوم الإسلامية بكراتشي'], ['NorthAmerica', 'الجمعية الإسلامية لأمريكا الشمالية'],
    ['Dubai', 'دبي'], ['Kuwait', 'الكويت'], ['Qatar', 'قطر'], ['Singapore', 'سنغافورة'],
    ['MoonsightingCommittee', 'لجنة رؤية الهلال']];
  // adhan-<id>.mp3 beside this file; webapp.py ships every recording it finds. Sources: NOTICE.txt
  const SOUNDS = [['makkah', 'الحرم المكي'], ['qatami', 'ناصر القطامي'], ['daghriri', 'حمد الدغريري'], ['zahrani', 'منصور الزهراني']];
  // a package built for one TV offers its owner's recordings instead (package-webos.sh)
  const OWN = [['makkah', 'الحرم المكي'], ['makkahb', 'الحرم المكي ٢'], ['madinah', 'الحرم المدني'], ['raad', 'رعد الكردي'],
    ['qatami', 'ناصر القطامي'], ['daghriri', 'حمد الدغريري'], ['zahrani', 'منصور الزهراني']]
    .filter(x => (window.QTV_SOUNDS || []).indexOf(x[0]) >= 0);
  if (OWN.length) SOUNDS.splice(0, SOUNDS.length, ...OWN);
  // id | العربية | English | Türkçe | latitude | longitude | time zone | method | country
  const CITIES = `makkah|مكة المكرمة|Makkah|Mekke|21.4225|39.8262|Asia/Riyadh|UmmAlQura|SA
madinah|المدينة المنورة|Madinah|Medine|24.4686|39.6142|Asia/Riyadh|UmmAlQura|SA
riyadh|الرياض|Riyadh|Riyad|24.7136|46.6753|Asia/Riyadh|UmmAlQura|SA
jeddah|جدة|Jeddah|Cidde|21.4858|39.1925|Asia/Riyadh|UmmAlQura|SA
dammam|الدمام|Dammam|Demmam|26.4207|50.0888|Asia/Riyadh|UmmAlQura|SA
dubai|دبي|Dubai|Dubai|25.2048|55.2708|Asia/Dubai|Dubai|AE
abudhabi|أبوظبي|Abu Dhabi|Abu Dabi|24.4539|54.3773|Asia/Dubai|Dubai|AE
doha|الدوحة|Doha|Doha|25.2854|51.531|Asia/Qatar|Qatar|QA
kuwait|الكويت|Kuwait City|Kuveyt|29.3759|47.9774|Asia/Kuwait|Kuwait|KW
manama|المنامة|Manama|Manama|26.2285|50.586|Asia/Bahrain|UmmAlQura|BH
muscat|مسقط|Muscat|Maskat|23.588|58.3829|Asia/Muscat|MuslimWorldLeague|OM
sanaa|صنعاء|Sanaa|Sana|15.3694|44.191|Asia/Aden|UmmAlQura|YE
baghdad|بغداد|Baghdad|Bağdat|33.3152|44.3661|Asia/Baghdad|MuslimWorldLeague|IQ
erbil|أربيل|Erbil|Erbil|36.19|44.0089|Asia/Baghdad|MuslimWorldLeague|IQ
damascus|دمشق|Damascus|Şam|33.5138|36.2765|Asia/Damascus|MuslimWorldLeague|SY
aleppo|حلب|Aleppo|Halep|36.2021|37.1343|Asia/Damascus|MuslimWorldLeague|SY
homs|حمص|Homs|Humus|34.7324|36.7137|Asia/Damascus|MuslimWorldLeague|SY
idlib|إدلب|Idlib|İdlib|35.9306|36.6339|Asia/Damascus|MuslimWorldLeague|SY
latakia|اللاذقية|Latakia|Lazkiye|35.5317|35.7901|Asia/Damascus|MuslimWorldLeague|SY
beirut|بيروت|Beirut|Beyrut|33.8938|35.5018|Asia/Beirut|MuslimWorldLeague|LB
amman|عمّان|Amman|Amman|31.9539|35.9106|Asia/Amman|MuslimWorldLeague|JO
jerusalem|القدس|Jerusalem|Kudüs|31.7767|35.2345|Asia/Jerusalem|MuslimWorldLeague|PS
gaza|غزة|Gaza|Gazze|31.5017|34.4668|Asia/Gaza|Egyptian|PS
cairo|القاهرة|Cairo|Kahire|30.0444|31.2357|Africa/Cairo|Egyptian|EG
alexandria|الإسكندرية|Alexandria|İskenderiye|31.2001|29.9187|Africa/Cairo|Egyptian|EG
khartoum|الخرطوم|Khartoum|Hartum|15.5007|32.5599|Africa/Khartoum|Egyptian|SD
tripoli|طرابلس|Tripoli|Trablus|32.8872|13.1913|Africa/Tripoli|Egyptian|LY
tunis|تونس|Tunis|Tunus|36.8065|10.1815|Africa/Tunis|MuslimWorldLeague|TN
algiers|الجزائر|Algiers|Cezayir|36.7538|3.0588|Africa/Algiers|MuslimWorldLeague|DZ
rabat|الرباط|Rabat|Rabat|34.0209|-6.8416|Africa/Casablanca|MuslimWorldLeague|MA
casablanca|الدار البيضاء|Casablanca|Kazablanka|33.5731|-7.5898|Africa/Casablanca|MuslimWorldLeague|MA
istanbul|إسطنبول|Istanbul|İstanbul|41.0082|28.9784|Europe/Istanbul|Turkey|TR
ankara|أنقرة|Ankara|Ankara|39.9334|32.8597|Europe/Istanbul|Turkey|TR
izmir|إزمير|Izmir|İzmir|38.4237|27.1428|Europe/Istanbul|Turkey|TR
bursa|بورصة|Bursa|Bursa|40.1885|29.061|Europe/Istanbul|Turkey|TR
konya|قونية|Konya|Konya|37.8746|32.4932|Europe/Istanbul|Turkey|TR
gaziantep|غازي عنتاب|Gaziantep|Gaziantep|37.0662|37.3833|Europe/Istanbul|Turkey|TR
antalya|أنطاليا|Antalya|Antalya|36.8969|30.7133|Europe/Istanbul|Turkey|TR
berlin|برلين|Berlin|Berlin|52.52|13.405|Europe/Berlin|MuslimWorldLeague|DE
hamburg|هامبورغ|Hamburg|Hamburg|53.5511|9.9937|Europe/Berlin|MuslimWorldLeague|DE
munich|ميونخ|Munich|Münih|48.1351|11.582|Europe/Berlin|MuslimWorldLeague|DE
cologne|كولونيا|Cologne|Köln|50.9375|6.9603|Europe/Berlin|MuslimWorldLeague|DE
frankfurt|فرانكفورت|Frankfurt|Frankfurt|50.1109|8.6821|Europe/Berlin|MuslimWorldLeague|DE
stuttgart|شتوتغارت|Stuttgart|Stuttgart|48.7758|9.1829|Europe/Berlin|MuslimWorldLeague|DE
dusseldorf|دوسلدورف|Düsseldorf|Düsseldorf|51.2277|6.7735|Europe/Berlin|MuslimWorldLeague|DE
dortmund|دورتموند|Dortmund|Dortmund|51.5136|7.4653|Europe/Berlin|MuslimWorldLeague|DE
hannover|هانوفر|Hanover|Hannover|52.3759|9.732|Europe/Berlin|MuslimWorldLeague|DE
vienna|فيينا|Vienna|Viyana|48.2082|16.3738|Europe/Vienna|MuslimWorldLeague|AT
amsterdam|أمستردام|Amsterdam|Amsterdam|52.3676|4.9041|Europe/Amsterdam|MuslimWorldLeague|NL
brussels|بروكسل|Brussels|Brüksel|50.8503|4.3517|Europe/Brussels|MuslimWorldLeague|BE
paris|باريس|Paris|Paris|48.8566|2.3522|Europe/Paris|MuslimWorldLeague|FR
lyon|ليون|Lyon|Lyon|45.764|4.8357|Europe/Paris|MuslimWorldLeague|FR
marseille|مرسيليا|Marseille|Marsilya|43.2965|5.3698|Europe/Paris|MuslimWorldLeague|FR
london|لندن|London|Londra|51.5074|-0.1278|Europe/London|MoonsightingCommittee|GB
birmingham|برمنغهام|Birmingham|Birmingham|52.4862|-1.8904|Europe/London|MoonsightingCommittee|GB
manchester|مانشستر|Manchester|Manchester|53.4808|-2.2426|Europe/London|MoonsightingCommittee|GB
stockholm|ستوكهولم|Stockholm|Stockholm|59.3293|18.0686|Europe/Stockholm|MuslimWorldLeague|SE
copenhagen|كوبنهاغن|Copenhagen|Kopenhag|55.6761|12.5683|Europe/Copenhagen|MuslimWorldLeague|DK
oslo|أوسلو|Oslo|Oslo|59.9139|10.7522|Europe/Oslo|MuslimWorldLeague|NO
zurich|زيورخ|Zurich|Zürih|47.3769|8.5417|Europe/Zurich|MuslimWorldLeague|CH
milan|ميلانو|Milan|Milano|45.4642|9.19|Europe/Rome|MuslimWorldLeague|IT
madrid|مدريد|Madrid|Madrid|40.4168|-3.7038|Europe/Madrid|MuslimWorldLeague|ES
sarajevo|سراييفو|Sarajevo|Saraybosna|43.8563|18.4131|Europe/Sarajevo|MuslimWorldLeague|BA
newyork|نيويورك|New York|New York|40.7128|-74.006|America/New_York|NorthAmerica|US
dearborn|ديربورن|Dearborn|Dearborn|42.3223|-83.1763|America/Detroit|NorthAmerica|US
chicago|شيكاغو|Chicago|Chicago|41.8781|-87.6298|America/Chicago|NorthAmerica|US
houston|هيوستن|Houston|Houston|29.7604|-95.3698|America/Chicago|NorthAmerica|US
losangeles|لوس أنجلوس|Los Angeles|Los Angeles|34.0522|-118.2437|America/Los_Angeles|NorthAmerica|US
toronto|تورنتو|Toronto|Toronto|43.6532|-79.3832|America/Toronto|NorthAmerica|CA
montreal|مونتريال|Montreal|Montreal|45.5019|-73.5674|America/Toronto|NorthAmerica|CA
karachi|كراتشي|Karachi|Karaçi|24.8607|67.0011|Asia/Karachi|Karachi|PK
lahore|لاهور|Lahore|Lahor|31.5204|74.3587|Asia/Karachi|Karachi|PK
delhi|دلهي|Delhi|Delhi|28.6139|77.209|Asia/Kolkata|Karachi|IN
dhaka|دكا|Dhaka|Dakka|23.8103|90.4125|Asia/Dhaka|Karachi|BD
kabul|كابل|Kabul|Kabil|34.5553|69.2075|Asia/Kabul|Karachi|AF
jakarta|جاكرتا|Jakarta|Cakarta|-6.2088|106.8456|Asia/Jakarta|Singapore|ID
kualalumpur|كوالالمبور|Kuala Lumpur|Kuala Lumpur|3.139|101.6869|Asia/Kuala_Lumpur|Singapore|MY
singapore|سنغافورة|Singapore|Singapur|1.3521|103.8198|Asia/Singapore|Singapore|SG
lagos|لاغوس|Lagos|Lagos|6.5244|3.3792|Africa/Lagos|MuslimWorldLeague|NG
nairobi|نيروبي|Nairobi|Nairobi|-1.2921|36.8219|Africa/Nairobi|MuslimWorldLeague|KE
johannesburg|جوهانسبرغ|Johannesburg|Johannesburg|-26.2041|28.0473|Africa/Johannesburg|MuslimWorldLeague|ZA
sydney|سيدني|Sydney|Sidney|-33.8688|151.2093|Australia/Sydney|MuslimWorldLeague|AU
melbourne|ملبورن|Melbourne|Melbourne|-37.8136|144.9631|Australia/Melbourne|MuslimWorldLeague|AU`
    .split('\n').map(line => {
      const c = line.split('|');
      return {id:c[0], names:[c[1], c[2], c[3]], lat:+c[4], lon:+c[5], tz:c[6], method:c[7], country:c[8]};
    });

  const version = document.currentScript ? document.currentScript.src.split('?')[1] : '';
  const native = window.QtvAdhanNative || null;      // the Android app: alarms outlive the screen
  // LG: webos/service opens the reader at each prayer time
  const lg = !native && window.PalmServiceBridge ? 'luna://com.mohamad.qurantv.service/plan' : '';
  const onWeb = !!window.QTV_WEB;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[c]);
  const two = n => (n < 10 ? '0' : '') + n;
  const langAt = () => uiLang === 'en' ? 1 : uiLang === 'tr' ? 2 : 0;
  // a phone is glanced at and put away: today's times in a list, no screen that stays on
  const phone = () => onWeb && typeof isPhone === 'function' && isPhone();
  const hintClose = () => onWeb ? hint('✕ للإغلاق') : hint('▲▼ تنقل', 'OK اختيار', 'رجوع خروج');

  /* ---------- settings ---------- */
  function load(){
    const s = store.get('adhan', {});
    // a package built for one TV may name its city (QTV_CITY in package-webos.sh)
    const preset = CITIES.filter(c => c.id === window.QTV_CITY)[0];
    return Object.assign({city: preset ? preset.id : '', lat:null, lon:null, method: preset ? preset.method : 'MuslimWorldLeague',
      asr:'shafi', mosque:'', sound:SOUNDS[0][0], background:!window.QTV_APP, weather:false, masjid:''}, s, {
      adjust: Object.assign({fajr:0, dhuhr:0, asr:0, maghrib:0, isha:0}, s.adjust),
      on: Object.assign({fajr:true, dhuhr:true, asr:true, maghrib:true, isha:true}, s.on)},
      // on Android it runs only after a yes to the question below
      native && !s.agreed ? {background:false} : {});
  }
  function save(change){
    const s = load();
    Object.assign(s, change);
    store.set('adhan', s);
    cache = {};
    sync();
    document.dispatchEvent(new Event('qtv-adhan'));   // the home card says what was chosen
    return s;
  }
  function place(s){
    const city = CITIES.filter(c => c.id === s.city)[0];
    if (city) return {name: city.names[langAt()], lat: city.lat, lon: city.lon, tz: city.tz};
    // a place found by the web's search is kept whole, so its list need not load at startup
    const found = s.extra && s.extra.id === s.city ? s.extra : null;
    if (found) return {name: found.names[langAt()], lat: found.lat, lon: found.lon, tz: found.tz};
    if (typeof s.lat === 'number' && typeof s.lon === 'number')
      return {name: s.lat.toFixed(2) + ', ' + s.lon.toFixed(2), lat: s.lat, lon: s.lon};
    return null;
  }

  // mosques that publish their own table (adhan-mosques.js), for the chosen city
  const mosquesOf = s => (window.QTV_MOSQUES || []).filter(m => m.city === s.city);
  const mosqueOf = s => mosquesOf(s).filter(m => m.id === s.mosque)[0];

  /* ---------- the calculation ---------- */
  const formats = {};
  // the wall clock at the chosen place, whatever zone the TV thinks it is in
  function clockAt(ms, tz){
    const out = {};
    if (tz) try {
      const f = formats[tz] || (formats[tz] = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour12: false,
        year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'}));
      f.formatToParts(new Date(ms)).forEach(p => { if (p.type !== 'literal') out[p.type] = +p.value; });
      return {y: out.year, m: out.month, d: out.day, h: out.hour % 24, min: out.minute};
    } catch (e){}
    const d = new Date(ms);
    return {y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes()};
  }
  const hhmm = (ms, tz) => { if (isNaN(ms)) return '—'; const c = clockAt(ms, tz); return uiNum(two(c.h) + ':' + two(c.min)); };
  function hijri(ms, tz, month){
    const options = month ? {month:'numeric'} : {day:'numeric', month:'long', year:'numeric'};
    if (tz) options.timeZone = tz;
    const lang = month ? 'en' : uiLang;
    try {
      const text = new Intl.DateTimeFormat(lang + '-u-ca-islamic-umalqura-nu-latn', options).format(new Date(ms));
      return month ? text : uiNum(text);
    }
    catch (e){ return ''; }
  }
  function gregorian(ms, tz){
    const options = {weekday:'long', day:'numeric', month:'long', year:'numeric'};
    if (tz) options.timeZone = tz;
    try { return uiNum(new Intl.DateTimeFormat(uiLang + '-u-ca-gregory-nu-latn', options).format(new Date(ms))); }
    catch (e){ return ''; }
  }
  let cache = {};
  // the six times of one calendar day at the place, as [{id, at}]
  function day(s, p, y, m, d){
    const key = [y, m, d, p.lat, p.lon].join();
    if (cache[key]) return cache[key];
    const mosque = mosqueOf(s);
    if (mosque){
      // the table has no 29 February: that day keeps the 28th's times
      const row = mosque.months[m - 1].split(',')[Math.min(d, m === 2 ? 28 : d) - 1].split(' ');
      return (cache[key] = ALL.map((id, i) => ({id, at: Date.UTC(y, m - 1, d, 0,
        Math.floor(row[i] / 100) * 60 + row[i] % 100 - mosque.offset + (s.adjust[id] || 0))})));
    }
    const where = new adhan.Coordinates(p.lat, p.lon);
    const make = adhan.CalculationMethod[s.method] || adhan.CalculationMethod.MuslimWorldLeague;
    const params = make();
    params.madhab = s.asr === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    if (Math.abs(p.lat) > 48) params.highLatitudeRule = adhan.HighLatitudeRule.recommended(where);
    Object.keys(s.adjust).forEach(id => { params.adjustments[id] = s.adjust[id]; });
    // Umm al-Qura moves Isha to two hours after Maghrib in Ramadan
    if (s.method === 'UmmAlQura' && parseInt(hijri(Date.UTC(y, m - 1, d, 12), 'UTC', true), 10) === 9) params.ishaInterval = 120;
    const times = new adhan.PrayerTimes(where, new Date(y, m - 1, d, 12), params);
    return (cache[key] = ALL.map(id => ({id, at: times[id] ? times[id].getTime() : NaN})));
  }
  // today plus `offset` days, counted on the place's own calendar
  function dayFrom(s, p, now, offset){
    const c = clockAt(now, p.tz);
    const d = new Date(Date.UTC(c.y, c.m - 1, c.d + offset));
    return day(s, p, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  function around(s, p, now){
    const calls = [], days = [-1, 0, 1].map(offset => dayFrom(s, p, now, offset));
    days.forEach(times => times.forEach(t => {
      if (t.id !== 'sunrise' && !isNaN(t.at)) calls.push(t);
    }));
    const next = calls.filter(t => t.at > now)[0];
    const past = calls.filter(t => t.at <= now);
    const current = past[past.length - 1];
    let strip = days.filter(times => times.indexOf(next) >= 0)[0] || days[1];
    // by night the row holds the Isha that has begun and the Fajr it leads to
    if (next && current && next.id === 'fajr') strip = days[1].map(x => x.id === 'fajr' ? next : x.id === 'isha' ? current : x);
    return {strip, next, current};
  }
  const until = (at, now) => { const m = Math.max(0, Math.ceil((at - now) / 60000)); return uiNum(Math.floor(m / 60) + ':' + two(m % 60)); };
  // «بعد ٧:٠٣» reads as a clock time, so the web says the units; the TV keeps its own screens
  const span = (at, now) => {
    if (!onWeb) return until(at, now);
    const m = Math.max(0, Math.ceil((at - now) / 60000)), h = Math.floor(m / 60);
    const unit = uiLang === 'en' ? ['h', 'm'] : uiLang === 'tr' ? [' sa', ' dk'] : [' س', ' د'];
    return (h ? uiNum(h) + unit[0] + ' ' : '') + uiNum(m % 60) + unit[1];
  };

  /* ---------- the background adhan of the Android and LG apps ---------- */
  let bridge = null;      // held here: an unreferenced one may be collected before it answers
  function sync(first){
    if (!native && !lg) return;
    const s = load(), p = place(s), now = Date.now(), events = first ? [first] : [];
    // every opening renews the plan; LG carries it in one activity, so it gets a month
    if (p && s.background) for (let offset = 0; offset < (lg ? 30 : 400); offset++){
      dayFrom(s, p, now, offset).forEach(x => {
        if (s.on[x.id] && x.at > now) events.push({at: x.at, id: x.id, name: t(NAMES[x.id])});
      });
    }
    try {
      if (native) return native.schedule(JSON.stringify({events, consent: s.background, sound: soundFile(), stop: t('إيقاف'), channel: t('الأذان')}));
      bridge = new PalmServiceBridge();
      bridge.onservicecallback = answer => { if (!JSON.parse(answer).returnValue) console.warn('adhan schedule', answer); };
      bridge.call(lg, JSON.stringify({events: events.map(e => ({at: e.at, id: e.id})).sort((a, b) => a.at - b.at)}));
    } catch (e){ console.warn('adhan schedule', e.name); }
  }
  // LG: the service opened the reader for a prayer. When the call ends the reader leaves again
  let shownAt = Date.now(), summoned = false;
  function answerSummons(){
    let due = null;
    try { due = JSON.parse(window.PalmSystem.launchParams || '{}').adhan; } catch (e){}
    if (!due || Date.now() - due.at > 2 * 60000) return;
    summoned = Date.now() - shownAt < 10000;
    sync();
    if (store.get('adhanRang', '') === due.id + due.at) return;      // the open reader called it itself
    store.set('adhanRang', due.id + due.at);
    call(t(NAMES[due.id] || 'الأذان'));
  }

  /* ---------- the call itself ---------- */
  const soundOf = s => SOUNDS.filter(x => x[0] === s.sound)[0] || SOUNDS[0];
  const soundFile = () => 'adhan-' + soundOf(load())[0] + '.mp3';
  // one element for every call: a phone lets it sound later once a touch has started it
  const player = new Audio();
  let audio = null, unlocked = false, bannerTimer = 0, listening = 0;
  let callScreen = false;      // the call opened the prayer screen, so it closes it too
  function unlock(){
    if (unlocked || audio || native || !place(load())) return;
    unlocked = true;
    player.src = soundFile();
    player.muted = true;
    const started = player.play();
    if (started) started.then(() => {
      if (!audio){ player.pause(); player.currentTime = 0; }
    }, () => { unlocked = false; });
  }
  if (onWeb) ['click', 'keydown'].forEach(name => document.addEventListener(name, unlock));
  // closes what the page shows and plays; Android's own player carries on
  function dismiss(){
    if (audio){ audio.pause(); audio = null; }
    clearTimeout(bannerTimer);
    clearInterval(listening);
    const box = $('#adhanCall');
    if (box) box.remove();
    if (callScreen) hideScreen();
  }
  function stop(){
    if (native) try { native.stop(); } catch (e){}
    dismiss();
    if (summoned && !document.hidden) window.PalmSystem.platformBack();
    summoned = false;
  }
  function play(){
    const sound = audio = player;
    sound.src = soundFile();
    sound.muted = false;
    sound.onended = () => { if (audio === sound) stop(); };
    const started = sound.play();
    // a browser tab that was never touched refuses sound: offer the press that allows it
    if (started) started.then(() => { unlocked = true; }, () => {
      const button = $('#adhanPlay');
      if (button && audio === sound) button.hidden = false;
    });
  }
  function call(name){
    dismiss();
    if (window.qtvIntro) qtvIntro.end();      // the opening never covers a prayer
    if (window.qtvPauseRecitation) qtvPauseRecitation();
    if (!phone() && !$('#adhanScreen')){ showScreen(); callScreen = !!$('#adhanScreen'); }
    const box = document.createElement('div');
    box.id = 'adhanCall';
    box.setAttribute('role', 'alertdialog');
    box.innerHTML = '<p>' + esc(t('حان وقت صلاة')) + ' <b>' + esc(name) + '</b></p>' +
      '<button type="button" id="adhanPlay" hidden>' + esc(t('تشغيل الأذان')) + '</button>' +
      '<button type="button" id="adhanStop">' + esc(t('إيقاف')) + '</button>';
    document.body.appendChild(box);
    $('#adhanStop').onclick = stop;
    $('#adhanPlay').onclick = () => { $('#adhanPlay').hidden = true; if (audio) audio.play(); };
    // with background adhan on, Android plays it; the page only shows it
    if (!(native && load().background)) play();
    else if (native.sounding){
      // the banner leaves when Android's player has finished
      let heard = false;
      listening = setInterval(() => {
        if (native.sounding()) heard = true;
        else if (heard) dismiss();
      }, 1000);
    }
    bannerTimer = setTimeout(stop, 6 * 60000);
  }
  function check(now){
    const s = load(), p = place(s);
    if (!p || (lg && document.hidden)) return;      // behind another app on LG the service calls
    dayFrom(s, p, now, 0).forEach(x => {
      if (x.id === 'sunrise' || !s.on[x.id] || !(now >= x.at && now - x.at < 60000)) return;
      const key = x.id + x.at;
      if (store.get('adhanRang', '') === key) return;
      store.set('adhanRang', key);
      // the Android app left in the background stays silent unless its own alarm is on
      if (native && !s.background && document.visibilityState === 'hidden') return;
      call(t(NAMES[x.id]));
    });
  }

  /* ---------- the menu card ---------- */
  // the next prayer and the time left to it, or what to do to get them
  function line(){
    const s = load(), p = place(s), now = Date.now();
    const next = p && around(s, p, now).next;
    if (!next) return esc(t('اختر مدينتك'));
    return esc(t(NAMES[next.id])) + ' <bdi>' + hhmm(next.at, p.tz) + '</bdi> · ' + esc(t('بعد')) + ' <bdi>' + span(next.at, now) + '</bdi>';
  }
  // the home page's card: the time left in large figures, the adhan's time and how far the wait has got
  function face(){
    const s = load(), p = place(s), now = Date.now();
    const times = p && around(s, p, now), next = times && times.next;
    if (!next) return '<span class="adhan-arch" aria-hidden="true" data-notr>أذان</span>' +
      '<span class="lbl">' + esc(t('الأذان ومواقيت الصلاة')) + '<small data-notr>' + line() + '</small></span>';
    const from = times.current ? times.current.at : now;
    const done = Math.max(0, Math.min(100, Math.round((now - from) / (next.at - from) * 100)));
    const current = times.current;
    const label = current && windowAt(s, p, now) ? 'الصلاة الحالية' : 'الصلاة السابقة';
    function prayerTime(prayer, title, kind){
      return '<span class="' + kind + '">' + esc(t(title)) + '<b>' + esc(t(NAMES[prayer.id])) +
        ' <bdi data-notr>' + hhmm(prayer.at, p.tz) + '</bdi></b></span>';
    }
    return '<span class="adhan-face">' +
      (current ? prayerTime(current, label, 'an-current') + '<span class="an-arrow" aria-hidden="true">←</span>' : '') +
      prayerTime(next, 'الصلاة القادمة', 'an-at') +
      '<span class="an-count"><span class="an-head">' + esc(t('باقي على')) + ' ' + esc(t(NAMES[next.id])) +
      '</span><b class="an-left" data-notr>' + span(next.at, now) + '</b></span>' +
      '<span class="an-bar" aria-hidden="true"><i style="width:' + done + '%"></i></span></span>';
  }
  function card(attribute){
    // data-key: the LG drawer remembers its rows by it
    return '<button type="button" class="it adhan-entry' + (phone() ? ' adhan-phone' : '') + '" data-key="adhan" ' + attribute + '="adhan">' +
      (attribute === 'data-folio' ? face() : '<span class="adhan-arch" aria-hidden="true" data-notr>أذان</span>' +
        '<span class="lbl">' + esc(t('الأذان ومواقيت الصلاة')) + '<small data-notr>' + line() + '</small></span>') + '</button>';
  }

  /* ---------- the settings screens ---------- */
  let back = null;      // where Back leads from the first screen
  const toggle = (k, label, on, extra) => '<button type="button" class="it adhan-row" data-k="' + k + '" role="switch" aria-checked="' + on + '">' +
    '<span class="lbl">' + label + '</span>' + (extra || '') + '<span class="sw' + (on ? ' on' : '') + '" aria-hidden="true"></span></button>';
  const item = (k, label, value, cls) => '<button type="button" class="it ' + (cls || 'adhan-row') + '" data-k="' + k + '">' +
    '<span class="lbl">' + label + '</span>' + (value ? '<em data-notr>' + value + '</em>' : '') + '</button>';
  function sheet(mode, title, html, at, act){
    openOverlay(mode, title, '<div class="adhan-ui">' + html + '</div>', hintClose());
    const items = Array.from($('#ovBody').querySelectorAll('.it'));
    ov.sel = Math.max(0, items.findIndex(el => el.dataset.k === at));
    collectItems('.it');
    ov.items.forEach(el => el.onclick = () => act(el.dataset.k));
  }
  const nextLine = (next, now) => next ? '<span>' + esc(t('الصلاة القادمة')) + '</span><b>' + esc(t(NAMES[next.id])) +
    ' <bdi>' + hhmm(next.at, place(load()).tz) + '</bdi></b><span>' + esc(t('بعد')) + ' <bdi>' + span(next.at, now) + '</bdi></span>' : '';
  // until when the prayer whose time it is may still be prayed: Fajr to sunrise, then each to the
  // next call, and Isha to the middle of the night (halfway from Maghrib to Fajr)
  function windowAt(s, p, now){
    const times = [-1, 0, 1].reduce((all, offset) => all.concat(dayFrom(s, p, now, offset)), []);
    for (let i = 0; i < times.length - 1; i++){
      const x = times[i];
      if (x.id === 'sunrise' || !(x.at <= now)) continue;
      let end = times[i + 1].at;
      if (x.id === 'isha'){
        const fajr = times[i + 1].at, maghrib = times[i - 1].at;
        end = maghrib + (fajr - maghrib) / 2;
      }
      if (now < end) return {id: x.id, end};
    }
    return null;
  }
  function endLine(w, now){
    if (!w) return '';
    const left = Math.max(0, Math.floor((w.end - now) / 1000));
    return '<span>' + esc(t('باقي على خروج وقت')) + ' ' + esc(t(NAMES[w.id])) + '</span><b dir="ltr">' +
      uiNum(two(Math.floor(left / 3600)) + ':' + two(Math.floor(left / 60) % 60) + ':' + two(left % 60)) + '</b>';
  }
  // web: the day's sky behind where and when and the next prayer
  const art = (cls, box, fit, d) => '<svg class="' + cls + '" viewBox="' + box + '" preserveAspectRatio="' + fit +
    '" aria-hidden="true"><path d="' + d + '"/></svg>';
  const SKY_ART = art('adhan-moon', '0 0 40 44', 'xMidYMid meet', 'M14 2a20 20 0 1 0 24 27 18 18 0 0 1-24-27z') +
    art('adhan-town', '0 0 1000 90', 'xMidYMax slice', 'M0 90V76h1000v14zM52 90V30l8-20 8 20v60zM337 90V30l8-20 8 20v60zM647 90V30l8-20 8 20v60zM932 90V30l8-20 8 20v60zM108 90V72c0-18 26-27 52-36 26 9 52 18 52 36v18zM434 90V74c0-16 33-24 66-32 33 8 66 16 66 32v16zM788 90V72c0-18 26-27 52-36 26 9 52 18 52 36v18z');
  const sky = (where, s, p, now, times, more) => '<div class="adhan-sky">' + SKY_ART + where +
    '<div class="adhan-hero" id="adhanHero">' + nextLine(times.next, now) + '</div>' +
    '<div class="adhan-hero adhan-end" id="adhanEnd">' + endLine(windowAt(s, p, now), now) + '</div>' + (more || '') + '</div>';
  const group = rows => onWeb ? '<div class="adhan-group">' + rows + '</div>' : rows;
  const placeName = (s, p) => esc(p.name) + (mosqueOf(s) ? ' · ' + esc(t(mosqueOf(s).name)) : '');
  // the phone's first screen: where and when, the next prayer, the day's times with their switches
  function today(at, s, p){
    const now = Date.now(), times = around(s, p, now);
    const where = '<button type="button" class="it adhan-where" data-k="city"><b data-notr>' + placeName(s, p) + '</b>' +
      '<span data-notr>' + esc(hijri(now, p.tz)) + '</span></button>';
    const html = sky(where, s, p, now, times) +
      group(times.strip.map(x => {
        const label = esc(t(NAMES[x.id])), time = '<em data-notr>' + hhmm(x.at, p.tz) + '</em>';
        const row = x.id === 'sunrise' ? '<div class="adhan-row adhan-sun"><span class="lbl">' + label + '</span>' + time +
          '<span class="sw" aria-hidden="true"></span></div>' : toggle('on:' + x.id, label, s.on[x.id], time);
        return x === times.next ? row.replace('adhan-row', 'adhan-row adhan-coming') : row;
      }).join('')) +
      (native ? '' : '<p class="adhan-note">' + esc(t('يؤذّن ما دام التطبيق مفتوحًا.')) + '</p>') +
      group(item('settings', esc(t('الإعدادات')), ''));
    const firstPrayer = times.strip.filter(x => x.id !== 'sunrise')[0];
    sheet('adhan', 'الأذان ومواقيت الصلاة', '<div class="adhan-today">' + html + '</div>', at || (firstPrayer ? 'on:' + firstPrayer.id : 'settings'), pick);
    ov.onPick = () => back ? back() : closeOverlay();
  }
  // what the prayer screen alone shows (the mosque's name, the weather) is not offered on a phone
  function settings(at){
    const s = load(), p = place(s);
    const method = METHODS.filter(m => m[0] === s.method)[0] || METHODS[0];
    sub('adhan-pick', 'الإعدادات', item('city', esc(t('المدينة')), esc(p.name)) +
      item('sound', esc(t('صوت الأذان')), esc(t(soundOf(s)[1]))) +
      mosqueRow(s) +
      (mosqueOf(s) ? '' : item('method', esc(t('طريقة الحساب')), esc(t(method[1])))) +
      item('adjust', esc(t('ضبط الدقائق')), esc(t('طابِق مسجدك'))) +
      (native ? toggle('background', esc(t('يؤذّن حتى والتطبيق في الخلفية')), s.background) : '') +
      (native && s.background ? item('test', esc(t('تجربة أذان الخلفية بعد دقيقة'))) : '') +
      '<p class="adhan-note" id="adhanStatus" role="status"></p>', at || 'city', pick);
  }
  function open(at, from){
    if (from !== undefined) back = from;
    const s = load(), p = place(s), now = Date.now();
    if (p && phone()) return today(at, s, p);
    const method = METHODS.filter(m => m[0] === s.method)[0] || METHODS[0];
    let html = '', top = '', setup = item('city', esc(t('المدينة')), esc(p ? p.name : t('اختر مدينتك')), 'adhan-row' + (p ? '' : ' adhan-first')) +
      (p ? item('sound', esc(t('صوت الأذان')), esc(t(soundOf(s)[1]))) : '') +
      mosqueRow(s) +
      (mosqueOf(s) ? '' : item('method', esc(t('طريقة الحساب')), esc(t(method[1])))) +
      item('adjust', esc(t('ضبط الدقائق')), esc(t('طابِق مسجدك')));
    let extra = '';
    if (p){
      const today = dayFrom(s, p, now, 0);
      const screen = item('screen', esc(t('عرض شاشة الصلاة')), '', 'adhan-gold');
      if (onWeb) top = sky('<div class="adhan-where"><b data-notr>' + placeName(s, p) + '</b><span data-notr>' + esc(hijri(now, p.tz)) + '</span></div>',
        s, p, now, around(s, p, now), screen);
      html = '<div class="adhan-col"><h3>' + esc(t('أذان اليوم')) + '</h3>' + (onWeb ? '' : screen) +
        group(today.filter(x => x.id !== 'sunrise').map(x => toggle('on:' + x.id, esc(t(NAMES[x.id])), s.on[x.id],
        '<em data-notr>' + hhmm(x.at, p.tz) + '</em>')).join('')) +
        (native ? '' : '<p class="adhan-note">' + esc(t(lg && s.background ? 'يفتح التطبيق وقت الصلاة ويؤذّن، ولو كنت تشاهد شيئًا آخر.' : 'يؤذّن ما دام التطبيق مفتوحًا.')) + '</p>') + '</div>';
      extra = item('masjid', esc(t('اسم المسجد')), esc(s.masjid || '—')) +
        toggle('weather', esc(t('الطقس على شاشة الصلاة')) +
          '<small>' + esc(t('عند تشغيل الطقس تُرسل إحداثيات مدينتك إلى Open-Meteo.')) + '</small>', s.weather) +
        (native || lg ? toggle('background', esc(t('يؤذّن حتى والتطبيق في الخلفية')), s.background) : '') +
        ((native || lg) && s.background ? item('test', esc(t('تجربة أذان الخلفية بعد دقيقة'))) : '');
    }
    html = top + '<div class="adhan-cols' + (p ? '' : ' adhan-one') + '">' + html + '<div class="adhan-col"><h3>' + esc(t('الإعدادات')) + '</h3>' +
      group(setup + extra) + (p ? '<p class="adhan-note" id="adhanStatus" role="status"></p>' : '') + '</div></div>';
    sheet('adhan', 'الأذان ومواقيت الصلاة', html, at || (p ? 'screen' : 'city'), pick);
    ov.onPick = () => back ? back() : closeOverlay();
  }
  function pick(k){
    const s = load();
    if (k === 'city') return cities();
    if (k === 'method') return methods(s.method);
    if (k === 'mosque') return mosques();
    if (k === 'adjust') return adjust('+fajr');
    if (k === 'masjid') return masjid();
    if (k === 'screen') return showScreen();
    if (k === 'settings') return settings();
    if (k === 'sound') return sounds();
    if (k === 'test'){
      if (native) native.test(t('الأذان')); else sync({at: Date.now() + 60000, id: 'test'});
      $('#adhanStatus').textContent = t('انتقل الآن إلى تطبيق آخر: سيؤذّن بعد دقيقة.');
      return;
    }
    if (k.indexOf('on:') === 0){ const id = k.slice(3); s.on[id] = !s.on[id]; save({on: s.on}); }
    else {
      // Android asks before it takes the alarm (and on a phone the notification) permission
      const asks = k === 'background' && !s[k] && native;
      if (asks && !confirm(t(window.QTV_APP ? 'للأذان والتطبيق مغلق يحتاج التطبيق إلى إذن الإشعارات وإذن المنبّهات. هل توافق؟'
        : 'للأذان والتطبيق في الخلفية يحتاج التطبيق إلى إذن المنبّهات. هل توافق؟'))) return;
      save(asks ? {background: true, agreed: true} : {[k]: !s[k]});
    }
    if (k === 'background' && phone()) return settings(k);
    open(k);
  }
  function sub(mode, title, html, at, act){
    sheet(mode, title, (onWeb ? item('back', '‹ ' + esc(t('رجوع')), '', 'adhan-back') : '') + html, at, k => k === 'back' ? open() : act(k));
    ov.onPick = () => open();
  }
  /* ---------- the city search of the web app ---------- */
  // letters as people type them: no accents, harakat or hamza, ة as ه, ى as ي
  const fold = text => String(text).normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640\s.'’-]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ı/g, 'i');
  let extras = null, loading = null, keys = null;
  // thousands more places (adhan-cities.js), fetched when somebody first searches
  // then(true) says the list could not be fetched
  function loadExtras(then){
    if (!window.QTV_CITIES){
      if (!loading){
        loading = document.createElement('script');
        loading.src = 'adhan-cities.js' + (version ? '?' + version : '');
        loading.onerror = () => { loading.remove(); loading = null; };      // the next letter tries again
        document.head.appendChild(loading);
      }
      loading.addEventListener('load', () => then());
      loading.addEventListener('error', () => then(true));
      return;
    }
    if (extras) return;
    const methodOf = {};
    window.QTV_CITIES.methods.split(',').forEach(x => { const pair = x.split(':'); methodOf[pair[0]] = pair[1]; });
    extras = window.QTV_CITIES.rows.split('\n').map(line => {
      const c = line.split('|');
      return {id:c[0], names:[c[1], c[2], c[3]], lat:+c[4], lon:+c[5], tz:c[6], country:c[7],
        method: methodOf[c[7]] || 'MuslimWorldLeague', other: c[8]};
    });
  }
  // names that start with what was typed, then names that contain it; adhan.js's own cities lead each
  function search(text){
    const q = fold(text), starts = [], holds = [];
    if (!keys) keys = new Map();
    CITIES.concat(extras || []).forEach(c => {
      let key = keys.get(c);
      if (!key) keys.set(c, key = '|' + c.names.concat(c.other ? c.other.split(',') : []).map(fold).join('|'));
      if (key.indexOf('|' + q) >= 0) starts.push(c); else if (key.indexOf(q) >= 0) holds.push(c);
    });
    return starts.concat(holds).slice(0, 40);
  }
  function countryName(code){
    if (!code) return '';
    // an older TV engine has no names of its own: adhan-countries.js ships them
    if (!Intl.DisplayNames) return ((window.QTV_COUNTRIES || {})[code] || [])[langAt()] || '';
    try { return new Intl.DisplayNames([uiLang], {type: 'region'}).of(code); } catch (e){ return ''; }
  }
  function searching(choose){
    const input = $('#adhanSearch'), found = $('#adhanFound');
    let lost = false;
    const more = () => loadExtras(failed => { lost = !!failed; if (!failed) loadExtras(); update(); });
    const update = () => {
      if (!input.isConnected) return;
      const typed = fold(input.value);
      const list = typed ? search(input.value) : [];
      ($('#adhanAll.adhan-grid') || $('.adhan-places')).hidden = !!typed;
      found.hidden = !typed;
      found.innerHTML = list.map(c => '<button type="button" class="it" data-k="' + c.id + '" data-notr>' + esc(c.names[langAt()]) +
        (c.country ? '<small>' + esc(countryName(c.country)) + '</small>' : '') + '</button>').join('') +
        (typed && !list.length && (!onWeb || window.QTV_CITIES) ? '<p class="adhan-note">' + esc(t('لا توجد نتائج')) + '</p>' : '');
      if (typed && !window.QTV_CITIES && window.loadError){
        if (lost) found.append(loadError('تعذّر تحميل قائمة المدن — تحقّق من الاتصال.', () => { lost = false; more(); update(); }));
        else found.insertAdjacentHTML('beforeend', '<button type="button" class="it sk-row" disabled aria-hidden="true"><i></i><small><i></i></small></button>'.repeat(3));
      }
      found.querySelectorAll('.it:not(.sk-row)').forEach(el => el.onclick = () => choose(el.dataset.k));
      ov.items.forEach(el => el.classList.remove('sel'));
      ov.items = Array.from($('#ovBody').querySelectorAll('.it')).filter(el => !el.closest('[hidden]'));
      ov.sel = 0;
    };
    input.oninput = () => { lost = false; more(); update(); };
    input.onkeydown = e => {
      if (!onWeb){
        // a TV remote: done, Down, Up or Back leaves the field; done and Down go to the first place found
        const k = keyOf(e);
        if (!['ok', 'down', 'up', 'back'].includes(k) || e.key === 'Backspace') return;
        e.preventDefault(); e.stopPropagation();
        input.blur();
        ov.sel = (k === 'ok' || k === 'down') && ov.items.length > 1 ? 1 : 0;
        paint(ov.items);
        return;
      }
      const first = found.querySelector('.it');
      if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
      e.preventDefault(); e.stopPropagation();
      if (first) e.key === 'Enter' ? first.click() : first.focus();
    };
  }
  // web and phone: the countries beside the chosen country's cities, every known place under its own
  function browsing(country, choose, start){
    const nav = $('#adhanCountries'), list = $('#adhanAll'), at = langAt();
    let picked = country, first = start;
    const by = (a, b) => a.localeCompare(b, uiLang);
    const button = (k, name, on) => '<button type="button" class="it' + (on ? ' adhan-chosen' : '') + '" data-k="' + k + '" data-notr>' +
      esc(name) + '</button>';
    const render = () => {
      if (!nav.isConnected) return;
      const s = load(), held = first || ((ov.items[ov.sel] || {}).dataset || {}).k;
      first = '';
      const places = CITIES.concat(extras || []);
      const names = new Map();
      places.forEach(c => { if (c.country && !names.has(c.country)) names.set(c.country, countryName(c.country) || c.country); });
      nav.innerHTML = Array.from(names).sort((a, b) => by(a[1], b[1])).map(x => button('cc:' + x[0], x[1], x[0] === picked)).join('');
      list.innerHTML = '<h3 data-notr>' + esc(names.get(picked) || '') + '</h3>' + places.filter(c => c.country === picked)
        .sort((a, b) => by(a.names[at], b.names[at])).map(c => button(c.id, c.names[at], c.id === s.city)).join('');
      nav.querySelectorAll('.it').forEach(el => el.onclick = () => { picked = el.dataset.k.slice(3); render(); list.scrollTop = 0; });
      list.querySelectorAll('.it').forEach(el => el.onclick = () => choose(el.dataset.k));
      if ($('.adhan-places').hidden) return;      // the search is showing: it keeps its own list
      ov.items.forEach(el => el.classList.remove('sel'));
      ov.items = Array.from($('#ovBody').querySelectorAll('.it')).filter(el => !el.closest('[hidden]'));
      ov.sel = Math.max(0, ov.items.findIndex(el => el.dataset.k === held));
      if (ov.items[ov.sel]) ov.items[ov.sel].classList.add('sel');
    };
    render();
    // both lists open on what is chosen, without moving the panel itself
    const show = box => { const el = box.querySelector('.adhan-chosen'); if (el) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2; };
    show(nav); show(list);
    const whole = () => { loadExtras(); render(); show(nav); show(list); };
    if (window.QTV_CITIES) whole(); else loadExtras(failed => { if (!failed) whole(); });
  }
  function cities(){
    const s = load(), at = langAt();
    const list = CITIES.slice().sort((a, b) => a.names[at].localeCompare(b.names[at], uiLang));
    // on a TV the field is one more thing the remote can reach, and OK opens its keyboard
    const mine = '<div class="adhan-grid adhan-mine">' +
      (onWeb && navigator.geolocation ? item('here', esc(t('استخدم موقعي'))) : '') +
      item('coords', esc(t('إدخال الإحداثيات'))) + '</div>';
    let html = '<input id="adhanSearch" type="search" autocomplete="off" dir="auto" aria-label="' + esc(t('ابحث عن مدينة')) +
      '" placeholder="' + esc(t('ابحث عن مدينة')) + '"' + (onWeb ? '' : ' class="it" data-k="search"') +
      '>' + (onWeb ? mine : '') + '<div class="adhan-grid" id="adhanFound" hidden></div>' +
      (onWeb ? '<div class="adhan-places"><nav id="adhanCountries"></nav><div id="adhanAll"></div></div>'
        : '<div class="adhan-grid" id="adhanAll">' + list.map(c => '<button type="button" class="it' + (c.id === s.city ? ' adhan-chosen' : '') +
          '" data-k="' + c.id + '" data-notr>' + esc(c.names[at]) + '</button>').join('') + '</div>' + mine) +
      '<p class="adhan-note" id="adhanStatus" role="status"></p>';
    let zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e){}
    const near = CITIES.filter(c => c.tz === zone)[0] || list[0];     // the TV's own time zone
    const choose = k => {
      if (k === 'search') return $('#adhanSearch').focus();
      if (k === 'coords') return coords();
      if (k === 'here'){
        navigator.geolocation.getCurrentPosition(pos => {
          save({city: '', lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3)});
          if (ov.open && ov.mode === 'adhan-city') open('city');
        }, () => { const status = $('#adhanStatus'); if (status) status.textContent = t('تعذّر تحديد الموقع.'); });
        return;
      }
      const city = CITIES.concat(extras || []).filter(c => c.id === k)[0];
      const change = {city: k, lat: null, lon: null, method: city.method};
      if (CITIES.indexOf(city) < 0) change.extra = {id: k, names: city.names, lat: city.lat, lon: city.lon, tz: city.tz, country: city.country};
      save(change);
      open('city');
    };
    sub('adhan-city', 'المدينة', html, s.city || near.id, choose);
    searching(choose);
    if (onWeb){
      const chosen = CITIES.filter(c => c.id === s.city)[0] || s.city && s.extra || near;
      browsing(chosen.country || near.country, choose, s.city || near.id);
      // highlighting the chosen city scrolls down to it: open at the top, on the search box
      $('#ovBody').scrollTop = 0;
    }
  }
  function form(fields, submit){
    openOverlay('adhan-form', 'الأذان ومواقيت الصلاة', '<form class="adhan-ui adhan-form">' + fields +
      '<button type="submit" class="adhan-gold">' + esc(t('حفظ')) + '</button></form>', hintClose());
    ov.onPick = () => open();
    $('#ovBody form').onsubmit = e => { e.preventDefault(); submit(); };
    $('#ovBody input').focus();
  }
  function coords(){
    const s = load();
    const field = (id, label, value, limit) => '<label>' + esc(t(label)) + '<input id="' + id + '" type="number" step="any" min="-' + limit +
      '" max="' + limit + '" required dir="ltr" value="' + (typeof value === 'number' ? value : '') + '"></label>';
    form(field('adhanLat', 'خط العرض', s.lat, 90) + field('adhanLon', 'خط الطول', s.lon, 180), () => {
      save({city: '', lat: +$('#adhanLat').value, lon: +$('#adhanLon').value});
      open('city');
    });
  }
  function masjid(){
    form('<label>' + esc(t('اسم المسجد')) + '<input id="adhanMasjid" maxlength="60" dir="auto" value="' + esc(load().masjid) + '"></label>', () => {
      save({masjid: $('#adhanMasjid').value.trim()});
      open('masjid');
    });
  }
  function methods(chosen){
    const s = load();
    const row = (k, label, on) => item(k, esc(t(label)), on ? '✓' : '');
    sub('adhan-pick', 'طريقة الحساب', METHODS.map(m => row(m[0], m[1], m[0] === s.method)).join('') +
      '<h3>' + esc(t('وقت العصر')) + '</h3>' +
      row('shafi', 'الجمهور (الشافعي والمالكي والحنبلي)', s.asr !== 'hanafi') + row('hanafi', 'الحنفي', s.asr === 'hanafi'), chosen, k => {
      save(k === 'shafi' || k === 'hanafi' ? {asr: k} : {method: k});
      methods(k);
    });
  }
  const mosqueRow = s => mosquesOf(s).length ?
    item('mosque', esc(t('المسجد')), esc(t(mosqueOf(s) ? mosqueOf(s).name : 'بدون'))) : '';
  function mosques(){
    const s = load(), chosen = mosqueOf(s) ? s.mosque : 'none';
    sub('adhan-pick', 'المسجد', [{id: 'none', name: 'بدون'}].concat(mosquesOf(s))
      .map(m => item(m.id, esc(t(m.name)), m.id === chosen ? '✓' : '')).join(''), chosen, k => {
      save({mosque: k === 'none' ? '' : k});
      if (phone()) settings('mosque'); else open('mosque');
    });
  }
  // choosing a recording plays it; choosing it again, or leaving, stops it
  function sounds(at){
    const chosen = soundOf(load())[0];
    sub('adhan-pick', 'صوت الأذان', SOUNDS.map(x => item(x[0], esc(t(x[1])), x[0] === chosen ? '✓' : '')).join('') +
      '<p class="adhan-note">' + esc(t('اضغط لتسمع الأذان، واضغط مرة أخرى للإيقاف.')) + '</p>', at || chosen, k => {
      const again = audio && k === chosen;
      dismiss();
      if (again) return;
      save({sound: k});
      sounds(k);
      keepSound();
      if (window.qtvPauseRecitation) qtvPauseRecitation();
      play();
      previewing = true;
    });
  }
  let previewing = false;
  // the phone app comes with one recording: the chosen one is fetched and kept (Downloads.java)
  function keepSound(){
    if (!window.QtvDownloadsNative || QtvDownloadsNative.count(soundFile())) return;
    fetch(soundFile()).then(res => res.ok ? res.arrayBuffer() : Promise.reject(res.status))
      .catch(() => ayahNotice(t('تعذّر التنزيل — أعد المحاولة')));
  }
  keepSound();          // a choice brought back by a backup has no file yet
  // the countdown on the open phone list keeps up with the clock
  setInterval(() => {
    const el = $('#adhanHero'), s = el && load(), p = s && place(s), now = Date.now();
    if (!p) return;
    const html = nextLine(around(s, p, now).next, now), end = endLine(windowAt(s, p, now), now), box = $('#adhanEnd');
    if (el.innerHTML !== html) el.innerHTML = html;
    if (box.innerHTML !== end) box.innerHTML = end;
  }, 1000);
  setInterval(() => {
    if (previewing && !(ov.open && ov.mode === 'adhan-pick')){ previewing = false; if (!$('#adhanCall')) dismiss(); }
  }, 300);
  function adjust(at){
    const s = load(), p = place(s);
    const today = p ? dayFrom(s, p, Date.now(), 0) : [];
    const html = CALLS.map(id => {
      const x = today.filter(y => y.id === id)[0], n = s.adjust[id];
      return '<div class="adhan-step"><span class="lbl">' + esc(t(NAMES[id])) + '</span>' +
        '<span class="adhan-time" data-notr>' + (x ? hhmm(x.at, p.tz) : '') + '</span>' +
        '<button type="button" class="it" data-k="-' + id + '" aria-label="' + esc(t('دقيقة أقل')) + ' — ' + esc(t(NAMES[id])) + '">−</button>' +
        '<output data-notr dir="ltr">' + (n > 0 ? '+' : n < 0 ? '−' : '') + uiNum(Math.abs(n)) + '</output>' +
        '<button type="button" class="it" data-k="+' + id + '" aria-label="' + esc(t('دقيقة أكثر')) + ' — ' + esc(t(NAMES[id])) + '">+</button></div>';
    }).join('');
    sub('adhan-pick', 'ضبط الدقائق', html, at, k => {
      const id = k.slice(1);
      s.adjust[id] = Math.max(-60, Math.min(60, s.adjust[id] + (k[0] === '+' ? 1 : -1)));
      save({adjust: s.adjust});
      const top = $('#ovBody').scrollTop;
      adjust(k);
      $('#ovBody').scrollTop = top;
    });
  }

  /* ---------- the prayer screen ---------- */
  const SKY = [[0, 'صحو'], [3, 'غائم'], [48, 'ضباب'], [67, 'ممطر'], [77, 'ثلج'], [82, 'ممطر'], [86, 'ثلج'], [99, 'عاصفة رعدية']];
  let screenTimer = 0, weather = null, shift = 0;
  function fetchWeather(s, p){
    const key = p.lat.toFixed(1) + ',' + p.lon.toFixed(1);
    if (weather && weather.key === key && Date.now() - weather.asked < 30 * 60000) return;
    const mine = weather = {key, asked: Date.now(), line: weather && weather.key === key ? weather.line : null};
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat.toFixed(1) + '&longitude=' + p.lon.toFixed(1) +
      '&current=temperature_2m,weather_code', {credentials: 'omit', referrerPolicy: 'no-referrer'})
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(({current}) => {
        if (!current || !Number.isFinite(current.temperature_2m) ||
            !Number.isInteger(current.weather_code) || current.weather_code < 0 || current.weather_code > 99) return;
        mine.line = {temp: Math.round(current.temperature_2m), code: current.weather_code};
        paintScreen();
      })
      .catch(() => {});       // no network, no weather: the times need none
  }
  function paintScreen(){
    const el = $('#adhanScreen');
    if (!el) return;
    const s = load(), p = place(s);
    if (!p) return hideScreen();
    const now = Date.now(), times = around(s, p, now), next = times.next, current = times.current;
    if (s.weather) fetchWeather(s, p);
    const sky = s.weather && weather && weather.line;
    const set = (id, html) => { const node = el.querySelector(id); if (node.innerHTML !== html) node.innerHTML = html; };
    set('.adhan-place', '<b>' + esc(s.masjid ? s.masjid + ' · ' + p.name : mosqueOf(s) ? t(mosqueOf(s).name) + ' · ' + p.name : p.name) + '</b><span>' + esc(hijri(now, p.tz)) + '</span>' +
      (onWeb ? '' : '<span>' + esc(gregorian(now, p.tz)) + '</span>'));
    set('.adhan-weather', sky ? '<b><bdi>' + uiNum(sky.temp) + '°</bdi></b><span>' + esc(t(SKY.filter(x => sky.code <= x[0])[0][1])) + '</span>' + (onWeb ? '<small>Open-Meteo.com</small>' : '') : '');
    if (onWeb){
      set('.adhan-now', '<b>' + hhmm(now, p.tz) + '</b><span>' + (current ? esc(t('الآن')) + ' · ' + esc(t(NAMES[current.id])) : '') + '</span>');
      set('.adhan-next', next ? '<span>' + esc(t('الصلاة القادمة')) + '</span><b>' + esc(t(NAMES[next.id])) + '</b><strong>' + hhmm(next.at, p.tz) + '</strong>' : '');
      set('.adhan-left', next ? '<span>' + esc(t('الأذان بعد')) + ' <bdi>' + span(next.at, now) + '</bdi></span>' : '');
    } else {
      // a TV: the prayer whose time it is takes the large side, the one to come sits under the clock
      const open = windowAt(s, p, now);
      set('.adhan-next', open ? '<span>' + esc(t('الآن')) + '</span><b>' + esc(t(NAMES[open.id])) + '</b><strong>' + hhmm(current.at, p.tz) + '</strong>' : '');
      // hours and minutes only: no seconds ticking on the TV
      set('.adhan-left', open ? '<span>' + esc(t('باقي على خروج وقت')) + ' ' + esc(t(NAMES[open.id])) + '</span><b dir="ltr">' + until(open.end, now) + '</b>' : '');
      set('.adhan-now', '<b>' + hhmm(now, p.tz) + '</b>' + (next ? '<span>' + esc(t('الصلاة القادمة')) + ' · ' + esc(t(NAMES[next.id])) +
        ' <bdi>' + hhmm(next.at, p.tz) + '</bdi></span><span>' + esc(t('الأذان بعد')) + ' <bdi>' + until(next.at, now) + '</bdi></span>' : ''));
    }
    // gold fills the line up to the prayer whose time it is; by night that is all of it
    const at = times.strip.indexOf(current);
    set('.adhan-strip', times.strip.map((x, i) => '<div class="' + (i < at ? 'past' : i === at ? 'now' : '') + (x === next ? ' next' : '') + '">' +
      '<span>' + esc(t(NAMES[x.id])) + '</span><b>' + hhmm(x.at, p.tz) + '</b></div>').join(''));
  }
  function fit(){
    const el = $('#adhanScreen');
    if (!el) return;
    const tall = innerHeight > innerWidth, w = tall ? 400 : 1280, h = tall ? 760 : 720;
    el.classList.toggle('tall', tall);
    const stage = el.querySelector('.adhan-stage');
    // a few pixels of drift every minute spares a screen that is left on all day
    stage.style.transform = 'translate(' + ((innerWidth - w) / 2 + shift) + 'px,' + ((innerHeight - h) / 2) + 'px) scale(' +
      (Math.min(innerWidth / w, innerHeight / h) * .985) + ')';
  }
  function showScreen(){
    hideScreen();
    const el = document.createElement('div');
    el.id = 'adhanScreen';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', t('شاشة الصلاة'));
    el.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
    el.innerHTML = '<div class="adhan-stage"><div class="adhan-place"></div><div class="adhan-weather"></div>' +
      '<div class="adhan-now"></div><div class="adhan-next"></div><div class="adhan-left"></div><div class="adhan-strip"></div></div>' +
      '<button type="button" class="adhan-close" aria-label="' + esc(t(onWeb ? 'إغلاق' : 'رجوع')) + '">' + (onWeb ? '✕' : '‹ ' + esc(t('رجوع'))) + '</button>';
    document.body.appendChild(el);
    el.querySelector('.adhan-close').onclick = hideScreen;
    fit();
    paintScreen();
    let beats = 0;
    screenTimer = setInterval(() => {
      paintScreen();
      if (++beats % 60 === 0){ shift = shift > 0 ? -6 : 6; fit(); }
      if (window.keepReaderAwake) keepReaderAwake();
    }, 1000);
    if (window.keepReaderAwake) keepReaderAwake();
  }
  function hideScreen(){
    callScreen = false;
    clearInterval(screenTimer);
    const el = $('#adhanScreen');
    if (el) el.remove();
  }

  /* ---------- wiring ---------- */
  // ahead of the reader's own keys: a call is silenced, the screen is left
  window.addEventListener('keydown', e => {
    const ringing = $('#adhanCall'), screen = $('#adhanScreen');
    if (!ringing && !screen) return;
    const k = keyOf(e);
    if (ringing && (k === 'ok' || k === 'back')){
      e.preventDefault(); e.stopImmediatePropagation();
      const allow = $('#adhanPlay');
      if (k === 'ok' && !allow.hidden) allow.click(); else stop();
    } else if (screen){
      e.preventDefault(); e.stopImmediatePropagation();
      if (k === 'ok' || k === 'back') hideScreen();
    }
  }, true);
  window.addEventListener('popstate', hideScreen);
  window.addEventListener('resize', fit);
  document.addEventListener('qtv-lang', () => { sync(); paintScreen(); });
  // opened while Android is calling: the Stop button must be there
  function joinCall(){
    let name = '';
    try { name = native && native.sounding ? native.sounding() : ''; } catch (e){}
    if (name && !$('#adhanCall')) call(name);
  }
  document.addEventListener('visibilitychange', joinCall);
  joinCall();
  if (lg){
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) shownAt = Date.now();
      else { summoned = false; dismiss(); }      // leaving the reader silences the call
    });
    document.addEventListener('webOSRelaunch', answerSummons, true);
  }
  setInterval(() => check(Date.now()), 1000);
  // Android answered a permission question, or one was taken back: no permission, no background adhan
  const refused = () => !!(native && native.allowed && load().background && !native.allowed());
  window.qtvAdhanSettle = () => {
    if (!native || !load().background) return;
    if (!refused()) return sync();
    save({background:false});
    if (ov.open && $('#ovBody [data-k="background"]')) settings('background');
  };
  if (refused()) save({background:false}); else sync();
  if (lg) answerSummons();

  // one day's times for the chosen place (offset in days from today), for the Explore tools
  const timesAt = (now, offset) => { const s = load(), p = place(s); return p ? {name: p.name, tz: p.tz, list: dayFrom(s, p, now, offset)} : null; };

  return {card, face, open, stop, place: () => place(load()), times: timesAt};
})();
