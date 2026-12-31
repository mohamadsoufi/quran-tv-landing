// «أدق»: HisnLabs Tajweed v2 (Apache-2.0, huggingface.co/Hisnlabs/tajweed-v2) listens to the same take as the
// tajweed judge, on this device, and adds remarks on the ghunnah and the qalqalah. No sound leaves the device.
// This file is the page's side and the comparison; the model runs in hisn-worker.js.
const NASAL = new Set('نم'), LONG = new Set('اۥۦ'), HARAKAT = new Set('َُِ');
export const MIN_PROB = .3;                 // a remark about sounds the model is less sure of is left out
export const KINDS = {ikhfa:'ghunna', iqlab:'ghunna', ghunnah:'ghunna', idgham_ghunnah:'ghunna', idgham:'ghunna', qalqalah:'qalqalah'};

/* The words first..last of one ayah said in one breath, from its hisn-ref.json line. */
export function reference(line, first, last){
  const [joined, stopped] = line.split('|').map(part => part.split(' '));
  if (last === undefined) last = joined.length - 1;
  let text = '';
  const spans = [], vanishing = [];
  for (let k = first; k <= last; k++){
    const word = (k === last && stopped?.[k]) || joined[k].replace('+', '');
    spans.push([text.length, text.length + word.length]);
    vanishing.push(joined[k].startsWith('+'));
    text += word;
  }
  return {text, spans, vanishing, count:joined.length};
}

/* What a teacher listens for in that script: qalqalah, ikhfa, iqlab, a held nun or mim, a merged nun. */
function units({text, spans, vanishing}){
  const wordAt = i => { const k = spans.findIndex(([a, b]) => a <= i && i < b); return k < 0 ? spans.length - 1 : k; };
  const found = [];
  for (let i = 0, j; i < text.length; i = j){
    for (j = i; j < text.length && text[j] === text[i]; j++);
    const c = text[i], n = j - i, w = wordAt(i), before = i ? wordAt(i - 1) : w;
    const unit = (kind, word = w, pair) => found.push({s:i, e:j, kind, word, golden:n, char:c, ...pair !== undefined && {pair}});
    if (c === 'ڇ') unit('qalqalah');
    else if (c === 'ں') unit('ikhfa');
    else if (c === '۾') unit('iqlab');
    else if (NASAL.has(c) && n >= 3){
      if (before !== w && vanishing[before]) unit('idgham_ghunnah', before, w);
      else unit('ghunnah');
    } else if ('يو'.includes(c) && n >= 3) unit('idgham_ghunnah', w, before !== w ? before : undefined);
    else if (!LONG.has(c) && !HARAKAT.has(c) && n === 2 && i === spans[w][0] && before !== w && vanishing[before]) unit('idgham', before, w);
  }
  return found;
}

