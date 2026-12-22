// Recognition-independent tracking: the same positions can feed a future local model.
export function normalizeWord(word){
  // This Uthmani spelling omits the full alif that speech transcripts use.
  word = word.replace(/عَ?ـ?ٰلَم/gu, 'عالم');
  // a small alif sitting on a waw is read as the alif itself: ٱلصَّلَوٰةَ is الصلاة
  word = word.replace(/\u0648\u0670/g, 'ا');
  return word.normalize('NFKC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064a]/g, '');
}

// The print and speech engines disagree on alif and bare hamza (مَـٰلِكِ / مالك), so compare without them.
const skeleton = word => word.replace(/[اء]/g, '');

function skeletons(recognized){
  const words = recognized.map(normalizeWord).filter(Boolean);
  // the print joins the vocative: يَٰٓأَيُّهَا is heard as «يا أيها»
  for (let i = words.length - 2; i >= 0; i--) if (words[i] === 'يا') words.splice(i, 2, words[i] + words[i + 1]);
  return words.map(skeleton);
}

// Which of target[from..to] were never said: word-level longest common subsequence.
export function missedWords(target, recognized, from, to){
  const said = skeletons(recognized).slice(-3 * (to - from + 1) - 20);
  const want = target.slice(from, to + 1).map(word => skeleton(word.normalized));
  const best = Array.from({length:want.length + 1}, () => new Array(said.length + 1).fill(0));
  for (let i = want.length - 1; i >= 0; i--) for (let j = said.length - 1; j >= 0; j--)
    best[i][j] = want[i] === said[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const missed = [];
  for (let i = 0, j = 0; i < want.length; ){
    if (j < said.length && want[i] === said[j]){ i++; j++; }
    else if (j < said.length && best[i][j + 1] >= best[i + 1][j]) j++;
    else missed.push(from + i++);
  }
  return missed;
}

export function locateRecitation(target, recognized, cursor = null){
  // Exact multiword anchors are conservative: uncertainty holds position, never guesses a turn.
  const heard = skeletons(recognized).slice(-32);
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
