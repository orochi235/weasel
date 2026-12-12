# @weasel-js/text

## 2.1.0

### Minor Changes

- 9ee4d27: `clearScriptOverRange(runs, style, start, end)` takes `script` off a range of text whose node sets one.
  
  A run has no value for "no script", so the node's `script` is cleared and set on every run outside the range that carries none of its own, as `setFlagOverRange` does for a flag.
  
  <!-- entry: api -->
- f6cae4a: Canvas Markdown places right-to-left styled runs in visual order, so a bold Hebrew word followed by a plain one reads in the right order.
  
  With a bidi engine registered (`registerBidi`), `layoutCanvasRuns` splits each line where its bidi level changes and lists its runs left to right, each with the `direction` it reads in; its new `direction` option (`'ltr'`, `'rtl'` or `'auto'`, the default) sets the paragraphs' base direction. `createMarkdownRenderer` takes it from the context's `direction` and paints each run under its own.
  
  <!-- entry: fix visual api -->
- e4485a2: `measureTextBounds` takes an `alignWidth` option, the width alignment and justification run across when text is drawn in a box of a different width than it wraps at.
  
  It defaults to `maxWidth`, so existing measurements are unchanged.
  
  <!-- entry: fix api -->
- 1e51dbb: Cmd+B over a selection whose runs are all bold at different weights, 600 and 700 say, turns bold off, and `effectiveStyle` reports it bold.
  
  `rangeWeight` and `effectiveRangeStyle` take the runs a range was read from as an optional last argument, and `rangeRendersBold` answers whether every run in a range renders bold.
  
  <!-- entry: fix api -->
- 25a46dc: `hangs(cp)` is exported: whether a code point is white space that hangs past the aligned edge at a line's end, as `layoutRuns` lays it out.
  
  <!-- entry: api -->
- 9d5e972: `styleAtRange` takes the node's style and paint, and a range whose runs all render the same reads as that value rather than mixed.
  
  Pass `{ style, paint }` as a fourth argument: runs that leave `italic` to an italic node beside runs that set `italic: true` read `italic: true`, and the same holds for a `fontFamily`, a `fontSize` or a `fontWeight` equal to the node's. `useTextEdit` reads its `rangeStyle` and `effectiveStyle` this way, so Italic shows on, and Cmd+I turns it off, across such a selection.
  
  <!-- entry: fix api -->
- 6af78f6: Turning Bold off over a selection keeps the regular weight a run already has, 500 say, rather than resetting it to the node's.
  
  `unboldOverRange` takes bold off a range run by run; `setFlagOverRange` and the text edit's Bold off go through it.
  
  <!-- entry: fix api -->

### Patch Changes

- 7abc027: Cmd+I in the text editor sets an upright run in italic text back to italic, and sets italic text upright with `italic: false` on its runs.
  
  `styleAtRange`, `applyStyleToRange` and `effectiveRangeStyle` keep a run's `italic: false` apart from a run that inherits, and `setFlagOverRange` lowers italic over the range alone, leaving the node's `fontStyle` as it was.
  
  <!-- entry: fix behavior data -->
- 8c0bde8: `renderLabel` leaves a path the caller is building intact, so a `stroke()` or `fill()` after drawing a label draws the caller's path rather than the label's pill.
  
  <!-- entry: fix visual -->
- de642c9: `renderLabel` restores the canvas state even when its `renderText` callback throws, so later drawing keeps its own font, alignment, and fill.
  
  <!-- entry: fix -->
- 9137c07: `textLineBoxes` keeps a box for a line whose letter spacing takes back its glyphs' advance, covering the glyphs it paints.
  
  A line that paints nothing, and only such a line, counts as blank.
  
  <!-- entry: fix -->
- 42ae311: `textLineBoxes` leaves a line's trailing spaces and tabs out of its box, and gives a line of only spaces none unless `includeEmpty` is set.
  
  <!-- entry: fix -->
- 9913899: A canvas Markdown line takes its height from every character on it, so a blank line is as tall as its styled newline.
  
  A large trailing space holds its line too, as on the GL tier.
  
  <!-- entry: fix visual -->
- 8530e0c: A rotated or letter-spaced canvas Markdown run draws each glyph at its kerned position, matching the width the layout gave it.
  
  <!-- entry: fix visual -->
- c5c9bdc: A canvas Markdown label tracks a grapheme cluster split across two styled runs once, as the GL tier does, so it no longer wraps early.
  
  <!-- entry: fix visual -->
- afda321: A tab in a canvas Markdown label paints nothing of its own, so a font with a visible space glyph no longer shows one at the tab.
  
  <!-- entry: fix visual -->
- 82ba60f: A canvas Markdown label with letter spacing tighter than its glyphs never reports a negative width.
  
  Its width is measured to its farthest word end, as on the GL tier.
  
  <!-- entry: fix -->
- 2b3f812: `layoutCanvasRuns` measures only the piece a line grew by at each wrap opportunity, so wrapping a long Markdown line no longer slows down with the square of its length.
  
  <!-- entry: perf -->
- a340f60: `measureText` wraps and returns the text its style's `textTransform` draws, with `lineStarts` still offsets into the source.
  
  <!-- entry: fix -->
- 0eeb9b0: `measureText` decides whether a soft hyphen's hyphen fits after a tab by measuring it with the text it is painted with.
  
  <!-- entry: fix -->
- e181664: `measureText` and `measuredWidth` add only the style's letter spacing, even on a context whose own `letterSpacing` is set.
  
  <!-- entry: fix -->
- cdfa316: Synthesized small caps keep a combining accent on its letter, so a decomposed `é` draws as one small capital with its accent rather than a small `E` beside a full-size accent.
  
  <!-- entry: fix visual -->
- 52c1d0b: A soft hyphen mid-line takes no letter spacing on any tier, so tracked text wraps as it would without it.
  
  The hyphen drawn at a line wrapped there is tracked like any other character.
  
  <!-- entry: fix -->
- 313f45a: A full text-layout array pool drops its least recently used lengths to make room.
  
  Text whose length keeps changing goes on reusing arrays rather than allocating them every frame.
  
  <!-- entry: fix perf -->
- b2ba0ee: A blank line in right-to-left text sits on the same edge as the lines around it under `direction: 'auto'`.
  
  This holds for `align: 'start'` and `'end'`, so the caret on the blank line no longer jumps to the other side.
  
  <!-- entry: fix behavior -->
- 7ae21b5: `createMarkdownRenderer` anchors `start` and `end` alignment on the right side of `x` for a canvas whose `direction` is `'inherit'` inside a right-to-left element, as native canvas text does.
  
  <!-- entry: fix -->
- 16e3812: `createMarkdownRenderer` paints each run, and its underline, strikethrough, and overline, in the run's own `fill` when no all-runs `color` is set, and fills nothing for a run whose `fill` is `null`.
  
  <!-- entry: fix -->
- 59120df: `layoutCanvasRuns`, and so `createMarkdownRenderer`, warns once when it lays out right-to-left text with no bidi engine registered, as `layoutRuns` does.
  
  <!-- entry: fix -->
- 2dba446: A letter-spaced Arabic run in `createMarkdownRenderer` keeps its joined letter forms on a canvas without native `letterSpacing`.
  
  <!-- entry: fix -->
- cfa025c: `caretIndexAt` returns the end of the text for a click below the last line, after a trailing line break too.
  
  <!-- entry: fix -->
- d5643e3: `caretIndexAt` places the caret by the nearer edge of a character whose letter spacing is tighter than its glyph, and returns the end of the line for a click past the character reaching farthest right.
  
  <!-- entry: fix -->
- 1c66079: `textClusters` gives a ligature over several letters one cluster, so text along a curve places the ligature whole.
  
  <!-- entry: fix visual -->
- 7d3a7bf: `textClusters` no longer slows quadratically on a long line set in many distinct paints.
  
  <!-- entry: perf -->
- 57244e6: A `TextCluster`'s `middle` rises with its run's `baselineShift`, so centered text along a path centers shifted glyphs.
  
  <!-- entry: fix visual -->
- 6a8bf22: `textClusters` keeps a right-to-left cluster's tracking in its own advance when a mark closes the cluster. It no longer shortens the cluster before it.
  
  <!-- entry: fix -->
- 1923001: `textClusters` no longer draws part of an underline twice where negative tracking sets a letter back over the one before.
  
  <!-- entry: fix visual -->
- 1923001: `textClusters` no longer slows quadratically on a long line with many separate underlined stretches.
  
  <!-- entry: perf -->
- 2f81750: A `TextCluster`'s `x` is measured from the node box's left, so a centered or right-aligned line's clusters keep their place in the box.
  
  <!-- entry: fix -->
- 3359e58: Underline, strikethrough and overline leave the spaces at either end of a line undecorated, as CSS does.
  
  A wrapped, right-aligned or centered underlined line no longer shows a rule tail past the edge of its box.
  
  <!-- entry: fix visual -->
- 249a148: `DEFAULT_TEXT_STYLE` is frozen, so resolving a style into it throws rather than changing every unstyled node's defaults. `resolveTextStyleInto` throws a `TypeError` for it, which `resolveTextStyle` returns for no style.
  
  Resolve into a copy instead: `resolveTextStyleInto({ ...DEFAULT_TEXT_STYLE }, style)`.
  
  <!-- entry: fix behavior -->
- 072f983: `effectiveRangeStyle` reports a node's `{ px }` font size and letter spacing as `{ px }` lengths, as it reports a run's.
  
  <!-- entry: fix -->
- 00bf9b5: `effectiveRangeStyle` and `styleAtRange` report the size text set by `fontScale` or a script renders at, not the node's unscaled size.
  
  <!-- entry: fix -->
- dd3303c: Runs that share a layout with a runs array passed to `evictRuns` and then rewritten keep painting with their own fills.
  
  <!-- entry: fix -->
- df04456: `fontString` writes a relative weight such as `'bolder'` as a number, so the edit overlay shows the face the canvas draws.
  
  <!-- entry: fix visual -->
- eae7b12: `joiningRuns` keeps a letter after a zero-width joiner in the joiner's run, so a curved label draws it in its joined form.
  
  <!-- entry: fix -->
- 2ccfd32: Justified text widens no-break spaces, and the other word separators CSS names, by the same share of the slack as ordinary spaces.
  
  <!-- entry: fix visual -->
- 2f325a7: `loadTextOutlines` waits for the face substituted for a missing family while it loads. The `textToPath` after it no longer fails with `'outlines-loading'`.
  
  <!-- entry: fix -->
- ed88b25: Laying out a text longer than 65,536 characters no longer keeps scratch of its size held afterwards.
  
  Its measured characters are let go too, rather than held until the next layout.
  
  <!-- entry: fix perf -->
- 5cac98d: `runsToMarkdown` writes styling that only several multi-flag markers together spell.
  
  With `*` toggling bold and italic and `~` underline and strikethrough, a run with all four is written `*~x*~`.
  
  <!-- entry: fix -->
- c099842: `runsToMarkdown` keeps a run's styling that no one marker change can close, when the runs after it give a way to close it.
  
  <!-- entry: fix -->
- a886338: `markdownToRuns` reads a long run of delimiters, such as a pasted divider of asterisks, in time proportional to its length.
  
  <!-- entry: fix perf -->
- bd9031a: `runsToMarkdown` stays quick in a run grammar with a very long marker, such as one spelled with thousands of one delimiter.
  
  <!-- entry: fix perf -->
- 16aac98: `runsToMarkdown` keeps styling whose only spelling in a run grammar takes more than six delimiter runs.
  
  <!-- entry: fix -->
- 51883bb: `runsToMarkdown` keeps a style change it can spell only by putting a delimiter that toggles nothing between two markers that would fuse.
  
  <!-- entry: fix -->
- 0964a9a: `runsToMarkdown` writes an emoji split across two runs whole, styled as the run holding its first half.
  
  <!-- entry: fix -->
- a7c6a16: `markdownToRuns` reads an unmatched marker before a balanced pair as text and keeps the pair's styling, as in `*intro ***bold italic***`.
  
  <!-- entry: fix -->
- cbf2cea: `textToPath` and `textClusters` report `'outlines-failed'` for a family whose registered outlines failed to load, rather than asking for outlines for the substitute standing in for it.
  
  <!-- entry: fix -->
- ca70627: `textToPath` reports `'outlines-loading'` or `'outlines-failed'` for a character drawn by a fallback face whose registered outlines are loading or failed, rather than saying that face has none registered.
  
  <!-- entry: fix -->
- d13346b: `textToPath` throws from the first call for a character drawn by a fallback face with no outlines, rather than leaving it out until it bakes.
  
  <!-- entry: fix -->
- ca1cbbe: Outlined text's decoration rules take their run's fill alone, as the renderer draws them. A stroked run's underline exports unstroked, an unfilled run's not at all.
  
  `TextClusterRule.stroke` is deprecated and never set.
  
  <!-- entry: fix visual deprecates -->
- 49c1546: Outlining text no longer throws for an empty run, or a line past a line break that `textClusters` drops, in a face with no outlines.
  
  <!-- entry: fix -->
- 8998d27: A `TextOutlinesError` thrown by `textToPathsByPaint` names `textToPathsByPaint` in its message, not `textToPath`.
  
  <!-- entry: fix -->
- 97b653e: A released layout of a long text no longer keeps every one of its line boxes alive while it waits to be reused.
  
  <!-- entry: fix perf -->
- 74ae825: A runs array refilled after `evictRunsForRefill` lays out its new content under every option set it used before.
  
  <!-- entry: fix -->
- e5b3269: An emoji split across resolved runs lays out whole with a source span reaching its second half, past an empty run too.
  
  <!-- entry: fix -->
- 7048ab1: Laying out N'Ko, Samaritan or Mandaic text with no bidi engine registered now warns that it will draw reversed.
  
  <!-- entry: fix -->
- a25a05a: A run grammar marker whose `repeat` is not a positive integer throws a clear error from `markdownToRuns` and `runsToMarkdown`, rather than hanging.
  
  <!-- entry: fix -->
- 8ca2291: Laying out Mandaic text with no shaper registered now warns that its letters will not join, as Arabic and Syriac already did.
  
  <!-- entry: fix -->
- f1f004f: Synthetic bold outlines from an atlas face keep a sharp glyph tip pointed, as the atlas draws it, rather than cutting it flat.
  
  <!-- entry: fix visual -->
- f8b1d7b: `styleAtRange` reads a selection in an unfilled node as unfilled, not mixed, when some of its runs set `fill: null` and the rest inherit.
  
  <!-- entry: fix -->
- e235c84: `visualGraphemes` keeps a zero-width space when a bidi engine is registered. It also ignores an engine's position past the text, as layout does.
  
  <!-- entry: fix -->
- b06fdfc: `visualGraphemes` places and mirrors a grapheme by its own character, not a direction mark joined to it.
  
  <!-- entry: fix visual -->
- 994cefd: A lowercased Turkish `I` followed by a combining dot above draws as `i` when the two sit in differently styled runs, as it does within one run; the same holds for any mark a language's case mapping drops.
  
  <!-- entry: fix visual -->
