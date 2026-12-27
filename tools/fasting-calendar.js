/* تقويم صيام التطوع: the Hijri month with the voluntary fasting days and the days fasting is
   forbidden. Dates are calculated (Umm al-Qura); the user may shift them to the local sighting.
   Every hadith text comes from fasting-calendar-data.js. */
(() => {
  const ID = 'fasting-calendar';
  const DAY = 864e5;
  const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',
    {timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric'});

  // days are UTC noons, so a clock change can never skip or repeat one
  const noon = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  function parts(ms){
    const p = {};
    for (const x of hijri.formatToParts(ms)) p[x.type] = parseInt(x.value, 10);
    return {y: p.year, m: p.month, d: p.day};
  }

  // what a day is: ramadan | no (forbidden) | avoid | yes (recommended) | ''
  function day(ms, adj = 0){
    const at = ms + adj * DAY, h = parts(at), week = new Date(ms).getUTCDay();
    const out = {h, week, kind: '', why: []};
    const as = (kind, ...why) => Object.assign(out, {kind, why});
    if (h.m === 9) return as('ramadan');
    if ((h.m === 10 && h.d === 1) || (h.m === 12 && h.d === 10)) return as('no', 'eids');
    if (h.m === 12 && h.d >= 11 && h.d <= 13) return as('no', 'tashriq', 'tashriqHady');
    if (h.m === 8 && (parts(at + DAY).m === 9 || parts(at + 2 * DAY).m === 9)) return as('avoid', 'beforeRamadan');
    const why = [];
    if (h.m === 12 && h.d === 9) why.push('arafah');
    if (h.m === 12 && h.d <= 8) why.push('tenDays');
    if (h.m === 1 && h.d === 10) why.push('ashura');
    if (h.m === 1 && h.d === 9) why.push('tasua');
    if (h.d >= 13 && h.d <= 15) why.push('white', 'three');
    if (week === 1) why.push('monThu', 'monday');
    if (week === 4) why.push('monThu');
    if (why.length) return as('yes', ...why);
    if (week === 5) out.why = ['friday'];   // only disliked when nothing else is behind the fast
    return out;
  }
  window.qtvFasting = {day};

  const MONTHS = [['محرم','Muharram','Muharrem'], ['صفر','Safar','Safer'], ['ربيع الأول','Rabiʿ al-Awwal','Rebiülevvel'],
    ['ربيع الآخر','Rabiʿ al-Thani','Rebiülahir'], ['جمادى الأولى','Jumada al-Ula','Cemaziyelevvel'],
    ['جمادى الآخرة','Jumada al-Akhirah','Cemaziyelahir'], ['رجب','Rajab','Recep'], ['شعبان','Shaʿban','Şaban'],
    ['رمضان','Ramadan','Ramazan'], ['شوال','Shawwal','Şevval'], ['ذو القعدة','Dhu al-Qaʿdah','Zilkade'],
    ['ذو الحجة','Dhu al-Hijjah','Zilhicce']];
  const WHY = {
    arafah: ['يوم عرفة (لغير الحاج)', 'Day of ʿArafah (not for the pilgrim)', 'Arefe günü (hacda olmayanlar için)'],
    tenDays: ['عشر ذي الحجة: العمل الصالح فيها، ومنه الصيام', 'First ten of Dhu al-Hijjah: good deeds, fasting among them', 'Zilhicce’nin ilk on günü: salih amel, oruç da buna dahil'],
    ashura: ['يوم عاشوراء', 'Day of ʿAshuraʾ', 'Aşure günü'],
    tasua: ['تاسوعاء: يصام مع عاشوراء', 'Tasuʿaʾ: fasted with ʿAshuraʾ', 'Tasua: Aşure ile birlikte tutulur'],
    white: ['الأيام البيض', 'The white days', 'Eyyâm-ı bîd (ayın 13-15’i)'],
    three: ['ثلاثة أيام من كل شهر', 'Three days of every month', 'Her aydan üç gün'],
    monThu: ['صيام الاثنين والخميس', 'Fasting Monday and Thursday', 'Pazartesi ve Perşembe orucu'],
    monday: ['يوم الاثنين', 'Monday', 'Pazartesi'],
    eids: ['يوم العيد: صيامه محرَّم', 'Eid day: fasting is forbidden', 'Bayram günü: oruç haramdır'],
    tashriq: ['أيام التشريق: لا تصام', 'Days of Tashriq: not to be fasted', 'Teşrik günleri: oruç tutulmaz'],
    tashriqHady: ['الرخصة للحاج الذي لم يجد الهدي', 'Exception: a pilgrim who has no sacrificial animal', 'İstisna: kurban bulamayan hacı'],
    beforeRamadan: ['لا يُتقدَّم رمضان بصوم يوم أو يومين، إلا لمن كانت له عادة', 'Do not fast the day or two before Ramadan, unless it is your usual fast', 'Ramazan’dan bir iki gün önce oruç tutulmaz; âdeti olan hariç'],
    friday: ['يُكره إفراد الجمعة بالصيام', 'Disliked: fasting Friday on its own', 'Yalnız cuma günü oruç tutmak mekruhtur'],
    muharram: ['صيام شهر الله المحرم', 'Fasting in Muharram', 'Muharrem ayında oruç'],
    shaban: ['الإكثار من الصيام في شعبان', 'Fasting often in Shaʿban', 'Şaban ayında çokça oruç'],
    shawwal: ['ست من شوال: أي ستة أيام بعد العيد', 'Six of Shawwal: any six days after Eid', 'Şevval’den altı gün: bayramdan sonra herhangi altı gün'],
  };
  const MONTH_NOTE = {1: 'muharram', 8: 'shaban', 10: 'shawwal'};
  const BOOKS = {
    bukhari: ['صحيح البخاري', 'Sahih al-Bukhari', 'Sahih-i Buhârî'],
    muslim: ['صحيح مسلم', 'Sahih Muslim', 'Sahih-i Müslim'],
    tirmidhi: ['جامع الترمذي', 'Jamiʿ al-Tirmidhi', 'Sünen-i Tirmizî'],
    nasai: ['سنن النسائي', 'Sunan al-Nasaʾi', 'Sünen-i Nesâî'],
  };
  const GRADES = {Sahih: ['صححه الألباني', 'Graded sahih by al-Albani', 'Elbânî: sahih'],
    Hasan: ['حسنه الألباني', 'Graded hasan by al-Albani', 'Elbânî: hasen']};
  const KINDS = {yes: ['يستحب صيامه', 'Recommended to fast', 'Oruç müstehap'],
    no: ['يحرم صيامه', 'Fasting forbidden', 'Oruç yasak'],
    avoid: ['لا يُتقدَّم به رمضان', 'Just before Ramadan', 'Ramazan öncesi'],
    ramadan: ['رمضان: صيام الفرض', 'Ramadan: the obligatory fast', 'Ramazan: farz oruç']};
  const NOTE = ['التواريخ الهجرية محسوبة (تقويم أم القرى) وقد تختلف يومًا عن رؤية الهلال في بلدك.',
    'Hijri dates are calculated (Umm al-Qura) and may differ by a day from your local moon sighting.',
    'Hicrî tarihler hesapla bulunur (Ümmü’l-Kurâ); yerel hilal gözleminden bir gün farklı olabilir.'];
  const UI = [['ضبط التاريخ', 'Adjust date', 'Tarihi ayarla'], ['يوم', 'day', 'gün'],
    ['الشهر السابق', 'Previous month', 'Önceki ay'], ['الشهر التالي', 'Next month', 'Sonraki ay'],
    ['لا يوجد صيام مخصوص في هذا اليوم.', 'No particular fast on this day.', 'Bu güne özel bir oruç yok.']];

  let root, shown, picked;   // the sheet, a day of the month on screen, the tapped day

  const adj = () => Math.max(-2, Math.min(2, +store.get(ID + '-adj', 0) || 0));
  const gregorian = (ms, options) => new Intl.DateTimeFormat(uiLang === 'ar' ? 'ar-u-ca-gregory-nu-' + (/\d/.test(uiNum(1)) ? 'latn' : 'arab') : uiLang + '-u-ca-gregory',
    {timeZone: 'UTC', ...options}).format(ms);
  const monthName = m => t(MONTHS[m - 1][0]);

  function month(){
    const a = adj();
    let first = shown - (parts(shown + a * DAY).d - 1) * DAY, last = first;
    while (parts(last + DAY + a * DAY).d !== 1) last += DAY;
    const days = [];
    for (let ms = first; ms <= last; ms += DAY) days.push({ms, ...day(ms, a)});
    return days;
  }

  function hadith(key){
    const h = window.QTV_FASTING_HADITH[key];
    const text = uiLang === 'ar' ? '' : h[uiLang];
    return `<section><h4>${escHTML(t(WHY[key][0]))}</h4>
      <blockquote lang="ar" dir="rtl">${escHTML(h.ar)}</blockquote>
      ${text ? `<p class="tr" lang="${uiLang}" dir="ltr">${escHTML(text)}</p>` : ''}
      <cite>${escHTML(t(BOOKS[h.book][0]))} ${uiNum(h.n)}${h.grade ? ' · ' + escHTML(t(GRADES[h.grade][0])) : ''}</cite></section>`;
  }

  function draw(){
    const a = adj(), days = month(), today = noon(new Date());
    const sel = days.find(x => x.ms === picked) || days.find(x => x.ms === today) || days[0];
    picked = sel.ms;
    shown = days[14].ms;   // mid-month, so a date adjustment keeps the same month on screen
    const {m, y} = days[0].h;
    const start = uiLang === 'tr' ? 1 : 0;
    const weekdays = [...Array(7)].map((_, i) => gregorian(Date.UTC(2026, 0, 4 + start + i, 12), {weekday: uiLang === 'ar' ? 'narrow' : 'short'}));
    const range = `${gregorian(days[0].ms, {day: 'numeric', month: 'short'})} – ${gregorian(days.at(-1).ms, {day: 'numeric', month: 'short', year: 'numeric'})}`;
    const cells = days.map(x => {
      const label = `${uiNum(x.h.d)} ${monthName(x.h.m)}${x.kind ? (uiLang === 'ar' ? '، ' : ', ') + t(KINDS[x.kind][0]) : ''}`;
      // Mondays and Thursdays come every week: a dot, not the colour of the rarer days
      const weekly = x.kind === 'yes' && x.why.every(w => w === 'monThu' || w === 'monday');
      const date = new Date(x.ms).getUTCDate();
      const month = date === 1 || x.ms === days[0].ms ? `<em>${escHTML(gregorian(x.ms, {month: 'short'}))}</em>` : '';
      return `<button type="button" class="d ${weekly ? 'weekly' : x.kind}${x.ms === today ? ' today' : ''}" data-ms="${x.ms}" aria-pressed="${x.ms === sel.ms}" aria-label="${escHTML(label)}">
        <small>${uiNum(date)}${month}</small><b>${uiNum(x.h.d)}</b></button>`;
    }).join('');
    const why = sel.why.map(hadith).join('');
    const about = MONTH_NOTE[m];
    root.innerHTML = `<p class="note">${escHTML(t(NOTE[0]))}</p>
      <div class="cal">
      <div class="bar">
        <button type="button" data-go="-1" aria-label="${escHTML(t('الشهر السابق'))}">‹</button>
        <h3>${escHTML(monthName(m))} ${uiNum(y)}<small>${escHTML(range)}</small></h3>
        <button type="button" data-go="1" aria-label="${escHTML(t('الشهر التالي'))}">›</button>
      </div>
      <div class="grid">${weekdays.map(w => `<span>${escHTML(w)}</span>`).join('')}
        ${'<i></i>'.repeat((days[0].week - start + 7) % 7)}${cells}</div>
      <p class="legend">${['yes', 'no', 'avoid', 'ramadan'].map(k => `<span><i class="d ${k}"></i>${escHTML(t(KINDS[k][0]))}</span>`).join('')}<span><i class="d weekly"></i>${escHTML(t(WHY.monThu[0]))}</span></p>
      <div class="adj"><span>${escHTML(t('ضبط التاريخ'))}: <output>${a > 0 ? '+' : ''}${uiNum(a)}</output> ${escHTML(t('يوم'))}</span>
        <button type="button" data-adj="-1" aria-label="${escHTML(t('ضبط التاريخ'))} -1">−</button>
        <button type="button" data-adj="1" aria-label="${escHTML(t('ضبط التاريخ'))} +1">+</button></div>
      </div>
      <div class="side">
      <div class="detail" aria-live="polite">
        <h3>${escHTML(gregorian(sel.ms, {weekday: 'long'}))}${uiLang === 'ar' ? '،' : ','} ${uiNum(sel.h.d)} ${escHTML(monthName(sel.h.m))}</h3>
        ${sel.kind ? `<p class="kind">${escHTML(t(KINDS[sel.kind][0]))}</p>` : ''}
        ${why || (sel.kind ? '' : `<p>${escHTML(t('لا يوجد صيام مخصوص في هذا اليوم.'))}</p>`)}
      </div>
      ${about ? `<div class="month">${hadith(about)}</div>` : ''}
      </div>`;
  }

  function tap(e){
    const b = e.target.closest('button');
    if (!b) return;
    const {ms, go, adj: by} = b.dataset;
    if (ms) picked = +ms;
    else if (go){
      const days = month();
      shown = go === '1' ? days.at(-1).ms + DAY : days[0].ms - DAY;
      picked = null;
    } else if (by) store.set(ID + '-adj', Math.max(-2, Math.min(2, adj() + +by)));
    else return;
    const again = ms ? `[data-ms="${ms}"]` : go ? `[data-go="${go}"]` : `[data-adj="${by}"]`;
    draw();
    root.querySelector(again)?.focus({preventScroll: true});
  }

  const S = '.tool-fasting-calendar';
  qtvTool({
    id: ID,
    name: ['تقويم صيام التطوع', 'Voluntary fasting calendar', 'Nafile oruç takvimi'],
    line: ['أيام يستحب صيامها وأيام يحرم', 'Days to fast and days not to', 'Oruç tutulan ve yasak günler'],
    category: 'seasons',
    icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M14.5 13a3 3 0 1 0 1.500 5 3.500 3.500 0 0 1-1.500-5z"/>',
    launch: '2026-12-27',
    needs: () => hijri.resolvedOptions().calendar === 'islamic-umalqura',
    strings: [...MONTHS, ...Object.values(WHY), ...Object.values(BOOKS), ...Object.values(GRADES), ...Object.values(KINDS), NOTE, ...UI],
    css: `
      ${S}{color:var(--folio-ink);text-align:start}
      ${S} p{margin:.5em 0}
      ${S} .note,${S} small,${S} cite,${S} .legend{color:var(--folio-muted)}
      ${S} .note{font-size:.85em}
      ${S} button{font:inherit;color:inherit;background:var(--folio-card);border:1px solid var(--folio-line);border-radius:10px;min-width:44px;min-height:44px;cursor:pointer}
      ${S} .bar{display:flex;align-items:center;justify-content:space-between;gap:8px}
      ${S} .bar h3{margin:0;text-align:center}
      ${S} .bar small{display:block;font-weight:600;font-size:.82em;color:var(--folio-ink)}
      ${S} .grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:0;margin:10px 0;text-align:center;border-top:1px solid var(--folio-line);border-inline-start:1px solid var(--folio-line)}
      ${S} .grid > span,${S} .grid > i{border-bottom:1px solid var(--folio-line);border-inline-end:1px solid var(--folio-line)}
      ${S} .grid > span{font-size:.8em;color:var(--folio-muted);padding:6px 0}
      ${S} .grid button.d{position:relative;width:100%;margin:0;min-width:0;min-height:58px;padding:3px 4px;display:flex;flex-direction:column;justify-content:space-between;line-height:1.2;border-radius:0;border-width:0 0 1px;border-style:solid;border-color:var(--folio-line);border-inline-end-width:1px;background:none}
      ${S} .grid button small{align-self:flex-start;text-align:start;font-size:.95em;font-weight:700;color:var(--folio-ink);line-height:1.2}
      ${S} .grid button small em{display:block;font-style:normal;font-weight:400;font-size:.62em;white-space:nowrap;color:var(--folio-muted)}
      ${S} .grid button b{align-self:flex-end;font-size:.9em;font-weight:600;color:var(--folio-accent)}
      ${S} .grid button.d.yes,${S} i.d.yes{background:var(--folio-soft)}
      ${S} .grid button.weekly::after,${S} i.d.weekly::after{content:'';position:absolute;bottom:7px;inset-inline-start:6px;width:6px;height:6px;border-radius:50%;background:var(--folio-accent)}
      ${S} .grid button.d.no,${S} i.d.no{background:var(--folio-ink);color:var(--folio-card)}
      ${S} .grid button.d.no b{text-decoration:line-through}
      ${S} .grid button.d.no :is(small,b,em){color:var(--folio-card)}
      ${S} .grid button.d.avoid{outline:2px dashed var(--folio-ink);outline-offset:-4px}
      ${S} .grid button.d.ramadan,${S} i.d.ramadan{box-shadow:inset 0 -5px 0 var(--folio-accent)}
      ${S} .grid button.today small{border-bottom:3px solid var(--folio-primary)}
      ${S} .grid button[aria-pressed=true]{outline:3px solid var(--folio-primary);outline-offset:-3px}
      @media (min-width:860px){
        ${S}{display:grid;grid-template-columns:minmax(0,560px) minmax(0,1fr);gap:0 24px;align-items:start;justify-content:center}
        ${S} .note{grid-column:1/-1}
        ${S} .grid button.d{min-height:66px;padding:5px 8px}
      }
      ${S} .legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.8em}
      ${S} .legend span{display:inline-flex;align-items:center;gap:5px}
      ${S} .legend i{position:relative;display:inline-block;width:16px;height:16px;border-radius:4px;border:1px solid var(--folio-line)}
      ${S} .legend i.d.weekly::after{bottom:4px;inset-inline-start:4px}
      ${S} .legend i.avoid{border:2px dashed var(--folio-ink)}
      ${S} .detail,${S} .month{border-top:1px solid var(--folio-line);padding-top:4px}
      ${S} .kind{font-weight:700}
      ${S} h4{margin:.9em 0 .2em}
      ${S} blockquote{margin:.3em 0;line-height:1.9;text-align:right}
      ${S} .tr{text-align:left;font-size:.92em}
      ${S} cite{display:block;font-style:normal;font-size:.82em}
      ${S} .adj{display:flex;align-items:center;gap:8px;border-top:1px solid var(--folio-line);margin-top:12px;padding-top:10px}
      ${S} .adj span{flex:1}
    `,
    open(){
      shown = noon(new Date());
      picked = null;
      root = qtvTools.show(ID, '');
      root.addEventListener('click', tap);
      draw();
    },
  });
})();
