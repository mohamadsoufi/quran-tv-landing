/* Tawaf and sa'i counter. The supplications in TEXTS are sliced from hadith source files (never typed);
   each is shown only at the place its narration gives, with its collection and number.
   There is no per-round du'a, because none is reported. The count stays on the device. */
(() => {
const TEXTS = {
  "talbiyah": "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لاَ شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لاَ شَرِيكَ لَكَ",
  "mosque": "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
  "rabbana": "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
  "maqam": "وَاتَّخِذُوا مِنْ مَقَامِ إِبْرَاهِيمَ مُصَلًّى",
  "safaVerse": "إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ",
  "safaStart": "أَبْدَأُ بِمَا بَدَأَ اللَّهُ بِهِ",
  "dhikr": "لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَىْءٍ قَدِيرٌ لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ أَنْجَزَ وَعْدَهُ وَنَصَرَ عَبْدَهُ وَهَزَمَ الأَحْزَابَ وَحْدَهُ"
};
const ROUNDS = 7;

const saved = () => {
  const s = store.get('tawaf-counter', {}) || {};
  const count = n => Number.isInteger(n) && n >= 0 && n <= ROUNDS ? n : 0;
  return {mode: s.mode === 'sai' ? 'sai' : 'tawaf', tawaf: count(s.tawaf), sai: count(s.sai)};
};
let asking = false;   // «من جديد» needs a second tap: a stray one must not lose the count

// the sources are written with Arabic figures: follow «أرقام لاتينية» when the reader asks for it
const cited = text => latinNums ? t(text).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) : t(text);
const card = (where, text, source, note) => '<section class="tcCard"><h3>' + t(where) + '</h3>' +
  (text ? '<p class="tcText" lang="ar" dir="rtl">' + text + '</p>' : '') +
  (note ? '<p class="tcNote">' + t(note) + '</p>' : '') +
  (source ? '<small>' + source.map(cited).join(' · ') + '</small>' : '') + '</section>';

const men = 'أجمعوا على أنه لا رمل على النساء (ابن المنذر، المغني)';

function tawafCards(done){
  if (done === ROUNDS) return card('خلف مقام إبراهيم', '﴿' + TEXTS.maqam + '﴾', ['صحيح مسلم ١٢١٨'],
    'ثم صلِّ ركعتين، تقرأ فيهما: الكافرون والإخلاص');
  return (done === 0 ?
      '<details class="tcBefore"><summary>' + t('قبل الطواف') + '</summary>' +
        card('التلبية بعد الإحرام', TEXTS.talbiyah, ['صحيح البخاري ١٥٤٩']) +
        card('عند دخول المسجد', TEXTS.mosque, ['صحيح مسلم ٧١٣']) + '</details>' : '') +
    card('عند الحجر الأسود', 'اللهُ أَكْبَرُ', ['صحيح البخاري ١٦١٣'], 'استلمه أو أشر إليه وكبّر') +
    card('بين الركن اليماني والحجر الأسود', TEXTS.rabbana, ['سنن أبي داود ١٨٩٢', 'حسّنه الألباني']) +
    (done < 3 ? card('الرمل', '', ['صحيح البخاري ١٦١٦', men],
      'في أول طواف عند القدوم: يُسرع الرجال في الأشواط الثلاثة الأولى') : '') +
    '<p class="tcFree">' + t('وفي بقية الشوط اذكر الله وادعُ بما شئت') + '</p>';
}

function saiCards(done){
  if (done === ROUNDS) return '';
  const hill = done % 2 ? 'على المروة' : 'على الصفا';
  return (done === 0 ? card('عند الاقتراب من الصفا، أول مرة', '﴿' + TEXTS.safaVerse + '﴾<br>' + TEXTS.safaStart, ['صحيح مسلم ١٢١٨']) : '') +
    card(hill, TEXTS.dhikr, ['صحيح مسلم ١٢١٨'], 'استقبل القبلة ووحّد الله وكبّره، وقل هذا ثلاث مرات وادعُ بينها') +
    card('بين العلمين الأخضرين', '', ['صحيح مسلم ١٢١٨', men], 'يسعى الرجال سعيًا شديدًا في بطن الوادي، ثم يمشون');
}

/* One seventh of the circle for each round, filled against the clock as tawaf goes round the Kaaba.
   The one under way is outlined, so a glance says where you are. Sa'i has the same seven parts. */
const KAABA = '<g class="tcKaaba" transform="translate(100 102) scale(3.2)"><path d="M0-10 10-5V7L0 12-10 7V-5Z"/>' +
  '<path d="M-10-5 0 0 10-5M0 0V12"/><path class="tcBelt" d="M-10-1 0 4 10-1"/></g>';
/* Inside the sa'i ring: the two hills, Safa on the right as in the Arabic, and an arrow to the one
   being walked to. It turns round with every round; the walk ends on al-Marwah. */
function hills(done){
  const to = done >= ROUNDS || done % 2 === 0 ? 'marwah' : 'safa';
  const hill = (key, x, label) => '<g class="tcHill' + (key === to ? ' to' : '') + '" data-hill="' + key + '"><path d="M' + (x - 19) +
    ' 112Q' + x + ' 68 ' + (x + 19) + ' 112Z"/><text x="' + x + '" y="131">' + t(label) + '</text></g>';
  return hill('marwah', 63, 'المروة') + hill('safa', 137, 'الصفا') + (done >= ROUNDS ? '' :
    '<path class="tcArrow" d="' + (to === 'marwah' ? 'M116 96H86m9-8-9 8 9 8' : 'M84 96h30m-9-8 9 8-9 8') + '"/>');
}
const point = turn => {
  const a = -Math.PI / 2 - turn * 2 * Math.PI;
  return (100 + 86 * Math.cos(a)).toFixed(1) + ' ' + (100 + 86 * Math.sin(a)).toFixed(1);
};
function ring(mode, done){
  const parts = [...Array(ROUNDS)].map((_, i) => '<path class="tcPart' + (i < done ? ' done' : i === done ? ' now' : '') +
    '" d="M' + point((i + .09) / ROUNDS) + 'A86 86 0 0 0 ' + point((i + .91) / ROUNDS) + '"/>').join('');
  return '<svg class="tcRing" viewBox="0 0 200 200" aria-hidden="true">' + parts + (mode === 'tawaf' ? KAABA : hills(done)) + '</svg>';
}

function draw(){
  const state = saved(), mode = state.mode, done = state[mode], finished = done === ROUNDS;
  const round = Math.min(done + 1, ROUNDS);
  const root = qtvTools.show('tawaf-counter',
    '<div class="tcTabs">' + [['tawaf', 'الطواف'], ['sai', 'السعي']].map(([key, label]) =>
      '<button type="button" data-mode="' + key + '" aria-pressed="' + (key === mode) + '">' + t(label) + '</button>').join('') +
    '</div>' +
    ring(mode, done) +
    '<div class="tcCount" aria-live="polite"><b>' + uiNum(done) + '</b><span>' + t('من {n}').replace('{n}', uiNum(ROUNDS)) + '</span></div>' +
    '<p class="tcNow">' + (finished ? t(mode === 'sai' ? 'تم السعي، وانتهيت على المروة' : 'تم الطواف') :
      t('الشوط') + ' ' + uiNum(round) + (mode === 'sai' ? ' · ' + t(round % 2 ? 'من الصفا إلى المروة' : 'من المروة إلى الصفا') : '')) + '</p>' +
    (finished ? (mode === 'tawaf' ? '<button type="button" class="tcMain" data-mode="sai">' + t('ابدأ السعي') + '</button>' : '') :
      '<button type="button" class="tcMain" data-add>' + t('أتممت الشوط') + '</button>') +
    '<div class="tcSmall"><button type="button" data-undo' + (done ? '' : ' disabled') + '>' + t('تراجع') + '</button>' +
      '<button type="button" data-reset' + (done ? '' : ' disabled') + '>' + t(asking ? 'اضغط مرة أخرى للتصفير' : 'من جديد') + '</button></div>' +
    (mode === 'sai' ? saiCards(done) : tawafCards(done)));

  const change = (next, focus) => {
    asking = false;
    store.set('tawaf-counter', Object.assign(state, next));
    draw();
    const target = focus && $('#ovBody ' + focus);
    if (target && !target.disabled) target.focus({preventScroll: true});
  };
  root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => change({mode: b.dataset.mode}, '.tcTabs [data-mode="' + b.dataset.mode + '"]'));
  const add = root.querySelector('[data-add]');
  // a double tap or a shaky thumb must not count two rounds; longer than that swallowed real taps
  if (add) add.onclick = () => {
    if (performance.now() - counted < 500) return;
    counted = performance.now();
    if (navigator.vibrate) navigator.vibrate(60);
    change({[mode]: done + 1}, '.tcMain');
    $('#ovBody').scrollTop = 0;
  };
  root.querySelector('[data-undo]').onclick = () => { counted = -Infinity; change({[mode]: done - 1}, '[data-undo]'); };
  root.querySelector('[data-reset]').onclick = () => {
    if (asking){ counted = -Infinity; change({[mode]: 0}); return; }
    asking = true; draw(); $('#ovBody [data-reset]').focus({preventScroll: true});
  };
}
let counted = -Infinity;

