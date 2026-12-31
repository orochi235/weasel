---
packages: [text-shaping, bidi, text]
---

# 7.4 Shaping and direction

Two engines change where text's glyphs go, and `@weasel-js/text` depends on neither. **Shaping** turns a run's
characters into the glyphs a face draws for them in context: Arabic joining forms, Indic conjuncts and vowel signs
drawn before their consonant, Thai and Khmer mark stacking, ligatures, and a face's own small capitals.
**Bidi**, the Unicode Bidirectional Algorithm (UAX #9), decides which way each stretch of a paragraph reads and
puts a line's characters in visual order. Text declares the contract for each and finds the engine a host
registers, so an app that sets only Latin text never downloads HarfBuzz or the Unicode tables.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/text-shaping` | `loadShaper`, and the types `TextShaper`, `ShapedGlyph`, and `ShapingContext`. | `harfbuzzjs` 1.6.4 and `@weasel-js/bidi` as dependencies. Importing it loads nothing; `loadShaper` fetches HarfBuzz's WebAssembly, about 450 kB. |
| `@weasel-js/bidi` | The algorithm, its character data, and `bidi`, the engine object. | No dependencies. |
| `@weasel-js/text` | The seams: `registerShaper`, `registerBidi`, the warnings, `paragraphDirection`, and the contract types. | `@weasel-js/font` as a peer, which supplies the font bytes a shaper reads. |
| `@weasel-js/text/test-seams` | `_resetShapingWarningForTests` and `_resetBidiWarningForTests`, which re-arm the once-per-process warnings. | As above. |

Nothing here needs React.

A run's `lang` and the style's `direction` are fields of [§7.1](01-runs-and-styles.md), which also owns small caps.
Line breaking, cell order, and painting a shaped cluster are [§7.2](02-layout-and-paint.md). The font file a
shaper reads is registered with `registerFontOutlines` ([§7.3](03-fonts.md#faces-from-files)). Carets and
selection across mixed direction are [§7.5](05-editing-text-in-the-dom.md), the text node
[§6.10](../06-editing/10-text-on-a-canvas.md), and the general register-a-host pattern
[§2.3](../02-foundations/03-registries.md).

```ts
import { loadShaper } from '@weasel-js/text-shaping';
import { bidi } from '@weasel-js/bidi';
import { registerBidi, registerShaper } from '@weasel-js/text';

registerBidi(bidi);
registerShaper(await loadShaper());   // once, at startup, before text is laid out
```

## What each engine needs

| Registered | Latin, Greek, Cyrillic, CJK | Hebrew, Divehi, and other right-to-left scripts that do not join | Arabic, the Indic scripts, Thai, Khmer, and the rest that join, reorder, or stack |
|---|---|---|---|
| Neither | Correct: each code point is its own glyph, pairs are kerned. | Logical order, so reversed on screen. Warns once. | Unjoined, and right-to-left text reversed. Warns once for each. |
| Bidi only | Correct. | Correct. | Visual order, letters unjoined. Warns once that no shaper is registered. |
| Shaper only | Correct, and a face's `smcp` small capitals draw. | Logical order. Warns once. | Joined, but right-to-left text sits in logical order. Warns once. |
| Both | Correct. | Correct. | Correct, where the face's font file is registered. |

Shaping reaches only text whose face has TrueType or OpenType bytes behind it:

- **A face registered with `registerFontOutlines` alone** is shaped from that file.
- **A baked atlas or canvas face** is shaped when the same family and exact variant is also registered with
  `registerFontOutlines`. The atlas must be cut from that file, or its advances disagree with the shaper's. A
  cluster the shaping left as its code point's own glyph at the pen still draws from the atlas, at the advance the
  shaper gave it; the rest (a conjunct, a joining form, a placed mark) draws from the shaper's glyphs.
- **Not shaped**: a face with no outline registration, a named instance of a variable font with `CFF2` outlines, a face whose
  `OutlineParser` supplies no `embedding()`, and a face whose load failed (a WOFF2 file fails to load at all).
  These lay out unshaped, and no warning says so: the missing-shaper warning fires only when no shaper is
  registered.
- **Asking starts the load.** On an atlas or canvas face the outline face starts loading the first time layout
  asks for it; until it lands the run lays out unshaped, and lays out again when the face moves
  `faceGeneration()`.

Each resolved run is shaped on its own, with the letters it joins in the runs on either side as context: a word whose
letters differ in color, size, or face still joins, and no glyph spans two runs. A ligature therefore does not form
across a run boundary (a lam and an alef in two runs are drawn as two joined letters), and a mark that opens a run is
not placed on the letter before it.

## Shaping

### `loadShaper`

`loadShaper()` resolves with a `TextShaper` over HarfBuzz. It loads once per process: every call answers the same
promise. A load that fails rejects, and the next call tries again.

Where the WebAssembly comes from:

| Runtime | Source |
|---|---|
| Node (`process.versions.node` set, and `process.type` not `'renderer'`) | harfbuzzjs's own copy, `import.meta.resolve('harfbuzzjs/dist/harfbuzz.wasm')`. |
| Anything else, an Electron renderer included | The URL of `harfbuzzjs/dist/harfbuzz.wasm?url`. Vite resolves it from source and emits the file as an asset in a production build. The package build rewrites it (`wasmUrlPlugin` in `wasmUrl.esbuild.ts`) to `new URL('./harfbuzz.wasm', import.meta.url)`, the copy shipped as `dist/harfbuzz.wasm`. |

HarfBuzz's JavaScript is vendored under `src/vendor/harfbuzzjs/` (`index.js`, `harfbuzz.js`, their `.d.ts`, and
`LICENSE`), because the published module instantiates with a top-level `await`. No top-level `await` reaches a
bundle, so any target esbuild accepts works, ES2020 included.

### `TextShaper`

The contract is declared twice and matches structurally: in `@weasel-js/text` (`shaperSeam.ts`), which takes any
engine, and in `@weasel-js/text-shaping`, which implements it. `face` is a font file's bytes, an sfnt (TrueType or
OpenType, not WOFF). Pass the same `ArrayBuffer` for the same face every time: the parsed face is held in a
`WeakMap` keyed on it.

| Method | Answers |
|---|---|
| `shape(face, text, features?, language?, context?)` | `readonly ShapedGlyph[]` in logical order: clusters by ascending `cluster`, and one cluster's glyphs in the order they are drawn, left to right. The array is shared with later calls asking the same; never mutate it. |
| `glyphD(face, gid, dx = 0, dy = 0)` | Em-space SVG path data for glyph `gid`, moved by `(dx, dy)` ems, y down, origin the pen on the baseline; `null` for a glyph with no contours. |
| `hasFeature(face, tag)` | Whether the face lists OpenType feature `tag` (`'smcp'`, `'liga'`) in its `GSUB` or `GPOS` table. |

| `ShapedGlyph` field | Meaning |
|---|---|
| `gid` | Glyph index in the face. 0 is `.notdef`: the face has no glyph for the cluster. |
| `cluster` | UTF-16 offset in the shaped text where its cluster starts. A cluster is the smallest stretch of text and glyphs that map onto each other; a ligature's holds every character it joined. |
| `advance` | How far the pen moves past it, in ems. |
| `dx`, `dy` | Where it is drawn from the pen, in ems, y down. |
| `rtl` | Whether its piece of the text was shaped right to left, in which case HarfBuzz already drew a mirrored character (a bracket) as its mirror. |

Rules for `shape`:

- **`features`** is one OpenType feature setting per entry, in HarfBuzz's string syntax: a tag (`'smcp'`) turns it
  on, a setting (`'liga=0'`) sets it. An entry that is not ASCII or does not parse throws an `Error` naming it,
  even when the same call was answered before. Absent is `[]`: HarfBuzz's default features for the script and
  direction, which is where joining, conjuncts, mark placement, and ligatures come from.
- **`language`** is a BCP 47 tag (`'sr'`, `'ur'`) selecting the face's forms for that language: Serbian Cyrillic
  italics, Urdu digits. `''` and absent mean the face's default forms. A tag holding anything outside ASCII throws.
- **`context`** is a `ShapingContext`, `{ before?, after? }`: the text around `text`, for a stretch cut out of a longer
  one. A letter at either end takes the form that joins it to its neighbor there. The context adds no glyph, and
  `cluster` and a feature's range (`'smcp[0:1]'`) still count from the start of `text`. The nearest 5 characters on
  each side are read. Layout passes only a letter that joins across a run boundary, so Latin text is shaped without
  one.
- **Script pieces.** HarfBuzz shapes one script in one direction at a time, so the text is cut where its Unicode
  script changes and each piece is shaped with the rest of the text as context. Following UAX #24, a character
  every script shares (space, digits, punctuation, a combining mark: Common, Inherited, or Unknown) stays in the
  piece before it, or the one after when it opens the text. A closing bracket takes the script its opening
  bracket was in, so the `)` of `abc (שלום) def` goes with the Latin; 64 open brackets are remembered, deeper
  nesting forgets the outermost. A piece reads right to left when the first of its script's letters with a
  strong `Bidi_Class` is `R` or `AL`, and a script keeps the direction it first showed for the rest of the text.
- **Script names** cover Unicode 17. Which script a character is in is the runtime's `\p{Script=…}`; a script
  the runtime does not know yet is skipped, and its characters join their neighbors' piece.
- **Each piece** is shaped with its direction and language set, HarfBuzz guessing the script, at cluster level
  `MONOTONE_CHARACTERS`, so a mark keeps a cluster of its own rather than merging into its base's. A
  right-to-left piece comes back from HarfBuzz in visual order and is reversed cluster by cluster into logical
  order.
- **Caches.** A face holds 512 shapings and 256 parsed feature settings, each dropped all at once when full.

`glyphD` writes coordinates to 5 decimal places and never in exponent notation, which a path tokenizer would
read as a command. A non-finite `dx` or `dy` throws a `RangeError`.

### Shaping inside a layout

`layoutRuns` takes `opts.shaper`, else the registered one ([§7.2](02-layout-and-paint.md#layout)), and shapes
each run with its `fontFeatures` and `lang`, and the letters it joins across its boundaries. Layout keeps one entry per code point, which carets, wrapping, and
bidi index, and lays the shaper's clusters over them:

- **The code point opening a cluster** draws all of its glyphs, set from its pen. The other code points of the
  cluster draw nothing.
- **A cluster spanning several grapheme clusters** (a ligature of two letters) splits its advance evenly across
  them, so a caret can stop inside it. Each grapheme's first code point takes a share and the rest take none.
- **Right to left**, the opening code point is drawn rightmost, so its glyphs shift left by the other shares.
- **A cluster holding `.notdef`** is left unshaped, so its code points go down the font fallback ladder
  ([§7.3](03-fonts.md#glyph-tiers)) rather than drawing the face's box.
- **On an atlas or canvas face**, a cluster of one code point drawn as that code point's own glyph at the pen
  (the same glyph index, no offset) is drawn by the atlas, its `PlacedGlyph.shaped` null, and moves the pen by the
  shaper's advance.
- **Kerning between two glyphs of one shaping** is in their advances, a space's included, so the pair table is not
  added. It still applies across a run boundary and beside a code point the shaping left out.

What a shaped code point carries is a `ShapedCluster`, on `PlacedGlyph.shaped`:

| `ShapedCluster` field | Meaning |
|---|---|
| `d` | Em-space outline of every glyph in the cluster at its place, or `null` when none has contours. |
| `key` | Names `d` among one face's glyphs, for caching what is built from it. |
| `glyphs` | `{ gid, x, y, advance }` per glyph, in ems from the pen, y down. A mark set over its base has no advance. |
| `rtl` | Whether it was shaped right to left. |
| `text` | The text the glyphs stand for, in logical order: what a reader copies or searches for. Empty on a code point another one draws. |

**Small caps.** A run with `fontVariantCaps: 'small-caps'`, set in a face the shaper finds `smcp` in, is
laid out with `fontFeatures: ['smcp']` and draws the face's own small capitals; any other face synthesizes them
([§7.1](01-runs-and-styles.md#case-transforms-and-small-caps)). `resolveRuns` makes that choice, with the
registered shaper unless it is handed one, so a layout given its own `opts.shaper` passes `resolveRuns` the same.

## Bidi

### The algorithm

`@weasel-js/bidi` is plain data in and out: code points and a direction go in, embedding levels and a visual order
come out. It splits at the one place UAX #9 does: `analyze` is per **paragraph**, `reorder` per **line**, because
rule L1 resets trailing whitespace against the end of a line. A caller analyzes, wraps, then reorders each line
against the one analysis.

| Function | Answers |
|---|---|
| `analyze(codePoints, direction = 'auto')` | A `BidiAnalysis` for one paragraph: rules P2 through I2. `'auto'` is P2 and P3's first-strong rule. |
| `reorder(analysis, start, end)` | `ReorderedLine` for `[start, end)` of the code points `analyze` was given: rules L1 and L2. Throws a `RangeError` unless both are integers with `0 <= start <= end <=` the paragraph's length. |
| `paragraphLevel(analysis)` | `0` (left to right) or `1` (right to left): what `'auto'` decided. |
| `resolveLevels(classes, direction = 'auto', codePoints?)` | A `BidiResult` from `Bidi_Class` values alone. `codePoints` feeds only N0's bracket pairing; omitted, brackets are not paired and nothing else changes. |
| `reorderLine(original, resolved, start, end)` | `reorder` given its parts. `original` must be the classes before analysis, since L1 is defined against them. |

`BidiDirection` is `'ltr' | 'rtl' | 'auto'`.

| Shape | Fields |
|---|---|
| `BidiResult` | `levels` (`Uint8Array`, embedding level per code point), `classes` (`BidiClass[]` after the W and N rules), `removed` (`boolean[]`, true where X9 drops the character: an embedding, override, or pop code, or `BN`), `paragraphLevel` (`0 | 1`). Every array stays index-aligned with the input. |
| `BidiAnalysis` | `BidiResult` plus `original`, each code point's `Bidi_Class` before any rule rewrote it. |
| `ReorderedLine` | `order`: indices into the paragraph, in visual order left to right, with the characters X9 removed left out. `levels`: an `Int16Array`, the level after L1 of the character at index `i` at `levels[i - start]`, `-1` where X9 removed it. |

**What it implements.** P2 and P3, skipping the contents of an isolate, so a Latin word quoted inside a Hebrew
paragraph cannot flip it; an unmatched isolate initiator swallows the rest, and a paragraph with no strong
character reads at 0. X1 through X10, with levels capped at 125 (BD2) and overflow counted separately for
isolates and embeddings. W1 through W7, N0 with BD16 bracket pairing (a stack of 63; overflow abandons N0 for
the sequence; canonically equivalent brackets pair, so U+2329 matches U+3009), N1, N2, I1, and I2, each over one
isolating run sequence. L1 and L2 per line, L1 resetting segment and paragraph separators, the whitespace and
isolate formatting before them, and trailing whitespace to the paragraph level. L4 is the lookup `mirrorOf`,
applied by the caller at paint time.

**What it leaves out.** P1: `analyze` takes one paragraph, and the caller splits text at paragraph separators
(text's layout does, below). L3, the reordering of combining marks. The higher-level protocols HL1 through HL6.

The package's tests run every case of Unicode's `BidiTest.txt` and `BidiCharacterTest.txt`.

### Character data

The tables are generated from the Unicode Character Database by `packages/bidi/scripts/gen-bidi-tables.mjs`
(`npm run gen:bidi-tables`) into `tables.ts`, which is never edited by hand.

| Name | Answers |
|---|---|
| `UNICODE_VERSION` | The release the tables were built from: `'16.0.0'`. |
| `bidiClassOf(cp)` | The `BidiClass`. An unassigned code point takes the default its range declares (`R` or `AL` in right-to-left blocks, `ET` in Currency Symbols, `BN` for noncharacters and default-ignorables, `L` elsewhere); a value that is not an integer in 0 to 0x10FFFF is `L`. |
| `pairedBracket(cp)` | `PairedBracket`, `{ pair, kind }` with `kind` `'open'` or `'close'` and `pair` the other half, or `null`. |
| `canonicalBracket(cp)` | U+3008 and U+3009 as U+2329 and U+232A, the one canonical equivalence among brackets; anything else unchanged. |
| `mirrorOf(cp)` | The `Bidi_Mirroring_Glyph`, or `null`. A hint for choosing a glyph, not a character transformation; a face's own `rtlm` feature supersedes it. |

`BidiClass` is the 23 values of `Bidi_Class`: strong `L`, `R`, `AL`; weak `EN`, `ES`, `ET`, `AN`, `CS`, `NSM`,
`BN`; neutral `B`, `S`, `WS`, `ON`; embeddings and overrides `LRE`, `RLE`, `LRO`, `RLO`, `PDF`; isolates `LRI`,
`RLI`, `FSI`, `PDI`.

### `BidiEngine` and `bidi`

`bidi` is the engine object to register: `{ analyze, reorder, mirror: mirrorOf, paragraphLevel }`. Text declares
its own `BidiEngine` (`bidiSeam.ts`), which `bidi` satisfies structurally, and any engine meeting it can stand in:

| Member | Contract |
|---|---|
| `analyze(codePoints, direction?)` | Returns a `BidiAnalysis`, which text treats as opaque (`unknown`). |
| `reorder(analysis, start, end)` | A `BidiReordering`: `order`, positions in visual order left to right with removed controls absent, and `levels` per position in the line's range. |
| `mirror(cp)` | L4: the mirrored form for a character at an odd level, or `null`. |
| `paragraphLevel(analysis)` | Even reads left to right, odd right to left. |

### Bidi inside a layout

`layoutRuns` takes `opts.bidi`, else the registered engine, and `opts.direction` (default `'auto'`) as the base
direction ([§7.2](02-layout-and-paint.md#layout)).

- **Paragraphs.** The code points are split at LF, CR, NEL, and U+2029, the separators of class `B`, and each
  stretch is analyzed once. VT, FF, and U+2028 end a line but not its paragraph. A wrapped line always lies inside
  one paragraph. A blank line reads as the text before it.
- **An engine's order is not trusted.** A repeated position keeps its first place, and one outside the line is
  dropped.
- **Removed controls keep a cell.** A position the engine drops (a bidi control, a joiner, a soft hyphen) is put
  back beside the character before it, on the side that character reads toward, at that character's level. One
  opening the line sits before the first kept character, and a line keeping none takes the paragraph's level.
- **With no engine**, every line is logical order at level 0, and `'auto'` reads left to right.

**Mirroring** happens per line, against each cell's resolved level:

| Cell | At an odd level | At an even level |
|---|---|---|
| Unshaped | Takes `mirror(cp)`'s glyph. The outline tier reads the code point directly; an atlas tier looks the mirror up through the fallback ladder, and keeps the original where no tier has it. The advance stays the one the wrap measured. | Unchanged. |
| Shaped right to left | Already drawn mirrored by the shaper. | Gives up its shaped glyph for its code point's own when the character has a mirror, and is not mirrored. |
| Shaped left to right | Gives up its shaped glyph for its code point's own when the character has a mirror, then mirrors as unshaped. | Unchanged. |

The last two rows cover a bracket shaped with the text on one side of it and resolved to the other side's
direction.

`paragraphDirection(text, direction = 'auto', engine = registeredBidi())` is the `TextDirection` text's first
paragraph reads in: `direction` when it is not `'auto'`, else the first strong character's, found by the engine;
with no engine, `'ltr'`.

## Registering

`registerShaper(shaper, opts?)` and `registerBidi(engine, opts?)` give every layout an engine. Both return a
release function and follow one set of rules:

- **The same engine registered again** is held again, and leaves once every registration's function has been
  called.
- **A different engine** while one is registered throws an `Error` naming the function, unless
  `opts.replace` (`RegisterEngineOptions`) is set. A replacement discards the old holders, whose release
  functions then do nothing.
- **`null`** takes the engine out at once, and returns a function that does nothing.
- **Each change** moves `textEngineGeneration()` ([§7.2](02-layout-and-paint.md#the-layout-cache)), since it
  changes where every glyph goes without moving `glyphGeneration()` or `faceGeneration()`.

`registeredShaper()` and `registeredBidi()` return the engine in force, or `null`. An engine passed in layout
options wins over the registered one for that layout.

Either engine may call `layoutRuns` from inside its own methods: the layout it was called from is unaffected. One that
throws ends that layout and leaves the next whole.

## Missing-engine warnings

Each warns once per process through `console.warn`, names the import and the call that fixes it, and is re-armed
by its reset in `@weasel-js/text/test-seams`.

| Function | Fires when the code points hold | Called by |
|---|---|---|
| `warnShapingWithoutEngine(codePoints, who = 'weasel layoutRuns')` | A letter or mark (`\p{L}` or `\p{M}`) in the blocks of Arabic, Syriac, Thaana, N'Ko, Mandaic, the Indic scripts, Tibetan, Myanmar, Khmer, or Mongolian, with no shaper. Digits and punctuation in those blocks keep their form alone and do not fire it. | `layoutRuns`. |
| `warnRtlWithoutEngine(codePoints, who = 'weasel layoutRuns')` | A character in the right-to-left blocks (U+0590 to U+08FF, U+FB1D to U+FDFF, U+FE70 to U+FEFF, U+10800 to U+10FFF, U+1E800 to U+1EFFF), with no bidi engine. Digits, number signs, the Arabic comma, the ornate parentheses, and the byte order mark are exempt. | `layoutRuns`, `visualGraphemes`, and the canvas markdown layout (as `'weasel layoutCanvasRuns'`). |

Both test code point blocks rather than `Bidi_Class` or the Script property, on purpose: the real answer lives in
the package that is not installed. The right-to-left test can miss a script and counts a combining mark from those
blocks as a letter.

## Read from

In `packages/text-shaping`: `package.json`, `README.md`, `wasmUrl.esbuild.ts`, the file names under
`src/vendor/harfbuzzjs/`, and `src/` (`index.ts`, `shaper.ts`, `scripts.ts`, `wasm-url.d.ts`). In
`packages/bidi`: `package.json`, `README.md`, the version line of `scripts/gen-bidi-tables.mjs`, the fixture names
under `src/__fixtures__/`, and `src/` (`index.ts`, `types.ts`, `resolve.ts`, `reorder.ts`, the heads and exports of
`paragraph.ts`, `explicit.ts`, `implicit.ts`, and `sequences.ts`, and the head and lookups of `tables.ts`). In
`packages/text`: `package.json`, the engine exports of `src/index.ts`, `src/test-seams.ts`, `src/visualGraphemes.ts`,
the bidi lines of `src/markdownText.ts`, the small-caps lines of `src/runs/smallCaps.ts` and
`src/runs/resolveRuns.ts`, and `src/layout/` (`shaperRegistry.ts`, `shaperSeam.ts`, `shapedRuns.ts`,
`bidiRegistry.ts`, `bidiSeam.ts`, `bidiLines.ts`, `engineSlot.ts`, `engineGeneration.ts`, `mirrorEntries.ts`, the
engine options of `layoutOpts.ts`, and the engine lines of `layoutRuns.ts`). Beside them: the `embedding` doc of
`packages/font/src/outline/parsing/OutlineFace.ts` and the WOFF and embedding lines of
`packages/font/src/outline/parsing/opentypeParser.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the body of each W, N, and I rule in `implicit.ts`, the
explicit-level stack in `explicit.ts`, how `sequences.ts` builds isolating run sequences, and how layout measures a
shaped entry's advance and kerning in `layoutEntries.ts`.
