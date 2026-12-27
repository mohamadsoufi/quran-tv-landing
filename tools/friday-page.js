/* The Friday page: Surat al-Kahf, salawat on the Prophet ﷺ and the sunnahs of the day.
   Hadith wording and gradings are copied from sunnah.com (and, for al-Kahf, dorar.net)
   on 2026-12-27; nothing is reworded. The ayat are read in the app's own mushaf. */
(() => {
  const sunnah = (name, ref) => ({label: name + ' ' + ref.split(':')[1], url: 'https://sunnah.com/' + ref});
  const bukhari = n => sunnah('صحيح البخاري', 'bukhari:' + n);
  const muslim = n => sunnah('صحيح مسلم', 'muslim:' + n);

  const KAHF = {
    words: 'من قرأ سورةَ الكهفِ في يومِ الجمعةِ ، أضاء له من النورِ ما بين الجمُعتَينِ',
    sources: [{label: 'صحيح الجامع 6470', url: 'https://dorar.net/hadith/search?q=' +
      encodeURIComponent('من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين')}],
    note: 'عن أبي سعيد الخدري. رواه الحاكم (3392) والبيهقي (6209). صححه الألباني، وحسّنه ابن حجر، ورجّح بعض أهل العلم أنه من قول أبي سعيد (موقوف).'
  };
  const SALAWAT = [
    {words: 'إِنَّ مِنْ أَفْضَلِ أَيَّامِكُمْ يَوْمَ الْجُمُعَةِ فِيهِ خُلِقَ آدَمُ وَفِيهِ قُبِضَ وَفِيهِ النَّفْخَةُ وَفِيهِ الصَّعْقَةُ فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ فَإِنَّ صَلاَتَكُمْ مَعْرُوضَةٌ عَلَىَّ',
      sources: [sunnah('سنن أبي داود', 'abudawud:1047')], note: 'صحيح (الألباني)'},
    {words: 'مَنْ صَلَّى عَلَىَّ وَاحِدَةً صَلَّى اللَّهُ عَلَيْهِ عَشْرًا', sources: [muslim(408)]}
  ];
  const FORMULA = {
    words: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ، وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
    sources: [bukhari(3370)]
  };
  const SUNNAHS = [
    {head: 'الغسل والسواك والطيب',
      words: 'الْغُسْلُ يَوْمَ الْجُمُعَةِ وَاجِبٌ عَلَى كُلِّ مُحْتَلِمٍ، وَأَنْ يَسْتَنَّ وَأَنْ يَمَسَّ طِيبًا إِنْ وَجَدَ', sources: [bukhari(880)]},
    {head: 'التبكير إلى المسجد',
      words: 'مَنِ اغْتَسَلَ يَوْمَ الْجُمُعَةِ غُسْلَ الْجَنَابَةِ ثُمَّ رَاحَ فَكَأَنَّمَا قَرَّبَ بَدَنَةً، وَمَنْ رَاحَ فِي السَّاعَةِ الثَّانِيَةِ فَكَأَنَّمَا قَرَّبَ بَقَرَةً، وَمَنْ رَاحَ فِي السَّاعَةِ الثَّالِثَةِ فَكَأَنَّمَا قَرَّبَ كَبْشًا أَقْرَنَ، وَمَنْ رَاحَ فِي السَّاعَةِ الرَّابِعَةِ فَكَأَنَّمَا قَرَّبَ دَجَاجَةً، وَمَنْ رَاحَ فِي السَّاعَةِ الْخَامِسَةِ فَكَأَنَّمَا قَرَّبَ بَيْضَةً، فَإِذَا خَرَجَ الإِمَامُ حَضَرَتِ الْمَلاَئِكَةُ يَسْتَمِعُونَ الذِّكْرَ', sources: [bukhari(881)]},
    {head: 'الطهور وعدم التفريق والإنصات',
      words: 'لاَ يَغْتَسِلُ رَجُلٌ يَوْمَ الْجُمُعَةِ، وَيَتَطَهَّرُ مَا اسْتَطَاعَ مِنْ طُهْرٍ، وَيَدَّهِنُ مِنْ دُهْنِهِ، أَوْ يَمَسُّ مِنْ طِيبِ بَيْتِهِ ثُمَّ يَخْرُجُ، فَلاَ يُفَرِّقُ بَيْنَ اثْنَيْنِ، ثُمَّ يُصَلِّي مَا كُتِبَ لَهُ، ثُمَّ يُنْصِتُ إِذَا تَكَلَّمَ الإِمَامُ، إِلاَّ غُفِرَ لَهُ مَا بَيْنَهُ وَبَيْنَ الْجُمُعَةِ الأُخْرَى', sources: [bukhari(883)]},
    {head: 'ركعتان ولو أثناء الخطبة',
      words: 'جَاءَ رَجُلٌ وَالنَّبِيُّ صلى الله عليه وسلم يَخْطُبُ النَّاسَ يَوْمَ الْجُمُعَةِ فَقَالَ «أَصَلَّيْتَ يَا فُلاَنُ ». قَالَ لاَ. قَالَ «قُمْ فَارْكَعْ».', sources: [bukhari(930)]},
    {head: 'لا تتكلم والإمام يخطب',
      words: 'إِذَا قُلْتَ لِصَاحِبِكَ يَوْمَ الْجُمُعَةِ أَنْصِتْ‏.‏ وَالإِمَامُ يَخْطُبُ فَقَدْ لَغَوْتَ', sources: [bukhari(934)]},
    {head: 'ساعة الإجابة',
      words: 'فِيهِ سَاعَةٌ لاَ يُوَافِقُهَا عَبْدٌ مُسْلِمٌ، وَهْوَ قَائِمٌ يُصَلِّي، يَسْأَلُ اللَّهَ تَعَالَى شَيْئًا إِلاَّ أَعْطَاهُ إِيَّاهُ', sources: [bukhari(935)]}
  ];

  const cite = ({words, sources, note}) =>
    '<div class="hadith" data-notr>' + (words ? '<p dir="rtl" lang="ar">' + words + '</p>' : '') +
    '<small dir="rtl" lang="ar">' + sources.map(source => '<a target="_blank" rel="noopener noreferrer" href="' +
    source.url + '">' + uiNum(source.label) + '</a>').join(' · ') + (note ? ' — ' + uiNum(note) : '') + '</small></div>';

  // today's salawat, kept until the date changes
  const day = () => new Date().toLocaleDateString('sv');
  const count = () => {
    const saved = String(store.get('friday-page.count', '')).split(' ');
    return saved[0] === day() ? +saved[1] || 0 : 0;
  };

  // the sunnahs ticked today
  const ticked = () => {
    const saved = String(store.get('friday-page.done', '')).split(' ');
    return saved[0] === day() ? (saved[1] || '').split(',').filter(Boolean).map(Number) : [];
  };
  const PATHS = ['<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    '<path d="M9 9V5a1.5 1.5 0 0 1 3 0v6-1a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-11 3l-3-5a1.5 1.5 0 0 1 2.5-1.500L9 14z"/>',
    '<path d="M4 21h16M6 21V11a6 6 0 0 1 12 0v10"/>', '<path d="M5 9v6h3l5 4V5L8 9zM17 9l4 6M21 9l-4 6"/>',
    '<path d="M12 3l2.5 6 6.500.5-5 4 1.500 6.500-5.500-3.500-5.500 3.500 1.500-6.500-5-4 6.500-.5z"/>'];
  const icon = i => '<svg viewBox="0 0 24 24" aria-hidden="true">' + PATHS[i] + '</svg>';
  // the evidence stays folded under a short source line; a tap shows the words and the grading
  const proof = blocks => '<details><summary>' + t('الدليل') + ' · <span>' +
    blocks.flatMap(b => b.sources).map(x => uiNum(x.label)).join(' · ') + '</span></summary>' + blocks.map(cite).join('') + '</details>';

  function open(){
    const done = ticked();
    const el = qtvTools.show('friday-page',
      '<section class="card"><h3>' + t('سورة الكهف') + '</h3>' +
      '<button type="button" class="kahf">' + t('اقرأ سورة الكهف') + '</button>' + proof([KAHF]) + '</section>' +
      '<section class="card"><h3>' + t('الصلاة على النبي ﷺ') + '</h3>' +
      '<button type="button" class="count"><span dir="rtl" lang="ar" data-notr>' + FORMULA.words +
      '</span><em>' + t('اضغط للعدّ') + '</em><small>' + t('عددها اليوم') + ': <b data-notr>' + uiNum(count()) + '</b></small></button>' +
      proof([{sources: FORMULA.sources}, ...SALAWAT]) + '</section>' +
      '<section class="card"><h3>' + t('من سنن الجمعة') + ' <output data-notr></output></h3><ul>' +
      SUNNAHS.map((item, i) => '<li><button type="button" class="tick" data-i="' + i + '" aria-pressed="' + done.includes(i) + '">' +
        icon(i) + '<h4>' + t(item.head) + '</h4><i aria-hidden="true">✓</i></button>' + proof([item]) + '</li>').join('') + '</ul></section>');
    el.querySelector('.kahf').onclick = () => { closeOverlay(); jumpSurah(18); };
    const counter = el.querySelector('.count');
    counter.onclick = () => {
      const next = count() + 1;
      store.set('friday-page.count', day() + ' ' + next);
      counter.querySelector('b').textContent = uiNum(next);
    };
    const total = () => el.querySelector('output').textContent = uiNum(ticked().length) + ' / ' + uiNum(SUNNAHS.length);
    el.querySelectorAll('.tick').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, now = ticked(), on = !now.includes(i);
      store.set('friday-page.done', day() + ' ' + (on ? now.concat(i) : now.filter(x => x !== i)).join(','));
      b.setAttribute('aria-pressed', on);
      total();
    });
    total();
  }

  qtvTool({
    id: 'friday-page',
    name: ['صفحة الجمعة', 'Friday page', 'Cuma sayfası'],
    line: ['الكهف والصلاة على النبي ﷺ والسنن', 'Al-Kahf, salawat and sunnahs', 'Kehf, salavat ve sünnetler'],
    category: 'worship',
    icon: '<path d="M3 21h18M5 21v-8a7 7 0 0 1 14 0v8M12 6V3M10 21v-4a2 2 0 0 1 4 0v4"/>',
    launch: '2026-12-27',
    strings: [
    ['سورة الكهف', 'Surat al-Kahf', 'Kehf Sûresi'],
    ['اقرأ سورة الكهف', 'Read Surat al-Kahf', 'Kehf Sûresini oku'],
    ['الصلاة على النبي ﷺ', 'Salawat on the Prophet ﷺ', 'Peygamber’e ﷺ salavat'],
    ['اضغط للعدّ', 'Tap to count', 'Saymak için dokunun'],
    ['عددها اليوم', 'Today', 'Bugün'],
    ['الدليل', 'Evidence', 'Delil'],
    ['من سنن الجمعة', 'Sunnahs of Friday', 'Cumanın sünnetleri'],
    ['الغسل والسواك والطيب', 'Bath, siwak and perfume', 'Gusül, misvak ve güzel koku'],
    ['التبكير إلى المسجد', 'Go early to the mosque', 'Camiye erken gitmek'],
    ['الطهور وعدم التفريق والإنصات', 'Be clean, do not push between people, listen', 'Temizlenmek, insanların arasını açmamak, dinlemek'],
    ['ركعتان ولو أثناء الخطبة', 'Two rakʿahs, even during the khutbah', 'Hutbe sırasında da olsa iki rekât'],
    ['لا تتكلم والإمام يخطب', 'No talking during the khutbah', 'Hutbe okunurken konuşmamak'],
    ['ساعة الإجابة', 'The hour when duʿa is answered', 'Duanın kabul edildiği saat']
    ],
    css: ['{max-width:720px;margin:0 auto;display:grid;gap:14px;color:var(--folio-ink)}',
      ' .card{background:var(--folio-card);border:1px solid var(--folio-line);border-radius:18px;padding:16px}',
      ' h3{margin:0 0 12px;font-size:18px;display:flex;justify-content:space-between;align-items:center;gap:8px}',
      ' output{font-size:14px;color:var(--folio-accent)}',
      ' button{width:100%;min-height:48px;padding:12px;border:1px solid var(--folio-line);border-radius:14px;background:var(--folio-soft);color:var(--folio-ink);font:inherit;cursor:pointer}',
      ' .kahf{background:var(--folio-primary);border-color:var(--folio-primary);color:var(--folio-on-primary);font-weight:700}',
      ' .count span{display:block;line-height:2;font-size:19px}',
      ' .count em{display:inline-block;margin:10px 0 4px;padding:8px 28px;border-radius:999px;background:var(--folio-primary);color:var(--folio-on-primary);font-style:normal;font-weight:700}',
      ' .count small{display:block;font-size:14px;color:var(--folio-muted)}', ' .count b{font-size:18px;color:var(--folio-accent)}',
      ' ul{list-style:none;margin:0;padding:0}', ' li+li{border-top:1px solid var(--folio-line);margin-top:6px;padding-top:6px}',
      ' .tick{display:flex;align-items:center;gap:12px;background:none;border:0;padding:6px 0;text-align:start}',
      ' .tick svg{flex:none;width:26px;height:26px;fill:none;stroke:var(--folio-accent);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}',
      ' h4{flex:1;margin:0;font-size:15px}',
      ' .tick i{flex:none;width:28px;height:28px;border-radius:50%;border:1.5px solid var(--folio-edge);display:grid;place-content:center;font-style:normal;color:transparent}',
      ' .tick[aria-pressed="true"] i{background:var(--folio-primary);border-color:var(--folio-primary);color:var(--folio-on-primary)}',
      ' summary{cursor:pointer;min-height:44px;margin-top:6px;padding:10px 0;font-size:13px;line-height:1.8;color:var(--folio-accent)}',
      ' summary span{color:var(--folio-muted)}',
      ' .hadith{padding:8px 4px;text-align:center}', ' .hadith p{margin:0;line-height:2;font-size:17px;overflow-wrap:anywhere}',
      ' .hadith small{display:block;font-size:12px;line-height:1.9;color:var(--folio-muted)}',
      ' .hadith a{color:var(--folio-accent)}'].map(rule => '.tool-friday-page' + rule).join(''),
    open
  });
})();
