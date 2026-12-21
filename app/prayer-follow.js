// Recognition-independent tracking: the same positions can feed a future local model.
export function normalizeWord(word){
  // This Uthmani spelling omits the full alif that speech transcripts use.
  word = word.replace(/عَ?ـ?ٰلَم/gu, 'عالم');
  return word.normalize('NFKC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064a]/g, '');
}

export function locateRecitation(target, recognized, cursor = null){
  // Exact multiword anchors are conservative: uncertainty holds position, never guesses a turn.
  const heard = recognized.map(normalizeWord).filter(Boolean).slice(-32);
  if (heard.length < 3) return null;
  const lo = cursor === null ? 0 : Math.max(0, cursor - 16);
  const hi = cursor === null ? target.length : Math.min(target.length, cursor + 32);
  let longest = 2, ends = new Set();
  for (let t = lo; t < hi; t++){
    for (let h = 0; h < heard.length; h++){
      let n = 0;
      while (t + n < hi && h + n < heard.length &&
             target[t + n].normalized === heard[h + n]) n++;
      // A streaming transcript contains old words too; match only its newest completed phrase.
      if (h + n < heard.length) continue;
      if (n > longest){ longest = n; ends = new Set([t + n - 1]); }
      else if (n === longest && n >= 3) ends.add(t + n - 1);
    }
  }
  // Repeated Quran phrases need more context; choosing the closest can turn a page incorrectly.
  return ends.size === 1 ? [...ends][0] : null;
}
