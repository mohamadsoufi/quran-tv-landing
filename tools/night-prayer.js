/* قيام الليل: when the last third of the night starts, from the app's own prayer times.
   The night is Maghrib to Fajr (Ibn Baz, binbaz.org.sa/fatwas/17595). */
(() => {
const ID = 'night-prayer';
// generated from fawazahmed0/hadith-api (ara/eng/tur editions of al-Bukhari and Muslim)
const HADITH = [
 {
  "cite": [
   "صحيح البخاري 1145، ومسلم 758",
   "Sahih al-Bukhari 1145, Muslim 758",
   "Buhârî 1145, Müslim 758"
  ],
  "text": [
   "يَنْزِلُ رَبُّنَا تَبَارَكَ وَتَعَالَى كُلَّ لَيْلَةٍ إِلَى السَّمَاءِ الدُّنْيَا حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الآخِرُ يَقُولُ مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ مَنْ يَسْأَلُنِي فَأُعْطِيَهُ مَنْ يَسْتَغْفِرُنِي فَأَغْفِرَ لَهُ",
   "Our Lord, the Blessed, the Superior, comes every night down on the nearest Heaven to us when the last third of the night remains, saying: \"Is there anyone to invoke Me, so that I may respond to invocation? Is there anyone to ask Me, so that I may grant him his request? Is there anyone seeking My forgiveness, so that I may forgive him?",
   "Yüce Rabbimiz her gece, gece'nin son üçte biri kaldığında en yakın semaya inerek şöyle der: Bana dua eden yok mu ona icabet edeyim, isteyen yok mu ona vereyim, bağışlanmayı isteyen yok mu onu bağışlayayım."
  ]
 },
 {
  "cite": [
   "صحيح مسلم 757",
   "Sahih Muslim 757",
   "Müslim 757"
  ],
  "text": [
   "إِنَّ فِي اللَّيْلِ لَسَاعَةً لاَ يُوَافِقُهَا رَجُلٌ مُسْلِمٌ يَسْأَلُ اللَّهَ خَيْرًا مِنْ أَمْرِ الدُّنْيَا وَالآخِرَةِ إِلاَّ أَعْطَاهُ إِيَّاهُ وَذَلِكَ كُلَّ لَيْلَةٍ",
   "There is an hour during the night in which no Muslim individual will ask Allah for good in this world and the next without His giving it to him; and that applies to every night",
   "Gerçekden gecede öyle bir saat vardır ki, müslüman bir kimse o saata rastlar da Allah'dan dünyâ ve âhiret işlerine âid bir hayır isterse, o isteğini Allah kendisine verir. Bu her gece (böyle) dir."
  ]
 },
 {
  "cite": [
   "صحيح مسلم 1163",
   "Sahih Muslim 1163",
   "Müslim 1163"
  ],
  "text": [
   "أَفْضَلُ الصِّيَامِ بَعْدَ رَمَضَانَ شَهْرُ اللَّهِ الْمُحَرَّمُ وَأَفْضَلُ الصَّلاَةِ بَعْدَ الْفَرِيضَةِ صَلاَةُ اللَّيْلِ",
   "The most excellent fast after Ramadan is God's month. al-Muharram, and the most excellent prayer after what is prescribed is prayer during the night",
   "Ramazandan sonra en faziletli oruç, Allah'ın ay'ı olan Muharrem'de tutulan oruçtur. Farz namazdan sonra en faziletli namaz gece namazıdır."
  ]
 }
];
const SHOWN = 30 * 60000;      // the reminder is still worth showing this long after the third begins

const lang = () => uiLang === 'en' ? 1 : uiLang === 'tr' ? 2 : 0;
const settings = () => store.get(ID, {});

// the night now under way, or else the one to come
function night(now){
  const at = (offset, id) => { const day = window.qtvAdhan && qtvAdhan.times(now, offset);
    return day ? day.list.filter(x => x.id === id)[0].at : NaN; };
  const day = window.qtvAdhan && qtvAdhan.times(now, 0);
  if (!day) return null;
  const early = now < at(0, 'fajr');
  const maghrib = early ? at(-1, 'maghrib') : at(0, 'maghrib');
  const fajr = early ? at(0, 'fajr') : at(1, 'fajr');
  return {name: day.name, tz: day.tz, maghrib, fajr, third: fajr - (fajr - maghrib) / 3};
}

function clock(ms, tz){
  if (isNaN(ms)) return '—';
  const options = {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'};
  if (tz) options.timeZone = tz;
  return uiNum(new Intl.DateTimeFormat('en-GB', options).format(new Date(ms)));
}
const left = ms => { const m = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60), unit = uiLang === 'en' ? ['h', 'm'] : uiLang === 'tr' ? [' sa', ' dk'] : [' س', ' د'];
  return (h ? uiNum(h) + unit[0] + ' ' : '') + uiNum(m % 60) + unit[1]; };

function status(n, now){
  return now >= n.third && now < n.fajr
    ? '<b>' + t('أنت الآن في الثلث الأخير') + '</b> · ' + t('يبقى على الفجر') + ' <bdi>' + left(n.fajr - now) + '</bdi>'
    : t('بعد') + ' <bdi>' + left(n.third - now) + '</bdi>';
}

function hero(now){
  const n = night(now);
  if (!n) return '<p>' + t('اختر مدينتك ليُحسب الوقت') + '</p><button type="button" class="np-btn" data-city>' + t('اختر مدينتك') + '</button>';
  if (isNaN(n.third)) return '<p>' + t('لا يمكن حساب الوقت في هذا المكان اليوم') + '</p>';
  return '<small>' + t('يبدأ الثلث الأخير من الليل') + '</small><strong dir="ltr">' + clock(n.third, n.tz) + '</strong>' +
    '<span>' + status(n, now) + '</span>' +
    '<small>' + t('المغرب') + ' <bdi>' + clock(n.maghrib, n.tz) + '</bdi> · ' + t('الفجر') + ' <bdi>' + clock(n.fajr, n.tz) +
    '</bdi> · <bdi data-notr>' + escHTML(n.name) + '</bdi></small>';
}

function paintHero(){
  const box = document.querySelector('.tool-' + ID + ' .np-hero');
  if (!box) return;
  const html = hero(Date.now());
  if (box.dataset.html === html) return;      // keep the focused button in place
  box.innerHTML = html;
  box.dataset.html = html;
  const city = box.querySelector('[data-city]');
  if (city) city.onclick = () => qtvAdhan.open(undefined, () => open());
}

function open(){
  const on = !!settings().remind;
  const root = qtvTools.show(ID, '<div class="np-hero"></div>' +
    '<button type="button" class="np-remind" role="switch" aria-checked="' + on + '"><span>' + t('ذكّرني عند دخوله') +
    '</span><i aria-hidden="true"></i></button>' +
    '<p class="np-note">' + t('يصلك التذكير ما دام التطبيق مفتوحًا.') + '</p>' +
    HADITH.map(h => '<figure><blockquote lang="ar" dir="rtl">«' + escHTML(h.text[0]) + '»</blockquote>' +
      (lang() ? '<p>' + escHTML(h.text[lang()]) + '</p>' : '') +
      '<figcaption>' + escHTML(uiNum(h.cite[lang()])) + '</figcaption></figure>').join('') +
    '<p class="np-note">' + t('الليل من غروب الشمس إلى طلوع الفجر (فتوى الشيخ ابن باز، binbaz.org.sa/fatwas/17595).') + '</p>');
  paintHero();
  const button = root.querySelector('.np-remind');
  button.onclick = () => {
    const remind = !settings().remind;
    store.set(ID, Object.assign(settings(), {remind}));
    button.setAttribute('aria-checked', remind);
    // asked only on the reader's own tap; without it the notice still shows inside the app
    if (remind && window.Notification && Notification.permission === 'default')
      try { Promise.resolve(Notification.requestPermission()).catch(() => {}); } catch (e){}
    check(Date.now());
  };
}

function notify(body){
  const note = document.createElement('div');
  note.className = 'np-toast';
  note.setAttribute('role', 'status');
  note.innerHTML = '<span>' + escHTML(body) + '</span><button type="button">' + t('إغلاق') + '</button>';
  note.querySelector('button').onclick = () => note.remove();
  document.body.appendChild(note);
  setTimeout(() => note.remove(), SHOWN);
  if (!window.Notification || Notification.permission !== 'granted') return;
  const title = t('قيام الليل'), options = {body, tag: ID};
  const plain = () => { try { new Notification(title, options); } catch (e){} };
  const worker = navigator.serviceWorker && navigator.serviceWorker.getRegistration();
  if (!worker) return plain();
  worker.then(r => r && r.active ? r.showNotification(title, options) : plain()).catch(plain);
}

function check(now){
  if (!window.qtvTools || !qtvTools.has(ID) || !settings().remind) return;
  const n = night(now);
  if (!n || !(now >= n.third && now < Math.min(n.third + SHOWN, n.fajr))) return;
  if (settings().reminded === n.third) return;
  store.set(ID, Object.assign(settings(), {reminded: n.third}));
  notify(t('دخل الثلث الأخير من الليل'));
}

qtvTool({
  id: ID,
  name: ['قيام الليل', 'Night prayer', 'Gece namazı'],
  line: ['متى يبدأ الثلث الأخير', 'When the last third begins', 'Son üçte bir ne zaman'],
  category: 'worship',
  icon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/><path d="M17 3v4m-2-2h4"/>',
  launch: '2026-12-27',
  needs: () => !!window.qtvAdhan,
  strings: [
    ['قيام الليل', 'Night prayer', 'Gece namazı'],
    ['يبدأ الثلث الأخير من الليل', 'The last third of the night begins', 'Gecenin son üçte biri başlıyor'],
    ['أنت الآن في الثلث الأخير', 'It is now the last third', 'Şu an son üçte birdesiniz'],
    ['يبقى على الفجر', 'until Fajr', 'imsaka kalan'],
    ['بعد', 'in', 'kalan'],
    ['المغرب', 'Maghrib', 'Akşam'], ['الفجر', 'Fajr', 'İmsak'],
    ['اختر مدينتك ليُحسب الوقت', 'Choose your city to see the time', 'Vakti görmek için şehrinizi seçin'],
    ['اختر مدينتك', 'Choose your city', 'Şehrinizi seçin'],
    ['لا يمكن حساب الوقت في هذا المكان اليوم', 'The time cannot be worked out here today', 'Bugün burada vakit hesaplanamıyor'],
    ['ذكّرني عند دخوله', 'Remind me when it begins', 'Başlayınca hatırlat'],
    ['يصلك التذكير ما دام التطبيق مفتوحًا.', 'The reminder comes while the app is open.', 'Hatırlatma, uygulama açıkken gelir.'],
    ['دخل الثلث الأخير من الليل', 'The last third of the night has begun', 'Gecenin son üçte biri başladı'],
    ['إغلاق', 'Close', 'Kapat'],
    ['الليل من غروب الشمس إلى طلوع الفجر (فتوى الشيخ ابن باز، binbaz.org.sa/fatwas/17595).',
     'The night runs from sunset to dawn (fatwa of Shaykh Ibn Baz, binbaz.org.sa/fatwas/17595).',
     'Gece, güneşin batışından fecrin doğuşuna kadardır (Şeyh İbn Bâz fetvası, binbaz.org.sa/fatwas/17595).']
  ],
  css: '.tool-night-prayer{max-width:560px;margin:0 auto;color:var(--folio-ink);text-align:center}' +
    '.tool-night-prayer .np-hero{display:grid;gap:6px;padding:20px 12px;border:1px solid var(--folio-line);border-radius:16px;background:var(--folio-card)}' +
    '.tool-night-prayer .np-hero strong{font-size:56px;line-height:1.1;color:var(--folio-accent)}' +
    '.tool-night-prayer .np-hero small{color:var(--folio-muted);font-size:15px}' +
    '.tool-night-prayer .np-btn{min-height:44px;border:0;border-radius:12px;padding:0 18px;font:inherit;background:var(--folio-primary);color:var(--folio-on-primary)}' +
    '.tool-night-prayer .np-remind{display:flex;width:100%;justify-content:space-between;align-items:center;min-height:52px;margin-top:12px;padding:0 14px;border:1px solid var(--folio-line);border-radius:14px;background:var(--folio-card);color:var(--folio-ink);font:inherit}' +
    '.tool-night-prayer .np-remind i{position:relative;width:44px;height:26px;border-radius:13px;background:var(--folio-line);flex:0 0 auto}' +
    '.tool-night-prayer .np-remind i::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:var(--folio-card)}' +
    '.tool-night-prayer .np-remind[aria-checked="true"] i{background:var(--folio-primary)}' +
    '.tool-night-prayer .np-remind[aria-checked="true"] i::after{inset-inline-start:21px}' +
    '.tool-night-prayer .np-note{color:var(--folio-muted);font-size:13px;margin:8px 0}' +
    '.tool-night-prayer figure{margin:12px 0;padding:14px;border-radius:14px;background:var(--folio-soft)}' +
    '.tool-night-prayer blockquote{margin:0;font-size:20px;line-height:1.9}' +
    '.tool-night-prayer figure p{margin:8px 0 0;font-size:15px}' +
    '.tool-night-prayer figcaption{margin-top:8px;color:var(--folio-muted);font-size:13px}' +
    '.np-toast{position:fixed;z-index:9999;inset-inline:12px;bottom:calc(16px + env(safe-area-inset-bottom));max-width:480px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;background:var(--folio-card);color:var(--folio-ink);border:1px solid var(--folio-accent)}' +
    '.np-toast span{flex:1}.np-toast button{min-width:44px;min-height:44px;border:0;background:transparent;color:var(--folio-accent);font:inherit}',
  open,
  init(){
    setInterval(() => { check(Date.now()); paintHero(); }, 15000);
    addEventListener('qtv-tools', () => check(Date.now()));
    check(Date.now());
  },
});
})();