/* b[i] = where position i of the expected script falls in the heard one (from their edit distance). */
function boundaries(ref, heard){
  const n = ref.length, m = heard.length, d = Array.from({length:n + 1}, (_, i) => {
    const row = new Int32Array(m + 1); row[0] = i; return row;
  });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    d[i][j] = Math.min(d[i - 1][j - 1] + (ref[i - 1] === heard[j - 1] ? 0 : 1), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const b = new Array(n + 1).fill(0);
  b[n] = m;
  for (let i = n, j = m; i > 0;){
    if (j > 0 && d[i][j] === d[i - 1][j - 1] + (ref[i - 1] === heard[j - 1] ? 0 : 1)){ i--; j--; }
    else if (j > 0 && d[i][j] === d[i][j - 1] + 1){ j--; continue; }
    else i--;
    if (i < n) b[i] = j;
  }
  return b;
}

/* heard: the script the model wrote; probs: its confidence for each symbol.
   Returns [{i:word, rule, pair?}], words counted from the first of the reference. */
export function compare(ref, heard, probs){
  const b = boundaries(ref.text, heard), notes = [];
  const run = (from, to, c) => {
    let k = from;
    while (k < to && heard[k] !== c) k++;
    if (k >= to) return 0;
    let s = k, e = k;
    while (s > 0 && heard[s - 1] === c) s--;
    while (e < heard.length && heard[e] === c) e++;
    return e - s;
  };
  const count = (text, c) => text.split(c).length - 1;
  for (const u of units(ref)){
    const hs = b[u.s], he = b[u.e], wide = [Math.max(0, hs - 1), Math.min(heard.length, he + 1)];
    if (probs && Math.min(1, ...probs.slice(...wide)) < MIN_PROB) continue;
    // a nun the script does not have: it was said, not merged
    const nun = () => count(heard.slice(Math.max(0, hs - 2), he), 'ن') > count(ref.text.slice(Math.max(0, u.s - 2), u.e), 'ن');
    let missed = false, rule = u.kind;
    if (u.kind === 'qalqalah') missed = !heard.slice(Math.max(0, hs - 1), he + 1).includes('ڇ');
    else if (u.kind === 'iqlab') missed = !heard.slice(Math.max(0, hs - 1), he + 1).includes('۾');
    else if (u.kind === 'ikhfa'){
      const n = run(hs, Math.max(he, hs + 1), 'ں');
      missed = n ? n < u.golden - 1 : heard.slice(hs, he + 1).includes('ن');
    } else if (u.kind === 'idgham') missed = nun();
    else if (u.kind === 'idgham_ghunnah' && u.char !== 'ن' && nun()){ missed = true; rule = 'idgham'; }
    else missed = run(...wide, u.char) < u.golden;
    if (missed) notes.push({i:u.word, rule, ...u.pair !== undefined && {pair:u.pair}});
  }
  // a word whose sounds are (almost) all missing was skipped, which is the word checker's to say
  const skipped = ref.spans.map(([a, z]) => z > a && b[z] - b[a] <= Math.max(0, (z - a) >> 2));
  return notes.filter(note => !skipped[note.i]);
}

let worker, ready, next = 0;
const waiting = new Map();

/* Downloads what is missing (the model, 23 MB, once) and starts the model. */
export function load(onProgress){
  if (ready) return ready;
  worker = new Worker(new URL('./hisn-worker.js' + new URL(import.meta.url).search, import.meta.url), {type:'module'});
  ready = new Promise((resolve, reject) => {
    const fail = error => { worker.terminate(); worker = ready = null; for (const [, [, no]] of waiting) no(error); waiting.clear(); reject(error); };
    worker.onerror = () => fail(new Error('hisn worker failed'));
    worker.onmessage = ({data}) => {
      if (data.progress !== undefined) return onProgress?.(data.progress);
      if (data.ready) return resolve();
      if (data.id === undefined) return fail(new Error(data.error));
      const [yes, no] = waiting.get(data.id) ?? [];
      waiting.delete(data.id);
      if (data.error) no?.(new Error(data.error)); else yes?.(data);
    };
    worker.postMessage({load:true});
  });
  return ready;
}

function hear(samples){
  return new Promise((resolve, reject) => {
    const id = next++;
    waiting.set(id, [resolve, reject]);
    worker.postMessage({id, samples});
  });
}

let lines;
/* The remarks on one take: the words only..last of an ayah, or all of it. */
export async function check(samples, surah, ayah, only, last = only){
  await load();
  lines ??= fetch(new URL('./hisn-ref.json' + new URL(import.meta.url).search, import.meta.url))
    .then(res => { if (!res.ok) throw new Error('hisn reference ' + res.status); return res.json(); })
    .catch(error => { lines = undefined; throw error; });
  const line = (await lines)[surah - 1][ayah - 1];
  const ref = reference(line, only ?? 0, last);
  const {heard, probs} = await hear(samples);
  return {count:ref.count, notes:compare(ref, heard, probs)};
}