- d8bff94: Wrapped Thai, Lao, Khmer, and Burmese text breaks lines between words, as browsers do, so the canvas and the text editor show the same lines.
  
  <!-- entry: fix visual -->
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [308279c]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [ca37798]
- Updated dependencies [4d86107]
- Updated dependencies [0abc627]
- Updated dependencies [eb84643]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [2aa343e]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [b6bfd02]
- Updated dependencies [bee2a8d]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [cba4607]
- Updated dependencies [879cd9e]
- Updated dependencies [6fa569f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [73a3d73]
- Updated dependencies [192c8d4]
- Updated dependencies [174d2dc]
- Updated dependencies [553dc09]
- Updated dependencies [b606900]
- Updated dependencies [eac918b]
- Updated dependencies [60a2a3b]
- Updated dependencies [3d830ce]
- Updated dependencies [622ce5c]
- Updated dependencies [904c681]
- Updated dependencies [a29c207]
- Updated dependencies [53906fd]
- Updated dependencies [b33bfce]
- Updated dependencies [bff6820]
- Updated dependencies [1926a01]
- Updated dependencies [d1a0a9b]
- Updated dependencies [9a846f9]
- Updated dependencies [b8656b2]
- Updated dependencies [df8f65d]
- Updated dependencies [bf97886]
- Updated dependencies [4c16afa]
- Updated dependencies [c5016f3]
- Updated dependencies [5dddcab]
- Updated dependencies [2e22b60]
- Updated dependencies [1711772]
- Updated dependencies [5f185cf]
- Updated dependencies [6c0ffad]
- Updated dependencies [be2bdfe]
- Updated dependencies [910e48c]
- Updated dependencies [5a3c617]
- Updated dependencies [ab725ed]
- Updated dependencies [1566eb9]
- Updated dependencies [e2a9fc9]
- Updated dependencies [622ce5c]
- Updated dependencies [6b0fa8a]
- Updated dependencies [aca6464]
- Updated dependencies [2f325a7]
- Updated dependencies [2ec9936]
- Updated dependencies [1596deb]
- Updated dependencies [4852863]
- Updated dependencies [48b15e2]
- Updated dependencies [19af685]
- Updated dependencies [ca5003a]
- Updated dependencies [36e9728]
- Updated dependencies [94aa219]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [03c775e]
- Updated dependencies [4c54a3b]
- Updated dependencies [8ecc416]
- Updated dependencies [77c9f68]
- Updated dependencies [1017c16]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [ab4415d]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [76886ea]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [86f1d48]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [1df1630]
- Updated dependencies [f899a26]
- Updated dependencies [95f2eb3]
- Updated dependencies [caef83f]
- Updated dependencies [4400749]
- Updated dependencies [29c5220]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [6314f2e]
- Updated dependencies [6259627]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [7e97135]
- Updated dependencies [0a1ec83]
- Updated dependencies [1200ec0]
- Updated dependencies [d0611f4]
- Updated dependencies [80c9491]
- Updated dependencies [51b313b]
- Updated dependencies [4531393]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [a29c207]
- Updated dependencies [7a1afa6]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [ddbbc6c]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [dc5b60e]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [210db8e]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [8d4393f]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [97715e0]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [aad3042]
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [d52f8e7]
- Updated dependencies [9314f28]
- Updated dependencies [2c0c1b7]
- Updated dependencies [30b0171]
- Updated dependencies [69c479c]
- Updated dependencies [adc3189]
- Updated dependencies [a26a66b]
  - @weasel-js/geom@2.1.0
  - @weasel-js/font@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 0dc7968: Bidi's `baseLevel` is `paragraphLevel`, the field it returns, and so is the `BidiEngine` method in `@weasel-js/bidi` and `@weasel-js/text`.
  
  A custom engine passed to `registerBidi` or `layoutRuns` renames its method.
  
  ```ts
  // before
  const engine: BidiEngine = { analyze, reorder, mirror, baseLevel: (a) => a.paragraphLevel };
  // after
  const engine: BidiEngine = { analyze, reorder, mirror, paragraphLevel: (a) => a.paragraphLevel };
  ```
  
  <!-- entry: breaking api -->
- c3da788: Point-containment tests are named `xContainsPoint`, as `pathContainsPoint` is.
  
  geom's `pointInPolygon` is `polygonContainsPoint`, core's `pointInRotatedRect` is `rotatedRectContainsPoint`, and text's `pointInTextPose` is `textPoseContainsPoint`. Arguments are unchanged.
  
  ```ts
  // before
  if (pointInPolygon(coords, x, y)) …
  // after
  if (polygonContainsPoint(coords, x, y)) …
  ```
  
  <!-- entry: breaking api -->
- 3a28bbb: The canvas run layout's types are `CanvasRunsLayout`, `CanvasRunsLine`, `CanvasPositionedRun` and `CanvasMeasureFn`, named for `layoutCanvasRuns`.
  
  They were `LayoutResult`, `LayoutLine`, `PositionedRun` and `MeasureFn`, generic names at the package root for one layout path.
  
  ```ts
  // before
  import type { LayoutResult, LayoutLine, PositionedRun, MeasureFn } from '@weasel-js/text';
  // after
  import type { CanvasRunsLayout, CanvasRunsLine, CanvasPositionedRun, CanvasMeasureFn } from '@weasel-js/text';
  ```
  
  <!-- entry: breaking api -->
- 30e2485: `registerShaper` and `registerBidi` throw when a different engine is already registered, unless the call passes `{ replace: true }`.
  
  Registering the same engine again, or `null`, is unchanged. Code that swapped one engine for another without releasing the first now says so:
  
  ```ts
  registerShaper(other, { replace: true });
  ```
  
  <!-- entry: breaking api -->
- 95083bc: `BidiResolver` is renamed `BidiEngine`, and text-shaping's `Shaper` is renamed `TextShaper`.
  
  Each engine contract now has one name across packages: `@weasel-js/bidi` already called the first `BidiEngine`, and `@weasel-js/text` already called the second `TextShaper`.
  
  ```ts
  // before
  import type { BidiResolver } from '@weasel-js/text';
  import type { Shaper } from '@weasel-js/text-shaping';
  // after
  import type { BidiEngine } from '@weasel-js/text';
  import type { TextShaper } from '@weasel-js/text-shaping';
  ```
  
  <!-- entry: breaking -->
- cbaa22a: `clearRuns` is `evictRunsForRefill`: it evicts the caches' entries for a runs array its caller is about to refill, and does not clear the array.
  
  ```ts
  // before
  clearRuns(placed.runs);
  // after
  evictRunsForRefill(placed.runs);
  ```
  
  <!-- entry: breaking api -->
- bb03b55: `dropRuns` is `evictRuns`: it evicts the layout caches' entries for a runs array and leaves the runs alone.
  
  ```ts
  // before
  dropRuns(placed.runs);
  // after
  evictRuns(placed.runs);
  ```
  
  <!-- entry: breaking api -->
- 1377fab: `fitTextPose` is `fitBoxToText`, and its options `FitBoxToTextOptions`: it sizes a text pose's box to its text.
  
  ```ts
  // before
  const pose = fitTextPose(textPose, { axis: 'both' });
  // after
  const pose = fitBoxToText(textPose, { axis: 'both' });
  ```
  
  <!-- entry: breaking api -->
- 8ac8a64: `ownSmallCaps` is `hasOwnSmallCaps`, prefixed like the other predicates.
  
  ```ts
  // before
  if (ownSmallCaps(family, 400, 'normal')) return run;
  // after
  if (hasOwnSmallCaps(family, 400, 'normal')) return run;
  ```
  
  <!-- entry: breaking api -->
- de1e1c0: `runsCarryStyling` is `hasStyledRun`, named as the predicate it is.
  
  ```ts
  // before
  if (runsCarryStyling(runs)) …
  // after
  if (hasStyledRun(runs)) …
  ```
  
  <!-- entry: breaking api -->
- cbf500e: `layoutMarkdown` is `layoutCanvasRuns`, and its options type `LayoutCanvasRunsOptions`: it wraps runs already parsed, and parses no markdown.
  
  ```ts
  // before
  const layout = layoutMarkdown(runs, 240, 16, measure);
  // after
  const layout = layoutCanvasRuns(runs, 240, 16, measure);
  ```
  
  <!-- entry: breaking api -->
- 4377fe2: `@weasel-js/text`'s option types all end in `Options`, as `FitBoxToTextOptions` already did.
  
  `LayoutRunsOpts`, `PaintRunsOpts`, `MeasureTextBoundsOpts`, `TextLineBoxesOpts` and `PointInTextPoseOpts` are renamed.
  
  ```ts
  // before
  import type { LayoutRunsOpts, PaintRunsOpts } from '@weasel-js/core';
  // after
  import type { LayoutRunsOptions, PaintRunsOptions } from '@weasel-js/core';
  ```
  
  <!-- entry: breaking -->
- 8d3c536: `nodeHasFlag` is `styleHasFlag`: it reads a `TextStyle`, not a node.
  
  ```ts
  // before
  const bold = nodeHasFlag(style, 'bold');
  // after
  const bold = styleHasFlag(style, 'bold');
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 6fb8869: `caretIndexAt` takes `{ scale }`, the view scale text sized in `{ px }` is laid out at, as `textLineBoxes` does.
  
  <!-- entry: api -->
- 824eca6: `fitBoxToText` takes a `scale`, so a screen-pixel font size gets a box sized to the text as it draws at that zoom.
  
  <!-- entry: fix api -->
- a23ebea: `measureTextBounds` can measure text at the size it shrinks to in a box.
  
  `measureTextBounds(text, style, { fitBox: { width, height } })` measures the text at the size a node with `fit: 'shrink'` sets it at in a box that size, wrapping at `maxWidth`.
  
  <!-- entry: api -->
- a0d5f84: `textClusters` takes a `height`, so a shrink-fitted text node on a path effect lays its glyphs at the size it draws at.
  
  Without a `height`, a shrink-fitted node shrinks to its `width` alone.
  
  <!-- entry: fix api visual -->
- fcc5602: `joiningRuns` groups graphemes that join, as Arabic letters do, and `visualGraphemes` puts graphemes in display order.
  
  Both are what `CurvedLabel` lays a label out with; `visualGraphemes` reorders through the registered bidi engine. With no bidi engine registered, the warning about right-to-left text now opens `weasel visualGraphemes:` rather than `weasel CurvedLabel:`.
  
  <!-- entry: new api behavior -->
- 3871e2f: `textLineBoxes` takes a `scale` option, so a `{ px }` font size is boxed where it draws at that view scale.
  
  ```ts
  textLineBoxes(pose, { scale: meanScale(view.scale) });
  ```
  
  <!-- entry: api -->
- 4b0b9df: `registeredShaper()` reads the shaper `registerShaper` was given, as `registeredBidi()` does for bidi.
  
  Core now also exports the `BidiEngine` and `BidiReordering` types beside `TextShaper`.
  
  <!-- entry: api -->
- a23ebea: A text node with `fit: 'shrink'` sets its text at the largest size, never above its own, whose lines fit its box.
  
  `TextPose.fit` and `kit:text`'s `data.fit` take `'none'` (the default) or `'shrink'`. `layoutTextPose` resolves it, so the painter, picking, `caretIndexAt`, `textToPath` and the edit overlay all set the text at the fitted size; the overlay edits it at its own size under a zoom smaller by the fit, so the sizes written back are the authored ones. The property panel offers it as "Shrink to fit". `textFitScale(pose)` reads the factor, `bakeTextFit(pose)` writes the fitted sizes out, and SVG export writes the text at its fitted size in every `text` mode. The search is a binary search to `TEXT_FIT_TOLERANCE` of the scale, cached per layout input.
  
  <!-- entry: rank=10 api new -->
- f4115e7: Arabic, Devanagari or another joining script laid out with no shaper registered warns once, naming the fix.
  
  The warning names `registerShaper(await loadShaper())`, as right-to-left text with no bidi engine already did.
  
  `warnShapingWithoutEngine(codePoints, who?)` gives the same warning from a caller that lays text out on its own.
  
  <!-- entry: api behavior -->

### Patch Changes

- edcd3a6: `createMarkdownRenderer` turns each glyph of a run with `rotate` about its own pen, as the GL renderer and `textToPath` do.
  
  <!-- entry: fix visual -->
- b5d4882: The canvas markdown layout draws one character where two runs split its surrogate pair, as the GL renderer does.
  
  <!-- entry: fix visual -->
- a2df698: A `CurvedLabel` under `dir="rtl"` with no bidi engine registered reads its text forward instead of mirrored.
  
  `visualGraphemes` with no engine returns graphemes in logical order left to right under `'rtl'` as well as `'ltr'`.
  
  <!-- entry: fix visual -->
- 583bd6d: `effectiveRangeStyle` reports the node's own `script` across a range whose runs set none.
  
  <!-- entry: fix -->
- d353c85: `effectiveRangeStyle` reports the stroke a range draws with: a run's own where it has one, else the node's.
  
  <!-- entry: fix -->
- 4674f07: A shaper or bidi engine registered by two callers stays registered until both have called the function their registration returned.
  
  <!-- entry: fix -->
- 8c63002: `joiningRuns` breaks at a format character Unicode lists as non-joining, such as U+0600 or a directional isolate. The letters on either side no longer join across it.
  
  <!-- entry: fix visual -->
- ea36901: The canvas markdown renderer draws a face's own small caps where it has them. It matches the GL tier and the edit overlay rather than shrinking capitals.
  
  <!-- entry: fix visual -->
- 65ac904: The markdown label renderer keeps a delimiter nothing closes as text. `5 * 3 = 15` draws its asterisk and no longer italicizes everything after it, in `markdownToRuns` too.
  
  <!-- entry: fix behavior -->
- 9204311: A blank `fontWeight` string draws at weight 400, as any other unparseable weight does.
  
  <!-- entry: fix -->
- dd3fdb0: `patchRangeStyle` takes off a key the patch names `undefined`, as writing that patch takes it off the runs.
  
  <!-- entry: fix -->
- 431aa8e: A run grammar with a backslash delimiter throws in `runsToMarkdown` and `markdownToRuns`. A backslash escapes the delimiters, so its markers could not be read back.
  
  <!-- entry: fix behavior -->
- 1ac16c5: `runsToMarkdown` and `markdownToRuns` throw for a grammar delimiter longer than one UTF-16 unit, such as `'~~'`, which neither could read back.
  
  Spell a doubled marker as one character with `repeat: 2`.
  
  <!-- entry: fix behavior -->
- a82e65b: A run with `italic: false` is drawn upright inside italic text, and keeps that through the edit overlay.
  
  A run without `italic` still takes the node's style.
  
  <!-- entry: behavior fix -->
- 6222db5: Text set with `fit: 'shrink'` fits its box again when a shaper or bidi engine is registered or released.
  
  <!-- entry: fix visual -->
- de2d442: `textToPath` winds a synthetic-bold glyph like the rest of the text, so an underline across it never cuts a hole.
  
  <!-- entry: fix -->
- 9199cb5: Text with `fit: 'shrink'` shrinks its outline stroke and dash with the glyphs, and `bakeTextFit` writes the shrunk stroke out.
  
  <!-- entry: fix visual -->
- c356829: Measuring a very long multi-run text no longer leaves scratch memory the size of that text held for the rest of the session.
  
  <!-- entry: fix perf -->
- c5a7102: A layout that throws no longer leaves the layout cache handing an earlier text's layout arrays to another text.
  
  <!-- entry: fix -->
- c3f3d9a: Laying out a long text no longer keeps its glyph entries in memory after shorter texts have been laid out since.
  
  <!-- entry: fix perf -->
- 5548d73: A combining mark a shaper clusters onto a space, a tab, or a soft hyphen is drawn rather than dropped.
  
  <!-- entry: fix visual -->
- e824816: Errors about a face or engine that cannot serve text now say what to do about it.
  
  A fallback face with no outlines is named with the call that registers it, a failed outline load points at its logged reason, a bad shaping feature shows the forms it takes, and `enableLocalFontOutlines` names `canQueryLocalFonts()`.
  
  <!-- entry: fix -->
- 45559fc: `TextOutlineSource.fill` documents what an absent fill does: no fill, as the node draws it.
  
  <!-- entry: rank=-5 fix -->
- 685bc3d: `paintRuns` and `cachedPaintRuns` throw a `RangeError` when `outlineMinSize` is `NaN`; omit it to draw no outlines.
  
  <!-- entry: fix behavior -->
- 6111c56: Text painted after a painting that threw draws in its own fill, with none of the earlier painting's glyph groups.
  
  <!-- entry: fix visual -->
- accc590: The README's usage example passes a fill to `resolveTextStyle`, so the text it lays out paints.
  
  <!-- entry: fix -->
- f9ed89f: A soft hyphen, ZWJ, or directional mark in right-to-left text reports the level of the character beside it.
  
  `LaidOutCell.level` no longer reads 0 there, so a click on a wrapped right-to-left line's hyphen lands on the side it was clicked.
  
  <!-- entry: fix -->
- 9d1f28d: `textTransform` stays fast on a long paragraph whose case mapping changes length. Turkish lowercase or Greek uppercase no longer takes seconds per layout query.
  
  <!-- entry: fix perf -->
- 793ac72: `visualGraphemes` drops direction marks and isolates with a bidi engine registered, as it already did without one.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [15072f4]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
- Updated dependencies [6cef61c]
- Updated dependencies [fcc5602]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [0046729]
- Updated dependencies [fcc5602]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [36dac61]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [d916cae]
- Updated dependencies [98df398]
- Updated dependencies [77670c1]
- Updated dependencies [c131bff]
- Updated dependencies [c117e62]
- Updated dependencies [89f4197]
- Updated dependencies [95a1a63]
- Updated dependencies [a343f1b]
- Updated dependencies [221fe20]
- Updated dependencies [cc5b0c3]
- Updated dependencies [9455fc1]
- Updated dependencies [6606d90]
- Updated dependencies [5879169]
- Updated dependencies [959af37]
- Updated dependencies [890ce71]
- Updated dependencies [5e44587]
- Updated dependencies [da15963]
- Updated dependencies [e95a396]
- Updated dependencies [8e5f1cf]
- Updated dependencies [57df97b]
- Updated dependencies [4daf896]
- Updated dependencies [dbf591e]
- Updated dependencies [d4a593d]
- Updated dependencies [662f94f]
- Updated dependencies [956a71a]
- Updated dependencies [7001f43]
- Updated dependencies [558f742]
- Updated dependencies [39422f9]
- Updated dependencies [b1cfa76]
- Updated dependencies [bb7be0b]
- Updated dependencies [1cee200]
- Updated dependencies [9339b45]
- Updated dependencies [4be1a3f]
- Updated dependencies [787c496]
- Updated dependencies [37514fc]
- Updated dependencies [bebd64f]
- Updated dependencies [4baee32]
- Updated dependencies [8745b50]
- Updated dependencies [df2ae04]
- Updated dependencies [7dbeddb]
- Updated dependencies [dbf591e]
- Updated dependencies [839a4b2]
- Updated dependencies [1810479]
- Updated dependencies [d598b83]
- Updated dependencies [8c2d558]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [ec23b4e]
- Updated dependencies [de8f61d]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [adb1290]
- Updated dependencies [0bb9ac6]
- Updated dependencies [7b298cb]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [56089ae]
- Updated dependencies [f544aeb]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [6fcc7aa]
- Updated dependencies [59e80c0]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [f3a1232]
- Updated dependencies [56fda8d]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [002ff57]
- Updated dependencies [7a7ea82]
- Updated dependencies [9521334]
- Updated dependencies [12cfcfc]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [e824816]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [0d977b8]
- Updated dependencies [12816b7]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
  - @weasel-js/font@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0

## 1.19.1

### Minor Changes

- 2f6b0e9: `ownSmallCaps(family, weight, style)` says whether small caps in that face come from its own `smcp` glyphs or are synthesized.
  
  <!-- entry: rank=-5 api -->
- bce70ba: `graphemeEnds` is exported: the UTF-16 offset past each grapheme cluster of a string, the unit `letter-spacing` tracks.
  
  <!-- entry: api -->

### Patch Changes

- 55b0f04: A `createMarkdownRenderer` line of only superscript or `fontScale` text keeps the height of a full-size line.
  
  <!-- entry: rank=0 fix visual -->
- Updated dependencies [08dd689]
- Updated dependencies [71c3f85]
- Updated dependencies [1691dec]
- Updated dependencies [b62d643]
- Updated dependencies [8562ebe]
  - @weasel-js/font@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/paint@1.19.1
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- 2595ad3: A line separator (U+2028), VT or FF ends only a line, not its bidi paragraph, so the next line keeps the paragraph's direction. Embeddings carry over too, and `paragraphDirection` reads past one, as UAX #9 has it. LF, CR, NEL and U+2029 still start a new paragraph.
  
  <!-- entry: fix -->
- 433a5ad: `mergeRegion` keeps an edge two contours share once, so a stroke no longer traces lines inside a merged fill. It also merges a contour drawn twice into one, welds corners within its snap of each other, and drops the zero-width spike two nearly tangent curves leave. Synthetic-bold outlines from `textToPath` and `textClusters` merge their glyphs this way, so they stroke only along the glyph's edge.
  
  <!-- entry: fix visual -->
- 3bedaa8: A line wrapped at a soft hyphen (U+00AD) ends in a visible hyphen, as CSS's `hyphens: manual` draws it.
  
  It draws the face's U+2010, or its U+002D where it has no U+2010, on the atlas, canvas and outline tiers and in shaped runs, and `measureText` and `layoutMarkdown` lines carry it. A line ends at a soft hyphen only when the hyphen fits too. A soft hyphen anywhere else draws nothing and takes no room on every tier, even in a face that maps it to a visible glyph, and `textToPath` does not outline it.
  
  <!-- entry: behavior visual -->
- c3dc307: Styling never splits a character in two: a range end inside an emoji or other surrogate pair widens to take the whole character.
  
  `applyStyleToRange`, `setFlagOverRange` and `styleAtRange` all read ranges this way; styling a combining mark on its own is unchanged. Runs that already split a pair lay it out and case-map it as one character, in the style of the run holding its first half.
  
  <!-- entry: fix -->
- 2a9727c: A text box fitted to its laid-out width no longer wraps a line under negative `letterSpacing`.
  
  That covers `fitTextPose` with `axis: 'both'` and any box sized from `layoutRuns`' `bounds.width`, which now reports the farthest the line's ink reaches at any break opportunity.
  
  <!-- entry: fix -->
- 521bc15: `caretIndexAt` puts the caret on the clicked side of a letter, so clicks where text changes direction reach every offset.
  
  <!-- entry: fix -->
- 997e4f3: `textClusters` returns clusters in the line's visual order and opens the first slot at the line's start, even under tight letter spacing.
  
  A cluster whose tracking pulls the next one back reports a negative `advance`.
  
  <!-- entry: fix -->
- 4224853: `runsToMarkdown` no longer writes markers that its own reader reads as something else in a custom grammar.
  
  Where markers on one delimiter fuse into another marker (`__` then `_` read as `___`), the change is spelled another way, such as with another delimiter between; where the grammar has no spelling for it, the flags it cannot say are dropped and the text kept. The markdown subset and grammars without such clashes write what they did.
  
  <!-- entry: fix -->
- 4e6aad8: `textTransform` follows a locale's contextual case rules inside a run.
  
  Under `lang: 'tr'` a lowercased `I` with a combining dot draws `i`, not a dotless `ı` under the dot, and under `lang: 'el'` an uppercased letter drops its combining accent. The dropped mark's source joins the letter before it in the run's source map, so carets and selections step over both.
  
  <!-- entry: fix -->
- 01b996e: A text sized with `fitTextPose({ axis: 'both' })` no longer wraps its last word.
  
  <!-- entry: fix -->
- 6999cce: A paragraph opening with spaces no longer wraps after them before a character no line may start with, such as `!` or `。`, per UAX #14.
  
  `layoutRuns`, `measureText` and `layoutMarkdown` all change together.
  
  <!-- entry: fix -->
- 4d16c8a: A tab followed by text wraps with that text, so a line no longer starts with a character such as `!` that may not open one.
  
  A tab carrying a combining mark counts toward the line's width rather than hanging.
  
  <!-- entry: fix -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [a5c9cf0]
- Updated dependencies [0717d38]
- Updated dependencies [0dd9f6e]
- Updated dependencies [88147f8]
- Updated dependencies [e97950f]
- Updated dependencies [874d96f]
- Updated dependencies [1b65290]
- Updated dependencies [309adac]
- Updated dependencies [0a8d096]
- Updated dependencies [4355423]
- Updated dependencies [9ce04e0]
- Updated dependencies [5bd979f]
- Updated dependencies [ca98945]
- Updated dependencies [b0e09ef]
- Updated dependencies [9975edb]
- Updated dependencies [88b4697]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [d83feb6]
- Updated dependencies [337b676]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [7a7c2ef]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [eaff448]
- Updated dependencies [b1309b2]
  - @weasel-js/geom@1.19.0
  - @weasel-js/font@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- fc38c90: Fixes to pattern tiles, text bounds, markdown layout and pasted tables, and the image cache closes the bitmaps it drops.
  
  - A `chunks` tile whose `chunkSize` is zero, negative or NaN, or whose `density` is infinite, scatters no chunks. Before, a zero size looped forever building the tile and hung the page, and a negative one threw from the canvas. A `dots` tile with a negative or NaN `radius` draws no dot rather than throwing.
  - A text command's painted bounds reach each glyph's pen step as well as its advance, so a retained group no longer cuts off the end of an underline, strikethrough or overline that letter spacing carries past the last letter.
  - `layoutMarkdown` measures its width without spreading every line into one call, which overflowed the stack on a text of a million lines or so.
  - A pasted table row keeps a tab for each empty cell before a cell with text, so `a`, an empty cell and `b` paste as `a\t\tb` rather than `a\tb`.
  - The image cache owns its bitmaps and closes each one it drops: evicted to fit its budget, released with `releaseImage`, replaced by a sharper SVG raster, or landing for a load already released. Before, it dropped them without closing them, leaving their memory until garbage collection. **A bitmap taken from the cache with `getImageBitmap` is valid only until the cache drops it**, so read it again each frame rather than keep it. A draw command still holding a closed bitmap draws nothing. Work that holds draw commands across an `await` can call the new `holdImageBitmaps()` (from `@weasel-js/renderer` and `@weasel-js/core`), which keeps what the cache drops open until the hold is released; `writePdf`, `exportPagesPdf` and `sceneToLbx` hold one themselves. A `bitmapSrc` bitmap is still its maker's and is never closed.
- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [07205dd]
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/font@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- Updated dependencies [c9fb4d6]
  - @weasel-js/font@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- c7e8680: Text fixes from an audit:
  
  - An outline face registered again while its first file was still loading no longer builds the DOM face from the old file's bytes.
  - Registering a bidi engine or shaper (`registerBidi`, `registerShaper`) after text was first drawn now lays that text out again in its picking silhouette, in `textClusters` and in retained layers; it used to keep the order and widths from before. New `textEngineGeneration()` counts those registrations.
  - `runsToMarkdown` writes markers only where a flag changes, so two adjacent italic (or bold) runs no longer come back from `markdownToRuns` as bold (or plain).
  - The text edit overlay keeps a run's screen-pixel `fontSize` and `letterSpacing` (`{ px }`): it showed the run at the node's size and dropped the override on commit.
- 082fa2f: Fix text editing and mixed-face line heights
  
  - A character typed under an armed style (Cmd+B at a collapsed caret) keeps the styling of the run it is typed into.
  - Text committed through an input method takes the armed style, and small-caps letters it typed are re-split once the composition ends.
  - A paste that ends the text with a line break keeps that break on commit.
  - A line holding two faces grows to clear the lower one's descent, as CSS does, so canvas lines no longer overlap or sit closer than the edit overlay's.
  - The scene edit overlay sizes `{ px }` font sizes and letter spacing as `kit:text` draws them, at any zoom. `TextEditScreenPose` takes a new `pxScale`.
- c675905: Type fixes from an audit:
  
  - The text edit overlay keeps a run's solid fill opacity. It wrote only the CSS color, so committing an edit dropped the opacity.
  - The overlay splits a small-caps run under `textTransform: 'capitalize'` the way the canvas draws it: a run that continues a word started in the run before it has no capital at its start.
  - A pasted weight reads as bold by `isBoldWeight`, the same line every other bold check draws.
  - `createMarkdownRenderer` underlines, strikes and overlines a small-caps word as one rule at its run's size, as the GL tier does. It drew one rule per piece, the small pieces' thinner and higher. `PositionedRun` gains `lineSize`, the size of the run a piece was cut from.
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [c7e8680]
- Updated dependencies [206b78d]
- Updated dependencies [a78c393]
- Updated dependencies [cfe8a8a]
- Updated dependencies [b93c1dd]
- Updated dependencies [5f9b5d0]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
  - @weasel-js/paint@1.18.0
  - @weasel-js/geom@1.18.0
  - @weasel-js/font@1.18.0
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [13c6f66]
  - @weasel-js/geom@1.17.3
  - @weasel-js/font@1.17.3
  - @weasel-js/paint@1.17.3
  - @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- c089c61: A justified line that ends in a space and a tab no longer gives part of its slack to that space, which hangs past the edge: the slack goes to the gaps between its words, so the line reaches the edge. Likewise a space after a tab that opens a line is not a word gap.
- cc591ff: `layoutMarkdown` hangs trailing spaces and tabs on every line, as `layoutRuns` and `measureText` do, rather than only on a wrapped one: `ab ` now measures as wide as `ab`, so a label ending in a space or before a newline no longer reports, or aligns by, the extra width.
- e6e7a72: `createMarkdownRenderer` aligns each line of a wrapped block by the context's `textAlign`, as it already placed the block. Under `left`, `start`, `right` or `end`, a shorter line used to be centered within the block; only `center` keeps that.
- d162fbb: `layoutMarkdown` and `createMarkdownRenderer` set each run in its own `fontFamily`, `fontWeight` and italic, falling back to the node's the way `resolveRuns` does on the GL tier, and track it by its `letterSpacing` after every grapheme cluster, the last included. Before, every run was measured and painted untracked in the node's family and weight. The renderer paints tracking through the context's `letterSpacing` where it has one, and a cluster at a time where it does not. `MarkdownFontOptions` gains a node-level `letterSpacing`.
  
  Breaking for a caller of `layoutMarkdown` or a writer of its callbacks:
  
  - `MeasureFn` is now `(text, font: MarkdownFont) => number`, where `MarkdownFont` is `{ fontFamily, fontWeight, fontStyle, fontSize }`. It measures glyphs only, and the layout adds tracking itself. It used to be `(text, fontSize, bold, italic)`.
  - `FaceMetricsFn` takes the run's `{ fontFamily, fontWeight, fontStyle }` in place of `(bold, italic)`.
  - `layoutMarkdown`'s last three positional arguments (`lineHeightFactor`, `faceOf`, `tabSize`) are replaced by one `LayoutMarkdownOptions` object: `{ lineHeight, faceOf, tabSize, family, weight, letterSpacing }`.
  - `PositionedRun.size` is gone. Read `PositionedRun.font.fontSize` instead, and `PositionedRun.tracking` for the run's letter spacing in px. `width` now includes the tracking.
  - The `font` the renderer sets is `fontString`'s form, with a numeric weight (`normal 700 13px sans-serif`, not `bold 13px sans-serif`).
  - `createMarkdownRenderer` and `TextRenderer` live in `markdownRenderer.ts`. The package's exports are unchanged; only a deep import of `markdownText` moves.
- fce3d09: `styleAtRange` reads two runs whose `fontSize` or `letterSpacing` is the same `{ px }` length as sharing it rather than as `MIXED`, and `applyStyleToRange` merges such neighbors. Equal `{ px }` objects were compared by identity, so runs parsed from a saved document never matched.
- d3654a1: A grapheme cluster split across two runs — a letter in one and its combining mark in the next — is now one cluster to layout: the caret no longer stops between the two, and `letterSpacing` tracks it once rather than once per side.
- Updated dependencies [32e0dd5]
- Updated dependencies [dd926dc]
- Updated dependencies [019b877]
- Updated dependencies [47679f8]
- Updated dependencies [33c0cbd]
- Updated dependencies [90024bc]
  - @weasel-js/paint@1.17.2
  - @weasel-js/geom@1.17.2
  - @weasel-js/font@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/font@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/paint@1.17.1
  - @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [52fd33e]
- Updated dependencies [454e8e1]
- Updated dependencies [d90931a]
- Updated dependencies [df080bc]
  - @weasel-js/geom@1.17.0
  - @weasel-js/paint@1.17.0
  - @weasel-js/font@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/font@1.16.2
  - @weasel-js/paint@1.16.2
  - @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Fixes to the stroke trim that shipped in 1.16.0, and a Trim row for the stroke panel.
  
  - Text ignores its stroke's trim everywhere now, not just on canvas. A trimmed text stroke used to cut each glyph's outline in PDF export (whenever a glyph was drawn as an outline), in Outline Stroke, and in Create Outlines. `resolveRuns` (text) now drops the trim, and `ResolvedRun.stroke` is typed without one.
  - SVG export writes a path stroke aligned `inner` or `outer` as its filled outline, the way it writes a variable-width stroke. It used to write it centered with a warning, so the SVG disagreed with the canvas and the PDF, trimmed or not. The path keeps its stroke at `stroke-width="0"` and records the alignment as `wzl:stroke-align`, which import reads back. Text strokes still warn.
  - An `object` pref leaf's dotted field (`'nib.angle'`) now reads and writes a field of a field. It used to read nothing and write a flat key named `nib.angle`, so the stroke panel's nib Angle and Thinnest rows never took effect. `prefObjectField` (prefs) reads one, and `prefObjectWithField` sets one, making the objects on the way and dropping one a cleared field leaves empty.
  - The stroke properties schema (core's default node properties, which draw's sidebar shows) has a Trim row after the markers: Start and End as fractions, and Pace once either is set. An edge held as a length, anchor or subpath disables its slider rather than being rewritten.
- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [25a1ff7]
  - @weasel-js/geom@1.16.1
  - @weasel-js/registry@1.16.1
  - @weasel-js/font@1.16.1
  - @weasel-js/paint@1.16.1

## 1.16.0

### Patch Changes

- f9cfd00: Degree and radian conversions in these packages use geom's `DEG_TO_RAD` and `RAD_TO_DEG` instead of
  writing `Math.PI / 180` out by hand. Results are unchanged up to floating-point rounding.
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/paint@1.16.0
  - @weasel-js/geom@1.16.0
  - @weasel-js/font@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- f1906a8: The rest of the kit's stores notify through registry's `createEmitter`: the entered group, the snap
  outcome, devtools roots and transports, kit settings, the menu host and menu controller, tool
  options, `RunSlots`, the seam preview, the HUD list, the effect runners, the symmetry controller,
  the devtools client, and forge's loupe and CSS-variable stores. A listener that throws is logged
  and no longer stops the others, and a listener unsubscribed mid-notify is no longer called; the
  menu host, `RunSlots` and the HUD list used to walk their live set. diagram, diagram-formats, menu,
  symmetry and devtools now depend on `@weasel-js/registry`.
  
  Structural comparisons that went through `JSON.stringify` use `deepEqual` instead, so key order no
  longer makes two equal values differ (theme baking, diagram export's style diffs, trial marks, path
  constraints, unit rows, toolbar dock drops). PrefSchemaEditor's three-way merge keeps
  `JSON.stringify`, because there a reordered key is an edit.
  
  New: `sameList(a, b, same?)` in `@weasel-js/registry`, whether two lists hold equal elements in
  order. `@weasel-js/react`'s `sameList` is now this function, and ui's `samePath` is an alias of it.
- Updated dependencies [507f539]
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [6544399]
- Updated dependencies [5f6111b]
  - @weasel-js/paint@1.15.2
  - @weasel-js/geom@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/font@1.15.2

## 1.15.1

### Patch Changes

- d2110bc: A baked atlas or canvas face is now shaped when its font file is registered too: call
  `registerFontOutlines` for the same family and variant beside `registerFont` or `registerCanvasFont`,
  and a registered shaper reads that file. A letter the shaping leaves as its own glyph still draws from
  the atlas. A shaped cluster (a Devanagari conjunct, an Arabic joining form, a placed mark) draws from
  its outline, and on a canvas face below the outline size from one tile the canvas tier bakes from that
  outline (`DynamicFace.requestShaped`). A baked atlas must be cut from the same file, or its advances
  disagree with the shaper's. PDF export writes such text as the shaped glyphs, where it used to leave
  the clusters out.
  
  A bracket that gives up its shaped glyph on an atlas face now draws its own glyph rather than nothing.
- 937167e: Shaped text in an exported PDF reads back as written in pdf.js and poppler more often. A glyph drawn for
  two different texts (the ka under a Devanagari i-matra and a lone ka) now takes a separate code for
  each, mapped to the same glyph, so `/ToUnicode` reads `किक` back as `किक` rather than `किकक`. A
  cluster's text goes on its widest glyph, a mark the shaper gave no advance moves the pen nowhere, and a
  right-to-left cluster's glyphs that stand for no text are drawn after the rest of the line in one span,
  so pdf.js keeps right-to-left text in one piece and poppler no longer sets a fatha off as a word.
  
  `ShapedCluster.glyphs` entries carry the shaper's `advance`.
- Updated dependencies [d2110bc]
- Updated dependencies [2992b55]
  - @weasel-js/font@1.15.1
  - @weasel-js/geom@1.15.1
  - @weasel-js/paint@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 3f13a49: New `cachedFontVariant(family, weight, style)` in `@weasel-js/font` resolves a face as `resolveFontVariant` does,
  but hands back one frozen result per face for an exact match rather than a new object every call. Text layout,
  painting and run resolution now read faces through it, so a HUD readout rewritten every frame no longer
  allocates a result per label. `resolveFontVariant` still returns an object of the caller's own on every call.
- d40f593: `@weasel-js/ui` no longer depends on `@weasel-js/bidi`. `CurvedLabel` now reorders mixed-direction text with the engine given to `registerBidi` from `@weasel-js/text`, the same one text layout uses; with none registered it keeps the text's logical order and warns once if the text holds right-to-left letters. An app showing right-to-left text in a `CurvedLabel` installs `@weasel-js/bidi` and calls `registerBidi(bidi)` once at startup. `@weasel-js/text` now exports `registeredBidi` and `warnRtlWithoutEngine`, which takes the caller's name for its message.
- d25ad30: A runs array can now be refilled in place. `clearRuns(runs)` in `@weasel-js/text` forgets what the layout and
  paint caches hold for it while leaving it filed, `resolveRunsInto(out, runs, style)` resolves into an array the
  caller owns, rewriting each run object whose optional fields match, and `textCommandFromRunsInto(cmd, …)` in
  `@weasel-js/renderer` refills a text command and its runs. Core re-exports all three.
  
  A HUD text widget now keeps one command and one runs array for its life and refills them when its text, color
  or family changes, so a readout rewritten every frame no longer allocates a command, its runs, or a cache
  entry per label. What its `draw` returned shows the widget's current text rather than a snapshot of the
  text it had then.
- Updated dependencies [3f13a49]
- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [e05ddd3]
- Updated dependencies [30bf607]
- Updated dependencies [48b6c4c]
- Updated dependencies [fce0494]
  - @weasel-js/font@1.15.0
  - @weasel-js/geom@1.15.0
  - @weasel-js/paint@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- 3c3e00b: Splitting text into grapheme clusters asks `Intl.Segmenter` only about the clusters that can span more than one code unit, so mostly-Latin text with a few marks, arrows or dashes allocates far less and runs faster. The clusters are unchanged.
- 9b0c6ee: Text laid out and painted fresh every frame, such as a HUD readout, allocates 19–28% less in the HUD benchmark. The layout and paint caches share one entry per runs array, a recycled layout hands its result object and `bounds` on to the next layout that takes its arrays, and laying out no longer boxes the numbers it passes between its own steps. A `cachedLayoutRuns` result read with `'read'` may now be the same object as a later, different layout's, as its line boxes already could; one kept with `'keep'` is unaffected.
- c5cba19: Building a text command allocates less. `resolveRuns` sizes its result up front and builds each run with its fields in one literal, `textCommandFromRuns` resolves the style into a reused object through the new `resolveTextStyleInto`, and a HUD text widget keeps its fill and style objects while its color and font hold. Additive: `resolveTextStyleInto(out, style, paint, scale)` from `@weasel-js/text` writes what `resolveTextStyle` returns into `out`, clearing `script`, `lang` and `stroke` when the new resolution has none.
- dec74a9: Laying out and painting text allocates less each call. The text caches empty the lists they refill with `pop` rather than `length = 0`, which made V8 reallocate each list on its next push, and `layoutRuns`, `orderLine`, `paintRunsInto` and the line-break scan no longer build closures over their locals, which allocated a scope on every call whether or not the closure ran. A wrap reuses one array of break opportunities from call to call. Layouts and paintings are unchanged.
- Updated dependencies [56f9771]
- Updated dependencies [4bba14d]
  - @weasel-js/font@1.14.2
  - @weasel-js/registry@1.14.2
  - @weasel-js/geom@1.14.2
  - @weasel-js/paint@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/font@1.14.1
  - @weasel-js/geom@1.14.1
  - @weasel-js/paint@1.14.1
  - @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- 38bb299: `caretIndexAt` no longer stretches a letter and its zero-width combining mark one unit into a kerned glyph after them. The mark sits where the letter's glyph ends, before the kerning pulls the next glyph back, so the cluster spanned past its own cell and its midpoint moved right by half the kern.
- ec07e24: Resolving a font variant, and resolving a text style's default selection color, no longer build a new string on each call. Results are unchanged.
- 2f3d924: Text runs can turn their glyphs. A `StyledRun`'s new `rotate` turns each of its glyphs that many degrees, clockwise, each about its own pen on the baseline, as SVG's `rotate` does; the glyphs keep their places along the line. Layout carries it on each `PlacedGlyph` as `rotate`, and the renderer draws it on every tier: atlas and canvas quads, color glyphs and outline glyphs, with painted bounds grown to hold the turned glyph. `textToPath`, `textClusters` and PDF export turn the glyphs the same way.
  
  SVG import reads `rotate` on a `<text>` or `<tspan>` instead of warning: each value turns one glyph, a glyph past the end of a list takes its last value, and a `<tspan>`'s own list wins over the text's. A list naming different angles over white space SVG collapses is reported and not read. Export writes a run's turn as `rotate` on its `<tspan>`.
  
  This adds API: `StyledRun.rotate`, `ResolvedRun.rotate`, `PlacedGlyph.rotate`, `LaidOutOutlineGlyph.rotate`, `glyphTurn`, and `penX` and `rotate` on `LaidOutQuad`. `QUAD_STRIDE` is now 11: each packed quad in `LaidOutGroup.quadData` gains its pen and its turn after `baselineY`, so code reading `quadData` by a hard-coded stride of 9 breaks.
- 2692828: New package `@weasel-js/text-shaping`: OpenType shaping through HarfBuzz. `await loadShaper()` loads its WebAssembly and resolves with a shaper; `registerShaper(shaper)` (from `@weasel-js/text`, re-exported by core) hands it to every text layout, and `layoutRuns` also takes one as `opts.shaper`. Text set in a face registered with `registerFontOutlines` from TrueType or OpenType bytes is then shaped: Arabic joins, Devanagari forms its conjuncts and places its vowel signs, marks sit where the face's `GPOS` puts them, and ligatures and the face's kerning come from the shaping. Text drawn from an atlas, or with no shaper registered, lays out as before.
  
  A shaped code point draws its whole cluster from its own pen, and the cluster's other code points take no width; `PlacedGlyph.shaped` carries what it draws. `fontVariantCaps: 'small-caps'` on a shaped face with an `smcp` feature now draws the face's own small capitals instead of synthesizing them, and `ResolvedRun` gains `fontFeatures` for it. This adds API: `registerShaper`, the `TextShaper`, `ShapedGlyph` and `ShapedCluster` types, `LayoutRunsOpts.shaper`, `ResolvedRun.fontFeatures` and `PlacedGlyph.shaped`.
- e7fca17: `@weasel-js/geom` adds `joinPaths(parts)`, which joins polygon paths into one `'nonzero'` compound path measured from the first part's origin, re-measuring any part that has another. `textToPath`, `textToPathsByPaint` and `textClusters` join their glyphs through it, so text set far from 0 keeps an origin instead of dropping it, and a decoration rule there is measured from one too. A derived path made of several parts (a blend, a repeat) joins through it as well.
- 64d4e97: Laying out text reuses the per-code-point entries it measures into, instead of allocating one object per code point each time. A HUD readout of 5,000 glyphs changing every frame allocated 5.20 MB a frame before and 4.70 after (teitou, headless Chromium, `tests/perf/hud-vs-dom.spec.ts` with `HVD_ALLOC=1`). Up to 4,096 entries are kept between layouts.
- d7d29f9: On the outline tier, a color emoji cluster no longer paints outlines for the code points before its closing one. A keycap such as 1️⃣ set in an outline-only face drew its digit and its variation selector under the color glyph; `paintRuns` now skips any code point whose cell has `drawsInk: false`, as `textClusters` already did.
- 5af16a6: `@weasel-js/text` exports `glyphOutlineAt(d, glyph, dx, dy)`, which sets a glyph's em-space outline data where the
  renderer's outline tier draws it: wound positive, grown for synthetic bold, and sheared for synthetic italic.
  `textToPath` and `textClusters` already placed glyphs this way. `@weasel-js/pdf` now does too, so a glyph it draws
  as an outline is wound positive whichever way its face winds it, and glyphs from faces that disagree on winding fill
  where they overlap under nonzero, as they do on the canvas.
- 966c37f: `writePdf` exports shaped text as the glyphs its shaper chose. Before, a shaped run was written one code point at a time, so Arabic lost its joining forms and Devanagari its conjuncts, and every code point of a cluster drew its own glyph on top of the one the cluster drew. Now each cluster's glyphs are written by glyph index where the shaper set them, a mark lifted off the baseline with `Ts`. A cluster of one glyph reads back through `/ToUnicode` as all of its code points (क्ष copies as क्ष); a cluster `/ToUnicode` cannot give back, such as a letter drawn as a body and its dots, is wrapped in `/ActualText` with its text. A face that cannot be embedded draws the shaped cluster's outline rather than each code point's.
  
  This adds API: `ShapedCluster.text`, the text a cluster's glyphs stand for.
- d68c4f8: `glyphIn` and `resolveGlyph` take an optional object to write their answer into, which they then return, so a caller that copies the fields out at once allocates nothing a code point. Text layout uses it: a HUD readout of 5,000 glyphs changing every frame allocated 4.70 MB a frame before and 4.48 after (teitou, headless Chromium, `tests/perf/hud-vs-dom.spec.ts` with `HVD_ALLOC=1`).
- 058fcdf: `serializeSvg` without a `textLayout` now writes a text node's lines where weasel lays them out, for any face the font registry has measured. `dominant-baseline="text-before-edge"` sets the face's ascent on the box top, where weasel's layout first puts half the leading, so every line sat that far off (Inter at 24px: 2.3 up at line height 1.4, 2.5 down at 1.0); a `dy` on the `<text>` now moves them by it. A face nothing measured is written as before. New in `@weasel-js/text`, re-exported by core: `halfLeadingFor(family, weight, style, fontSize, lineHeight)`.
- 880f2b0: Text Along Path draws underline, strikethrough and overline. `textClusters` gives each cluster the decoration rules crossing its slot (`TextCluster.rules`), and a path effect item can carry them as `bands` (`EffectBand`); `textAlongParts` joins alike bands on neighboring items into one ribbon that bends with the path, where the glyphs themselves stay rigid.
- 4a8b5be: A laid-out cell's `advance`, and a placed glyph's `step`, now include the kerning before the glyph to its right, so a cell ends at its right neighbor's `x` and the cells tile the line, as `LaidOutCell`'s doc already said. They used to leave it out, so a kerned pair's cells overlapped or left a gap. A combining mark that takes no room keeps an advance of 0, and the glyph it sits on takes the kerning. Caret snapping, text along a path, and two decoration rules meeting at a run boundary now follow the painted glyphs. A consumer that added the kerning back itself will now count it twice.
  
  svg import's right-to-left glyph lists now read each glyph's right edge from the glyph's own advance, so they place glyphs where they did before.
- 32889fc: `textClusters` remembers its result per data object: the same data, width and scale return the same array until a face or glyph changes, so text along a path no longer lays its source out again on every frame of a drag. Treat the returned array as read-only.
- 1fb8193: A text's `lang` now reaches more than the shaper. `textTransform` and synthesized small caps map case in the run's language, so `i` uppercases to `İ` under `tr`; `transformRunTexts` takes the languages as an optional third argument, `smallCapsText` as a third and `isSmallCapsLetter` as a second, and a tag `Intl` rejects maps as no language. The edit overlay sets the `lang` attribute from the node's style, and each run span from its run, and reads a pasted span's `lang` back as the run's. SVG export writes `xml:lang` on `<text>` and `<tspan>`; import reads `xml:lang` or `lang`, inherited from any ancestor onto the node and a `<tspan>`'s own onto its run. This adds API.
- ab41dea: A run and a node's `TextStyle` take `lang`, a BCP 47 tag (`'sr'`, `'ur-PK'`), and a shaped run is shaped in that language, so a face's forms for it are drawn: Serbian Cyrillic italics, Urdu digits, a Sindhi meem. A run's own `lang` overrides the node's. `TextShaper.shape` and `@weasel-js/text-shaping`'s `Shaper.shape` take it as an optional fourth argument, `language`, which `@weasel-js/text-shaping` sets on the HarfBuzz buffer. Two layouts differing only in language are cached apart. This adds API.
- f645651: Text rewritten every frame stops allocating its layout and quad arrays. Adds API: `dropRuns(runs)` tells the text caches a runs array will not be laid out again, and `cachedLayoutRuns` and `cachedPaintRuns` take a last argument, `'keep'` (the default) or `'read'`, for a caller that is done with the result before its next call. A layout that no runs array files, that the structural list has let go, and that every caller only read gives its arrays to the next layout and painting of the same size. The renderer reads; a HUD text widget drops the runs it replaces. Results are unchanged.
- 5399b45: Laying out, painting and resolving text allocates less per call: line breaking reuses its lines, sums and entry lists from one layout to the next instead of copying the entry that opens each line, painting reuses its group slots, and resolving a style or a run no longer builds an empty object for each optional field it leaves out. No result changes.
- 55375c0: Re-laying out text allocates less each call: `measureRuns`, `breakLines` and the grapheme and line-break scans refill their reused lists in place instead of emptying and regrowing them, and `measureRuns` walks runs and code points without a closure or a string per code point. Layouts are unchanged.
- 486ff61: A layout the caches recycle now hands its line boxes, and its paintings their groups and result objects, to the next layout and painting, so text rewritten every frame (a HUD readout) stops allocating them. A recycled layout's `lines` array and boxes belong to the next layout from then on; as before, only a layout no runs array files and no caller kept is recycled. The result of `cachedLayoutRuns` is still a new object for every layout. `paintRuns` and `layoutRuns` called directly return fresh objects as before.
- 23dcddf: A shaped ligature spanning several letters (`fi`, Arabic lam-alef) splits its advance evenly across them, so a caret between two of its letters stops inside it rather than at its end. Each letter's first code point takes a share; right to left, where the opening letter is drawn rightmost, its glyphs shift left so the ligature lands where the shaper put it.
- f2acefd: Painting text builds no key strings for text that is new every frame. `cachedPaintRuns` builds a painting's key only once a second runs array asks the same layout for one, and keeps a runs array's own painting without a `WeakMap` per array. `paintRuns` groups glyphs by comparing their face, tier, page and run, and builds a run's paint string only to compare glyphs of different runs. It also builds no glyph cursor per painting, and no rule painter for text with no decoration. What is painted, and how it is grouped and shared, is unchanged.
- 95eb9d3: Drawing a text command whose runs and options have not changed builds no strings and no style object. `cachedLayoutRuns` compares a runs array's last options field by field before building its variant key, `cachedPaintRuns` answers a runs array asked again at the same outline threshold without building its paint key, and `drawText` reads the four style fields it lays out with instead of resolving the whole style each frame.
- ff3c2ad: A line laid out without a bidi engine no longer builds two arrays for its order: every line of one length shares one frozen order. Nothing laid out changes.
- b0d5f18: `cachedLayoutRuns` no longer builds a string of every run's text to look a fresh runs array up by its content. It hashes the runs and compares a matching entry field by field with the runs that filled it, so text whose content changes every frame, such as a HUD readout, leaves no key behind for the collector each frame. Layouts are shared exactly as before. The cache now holds the runs it compares against, so a run must not be mutated after it is laid out, as the identity key already required of its array.
- Updated dependencies [79357fc]
- Updated dependencies [e1bbdcd]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [b142892]
- Updated dependencies [ec07e24]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [783756a]
- Updated dependencies [b0a55a6]
- Updated dependencies [e7fca17]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [9ef7751]
- Updated dependencies [d68c4f8]
- Updated dependencies [2e4943e]
- Updated dependencies [8e2c8c8]
- Updated dependencies [78213f7]
- Updated dependencies [0fc0e50]
- Updated dependencies [dc6f83a]
- Updated dependencies [7507e13]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/font@1.14.0
  - @weasel-js/paint@1.14.0
  - @weasel-js/geom@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- 9a76fb5: A text layout holds its code points in columns of numbers, and painting it reads them there, so text re-laid out every frame — a HUD readout — no longer leaves a cell, a placed glyph and a quad object per glyph for the garbage collector. A line's `cells` and `glyphs` and a group's `quads` read as before, built the first time something reads them. A `LaidOutGroup` gains `quadData`, its quads packed `QUAD_STRIDE` (exported) numbers each, which is what the renderer draws from, and a color group gains `colorGlyphs`.
- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0
  - @weasel-js/font@1.13.0
  - @weasel-js/paint@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/font@1.13.0-rc.0
  - @weasel-js/paint@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- 13e597d: Text can follow a path. `@weasel-js/geom` adds a `'path'` track shape (`pathShape`), a `side` override on `trackRun`,
  and `placeAlongRun`, which turns item lengths into places along a run, in `RunOrder` `'reading'` or `'track'`.
  `TrackShape` gains a required `closed` member, so a shape implemented outside geom has to add it.
  `runPlaces` and `runLength` moved there from `@weasel-js/ui`, which re-exports `runPlaces` by name, so its curved rows
  come from geom's placement. `measurePath` takes `keepCorners`. `@weasel-js/text` adds `textClusters`, a line's
  grapheme clusters as outlines with their advances. `@weasel-js/core` adds the `textAlong` path effect; every effect
  takes `hideSources`, effect sources can carry a list of items, curved text is derived again when a font loads, a
  hidden source is edited through its effect, and Delete, Cut and Expand now remove an effect's hidden sources with
  it. A committed in-place text edit is labeled "Edit text" in history.
  `@weasel-js/path-tools` adds Text Along Path (Alt+Shift+X), Release and Set Path. `useTextEdit` in
  `@weasel-js/text-dom` gains `onDraft`.
  
  <!-- bump-approved: minor: maintainer — 1.12.0 release requested 2026-10-22 -->
- 24f2495: An absent fill or stroke now means none everywhere, read through `resolveFill` and `resolveStroke`. This breaks three things that used to fill in a default:
  
  - **A text node built without a `fill` now draws no glyphs.** Write `fill: { paint: solid('#000') }`, or `DEFAULT_TEXT_FILL`, now exported from `@weasel-js/text` and `@weasel-js/core`. `DEFAULT_TEXT_STYLE.fill` is `null`. The text insert, the sticky note and SVG import write black themselves.
  - **A derived part with no `fill` or `stroke` no longer takes its node's.** Write `INHERIT` (`'inherit'`) for that; `DerivedPart` allows it, and `resolvePartPaint` is the one reading of a part's paint.
  - **`diagramShape` drops its `defaultFill` and `defaultStroke` options.** An outline paints what its data names; `diagramScene` already writes the default style onto every node. SVG import writes SVG's initial black onto text that names no fill, and SVG export writes `fill="none"` for text that has none.
  
  `setFill` and `setStroke` write None as a record with no `paint` rather than `null`, so a stroke keeps its width and dash; a `paint: null` passed when the gesture starts used to be read as no paint given and painted the default color. The selection panel shows a fill or stroke paint as a paint, None or Mixed, never unset; `nestedPaintValue` is that reading. Booleans, Outline Stroke and the character bar read a fill with no paint as unfilled. Core re-exports `resolveFill`, `resolveStroke`, `INHERIT` and their types.
- Updated dependencies [dbd6711]
- Updated dependencies [b571ad6]
- Updated dependencies [13e597d]
- Updated dependencies [400b393]
- Updated dependencies [40d87f7]
- Updated dependencies [78f29de]
- Updated dependencies [2c52cc5]
- Updated dependencies [94ebd35]
- Updated dependencies [3bf5edb]
  - @weasel-js/geom@1.12.0
  - @weasel-js/paint@1.12.0
  - @weasel-js/font@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- c29ac84: New package, `@weasel-js/pdf`: `writePdf` turns draw commands into a PDF document — vector paths, gradient shadings, images, and fonts embedded whole so text can be selected and copied. `@weasel-js/font` adds `fontEmbedding` and the `FaceEmbedding` type, and a custom outline parser can supply one through the new optional `OutlineFace.embedding`; the built-in parser offers none for a WOFF file. `@weasel-js/renderer` exports `markerDrawCommands`, `commandsBounds`, `isOwnComposite`, `applyColorMatrix` and `composeColorMatrix`, and `resolveStrokeLengths` takes `{ quantize: false }`; `@weasel-js/text` exports `syntheticBoldOffset` and `emboldenGlyphD`; `@weasel-js/diagram-formats` adds `exportPagesPdf`, every page of a diagram as one PDF.
- 71d4416: Synthetic-bold text reaches the outline tier. Past the outline threshold, a glyph faked bold from a
  lighter face used to stay on the distance field; it is now drawn as geometry, its outline grown by
  the distance the field's threshold shift moves the edge, so it is as heavy on either side of the
  threshold. A stroked synthetic-bold run, which stayed on the atlas unstroked, is now stroked. A
  grown glyph's `LaidOutOutlineGlyph.d` holds the grown outline, and its `key` names the growth.
  
  `@weasel-js/geom` gains `pathToD`, the inverse of `pathFromD`, also exported from `@weasel-js/core`.
  `@weasel-js/svg`'s `serializePathD` is now that function.
- cee04b9: A stroke on synthetic-bold text traces only the glyph's edge. The grown outline overlapped itself where grown parts met and looped at some inside corners, which a fill hides and a stroke drew as stray lines inside the glyph. New in geom: `mergeRegion`, which redraws a nonzero region as its outline alone, cutting contours where they cross and keeping only the pieces with fill on one side, curves kept as curves.
- f148f50: Laying out and drawing text that changes every frame makes about 40% less garbage: 6.0 MB a frame against 9.7 for 5,000 glyphs of HUD readout. `paintRuns` no longer builds a group key string for a glyph keyed like the one before it, `lineDecorations` no longer builds a paint key for undecorated text, `measureRuns` makes one entry object a code point instead of two, and the renderer passes each glyph quad to its batch as an object rather than as fifteen numbers V8 had to box.
- Updated dependencies [4d99526]
- Updated dependencies [13fc67f]
- Updated dependencies [50da815]
- Updated dependencies [0f455dc]
- Updated dependencies [15efc86]
- Updated dependencies [c29ac84]
- Updated dependencies [07b686c]
- Updated dependencies [041bc38]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
  - @weasel-js/geom@1.11.1
  - @weasel-js/font@1.11.1
  - @weasel-js/paint@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 66c7bde: `LaidOutLineBox` gains `justified`: whether `justify` spread that line's slack across its word gaps. It is false for a line that closes its paragraph, and for one with no gap or no slack.
- 1be2ea9: New `deepEqual(a, b, { undefinedAsAbsent? })` in `@weasel-js/registry`: structural equality over arrays and plain objects from any realm, with every other value — a function, a class instance, a `Date` — equal only to itself. `undefinedAsAbsent` reads a key holding `undefined` as missing. `useCommand`, the schema editor's attribute aggregation, the selection panel's shared value, and text's range styles now all compare with it, in place of four private copies. Two of those copies compared a class instance field by field, and now compare it by identity: `useCommand`'s options and the schema editor's attribute values.
- e562d4b: An emoji drawn larger than its 48px bake no longer blurs. The renderer asks the dynamic atlas for the cluster baked again at the power of two above its on-screen size, up to 384px, and samples that over the same box once it lands; until then it draws from the sharpest bake it has. These bakes sit on pages of their own (`sharpColorPageTextureId`, `syncSharpColorPageTexture`), which empty alone when they fill, so the base bakes and the field pages are untouched. `sharperColorGlyph` is the lookup, `rasterizeColor` takes the size to draw at, and a color group's `LaidOutQuad` carries its glyph record as `colorGlyph`.
- 7a31f9d: `textToPath` and `textToPathsByPaint` outline synthetic-bold text instead of throwing. A glyph whose weight is faked from a lighter face grows by the distance the renderer's field shift moves its edge (`SYNTH_BOLD_AMOUNT` of the field's span per texel of the atlas, 0.01 em a side on Inter's), with mitered corners and its curves kept. The `'synthetic-bold'` `TextOutlinesFailure` reason is removed, which breaks code that names it.
  
  New in `@weasel-js/geom`: `growRegion(path, distance, { join, miterLimit, tolerance })`, a filled region grown outward without a boolean. Each contour is offset, curves stay curves, and the grown contours overlap where they meet, filling once under `'nonzero'`. New in `@weasel-js/font`: `SYNTH_BOLD_AMOUNT` (moved from the renderer) and `syntheticBoldGrowth(source, family, weight, style)`, the growth in em for the atlas serving a face.
- Updated dependencies [304f53a]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [5338358]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [8374354]
- Updated dependencies [5adbb76]
- Updated dependencies [63b310c]
- Updated dependencies [ebb8804]
- Updated dependencies [fb75358]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [7afe8cd]
- Updated dependencies [71c079d]
- Updated dependencies [dcca70c]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [c2048de]
- Updated dependencies [e562d4b]
- Updated dependencies [9073669]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1faab2d]
- Updated dependencies [d705830]
- Updated dependencies [329aa39]
  - @weasel-js/registry@1.11.0
  - @weasel-js/geom@1.11.0
  - @weasel-js/paint@1.11.0
  - @weasel-js/font@1.11.0

## 1.10.1

### Patch Changes

- cbd5b4d: `@weasel-js/geom`'s six-number affine type is `Affine`, no longer `Mat3`. It sat one capital letter from `mat3`, the namespace over the nine-element column-major `GlMat3` a GL uniform takes, and the two are different matrices. `mat3.toAffine` and `mat3.fromAffine` already named the conversion this way.
  
  Breaking: `import type { Mat3 } from '@weasel-js/geom'` becomes `import type { Affine }`. The values are unchanged, and so are the free functions beside the type (`identity`, `multiply`, `invert`, and the rest).
- 924edc4: Kerning reads through a nonspacing combining mark: in `A`, U+0301, `B` the `B` is kerned against the `A`, as it is in `AB`. The mark used to take the pair's kerning away, so an accented letter written as two code points set the next letter wider than the same letter precomposed. Text holding such marks can measure narrower than before.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- f5870a4: `textToPath` refuses text holding an emoji with a reason of its own, `'color-glyph'`, added to `TextOutlinesFailure`. It used to throw `'no-outlines'` with a message asking for outlines to be registered for a fallback face, which cannot help: an emoji is a picture in its own colors and has no outline. An emoji still waiting for its bake was left out of the path without an error, and is now refused the same way.
- Updated dependencies [cbd5b4d]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [ee59ccd]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [d8b51a4]
- Updated dependencies [62e766c]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
  - @weasel-js/geom@1.10.1
  - @weasel-js/font@1.10.1
  - @weasel-js/paint@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- a86d79f: geom: the anchor-set edits live here now (`editAnchorSet`, `translateAnchorBy`, `moveHandleTo`, `insertAnchorOnSegment`, `deleteAnchorsAt`, `openSubpathAt`, `segmentAt`, `anchorsInRect`, `anchorAt`, `anchorCount`, `locateAnchor`, `flatAnchorIndex`, with `AnchorSet`, `AnchorRect`, and `SegmentHit`), beside `pathInWorld`, `pathInPoseFrame`, `worldEditToStorage`, and `PathInWorldPose`. `nearestPathAnchor`, `reverseAnchors`, and `PathAnchorHit` are exported here; they were not exports of `@weasel-js/core` before.
  
  text: `textToPath`, `textToPathsByPaint`, `loadTextOutlines`, and `TextOutlinesError` live here now, with `TextOutlineSource`, `TextNodeSource`, `TextPaintPath`, `TextToPathOptions`, and `TextOutlinesFailure`. `SYNTHETIC_ITALIC_RADIANS`, the lean a faked italic takes, is exported here; it was not an export of `@weasel-js/core` before.
  
  `@weasel-js/core` still exports every name it did before.
- 99553f7: Fixes: the canvas-2D text paths read a tab as one space, where `layoutRuns` runs it to the next stop. `measureText` and `layoutMarkdown` now measure and wrap a tab to its stop, `tabSize` spaces apart (default 8), so both end a line where the GL tier does. This changes behavior, on an agent's judgment: the alternative was to keep the canvas's own reading of a tab.
  
  - `layoutMarkdown` returns a tab as a `PositionedRun` of its own, as wide as its advance, so `createMarkdownRenderer` paints what follows at the stop and a rule runs across it. It takes `tabSize` as a seventh argument, and `MarkdownFontOptions` gains `tabSize`.
  - Adds API: `MeasuredText.spans`, each line's text split at its tabs with the x every piece starts at (type `MeasuredSpan`). `fillText` still draws a tab as a space, so a painter that fills `lines[i]` whole misplaces what follows a tab; fill each span at its `x` instead.
- d675fed: Fixes: emoji painted as flat silhouettes in the text's fill color, and an emoji of several code points painted as its parts (`👍🏽` a thumb and a swatch, `🇨🇦` two letters, a joined family three people). A grapheme cluster with emoji presentation is now one glyph, rasterized whole through a 2D canvas, kept in its own colors on RGBA pages of the dynamic atlas, and painted untinted. It takes only the opacity of the text's fill, and shares a draw with the text around it.
  
  Behavior change: this applies to every run, whatever tier serves its text, unless the fallback policy is `'none'` and the run is not on the canvas tier. A cluster's advance is now the platform's for the whole cluster, so text holding emoji measures and wraps differently than before. In `LaidOutLineBox.cells`, an emoji's closing code point holds the whole advance and `drawsInk`; the code points before it have no width and `drawsInk: false`.
  
  Adds API, `@weasel-js/font`: `resolveColorCluster(resolved, family, weight, style, cluster)`, `DynamicFace.requestCluster(text)`, `BmFontChar.color`, `syncColorPageTexture(sink, page)`, and `colorPageTextureId(page)`. `@weasel-js/text`: `LaidOutGroup.source` gains `'color'`.
  
  Breaking for an implementer of `GlyphTextureSink`: the interface gains `uploadRGBA` and `subImageRGBA`. Breaking for a reader of `LaidOutGroup.source` that treated everything but `'outline'` as a distance-field atlas: a `'color'` group's quads sample a color page.
- d635e84: Fixes: a combining mark was never drawn from an atlas. A glyph with a rect and no advance, which is what a combining accent is, was given no quad, so `e` followed by U+0301 painted a bare `e`. It is drawn now, where its offsets put it.
- 3777548: Fixes: a character the layout had no glyph for was drawn on top of the next one once text grew past the outline threshold. With the fallback policy set to `'none'`, a code point missing from the atlas gets an empty, zero-width slot; above `outlineMinSize` the painter still asked the outline face for it and drew what it found there. An empty slot now draws nothing at any size.
- 3a92afc: Breaking: the paint model's serialized shape changed in three ways, and its type names in two. Nothing reads the old shapes.
  
  **A fill is a record holding a paint, as a stroke is.** Every `fill` slot now takes a `Fill`, `{ paint?: Paint }`, where it took a bare paint: node data, draw commands (`CommandFill`), text styles and runs, and the affordance and overlay paint options. `fill: { color: '#abc' }` becomes `fill: { paint: { color: '#abc' } }`, beside `stroke: { paint: { color: '#000' }, width: 2 }`. `fill: null` still means no fill, and a fill with no `paint` paints nothing. `commandFill(fill, box)` resolves a node's fill for a draw command the way `commandStroke` resolves its stroke; resolving a bare paint is `commandPaint`.
  
  **A paint names its variant under `kind`, not `fill`.** `{ fill: 'linear-gradient', … }` becomes `{ kind: 'linear-gradient', … }`, the word the paint-kind registry already used. A solid still omits it. `asPaint` takes `{ kind: string }`.
  
  **Each built-in tile is its own paint kind.** `{ fill: 'pattern', pattern: { tile: 'hatch', color, lineWidth }, units }` becomes `{ kind: 'hatch', color, lineWidth, units }`, and likewise `crosshatch`, `dots`, and `chunks`. A tile a consumer rasterized itself is `{ kind: 'texture', texture: handle }`. `TilePatternSpec` is now a union keyed on `kind`, so a tile's own fields are checked instead of being optional on every tile. An SVG exported before this change carries its tiles in the old shape and loses them on import, with a warning.
  
  Follows from the fill record: `DEFAULT_SHAPE_FILL` is a `Fill`, `createPathLayer`'s `getFill` returns a `CommandFill`, `setFill` and `setFillOpacity` write the record, and the default node properties describe `data.fill` as an object with one `paint` field, as `data.stroke` is. A node whose `fill` is a string or a bare paint now paints no fill. `SelectionPanel` built from those default properties no longer offers "None" for a fill, since it offers none for a paint nested in a record; clearing one goes through the `setFill` action.
  
  A tile paint has a `color`, so `'color' in paint` no longer means solid. `isSolidPaint(paint)` answers that.
  
  Renames: `FillStyle` is `Paint`, and `GradientUnits` is `PaintUnits`. The paint types named as fills are named as paints: `GradientPaint`, `MeshGradientPaint`, `CommandPaint`, `PosedPaint`, and `SolidPaint`, with `isGradientPaint` and `isMeshGradientPaint`. `isPatternSpec` is gone; `isTilePaint` and `isPatternPaint` replace it.
  
  Adds API: `Fill`, `CommandFill`, `commandFill`, `PatternPaint`, `TilePaint`, `TexturePaint`, `TileKind`, `PatternPlacement`, `TILE_KINDS`, `isTileKind`, `isTilePaint`, `isPatternPaint`, `isSolidPaint`, `tileSpecOf`, `patternPlacementOf`, and `seedTile`. A paint kind can name a `family` (`PaintKindFamily`); kinds sharing one are a single segment in `PaintInput`'s kind bar, and the built-in tiles and `texture` share `patternFamily`.
- a428b54: Fixes: a family with outlines registered and no atlas dropped any character its face lacks, with no warning, so an em dash or an emoji in it took no room and drew nothing. `layoutRuns` now escalates that character to the dynamic canvas tier under the fallback policy, as a run set from an atlas already did, and names it in the usual one-time warning when nothing can draw it.
- 27b827e: text: the run algebra lives here now: `styleAtRange`, `applyStyleToRange`, `patchRangeStyle`, `effectiveRangeStyle`, `rangeWeight`, `setFlagOverRange`, `nodeHasFlag`, and `unboldPatch`, with the `RangeStyle`, `RunStylePatch`, `StyleKey`, `FlagKey`, and `SetFlagResult` types. `runsCarryStyling` and `supersededKey` are exported beside them. None of them needed a scene. The `MIXED` sentinel and its `Mixed` type moved to `@weasel-js/registry`, and text exports them too. `@weasel-js/core` still exports every name it did before.
- b76089a: text: `pointInTextPose`, `caretIndexAt`, `fitTextPose`, `renderLabel`, `defaultLabelTextRenderer`, and `isTextData` live here now, with the `PointInTextPoseOpts`, `FitTextPoseOptions`, and `LabelOptions` types. None of them needed a scene. `@weasel-js/core` still exports every one of them.
- 54242f0: Breaking: `layoutRuns` no longer returns `groups` or `decorations`, and no longer takes `outlineMinSize`. It places glyphs and reads no paint; `paintRuns(laid, runs, { outlineMinSize })` derives what to draw for a layout and returns `{ groups, decorations }`.
  
  ```ts
  const laid = layoutRuns(runs, opts);
  const { groups, decorations } = paintRuns(laid, runs, { outlineMinSize });
  ```
  
  `cachedPaintRuns` is the memoized form, beside `cachedLayoutRuns`. A layout's lines each carry `glyphs`, one `PlacedGlyph` per code point in visual order, which is what `paintRuns` and `textToPath` read. The `LaidOutGroup`, `LaidOutQuad`, `LaidOutOutlineGlyph`, and `LaidOutDecoration` shapes are unchanged, and groups still come in the order their first glyph appears.
  
  The layout cache no longer keys on a run's fill, stroke, or decorations, or on the outline threshold, so two runs arrays that differ only there share one layout. It also survives a dynamic glyph bake landing: `faceGeneration()` in `@weasel-js/font` advances when faces change and holds still for a bake, where `glyphGeneration()` advances for both.
  
  Paint identity is structural, and has one definition. `paintKey`, `strokeKey`, `fillHasInk`, and `strokeHasInk` are new in `@weasel-js/paint`. Two equal gradients built separately are one paint, so text runs filled with them share a group where each used to get its own. `textToPathsByPaint` now groups a zero-width or unpainted stroke with no stroke.
  
  `@weasel-js/font` gains `metricsOf(resolved)`, the advances, kerning, and baseline of whichever tier a face resolved to, and `glyphIn` / `resolveGlyph`, which find one code point's glyph in that tier and then in the dynamic tier. Layout's missing-glyph and no-metrics warnings moved there and read `weasel:` where they read `weasel layoutRuns:`; `_resetFontRegistryForTests` and `_resetFallbackForTests` clear them. `@weasel-js/text/test-seams` gains `_resetBidiWarningForTests`.
  
  Fixes:
  
  - A run whose fill holds no paint (`fill: {}`) drew black from an atlas or the canvas tier. It now draws nothing, as `fill: null` does.
  - A run set in a canvas-tier family reported `drawsInk: true`, with no warning, for a code point its face could not rasterize. It now reports `false` and warns once, as an atlas run that escalates to the canvas tier does.
  - A default-ignorable code point (a joiner, a variation selector, a zero-width space) that the canvas tier serves as no advance and no ink is a glyph, not a miss. An atlas run that escalated one warned that it had no glyph and dropped the letter spacing of the cluster it closed; it now does neither.
  - A zero-advance glyph that escalated to the canvas tier was reported as missing until its bake landed.
  - A family the registry had already warned "will not render at all" about got a second, no-metrics warning from layout.
  - Text made only of Arabic-Indic digits or Arabic number signs triggered the "right-to-left characters but no `bidi` engine" warning, though it lays out the same with an engine. So did left-to-right text holding a byte order mark, an Arabic comma, or an ornate parenthesis.
  
  Adds to the `@weasel-js/core` barrel: `paintRuns`, `cachedPaintRuns`, and the types `LaidOutCell`, `PlacedGlyph`, `PaintRunsOpts`, and `PaintedRuns`.
- Updated dependencies [a86d79f]
- Updated dependencies [1837952]
- Updated dependencies [5149cce]
- Updated dependencies [126116b]
- Updated dependencies [b1f7521]
- Updated dependencies [d675fed]
- Updated dependencies [18547a3]
- Updated dependencies [06003a5]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [b260415]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [335f192]
- Updated dependencies [7b9de2d]
- Updated dependencies [ea54a64]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [bbb538e]
- Updated dependencies [54242f0]
- Updated dependencies [6073365]
- Updated dependencies [46fcc7e]
- Updated dependencies [a297730]
  - @weasel-js/geom@1.10.0
  - @weasel-js/font@1.10.0
  - @weasel-js/paint@1.10.0
  - @weasel-js/registry@1.10.0

## 1.9.4

### Patch Changes

- 455c865: `layoutRuns` with a `bidi` engine analyzed text containing line breaks as one paragraph, so punctuation opening a line could jump to the wrong end because of the line above it, and an unclosed override or embedding kept applying after the break. Each hard-broken line is now its own paragraph, and under `direction: 'auto'` takes its direction from its own first strong character.
- 663248a: A click no longer places the caret inside a grapheme cluster. `LaidOutCell` gains `clusterEnd`, true on the code point that closes a cluster, and `caretIndexAt` stops only after such a cell: never between a letter and its combining mark, between the parts of a joined emoji or a flag, or before a variation selector.
- 29f94d8: `layoutRuns` put every glyph of a gradient- or pattern-filled run in a draw group of its own, so a 500-character run was 500 draws. Glyphs sharing one paint object now share a group, as solid-filled ones do.
- 7edfaf5: `cachedLayoutRuns` could hand back a layout made for different options: its key left out `direction`, the `bidi` engine, and a run's `strutSize`. A call differing only in `direction` or in whether an engine was passed got the earlier call's lines, and a shrunken run (`fontScale`) could share a line height with plain text of the same size. All three are now part of the key.
- 0ec7cc1: Three edge cases in the markdown run helpers. `markdownToRuns` with a custom grammar whose shortest marker is longer than one character (`~~`) treated a lone `~` as that marker and swallowed the character after it; a delimiter run too short for any marker is now literal text. `runsToMarkdown` wrote an empty bold run as `****`, which reads back as "bold on" for everything after it; empty runs are now skipped. `layoutMarkdown` reported `width: -Infinity` for runs with no characters and now reports 0.
- fa14b97: With a `bidi` engine, a bracket in right-to-left text whose mirrored form is missing from the run's atlas was drawn as an arbitrary patch of that atlas: `layoutRuns` took the mirrored glyph from the fallback tier but kept sampling the original texture. The mirrored glyph is now drawn from the tier that served it. Under the `'none'` fallback policy the bracket stays unmirrored, as before, without the warning that claimed it was skipped.
- 0a83dfb: Right-to-left text lays out in visual order everywhere once a bidi engine is registered: `registerBidi(bidi)` (from `@weasel-js/text` or `@weasel-js/core`, with `bidi` from `@weasel-js/bidi`) gives `layoutRuns` an engine to fall back on when its options carry none, so painting, picking, the caret, `measureTextBounds`, and `textToPath` all reorder.
  
  An omitted `direction` now means `'auto'` for alignment as well as for reordering: each paragraph's first strong character decides which edge `start` and `end` are. `TextStyle.direction` and `LayoutRunsOpts.direction` accept `'auto'`, `ResolvedTextStyle.direction` defaults to it, and a text command carries `direction` and the unresolved `align`. `paragraphDirection(text, direction)` answers which way a text reads.
  
  Breaking for a custom engine: `BidiResolver` gains `baseLevel(analysis)`, which `@weasel-js/bidi`'s `bidi` implements. `TextDrawCommand.align` and `TextPoseLayoutInput.opts.align` may now be `start`, `end`, or `justify`.
  
  The edit overlay states the same direction in CSS, and `@weasel-js/svg` writes the direction a text actually reads in and keeps a stated `ltr` through a round trip.
- 245a3a3: Two placement fixes in `layoutRuns` with a `bidi` engine. A wrapped line in a right-to-left paragraph ended in a space that was drawn at the left but subtracted from the right, so each wrapped line poked one space past the aligned edge; the space now hangs off the left. And a character the engine removes from the visual order (a zero-width joiner, a soft hyphen, a bidi control) reported its cell at the far end of the line; it now sits beside the character it follows.
- e98e95b: A run can carry no fill: `StyledRun.fill` accepts `null`, which `resolveRuns` keeps as unfilled where it used to read it as "inherit the node's". The range algebra reads and writes it (`styleAtRange` reports `null`, a `{ fill: null }` patch unfills the range, `undefined` still clears back to inheriting), the edit overlay carries it through an edit, and `@weasel-js/svg` writes it as `<tspan fill="none">` and reads that back.
- 7e1ecc6: `layoutRuns` lays a tab out: U+0009 advances to the next tab stop from the start of its line, where it used to go to glyph lookup and come back zero-width or as whatever the canvas measured. Stops are `tabSize` spaces apart (a new layout option, default 8, as CSS `tab-size`), a tab counts toward the width a line wraps by, and a trailing tab hangs past the aligned edge the way a trailing space does.
- 87f162f: `layoutRuns` gave the first space of a line no width and every later one its full advance, so `" AB"` drew `A` at 0 and `"  AB"` one space in. Every leading space now takes its advance, at the start of the text and after a hard break, which is what the edit overlay's `white-space: pre` shows; text indented with spaces no longer shifts left by one space when an edit commits. A line that opens with spaces is that much wider and its glyphs that much further right.
- b3b209e: `TextStyle.tabSize` sets the distance between tab stops for a text node, in spaces (default 8). It reaches the painter, `layoutTextPose`, `measureTextBounds`, and the edit overlay's CSS `tab-size`, and `@weasel-js/svg` keeps it in `data-weasel-tab-size`. `measureText` and `layoutMarkdown` leave a hanging tab out of a wrapped line the way they leave out a hanging space.
  
  `@weasel-js/svg` reads a `<text>` another writer left without a `direction` as `ltr`, which is what SVG means by it; text weasel wrote keeps an omitted direction as the text's own.
- Updated dependencies [d99eb26]
- Updated dependencies [9ad839d]
- Updated dependencies [a843f5a]
- Updated dependencies [a7c9133]
- Updated dependencies [c289df7]
- Updated dependencies [f66ec41]
- Updated dependencies [1896646]
- Updated dependencies [ccf595e]
- Updated dependencies [546fd8a]
- Updated dependencies [310c9db]
- Updated dependencies [ad0b554]
- Updated dependencies [7da269f]
- Updated dependencies [f21325d]
- Updated dependencies [bb5c5dc]
- Updated dependencies [04caa20]
- Updated dependencies [a8d8efb]
- Updated dependencies [9e51015]
- Updated dependencies [2010b82]
- Updated dependencies [5cd52f3]
- Updated dependencies [747e03e]
- Updated dependencies [4d559ca]
- Updated dependencies [0cf2bf4]
- Updated dependencies [8953d33]
- Updated dependencies [611573e]
- Updated dependencies [0d82f92]
  - @weasel-js/font@1.9.4
  - @weasel-js/paint@1.9.4
  - @weasel-js/geom@1.9.4

## 1.9.3

### Patch Changes

- 6a1afa1: Canvas text in a CSS generic family — `sans-serif`, `monospace`, `system-ui` and the rest — now renders in that family. The dynamic glyph atlas quoted every family, and a quoted `"sans-serif"` names a font nobody has, so the browser drew it in its default serif; every `DiagramView` on default options was affected.
  
  Every font string the kit builds now goes through one helper, `cssFamilyName`, exported from `@weasel-js/font` and `@weasel-js/core`: a generic keyword stays bare, a single named family is quoted, and a family list passes through as written. `fontString` and the DOM face's fallback therefore now quote a named family (`"Helvetica"`), which CSS reads the same.
- Updated dependencies [6a1afa1]
  - @weasel-js/font@1.9.3
  - @weasel-js/geom@1.9.3
  - @weasel-js/paint@1.9.3

## 1.9.2

### Patch Changes

- @weasel-js/font@1.9.2
  - @weasel-js/geom@1.9.2
  - @weasel-js/paint@1.9.2

## 1.9.1

### Patch Changes

- @weasel-js/font@1.9.1
  - @weasel-js/geom@1.9.1
  - @weasel-js/paint@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [718769e]
- Updated dependencies [3088756]
  - @weasel-js/paint@1.9.0
  - @weasel-js/font@1.9.0
  - @weasel-js/geom@1.9.0

## 1.8.1

### Patch Changes

- Updated dependencies [7e72192]
  - @weasel-js/geom@1.8.1
  - @weasel-js/font@1.8.1
  - @weasel-js/paint@1.8.1

## 1.8.0

### Patch Changes

- @weasel-js/font@1.8.0
  - @weasel-js/geom@1.8.0
  - @weasel-js/paint@1.8.0

## 1.7.3

### Patch Changes

- @weasel-js/font@1.7.3
  - @weasel-js/geom@1.7.3
  - @weasel-js/paint@1.7.3

## 1.7.2

### Patch Changes

- @weasel-js/font@1.7.2
  - @weasel-js/geom@1.7.2
  - @weasel-js/paint@1.7.2

## 1.7.1

### Patch Changes

- 8635031: Every text tier now places its baseline from the ascent and descent a browser
  sets the face with, and centers the face in its line the way CSS does: half
  the leading above the ascent. A face taller than its line box, such as Papyrus
  at `lineHeight: 1.2`, gets negative leading and overflows the box, which keeps
  its height. Before, a line hung its baseline one ascent below the line top
  with no leading, so glyphs sat half the leading away from where CSS puts
  them: high in a roomy line, low in a tight one, where a tall face overflowed
  only at the bottom.
  
  The ascent rule is `verticalMetricsFromTables` (new, additive, in
  `@weasel-js/font`): `OS/2` typo metrics when the font sets
  `USE_TYPO_METRICS`, otherwise `hhea`. Firefox and every Linux engine follow it;
  Chromium and WebKit on macOS read `hhea` regardless, and the edit overlay's
  measured correction covers the difference there. `gen-font` bakes the result
  into the atlas's `faceMetrics` block as `ascent` / `descent`, the outline
  parser reads the same values (and reports them as `OutlineFace.ascender`), and
  the canvas tier records the browser's own, measured at a 1000px em rather than
  at the 48px bake size. An atlas or custom parser that states no ascent and
  descent keeps the previous placement.
  
  Rendering changes: text in the bundled Inter at `lineHeight: 1.2` moves up by
  0.005 em. Canvas-tier faces move down by half their leading: Georgia by 1.3px
  and Arial by 1.7px at 40px. The committed Inter atlases are rebaked; the PNG is
  byte-identical.
- a7f2103: Underline, strikethrough and super/subscript now follow the font's own metrics
  instead of fixed constants. `gen-font` bakes `post.underlinePosition` /
  `underlineThickness`, `OS/2.yStrikeoutPosition` / `yStrikeoutSize` and the
  `OS/2` super/subscript size and offset into a new optional `faceMetrics` block
  in the atlas JSON, and the outline parser reads the same values onto
  `OutlineFace.faceMetrics`, through one shared function, so an atlas and a TTF
  of one font place rules and scripts identically. The overline keeps its
  default offset and takes the underline's weight. A face with no metrics
  (older atlases, the canvas tier, custom parsers) keeps the previous constants.
  
  This changes rendering for the bundled Inter: its underline sits lower
  (0.170 em, was 0.10) and heavier (0.068 em, was 0.05), and `script: 'sub'`
  drops by 0.075 em instead of 0.333 em, with scripts at 60.0% size. The
  committed atlases are rebaked; the PNG is byte-identical.
  
  Additive API: `faceMetricsFromTables`, `faceMetricsOf`, `faceMetricsFor` and
  the `FaceMetrics` types in `@weasel-js/font`; `scriptMetrics`,
  `scriptMetricsFor`, `decorationMetrics` and `DEFAULT_DECORATION_METRICS` in
  `@weasel-js/text` (re-exported from core); an optional `faceOf` argument to
  `layoutMarkdown` and an optional `face` on `PositionedRun`. `SCRIPT_METRICS`
  remains, now documented as the fallback rather than what every run gets.
  
  Fix: `resolveFontVariant` called from inside the glyph-ready notification of
  an atlas that just landed returned a pending miss, because the load was still
  marked in flight. A subscriber that re-resolves synchronously, as
  `useSyncExternalStore` does, now sees the face.
- edabd62: `layoutRuns` no longer warns "no metrics for …" about a face whose registration is still loading — an un-awaited `registerFont`, or an outline face whose bytes have not arrived. It warns once that registration settles and the face still resolves to nothing. New `fontPending(family, weight?, style?)` answers whether a registration in flight could still serve a request. A failed `registerFont` or outline load now fires `subscribeGlyphReady`, so text laid out while it was pending gets laid out again.
- 1524403: Text now ends a line at every UAX #14 hard break, not only at `\n`: CR, CRLF
  (one break, not two), VT, FF, NEL, U+2028 LINE SEPARATOR and U+2029 PARAGRAPH
  SEPARATOR. This applies to `layoutRuns`, `layoutMarkdown` and the edit overlay,
  wrapped or not. None of them lays out a cell, and a caret offset on either side
  of a CRLF stays exact. As with `\n`, and as with a forced break in CSS, the
  line a hard break ends is never spread by `justify`; U+2028 and U+2029 behave
  the same way here. This is a behavior change: text holding those characters
  lays out on more lines than before.
  
  The edit overlay writes each hard break the browser would not break at as a
  `<span data-break>` holding a newline, and reads the original character back
  on commit, so an edit no longer turns U+2028 into a space or a lone CR into a
  newline. A node without runs is now seeded with text nodes instead of through
  `innerText`, which also puts the caret at the right offset on any line after
  the first.
  
  Additive: `isHardLineBreak(codePoint)` in `@weasel-js/text`.
- b94d2ca: `layoutMarkdown`, and so `createMarkdownRenderer`, wraps at the same UAX #14
  break opportunities as `layoutRuns` instead of only at spaces: after a hyphen,
  between CJK characters, and never before `!`, `?` or a closing bracket. The
  opportunities are found across run boundaries, so a word split between two
  styled runs no longer breaks at the seam. As in `layoutRuns`, only a word's
  ink has to fit on the line, and the spaces after it hang. This is a behavior
  change with no API change: markdown text may wrap differently than before.
- 8d0493a: `measureText` wraps where `layoutRuns` does. It used to break only at
  whitespace and at `\n`; it now breaks at the same UAX #14 opportunities —
  after a hyphen, between CJK characters, never before `!`, `?` or a closing
  bracket — and ends a line at every hard break (CR, CRLF as one, VT, FF, NEL,
  U+2028, U+2029), none of which appears in `lines`. Only a word's ink has to
  fit, and trailing spaces hang.
  
  Its return shape is unchanged, but this is a behavior change: the same text
  may wrap into different lines. Three edges move with `layoutRuns` too: empty
  text returns no lines rather than one empty line, a trailing hard break opens
  no empty line after it, and a trailing tab stays in its line, since only
  spaces hang.
  
  `layoutRuns`, `layoutMarkdown` and `measureText` now share one wrap loop, so
  the three cannot drift apart again.
- 16a0476: Text runs carry a numeric weight. `StyledRun.fontWeight` (100–900) overrides the node's weight and the `bold` flag, which is now a preset over it: writing either one to a range drops the other. `numericWeight` and `isBoldWeight` (600 and up) are exported as the one reading of a weight.
  
  Taking bold off part of a bold node now writes `fontWeight: 400` over that part and leaves the node alone, instead of lowering the node and re-bolding the rest — so it works at any node weight, including 900, where it used to be refused. `SetFlagResult.applied` is gone, since the edit can no longer be declined. `effectiveRangeStyle` reports the `fontWeight` that renders and reads `bold` off it; `patchRangeStyle` lays an armed style over a range the way a write would.
  
  `listFontWeights(family)` in `@weasel-js/font` reports the weights a family has on the atlas and outline tiers. A new `font-weight` pref kind draws `FontWeightSelect`, which lists those weights (the nine CSS weights for a family with none on file) and reads the family from the `fontFamily` leaf beside it. The text tool's character options and the node panel's Weight field both use it. The overlay and SVG round-trip a run's weight; a tspan `font-weight` other than 700 now reads as the run's weight rather than being dropped.
- 4cb55b7: Text can be set in small caps. `StyledRun` and `TextStyle` take
  `fontVariantCaps: 'normal' | 'small-caps'`. A run overrides the node, and
  `'normal'` on a run turns off small caps it would inherit. Lowercase letters
  are drawn as capitals at a smaller size. The run's `text` is not rewritten, so
  carets, selections and hit tests address what was typed. The small-caps
  reading is applied after `textTransform`, as CSS does it.
  
  This is a synthesis, not the font's `smcp` feature. The small size is the
  face's x-height over its cap height (`smallCapsScaleFor`). A face that states
  neither height gets `SMALL_CAPS_SCALE`, 0.7, which is the factor Chromium and
  WebKit use. `FaceMetrics` gains `xHeight` and `capHeight`, read from `OS/2`
  on both tiers. The bundled Inter atlas carries them now.
  
  `ResolvedRun` gains an optional `sizeMap`, which holds the size each unit of
  its text is drawn at. `fontSize` still sets the line height and the rules, so
  a small-caps word keeps its line and gets one underline. The layout cache keys
  on the size map. The outline-tier size gate reads the run's size, so one word
  is never split across tiers.
  
  The edit overlay sets the lowercase letters of a small-caps run in
  `<span data-small-caps>` pieces. It sizes them at the canvas scale, because a
  browser's own synthesis uses a fixed factor. It re-splits the pieces as you
  type. A plain-text edit now commits the overlay's DOM text instead of
  `innerText`. `innerText` applies `text-transform`, so a node shown in capitals
  committed the capitals as its text. `@weasel-js/svg` writes
  `font-variant="small-caps"`, and `normal` on a tspan, and reads either back.
  
  All of this is additive.
- fe9a91e: Add `warmSvg(nodes)` and `svgNeeds(nodes)` to `@weasel-js/svg`. `serializeSvg` is synchronous, and its missing-def warning used to point at `warmPaintKinds()`, which loads every lazily registered kind and fails when any unrelated one does. `svgNeeds` reads the serializer's own paint pre-pass, so it lists exactly the paint kinds the export writes as paint servers — fills and strokes, text and run paints, through nested groups — plus the faces whose font metrics size a sub- or superscript run with its own `baselineShift`. `warmSvg` loads only those. Core now exports `isPaintKindKnown`, and `@weasel-js/text` (re-exported by core) adds `resolveRunFace(run, style)`, the family, weight and style a run is set in, read without touching the font registry. Additive.
- 3a68365: Add justified text. `TextAlign` gains `'justify'`: every line that wraps is
  spread across the box by widening its word gaps equally, and a paragraph's last
  line, or a line with no gap, sits at the start edge. `resolveAlign` maps
  `justify` to that start edge. `LayoutRunsOpts.justify` and
  `TextDrawCommand.justify` carry justification apart from the edge, so
  `justify: true` with `align: 'center'` centers the last lines instead (CSS
  `text-align-last`). The edit overlay sets `text-align: justify` and pins
  `text-align-last` to the same edge, and the property panel's Align bar gets a
  Justify segment with a new `textAlignJustify` icon. SVG export writes a
  justified node at its start edge and records `data-weasel-align="justify"`,
  which the reader turns back into `align: 'justify'`.
  
  This is additive. Code that switches over `TextAlign` exhaustively has a new
  value to handle.
- 351271a: `letterSpacing` is now added once per grapheme cluster on every path, which is
  how CSS `letter-spacing` counts and so how the DOM edit overlay already
  tracked. `layoutRuns` used to track per code point and `measuredWidth` per
  UTF-16 unit, so text with combining marks, ZWJ emoji sequences or (on the 2D
  path) astral characters measured wider than the overlay showed it, and the 2D
  and GL paths could wrap such a line differently. This is a behavior change:
  tracked text containing those characters is narrower than before and may wrap
  at a different word. Untracked text is unaffected.
- 59f4365: `layoutRuns` wraps at the break opportunities of the Unicode Line Breaking
  Algorithm (UAX #14, Unicode 16.0) instead of only at spaces, so a wrapped line
  breaks after a hyphen or between CJK characters where the browser does, and the
  edit overlay no longer reflows such a line when an edit opens. It also stops
  breaking where UAX #14 forbids a break even after a space, such as before `!`,
  `?`, `,` or a closing bracket. This is a behavior change: text with those
  characters may wrap differently than before. Text of words, spaces and
  word-final punctuation wraps exactly as it did. A word wider than the line
  still overflows rather than breaking inside itself.
  
  Additive: `lineBreakOpportunities(codePoints)` returns, for each position, one
  of `NO_BREAK`, `BREAK_ALLOWED` or `BREAK_MANDATORY`, for a consumer running its
  own line fitting. It passes all of Unicode's `LineBreakTest.txt`.
- Updated dependencies [f457e7c]
- Updated dependencies [8635031]
- Updated dependencies [3d80c9f]
- Updated dependencies [a7f2103]
- Updated dependencies [edabd62]
- Updated dependencies [7be3713]
- Updated dependencies [b2fd89a]
- Updated dependencies [4212d2d]
- Updated dependencies [b5cc59f]
- Updated dependencies [3c1def2]
- Updated dependencies [9cad63b]
- Updated dependencies [b228015]
- Updated dependencies [365c762]
- Updated dependencies [16a0476]
- Updated dependencies [63d0ece]
- Updated dependencies [dde2315]
- Updated dependencies [4cb55b7]
- Updated dependencies [09ff2c1]
- Updated dependencies [637945e]
  - @weasel-js/geom@1.7.1
  - @weasel-js/font@1.7.1
  - @weasel-js/paint@1.7.1

## 1.7.0

### Patch Changes

- 793987a: `TextStyle.script: 'super' | 'sub'` sets a whole text node as a superscript or subscript. It is the default every run inherits, the way `StyledRun.script` is for one run, and a run naming its own script replaces it.
  
  A run shrunk by a relative size (`script` or `fontScale`) now holds its line open at the size it inherited: `ResolvedRun.strutSize` carries that size, and layout measures the line's height and baseline from it. A superscript alone on a line used to collapse the line to the superscript's own size, which contradicted the rule that a shifted run rides its line rather than reflowing it.
  
  The edit overlay shows a node-level script, and now shows a node-level overline, which it had been dropping. The SVG writer puts a node-level script on `<text>` as `baseline-shift`, which the reader already carries onto every run.
- Updated dependencies [ad0378f]
- Updated dependencies [da20f95]
- Updated dependencies [fc3de06]
- Updated dependencies [6357f14]
- Updated dependencies [a028cc3]
  - @weasel-js/geom@1.7.0
  - @weasel-js/paint@1.7.0
  - @weasel-js/font@1.7.0

## 1.6.1

### Patch Changes

- @weasel-js/font@1.6.1
  - @weasel-js/geom@1.6.1
  - @weasel-js/paint@1.6.1

## 1.6.0

### Patch Changes

- f792755: `createMarkdownRenderer` paints underline, strikethrough and overline, placed and weighted by the same metrics as the GL text tier, one rule across contiguous runs that share decoration, size, baseline and fill. It also takes `StyledRun[]` as well as markdown, since markdown has no spelling for those three, and lays a block out from its left edge under the context's `textAlign`, so a multi-run line no longer overlaps itself under `center` or `right`. `PositionedRun` gains `width`.
- d975afa: `text-transform` for styled runs and text nodes
  
  `StyledRun` and `TextStyle` gain `textTransform: 'none' | 'uppercase' |
  'lowercase' | 'capitalize'`, with CSS semantics. A run's value overrides the
  node's, and `'none'` on a run turns an inherited transform off. Only what is
  drawn changes: a run's `text` stays as authored, so carets, selections and
  edits still address the source.
  
  - Case mapping uses JavaScript's locale-independent full mappings, so `ß`
    uppercases to `SS` and a word-final `Σ` lowercases to `ς`. `capitalize`
    titlecases the first letter of each word (`ǆ` → `ǅ`, `ß` → `Ss`) and leaves
    the rest alone; word starts come from `Intl.Segmenter`, the same boundaries
    browsers use, and are found across run boundaries.
  - `resolveRuns` applies the transform, so `ResolvedRun.text` is the drawn
    text. When a transform changes a length, the run carries `srcMap`: where
    each drawn UTF-16 unit came from in the source. Layout reads each cell's
    `srcIndex` / `srcEnd` off it, so both cells of an uppercased `ß` map to the
    one source character, and `caretIndexAt` treats them as one stop.
  - `transformRunTexts` is exported for callers laying text out themselves;
    `layoutMarkdown` uses it.
  - The range helpers (`applyStyleToRange`, `styleAtRange`,
    `effectiveRangeStyle`) carry the new key, the text tool and the node's
    Character properties offer it as "Case", and the edit overlay shows it with
    CSS `text-transform` on the overlay and on each run span.
  - `@weasel-js/svg` writes it as `style="text-transform:…"` on `<text>` and
    `<tspan>` — it is a CSS property, not an SVG 1.1 presentation attribute — and
    reads it back from either spelling or an ancestor.
- Updated dependencies [c373af4]
- Updated dependencies [bfe6a4f]
- Updated dependencies [6857b4d]
- Updated dependencies [b1c30bc]
- Updated dependencies [9aa63a1]
  - @weasel-js/paint@1.6.0
  - @weasel-js/font@1.6.0
  - @weasel-js/geom@1.6.0

## 1.5.2

### Patch Changes

- 24a2dae: Close the places where two tiers spelled one concept differently.
  
  **A fixed pan bug.** `viewport.dragPan` fell back from `drag.screenDelta` to
  the world `drag.delta` and then divided by the zoom anyway, panning at
  1/scale² for any event source that supplies no `clientX`/`clientY` — which is
  every synthesized `InputEvent`, since those fields are optional. It now
  reconstructs the client delta exactly, by undoing each end of the world delta
  against the view that produced it.
  
  **Breaking, renames.** `ClickEvent`, `DoubleClickEvent` and `ContextMenuEvent`
  carry their world point as `x`/`y`, matching every other kind in `InputEvent`;
  `worldX`/`worldY` are gone, and a consumer who set `x`/`y` no longer silently
  lands at the origin. All three now also carry `clientX`/`clientY`, so a
  context-menu action can finally read `ctx.screen` — the case that surface was
  added for. The renderer's `Mat3` is `GlMat3`, freeing `Mat3` to mean geom's
  affine in a file that imports from both. `translatePolygonInPlace` is
  gone: it was the one sanctioned writer into a committed path's coord buffer,
  documented as overlay-only, and nothing called it. `@weasel-js/font` exports `FontStyle`
  in place of `OutlineFontStyle`. `@weasel-js/labkit` no longer exports
  `useOrbit`, `OrbitView`, `Vec3` or their helpers: `@weasel-js/kernel3d` owns
  the orbit camera and `@weasel-js/geom/3d` owns `Vec3`. `ToolCtx.screenPoint`
  was declared and never written by anything; it is gone.
  
  **Breaking, types narrowed.** geom's `Mat3` and `Box` are readonly tuples,
  matching the reason `geom/3d` already gives for its own. `History.entries()`
  returns `readonly` arrays, which is what its docstring always asked callers to
  assume.
  
  **One type where there were two.** `@weasel-js/svg`'s `Matrix` is geom's
  `Mat3`, and its duplicate `multiply` is geom's; `SvgStroke.width` is
  `ScreenLength` rather than that union written out again. `kernel3d`'s
  `ViewportRect` is `ScreenBox` — one rectangle spelling instead of `w`/`h`
  beside `width`/`height` eight lines apart. The renderer's `View` is routing's.
  Core's `Vec2` is routing's `Point2`, and `Pt` is gone from the barrel.
  
  **Additions.** `oklchDegToHex` / `hexToOklchDeg` / `OklchDeg` in
  `@weasel-js/paint` — the degrees-and-hex form `@weasel-js/ui` and
  `@weasel-js/theme` had each built for themselves. `srgbFloatToOklab`, for
  callers holding 0..1 floats; feeding those to `srgbU8ToOklab` truncated where
  paint's own internal conversion rounds. `mat3.toAffine` / `mat3.fromAffine`
  name the repack between the GL layout and geom's.
  
  **Corrections.** `RECT_POSE_DESCRIPTOR` implements `getRotation`, so a pose it
  rotated no longer reports itself unrotated to `useResize` and to diagram's port
  placement. `ToolDef.capabilities` is documented as reaching
  `Tool.eligibility.capabilities`, which is where it actually goes — following
  the old text gave `undefined`, and `eligibleForMode` turns that into a tool
  that vanishes from every mode. `MultitouchEvent.centroid` is documented as
  canvas-local, which is what the dispatcher hands over. `drag.points` is a
  snapshot on `onEnd` rather than the dispatcher's live accumulator.
  
  `tsconfig.json` now typechecks `packages/routing`, `cursor`, `bidi` and
  `loupe`, which it had never included.
- 15b798e: `layoutMarkdown` honors `script`, `fontScale` and `baselineShift`. The
  2D-canvas path behind `renderLabel` read a run's absolute `fontSize` and
  nothing else, so a superscript laid out and painted at full size on the
  baseline. `PositionedRun` now carries a resolved `size` and a per-run `y`,
  resolved the way `resolveRuns` resolves them for the GL path — an absolute size
  wins over a multiplier, and the rise is measured against the inherited size so
  it does not shrink along with the run. The painters read both, so layout and
  paint can no longer disagree about a run's size.
- Updated dependencies [24a2dae]
- Updated dependencies [8ffd746]
- Updated dependencies [ad6c351]
  - @weasel-js/geom@1.5.2
  - @weasel-js/paint@1.5.2
  - @weasel-js/font@1.5.2

## 1.5.1

### Patch Changes

- b981856: Accept `{ px }` screen-pixel sizes for `fontSize` and `letterSpacing`
  
  `TextStyle.fontSize`, `TextStyle.letterSpacing` and their `StyledRun`
  counterparts now take `number | { px: number }`, the spelling `Stroke.width`
  and `MarkerRef.size` already had. A `{ px }` size holds its on-screen size as
  the view zooms, so a label no longer divides by the view scale at the call
  site.
  
  The unit is one type and one resolver now: `ScreenLength` and
  `resolveScreenLength` live in `@weasel-js/paint`, which both core and text
  already depend on, and `resolveStrokeWidth` delegates to it.
  
  Resolution happens at the entry to layout, not at draw time. A screen-pixel
  size changes the glyph advances and so the wrap points and the measured
  bounds, so `resolveTextStyle`, `resolveRuns`, `textPoseLayoutInput`,
  `layoutTextPose`, `measureTextBounds` and the three command builders
  (`textCommand`, `textCommandFromRuns`, `textCommandFromPose`) each take the
  view scale, defaulting to 1. `ResolvedTextStyle` and `ResolvedRun` keep plain
  world numbers, so everything downstream is unchanged.
  
  `createTextLayer` passes the mean of `view.scale.x` and `view.scale.y`, so
  non-scene text gets this with no consumer change. The `kit:text` node painter
  deliberately does not: it memoizes on `(data, pose)` to keep the renderer's
  layout cache hitting across frames, and keying that on the live camera would
  miss on every zoom frame.
  
  SVG serialization writes a `{ px }` size as that many user units — SVG user
  space has no camera — and the fit clamp on import leaves one alone, since a
  screen-pinned size is not the file's to scale.
- Updated dependencies [f644eac]
- Updated dependencies [626bace]
- Updated dependencies [b981856]
  - @weasel-js/paint@1.5.1
  - @weasel-js/font@1.5.1
  - @weasel-js/geom@1.5.1

## 1.5.0

### Patch Changes

- 0f374d8: `kit:text` nodes with `align: 'center'` or `'right'` now align within
  `pose.width`. They were anchored on `pose.x`, so centered text hung half outside
  the left edge of its box and right-aligned text ended at that edge.
  
  Alignment has its own width, separate from the wrap width:
  `LayoutRunsOpts.alignWidth` and `TextDrawCommand.width`, both defaulting to
  `maxWidth`, and a trailing `width` argument on `textCommand` /
  `textCommandFromRuns`. The painter passes its pose width there and still does
  not wrap. `textLineBoxes` and `caretIndexAt` align within `pose.width` even at
  `maxWidth: Infinity`, so the silhouette and the caret follow the paint. A
  `layoutRuns` call or text command that sets no alignment width lays out exactly
  as before.
- deb9e79: Text wraps only where its style says so, and everything that lays a text node
  out now agrees. `TextStyle.wrap` (default `false`) breaks lines between words
  at the pose width; without it a line runs as long as its text and the width
  only resolves `align`.
  
  Before this, `kit:text` never wrapped while `createTextLayer`, `textLineBoxes`,
  `caretIndexAt`, `fitTextPose` and the edit overlay all wrapped at the pose
  width. Opening an edit on a `kit:text` line longer than its box reflowed it,
  and a double-click could put the caret on a line the canvas never drew.
  
  **Breaking:**
  
  - `createTextLayer` and `fitTextPose` (`axis: 'height'`) no longer wrap unless
    the style sets `wrap: true`. Add it to text that should keep wrapping.
  - `TextLineBoxesOpts.maxWidth` and `caretIndexAt`'s `opts` argument are gone,
    along with the `CaretIndexAtOpts` type. Both read `style.wrap`.
  - The edit overlay is `white-space: pre` for unwrapped text, sized to its
    content, and never breaks inside a word in either mode.
  
  New: `layoutTextPose` and `textPoseLayoutInput` in `@weasel-js/text`, and
  `textCommandFromPose` in `@weasel-js/core`, which `kit:text` and
  `createTextLayer` both emit. `textLineBoxes` and `caretIndexAt` now resolve
  `align: 'start' | 'end'` against `direction` as the painters do, and
  `useSceneTextEdit` maps a double-click through the node's `verticalAlign`
  (`getVerticalAlign` for custom data), which it used to ignore. SVG export
  writes `data-weasel-wrap="true"` and import reads it back.
- Updated dependencies [7586835]
- Updated dependencies [2f1ddd0]
- Updated dependencies [aa45d32]
  - @weasel-js/geom@1.5.0
  - @weasel-js/font@1.5.0
  - @weasel-js/paint@1.5.0

## 1.4.4

### Patch Changes

- Updated dependencies [4f8c6b2]
  - @weasel-js/font@1.4.4
  - @weasel-js/geom@1.4.4
  - @weasel-js/paint@1.4.4

## 1.4.3

### Patch Changes

- fc16cac: `Stroke.paint` is optional, and a stroke without one paints nothing everywhere
  rather than throwing.
  
  Such a stroke is real: a property panel that writes one field onto a node with
  no stroke — a width, a cap — materializes a whole stroke around it, and
  documents written before that was fixed still hold them. The painters already
  read one as no stroke. Every other reader dereferenced `paint` unguarded, so a
  document holding one threw on SVG export, on copy, and out of any consumer
  painter or overlay whose command reached the renderer directly.
  
  The type says so now, which is what stops the next reader from assuming
  otherwise. What each one does with an unpainted stroke:
  
  - The renderer skips the stroke pass and paints the fill.
  - The SVG serializer emits no `stroke` attributes at all, the way it already
    does for an absent or zero-width stroke.
  - Text layout keys it as no stroke, so an unpainted run groups with unstroked
    ones instead of splitting a draw call, and does not get pulled onto the
    outline tier to stroke nothing.
  - `setStrokeOpacity` seeds the default stroke color to have something to set an
    opacity on, keeping the width and joins already there.
- 995fde2: A text node's `data.fill: null` is now an explicit no-fill, so stroked-but-
  unfilled text — outline-only display type — renders as such.
  
  Every other node kind already read `null` that way. Text resolved it back to the
  default black, because a `ResolvedRun` had to name a concrete `FillStyle` and
  nothing downstream could skip the fill pass. `ResolvedRun.fill`,
  `ResolvedTextStyle.fill` and `LaidOutGroup.fill` are now `FillStyle | null`, and
  `TextPaint.fill: null` carries through to all three. Absent still means the
  default black.
  
  An unfilled run paints through its stroke alone, which only the outline tier can
  lay down, so layout emits no atlas quads for one and the renderer skips the
  glyph-fill mesh — an unfilled, unstroked run emits nothing at all, not even its
  outline geometry. Underline, strikethrough and overline follow the fill: a rule
  is a solid rect with no stroked counterpart, so an unfilled run draws none.
  Nothing changes for text that has a fill.
  
  Picking deliberately does not follow. `kit:text` still reports `filled: true`
  for `fill: null`, because a text node's silhouette is its line boxes rather than
  its glyph ink — reporting it unfilled would leave a word grabbable within a
  stroke width of a box edge and nowhere near the letters.
  
  `@weasel-js/svg` reads and writes SVG's own spelling of this: `<text
  fill="none">` parses to `fill: null` instead of being dropped as absent, and a
  text node with `fill: null` serializes as `fill="none"` rather than as SVG's
  default black. `SvgTextNode.fill` widens to `FillStyle | null`.
  
  The "Text outlines" demo has a Fill checkbox alongside its Stroke one; the two
  off together is a node with no glyph paint at all.
- Updated dependencies [fc16cac]
  - @weasel-js/paint@1.4.3
  - @weasel-js/font@1.4.3
  - @weasel-js/geom@1.4.3

## 1.4.2

### Patch Changes

- c93aa91: A run laid out without a `baselineShift` no longer comes back at NaN.
  
  `resolveRuns` always sets the field, but `layoutRuns` takes `ResolvedRun[]` and
  callers do hand-build them — the authored run type has had `baselineShift`
  optional all along. Absent it, `lineBaselineY - run.baselineShift` went NaN, and
  only on the vertical axis: every quad kept its correct `x` and UVs and lost
  `y0`, `y1` and `baselineY`.
  
  That fails in the worst available way. The glyphs draw as zero-area quads, so
  there is no GL error, no console warning, the atlas texture uploads normally and
  the layout reports the right number of groups and quads — the text simply is not
  there. The nightly performance suite had been red on it for a week with
  `text: rendered nothing, so every cell holding it is meaningless`, which is that
  suite's guard against exactly this class of silent free measurement doing its
  job.
  
  The subtraction now reads the field as `?? 0`, which is both the identity and
  what the authored type already implied.
- @weasel-js/font@1.4.2
  - @weasel-js/geom@1.4.2
  - @weasel-js/paint@1.4.2

## 1.4.1

### Patch Changes

- @weasel-js/font@1.4.1
  - @weasel-js/geom@1.4.1
  - @weasel-js/paint@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [a7fa697]
  - @weasel-js/geom@1.4.0
  - @weasel-js/font@1.4.0
  - @weasel-js/paint@1.4.0

## 1.3.0

### Patch Changes

- 5c8e9e6: Reword the missing-bidi-engine warning so it no longer embeds a quoted
  `import … from "@weasel-js/bidi"` statement. The guidance is unchanged; only
  the phrasing is.
  
  labkit's consumer smoke test greps its bundled `dist` for that exact shape to
  prove the bundle is self-contained, and a string literal spelling it out was
  indistinguishable from a real leaked specifier. The check had been failing
  since the warning landed.
- 0f936da: Keep a hung trailing space out of `bounds.width`
  
  A line that wraps keeps the space it broke at. Alignment already hangs that
  space past the aligned edge — `inkWidth` has excluded it since hanging went in
  — but `bounds.width` folded the full advance width, so a block wrapped at
  `maxWidth` reported wider than the box it had just been fitted into.
  
  Anything that scales text to fit reads that overshoot as real and shrinks the
  text by it. One consumer measured up to 9.4% too small on wrapped strings, and
  it is silent: the glyphs land in the right places, so a visual baseline suite
  sees nothing.
  
  `bounds.width` now folds `inkWidth`, the value alignment already uses. Line
  boxes are unchanged: `x1` still includes the hung space, because it doubles as
  the caret stop that closes the line and a caret belongs after the space, not
  on it.
- 4180095: layoutRuns warns when a run resolves no metrics at all
  
  A run whose family resolves to neither an atlas nor an outline face was
  skipped in silence. Downstream that is indistinguishable from empty text —
  no groups, no bounds, no diagnostic — so a consumer sees a blank canvas and
  has nothing to search for.
  
  The tier already warns per missing glyph. This is the same warning one level
  up: it names the family and variant, says that neither tier resolved, and
  points at the registration calls. It fires once per family variant.
  
  It also names the cause that produces this without any mistake in consumer
  code: two copies of `@weasel-js/font` in `node_modules`. The registry is
  module state, so a second copy is a second, empty registry — the consumer
  registers a face into one while `layoutRuns` reads the other, and every run
  is skipped.
- 52c7b2a: Depend on `font` and `core` as exact peers
  
  `@weasel-js/font` and `@weasel-js/core` keep registries that consumer code
  writes into — registered faces and glyph-ready subscribers in one, content
  handlers and paint kinds and shape painters in the other. Two physical copies
  in a tree are two registries, so a face registered into one while layout
  resolves against the other lays out nothing and the canvas is blank.
  
  Exact sibling pins are what produced the duplicate: a consumer mixing two
  weasel releases left npm no choice but to nest a second copy, silently. As
  peers, the same mix is an `ERESOLVE` at install time. `font` is now a peer of
  `core`, `hud` and `text`; `core` is now a peer of `svg`, joining `d3`, `hud`
  and `ui`, whose `>=` ranges tighten to exact so no version mix resolves by
  accident.
  
  **This can break an install that currently succeeds.** Anyone resolving a
  mixed set of weasel versions by luck now gets an install error instead of a
  blank canvas. That is the point, but it is a break.
  
  `labkit` deliberately keeps `core` as an ordinary dependency: its build aliases
  every core entry point to core's built files and inlines them, so it never
  resolves core at the consumer and has nothing to peer. The flip side is that
  labkit ships its own copy of core's registries, so a consumer using both still
  has two — this change does not address that.
- c6c499d: Text layout is computed once, and the caret reads the layout that was painted
  
  The paint, the pose silhouette and the click-to-edit caret each ran their own
  walk. The paint went through a memoized `layoutRuns`; the silhouette re-ran
  `layoutRuns` on every pose change, because it allocates a fresh `ResolvedRun[]`
  per call and the cache keyed on array identity; and the caret summed
  `ctx.measureText` per character, which sees no kerning, reads system fonts
  rather than the registered face, and ignores per-run styling entirely. The
  caret could therefore answer with a different line, and a different glyph, than
  the one under the pointer — masked in practice only because it asked a WebGL
  canvas for a 2D context and got `null`, degrading silently to no caret at all.
  
  `cachedLayoutRuns` now lives in `@weasel-js/text` beside the function it caches,
  and all three go through it. It keeps the array-identity `WeakMap` as the
  renderer's zero-cost path and falls through to a bounded LRU keyed on the runs'
  structure, which is what lets a caller that cannot hold a stable array hit it —
  about 230× cheaper than laying out again, at roughly 4× the cost of the
  identity hit. `LaidOutLineBox` carries the caret stops the pen produced, so
  snapping is to the advance cells the glyphs were actually painted in.
  
  **Breaking:** `caretIndexAt(ctx, x, y, pose)` is now
  `caretIndexAt(x, y, pose, opts?)` — the `CanvasRenderingContext2D` is gone, and
  an optional `maxWidth` mirrors `textLineBoxes` for nodes the `kit:text` painter
  draws unwrapped. `useSceneTextEdit` no longer acquires a 2D context, so a
  double-click always seeds the caret instead of falling back to editing from
  offset 0. `@weasel-js/text` gains a `./test-seams` entry point exporting
  `_resetLayoutCacheForTests`.
- 68069dc: Right-to-left text lays out in visual order
  
  `LayoutRunsOpts` takes an optional `bidi` engine. Given one, `layoutRuns`
  analyses the paragraph, reorders each line after the wrap, and mirrors brackets
  in right-to-left runs. Given none, nothing changes: text lays out logically,
  exactly as before.
  
  `@weasel-js/text` declares the `BidiResolver` interface and does not depend on
  `@weasel-js/bidi` — the dependency runs the other way from the usual, so a
  consumer who renders no right-to-left text never installs the Unicode tables,
  and a different implementation can be substituted. `@weasel-js/bidi` is a
  devDependency here only, for a test that drives real Hebrew through the real
  engine; types lining up is not evidence the semantics do.
  
  `LaidOutCell` gains `advance` and `level`, and **`x` is no longer monotonic
  across `cells`**. Cells stay in logical order — slot `i` is still character `i`
  — while their x values follow the reordering. Sort on `x` for visual order, and
  read a cell's extent as `[x, x + advance)` rather than reaching for the next
  cell's `x`. Hit-testing was doing exactly that and now sweeps in visual order
  against each cell's own extent, taking a right-to-left cell's visually-leading
  half as the character's logical end.
  
  Kerning is a gap between two adjacent characters, and the wrap measures it
  logically. Reordering can put a different pair side by side, so the gap taken
  is the one belonging to whichever of the two is logically second, and none at
  all across a direction boundary — where the pair never touched in the source.
  
  Laying out right-to-left text with no engine now warns once, naming the import.
  The alternative is glyphs silently appearing reversed, which is the one real
  hazard of making this opt-in.
- 5d0ff9c: Every code point on a line gets a cell
  
  `LaidOutLineBox` replaces its `caretXs` / `caretIndices` pair with
  `cells: LaidOutCell[]` plus a `srcEnd` closing offset. A cell carries
  `srcIndex`, `srcEnd`, `cp`, `x` and `drawsInk`, so slot `i` is `cells[i]` and
  a consumer indexing per character no longer has to reconcile a sparse array
  against the source string.
  
  The old arrays were documented as non-contiguous, and two causes were real:
  
  - A code point no tier could serve was dropped outright, taking its caret stop
    with it. It now occupies a zero-advance cell. This is reachable whenever the
    dynamic canvas fallback is off — which is the normal configuration for a
    consumer registering its own outlines, where the outline tier has no rung
    below it.
  - A space opening a line — at the start of the text, or after a newline — was
    discarded. It now keeps its cell and still consumes no width, so a line is
    addressable per character without gaining an indent. A space that opens a
    *wrapped* line was never affected: the wrap leaves it as a trailing cell on
    the line before.
  
  Neither changes any geometry: both cells carry zero advance, zero tracking and
  no kerning, so bounds, line widths and glyph positions are unchanged.
  
  A newline still has no cell, since it separates cells rather than being one.
  `srcEnd` is what a blank line carries in its place.
  
  `drawsInk` is a property of the code point and the face, not of the call that
  produced it: it does not flip when a dynamic bake lands or the outline
  threshold is crossed, so the same text reports the same slots every time. A
  zero-advance combining mark is `true` — it inks without advancing.
- 0bb27a5: Trailing whitespace hangs past the aligned edge
  
  A centered or right-aligned line was positioned on its full advance width,
  so a line that happened to end in a space sat half a space off from an
  identical line that did not. CSS hangs trailing whitespace and aligns on the
  ink; this now does the same.
  
  The space keeps its cell and its advance and simply hangs past the aligned
  edge, so nothing about the per-code-point cell mapping changes. Left-aligned
  lines were never affected.
- c2ffa49: Alignment can resolve against reading direction
  
  `align` gains `start` and `end` alongside `left` / `center` / `right`, and
  `TextStyle` gains `direction: 'ltr' | 'rtl'`. The split is CSS `text-align`'s:
  the relative pair resolves against the direction, the absolute pair ignores it.
  `resolveAlign(align, direction)` collapses one to the other and is exported for
  consumers that need an edge rather than an intent.
  
  Direction is an input, not something this package discovers. `@weasel-js/text`
  has no DOM, so a consumer that reads `getComputedStyle(box).direction` passes
  what it found; nothing here sniffs an environment.
  
  Defaults are unchanged — `align: 'left'`, `direction: 'ltr'` — so no existing
  layout moves. Making `start` the default alignment is a separate call.
  
  `@weasel-js/svg` carries the direction through: `direction` joins the
  inheritable presentation properties, and `text-anchor` is now written and read
  against it. Two things were wrong before and are worth naming, because both
  rendered plausible output:
  
  - `align: 'start'` serialized to `text-anchor="end"` — the opposite edge — via
    a mapping that assumed three values and read the fourth as its `else`.
  - SVG's initial `text-anchor` is `start`, which under `direction="rtl"` is the
    right edge, while this model's default `align` is `left`. They agree under
    `ltr` and only there, so an RTL document with no explicit anchor imported as
    left-aligned.
  
  This is alignment and round-tripping only. Layout still walks code points in
  logical order with the pen always increasing: there is no bidi reordering and
  no shaping, so a Hebrew or Arabic string aligns to the correct edge and still
  renders in logical order, and Arabic still renders unjoined.
- 4c097ef: Sit every run on a line on one baseline
  
  Mixed-size text hung each run off the *line top* at its own ascent instead of
  off a shared baseline, so a 16-unit run beside a 40-unit run floated up level
  with the big run's cap rather than standing on the line with it. Two faces with
  different ascents at the same size diverged the same way. Baseline alignment is
  what inline text does everywhere else, and the module header already claimed
  this behavior — the walk just never implemented it.
  
  A line now sinks one baseline far enough to clear its tallest run's ascent and
  places every glyph against it. Glyph quads derive their top from that baseline
  rather than from the pen's line top, which is the whole of the change:
  `qy0 = baselineY + (yoffset - metrics.base) * scale`.
  
  Uniform-size text — nearly all text — is unchanged, since the maximum over one
  value is that value. Only lines that actually mix sizes or faces move, and they
  move to where they always should have been.
  
  The test named "mixed-size runs share a baseline on the same line" asserted only
  a quad count and passed throughout; it now asserts the baselines.
- d933a89: Superscript, subscript and overline for styled runs
  
  `StyledRun` gains `script: 'super' | 'sub'` — a raised or lowered baseline and
  a smaller size together, the pair `<sup>` and `<sub>` imply. It is a preset
  over two new primitives rather than a mechanism of its own:
  
  - `baselineShift` — raise (positive) or lower (negative) a run off the line's
    shared baseline, in ems of the inherited font size.
  - `fontScale` — a multiplier on the inherited font size, the relative
    counterpart to `fontSize`. An absolute `fontSize` still wins over it.
  
  Naming either directly overrides that half of `script` and leaves the other
  alone. The preset's numbers are exported as `SCRIPT_METRICS` (58.3% size,
  ±33.3% position — Adobe's defaults, so a character panel can show percentages
  its users already recognize) and are derived, not read from the font: `OS/2`
  carries real `ySuperscript*` metrics but the baked atlas tier has no slot for
  them, and metrics that applied on one glyph tier and not the other would
  reflow text as it crossed the size threshold.
  
  `resolveRuns` folds all of it into one world-unit `baselineShift` and a final
  `fontSize`, so layout never learns superscripts exist — it places a run against
  a baseline and an offset. The shift moves a run's glyphs, its outline geometry
  and its own decoration rules together, and deliberately does not feed back into
  the line's baseline or height: a superscript rides the line rather than
  reflowing it.
  
  `overline` joins `underline` and `strikethrough` on both `TextStyle` and
  `StyledRun`, additive over the node style like the other two, and is now
  available to a custom `RunGrammar` as a `RunFlag`. The default markdown grammar
  is unchanged — it stays silent on the decorations, as it always has been.
- Updated dependencies [2621cbf]
- Updated dependencies [9977908]
- Updated dependencies [3386d64]
- Updated dependencies [84db1f6]
- Updated dependencies [94f2446]
  - @weasel-js/geom@1.3.0
  - @weasel-js/font@1.3.0
  - @weasel-js/paint@1.3.0
