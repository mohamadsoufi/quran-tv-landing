/* «استكشف الأدوات»: optional tools the reader adds to their own page (web and phone app, never TV).
   A tool is one file in tools/ that calls qtvTool({...}); webapp.py picks it up by itself.
   Nothing is added until the reader asks for it, and the choice stays on the device. */
(() => {
const CATEGORIES = [['quran', 'القرآن والتلاوة'], ['memorise', 'الحفظ والمراجعة'], ['worship', 'العبادة اليومية'],
  ['seasons', 'المواسم'], ['giving', 'الخير والعطاء'], ['phone', 'حلول بالهاتف']];
const tools = new Map();
let category = '', query = '', editing = false;

const words = rows => rows.forEach(row => { if (!UI_LOOKUP.has(row[0])) UI_LOOKUP.set(row[0], row); });
words([['استكشف الأدوات', 'Explore tools', 'Araçları keşfet'], ['أدواتي', 'My tools', 'Araçlarım'],
  ['ابحث عن أداة', 'Find a tool', 'Araç ara'], ['الكل', 'All', 'Tümü'], ['إضافة', 'Add', 'Ekle'],
  ['إزالة', 'Remove', 'Kaldır'], ['فتح', 'Open', 'Aç'], ['تم', 'Done', 'Bitti'],
  ['تعديل الصفحة الرئيسية', 'Edit home page', 'Ana sayfayı düzenle'], ['تعديل', 'Edit', 'Düzenle'],
  ['أُزيلت من الصفحة الرئيسية', 'Removed from home', 'Ana sayfadan kaldırılanlar'],
  ['لا توجد أداة بهذا الاسم', 'No tool by that name', 'Bu adda araç yok'],
  ['القرآن والتلاوة', 'Quran and recitation', 'Kur’an ve tilavet'], ['الحفظ والمراجعة', 'Memorising', 'Hıfz ve tekrar'],
  ['العبادة اليومية', 'Daily worship', 'Günlük ibadet'], ['المواسم', 'Seasons', 'Mevsimler'],
  ['الخير والعطاء', 'Giving', 'Hayır ve bağış'], ['حلول بالهاتف', 'On your phone', 'Telefonda']]);
MI.explore = '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><path d="M17 14v6m-3-3h6"/>';
MI.edit = '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>';
MI.plus = '<path d="M12 5v14M5 12h14"/>';
featureLaunches.explore = '2026-12-27';

const saved = () => { const list = store.get('tools', []); return Array.isArray(list) ? list : []; };
const shown = tool => !window.qtvFlags?.off('tool-' + tool.id) && (!tool.needs || tool.needs());
const available = () => [...tools.values()].filter(shown);
const mine = () => saved().map(id => tools.get(id)).filter(tool => tool && shown(tool));
const has = id => saved().includes(id);
function toggle(id){
  store.set('tools', has(id) ? saved().filter(other => other !== id) : saved().concat(id));
  dispatchEvent(new Event('qtv-tools'));
  paintHome();
}

/* The reader's own tiles come off the home page too. Each stays reachable from the menu, and
   Explore lists it until it is put back. */
const gone = () => { const list = store.get('hiddenTiles', []); return Array.isArray(list) ? list : []; };
const builtIn = () => [...document.querySelectorAll('#folioHome .folio-tiles:not(.folio-mytools) > *')]
  .map(tile => ({tile, key: tile.dataset.folio || 'adhan'}));
function tileName(key){
  if (key === 'adhan') return t('الأذان ومواقيت الصلاة');
  return $('#folioHome .folio-tiles [data-folio="' + key + '"] > span').textContent;
}
function setGone(key, off){
  store.set('hiddenTiles', gone().filter(other => other !== key).concat(off ? key : []));
  paintHome();
}
function removed(){
  const list = builtIn().filter(({tile, key}) => gone().includes(key) && !tile.hidden &&
    !window.qtvFlags?.covers(tile.querySelector('[data-folio]') || tile));
  return list.length ? '<h3>' + t('أُزيلت من الصفحة الرئيسية') + '</h3>' + list.map(({tile, key}) => {
    const icon = tile.querySelector('svg.mi');
    return '<button type="button" class="xpRestore" data-restore="' + key + '" aria-label="' + t('إضافة') + ' ' + tileName(key) + '">' +
      '<span class="rgIcon" aria-hidden="true">' + (icon ? icon.outerHTML : mi('crescent')) + '</span>' +
      '<b>' + tileName(key) + '</b>' +
      '<span class="rgAdd">' + mi('plus') + '<span>' + t('إضافة') + '</span></span></button>';
  }).join('') : '';
}
function paintRemoved(){
  const box = $('#xpGone');
  box.innerHTML = removed();
  box.querySelectorAll('[data-restore]').forEach(b => b.onclick = () => { setGone(b.dataset.restore, false); paintRemoved(); });
}

function register(tool){
  tools.set(tool.id, tool);
  words([tool.name, tool.line].concat(tool.strings || []));
  MI['tool-' + tool.id] = tool.icon;
  if (tool.launch) featureLaunches['tool-' + tool.id] = tool.launch;
  if (tool.css) document.head.appendChild(document.createElement('style')).textContent = tool.css;
}

function open(id){ const tool = tools.get(id); if (tool) tool.open(); }

function show(id, html, title){
  openOverlay('tool-' + id, title || tools.get(id).name[0], '<div class="tool-' + id + '">' + html + '</div>', '');
  return $('#ovBody').firstElementChild;
}

// the hamza, the taa marbuta and the harakat must not hide a tool from its own name
const fold = text => String(text).toLocaleLowerCase(uiLang).replace(/[\u064B-\u065F\u0670]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

function cards(){
  const wanted = fold(query.trim());
  // one grid in category order, so every row is full; the chips do the narrowing by category
  const found = CATEGORIES.filter(([key]) => !category || key === category).flatMap(([key]) =>
    available().filter(tool => tool.category === key &&
      (!wanted || fold(t(tool.name[0]) + ' ' + t(tool.line[0])).includes(wanted))));
  if (!found.length) return '<p class="xpNone">' + t('لا توجد أداة بهذا الاسم') + '</p>';
  return '<div class="xpCards">' + found.map(tool => {
    const added = has(tool.id), name = t(tool.name[0]);
    return '<div class="xpCard" data-tool="' + tool.id + '">' + featureBadge('tool-' + tool.id) + mi('tool-' + tool.id) +
      '<b>' + name + '</b><small>' + t(tool.line[0]) + '</small><div class="xpActs">' +
      '<button type="button" class="xpOpen" data-open="' + tool.id + '" aria-label="' + t('فتح') + ' ' + name + '">' + t('فتح') + '</button>' +
      '<button type="button" class="xpToggle" data-toggle="' + tool.id + '" aria-pressed="' + added + '" aria-label="' +
      t(added ? 'إزالة' : 'إضافة') + ' ' + name + '">' + t(added ? 'إزالة' : 'إضافة') + '</button></div></div>';
  }).join('') + '</div>';
}

function paintCards(){
  const list = $('#xpList');
  list.innerHTML = cards();
  list.querySelectorAll('[data-open]').forEach(b => b.onclick = () => open(b.dataset.open));
  // the whole card opens its tool, added or not, so it can be looked at first
  list.querySelectorAll('.xpCard').forEach(card => card.onclick = event => {
    if (!event.target.closest('button')) open(card.dataset.tool);
  });
  list.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => {
    const id = b.dataset.toggle;
    toggle(id);
    paintCards();
    $('#xpList [data-toggle="' + id + '"]').focus({preventScroll:true});
  });
}

function explore(){
  const used = new Set(available().map(tool => tool.category));
  openOverlay('explore', 'استكشف الأدوات', '<div class="xp"><input class="xpFind" type="search" autocomplete="off" ' +
    'placeholder="' + t('ابحث عن أداة') + '" aria-label="' + t('ابحث عن أداة') + '">' +
    '<div class="xpChips">' + [['', 'الكل']].concat(CATEGORIES.filter(([key]) => used.has(key))).map(([key, label]) =>
      '<button type="button" data-category="' + key + '" aria-pressed="' + (key === category) + '">' + t(label) + '</button>').join('') +
    '</div><div id="xpGone" class="xpGone"></div><div id="xpList"></div></div>', '');
  const find = $('#ovBody .xpFind');
  find.value = query;
  find.oninput = () => { query = find.value; paintCards(); };
  $('#ovBody').querySelectorAll('[data-category]').forEach(chip => chip.onclick = () => {
    category = chip.dataset.category;
    $('#ovBody').querySelectorAll('[data-category]').forEach(other => other.setAttribute('aria-pressed', other === chip));
    paintCards();
  });
  paintRemoved();
  paintCards();
}

// the home page: the reader's own tools among tiles of the same kind, then the way to more
function paintHome(){
  const tiles = $('#folioHome .folio-tiles:not(.folio-mytools)');
  if (!tiles) return;
  let box = $('#folioHome .folio-mytools');
  if (!box){
    box = document.createElement('div');
    box.className = 'folio-wrap folio-tiles folio-mytools';
    tiles.after(box);
    box.addEventListener('click', event => {
      const control = event.target.closest('button');
      if (!control) return;
      event.stopPropagation();   // the home page's own click handler is not for these
      if (control.classList.contains('xpTop')) return;   // Done ends editing through its own handler
      if (control.classList.contains('xpEdit')){ editing = !editing; paintHome(); return; }
      if (control.dataset.tool) return editing ? toggle(control.dataset.tool) : open(control.dataset.tool);
      editing = false;
      paintHome();
      explore();
    });
    // while editing, a press on a tile takes it off instead of opening it
    $('#folioHome').addEventListener('click', event => {
      const hit = editing && builtIn().find(({tile}) => tile.contains(event.target));
      if (!hit || !event.target.closest('[data-folio]')) return;
      event.preventDefault();
      event.stopPropagation();
      setGone(hit.key, true);
    }, true);
  }
  const list = mine(), off = gone();
  for (const {tile, key} of builtIn()) tile.classList.toggle('xpOff', off.includes(key));
  box.hidden = !available().length && !off.length;
  $('#folioHome').classList.toggle('xpEditing', editing);
  const label = name => editing ? ' aria-label="' + t('إزالة') + ' ' + name + '"' : '';
  // the edit control is one more pill in the row (a short label on a desktop, the full one on a phone)
  const edit = '<button type="button" class="xpEdit" data-more aria-label="' + t('تعديل الصفحة الرئيسية') + '">' + mi('edit') +
    '<span class="xpEditShort">' + t('تعديل') + '</span><span class="xpEditLong">' + t('تعديل الصفحة الرئيسية') + '</span></button>';
  let top = $('#folioHome .xpTop');
  if (editing && !top){
    top = document.createElement('button');
    top.type = 'button';
    top.className = 'xpTop xpEdit';
    top.setAttribute('data-more', '');   // the desktop row hides every tile that is not a tool
    top.onclick = () => { editing = false; paintHome(); };
  } else if (!editing && top){ top.remove(); top = null; }
  box.innerHTML = (list.length ? '<div class="xpHead" data-more><h2>' + t('أدواتي') + '</h2></div>' : '') +
    list.map(tool => '<button type="button" class="xpTile" data-tool="' + tool.id + '" data-more' + label(t(tool.name[0])) + '>' +
      mi('tool-' + tool.id) + '<span>' + t(tool.name[0]) + '</span></button>').join('') +
    '<button type="button" class="xpMore" data-more>' + mi('explore') + '<span>' + t('استكشف الأدوات') + '</span>' +
      featureBadge('explore') + '</button>' +
    (editing ? '' : edit);
  if (top){
    top.innerHTML = mi('check') + '<span>' + t('تم') + '</span>';
    // a phone keeps Done above the tiles, in view without scrolling; a desktop puts it at the end of the row
    if (isPhone()) tiles.before(top);
    else box.appendChild(top);
  }
}

window.qtvTool = register;
window.qtvTools = {has, mine, available, toggle, explore, open, show, paintHome};
document.addEventListener('qtv-lang', paintHome);
// every tool script sits after this one: paint once they have all registered
addEventListener('DOMContentLoaded', () => {
  paintHome();
  for (const tool of tools.values()) if (tool.init) tool.init();
});
})();
