// Quran Lab's TajweedFormer judges تلاوة: one take of one ayah, read after the reader pauses.
// Nothing of Quran Lab loads unless a judged mode is started (and only where a key is set: the local trial).
import {judgeTake, expectedMarks, flagsAt} from './tajweed-engine.js?v=c0ebe853362bdb6f';

const HEADS = ['log_probs', 'inter1_log_probs', 'timing_log_probs', 'attr_qalqalah', 'gem'];
// the engine's checks, in the words of the تلاوة mistakes list
const KINDS = {vowel_sub:'short_vowel', vowel_del:'short_vowel', vowel_ins:'short_vowel', short_to_long:'vowel_length',
  long_to_short:'vowel_length', cons_sub:'consonant_other', cons_del:'consonant_other', madd:'madd_natural',
  qalqalah:'qalqalah', gemination:'missing_shadda'};
const RATE = 16000;
const log = (...parts) => console.info('[tilawa]', 'quranlab', ...parts);

const VOWELS = {a:'\u064E', i:'\u0650', u:'\u064F', aa:'\u064E\u0627', ii:'\u0650\u064A', uu:'\u064F\u0648'};
const isLetter = id => id >= 2 && id <= 30;

// What the model reported about one flag: the word's letters up to the one judged, and for a letter or
// haraka mistake the sound it heard beside the sound expected. Nothing here is guessed.
export function explain(flag, {path, pathWord}, words, name){
  const start = pathWord.indexOf(flag.word);
  const letter = id => name(id) === '\u06BA' ? '\u0646' : name(id);       // a hidden noon is a noon
  const at = path.slice(start, flag.unit + 1).flatMap(id => isLetter(id) ? [letter(id)] : []);
  if (flag.check === 'madd') return {at, counts:flag.counts, heardCount:flag.heardCount};
  if (!flag.expected) return {at};
  let unit = flag.unit;
  while (unit > start && !isLetter(path[unit])) unit--;
  const shadda = words?.[flag.word]?.flags[unit - start]?.geminate ? '\u0651' : '';
  const sound = ids => {
    const consonant = ids.find(isLetter);
    if (consonant === undefined) return '';
    return letter(consonant) + shadda + (VOWELS[name(ids.find(id => !isLetter(id)) ?? 0)] ?? '\u0652');
  };
  return {at, heard:sound(flag.heard), right:sound(flag.expected)};
}

// a cap on tajweed checks per device per day: twice the ayahs of the longest day of memorizing we expect (the last
// juz alone is 564), it stops a runaway loop or a script driving the page. It cannot stop someone who rewrites the page.
export const DAY_LIMIT = 1200;
let used = {};
function spend(){
  const day = new Date().toDateString();
  try { used = JSON.parse(localStorage.getItem('qtv.tajweedDay')) ?? used; } catch {}   // no storage: counts this visit
  if (used.day !== day) used = {day, count:0};
  if (used.count >= DAY_LIMIT) return false;
  used.count++;
  try { localStorage.setItem('qtv.tajweedDay', JSON.stringify(used)); } catch {}
  return true;
}
export const judgeAvailable = () => !!window.QTV_QURANLAB_KEY;

let opened;                                  // one Client per page
const open = () => opened ??= (async () => {
  if (!window.QuranLab) await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://web.quranlab.ai/4/loader.js';
    script.crossOrigin = 'anonymous';
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(Error('loader')); };
    document.head.append(script);
  });
  const client = await window.QuranLab.TajweedClient.create({key:window.QTV_QURANLAB_KEY});
  const model = await client.model();
  if (!model.calibration || !model.reference) throw Error('this model build cannot judge');
  await model.reference.fetch();
  const context = (await client.diagnose()).context ?? model.calibration.json.default_context;
  return {model, context};
})().catch(error => { opened = null; throw error; });

// Quran Lab's counts. A correct outcome may not carry mistakes, and reporting never costs the verdict
export function report(take, surah, ayah, flags){
  try {
    take.reportRecited?.(surah, ayah, ayah, {outcome:flags.length
      ? {correct:false, mistakes:flags.length, rules:[...new Set(flags.map(flag => flag.check))]} : {correct:true}});
  } catch (error){ log('report failed', error.message); }
}

