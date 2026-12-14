// Fastest Top-10 Word Frequency Sprint — make.fun entry (Node 22, stdlib only).
// main.ts is the one-line shim the bounty rules prescribe for keeping a
// main.mjs; all the work lives here.
//
// Method: read the whole input once as bytes, scan it in a single pass with
// an inner loop over each word's letters, and count words in a custom
// open-addressing hash table over the raw bytes. The table stores, per
// distinct word, its first offset, length, count and a djb2-xor hash of its
// bytes in parallel Int32Arrays. A hash hit is always verified by comparing
// the actual bytes, so words that collide under the hash (or under any other
// 32-bit hash) are still counted separately, and words of any length work.
// No string is allocated per occurrence; only the winning words are decoded.
//
// Selection: one pass over the distinct slots finds the 10th-highest count,
// a second pass splits words above that count from those tied at it. The
// tied group contributes its lexicographically smallest words, chosen by
// byte comparison against the current worst kept word — so a huge tie group
// (tens of thousands of words at the same count) costs one short compare per
// candidate instead of decoding and sorting every tied word.
//
// Deterministic: no network, no random, no clock. Reads /input/<id>.in (the
// only file there) and writes /output/<id>.out, one '<word> <count>' per
// line, count descending then word ascending; fewer than ten distinct words
// are all written.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in')) || '';
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Hash table sized for the largest distinct-word count the tests can hold
// (tens of thousands) at a low load factor, shrunk for tiny inputs so their
// allocation stays negligible; it doubles if ever pushed past half full, so
// correctness never depends on the initial size.
let size = 1 << 18;
while (size > 4096 && size / 2 >= n / 3) size >>= 1;
let mask = size - 1;
let offs = new Int32Array(size); // first offset + 1; 0 = empty slot
let lens = new Int32Array(size);
let cnts = new Int32Array(size);
let hashes = new Int32Array(size);
let distinct = [];

let i = 0;
while (i < n) {
  let c = buf[i];
  while (c < 97 || c > 122) {
    i++;
    if (i >= n) break;
    c = buf[i];
  }
  if (i >= n) break;
  const st = i;
  let h = 5381;
  while (i < n) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    h = (Math.imul(h, 33) ^ c) | 0;
    i++;
  }
  const len = i - st;
  let idx = (h ^ (h >>> 16)) & mask;
  for (;;) {
    const o = offs[idx];
    if (o === 0) {
      offs[idx] = st + 1;
      lens[idx] = len;
      cnts[idx] = 1;
      hashes[idx] = h;
      distinct.push(idx);
      if (distinct.length * 2 > size) {
        // Rare safeguard: rehash into a table twice the size.
        const oO = offs, oL = lens, oC = cnts, oH = hashes, oD = distinct;
        size <<= 1;
        mask = size - 1;
        offs = new Int32Array(size);
        lens = new Int32Array(size);
        cnts = new Int32Array(size);
        hashes = new Int32Array(size);
        distinct = [];
        for (let k = 0; k < oD.length; k++) {
          const oi = oD[k], hh = oH[oi];
          let ni = (hh ^ (hh >>> 16)) & mask;
          while (offs[ni] !== 0) ni = (ni + 1) & mask;
          offs[ni] = oO[oi];
          lens[ni] = oL[oi];
          cnts[ni] = oC[oi];
          hashes[ni] = hh;
          distinct.push(ni);
        }
      }
      break;
    }
    if (hashes[idx] === h && lens[idx] === len) {
      const oo = o - 1;
      let eq = true;
      for (let j = 0; j < len; j++) {
        if (buf[oo + j] !== buf[st + j]) { eq = false; break; }
      }
      if (eq) { cnts[idx]++; break; }
    }
    idx = (idx + 1) & mask;
  }
}

function word(idx) {
  return buf.toString('latin1', offs[idx] - 1, offs[idx] - 1 + lens[idx]);
}

// Byte-wise lexicographic compare of two table slots; a word that begins
// another comes first. Inlined at both call sites in the tie selection.
let out = '';
if (distinct.length <= 10) {
  const all = distinct.map((idx) => [word(idx), cnts[idx]]);
  all.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  for (const e of all) out += e[0] + ' ' + e[1] + '\n';
} else {
  // The ten largest counts, descending; top[9] is the cut-off count.
  const top = [];
  for (let k = 0; k < distinct.length; k++) {
    const c = cnts[distinct[k]];
    if (top.length < 10 || c > top[9]) {
      let j = Math.min(top.length, 9);
      top[j] = c;
      while (j > 0 && top[j - 1] < c) { top[j] = top[j - 1]; j--; }
      top[j] = c;
      if (top.length > 10) top.length = 10;
    }
  }
  const cut = top[9];
  const greater = [];
  const tied = [];
  for (let k = 0; k < distinct.length; k++) {
    const idx = distinct[k], c = cnts[idx];
    if (c > cut) greater.push(idx);
    else if (c === cut) tied.push(idx);
  }
  const head = greater.map((idx) => [word(idx), cnts[idx]]);
  head.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  for (const e of head) out += e[0] + ' ' + e[1] + '\n';

  // Lexicographically smallest `need` of the tied group, kept sorted.
  const need = 10 - greater.length;
  const kept = [];
  for (let k = 0; k < tied.length; k++) {
    const idx = tied[k];
    if (kept.length === need) {
      const a = idx, b = kept[need - 1];
      const oa = offs[a] - 1, ob = offs[b] - 1, la = lens[a], lb = lens[b];
      const m = la < lb ? la : lb;
      let d = 0;
      for (let j = 0; j < m; j++) { d = buf[oa + j] - buf[ob + j]; if (d !== 0) break; }
      if (d === 0) d = la - lb;
      if (d >= 0) continue;
    }
    let j = Math.min(kept.length, need - 1);
    kept[j] = idx;
    while (j > 0) {
      const a = kept[j], b = kept[j - 1];
      const oa = offs[a] - 1, ob = offs[b] - 1, la = lens[a], lb = lens[b];
      const m = la < lb ? la : lb;
      let d = 0;
      for (let q = 0; q < m; q++) { d = buf[oa + q] - buf[ob + q]; if (d !== 0) break; }
      if (d === 0) d = la - lb;
      if (d >= 0) break;
      kept[j] = b;
      kept[j - 1] = a;
      j--;
    }
    if (kept.length > need) kept.length = need;
  }
  for (const idx of kept) out += word(idx) + ' ' + cut + '\n';
}

const outPath = outDir + '/' + name.slice(0, -3) + '.out';
try {
  writeFileSync(outPath, out);
} catch {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, out);
}