qtvTool({
  id: 'tawaf-counter',
  name: ['الطواف والسعي', 'Tawaf and sa’i', 'Tavaf ve sa’y'],
  line: ['عدّاد الأشواط للعمرة والحج', 'Round counter for Umrah and Hajj', 'Umre ve hac için şavt sayacı'],
  category: 'seasons',
  icon: '<g transform="translate(12 11.5) scale(.42)" vector-effect="non-scaling-stroke" stroke-width="3.6"><path d="M0-10 10-5V7L0 12-10 7V-5Z"/><path d="M-10-5 0 0 10-5M0 0V12M-10-1 0 4 10-1"/></g><g transform="translate(24 0) scale(-1 1)"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M18 2v3.5h-3.5"/></g>',
  launch: '2026-12-27',
  strings: [
    ['الطواف', 'Tawaf', 'Tavaf'], ['السعي', 'Sa’i', 'Sa’y'], ['الشوط', 'Round', 'Şavt'], ['من {n}', 'of {n}', '/ {n}'],
    ['أتممت الشوط', 'Round done', 'Şavtı bitirdim'], ['تراجع', 'Undo', 'Geri al'], ['من جديد', 'Start over', 'Baştan başla'],
    ['اضغط مرة أخرى للتصفير', 'Tap again to clear', 'Sıfırlamak için tekrar dokun'], ['ابدأ السعي', 'Start sa’i', 'Sa’ye başla'],
    ['تم الطواف', 'Tawaf complete', 'Tavaf tamamlandı'],
    ['الصفا', 'as-Safa', 'Safa'], ['المروة', 'al-Marwah', 'Merve'],
    ['تم السعي، وانتهيت على المروة', 'Sa’i complete, ending at al-Marwah', 'Sa’y tamamlandı, Merve’de bitti'],
    ['من الصفا إلى المروة', 'as-Safa to al-Marwah', 'Safa’dan Merve’ye'],
    ['من المروة إلى الصفا', 'al-Marwah to as-Safa', 'Merve’den Safa’ya'],
    ['قبل الطواف', 'Before tawaf', 'Tavaftan önce'],
    ['التلبية بعد الإحرام', 'Talbiyah, after ihram', 'İhramdan sonra telbiye'],
    ['عند دخول المسجد', 'Entering the mosque', 'Mescide girerken'],
    ['عند الحجر الأسود', 'At the Black Stone', 'Hacerülesved’de'],
    ['استلمه أو أشر إليه وكبّر', 'Touch it or point to it, and say the takbir', 'Ona dokun veya işaret et, tekbir getir'],
    ['بين الركن اليماني والحجر الأسود', 'Between the Yemeni Corner and the Black Stone', 'Rükn-i Yemânî ile Hacerülesved arasında'],
    ['حسّنه الألباني', 'graded hasan by al-Albani', 'Elbânî hasen demiştir'],
    ['الرمل', 'Raml (brisk walk)', 'Remel'],
    ['في أول طواف عند القدوم: يُسرع الرجال في الأشواط الثلاثة الأولى', 'First tawaf on arrival: men walk briskly in the first three rounds', 'Mekke’ye varıştaki ilk tavafta erkekler ilk üç şavtta hızlı yürür'],
    [men, 'No raml for women, by consensus (Ibn al-Mundhir, in al-Mughni)', 'Kadınlara remel yoktur, icmâ (İbnü’l-Münzir, el-Muğnî)'],
    ['وفي بقية الشوط اذكر الله وادعُ بما شئت', 'For the rest of the round, remember Allah and ask what you wish', 'Şavtın kalanında Allah’ı an, dilediğin duayı et'],
    ['خلف مقام إبراهيم', 'Behind the Station of Ibrahim', 'Makam-ı İbrahim’in arkasında'],
    ['ثم صلِّ ركعتين، تقرأ فيهما: الكافرون والإخلاص', 'Then pray two rak’ahs, reciting al-Kafirun and al-Ikhlas', 'Sonra Kâfirûn ve İhlâs okuyarak iki rekât kıl'],
    ['عند الاقتراب من الصفا، أول مرة', 'Nearing as-Safa, the first time only', 'Safa’ya yaklaşınca, yalnız ilk seferde'],
    ['على الصفا', 'On as-Safa', 'Safa üzerinde'], ['على المروة', 'On al-Marwah', 'Merve üzerinde'],
    ['استقبل القبلة ووحّد الله وكبّره، وقل هذا ثلاث مرات وادعُ بينها', 'Face the qiblah, declare Allah’s oneness and greatness, say this three times and make du’a in between', 'Kıbleye dön, Allah’ı tevhid ve tekbir et, bunu üç kez söyle ve aralarında dua et'],
    ['بين العلمين الأخضرين', 'Between the two green markers', 'İki yeşil işaret arasında'],
    ['يسعى الرجال سعيًا شديدًا في بطن الوادي، ثم يمشون', 'Men run in the bed of the valley, then walk', 'Erkekler vadi yatağında koşar, sonra yürür'],
    ['صحيح البخاري ١٥٤٩', 'Sahih al-Bukhari 1549', 'Buhârî 1549'], ['صحيح البخاري ١٦١٣', 'Sahih al-Bukhari 1613', 'Buhârî 1613'],
    ['صحيح البخاري ١٦١٦', 'Sahih al-Bukhari 1616', 'Buhârî 1616'], ['صحيح مسلم ٧١٣', 'Sahih Muslim 713', 'Müslim 713'],
    ['صحيح مسلم ١٢١٨', 'Sahih Muslim 1218', 'Müslim 1218'], ['سنن أبي داود ١٨٩٢', 'Sunan Abi Dawud 1892', 'Ebû Dâvûd 1892']
  ],
  css: [
    '.tool-tawaf-counter{display:flex;flex-direction:column;gap:12px;text-align:center;color:var(--folio-ink)}',
    '.tool-tawaf-counter button{font:inherit;color:inherit;cursor:pointer;min-height:48px;border-radius:14px;border:1px solid var(--folio-line);background:var(--folio-card);touch-action:manipulation}',
    '.tool-tawaf-counter button:disabled{opacity:.4;cursor:default}',
    '.tool-tawaf-counter .tcTabs,.tool-tawaf-counter .tcSmall{display:flex;gap:8px}',
    '.tool-tawaf-counter .tcTabs button,.tool-tawaf-counter .tcSmall button{flex:1;padding:6px 10px}',
    '.tool-tawaf-counter .tcTabs button[aria-pressed="true"],.tool-tawaf-counter .tcMain{background:var(--folio-primary);color:var(--folio-on-primary);border-color:var(--folio-primary)}',
    '.tool-tawaf-counter .tcRing{align-self:center;width:210px;height:210px;flex:none;fill:none;stroke-linecap:round;stroke-linejoin:round}',
    '.tool-tawaf-counter .tcPart{stroke:var(--folio-line);stroke-width:14}',
    '.tool-tawaf-counter .tcPart.now{stroke:var(--folio-muted)}',
    '.tool-tawaf-counter .tcPart.done{stroke:var(--folio-primary)}',
    '.tool-tawaf-counter .tcKaaba{stroke:var(--folio-accent);stroke-width:.8}',
    '.tool-tawaf-counter .tcBelt{stroke-width:1.6}',
    '.tool-tawaf-counter .tcHill path{fill:var(--folio-line)}',
    '.tool-tawaf-counter .tcHill.to path{fill:var(--folio-primary)}',
    '.tool-tawaf-counter .tcHill text{fill:var(--folio-ink);font-size:15px;text-anchor:middle}',
    '.tool-tawaf-counter .tcArrow{stroke:var(--folio-accent);stroke-width:4}',
    '.tool-tawaf-counter .tcCount{display:flex;justify-content:center;align-items:baseline;gap:8px}',
    '.tool-tawaf-counter .tcCount b{font-size:48px;line-height:1.2}',
    '.tool-tawaf-counter .tcCount span{font-size:24px;color:var(--folio-muted)}',
    '.tool-tawaf-counter .tcNow{margin:0;font-size:19px}',
    '.tool-tawaf-counter .tcMain{min-height:128px;font-size:28px;font-weight:700;flex:none}',
    '.tool-tawaf-counter .tcCard,.tool-tawaf-counter .tcBefore{background:var(--folio-soft);border-radius:14px;padding:12px}',
    '.tool-tawaf-counter .tcBefore summary{min-height:44px;line-height:44px;cursor:pointer}',
    '.tool-tawaf-counter .tcCard h3{margin:0 0 6px;font-size:15px;color:var(--folio-accent)}',
    '.tool-tawaf-counter .tcText{margin:0;font-size:25px;line-height:2}',
    '.tool-tawaf-counter .tcNote{margin:4px 0 0;font-size:15px}',
    '.tool-tawaf-counter .tcCard small{display:block;margin-top:6px;color:var(--folio-muted)}',
    '.tool-tawaf-counter .tcFree{margin:0;color:var(--folio-muted);font-size:14px}'
  ].join(''),
  open(){ asking = false; draw(); }
});
})();