// only: judge the samples as that one word of the ayah (0-based), said on its own
// An ayah read straight on from the one before starts the take with that one's last sounds, which the
// alignment then charges to the first word: what it says about that word cannot be trusted.
export function dropLeadIn(flags, said, expected){
  for (let k = 0; k < 3; k++){                  // k: the opening may be lost in the join (ٱلَّذِينَ has no hamza there)
    const opening = expected.slice(k, k + 3);
    const at = said.findIndex((_, i) => opening.every((sound, j) => said[i + j] === sound));
    if (at >= 0) return at > k ? flags.filter(flag => flag.word !== 0) : flags;
  }
  return flags;
}

// The first sounds of a take. A hamzat wasl word said alone may keep its hamza or be said as it joins on,
// and the microphone often loses the opening hamza's short vowel: neither is the reader's mistake.
export function onset(flags, path, said, name, wasl){
  if (name(path[0]) !== 'ء') return flags;
  if (wasl && said[0] !== 'ء') return flags.filter(flag => flag.unit >= 3);       // hamza, its vowel, the joined letter
  return flags.filter(flag => !(flag.check === 'vowel_del' && flag.unit <= 1));
}

async function read({model, context}, samples, surah, ayah, only, last = only){
  let {units} = await model.reference.units(surah, ayah);
  let words = await model.reference.words(surah, ayah);
  const all = words.length;
  if (only !== undefined){
    const spoken = [[]];                          // the units of each word: 1 is the bar between words
    for (const id of units) if (id === 1) spoken.push([]); else spoken.at(-1).push(id);
    units = spoken.slice(only, last + 1).flatMap((word, i) => i ? [1, ...word] : word);
    words = words.slice(only, last + 1);
  }
  const session = await model.session({context, heads:HEADS});
  let heard = '';
  const reading = (async () => { for await (const chunk of session.chunks) heard = chunk.decoded?.text ?? heard; })();
  for (let i = 0; i < samples.length; i += 5120) await session.push(samples.slice(i, i + 5120));
  const heads = await session.finish();
  await reading;
  // how much of the ayah this take holds: it decides where a take ends, never what is a mistake
  const said = heard.split(/\s+/).filter(Boolean), expected = units.filter(id => id !== 1);
  const covered = said.length / expected.length;
  return {covered, heard, judge(joined, wasl){
    const marks = expectedMarks(words);
    const matches = marks.length === units.filter(id => id !== 1).length;
    const result = judgeTake({heads:Object.fromEntries(HEADS.map(name => [name, heads.get(name)])),
      calibration:model.calibration.json, context, units,
      lengthening:matches ? marks.lengthening : [], geminate:matches ? marks.geminate : []});
    let flags = dropLeadIn(flagsAt(result), said, expected.map(id => model.tokens.name(id)));
    flags = onset(flags, result.path, said, id => model.tokens.name(id), wasl);
    // the reference stops at the ayah's end: a reader who carried on rightly voices it
    if (joined) flags = flags.filter(flag => flag.unit < result.path.length - 2);
    // a part said alone ends on a stop, where the last vowel is rightly dropped
    if (only !== undefined) flags = flags.filter(flag => !(flag.unit >= result.path.length - 1 && /^vowel/.test(flag.check)));
    if (only === undefined) report(session, surah, ayah, flags);      // a word alone is not the ayah
    const name = ids => ids?.map(id => model.tokens.name(id)).join('') ?? '';
    return {words:only === undefined ? result.pathWord.at(-1) + 1 : all, ...only !== undefined && {only:only + 1, ...last > only && {to:last + 1}},
      flags:flags.map(flag => ({word:(only ?? 0) + flag.word, kind:KINDS[flag.check] || flag.check,
        opening:flag.unit - result.pathWord.indexOf(flag.word) < 2,       // on the word's first letter or its vowel
        closing:result.pathWord.lastIndexOf(flag.word) - flag.unit < 2,   // or its last
        detail:explain(flag, result, matches ? words : null, id => model.tokens.name(id))})),
      why:flags.map(flag => [(only ?? 0) + flag.word + 1, flag.check, name(flag.expected), name(flag.heard)].join(' ')).join('; ')};
  }};
}

