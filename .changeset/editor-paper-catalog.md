---
'@weasel-js/editor': minor
---

The editor has a paper catalog: Letter, Legal, Tabloid, A4 and A3, each either way up.

`PAPERS` lists them portrait at 96 per inch under keys a saved document can carry (`letter`, `legal`, `tabloid`, `a4`, `a3`), and `DEFAULT_PAPER` is `letter`. `papersFor(keys)` takes the subset an app offers, in its order. `paperSize(key, orientation?)` gives a paper's size; `paperSetupOf(size, papers?)` reads a size back as `{ paper, orientation, width, height }`, with `paper: 'custom'` for any other size; `paperKeyOf(size, papers?)` answers only a portrait match, for a document that stores the key alone. `paperOptions(papers?)` and `CUSTOM_PAPER` feed a select; `orientationOf` and `withOrientation` turn any size.

<!-- entry: rank=5 new api -->
