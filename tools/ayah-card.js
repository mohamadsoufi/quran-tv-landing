/* «بطاقة الآية»: a picture of one ayah, to share or save. The words and the font are the
   mushaf's own (TEXT and hafs_v09); nothing is typed or fetched, and nothing leaves the
   device until the reader presses share. */
(() => {
const ID = 'ayah-card';
const SHAPES = {square:[1080, 1080, 'مربعة'], story:[1080, 1920, 'طولية']};
const COLORS = {                        // paper, ink, gold
  beige:['#f3e8cf', '#2b2113', '#96732c', 'بيج'],
  white:['#fdfcf8', '#1c1a16', '#9a7a34', 'أبيض'],
  green:['#0f3b32', '#f6efdb', '#d9b86c', 'أخضر'],
  night:['#0e141b', '#ede6d8', '#c8a45c', 'ليلي']
};
const LEADING = 1.95;
let drawing = 0, file = null, url = '';

const flatOf = ref => {
  const [s, a] = String(ref).split(':').map(Number);
  return AYAH_REF.findIndex(([ss, aa]) => ss === s && aa === a);
};
function choice(){
  const kept = store.get(ID, {});
  const onScreen = document.querySelector('#spread [data-r]')?.dataset.r;
  return {
    ref: flatOf(kept?.ref) >= 0 ? kept.ref : onScreen || '1:1',
    shape: SHAPES[kept?.shape] ? kept.shape : 'square',
    color: COLORS[kept?.color] ? kept.color : 'beige'
  };
}

// a waqf or sajda sign standing on its own never starts or ends a line alone
function words(text){
  return text.replace(/۞ /g, '۞\u00a0').replace(/ ۩/g, '\u00a0۩').split(' ').filter(Boolean);
}
function wrap(ctx, list, width){
  const lines = [];
  for (const word of list){
    const line = lines.length ? lines[lines.length - 1] + ' ' + word : '';
    if (line && ctx.measureText(line).width <= width) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}
/* The largest size at which the whole ayah fits the box: the longest (2:282) gets small, never cut. */
function fit(ctx, text, width, height){
  const list = words(text);
  let low = 16, high = 120, best = null;
  while (low <= high){
    const size = (low + high) >> 1;
    ctx.font = size + 'px Mushaf';
    const lines = wrap(ctx, list, width);
    if (lines.length * size * LEADING <= height && lines.every(line => ctx.measureText(line).width <= width)){
      best = {size, lines}; low = size + 1;
    } else high = size - 1;
  }
  return best || {size:16, lines:wrap(ctx, list, width)};
}

function ornament(ctx, x, y, gold){
  ctx.fillStyle = ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  for (const side of [-1, 1]){
    ctx.beginPath(); ctx.moveTo(x + side * 26, y); ctx.lineTo(x + side * 190, y); ctx.stroke();
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore();
}
function frame(ctx, width, height, gold){
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4; ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.lineWidth = 1.5; ctx.strokeRect(52, 52, width - 104, height - 104);
  ctx.fillStyle = gold;
  for (const [x, y] of [[52, 52], [width - 52, 52], [52, height - 52], [width - 52, height - 52]]){
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-12, -12, 24, 24); ctx.restore();
  }
}

async function draw({ref, shape, color}){
  const flat = flatOf(ref), [surah, ayah] = ref.split(':').map(Number);
  const [width, height] = SHAPES[shape], [paper, ink, gold] = COLORS[color];
  const title = 'سورة ' + SURAH_TITLE[surah - 1];
  const verse = TEXT[flat] + '\u00a0' + shafNum(ayah);      // the font draws the digits as the ayah's end mark
  await document.fonts.load('64px Mushaf', title + verse);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = paper; ctx.fillRect(0, 0, width, height);
  frame(ctx, width, height, gold);
  const top = shape === 'story' ? 250 : 140;
  ctx.fillStyle = gold; ctx.font = '56px Mushaf';
  ctx.fillText(title, width / 2, top);
  ornament(ctx, width / 2, top + 68, gold);
  const from = top + 110, to = height - (shape === 'story' ? 260 : 150);
  const {size, lines} = fit(ctx, verse, width - 220, to - from);
  ctx.fillStyle = ink; ctx.font = size + 'px Mushaf';
  const first = (from + to) / 2 - (lines.length - 1) * size * LEADING / 2;
  lines.forEach((line, i) => ctx.fillText(line, width / 2, first + i * size * LEADING));
  ornament(ctx, width / 2, to + 12, gold);
  ctx.fillStyle = gold; ctx.direction = 'ltr'; ctx.font = '28px system-ui,sans-serif';
  ctx.fillText(PUBLIC_READER_URL.replace(/^https:\/\/|\/$/g, ''), width / 2, height - 90);
  return new Promise((done, fail) => canvas.toBlob(blob => blob ? done(blob) : fail(new Error('no picture')), 'image/png'));
}

const asData = blob => new Promise((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result);
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(blob);
});

function open(ref){
  const state = choice();
  if (ref) state.ref = ref;
  const option = (value, label, on) => '<option value="' + value + '"' + (on ? ' selected' : '') + '>' + escHTML(label) + '</option>';
  const pick = (name, value, label, style) => '<button type="button" data-' + name + '="' + value + '" aria-pressed="' +
    (state[name] === value) + '">' + (style ? '<i style="' + style + '"></i>' : '') + t(label) + '</button>';
  const native = window.QtvCardNative;                        // the phone app has no share or download of its own
  const canSave = !native || native.canSave();
  const root = qtvTools.show(ID,
    '<div class="acPick"><label>' + t('السورة') + '<select class="acSurah">' +
      SURAH_NAMES.map((name, i) => option(i + 1, uiNum(i + 1) + ' · ' + surahName(i + 1), +state.ref.split(':')[0] === i + 1)).join('') +
    '</select></label><label>' + t('الآية') + '<select class="acAyah"></select></label></div>' +
    '<div class="acView"><div class="acFrame sk"><img class="acImg" alt="" hidden></div></div>' +
    '<div class="acRow" role="group" aria-label="' + t('الشكل') + '">' +
      Object.entries(SHAPES).map(([key, row]) => pick('shape', key, row[2])).join('') + '</div>' +
    '<div class="acRow" role="group" aria-label="' + t('اللون') + '">' +
      Object.entries(COLORS).map(([key, row]) => pick('color', key, row[3], 'background:' + row[0] + ';border-color:' + row[2])).join('') + '</div>' +
    '<div class="acRow acDo"><button type="button" class="acShare" disabled>' + t('مشاركة الصورة') + '</button>' +
      (canSave ? '<button type="button" class="acSave" disabled>' + t('حفظ الصورة') + '</button>' : '') + '</div>' +
    '<p class="acNote" role="status"></p>');
  const surahs = root.querySelector('.acSurah'), ayahs = root.querySelector('.acAyah');
  const img = root.querySelector('.acImg'), share = root.querySelector('.acShare'), save = root.querySelector('.acSave');
  const note = text => { root.querySelector('.acNote').textContent = text ? t(text) : ''; };
  const listAyahs = () => {
    const [s, a] = state.ref.split(':').map(Number);
    ayahs.innerHTML = Array.from({length:SURAH_COUNT[s - 1]}, (_, i) => option(i + 1, uiNum(i + 1), i + 1 === a)).join('');
  };
  async function paint(){
    const turn = ++drawing;
    share.disabled = true; if (save) save.disabled = true;
    note('');
    store.set(ID, state);
    // the frame already has the picture's size; it greys while there is nothing of this shape to show
    const frameBox = root.querySelector('.acFrame');
    const [width, height] = SHAPES[state.shape];
    frameBox.style.setProperty('--ac', width / height);
    frameBox.querySelector('.load-error')?.remove();
    if (img.dataset.shape !== state.shape){ img.hidden = true; frameBox.classList.add('sk'); }
    try {
      const blob = await draw(state);
      if (turn !== drawing || !root.isConnected) return;
      const name = 'ayah-' + state.ref.replace(':', '-') + '.png';
      file = new File([blob], name, {type:'image/png'});
      // the picture on show keeps its address until the next one has taken its place
      const old = url;
      if (old) img.addEventListener('load', () => URL.revokeObjectURL(old), {once:true});
      url = URL.createObjectURL(blob);
      const arrived = new Promise((done, fail) => { img.onload = done; img.onerror = fail; });
      img.src = url; img.alt = TEXT[flatOf(state.ref)];
      await arrived;
      if (turn !== drawing) return;
      img.hidden = false; img.dataset.shape = state.shape; frameBox.classList.remove('sk');
      // a browser that cannot share files still saves them
      share.hidden = !native && !navigator.canShare?.({files:[file]});
      share.disabled = false; if (save) save.disabled = false;
    } catch (error) {
      console.warn('Ayah card could not be drawn', error);
      if (turn !== drawing) return;
      img.hidden = true; delete img.dataset.shape; frameBox.classList.remove('sk');
      frameBox.append(loadError('تعذّر إنشاء الصورة.', paint));
    }
  }
  surahs.onchange = () => { state.ref = surahs.value + ':1'; listAyahs(); paint(); };
  ayahs.onchange = () => { state.ref = surahs.value + ':' + ayahs.value; paint(); };
  for (const name of ['shape', 'color'])
    root.querySelectorAll('[data-' + name + ']').forEach(button => button.onclick = () => {
      state[name] = button.dataset[name];
      root.querySelectorAll('[data-' + name + ']').forEach(other => other.setAttribute('aria-pressed', other === button));
      paint();
    });
  share.onclick = async () => {
    try {
      if (native) return native.share(await asData(file), file.name);
      await navigator.share({files:[file]});
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.warn('Ayah card could not be shared', error);
      note('تعذّرت المشاركة. استخدم «حفظ الصورة».');
    }
  };
  if (save) save.onclick = async () => {
    if (native) return note(native.save(await asData(file), file.name) ? 'حُفظت الصورة.' : 'تعذّر حفظ الصورة.');
    const link = Object.assign(document.createElement('a'), {href:url, download:file.name});
    document.body.append(link); link.click(); link.remove();
  };
  listAyahs();
  paint();
}

/* Once added, the ayah's own actions gain «بطاقة», so the ayah in front of the reader needs no picking. */
function syncAction(){
  const actions = $('#ayahActions');
  if (!actions) return;
  actions.querySelector('[data-ayah-action="card"]')?.remove();
  const added = qtvTools.has(ID);
  actions.classList.toggle('tool-ayah-card-on', added);
  const after = added && actions.querySelector('[data-ayah-action="share"]');
  if (!after) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.ayahAction = 'card';
  button.setAttribute('aria-label', t('بطاقة الآية'));
  button.innerHTML = mi('tool-' + ID) + t('بطاقة') + featureBadge('tool-' + ID);
  button.onclick = event => {
    event.stopPropagation();                 // the reader's own handler shares any action it does not know
    const ref = selectedAyah?.dataset.r;
    if (ref) open(ref);
  };
  after.after(button);
}

qtvTool({
  id: ID,
  name: ['بطاقة الآية', 'Ayah card', 'Âyet kartı'],
  line: ['صورة جميلة لآية تشاركها', 'A beautiful picture of an ayah to share', 'Paylaşmak için güzel bir âyet görseli'],
  category: 'quran',
  icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M9 13h6M11 17h2"/>',
  launch: '2026-12-27',
  strings: [['بطاقة', 'Card', 'Kart'], ['السورة', 'Surah', 'Sûre'], ['الآية', 'Ayah', 'Âyet'],
    ['الشكل', 'Shape', 'Biçim'], ['اللون', 'Colour', 'Renk'], ['مربعة', 'Square', 'Kare'], ['طولية', 'Tall', 'Dikey'],
    ['بيج', 'Beige', 'Bej'], ['أبيض', 'White', 'Beyaz'], ['أخضر', 'Green', 'Yeşil'], ['ليلي', 'Night', 'Gece'],
    ['مشاركة الصورة', 'Share the picture', 'Görseli paylaş'], ['حفظ الصورة', 'Save the picture', 'Görseli kaydet'],
    ['حُفظت الصورة.', 'The picture was saved.', 'Görsel kaydedildi.'],
    ['تعذّر حفظ الصورة.', 'The picture could not be saved.', 'Görsel kaydedilemedi.'],
    ['تعذّر إنشاء الصورة.', 'The picture could not be made.', 'Görsel oluşturulamadı.'],
    ['تعذّرت المشاركة. استخدم «حفظ الصورة».', 'Sharing failed. Use “Save the picture”.', 'Paylaşılamadı. «Görseli kaydet»i kullanın.']],
  css: '.tool-ayah-card{display:flex;flex-direction:column;gap:12px;padding:4px 4px 16px;color:var(--folio-ink)}' +
    '.tool-ayah-card .acPick{display:flex;gap:8px}' +
    '.tool-ayah-card label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--folio-muted);flex:2;min-width:0}' +
    '.tool-ayah-card label+label{flex:1}' +
    '.tool-ayah-card select{min-height:44px;width:100%;border-radius:12px;border:1px solid var(--folio-edge);background:var(--folio-card);color:var(--folio-ink);font:inherit;font-size:16px;padding:0 10px}' +
    '.tool-ayah-card .acView{display:flex;justify-content:center}' +
    '.tool-ayah-card .acFrame{position:relative;width:min(100%,calc(40vh * var(--ac)));aspect-ratio:var(--ac);border-radius:10px;overflow:hidden}' +
    '.tool-ayah-card img{display:block;width:100%;height:100%;border-radius:10px;box-shadow:0 4px 18px var(--folio-shadow)}' +
    '.tool-ayah-card img[hidden]{display:none}' +
    '.tool-ayah-card .acFrame .load-error{position:absolute;inset:0;justify-content:center}' +
    '.tool-ayah-card .load-error button{flex:none;min-width:0;background:var(--folio-primary);border-color:var(--folio-primary);color:var(--folio-on-primary);font-weight:700;padding:0 22px}' +
    '.tool-ayah-card .acRow{display:flex;flex-wrap:wrap;gap:8px}' +
    '.tool-ayah-card button{flex:1;min-width:min-content;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:22px;border:1px solid var(--folio-line);background:var(--folio-card);color:var(--folio-ink);font:inherit;font-size:14px;cursor:pointer;padding:0 10px}' +
    '.tool-ayah-card button[hidden]{display:none}' +
    '.tool-ayah-card button[aria-pressed="true"]{border:2px solid var(--folio-primary);font-weight:700}' +
    '.tool-ayah-card button i{width:16px;height:16px;flex:none;border-radius:50%;border:2px solid}' +
    '.tool-ayah-card .acDo button{background:var(--folio-primary);border-color:var(--folio-primary);color:var(--folio-on-primary);font-weight:700}' +
    '.tool-ayah-card button:disabled{opacity:.5}' +
    '.tool-ayah-card .acNote{margin:0;text-align:center;min-height:1.4em;font-size:14px}' +
    '#ayahActions.tool-ayah-card-on .newFeature{font:700 10px/1.4 system-ui}' +
    // sideways the phone's drawer is one row of seven: the extra button must not start a second
    '@media (max-height:520px) and (orientation:landscape){#ayahActions.drawer.tool-ayah-card-on .ayah-row{grid-template-columns:repeat(8,1fr)}}',
  open: () => open(),
  init: syncAction
});
addEventListener('qtv-tools', syncAction);
document.addEventListener('qtv-lang', syncAction);
})();