// «أدق», when the reader chose it: a second listener on this device (hisn.js) adds remarks on the ghunnah and the
// qalqalah. It is only there on the web; without it, or if it fails or is slow, the judge's own verdict stands.
export const stricter = () => window.QTV_HISN && !window.qtvFlags?.off('tajweed-strict') && localStorage.getItem('qtv.strict') === '1';
let hisn;
const hisnModule = () => hisn ??= import('./hisn.js?v=c0ebe853362bdb6f').catch(error => { hisn = undefined; throw error; });

export async function withHisn(take, samples, surah, ayah, only, last = only){
  if (!stricter()) return take;
  let extra;
  try {
    extra = await Promise.race([hisnModule().then(module => module.check(samples, surah, ayah, only, last)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('too slow')), 8000))]);
  } catch (error){ log('strict failed', error.message); return take; }
  const {KINDS:kinds} = await hisnModule();
  return {...take, judge(joined, ...rest){
    const verdict = take.judge(joined, ...rest);
    if (extra.count !== verdict.words) return verdict;          // the two count this ayah's words differently
    const flags = [...verdict.flags], end = last ?? verdict.words - 1;
    for (const note of extra.notes){
      const word = (only ?? 0) + note.i, pair = note.pair === undefined ? undefined : (only ?? 0) + note.pair;
      // a reading that ran on did not stop on the last word, which was judged in its stopping form
      if (joined && word === end) continue;
      if (!flags.some(flag => flag.word === word))
        flags.push({word, kind:kinds[note.rule], ...pair !== undefined && {with:pair, opening:pair < word, closing:pair > word}});
    }
    return {...verdict, flags};
  }};
}

const loudness = chunk => {
  let power = 0;
  for (const sample of chunk) power += sample * sample;
  return 10 * Math.log10(power / chunk.length + 1e-12);
};
// The model reads silence before the first sound as a mistake in it: a take keeps a tenth of a second
function trim(samples, threshold){
  const step = 512, loud = at => loudness(samples.subarray(at, at + step)) > threshold;
  let from = 0, to = samples.length;
  while (from + step < to && !loud(from)) from += step;
  while (to - step > from && !loud(to - step)) to -= step;
  return samples.subarray(Math.max(0, from - RATE * .1), Math.min(samples.length, to + RATE * .3));
}

// Cuts the microphone into takes at the reader's pauses. A take too short for the ayah waits for more
// (a breath in a long ayah); one far longer holds something else (the basmalah, two ayahs) and is dropped.
// where the next ayah most likely began: the quietest tenth of a second around the expected end
function dip(samples, near){
  const step = 512, width = 1600;
  let best = near, score = Infinity;
  for (let at = Math.max(RATE / 2, near - RATE * 1.2); at <= Math.min(samples.length - width, near + RATE * .6); at += step){
    const from = Math.round(at), value = loudness(samples.subarray(from, from + width)) + 3 * Math.abs(from + width / 2 - near) / RATE;
    if (value < score){ score = value; best = from + width / 2; }
  }
  return Math.round(best);
}

