// Quran Lab's documented feedback engine (https://sdk.quranlab.ai/docs/engine) for TajweedFormer V4.
// It reads one whole take of one ayah. Every threshold comes from the loaded model's calibration: none here.
// tests/tajweed-engine.test.mjs holds it to Quran Lab's published vectors; change nothing without them.
const BLANK = 0, BAR = 1;
const isConsonant = id => id >= 2 && id <= 29;
const isNasalOrConsonant = id => id >= 2 && id <= 30;
const isVowel = id => id >= 31 && id <= 36;
const QALQALAH = new Set([3, 6, 9, 17, 22]);
const SITE_SETS = ['strict', 'balanced', 'sensitive', 'very_sensitive'], READ_SETS = ['strict', 'balanced'];

const add = (a, b) => {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  return a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));
};

// Full-sequence CTC forward and backward of P on one head, kept so an alternative only recomputes its window.
function lattice({values, frames: T, classes: V}, P){
  const n = P.length, S = 2 * n + 1;
  const e = (id, t) => values[t * V + id];
  const unit = s => s & 1 ? P[s >> 1] : BLANK;
  const skips = s => s & 1 && s >= 3 && P[s >> 1] !== P[(s >> 1) - 1];
  const alpha = Array.from({length:S}, () => new Float64Array(T).fill(-Infinity));
  const beta = Array.from({length:S}, () => new Float64Array(T).fill(-Infinity));
  alpha[0][0] = e(BLANK, 0);
  alpha[1][0] = e(P[0], 0);
  for (let t = 1; t < T; t++) for (let s = 0; s < S; s++){
    let sum = alpha[s][t - 1];
    if (s >= 1) sum = add(sum, alpha[s - 1][t - 1]);
    if (skips(s)) sum = add(sum, alpha[s - 2][t - 1]);
    alpha[s][t] = sum + e(unit(s), t);
  }
  beta[S - 1][T - 1] = beta[S - 2][T - 1] = 0;
  for (let t = T - 2; t >= 0; t--) for (let s = 0; s < S; s++){
    let sum = beta[s][t + 1] + e(unit(s), t + 1);
    if (s + 1 < S) sum = add(sum, beta[s + 1][t + 1] + e(unit(s + 1), t + 1));
    if (s + 2 < S && skips(s + 2)) sum = add(sum, beta[s + 2][t + 1] + e(unit(s + 2), t + 1));
    beta[s][t] = sum;
  }
  const full = add(alpha[S - 1][T - 1], alpha[S - 2][T - 1]);

  // the log-likelihood of P with units [from, to) replaced by `changed`
  function replaced(from, to, changed){
    let last = from ? P[from - 1] : null;
    let lastUnit = from ? alpha[2 * from - 1] : null, lastBlank = alpha[2 * from];
    changed.forEach((id, i) => {
      const u = new Float64Array(T).fill(-Infinity), b = new Float64Array(T).fill(-Infinity);
      if (!from && !i) u[0] = e(id, 0);
      for (let t = 1; t < T; t++){
        let sum = add(u[t - 1], lastBlank[t - 1]);
        if (last !== null && id !== last) sum = add(sum, lastUnit[t - 1]);
        u[t] = sum + e(id, t);
        b[t] = add(b[t - 1], u[t - 1]) + e(BLANK, t);
      }
      last = id; lastUnit = u; lastBlank = b;
    });
    if (to === n) return add(lastUnit ? lastUnit[T - 1] : -Infinity, lastBlank[T - 1]);
    const next = P[to], back = beta[2 * to + 1];
    let total = last === null ? e(next, 0) + back[0] : -Infinity;      // the path may begin in the kept part
    for (let t = 0; t < T - 1; t++){
      let into = lastBlank[t];
      if (last !== null && next !== last) into = add(into, lastUnit[t]);
      total = add(total, into + e(next, t + 1) + back[t + 1]);
    }
    return total;
  }
  return {full, replaced};
}

// the word bar is folded into blank on the second head
function foldBar({values, frames, classes}){
  const out = Float64Array.from(values);
  for (let t = 0; t < frames; t++){
    const at = t * classes;
    out[at + BLANK] = add(out[at + BLANK], out[at + BAR]);
    out[at + BAR] = -Infinity;
  }
  return {values:out, frames, classes};
}

const SHORT_LONG = {31:34, 32:35, 33:36};
function classOf(from, to){
  if (to === null) return isVowel(from) ? 'vowel_del' : 'cons_del';
  if (from === null) return 'vowel_ins';
  if (!isVowel(from)) return 'cons_sub';
  if (SHORT_LONG[from] === to) return 'short_to_long';
  if (SHORT_LONG[to] === from) return 'long_to_short';
  return 'vowel_sub';
}

