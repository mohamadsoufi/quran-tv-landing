/* «حاسبة الزكاة»: money, gold, silver and zakat al-fitr, worked out on the device. The metal prices
   of the day zakat falls due are fetched once a currency is chosen, or typed. Where the schools differ the reader picks, and the other answer is shown beside it.
   Sources: the list at the end of the tool (SOURCES); hadith wording is copied from fawazahmed0/hadith-api. */
(() => {
const NISAB = {gold: 85, silver: 595};              // grams of pure metal
const RATE = {lunar: 0.025, solar: 0.02577};        // a quarter of a tenth; more for the longer solar year
const HADITH = [[1405, "لَيْسَ فِيمَا دُونَ خَمْسِ أَوَاقٍ صَدَقَةٌ"],
  [1454, "وَفِي الرِّقَةِ رُبْعُ الْعُشْرِ"],
  [1503, "فَرَضَ رَسُولُ اللَّهِ صلى الله عليه وسلم زَكَاةَ الْفِطْرِ صَاعًا مِنْ تَمْرٍ، أَوْ صَاعًا مِنْ شَعِيرٍ عَلَى الْعَبْدِ وَالْحُرِّ، وَالذَّكَرِ وَالأُنْثَى، وَالصَّغِيرِ وَالْكَبِيرِ مِنَ الْمُسْلِمِينَ، وَأَمَرَ بِهَا أَنْ تُؤَدَّى قَبْلَ خُرُوجِ النَّاسِ إِلَى الصَّلاَةِ"]];

const STRINGS = [
  ['حاسبة الزكاة', 'Zakat calculator', 'Zekât hesaplayıcı'],
  ['المال والذهب والفطر', 'Money, gold and fitr', 'Para, altın ve fitre'],
  ['زكاة المال', 'Zakat on wealth', 'Mal zekâtı'],
  ['زكاة الفطر', 'Zakat al-fitr', 'Fitre'],
  ['كل ما تكتبه يبقى على جهازك.', 'What you type stays on your device.', 'Yazdıklarınız cihazınızda kalır.'],
  ['عملتك', 'Your currency', 'Para biriminiz'],
  ['اختر العملة', 'Choose', 'Seçin'],
  ['عملة أخرى (اكتب الأسعار بنفسك)', 'Another currency (type the prices)', 'Başka para birimi (fiyatları yazın)'],
  ['يوم وجوب زكاتك', 'The day your zakat is due', 'Zekâtınızın farz olduğu gün'],
  ['اليوم', 'Day', 'Gün'], ['الشهر', 'Month', 'Ay'], ['السنة', 'Year', 'Yıl'],
  ['اختر عملتك أولًا.', 'Choose your currency first.', 'Önce para biriminizi seçin.'],
  ['اختر يومًا صحيحًا لا يتجاوز اليوم.', 'Choose a real day, up to today.', 'Bugüne kadar geçerli bir gün seçin.'],
  ['جارٍ تحميل الأسعار…', 'Loading the prices…', 'Fiyatlar yükleniyor…'],
  ['تعذّر تحميل الأسعار. اكتبها بنفسك أو أعد المحاولة.', 'The prices could not be loaded. Type them or try again.', 'Fiyatlar yüklenemedi. Kendiniz yazın veya yeniden deneyin.'],
  ['السعر العالمي يوم {d}. عدّله إن اختلف السعر في بلدك.', 'World market price on {d}. Change it if the price in your country differs.', '{d} tarihli dünya piyasa fiyatı. Ülkenizde farklıysa değiştirin.'],
  ['أسعار كتبتها ليوم {d}.', 'Prices you typed for {d}.', '{d} için yazdığınız fiyatlar.'],
  ['هذه أسعار يوم {d}، وليست أسعار يوم زكاتك. حدّثها أولًا.', 'These prices are from {d}, not from the day your zakat is due. Update them first.', 'Bu fiyatlar {d} tarihli, zekât gününüzün değil. Önce güncelleyin.'],
  ['تحميل الأسعار', 'Load the prices', 'Fiyatları yükle'],
  ['✓ الأسعار محدّثة', '✓ Prices are up to date', '✓ Fiyatlar güncel'],
  ['ما تملك', 'What you own', 'Sahip olduklarınız'],
  ['النقود والمدخرات', 'Cash and savings', 'Nakit ve birikim'],
  ['ذهب مدّخر (غرام)', 'Gold held as savings (grams)', 'Birikim altını (gram)'],
  ['عيار الذهب المدّخر', 'Karat of the saved gold', 'Birikim altınının ayarı'],
  ['حلي ذهب للّبس (غرام)', 'Gold jewellery you wear (grams)', 'Takılan altın ziynet (gram)'],
  ['عيار الحلي', 'Karat of the jewellery', 'Ziynetin ayarı'],
  ['فضة مدّخرة (غرام)', 'Silver held as savings (grams)', 'Birikim gümüşü (gram)'],
  ['حلي فضة للّبس (غرام)', 'Silver jewellery you wear (grams)', 'Takılan gümüş ziynet (gram)'],
  ['ديون عليك حان وقتها', 'Debts you owe that are due', 'Vadesi gelmiş borçlarınız'],
  ['سعر الذهب والفضة ذلك اليوم', 'Gold and silver prices that day', 'O günün altın ve gümüş fiyatları'],
  ['سعر غرام الذهب عيار ٢٤', 'Price of 1 g of 24-karat gold', '24 ayar altının gram fiyatı'],
  ['سعر غرام الفضة', 'Price of 1 g of silver', 'Gümüşün gram fiyatı'],
  ['مسائل اختلف فيها العلماء', 'Where the scholars differ', 'Âlimlerin ihtilaf ettiği konular'],
  ['بأي نصاب تُقدَّر النقود؟', 'Which nisab measures money?', 'Para hangi nisaba göre ölçülür?'],
  ['الفضة: ٥٩٥ غرامًا', 'Silver: 595 g', 'Gümüş: 595 g'],
  ['أدنى النصابين: قرار المجمع الفقهي برابطة العالم الإسلامي وهيئة كبار العلماء بالسعودية', 'The lower one: ruling of the Muslim World League’s Fiqh Council and Saudi Arabia’s Council of Senior Scholars', 'Düşük olanı: Râbıta Fıkıh Konseyi ve Suudi Büyük Âlimler Heyeti kararı'],
  ['الذهب: ٨٥ غرامًا', 'Gold: 85 g', 'Altın: 85 g'],
  ['يجيز بعض العلماء التقدير بالذهب أيضًا', 'Some scholars also allow measuring by gold', 'Bazı âlimler altınla ölçmeye de cevaz verir'],
  ['حلي المرأة المعدّ للّبس', 'Jewellery kept for wearing', 'Takmak için olan ziynet'],
  ['فيه زكاة', 'Zakat is due on it', 'Zekâtı vardır'],
  ['مذهب الحنفية، واختاره ابن باز وابن عثيمين', 'The Hanafi school; also chosen by Ibn Baz and Ibn Uthaymeen', 'Hanefî mezhebi; İbn Bâz ve İbn Useymîn de bunu tercih etti'],
  ['لا زكاة فيه', 'No zakat on it', 'Zekâtı yoktur'],
  ['مذهب الجمهور: المالكية والشافعية والحنابلة', 'The majority: Maliki, Shafi’i and Hanbali', 'Cumhur: Mâlikî, Şâfiî ve Hanbelî'],
  ['الديون التي عليك', 'Debts you owe', 'Borçlarınız'],
  ['تُخصم من المال', 'Deducted from your wealth', 'Maldan düşülür'],
  ['مذهب الحنفية والحنابلة، وكذا المالكية في النقود بشروط', 'Hanafi and Hanbali; Maliki too for money, with conditions', 'Hanefî ve Hanbelî; Mâlikîler de parada şartlı olarak'],
  ['لا تُخصم', 'Not deducted', 'Düşülmez'],
  ['الأظهر عند الشافعية', 'The stronger view of the Shafi’i school', 'Şâfiî mezhebinde kuvvetli görüş'],
  ['اكتب ما تملك لترى الزكاة.', 'Type what you own to see the zakat.', 'Zekâtı görmek için sahip olduklarınızı yazın.'],
  ['اكتب سعر غرام الذهب.', 'Type the price of a gram of gold.', 'Altının gram fiyatını yazın.'],
  ['اكتب سعر غرام الفضة.', 'Type the price of a gram of silver.', 'Gümüşün gram fiyatını yazın.'],
  ['اكتب أرقامًا فقط.', 'Type numbers only.', 'Yalnızca sayı yazın.'],
  ['الذهب مع الفضة', 'Gold together with silver', 'Altın ile gümüş'],
  ['يُضم أحدهما إلى الآخر', 'Added together', 'Birbirine eklenir'],
  ['مذهب الجمهور: الحنفية والمالكية، ورواية عند الحنابلة', 'The majority: Hanafi and Maliki, and one Hanbali report', 'Cumhur: Hanefî ve Mâlikî, Hanbelîlerde bir rivayet'],
  ['لكل منهما نصابه', 'Each has its own nisab', 'Her birinin nisabı ayrıdır'],
  ['مذهب الشافعية، واختاره ابن عثيمين', 'The Shafi’i school; also chosen by Ibn Uthaymeen', 'Şâfiî mezhebi; İbn Useymîn de bunu tercih etti'],
  ['بأي سنة تحسب عامك؟', 'Which year do you count by?', 'Yılı neye göre sayıyorsunuz?'],
  ['الهجرية: ٢٫٥٪', 'Lunar (Hijri): 2.5%', 'Kamerî (hicrî): %2,5'],
  ['هي الأصل', 'This is the rule', 'Asıl olan budur'],
  ['الميلادية: ٢٫٥٧٧٪', 'Solar (Gregorian): 2.577%', 'Güneş (miladî): %2,577'],
  ['لمن تعسّر عليه الحول الهجري، والزيادة لأن السنة أطول', 'For those who cannot follow the lunar year; more, because the year is longer', 'Kamerî yılı takip edemeyen için; yıl uzun olduğundan oran artar'],
  ['نصاب النقود', 'Nisab for money', 'Para nisabı'],
  ['النصاب يوم {d}', 'Nisab (the threshold) on {d}', '{d} günü nisap (eşik)'],
  ['٥٩٥ غرام فضة × {p}', '595 g of silver × {p}', '595 g gümüş × {p}'],
  ['٨٥ غرام ذهب × {p}', '85 g of gold × {p}', '85 g altın × {p}'],
  ['✓ مالك فوق النصاب بمقدار {x}', '✓ Your wealth is above the nisab by {x}', '✓ Malınız nisabı {x} aşıyor'],
  ['✗ مالك تحت النصاب، وينقصه {x}', '✗ Your wealth is below the nisab, {x} short', '✗ Malınız nisabın altında, {x} eksik'],
  ['✓ بلغ مالك النصاب', '✓ Your wealth reaches the nisab', '✓ Malınız nisaba ulaşıyor'],
  ['✗ لم يبلغ مالك النصاب', '✗ Your wealth does not reach the nisab', '✗ Malınız nisaba ulaşmıyor'],
  ['الذهب والفضة يُحسبان بالوزن، ولكلٍّ قدره من النصاب.', 'Gold and silver count by weight, each as a share of its own nisab.', 'Altın ve gümüş ağırlıkla, her biri kendi nisabındaki payıyla sayılır.'],
  ['ذهبك الخالص من ٨٥ غرامًا', 'Your pure gold, out of 85 g', 'Saf altınınız (85 g üzerinden)'],
  ['فضتك من ٥٩٥ غرامًا', 'Your silver, out of 595 g', 'Gümüşünüz (595 g üzerinden)'],
  ['{x} غ', '{x} g', '{x} g'],
  ['المال المحسوب', 'Wealth counted', 'Hesaba katılan mal'],
  ['الزكاة الواجبة', 'Zakat due', 'Verilecek zekât'],
  ['لم يبلغ النصاب: لا زكاة.', 'Below the nisab: no zakat.', 'Nisaba ulaşmıyor: zekât yok.'],
  ['بالقول الآخر', 'On the other view', 'Diğer görüşe göre'],
  ['تجب إذا مرّ على المال عام وهو يبلغ النصاب. فإن نقص عنه أثناء العام بدأ العدّ من جديد عند الجمهور.', 'It is due once a year has passed while you held at least the nisab. If you fell below it, the majority restart the year.', 'Mal bir yıl boyunca nisab miktarında kalınca farz olur. Yıl içinde nisabın altına düşerse cumhura göre yıl yeniden başlar.'],
  ['من لا يملك إلا الذهب فنصابه بالوزن: ٨٥ غرامًا خالصًا، مهما بلغت قيمته. وتُضم النقود إلى الذهب والفضة.', 'If gold is all you own, its nisab goes by weight: 85 g of pure gold, whatever it is worth. Money is added to gold and silver.', 'Yalnız altını olanın nisabı ağırlıkladır: değeri ne olursa olsun 85 g saf altın. Para, altın ve gümüşe eklenir.'],
  ['لا تشمل الحاسبة التجارة والأسهم والزروع والأنعام والديون التي لك؛ اسأل أهل العلم.', 'Trade goods, shares, crops, livestock and money owed to you are not covered; ask a scholar.', 'Ticaret malı, hisse, ekin, hayvan ve alacaklar hesaba dahil değildir; bir âlime sorun.'],
  ['عدد الأشخاص (أنت ومن تعول)', 'People (you and those you support)', 'Kişi sayısı (siz ve baktıklarınız)'],
  ['مقدار الطعام للفرد', 'Food per person', 'Kişi başı gıda'],
  ['٣ كغ من قوت البلد تقريبًا (ابن باز)', 'About 3 kg of the local staple (Ibn Baz)', 'Yerel temel gıdadan yaklaşık 3 kg (İbn Bâz)'],
  ['٢٫٠٤ كغ قمحًا (دار الإفتاء المصرية)', '2.04 kg of wheat (Egypt’s Dar al-Ifta)', '2,04 kg buğday (Mısır Dârü’l-İftâ)'],
  ['١٫٦٢٥ كغ قمحًا أو زبيبًا (الحنفية)', '1.625 kg of wheat or raisins (Hanafi)', '1,625 kg buğday veya kuru üzüm (Hanefî)'],
  ['٣٫٢٥ كغ تمرًا أو شعيرًا (الحنفية)', '3.25 kg of dates or barley (Hanafi)', '3,25 kg hurma veya arpa (Hanefî)'],
  ['المبلغ المعلن للفرد', 'Announced amount per person', 'Kişi başı ilan edilen tutar'],
  ['كما أعلنه مسجدك أو جهة الإفتاء في بلدك هذا العام. يختلف من بلد إلى بلد، ومن مسجد إلى مسجد أحيانًا.', 'As your mosque or your country’s fatwa body announced it this year. It differs by country, and sometimes by mosque.', 'Bu yıl caminizin veya ülkenizdeki fetva kurumunun ilan ettiği tutar. Ülkeden ülkeye, bazen camiden camiye değişir.'],
  ['المبلغ الواجب', 'Amount to give', 'Verilecek tutar'],
  ['اكتب عدد الأشخاص.', 'Type the number of people.', 'Kişi sayısını yazın.'],
  ['الطعام الواجب', 'Food to give', 'Verilecek gıda'],
  ['أو طعامًا', 'Or as food', 'Veya gıda olarak'],
  ['{x} كغ', '{x} kg', '{x} kg'],
  ['إخراجها نقودًا: يجيزه الحنفية، وبه تفتي دار الإفتاء المصرية. وعند الجمهور (المالكية والشافعية والحنابلة) لا تجزئ إلا طعامًا.', 'Paying money instead: the Hanafi school allows it, and Egypt’s Dar al-Ifta rules so. For the majority (Maliki, Shafi’i, Hanbali) only food counts.', 'Para olarak vermek: Hanefîler caiz görür, Mısır Dârü’l-İftâ da böyle fetva verir. Cumhura (Mâlikî, Şâfiî, Hanbelî) göre yalnız gıda geçerlidir.'],
  ['تجب على من فضل عن قوته وقوت عياله يوم العيد (قول الجمهور).', 'Due on whoever has more than their own and their family’s food for Eid day (majority view).', 'Bayram günü kendisinin ve ailesinin yiyeceğinden fazlası olana vaciptir (cumhurun görüşü).'],
  ['أخرجها قبل صلاة العيد. وفي جواز تعجيلها خلاف: قبل العيد بيوم أو يومين، وأجازتها دار الإفتاء المصرية من أول رمضان.', 'Give it before the Eid prayer. Scholars differ on giving early: a day or two before, or, per Egypt’s Dar al-Ifta, from the start of Ramadan.', 'Bayram namazından önce verin. Erken vermekte görüş ayrılığı vardır: bir iki gün önce; Mısır Dârü’l-İftâ’ya göre Ramazan başından itibaren.'],
  ['المصادر', 'Sources', 'Kaynaklar'],
  ['صحيح البخاري', 'Sahih al-Bukhari', 'Sahîh-i Buhârî'],
  ['الموسوعة الفقهية، الدرر السنية', 'Fiqh encyclopedia, Dorar (Arabic)', 'Fıkıh ansiklopedisi, Dorar (Arapça)'],
  ['دار الإفتاء المصرية', 'Egypt’s Dar al-Ifta', 'Mısır Dârü’l-İftâ'],
  ['موقع ابن باز', 'Ibn Baz website', 'İbn Bâz sitesi'],
  ['إسلام ويب', 'Islamweb', 'Islamweb'],
  ['أسعار الذهب والفضة والعملات', 'Gold, silver and currency rates', 'Altın, gümüş ve döviz kurları'],
  ['الإسلام سؤال وجواب', 'IslamQA', 'IslamQA'],
  ['مسح ما كتبت', 'Clear what I typed', 'Yazdıklarımı sil'],
];

const DORAR = 'الموسوعة الفقهية، الدرر السنية', IFTA = 'دار الإفتاء المصرية';
const dorar = n => 'https://dorar.net/feqhia/' + n, ifta = n => 'https://www.dar-alifta.org/ar/fatwa/details/' + n;
const SOURCES = [
  [DORAR, [2113, 2115, 2149, 2153, 2157, 2162, 2134, 2155, 2573, 2582, 2593, 2597].map(n => [n, dorar(n)])],
  [IFTA, [[15928, ifta(15928)], [13051, ifta(13051)], [11208, ifta(11208)], [10007, 'https://www.dar-alifta.org/ar/articles/details/10007']]],
  ['موقع ابن باز', [[13279, 'https://binbaz.org.sa/fatwas/13279']]],
  ['إسلام ويب', [[95760, 'https://www.islamweb.net/ar/fatwa/95760']]],
  ['الإسلام سؤال وجواب', [49793, 291209, 585436, 220039].map(n => [n, 'https://islamqa.info/ar/answers/' + n])],
];

const KEY = 'zakat.input';
const START = {tab: 'money', nisab: 'silver', jewels: 'count', debtRule: 'deduct', mix: 'join', year: 'lunar', currency: '', fitrKg: '3', karat: '24', jewelKarat: '21'};
const load = () => {
  const s = Object.assign({}, START, store.get(KEY, null) || {}, {due: today()});   // a new year never opens on last year's day
  if (s.fitrDay && daysApart(s.fitrDay, s.due) > 180) s.fitrAmount = '';            // nor on last Ramadan's amount
  return s;
};

/* the prices: one public file a day holds an ounce of gold in every currency, silver included, kept
   by date since March 2024. Only the day is asked for: neither the currency nor any amount is sent */
const RATES = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{day}/v1/currencies/xau.min.json';
const FIRST_DAY = '2024-03-06', OUNCE = 31.1034768;   // grams in a troy ounce
// currencies whose published rate is the one people pay; any other can be typed
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CAD', 'AUD', 'TRY', 'SAR', 'AED', 'QAR', 'KWD', 'BHD',
  'OMR', 'JOD', 'EGP', 'MAD', 'TND', 'DZD', 'ILS', 'PKR', 'INR', 'BDT', 'IDR', 'MYR', 'SGD'];
const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
function today(){ const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
const daysApart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
const realDay = day => { const at = new Date(day + 'T00:00:00Z'); return !isNaN(at) && at.toISOString().slice(0, 10) === day; };
async function pricesOn(day, currency){
  // today's file may not be out yet, and a day is missing now and then: step back up to three days
  const tries = day === today() ? ['latest'] : [0, 1, 2, 3].map(back => new Date(Date.parse(day) - back * 86400000).toISOString().slice(0, 10));
  for (const tag of tries){
    const res = await fetch(RATES.replace('{day}', tag), {cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!res.ok) continue;
    const {date, xau} = await res.json();
    const gold = xau[currency.toLowerCase()] / OUNCE, silver = gold / xau.xag;
    // a broken file must not become someone's zakat
    if (!(gold > 0 && silver > 0 && xau.xag > 10 && xau.xag < 300) || !realDay(date) || daysApart(date, day) > 3) break;
    return {gold, silver, date};
  }
  throw new Error('no prices');
}

// Arabic or Latin digits, with either decimal mark; null when it is not a number
function number(text){
  let s = String(text || '').replace(/[٠-٩۰-۹]/g, d => d.charCodeAt(0) % 16).replace(/[\s\u00a0٬'’]/g, '').replace(/٫/g, '.').replace(/،/g, ',');
  if (!s) return 0;
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s) || /^\d{1,2}(,\d\d)*,\d{3}(\.\d*)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3}){2,}(,\d*)?$/.test(s) || /^\d{1,3}(\.\d{3})+,\d*$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

/* What is owed under one set of choices; {need} names the price still missing. Gold and silver are
   measured by weight, money by the nisab chosen, and each counts as a part of its own nisab: half a
   nisab of gold with half a nisab of money makes a whole one (islamqa 585436). Debts come off the
   money first, then silver, then gold. */
function reckon(v, pick){
  const goldGrams = v.gold * v.karat / 24 + (pick.jewels === 'count' ? v.jewelGold * v.jewelKarat / 24 : 0);
  const silverGrams = v.silver + (pick.jewels === 'count' ? v.jewelSilver : 0);
  if ((goldGrams || v.cash && pick.nisab === 'gold') && !v.goldPrice) return {need: 'gold'};
  if ((silverGrams || v.cash && pick.nisab === 'silver') && !v.silverPrice) return {need: 'silver'};
  let owed = pick.debtRule === 'deduct' ? v.debts : 0;
  const after = value => { const paid = Math.min(owed, value); owed -= paid; return value - paid; };
  const cash = after(v.cash), silver = after(silverGrams * v.silverPrice), gold = after(goldGrams * v.goldPrice);
  const goldNisab = NISAB.gold * v.goldPrice, silverNisab = NISAB.silver * v.silverPrice;
  const cashNisab = pick.nisab === 'gold' ? goldNisab : silverNisab;
  const part = (value, nisab) => value ? value / nisab : 0;
  const whole = parts => parts >= 1 - 1e-9;
  // money completes the nisab of either metal, whichever view is taken of the two metals
  const goldDue = gold > 0 && whole(part(gold + cash, goldNisab)), silverDue = silver > 0 && whole(part(silver + cash, silverNisab));
  const wealth = cash + silver + gold;
  const joined = whole(part(gold, goldNisab) + part(silver, silverNisab) + part(cash, cashNisab)) || goldDue || silverDue;
  const goldAndMoney = gold > 0 && whole(part(gold, goldNisab) + part(cash, cashNisab));
  const base = pick.mix === 'join' ? (joined ? wealth : 0)
    : (goldAndMoney || goldDue ? gold : 0) + (silverDue ? silver : 0) +
      (goldAndMoney || goldDue || silverDue || whole(part(cash, cashNisab)) ? cash : 0);
  return {wealth, goldGrams, silverGrams, cashNisab: v.cash ? cashNisab : 0, due: base * RATE[pick.year]};
}

// one kind of digit everywhere, as the settings ask: in the wording, the results and the boxes
const digits = text => String(text).replace(/[٠-٩۰-۹]/g, d => d.charCodeAt(0) % 16);
const inDigits = text => uiNum(digits(text));
const say = text => uiLang !== 'ar' ? t(text) : latinNums ? digits(t(text)).replace(/٫/g, '.').replace(/٪/g, '%') : inDigits(t(text));

// thousands apart with commas; anything that is not a plain number is left as typed
const group = text => /^\d*(\.\d*)?$/.test(text) ? text.replace(/^\d+/, whole => whole.replace(/\B(?=(\d{3})+$)/g, ',')) : text;
const shown = text => { const n = number(text); return inDigits(n === null || !text ? text || '' : group(String(n))); };
// redraws a box while it is typed in, keeping the cursor after the same digit. The commas there are
// ours, so a comma the reader types is the decimal mark
function retype(el, event){
  let text = el.value, at = el.selectionStart;
  const typed = event.data || '';
  if (typed.length > 1 || /^insertFrom/.test(event.inputType)){ el.value = shown(text); return; }   // pasted or filled
  if (/^[,،٫]$/.test(typed)) text = text.slice(0, at - 1) + '.' + text.slice(at);
  const bare = part => digits(part).replace(/٫/g, '.').replace(/,/g, '');
  let before = bare(text.slice(0, at)), all = bare(text);
  // erasing only a comma would bring it straight back: take the digit beside it
  if (/^delete/.test(event.inputType) && all === bare(el.dataset.was || '') && before){
    const back = event.inputType === 'deleteContentBackward', cut = back ? before.length - 1 : before.length;
    all = all.slice(0, cut) + all.slice(cut + 1);
    if (back) before = before.slice(0, -1);
  }
  el.value = el.dataset.was = inDigits(group(all));
  let seen = 0; at = 0;
  while (at < el.value.length && seen < before.length) if (el.value[at++] !== ',') seen++;
  el.setSelectionRange(at, at);
}

// an amount never stands without its currency
const plain = (n, places = 2) => uiNum(n.toLocaleString('en-US', {maximumFractionDigits: places}));
function money(n, currency){
  if (!CURRENCIES.includes(currency)) return plain(n);
  const format = new Intl.NumberFormat(uiLang, {style: 'currency', currency, currencyDisplay: 'narrowSymbol'});
  return '<bdi>' + plain(n, format.resolvedOptions().maximumFractionDigits) + '\u00a0' +
    format.formatToParts(0).find(p => p.type === 'currency').value + '</bdi>';
}
const showDay = day => '\u2068' + uiNum(day.split('-').reverse().map(Number).join('/')) + '\u2069';
const OTHER = {nisab: {silver: 'gold', gold: 'silver'}, jewels: {count: 'skip', skip: 'count'}, debtRule: {deduct: 'keep', keep: 'deduct'},
  mix: {join: 'apart', apart: 'join'}};
const LABEL = {nisab: {silver: 'الفضة: ٥٩٥ غرامًا', gold: 'الذهب: ٨٥ غرامًا'}, jewels: {count: 'فيه زكاة', skip: 'لا زكاة فيه'},
  debtRule: {deduct: 'تُخصم من المال', keep: 'لا تُخصم'}, mix: {join: 'يُضم أحدهما إلى الآخر', apart: 'لكل منهما نصابه'}};
const HEADING = {nisab: 'نصاب النقود', jewels: 'حلي المرأة المعدّ للّبس', debtRule: 'الديون التي عليك', mix: 'الذهب مع الفضة'};
const MONEY_FIELDS = ['cash', 'gold', 'jewelGold', 'silver', 'jewelSilver', 'debts', 'goldPrice', 'silverPrice'];

const field = (s, key, label) => '<label class="zkField"><span>' + say(label) + '</span><input type="text" inputmode="decimal" autocomplete="off" dir="ltr" name="' +
  key + '" value="' + escHTML(shown(s[key])) + '"></label>';
const karat = (s, key, label) => '<label class="zkField"><span>' + say(label) + '</span><select name="' + key + '">' +
  [24, 22, 21, 18, 14].map(k => '<option value="' + k + '"' + (String(k) === String(s[key]) ? ' selected' : '') + '>' + uiNum(k) + '</option>').join('') + '</select></label>';
const choice = (s, name, title, options) => '<fieldset><legend>' + say(title) + '</legend>' + options.map(([value, label, why]) =>
  '<label class="zkChoice"><input type="radio" name="' + name + '" value="' + value + '"' + (s[name] === value ? ' checked' : '') +
  '><span><b>' + say(label) + '</b><small>' + say(why) + '</small></span></label>').join('') + '</fieldset>';
const note = text => '<p class="zkNote">' + say(text) + '</p>';
const options = (list, chosen) => list.map(([value, label]) =>
  '<option value="' + value + '"' + (String(value) === String(chosen) ? ' selected' : '') + '>' + label + '</option>').join('');
function currencyField(s){
  const names = new Intl.DisplayNames([uiLang], {type: 'currency'});
  return '<label class="zkField zkWide"><span>' + say('عملتك') + '</span><select name="currency">' + options([['', say('اختر العملة')]]
    .concat(CURRENCIES.map(code => [code, names.of(code) + ' (' + code + ')']), [['other', say('عملة أخرى (اكتب الأسعار بنفسك)')]]), s.currency) + '</select></label>';
}
function dayField(s){
  const [year, month, day] = s.due.split('-').map(Number), last = Number(today().slice(0, 4));
  const run = (from, to) => Array.from({length: to - from + 1}, (_, i) => [from + i, uiNum(from + i)]);
  const pick = (name, label, list, chosen) => '<select name="' + name + '" aria-label="' + say(label) + '">' + options(list, chosen) + '</select>';
  return '<fieldset class="zkDay"><legend>' + say('يوم وجوب زكاتك') + '</legend><div>' + pick('dueDay', 'اليوم', run(1, 31), day) +
    pick('dueMonth', 'الشهر', run(1, 12), month) + pick('dueYear', 'السنة', run(2024, last), year) + '</div></fieldset>';
}

function hadith(numbers){
  return HADITH.filter(h => numbers.includes(h[0])).map(([n, words]) => '<blockquote class="zkHadith"><p lang="ar" dir="rtl">«' + words +
    '»</p><a target="_blank" rel="noopener noreferrer" href="https://sunnah.com/bukhari:' + n + '">' + say('صحيح البخاري') + ' ' + uiNum(n) + '</a></blockquote>').join('');
}
const sources = () => '<details class="zkSources"><summary>' + say('المصادر') + '</summary>' + SOURCES.map(([name, links]) =>
  '<p>' + say(name) + ': ' + links.map(([n, url]) => '<a target="_blank" rel="noopener noreferrer" href="' + url + '">' + uiNum(n) + '</a>').join(' ') + '</p>').join('') +
  '<p>' + say('أسعار الذهب والفضة والعملات') + ': <a target="_blank" rel="noopener noreferrer" href="https://github.com/fawazahmed0/exchange-api">currency-api</a></p></details>';

function moneyForm(s){
  return currencyField(s) + dayField(s) + '<h3>' + say('ما تملك') + '</h3>' + field(s, 'cash', 'النقود والمدخرات') +
    field(s, 'gold', 'ذهب مدّخر (غرام)') + karat(s, 'karat', 'عيار الذهب المدّخر') +
    field(s, 'jewelGold', 'حلي ذهب للّبس (غرام)') + karat(s, 'jewelKarat', 'عيار الحلي') +
    field(s, 'silver', 'فضة مدّخرة (غرام)') + field(s, 'jewelSilver', 'حلي فضة للّبس (غرام)') +
    field(s, 'debts', 'ديون عليك حان وقتها') +
    '<h3>' + say('سعر الذهب والفضة ذلك اليوم') + '</h3>' + field(s, 'goldPrice', 'سعر غرام الذهب عيار ٢٤') + field(s, 'silverPrice', 'سعر غرام الفضة') +
    '<p class="zkNote zkPrices" role="status"></p><button type="button" class="zkLoad">' + say('تحميل الأسعار') + '</button>' +
    '<div class="zkResult" role="status" aria-live="polite"></div>' +
    '<h3>' + say('مسائل اختلف فيها العلماء') + '</h3>' +
    choice(s, 'nisab', 'بأي نصاب تُقدَّر النقود؟', [
      ['silver', 'الفضة: ٥٩٥ غرامًا', 'أدنى النصابين: قرار المجمع الفقهي برابطة العالم الإسلامي وهيئة كبار العلماء بالسعودية'],
      ['gold', 'الذهب: ٨٥ غرامًا', 'يجيز بعض العلماء التقدير بالذهب أيضًا']]) +
    choice(s, 'jewels', 'حلي المرأة المعدّ للّبس', [
      ['count', 'فيه زكاة', 'مذهب الحنفية، واختاره ابن باز وابن عثيمين'],
      ['skip', 'لا زكاة فيه', 'مذهب الجمهور: المالكية والشافعية والحنابلة']]) +
    choice(s, 'debtRule', 'الديون التي عليك', [
      ['deduct', 'تُخصم من المال', 'مذهب الحنفية والحنابلة، وكذا المالكية في النقود بشروط'],
      ['keep', 'لا تُخصم', 'الأظهر عند الشافعية']]) +
    choice(s, 'mix', 'الذهب مع الفضة', [
      ['join', 'يُضم أحدهما إلى الآخر', 'مذهب الجمهور: الحنفية والمالكية، ورواية عند الحنابلة'],
      ['apart', 'لكل منهما نصابه', 'مذهب الشافعية، واختاره ابن عثيمين']]) +
    choice(s, 'year', 'بأي سنة تحسب عامك؟', [
      ['lunar', 'الهجرية: ٢٫٥٪', 'هي الأصل'],
      ['solar', 'الميلادية: ٢٫٥٧٧٪', 'لمن تعسّر عليه الحول الهجري، والزيادة لأن السنة أطول']]) +
    note('تجب إذا مرّ على المال عام وهو يبلغ النصاب. فإن نقص عنه أثناء العام بدأ العدّ من جديد عند الجمهور.') +
    note('من لا يملك إلا الذهب فنصابه بالوزن: ٨٥ غرامًا خالصًا، مهما بلغت قيمته. وتُضم النقود إلى الذهب والفضة.') +
    note('لا تشمل الحاسبة التجارة والأسهم والزروع والأنعام والديون التي لك؛ اسأل أهل العلم.') +
    hadith([1405, 1454]);
}

const goodDay = day => realDay(day) && day >= FIRST_DAY && day <= today();
// the threshold in the chosen currency and, once something is typed, which side of it the wealth is
function threshold(s, v, r){
  // a holding of one metal only is measured by that metal; anything else by the nisab chosen for money
  const metal = r && !v.cash && r.goldGrams && !r.silverGrams ? 'gold' : r && !v.cash && r.silverGrams && !r.goldGrams ? 'silver' : s.nisab;
  const price = v[metal + 'Price'], limit = NISAB[metal] * price;
  if (!price) return '';
  const line = text => say(text).replace('{p}', money(price, s.currency));
  let verdict = '';
  if (r){
    const gap = r.wealth - limit, over = r.due > 0;
    const plainly = over ? gap > -0.005 : gap < 0;   // else the weights decided, not the values
    const text = !plainly || (over && gap < 0.005) ? (over ? '✓ بلغ مالك النصاب' : '✗ لم يبلغ مالك النصاب')
      : over ? '✓ مالك فوق النصاب بمقدار {x}' : '✗ مالك تحت النصاب، وينقصه {x}';
    verdict = '<p class="zkVerdict" data-over="' + over + '">' + say(text).replace('{x}', money(Math.abs(gap), s.currency)) + '</p>' +
      (plainly ? '' : '<small>' + say('الذهب والفضة يُحسبان بالوزن، ولكلٍّ قدره من النصاب.') + '</small>');
  }
  return '<div class="zkNisab"><p>' + say('النصاب يوم {d}').replace('{d}', showDay(s.priceDay || s.due)) + '</p><strong data-nisab>' + money(limit, s.currency) +
    '</strong><small>' + line(metal === 'gold' ? '٨٥ غرام ذهب × {p}' : '٥٩٥ غرام فضة × {p}') + '</small>' + verdict + '</div>';
}

function moneyResult(s){
  const v = {karat: Number(s.karat), jewelKarat: Number(s.jewelKarat)};
  for (const key of MONEY_FIELDS) v[key] = number(s[key]);
  if (MONEY_FIELDS.some(key => v[key] === null)) return note('اكتب أرقامًا فقط.');
  if (!(v.cash || v.gold || v.silver || v.jewelGold || v.jewelSilver)){
    const current = s.currency && goodDay(s.due) && !(s.priceDay && daysApart(s.priceDay, s.due) > 3);
    return (current ? threshold(s, v) : '') + note('اكتب ما تملك لترى الزكاة.');
  }
  if (!s.currency) return note('اختر عملتك أولًا.');
  if (!goodDay(s.due)) return note('اختر يومًا صحيحًا لا يتجاوز اليوم.');
  if ((v.goldPrice || v.silverPrice) && s.priceDay && daysApart(s.priceDay, s.due) > 3)
    return '<p class="zkNote">' + say('هذه أسعار يوم {d}، وليست أسعار يوم زكاتك. حدّثها أولًا.').replace('{d}', showDay(s.priceDay)) + '</p>';
  const r = reckon(v, s);
  if (r.need) return note(r.need === 'gold' ? 'اكتب سعر غرام الذهب.' : 'اكتب سعر غرام الفضة.');
  // every choice that would change the answer says so, with the price it still needs
  const others = Object.keys(OTHER).map(name => {
    const value = OTHER[name][s[name]];
    if (name === 'jewels' && !v.jewelGold && !v.jewelSilver) return '';
    if (name === 'debtRule' && !v.debts) return '';
    if (name === 'nisab' && !v.cash) return '';
    const other = reckon(v, {...s, [name]: value});
    if (!other.need && Math.abs(other.due - r.due) < 0.005) return '';
    const answer = other.need ? say(other.need === 'gold' ? 'اكتب سعر غرام الذهب.' : 'اكتب سعر غرام الفضة.') : '<b data-due="' + name + '">' + money(other.due, s.currency) + '</b>';
    return '<li>' + say(HEADING[name]) + ' · ' + say(LABEL[name][value]) + ': ' + answer + '</li>';
  }).join('');
  const grams = n => say('{x} غ').replace('{x}', plain(n));
  const row = (label, name, value) => '<dt>' + say(label) + '</dt><dd data-' + name + '>' + value + '</dd>';
  return threshold(s, v, r) + '<dl>' + row('المال المحسوب', 'wealth', money(r.wealth, s.currency)) +
    (r.goldGrams ? row('ذهبك الخالص من ٨٥ غرامًا', 'gold', grams(r.goldGrams)) : '') +
    (r.silverGrams ? row('فضتك من ٥٩٥ غرامًا', 'silver', grams(r.silverGrams)) : '') + '</dl>' +
    (r.due ? '<p class="zkDue">' + say('الزكاة الواجبة') + '<strong data-due="main">' + money(r.due, s.currency) + '</strong></p>'
      : '<p class="zkDue">' + say('لم يبلغ النصاب: لا زكاة.') + '</p>') +
    (others ? '<div class="zkOther"><p>' + say('بالقول الآخر') + '</p><ul>' + others + '</ul></div>' : '');
}

const AMOUNTS = [['3', '٣ كغ من قوت البلد تقريبًا (ابن باز)'], ['2.04', '٢٫٠٤ كغ قمحًا (دار الإفتاء المصرية)'],
  ['1.625', '١٫٦٢٥ كغ قمحًا أو زبيبًا (الحنفية)'], ['3.25', '٣٫٢٥ كغ تمرًا أو شعيرًا (الحنفية)']];
function fitrForm(s){
  return currencyField(s) + field(s, 'people', 'عدد الأشخاص (أنت ومن تعول)') + field(s, 'fitrAmount', 'المبلغ المعلن للفرد') +
    note('كما أعلنه مسجدك أو جهة الإفتاء في بلدك هذا العام. يختلف من بلد إلى بلد، ومن مسجد إلى مسجد أحيانًا.') +
    '<label class="zkField zkWide"><span>' + say('مقدار الطعام للفرد') + '</span><select name="fitrKg">' + AMOUNTS.map(([value, label]) =>
      '<option value="' + value + '"' + (s.fitrKg === value ? ' selected' : '') + '>' + say(label) + '</option>').join('') + '</select></label>' +
    '<div class="zkResult" role="status" aria-live="polite"></div>' +
    note('إخراجها نقودًا: يجيزه الحنفية، وبه تفتي دار الإفتاء المصرية. وعند الجمهور (المالكية والشافعية والحنابلة) لا تجزئ إلا طعامًا.') +
    note('تجب على من فضل عن قوته وقوت عياله يوم العيد (قول الجمهور).') +
    note('أخرجها قبل صلاة العيد. وفي جواز تعجيلها خلاف: قبل العيد بيوم أو يومين، وأجازتها دار الإفتاء المصرية من أول رمضان.') +
    hadith([1503]);
}
function fitrResult(s){
  const people = number(s.people), amount = number(s.fitrAmount);
  if (people === null || amount === null || !Number.isInteger(people)) return note('اكتب أرقامًا فقط.');
  if (!people) return note('اكتب عدد الأشخاص.');
  const kg = people * Number(s.fitrKg);
  if (amount && !s.currency) return note('اختر عملتك أولًا.');
  const food = say('{x} كغ').replace('{x}', uiNum(Math.round(kg * 1000) / 1000));
  return (amount ? '<p class="zkDue">' + say('المبلغ الواجب') + '<strong data-value>' + money(people * amount, s.currency) + '</strong></p>' : '') +
    '<dl><dt>' + say(amount ? 'أو طعامًا' : 'الطعام الواجب') + '</dt><dd data-kg>' + food + '</dd></dl>';
}

function open(){
  const s = load();
  const fitr = s.tab === 'fitr';
  const box = qtvTools.show('zakat', '<div class="zkTabs">' + [['money', 'زكاة المال'], ['fitr', 'زكاة الفطر']].map(([key, label]) =>
    '<button type="button" data-tab="' + key + '" aria-pressed="' + (key === s.tab) + '">' + say(label) + '</button>').join('') + '</div>' +
    note('كل ما تكتبه يبقى على جهازك.') +
    '<form autocomplete="off" data-notr>' + (fitr ? fitrForm(s) : moneyForm(s)) + '</form>' +
    '<button type="button" class="zkClear">' + say('مسح ما كتبت') + '</button>' + sources());
  const form = box.querySelector('form'), result = box.querySelector('.zkResult');
  const status = box.querySelector('.zkPrices');
  let asked = 0, state = '';
  const paint = () => {
    result.innerHTML = fitr ? fitrResult(s) : moneyResult(s);
    if (fitr) return;
    box.querySelector('.zkLoad').hidden = !CURRENCIES.includes(s.currency);
    for (const name of ['goldPrice', 'silverPrice']) form.elements[name].classList.toggle('sk', state === 'جارٍ تحميل الأسعار…');
    status.textContent = state ? say(state) : !s.priceDay ? '' :
      say(s.priceTyped ? 'أسعار كتبتها ليوم {d}.' : 'السعر العالمي يوم {d}. عدّله إن اختلف السعر في بلدك.').replace('{d}', showDay(s.priceDay));
  };
  const setPrices = (gold, silver, day) => {
    Object.assign(s, {goldPrice: gold, silverPrice: silver, priceDay: day, priceTyped: false});
    store.set(KEY, s);
    for (const name of ['goldPrice', 'silverPrice']) form.elements[name].value = shown(s[name]);
  };
  async function loadPrices(){
    const mine = ++asked;   // only the last question asked may answer
    state = '';
    if (!CURRENCIES.includes(s.currency) || !goodDay(s.due)) return paint();
    state = 'جارٍ تحميل الأسعار…'; paint();
    try {
      const {gold, silver, date} = await pricesOn(s.due, s.currency);
      if (mine !== asked || !form.isConnected) return;
      // as money is written in that currency (1.27 €, 0.425 KWD): what is shown is what is counted
      const places = Math.max(2, new Intl.NumberFormat('en', {style: 'currency', currency: s.currency}).resolvedOptions().maximumFractionDigits);
      const round = n => String(Number(n.toFixed(places)));
      setPrices(round(gold), round(silver), date);
      state = '';
      paint();
      return true;
    } catch (e){
      if (mine !== asked || !form.isConnected) return;
      state = 'تعذّر تحميل الأسعار. اكتبها بنفسك أو أعد المحاولة.';
    }
    paint();
  }
  form.oninput = form.onchange = event => {
    const el = event.target;
    if (!el.name) return;
    if (el.type === 'text' && event.type === 'input') retype(el, event);
    if (event.type === 'input' && el.tagName === 'SELECT') return;   // its change event follows
    if (event.type === 'change' && el.type === 'text') return;        // already read as it was typed
    s[el.name] = el.value;
    if (el.name === 'fitrAmount') s.fitrDay = today();
    if (/^(gold|silver)Price$/.test(el.name)){ asked++; state = ''; Object.assign(s, {priceDay: s.due, priceTyped: true}); }
    if (/^due/.test(el.name)) s.due = iso(form.elements.dueYear.value, form.elements.dueMonth.value, form.elements.dueDay.value);
    store.set(KEY, s);
    // a price belongs to one currency and one day
    if (el.name === 'currency' && !fitr){ setPrices('', '', ''); loadPrices(); }
    else if (el.name === 'currency') Object.assign(s, {goldPrice: '', silverPrice: '', priceDay: '', priceTyped: false}), store.set(KEY, s);
    else if (/^due/.test(el.name)) loadPrices();
    paint();
  };
  form.addEventListener('beforeinput', event => { event.target.dataset.was = event.target.value; });
  form.onsubmit = event => event.preventDefault();
  // the reader's keys (arrows turn pages) must not reach past a field being typed in
  box.addEventListener('keydown', event => { if (event.key !== 'Escape') event.stopPropagation(); });
  box.querySelectorAll('[data-tab]').forEach(button => button.onclick = () => {
    store.set(KEY, {...s, tab: button.dataset.tab});
    open();
    $('#ovBody [data-tab="' + button.dataset.tab + '"]').focus({preventScroll: true});
  });
  box.querySelector('.zkClear').onclick = () => { store.set(KEY, {tab: s.tab}); open(); };
  paint();
  if (!fitr){
    // the same prices may come back, so the button itself says that it asked and what happened
    const button = box.querySelector('.zkLoad'), rest = () => button.textContent = say('تحميل الأسعار');
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = say('جارٍ تحميل الأسعار…');
      const [done] = await Promise.all([loadPrices(), new Promise(next => setTimeout(next, 600))]);
      button.disabled = false;
      if (!done) return rest();
      button.textContent = say('✓ الأسعار محدّثة');
      setTimeout(rest, 2500);
    };
    // prices loaded on another day are loaded again; typed ones are asked for again
    if (CURRENCIES.includes(s.currency) && !s.priceTyped && s.priceDay !== s.due) loadPrices();
  }
}

qtvTool({
  id: 'zakat',
  name: ['حاسبة الزكاة', 'Zakat calculator', 'Zekât hesaplayıcı'],
  line: ['المال والذهب والفطر', 'Money, gold and fitr', 'Para, altın ve fitre'],
  category: 'giving',
  icon: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  launch: '2026-12-27',
  strings: STRINGS,
  css: `
.tool-zakat{padding:4px 2px 16px;color:var(--folio-ink);text-align:start;max-width:34rem;margin:0 auto}
.tool-zakat h3{font-size:1rem;margin:18px 0 6px;color:var(--accent)}
.tool-zakat .zkTabs{display:flex;gap:8px}
#ov .tool-zakat button{min-height:44px;padding:8px 14px;border:1px solid var(--folio-edge);border-radius:12px;background:var(--folio-card);color:var(--folio-ink);font:inherit;cursor:pointer}
.tool-zakat .zkTabs button{flex:1}
#ov .tool-zakat .zkTabs button[aria-pressed="true"]{background:var(--folio-primary);border-color:var(--folio-primary);color:var(--folio-base)}
.tool-zakat .zkField{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0}
.tool-zakat .zkField>span{flex:1 1 0;min-width:0}
.tool-zakat .zkWide{flex-direction:column;align-items:stretch}
.tool-zakat .zkWide>:is(span,select){flex:none}
.tool-zakat .zkField :is(input,select){flex:0 1 46%;min-width:0;min-height:44px;padding:6px 10px;border:1px solid var(--folio-edge);border-radius:10px;background:var(--folio-card);color:var(--folio-ink);font:inherit}
.tool-zakat fieldset{border:1px solid var(--folio-line);border-radius:12px;margin:10px 0;padding:6px 12px}
.tool-zakat legend{padding:0 6px}
.tool-zakat .zkDay>div{display:flex;gap:8px;margin:4px 0 6px}
.tool-zakat .zkDay select{flex:1 1 0;min-width:0;min-height:44px;padding:6px 8px;border:1px solid var(--folio-edge);border-radius:10px;background:var(--folio-card);color:var(--folio-ink);font:inherit}
.tool-zakat [hidden]{display:none}
.tool-zakat .zkChoice{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:6px 0;cursor:pointer}
.tool-zakat .zkChoice input{width:20px;height:20px;flex:none;margin-top:3px;accent-color:var(--folio-primary)}
.tool-zakat .zkChoice b{display:block}
.tool-zakat :is(.zkChoice small,.zkNote,.zkSources,.zkHadith a){color:var(--folio-muted);font-size:.86rem}
.tool-zakat .zkResult{margin:14px 0;padding:10px 14px;border-radius:14px;background:var(--folio-soft)}
.tool-zakat .zkResult :is(p,ul,dl){margin:4px 0}
.tool-zakat dd{margin:0 0 6px;font-weight:700;font-size:1.15rem}
html[lang="ar"] .tool-zakat .zkField input{text-align:right}
html:not([lang="ar"]) .tool-zakat .zkField input{text-align:left}
.tool-zakat .zkNisab{border-bottom:1px solid var(--folio-line);padding-bottom:10px;margin-bottom:8px}
.tool-zakat .zkNisab p{margin:0}
.tool-zakat .zkNisab strong{display:block;font-size:1.7rem}
.tool-zakat .zkNisab small{display:block;color:var(--folio-muted);font-size:.86rem}
.tool-zakat .zkNisab .zkVerdict{margin-top:8px;font-weight:700;font-size:1.1rem}
.tool-zakat .zkDue strong{display:block;font-size:1.7rem;color:var(--accent)}
.tool-zakat .zkOther{border-top:1px solid var(--folio-line);margin-top:8px;padding-top:6px;font-size:.9rem}
.tool-zakat .zkOther ul{padding-inline-start:18px}
.tool-zakat .zkHadith{margin:12px 0;padding:0 12px;border-inline-start:3px solid var(--accent)}
.tool-zakat .zkHadith p{margin:0 0 4px;line-height:1.9}
.tool-zakat a{color:var(--accent)}
.tool-zakat .zkSources{margin-top:12px}
.tool-zakat .zkSources summary{min-height:44px;display:flex;align-items:center;cursor:pointer}
.tool-zakat .zkSources a{display:inline-block;padding:6px}`,
  open,
});
})();