export function takes({read, target, onVerdict, onState = () => {}, onLimit}){
  let kept = [], length = 0, voiced = false, quiet = 0, floor = null, asked = false, spoken = 0, short = 0, checking = 0, busy = Promise.resolve(), ayah = null;
  let probed = 0, probing = false, early = null;          // what a check made mid-ayah has already found
  const threshold = () => Math.max((floor ?? -60) + 12, -55);
  const clear = () => { kept = []; length = 0; voiced = false; asked = false; spoken = 0; short = 0; probed = 0; early = null; };
  function push(chunk){
    const now = target();
    if (!now) return clear();                     // deaf or muted: what came before is not part of the next try
    if (now.flat !== ayah){ if (ayah !== null) clear(); ayah = now.flat; }
    const level = loudness(chunk);
    // the room's own noise, followed slowly. A switched-off microphone gives exact silence, which is not the
    // room: taken for it, every later noise would count as speech and no pause would ever be heard
    if (level > -90) floor = Math.min(level, floor === null ? -50 : floor + .02);
    const loud = level > threshold();
    if (loud){ voiced = true; asked = false; quiet = 0; spoken += chunk.length / RATE; }
    else quiet += chunk.length / RATE;
    kept.push(chunk);
    length += chunk.length;
    // only the last moment of silence before speech is worth keeping; a minute is the most one take holds
    while (kept.length > 1 && length > RATE * (voiced ? 60 : .1)) length -= kept.shift().length;
    // every three words, what has been said so far is checked behind the reading; the last word heard is
    // left out, its end may not be in yet
    if (voiced && !probing && !checking && now.word === undefined && now.at >= probed + 3 && now.at <= now.count - 2){
      const upto = probed = now.at, so = new Float32Array(length);
      let filled = 0;
      for (const part of kept){ so.set(part, filled); filled += part.length; }
      probing = true;
      busy = busy.then(async () => {
        const take = await read(trim(so, threshold()), now.surah, now.ayah, 0, upto - 1, true);
        if (take.covered < .6 || take.covered > 1.3 || ayah !== now.flat) return;
        const {words, flags} = take.judge();
        const sure = flags.filter(flag => flag.word < upto - 1);
        if (sure.length && sure.length <= 4) early = {flat:now.flat, words, flags:sure};
      }).catch(error => log('failed', error.message)).finally(() => { probing = false; });
    }
    // the pause that ends a take: target() makes it long while the reader is still mid-ayah
    // a reader already into the next ayah gave no pause to wait for
    const joined = !!now.joined && !checking && spoken >= 1;
    if (!joined && (!voiced || asked || quiet < (now.pause ?? .7))) return;
    if (spoken < .25) return clear();             // a click or a cough, not a reading
    asked = true;
    checking++;
    const samples = new Float32Array(length);
    let at = 0;
    for (const part of kept){ samples.set(part, at); at += part.length; }
    const parts = kept.length;
    onState('checking');
    busy = busy.then(async () => {
      const asked = target();                      // the word asked for, when one is
      if (asked?.flat !== now.flat) return;
      if (!spend()) return onLimit?.();
      const hear = async audio => {
        const part = trim(audio, threshold());
        let take = await read(part, now.surah, now.ayah);
        // too short for the ayah: the reader may have said just the asked word. More than two wrong
        // sounds in it means it was something else.
        if (take.covered < .9 && asked.word !== undefined){
          const word = await read(part, now.surah, now.ayah, asked.word, asked.to);
          // joined on, ٱلَّذِينَ loses a third of its sounds
          if (word.covered >= (asked.wasl ? .6 : .8) && word.covered <= 1.5){
            const verdict = word.judge(false, asked.wasl);
            if (verdict.flags.length <= Math.max(2, (asked.to ?? asked.word) - asked.word + 1)) take = {covered:word.covered, alone:true, judge:() => verdict};
          }
        }
        log('take', now.surah + ':' + now.ayah, (part.length / RATE).toFixed(1) + 's', 'covered', take.covered.toFixed(2), 'heard', take.heard);
        return take;
      };
      // a mistake already found is shown as the ayah ends, while the whole of it is still being checked
      if (early?.flat === now.flat && !joined && now.pause <= .7){
        const found = early;
        clear();
        onVerdict(now.flat, {words:found.words, flags:found.flags});
        const take = await hear(samples);
        if (take.covered < .9 || take.covered > 1.2) return;
        const verdict = take.judge();
        if (verdict.flags.length <= Math.max(4, verdict.words * .6)) onVerdict(now.flat, {...verdict, more:true});
        return;
      }
      // after a try that was too short: what came since may be the whole ayah read again, so it goes first;
      // if it is not, this was one ayah with a breath in it
      let take = short ? await hear(samples.subarray(short)) : null;
      // the word on its own has had its own check of how much was said; the ayah's limits are not for it
      if (!take || !take.alone && (take.covered < .9 || take.covered > 1.2)) take = await hear(samples);
      if (target()?.flat !== now.flat) return;
      let end = samples.length;                    // where this ayah's audio stops
      for (let tries = 0; joined && !take.alone && take.covered > 1.1 && tries < 3; tries++){
        end = dip(samples, Math.round(end / take.covered));
        take = await hear(samples.subarray(0, end));
      }
      if (target()?.flat !== now.flat) return;
      if (!take.alone && take.covered < .9){ short = samples.length; onState('partial'); return; }   // a breath, so far
      if (!take.alone && take.covered > 1.2){ kept = kept.slice(parts); length = kept.reduce((n, p) => n + p.length, 0); voiced = false; spoken = 0; short = 0; onState('unjudged'); return; }
      const verdict = take.judge(joined);
      // most of the ayah wrong means the sound did not line up with it (a restart, other words), not that
      // every letter was misread: marking them all would tell the reader nothing true
      if (verdict.flags.length > Math.max(4, verdict.words * .6)){
        log('garbled', now.surah + ':' + now.ayah, verdict.flags.length, 'flags');
        clear();
        return onState('unjudged');
      }
      log('judged', now.surah + ':' + now.ayah, JSON.stringify(verdict));
      // a take cut out of running recitation leaves the start of the next ayah, with what came since
      const rest = joined ? [samples.slice(end), ...kept.slice(parts)] : [];
      clear();                                     // anything read since belongs to the next take
      onVerdict(now.flat, verdict);
      const next = target();
      if (rest.length && next && next.flat !== now.flat){
        kept = rest;
        length = rest.reduce((n, p) => n + p.length, 0);
        voiced = true;
        spoken = (samples.length - end) / RATE;
        ayah = next.flat;
      }
    }).catch(error => { log('failed', error.message); onState('unjudged'); }).finally(() => { checking--; });
  }
  return {push, done:() => busy};
}

