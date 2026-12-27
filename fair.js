// Decides how many characters of Free Write text earn speed.
// It catches common key mashing. It can't catch every kind of nonsense.
const LAUGH = /^(?:ha|he|hi){2,}h?$/;

function looksReal(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return word.length <= 12;                       // numbers, punctuation
  if (word.length > 20) return false;                     // no spaces
  if (LAUGH.test(w)) return true;
  if (/(asd|sdf|dfg|fgh|ghj|hjk|jkl|qwe|zxc|xcv|cvb)/.test(w)) return false;  // keys in a row
  if (/(.{2,4})\1\1/.test(w)) return false;               // same chunk three times
  if (w.length > 4 && !/[aeiouy]/.test(w)) return false;  // long word, no vowel
  if (/[^aeiouy]{6}/.test(w)) return false;
  if (w.length > 4 && /(qj|qz|jq|jx|zx|xz|vq|qk|fj|jf|kj)/.test(w)) return false;
  return true;
}

function countable(text) {
  let count = 0, previous = "", repeats = 0;
  // words and the gaps between them
  for (const part of text.replace(/\s{2,}/g, " ").replace(/(.)\1{3,}/g, "$1$1$1").split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) { count += 1; continue; }
    const word = part.toLowerCase();
    repeats = word === previous ? repeats + 1 : 0;
    previous = word;
    if (repeats < 2 && looksReal(part)) count += part.length; // "aste aste" is fine, "ami ami ami" isn't
    else count -= count > 0 ? 1 : 0;                      // its space doesn't count either
  }
  return count;
}
