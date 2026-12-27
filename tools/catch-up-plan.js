/* Catch-up plan: the pages missed from the daily wird (the tracker's Quran goal), spread over
   the coming days. The tracker's data is only read; the plan and the extra pages are kept apart.
   Hadith: Sahih Muslim 747, copied from fawazahmed0/hadith-api (ara-muslim, hadith 1745). */
(() => {
  const ID = 'catch-up-plan', WIRD = 39, LOOKBACK = 30;
  const HADITH = 'مَنْ نَامَ عَنْ حِزْبِهِ أَوْ عَنْ شَىْءٍ مِنْهُ فَقَرَأَهُ فِيمَا بَيْنَ صَلاَةِ الْفَجْرِ وَصَلاَةِ الظُّهْرِ كُتِبَ لَهُ كَأَنَّمَا قَرَأَهُ مِنَ اللَّيْلِ';

  const dayNo = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const read = () => { try { return JSON.parse(localStorage.getItem('qtv.dailyGoals') || 'null'); } catch (e) { return null; } };
  const wirdOf = list => (list || []).find(g => g.id === WIRD);

  // pages left unread on one day; a day the tracker was never opened counts as missed
  function shortfall(data, target, day) {
    const year = new Date(day * 86400000).getUTCFullYear();
    const index = day - Date.UTC(year, 0, 1) / 86400000;
    const list = data.year === year ? data.goals : data.years?.[year];
    if (!list && year < data.year) return 0;
    const value = wirdOf(list)?.history[index];
    if (value === null) return 0;   // before the goal existed
    return Math.max(0, target - Math.round((value || 0) * target));
  }

  function state() {
    const data = read();
    const goal = data?.optIn && wirdOf(data.goals);
    if (!goal) return null;
    const today = dayNo(new Date());
    const plan = store.get(ID, null);
    const since = plan ? plan.since : today - LOOKBACK;
    let missed = 0;
    for (let day = since; day < today; day++) missed += shortfall(data, goal.target, day);
    const log = plan?.log || {};
    const owed = Math.max(0, missed - Object.values(log).reduce((a, n) => a + Number(n), 0));
    const done = Number(log[today] || 0);
    const end = plan?.end >= today ? Number(plan.end) : null;
    const quota = end === null ? 0 : Math.ceil((owed + done) / (end - today + 1));
    return {today, since, log, owed, done, end, quota};
  }

  const say = (text, n, m) => t(text).replace('{n}', () => n).replace('{m}', () => m);
  const num = n => '<b>' + uiNum(n) + '</b>';
  const dateLabel = day => new Date(day * 86400000).toLocaleDateString(
    uiLang === 'ar' ? 'ar-EG' + (latinNums ? '-u-nu-latn' : '') : uiLang, {month: 'long', day: 'numeric', timeZone: 'UTC'});

  function body(s) {
    if (!s) return '<p>' + t('أضف وِرد القرآن في الوِرد اليومي أولًا، ثم ارجع إلى هنا.') + '</p>' +
      '<button class="main" data-tracker>' + t('فتح الوِرد اليومي') + '</button>';
    if (!s.owed && !s.done) return '<p class="big">' + t('لا شيء فاتك ✓') + '</p>';
    if (s.end === null) {
      if (!s.owed) return '<p class="big">' + t('أتممت ما فاتك ✓') + '</p>';
      return '<p class="big">' + say('فاتك من وِردك: {n} صفحة', num(s.owed)) + '</p>' +
        '<p>' + t('وزّعها على الأيام القادمة:') + '</p><div class="days">' +
        [3, 7, 14].map(n => '<button data-days="' + n + '"><b>' + say('{n} أيام', uiNum(n)) + '</b><small>' +
          say('{n} إضافية يوميًا', uiNum(Math.ceil(s.owed / n))) + '</small></button>').join('') +
        '</div><button data-skip>' + t('ابدأ من اليوم دون تعويض') + '</button>';
    }
    return '<p class="big">' + (!s.owed ? t('أتممت ما فاتك ✓') : s.done >= s.quota ? t('تمّ إضافي اليوم ✓') :
        say('إضافي اليوم فوق وِردك: {n} صفحة', num(s.quota - s.done))) + '</p>' +
      '<div class="count"><button data-add="-1" aria-label="' + t('إنقاص صفحة') + '"' + (s.done ? '' : ' disabled') + '>−</button>' +
      '<span>' + say('{n} من {m}', uiNum(s.done), uiNum(s.quota)) + '</span>' +
      '<button class="main" data-add="1"' + (s.owed ? '' : ' disabled') + '>' + t('＋ صفحة') + '</button></div>' +
      (s.owed ? '<p>' + say('بقي {n} صفحة حتى {m}', num(s.owed), dateLabel(s.end)) + '</p><button data-stop>' + t('إيقاف الخطة') + '</button>' : '');
  }

  function open() {
    const s = state();
    const root = qtvTools.show(ID, body(s) +
      '<figure><blockquote dir="rtl" lang="ar">' + HADITH + '</blockquote><figcaption>' +
      '<a target="_blank" rel="noopener noreferrer" href="https://sunnah.com/muslim:747">' +
      say('صحيح مسلم {n}', uiNum(747)) + ' ↗</a></figcaption></figure>');
    root.onclick = e => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-tracker')) { location.href = 'daily.html?from=menu'; return; }
      const now = state();
      if (!now) return open();
      const save = plan => store.set(ID, Object.assign({since: now.since, log: now.log}, plan));
      if (button.dataset.days) save({end: now.today + Number(button.dataset.days) - 1});
      else if (button.hasAttribute('data-skip')) save({since: now.today, log: {}});
      else if (button.hasAttribute('data-stop')) save({});
      else if (button.dataset.add) {
        const done = now.done + Number(button.dataset.add);
        if (done < 0 || (button.dataset.add === '1' && !now.owed)) return;
        save({end: now.end, log: Object.assign({}, now.log, {[now.today]: done})});
      }
      open();
    };
  }

  qtvTool({
    id: ID,
    name: ['تعويض ما فات', 'Catch-up plan', 'Telafi planı'],
    line: ['وزّع صفحات وِردك الفائتة على الأيام القادمة', 'Spread missed wird pages over coming days',
      'Kaçan sayfaları sonraki günlere yay'],
    category: 'quran',
    icon: '<path d="M4 5h16v15H4zM4 10h16M8 3v4m8-4v4M9 15h6m-3-3 3 3-3 3"/>',
    launch: '2026-12-27',
    strings: [
      ['أضف وِرد القرآن في الوِرد اليومي أولًا، ثم ارجع إلى هنا.', 'First add a Quran goal in the daily tracker, then come back here.', 'Önce günlük takipte bir Kur’an hedefi ekleyin, sonra buraya dönün.'],
      ['فتح الوِرد اليومي', 'Open the daily tracker', 'Günlük takibi aç'],
      ['لا شيء فاتك ✓', 'Nothing to catch up ✓', 'Telafi edilecek bir şey yok ✓'],
      ['أتممت ما فاتك ✓', 'You have caught up ✓', 'Eksikleri tamamladınız ✓'],
      ['فاتك من وِردك: {n} صفحة', 'Missed from your wird: {n} pages', 'Virdinizden kaçan: {n} sayfa'],
      ['وزّعها على الأيام القادمة:', 'Spread them over the coming days:', 'Sonraki günlere yayın:'],
      ['{n} أيام', '{n} days', '{n} gün'],
      ['{n} إضافية يوميًا', '{n} extra a day', 'günde {n} ek'],
      ['ابدأ من اليوم دون تعويض', 'Start fresh from today', 'Telafisiz bugünden başla'],
      ['تمّ إضافي اليوم ✓', 'Today’s extra is done ✓', 'Bugünün ek sayfaları tamam ✓'],
      ['إضافي اليوم فوق وِردك: {n} صفحة', 'Extra today, on top of your wird: {n} pages', 'Bugün virdinize ek: {n} sayfa'],
      ['إنقاص صفحة', 'Remove a page', 'Bir sayfa çıkar'],
      ['{n} من {m}', '{n} of {m}', '{n} / {m}'],
      ['＋ صفحة', '＋ page', '＋ sayfa'],
      ['بقي {n} صفحة حتى {m}', '{n} pages left until {m}', '{m} tarihine kadar {n} sayfa kaldı'],
      ['إيقاف الخطة', 'Stop the plan', 'Planı durdur'],
      ['صحيح مسلم {n}', 'Sahih Muslim {n}', 'Sahih-i Müslim {n}']
    ],
    css: '.tool-catch-up-plan{display:grid;gap:12px;text-align:center;color:var(--folio-ink);padding:4px 0}' +
      '.tool-catch-up-plan p{margin:0;line-height:1.7}.tool-catch-up-plan .big{font-size:20px}' +
      '.tool-catch-up-plan button{font:inherit;color:var(--folio-ink);background:var(--folio-card);border:1px solid var(--folio-line);border-radius:14px;min-height:44px;padding:8px 12px;cursor:pointer}' +
      '.tool-catch-up-plan button.main{background:var(--folio-primary);color:var(--folio-on-primary);border-color:var(--folio-primary)}' +
      '.tool-catch-up-plan button:disabled{opacity:.45;cursor:default}' +
      '.tool-catch-up-plan .days{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}' +
      '.tool-catch-up-plan .days button{display:grid;gap:2px;padding:10px 4px}.tool-catch-up-plan small{color:var(--folio-muted);font-size:13px}' +
      '.tool-catch-up-plan .count{display:flex;justify-content:center;align-items:center;gap:16px}' +
      '.tool-catch-up-plan figure{margin:8px 0 0;padding:12px;border-radius:14px;background:var(--folio-soft)}' +
      '.tool-catch-up-plan blockquote{margin:0;line-height:2}.tool-catch-up-plan figcaption a{color:var(--folio-accent);display:inline-block;padding:10px}',
    open
  });
})();