/* Listens to the same microphone stream Tilawa hears. target() is the ayah awaited, or null. */
export function listenForJudgement({stream, target, onVerdict, onState, onReady, notice, onFail}){
  let stopped = false, context = null;
  const tr = text => window.t ? window.t(text) : text;
  (async () => {
    const quranlab = await open();
    if (stopped) return;
    context = new AudioContext({sampleRate:RATE});
    const url = URL.createObjectURL(new Blob([`registerProcessor('qtv-tap', class extends AudioWorkletProcessor {
      process([[channel]]){ if (channel) this.port.postMessage(channel.slice()); return true; } });`], {type:'text/javascript'}));
    try {
      await context.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    if (stopped) return;
    const cut = takes({read:async (samples, surah, ayah, only, last, early) => {
        const take = await read(quranlab, samples, surah, ayah, only, last);
        return early ? take : withHisn(take, samples, surah, ayah, only, last);   // the glance mid-ayah stays light
      }, target, onState:state => { if (!stopped) onState?.(state); },
      onVerdict:(flat, verdict) => { if (!stopped) onVerdict(flat, verdict); },
      onLimit:() => {                              // word checking carries on without it
        if (stopped) return;
        onState?.('listening');
        stop();
        notice(tr('بلغت حدّ ملاحظات التجويد لهذا اليوم'));
        onFail();
      }});
    const tap = new AudioWorkletNode(context, 'qtv-tap');
    let pending = [], size = 0;                     // the worklet hands over 8 ms at a time: judge 32 ms
    tap.port.onmessage = ({data}) => {
      pending.push(data);
      size += data.length;
      if (size < 512) return;
      const chunk = new Float32Array(size);
      let at = 0;
      for (const part of pending){ chunk.set(part, at); at += part.length; }
      pending = []; size = 0;
      cut.push(chunk);
    };
    context.createMediaStreamSource(stream).connect(tap);
    onReady?.();
  })().catch(error => {
    log('failed', error.code ?? '', error.message);
    if (stopped) return;
    stop();
    notice(tr('تعذّر تشغيل ملاحظات التجويد'));
    onFail();
  });
  // the second listener is fetched and started while the first ayah is being read
  if (stricter()) hisnModule().then(module => {
    let shown = false;
    return module.load(percent => { shown = true; if (!stopped) notice(tr('يتم تنزيل التدقيق الأدق') + ' ' + percent + '%'); })
      .then(() => { if (shown && !stopped) notice(tr('التدقيق الأدق يعمل الآن')); });
  }).catch(error => { log('strict failed', error.message); if (!stopped) notice(tr('تعذّر تشغيل التدقيق الأدق؛ يستمر التسميع دونه')); });
  function stop(){
    stopped = true;
    context?.close().catch(() => {});
    context = null;
  }
  return stop;
}
