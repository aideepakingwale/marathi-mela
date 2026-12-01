// Phonetic typing for Marathi: English letters in, Devanagari out ("deepak" → "दीपक").
// Works letter by letter, with no dictionary, so it is predictable:
//   capitals give the hard sounds    T ट  Th ठ  D ड  Dh ढ  N ण  L ळ  Sh ष
//   doubled or capital vowels are long   aa/A ा  ee/ii/I ी  oo/uu/U ू
//   x or ksh क्ष   dny ज्ञ   M ं (anusvara)   H ः   Ru ृ (as in कृष्ण)   O ॉ (as in कॉफी)
// Marathi spelling rules applied: a word-final i/u is written long (पोळी, तू), and n/m before
// another consonant becomes an anusvara (संक्रांत, चंदन), except before n, m, y, r, l, v or h (अन्न, जन्म, कन्या).
// Pure functions: no DOM, so they can be tested.

const HALANT = "्";

type Vowel = { independent: string; matra: string };
const VOWELS: Record<string, Vowel> = {
  a: { independent: "अ", matra: "" },
  aa: { independent: "आ", matra: "ा" },
  A: { independent: "आ", matra: "ा" },
  i: { independent: "इ", matra: "ि" },
  ii: { independent: "ई", matra: "ी" },
  ee: { independent: "ई", matra: "ी" },
  I: { independent: "ई", matra: "ी" },
  u: { independent: "उ", matra: "ु" },
  uu: { independent: "ऊ", matra: "ू" },
  oo: { independent: "ऊ", matra: "ू" },
  U: { independent: "ऊ", matra: "ू" },
  e: { independent: "ए", matra: "े" },
  E: { independent: "ॲ", matra: "ॅ" },
  ai: { independent: "ऐ", matra: "ै" },
  o: { independent: "ओ", matra: "ो" },
  O: { independent: "ऑ", matra: "ॉ" },
  au: { independent: "औ", matra: "ौ" },
  ou: { independent: "औ", matra: "ौ" },
  Ru: { independent: "ऋ", matra: "ृ" },
};

const CONSONANTS: Record<string, string> = {
  k: "क", kh: "ख", g: "ग", gh: "घ", c: "क", q: "क",
  ch: "च", chh: "छ", Ch: "छ", j: "ज", jh: "झ", z: "झ",
  T: "ट", Th: "ठ", D: "ड", Dh: "ढ", N: "ण",
  t: "त", th: "थ", d: "द", dh: "ध", n: "न",
  p: "प", ph: "फ", f: "फ", b: "ब", bh: "भ", m: "म",
  y: "य", r: "र", l: "ल", L: "ळ", v: "व", w: "व",
  sh: "श", S: "श", Sh: "ष", shh: "ष", s: "स", h: "ह",
  x: "क्ष", ksh: "क्ष", dny: "ज्ञ", jny: "ज्ञ",
};

const SIGNS: Record<string, string> = { M: "ं", H: "ः" };

// n/m followed by one of these stays a full letter; before any other consonant it becomes ं.
const NO_ANUSVARA_BEFORE = new Set(["न", "म", "य", "र", "ल", "व", "ह", "ण"]);

const KEYS = [...Object.keys(VOWELS), ...Object.keys(CONSONANTS), ...Object.keys(SIGNS)].sort((a, b) => b.length - a.length);

type Token = { kind: "vowel"; key: string } | { kind: "consonant"; key: string } | { kind: "sign"; key: string } | { kind: "other"; text: string };

function tokenize(word: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < word.length) {
    let found: string | undefined = KEYS.find((k) => word.startsWith(k, i));
    // Capitals with no special meaning (K, P, B…) read as lower case.
    if (!found) {
      const lower = word[i].toLowerCase();
      if (lower !== word[i]) found = KEYS.find((k) => k.length === 1 && k === lower);
      if (found) {
        out.push(VOWELS[found] ? { kind: "vowel", key: found } : CONSONANTS[found] ? { kind: "consonant", key: found } : { kind: "sign", key: found });
        i += 1;
        continue;
      }
    }
    if (!found) {
      out.push({ kind: "other", text: word[i] });
      i += 1;
      continue;
    }
    out.push(VOWELS[found] ? { kind: "vowel", key: found } : CONSONANTS[found] ? { kind: "consonant", key: found } : { kind: "sign", key: found });
    i += found.length;
  }
  return out;
}

/** Converts one word typed in English letters. Characters it doesn't know are kept as they are. */
export function transliterateWord(word: string): string {
  const tokens = tokenize(word);
  let out = "";
  let pending = false; // last letter was a consonant still waiting for its vowel
  tokens.forEach((t, idx) => {
    if (t.kind === "consonant") {
      const letter = CONSONANTS[t.key];
      if (pending) {
        const prev = tokens[idx - 1];
        if (prev?.kind === "consonant" && (prev.key === "n" || prev.key === "m") && !NO_ANUSVARA_BEFORE.has(letter)) {
          out = out.slice(0, -1) + "ं"; // पंच, संत, चंदन
        } else out += HALANT;
      }
      out += letter;
      pending = true;
      return;
    }
    if (t.kind === "vowel") {
      const isLast = idx === tokens.length - 1;
      let key = t.key;
      // Marathi writes a word-final i/u long: पोळी, कधी, तू, आई.
      if (isLast && tokens.length > 1 && (key === "i" || key === "u")) key = key === "i" ? "ii" : "uu";
      out += pending ? VOWELS[key].matra : VOWELS[key].independent;
      pending = false;
      return;
    }
    if (t.kind === "sign") {
      out += SIGNS[t.key];
      pending = false;
      return;
    }
    out += t.text;
    pending = false;
  });
  return out;
}

/** Converts all English-letter words in a piece of text, leaving everything else untouched. */
export function transliterate(text: string): string {
  return text.replace(/[A-Za-z]+/g, (w) => transliterateWord(w));
}

/**
 * Up to three spellings to choose from, best guess first.
 * - A capital at the start of a name ("Deepak") is read as lower case: दीपक, not डीपक.
 * - The exact-case reading is offered too, for words that really start with ट, ड, ण, ळ or ष.
 * - A variant with ण and ळ for n and l, which Marathi uses far more than Hindi: पाणी, पोळी.
 */
export function suggestions(word: string): string[] {
  const titleCase = /^[A-Z][a-z]+$/.test(word);
  const base = titleCase ? word[0].toLowerCase() + word.slice(1) : word;
  const list = [transliterateWord(base), transliterateWord(word)];
  if (/[nl]/.test(base)) list.push(transliterateWord(base.replace(/n/g, "N").replace(/l/g, "L")));
  return [...new Set(list)].slice(0, 3);
}