// every single edit inside a window, in the documented order
function alternatives(window){
  const out = [];
  window.forEach((id, p) => {
    const [first, past] = isVowel(id) ? [31, 37] : [2, 31];
    for (let other = first; other < past; other++) if (other !== id)
      out.push({units:window.toSpliced(p, 1, other), cls:classOf(id, other), edit:`sub${p}`, token:other});
    out.push({units:window.toSpliced(p, 1), cls:classOf(id, null), edit:`del${p}`});
    if (isNasalOrConsonant(id) && !isVowel(window[p + 1] ?? BLANK))
      for (let vowel = 31; vowel <= 36; vowel++)
        out.push({units:window.toSpliced(p + 1, 0, vowel), cls:'vowel_ins', edit:`ins${p}`, token:vowel});
  });
  return out;
}

// the frames each unit holds: a blank between words and at both ends, none inside a word
function align({values, frames: T, classes: V}, P, words){
  const states = [{id:BLANK}];
  P.forEach((id, i) => {
    states.push({id, i});
    if (words[i + 1] !== words[i]) states.push({id:BLANK});
  });
  const S = states.length;
  let score = new Float64Array(S).fill(-Infinity);
  score[0] = values[BLANK];
  score[1] = values[states[1].id];
  const from = [];
  for (let t = 1; t < T; t++){
    const next = new Float64Array(S), back = new Int32Array(S);
    for (let s = 0; s < S; s++){
      let best = score[s], prev = s;
      if (s >= 1 && score[s - 1] > best){ best = score[s - 1]; prev = s - 1; }
      if (s >= 2 && states[s - 1].id === BLANK && states[s].id !== BLANK && score[s - 2] > best){ best = score[s - 2]; prev = s - 2; }
      next[s] = best + values[t * V + states[s].id];
      back[s] = prev;
    }
    score = next;
    from.push(back);
  }
  let s = score[S - 2] > score[S - 1] ? S - 2 : S - 1;
  const spans = P.map((_, i) => [i, 0, 0]);
  for (let t = T - 1; t >= 0; t--){
    const {i} = states[s];
    if (i !== undefined){
      if (!spans[i][2]) spans[i][2] = t + 1;
      spans[i][1] = t;
    }
    if (t) s = from[t - 1][s];
  }
  return spans;
}

