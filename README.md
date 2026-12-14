# word-frequency-sprint

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Qolbyadha14/word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Qolbyadha14/word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Fastest top-10 word frequency entry for make.fun's Fastest Top-10 Word Frequency Sprint in Node bounty: reads lowercase ASCII text from `/input/<id>.in` and writes the ten most frequent words to `/output/<id>.out`, one `<word> <count>` per line, count descending then word ascending.

Method: `main.ts` is the one-line shim the bounty rules prescribe for keeping a `main.mjs`. The program reads the whole input once as bytes, scans it in a single pass, and counts words in a custom open-addressing hash table over the raw bytes (parallel `Int32Array`s for offset, length, count and hash; every hash hit is verified byte-for-byte, so hash collisions and very long words are counted correctly). No string is allocated per occurrence. The top ten are then selected by count, with ties at the cut-off resolved by byte comparison, so a huge tie group never needs decoding or sorting. Node.js standard library only, deterministic, no network.
