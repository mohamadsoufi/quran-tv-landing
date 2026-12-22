// Recognition-independent tracking: the same positions can feed a future local model.
export function normalizeWord(word){
  // This Uthmani spelling omits the full alif that speech transcripts use.
  word = word.replace(/عَ?ـ?ٰلَم/gu, 'عالم');
  // a small alif sitting on a waw is read as the alif itself: ٱلصَّلَوٰةَ is الصلاة
  word = word.replace(/\u0648\u0670/g, 'ا');
  // الليل is printed with one lam (ٱلَّيۡل)
  word = word.replace(/\u0671\u0644(?=[\u064e\u0651]{2}\u064a\u06e1\u0644)/g, 'الل');
  // and inside a word on ى: أَدْرَىٰكَ is أدراك
  word = word.replace(/\u0649\u0670(?=\p{M}*[\u0621-\u064a])/gu, 'ا');
  return word.normalize('NFKC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064a]/g, '');
}

// The print and speech engines disagree on alif and bare hamza (مَـٰلِكِ / مالك), so compare without them.
const skeleton = word => word.replace(/[اء]/g, '').replace(/ة/g, 'ه');

// Tajweed changes what is heard: a word ending without a vowel, or in tanween, runs into the next, and
// its last letter may turn into the next one's or vanish. «مِّن لَّدُنۡهُ» comes back as «ملدنه»,
// «بَأۡسٗا شَدِيدٗا» as «باسنشديدا», «قَد تَّبَيَّنَ» as «قتبين». These are split back into the printed words.
const tanween = word => /([\u064b-\u064d\u0656\u0657\u065e\u08f0-\u08f2]|[\u064e-\u0650][\u06e2\u06ed])[^\u0621-\u064a]*[اى]?[^\u0621-\u064a]*$/.test(word.text);
// the last letter carries no vowel, and is a consonant
const still = word => /(?![اوىية])[\u0621-\u064a][^\u0621-\u064a\u064b-\u0650]*$/.test(word.text);
// the letters that swallow the one before them, besides a letter meeting itself
const TAKEN_BY = {ب:'م', ت:'دط', ث:'ذ', د:'ت', ذ:'ظ', ط:'ت', ق:'ك', ل:'ر'};

// how the first of two words may sound as it runs into the second (none at the end of the target)
function sounds(word, next, form){
  if (!word.text) return [];
  const bases = [form(word.normalized)];
  if (word.normalized.endsWith('ة')) bases.push(bases[0].slice(0, -1) + 'ت');   // carried on, ة is a ت
  if (tanween(word) && /ى[^\u0621-\u064a]*$/.test(word.text)) bases.push(bases[0].slice(0, -1));   // هُدٗى is «هدن»
  const c = next && form(next.normalized)[0];
  return bases.flatMap(a => {
    const nunned = tanween(word) ? a + 'ن' : a;
    if (c && nunned.endsWith('ن')){
      const stem = nunned.slice(0, -1), turned = /[لرموين]/.test(c) ? c : c === 'ب' ? 'م' : null;
      return turned ? [a, nunned, stem, stem + turned] : [a, nunned];
    }
    const last = a.slice(-1);
    return c && (last === c || TAKEN_BY[last]?.includes(c)) ? [a, a.slice(0, -1)] : [a, nunned];
  });
}

// every way the target's words may be heard differently, with the printed words each stands for
function heardAs(target, form){
  const splits = new Map(), alone = new Set(target.map(word => form(word.normalized)));
  const add = (heard, printed) => { if (heard && !alone.has(heard)) splits.set(heard, printed); };
  const runsOn = word => tanween(word) || still(word) || word.normalized.endsWith('ة');
  function join(i, heard, printed){
    const word = target[i], next = target[i + 1];
    if (!next || printed.length > 1 || !runsOn(word)) return;
    const a = form(word.normalized), b = form(next.normalized);
    for (const sound of new Set(sounds(word, next, form))){
      add(heard + sound + b, [...printed, a, b]);
      join(i + 1, heard + sound, [...printed, a]);      // up to three words in one breath
    }
  }
  target.forEach((word, i) => {
    join(i, '', []);
    if (runsOn(word)) for (const sound of sounds(word, target[i + 1], form)) add(sound, [form(word.normalized)]);
  });
  return splits;
}

function skeletons(recognized, target){
  const words = recognized.map(normalizeWord).filter(Boolean);
  // the print joins the vocative: يَٰٓأَيُّهَا is heard as «يا أيها»
  for (let i = words.length - 2; i >= 0; i--) if (words[i] === 'يا') words.splice(i, 2, words[i] + words[i + 1]);
  // whole words first: «ألا» is «أن لا», which the alif-less comparison below cannot tell from «لا»
  const stopped = word => word.replace(/ة/g, 'ه');
  const whole = heardAs(target, stopped), loose = heardAs(target, skeleton);
  return words.flatMap(word => whole.get(stopped(word)) || word)
    .map(skeleton).flatMap(word => loose.get(word) || word);
}

// Where `word` is first found in `text` with at most `slips` letters wrong, extra or missing:
// the position just after it, or -1.
function found(word, text, slips){
  let row = Array.from({length:word.length + 1}, (_, i) => i), end = -1, best = slips + 1;
  for (let j = 1; j <= text.length; j++){
    const next = [0];
    for (let i = 1; i <= word.length; i++)
      next[i] = Math.min(row[i] + 1, next[i - 1] + 1, row[i - 1] + (word[i - 1] === text[j - 1] ? 0 : 1));
    row = next;
    if (row[word.length] < best){ best = row[word.length]; end = j; }
  }
  return end;
}

// Which of target[from..to] were never said. Whole words are matched first. Between two matched words
// speech recognition may have cut or joined the rest, so each is then looked for as a run of letters,
// spaces ignored; only a long word may have one letter wrong.
export function missedWords(target, recognized, from, to){
  const said = skeletons(recognized, target).slice(-3 * (to - from + 1) - 20);
  const want = target.slice(from, to + 1).map(word => skeleton(word.normalized));
  const best = Array.from({length:want.length + 1}, () => new Array(said.length + 1).fill(0));
  for (let i = want.length - 1; i >= 0; i--) for (let j = said.length - 1; j >= 0; j--)
    best[i][j] = want[i] === said[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const anchors = [];
  for (let i = 0, j = 0; i < want.length && j < said.length; ){
    if (want[i] === said[j]) anchors.push([i++, j++]);
    else if (best[i][j + 1] >= best[i + 1][j]) j++;
    else i++;
  }
  const missed = [];
  let i = 0, j = 0;
  for (const [nextWord, nextSaid] of [...anchors, [want.length, said.length]]){
    let heard = said.slice(j, nextSaid).join('');
    for (; i < nextWord; i++){
      const word = want[i];
      let end = found(word, heard, word.length >= 5 ? 1 : 0);
      // run into the next word, tajweed may have changed or swallowed its last letter
      const next = target[from + i + 1];
      if (end < 0 && next) for (const sound of sounds(target[from + i], next, skeleton)){
        const at = sound && found(sound + skeleton(next.normalized).slice(0, 2), heard, 0);
        if (at > 0){ end = at - 2; break; }
      }
      if (end < 0) missed.push(from + i);
      else heard = heard.slice(end);
    }
    i = nextWord + 1; j = nextSaid + 1;
  }
  return missed;
}

export function locateRecitation(target, recognized, cursor = null){
  // Exact multiword anchors are conservative: uncertainty holds position, never guesses a turn.
  const heard = skeletons(recognized, target).slice(-32);
  if (heard.length < 3) return null;
  const lo = cursor === null ? 0 : Math.max(0, cursor - 16);
  const hi = cursor === null ? target.length : Math.min(target.length, cursor + 32);
  let longest = 2, ends = new Set();
  for (let t = lo; t < hi; t++){
    for (let h = 0; h < heard.length; h++){
      let n = 0;
      while (t + n < hi && h + n < heard.length &&
             skeleton(target[t + n].normalized) === heard[h + n]) n++;
      // A streaming transcript contains old words too; match only its newest completed phrase.
      if (h + n < heard.length) continue;
      if (n > longest){ longest = n; ends = new Set([t + n - 1]); }
      else if (n === longest && n >= 3) ends.add(t + n - 1);
    }
  }
  // Repeated Quran phrases need more context; choosing the closest can turn a page incorrectly.
  return ends.size === 1 ? [...ends][0] : null;
}