const median = list => {
  const sorted = list.toSorted((a, b) => a - b), half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/**
 * heads: {log_probs, inter1_log_probs, timing_log_probs, attr_qalqalah, gem}, each {values, frames, classes}.
 * units: the ayah's unit ids with the word bar between words.
 * lengthening: [{unit, class, scoring}] and geminate: [unit], by position in the units without bars.
 */
export function judgeTake({heads, calibration, context, units, lengthening = [], geminate = [], optIn = []}){
  const cal = calibration.contexts[context];
  if (!cal) throw Error('no calibration for context ' + context);
  const shows = (status, check) => status === 'validated' ||
    ((status === 'experimental' || status === 'unverified') && optIn.includes(check));
  const path = [], pathWord = [];
  let word = 0;
  for (const id of units){
    if (id === BAR) word++;
    else { path.push(id); pathWord.push(word); }
  }
  const A = lattice(heads.log_probs, path), B = lattice(foldBar(heads.inter1_log_probs), path);
  const [low, high] = cal.fusion.clip;
  const evidence = (from, to, changed, cls) => {
    const llrA = A.replaced(from, to, changed) - A.full, llrB = B.replaced(from, to, changed) - B.full;
    const a = cal.fusion.a[cls] ?? cal.fusion.a.default;
    let fused = a * llrA + (1 - a) * llrB;
    if (Number.isNaN(fused)) fused = -30;
    const clip = x => Math.min(high, Math.max(low, x));
    return {llrA:clip(llrA), llrB:clip(llrB), fused:clip(fused)};
  };

  const sites = [];
  path.forEach((id, i) => {
    if (!isConsonant(id)) return;
    const window = isVowel(path[i + 1] ?? BLANK) ? [id, path[i + 1]] : [id];
    const classes = {};
    for (const alt of alternatives(window)){
      const found = evidence(i, i + window.length, alt.units, alt.cls);
      if (!classes[alt.cls] || found.fused > classes[alt.cls].fused)
        classes[alt.cls] = {alternative:alt.units, ...found};
    }
    const flagged = Object.fromEntries(SITE_SETS.map(set => {
      const over = calibration.classes.filter(cls => classes[cls] && shows(cal.sites[cls].status, cls) &&
        classes[cls].fused > cal.sites[cls].thresholds[set]);
      const top = over.reduce((best, cls) => !best || classes[cls].fused > classes[best].fused ? cls : best, null);
      return [set, {classes:over, site_class:top}];
    }));
    sites.push({i, window, word:pathWord[i], classes, flagged});
  });

  const words = !cal.word ? [] : [...new Set(pathWord)].map(w => {
    const from = pathWord.indexOf(w), to = pathWord.lastIndexOf(w) + 1;
    let best = null;
    for (const alt of alternatives(path.slice(from, to))){
      if (!alt.units.length) continue;
      const {fused} = evidence(from, to, alt.units, alt.cls);
      if (!best || fused > best.fused) best = {fused, cls:alt.cls, edit:alt.edit, token:alt.token};
    }
    const flagged = Object.fromEntries(Object.entries(cal.word.presets).map(([set, {tau}]) =>
      [set, shows(cal.word.status, 'word') && best.fused >= Math.max(tau, cal.word.floor ?? -Infinity)]));
    return {word:w, ...best, flagged};
  });

  const spans = align(heads.timing_log_probs, path, pathWord);
  const length = i => spans[i][2] - spans[i][1];

  const short = path.flatMap((id, i) => id >= 31 && id <= 33 ? [length(i)] : []);
  const mid = short.length >= cal.madd.min_short_vowels ? median(short) : null;
  const entries = new Map(lengthening.map(entry => [entry.unit, entry]));
  path.forEach((id, i) => {                  // the last word is read with its stop
    if (id >= 34 && pathWord[i] === pathWord.at(-1) && i === path.length - 2 && isConsonant(path[i + 1]) &&
        (entries.get(i)?.class ?? 'fixed2') === 'fixed2')
      entries.set(i, {unit:i, class:'free', scoring:[2, 4, 6], aared:true});
  });
  const madd = [...entries.values()].toSorted((a, b) => a.unit - b.unit).map(({unit, class:cls, scoring, aared}) => {
    const ratio = mid ? length(unit) / mid : null;
    const count = {}, flagged = {};
    for (const set of READ_SETS){
      const cuts = cal.madd.preset_cuts?.[set]?.[cls] ?? cal.madd.cuts[cls] ??
        cal.madd.preset_cuts?.[set]?.free ?? cal.madd.cuts.free;
      const two = cuts['2|4'], four = cuts['4|6'] > two ? cuts['4|6'] : two;
      count[set] = ratio === null ? null : ratio < two ? 2 : ratio < four ? 4 : 6;
      flagged[set] = ratio !== null && !scoring.includes(count[set]) && shows(cal.madd.status, 'madd') &&
        (cls !== 'lazim' || shows(cal.madd.cuts.lazim.status ?? cal.madd.status, 'lazim'));
    }
    return {i:unit, class:cls, scoring, aared_at_stop:!!aared, ratio, count, flagged};
  });

  const readout = (check, i, value) => ({
    i, value, flagged:Object.fromEntries(READ_SETS.map(set => [set,
      value !== null && shows(cal[check].status, check) && value < (cal[check].preset_tau?.[set] ?? cal[check].tau)]))
  });
  const mean = (head, first, past, classes) => {
    let sum = 0;
    for (let t = first; t < past; t++) for (const c of classes) sum += head.values[t * head.classes + c];
    return sum / (past - first);
  };
  const qalqalah = path.flatMap((id, i) => {
    if (!QALQALAH.has(id) || isVowel(path[i + 1] ?? BLANK)) return [];
    const first = spans[i][2] + 2, past = Math.min(spans[i][2] + 14, heads.attr_qalqalah.frames);
    return [readout('qalqalah', i, first < past ? mean(heads.attr_qalqalah, first, past, [1, 2]) : null)];
  });
  const gemination = geminate.map(i =>
    readout('gemination', i, mean(heads.gem, spans[i][1], Math.max(spans[i][2], spans[i][1] + 1), [1])));

  return {path, pathWord, sites, words, spans, shortVowelMedian:mid, madd, qalqalah, gemination};
}

// the reference's records, as the engine's lengthening entries and geminate letters
export function expectedMarks(referenceWords){
  const lengthening = [], geminate = [];
  let offset = 0;
  for (const word of referenceWords){
    for (const m of word.madd)
      if (m.maddLetter && m.maddClass !== 'consonant_length')
        lengthening.push({unit:offset + m.unit, class:m.maddClass, scoring:m.accepted});
    word.flags.forEach((flags, i) => { if (flags.geminate) geminate.push(offset + i); });
    offset += word.units.length;
  }
  return {lengthening, geminate, length:offset};
}

// what to show after a take, at one set
export function flagsAt(result, set = 'strict'){
  const out = [];
  for (const site of result.sites){
    const cls = site.flagged[set].site_class;
    if (cls) out.push({word:site.word, unit:site.i, check:cls, expected:site.window, heard:site.classes[cls].alternative});
  }
  for (const m of result.madd) if (m.flagged[set])
    out.push({word:result.pathWord[m.i], unit:m.i, check:'madd', counts:m.scoring, heardCount:m.count[set]});
  for (const [check, list] of [['qalqalah', result.qalqalah], ['gemination', result.gemination]])
    for (const item of list) if (item.flagged[set]) out.push({word:result.pathWord[item.i], unit:item.i, check});
  return out.toSorted((a, b) => a.unit - b.unit);
}
