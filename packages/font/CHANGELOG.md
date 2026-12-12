# @weasel-js/font

## 2.1.0

### Major Changes

- ab4415d: `glyphNeedsArea` takes the glyph's whole texture-to-pixel map, so it answers for sheared and turned glyphs as the shader does.
  
  It took the pixels per unit of u and of v; it now takes `[ux, uy, vx, vy]`, the pixel offset a unit step along u makes and then along v (the new `GlyphPxPerUv` type):
  
  ```ts
  // before
  glyphNeedsArea(fieldPerUv, pxPerU, pxPerV);
  // after, for an unturned, unsheared glyph
  glyphNeedsArea(fieldPerUv, [pxPerU, 0, 0, pxPerV]);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 73a3d73: `atlasUrlsOf(family, variant?)` answers the URLs an atlas variant is registered with
  
  A caller can find a URL conflict this way before `registerFont` rejects for it.
  
  <!-- entry: new api -->
- 3d830ce: `@weasel-js/font` exports its font collection helpers: `isFontCollection`, `isDataForkFont`, `sfntFromCollection` and the new `collectionNamesOf`.
  
  `sfntFromCollection(bytes, postScriptName?)` cuts one member out of a `.ttc` or `.dfont` as a standalone font. `collectionNamesOf(bytes)` lists every member's PostScript name in file order without cutting any out, with `null` for a member that carries none, and is empty for a single font.
  
  <!-- entry: api -->
- 622ce5c: `openTypeModuleOf(ns)` hands back the opentype.js module, so `openTypeModuleOf(opentype).parse` works under a bundler and under Node alike.
  
  <!-- entry: api -->
- a29c207: `fontFamilies(list)` reads a CSS `font-family` list into the names it holds, and `cssUnescape(text)` resolves CSS escapes.
  
  ```ts
  fontFamilies(`"A, B", 'O\\'Neil', Foo\\ Bar, serif`); // ['A, B', "O'Neil", 'Foo Bar', 'serif']
  ```
  
  A comma inside quotes, an escape or a function such as `var()` splits nothing, and a function entry comes back as
  written.
  
  <!-- entry: api -->
- 53906fd: `isDefaultIgnorable(cp)` is exported: whether a code point is one Unicode says a renderer shows as nothing, such as a joiner, a variation selector, or a soft hyphen.
  
  <!-- entry: api -->
- b33bfce: `isGenericFamily(family)` tells whether a name is a CSS generic keyword such as `sans-serif` or `system-ui`. A generic names no font a canvas can enroll.
  
  <!-- entry: api -->
- df8f65d: `enableLocalFontOutlines` keeps an outline face the app registered itself, and counts it in the result's new `kept`.
  
  Pass `replace: true` to have installed faces replace it, as every call did before.
  
  <!-- entry: fix api behavior -->
- c5016f3: A PDF embeds a font whose OS/2 `fsType` forbids subsetting whole, and `FaceEmbedding` reports it as `subsettable: false`.
  
  <!-- entry: fix api -->
- 5dddcab: `registerAvailableFonts()` enrolls the machine's installed fonts for canvas text, from a default list of the families macOS and Windows ship.
  
  `installedFamiliesIn(families)` answers which of `families` are installed, by measuring text against the generic
  families rather than trusting `document.fonts.check`. `registerAvailableFonts(candidates?)` enrolls those with
  `registerCanvasFont`, `MACHINE_FONT_CANDIDATES` unless given others, and returns their names and a `dispose`.
  `enableMachineFontOutlines()` and `disableMachineFontOutlines()` switch the enrolled families between distance
  fields and their real outlines, read through `queryLocalFonts`.
  
  <!-- entry: api new -->
- 622ce5c: `registerFontOutlines` takes a font already parsed with opentype.js, and kerns it from GPOS as it does a font it parses itself.
  
  Pass the parsed font as `parsed`, with the bytes it was parsed from as the source; nothing parses them again. The face matches what the default parser builds from the same bytes: metrics, outlines and GPOS pair kerning, extension lookups included, which opentype.js's own `getKerningValue` does not read. The source must be that one font rather than the collection holding it, and `parsed` does not combine with `parser`.
  
  ```ts
  const font = openTypeModuleOf(opentype).parse(bytes);
  registerFontOutlines('Inter', {}, bytes, { parsed: font });
  ```
  
  <!-- entry: rank=5 new api -->
- 2f325a7: A font resolution waiting on a substitute face still loading names that face in `awaiting`.
  
  `ResolveResult.awaiting` is `{ family, weight, style }`, set only on such a miss; `resolved` still names the requested family meanwhile.
  
  <!-- entry: api -->
- 2ec9936: `@weasel-js/font/sfnt` unpacks a `.ttc` collection or a `.dfont` into one face's standalone sfnt bytes, before any parser and without a browser.
  
  It exports `sfntFromCollection(bytes, postScriptName?)`, which also lists every member's PostScript name, plus `isFontCollection`, `isDataForkFont` and `postScriptNameOf`.
  
  <!-- entry: api new -->

### Patch Changes

- 308279c: A baked font atlas with translucent texels draws its glyphs from the field as baked, on WebGL and WebGPU alike.
  
  `registerFont` decodes the atlas with `premultiplyAlpha: 'none'`, and the renderer uploads it as held, so alpha no longer scales the distance field. A `GlyphTextureSink`'s `upload` takes an `ImageBitmap` holding straight texels.
  
  <!-- entry: fix -->
- ca37798: A family the `'canvas'` fallback policy enrolls on first use advances `faceGeneration` and tells `subscribeGlyphReady`. A mounted font picker lists it without waiting for an unrelated rerender.
  
  <!-- entry: fix -->
- 4d86107: `subscribeGlyphReady` hears about a canvas face dropped past the face cap once the code that dropped it returns. A font picker rendering a new family no longer updates other mounted components while React renders it.
  
  <!-- entry: fix -->
- 0abc627: A CFF face whose FDArray Font DICTs share one Private DICT is checked in time proportional to its size, and one whose INDEXes lie over one another is refused, rather than the check holding the face's load.
  
  <!-- entry: fix -->
- eb84643: The outline parser checks a CFF2 face's table before reading it, as it already checked CFF 1, and refuses a damaged one with an error rather than hanging on it.
  
  <!-- entry: fix -->
- 2aa343e: The outline parser refuses a `.ttc` member that lists a table twice or points two tables at the same bytes, with an error naming them, rather than allocating many times the file's size.
  
  <!-- entry: fix -->
- cba4607: The outline parser refuses a `.dfont` whose map names one `sfnt` resource more than once, or two that overlap, rather than copying it once for each reference.
  
  <!-- entry: fix -->
- 879cd9e: DOM text, such as the text edit overlay, stops using a face whose outline replacement failed to load, and falls back as the canvas does.
  
  <!-- entry: fix -->
- 192c8d4: The outline parser checks a `CFF2` table, and a `CFF ` table of version 0, before reading it, refusing a damaged one.
  
  <!-- entry: fix -->
- 174d2dc: A face asking a font collection for a member it lacks fails naming that member, even when the first member is damaged.
  
  <!-- entry: fix -->
- 553dc09: The warning for a fallback family whose font load failed names the failed load and its error, not a missing registration.
  
  <!-- entry: rank=-5 fix -->
- b606900: Text set in a stand-in family is laid out again as soon as an eager `registerFont` for its own family starts loading.
  
  <!-- entry: fix -->
- eac918b: `FaceEmbedding.embeddable`'s doc says when an OS/2 version 0–2 font setting Restricted still embeds.
  
  <!-- entry: fix -->
- 60a2a3b: A face picked from a font collection by an empty PostScript name fails to load, rather than drawing the first member.
  
  <!-- entry: fix -->
- 904c681: A missing family's fallback warning is given again when its default family, or why that default serves nothing, changes.
  
  <!-- entry: fix -->
- bff6820: `parseFontStyle` reads ExtraHeavy and UltraHeavy as weight 950, like ExtraBlack, apart from a family's Heavy face.
  
  <!-- entry: fix -->
- 1926a01: `enableLocalFontOutlines` gives a weight's slot to the plain face over one like DisplayBold, whose qualifier runs into the weight.
  
  <!-- entry: fix -->
- d1a0a9b: `enableLocalFontOutlines` lists a family in `families` when every installed face of it was kept in favor of an outline face the app registered.
  
  <!-- entry: fix -->
- 9a846f9: `enableLocalFontOutlines` registers no installed face of another width, such as Condensed, so text keeps its width at every size.
  
  <!-- entry: fix -->
- b8656b2: DOM text in an installed face with no PostScript name loads the face's bytes, not a `local("")` that names no font.
  
  <!-- entry: fix visual -->
- bf97886: `enableLocalFontOutlines` gives a family's 400 slot to its Roman, Plain or Regular face over a lighter Book face.
  
  <!-- entry: fix -->
- 4c16afa: `enableLocalFontOutlines` keeps a plain "Demi Oblique" or "Ultra Thin" face over a "Condensed" one of the same weight and slant.
  
  <!-- entry: fix -->
- 2e22b60: Text zoomed far out no longer picks up faint rectangles of ink across the empty parts of its glyphs' atlas cells.
  
  <!-- entry: fix visual -->
- 1711772: `resolveGlyph` returns null for a number that is not a code point, rather than throwing a `RangeError` from its warning.
  
  <!-- entry: fix -->
- 5f185cf: The missing-glyph warning for substituted text names the family the text asked for as the one to pass to `registerCanvasFont`.
  
  <!-- entry: fix -->
- 6c0ffad: `FaceEmbedding.outlines` is `'cff'` for a face with CFF2 outlines, so a document writer no longer treats it as TrueType.
  
  <!-- entry: fix -->
- be2bdfe: A font file read again for DOM text after the canvas loaded it is no longer held until the face is unregistered.
  
  <!-- entry: fix perf -->
- 910e48c: The outline parser refuses a font whose `cmap`, `CFF `, `CFF2`, `glyf` or `loca` table is listed twice or runs past the end of the file.
  
  <!-- entry: fix -->
- 5a3c617: `FaceEmbedding`'s `ascent` and `descent` are the vertical metrics the face sets text by, typo metrics included where the font asks for them.
  
  <!-- entry: fix -->
- ab725ed: The outline parser draws a variable font's named instances, so an installed variable font's Bold draws from outlines too.
  
  <!-- entry: fix -->
- 1566eb9: An outline face registered for a weight or style draws in place of an atlas of the family that would fake it. The substitute policy's warnings come once per weight bucket rather than once per weight.
  
  <!-- entry: fix -->
- e2a9fc9: A face's embedding names it by the PostScript name its collection member was picked by, read only from inside the `name` table.
  
  <!-- entry: fix -->
- 6b0fa8a: `_resetFontRegistryForTests` closes the atlas images of the faces it drops, freeing their decoded pixels at once.
  
  <!-- entry: fix -->
- aca6464: `_resetFontRegistryForTests` and `_resetFallbackForTests` move `faceGeneration()`, so a cached layout is measured again.
  
  <!-- entry: fix -->
- 1596deb: A family whose `replace` registration failed falls back at once, rather than counting as loading until the fetch it replaced settles.
  
  <!-- entry: fix -->
- 4852863: `textureCacheKey` prefixes a font atlas's key with `font:`, so an atlas never shares a GPU texture with an image.
  
  <!-- entry: fix -->
- 48b15e2: `warmFonts` loads the atlas face a render falls back to when the canvas or outline tier cannot serve the variant.
  
  <!-- entry: rank=-5 fix -->
- 19af685: `warmFonts` rejecting for one family leaves no unhandled rejection from a load it started for an earlier one.
  
  <!-- entry: fix -->
- ca5003a: `warmFonts` resolves at once for a landed atlas variant, whatever weight asks for it, while a `replace` of it fetches.
  
  <!-- entry: fix -->
- 36e9728: `warmFonts` waits on the outline of the atlas face that draws a weight, which shapes its text, not the weight asked for.
  
  <!-- entry: fix -->
- 94aa219: A font whose older OS/2 table sets Restricted beside Preview & Print or Editable reports itself embeddable, as the OpenType spec reads it.
  
  <!-- entry: fix -->
- 03c775e: Outline text kerns by its script's default language system, so a pair a font kerns only for one language, such as Dutch or Turkish, is no longer kerned in other text.
  
  <!-- entry: fix -->
- 4c54a3b: An outline face whose GPOS `kern` feature holds no pair kerning takes its kerning from its legacy `kern` table.
  
  <!-- entry: fix -->
- 8ecc416: GPOS kerning skips a lookup or pair set that a font names past the end of its list, instead of reading other bytes of the font as one.
  
  <!-- entry: fix -->
- 77c9f68: Loading a font whose GPOS lists repeat one long list of lookups no longer hangs: the face kerns from its legacy `kern` table instead.
  
  <!-- entry: fix -->
- 1017c16: A damaged GPOS whose ScriptList records all name one Script table loads in time proportional to its size, rather than holding the face's load for minutes.
  
  <!-- entry: fix -->
- 1df1630: A local font that reports an empty PostScript name loads its outlines from the file's first face, as DOM text already did, rather than failing on the canvas.
  
  <!-- entry: fix -->
- f899a26: DOM text set in a local font whose PostScript name holds a line break or control character asks the browser for that same face.
  
  <!-- entry: fix -->
- 95f2eb3: `enableMachineFontOutlines` and `disableMachineFontOutlines` act only on families enrolled with `registerCanvasFont`, not on one the `'canvas'` fallback policy enrolled for a document's missing face.
  
  <!-- entry: fix -->
- caef83f: `registerAvailableFonts` and `installedFamiliesIn` leave out a family the browser only draws as another candidate, such as Helvetica drawn as Arial on Windows, so a font menu no longer offers a face the machine does not have.
  
  <!-- entry: fix -->
- 4400749: `disableMachineFontOutlines` drops the outline faces `enableMachineFontOutlines` registered, and leaves the ones the app registered itself.
  
  <!-- entry: fix -->
- 7e97135: A CFF glyph whose charstring fails to parse measures as uncovered in text layout, so the rest of its run still lays out, rather than throwing out of it.
  
  <!-- entry: fix -->
- 0a1ec83: A stroked outline glyph whose parser leaves a contour open before a relative move into the next one draws that contour's closing edge, with the next contour where it was.
  
  <!-- entry: fix visual -->
- 1200ec0: An outline face remembers at most 8192 glyph paths, so a face asked for many distinct characters no longer grows its memory without limit.
  
  <!-- entry: fix perf -->
- d0611f4: `loadFontOutlines` moves to a registration that replaced the one it was waiting on as soon as it lands, rather than waiting for the replaced source to settle, which might never happen.
  
  <!-- entry: fix -->
- 80c9491: A `fontOutlineRegistry` subscriber that calls `loadFontOutlines` as a face starts loading joins that load, rather than parsing the face a second time.
  
  <!-- entry: fix -->
- 51b313b: An outline face registered again under the same family and variant warns about its own failed load or glyph.
  
  <!-- entry: fix -->
- a29c207: `refreshCanvasFont` re-measures a face whose family list names a quoted family holding a comma or an escape.
  
  <!-- entry: fix -->
- 7a1afa6: `registerFont` rejects a variant registered again with other URLs rather than throwing, joins a replacement still fetching when called again with its URLs, fetches an eager replacement of a lazy declaration now, and lands only a variant's newest fetch. A failed replacement no longer makes `warmFonts` reject while the face it would have replaced still draws, and `warmFonts` waits through a superseded fetch for the one that replaced it. A lazy registration that fails no longer leaves an unhandled rejection, and glyph-ready subscribers see a failed load as failed, not loading.
  
  <!-- entry: fix -->
- aad3042: A damaged `.ttc` whose members share or overlap one large table directory is read in time proportional to its size, and refused when its directories list more records than the file holds, rather than hanging the outline load.
  
  <!-- entry: fix -->
- 2c0c1b7: The outline parser refuses a WOFF table recording a length its compressed data could not inflate to, before allocating it.
  
  It also holds each inflated table only once while unpacking.
  
  <!-- entry: fix -->
- 30b0171: The outline parser refuses a WOFF file that lists a table twice or points two tables at the same bytes.
  
  <!-- entry: fix -->
- 69c479c: A damaged WOFF whose tables record far more bytes than they decompress to is refused without first reserving the memory those recorded lengths claim.
  
  <!-- entry: fix -->
- adc3189: A WOFF face whose table inflates past its recorded length fails to load as soon as it does, without inflating the rest.
  
  <!-- entry: fix -->
- Updated dependencies [bee2a8d]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [76886ea]
- Updated dependencies [86f1d48]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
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
- Updated dependencies [1ad64bc]
- Updated dependencies [ddbbc6c]
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- cc5b0c3: `cssFontFamily` and `cssFontFamilyLoading` take a weight and a style after the family, instead of an object.
  
  That is how `getAtlasFont`, `isFontPending` and the other face lookups take them.
  
  ```ts
  // before
  cssFontFamily('Inter', { weight: 700, style: 'italic' });
  // after
  cssFontFamily('Inter', 700, 'italic');
  ```
  
  <!-- entry: breaking -->
- 959af37: `markAllFontsNotUploaded` is gone from `@weasel-js/font`; it had done nothing since each texture cache started deduplicating its own uploads.
  
  Delete the call. A renderer restoring a lost context re-uploads atlases through its new texture cache without it.
  
  ```ts
  // before
  markAllFontsNotUploaded();
  // after: nothing
  ```
  
  <!-- entry: breaking -->
- da15963: `getFont` is `getAtlasFont`: it looks up a registered atlas face only, never an outline or canvas one.
  
  ```ts
  // before
  const entry = getFont('Inter', 700);
  // after
  const entry = getAtlasFont('Inter', 700);
  ```
  
  <!-- entry: breaking api -->
- e95a396: `metricsOf` is `glyphMetricsOf`: the `GlyphMetrics` of the tier a font resolved to.
  
  ```ts
  // before
  const metrics = metricsOf(cachedFontVariant(family, 400, 'normal'));
  // after
  const metrics = glyphMetricsOf(cachedFontVariant(family, 400, 'normal'));
  ```
  
  <!-- entry: breaking api -->
- 4daf896: `fontPending` is `isFontPending`, prefixed like the other predicates.
  
  ```ts
  // before
  if (fontPending('Inter', 700)) return;
  // after
  if (isFontPending('Inter', 700)) return;
  ```
  
  <!-- entry: breaking api -->
- d4a593d: `listFonts` is `listAtlasFonts`: it lists the atlas tier only, beside `listFontOutlines` and `listCanvasFonts`.
  
  ```ts
  // before
  const families = listFonts().map((f) => f.family);
  // after
  const families = listAtlasFonts().map((f) => f.family);
  ```
  
  <!-- entry: breaking api -->
- 558f742: `outlineMetrics` is `outlineFace`, named for the `OutlineFace` it returns.
  
  ```ts
  // before
  const face = outlineMetrics(family, 400, 'normal');
  // after
  const face = outlineFace(family, 400, 'normal');
  ```
  
  <!-- entry: breaking api -->
- b1cfa76: `OutlineVariant` is gone; `registerFontOutlines`, `unregisterFontOutlines` and `loadFontOutlines` take the same `FontVariant` that `registerFont` does.
  
  The two types were identical. Import `FontVariant` instead:
  
  ```ts
  // before
  import type { OutlineVariant } from '@weasel-js/font';
  // after
  import type { FontVariant } from '@weasel-js/font';
  ```
  
  <!-- entry: breaking -->
- 9339b45: `OutlineFontOptions` is `RegisterFontOutlinesOptions`, named for `registerFontOutlines`, which takes it.
  
  ```ts
  // before
  const opts: OutlineFontOptions = { cssSrc: 'local("Inter")' };
  // after
  const opts: RegisterFontOutlinesOptions = { cssSrc: 'local("Inter")' };
  ```
  
  <!-- entry: breaking api -->
- 787c496: `resolveGlyphFallback` is `resolveCanvasFallback`: it resolves a face's canvas tier and takes no glyph.
  
  ```ts
  // before
  const fallback = resolveGlyphFallback(family, 400, 'normal');
  // after
  const fallback = resolveCanvasFallback(family, 400, 'normal');
  ```
  
  <!-- entry: breaking api -->
- 59e80c0: `registerFont` throws when a variant already registered is registered again with other URLs, unless the call passes `{ replace: true }`.
  
  Calls that used to keep the first URLs in silence now throw, naming the family, the variant and both pairs of URLs. Registering the same URLs again is still a no-op. To swap in another atlas:
  
  ```ts
  registerFont('Inter', {}, '/b.json', '/b.png', { replace: true });
  ```
  
  A replaced variant that has loaded, or is loading, fetches the new files, and a lazy one fetches them when first used.
  
  <!-- entry: breaking api -->

### Minor Changes

- 6606d90: `cssString` is exported: text as a CSS string token that reads back as the same text, line breaks included.
  
  <!-- entry: api -->
- 4be1a3f: `registerFontOutlines` and `registerCanvasFont` return a function that takes the registration out again.
  
  So do `registerBidi`, `registerShaper` and `registerDisplayKind`.
  
  A registration a later one replaced is left alone, so the function is safe to call from an effect's cleanup:
  
  ```ts
  useEffect(() => registerFontOutlines('Inter', { weight: 700 }, '/fonts/inter-bold.ttf'), []);
  ```
  
  <!-- entry: api -->
- df2ae04: `@weasel-js/font/test-seams` exports the types its seams take and return.
  
  New exports: `DynamicPage`, `GlyphRasterizer`, `RasterFaceMetrics`, `RasterizedGlyph`, and `RasterizedColorGlyph`.
  
  <!-- entry: rank=-1 api -->
- f3a1232: A `text-layer` draw command keeps text on the GPU.
  
  `{ kind: 'text-layer', texts }` draws its `TextDrawCommand`s as drawing each in turn would, but uploads every glyph once, as one instance, and draws it with one call a frame however the view moves.
  
  At 114,400 glyphs, a frame of unchanged text drops from 8 ms of CPU to 0.1 ms, and from 11 ms to 3 ms end to end, still or moving; at 1.28M, from 103 ms to 26 ms (`tests/perf/text-wall.spec.ts`). The layer is kept by the identity of `texts` and freed at the end of a frame that does not draw it. A layer holding an underline, a stroke, a fill that is not a solid color, a color glyph, or a glyph big enough on screen for the outline tier is drawn text by text instead.
  
  ```ts
  const wall: DrawCommand = { kind: 'text-layer', texts: lines.map((l, i) => textCommandFromRuns(0, i * 16, l, style)) };
  renderer.render([wall], view);
  ```
  
  `GpuDevice.draw` takes an instance count, and a vertex buffer layout's `step: 'instance'` advances once an instance. `@weasel-js/core` exports `TextLayerDrawCommand`, and `renderNeeds` reads a layer's fonts and paints. `@weasel-js/pdf` writes a layer's texts. `@weasel-js/font` exports `GLYPH_AREA_FROM`.
  
  <!-- entry: api perf -->

### Patch Changes

- 15072f4: `registerCanvasFont` keeps a family registered until every caller that registered it has called its disposer.
  
  Each call's disposer now releases that call's own hold. `unregisterCanvasFont` still removes the family outright.
  
  <!-- entry: fix behavior -->
- d916cae: Past its cap of canvas faces, the canvas font tier drops the face used longest ago, not a face still drawn every frame.
  
  <!-- entry: fix perf -->
- 98df398: A canvas glyph that found no room in a full atlas draws once the text using it fits, not only after a new glyph is asked for.
  
  <!-- entry: fix visual -->
- 77670c1: The canvas font tier draws a weight outside 1 to 1000 at the nearer end, and one that is not a number at 400.
  
  A weight that is not a number also warns once.
  
  <!-- entry: fix visual -->
- c131bff: The canvas font tier keeps at most 256 faces, so a weight tween or families typed into a font field no longer grow its memory.
  
  <!-- entry: fix perf -->
- c117e62: `listAtlasFonts` and `listFontWeights` list an eagerly registered variant while it fetches, as they already listed a lazily declared one.
  
  <!-- entry: fix -->
- 89f4197: A font holding a damaged CFF table under a TrueType signature fails to load as an outline face instead of holding the parser.
  
  <!-- entry: fix -->
- 95a1a63: A CID-keyed CFF font whose FDArray holds a damaged Private DICT fails to load as an outline face instead of holding the parser for a minute.
  
  <!-- entry: fix -->
- a343f1b: Replacing a registered atlas closes the old atlas image, as does a fetch a later replacement overtook, freeing the memory at once.
  
  <!-- entry: fix perf -->
- 221fe20: A family name holding an apostrophe or a quote, such as `Hoefler's Text`, is quoted for CSS, so canvas text and the edit overlay draw in it.
  
  <!-- entry: fix visual -->
- 9455fc1: `cssFontFamily` quotes a family the DOM draws as it stands, so the edit overlay can set a name like `Font 3D`.
  
  <!-- entry: fix -->
- 5879169: `parseBmFont` ignores a `distanceField.distanceRange` that is not finite, so such an atlas draws antialiased text.
  
  <!-- entry: fix visual -->
- 890ce71: A font variant whose `replace` fetch fails keeps holding the URLs of the atlas it still draws.
  
  Registering it again with other URLs throws, or takes `replace`, as it would before the failed attempt.
  
  <!-- entry: fix -->
- 5e44587: A family registered with only a 300, only a 700 or only an italic face draws in its nearest face, not in another family.
  
  The outline tier and `registerCanvasFont` still serve the request first when either has the family.
  
  <!-- entry: fix visual -->
- 8e5f1cf: An outline face's kerning lookups keep a bounded memory however many distinct glyph pairs a long session sets.
  
  <!-- entry: fix perf -->
- 57df97b: An outline face kerns a pair by one script's `kern` lookups, rather than adding up every script's lookups that cover it.
  
  <!-- entry: fix -->
- dbf591e: Text resolving a font face fetches only the lazily declared variant it will draw in, never the family's other declared variants.
  
  <!-- entry: fix perf -->
- 662f94f: `loadFontOutlines` and `fontEmbedding` answer for the face registered when its load settles, not one replaced while it loaded.
  
  A PDF export no longer loses a face's embedded font to a re-registration during the load.
  
  <!-- entry: fix -->
- 956a71a: Resolving a canvas-served font where there is no canvas, as under SSR or in a worker without `OffscreenCanvas`, misses instead of throwing.
  
  <!-- entry: fix -->
- 7001f43: Under the `'none'` policy, a family passed to `registerCanvasFont` draws characters its atlas lacks, and emoji, from installed fonts.
  
  <!-- entry: fix visual -->
- 39422f9: An outline face's function or `Blob` source is read once when DOM text needs the face before the canvas does.
  
  <!-- entry: fix -->
- bb7be0b: Text using more canvas glyphs than the atlas pages hold no longer empties the pages over and over as they refill.
  
  The glyphs that do not fit stay undrawn, with one warning, and the rest hold steady.
  
  <!-- entry: fix visual perf -->
- 1cee200: `registerFont` refuses a multi-page BMFont atlas, naming the first glyph past page 0, rather than drawing those glyphs from page 0's image.
  
  <!-- entry: fix -->
- 37514fc: A large emoji whose sharper bake found no room while the sharp pages refilled is baked sharp once they settle.
  
  <!-- entry: fix visual -->
- bebd64f: Emptying every canvas atlas page no longer also empties the sharp emoji pages a moment later.
  
  <!-- entry: fix perf -->
- 4baee32: The `'substitute'` policy draws in a default family registered only with `registerFontOutlines`, rather than drawing nothing.
  
  <!-- entry: fix visual -->
- 8745b50: `_resetDynamicFontsForTests` cancels a pending atlas emptying and forgets what each texture cache was sent.
  
  <!-- entry: fix -->
- 7dbeddb: A local variable font's named instances other than its default keep their text on the SDF tier instead of drawing the default's outlines.
  
  `enableLocalFontOutlines` registers each instance, and the outline parser can draw only the default.
  
  <!-- entry: fix behavior -->
- dbf591e: Text waits for the font variant it will draw in while it fetches, rather than laying out in another and reflowing.
  
  <!-- entry: fix visual -->
- 839a4b2: `warmFonts` rejects for a family whose atlas load already failed, until that variant is registered again.
  
  <!-- entry: fix -->
- 1810479: A WOFF outline face kerns, embeds in a PDF, and has its tables checked for damage exactly as the same font's TTF or OTF does.
  
  <!-- entry: fix -->
- d598b83: A WOFF2 file given to `registerFontOutlines` fails with a warning saying to register its TTF, OTF or WOFF file instead.
  
  <!-- entry: fix -->
- 0bb9ac6: Outline fonts no longer fail in a browser build that resolves `opentype.js` from the workspace root, where a 1.3.4 copy used to sit.
  
  <!-- entry: fix -->
- 7b298cb: An outline face fails to load with a clear error under an opentype.js older than 2, instead of drawing every glyph as a box.
  
  <!-- entry: fix -->
- e824816: Errors about a face or engine that cannot serve text now say what to do about it.
  
  A fallback face with no outlines is named with the call that registers it, a failed outline load points at its logged reason, a bad shaping feature shows the forms it takes, and `enableLocalFontOutlines` names `canQueryLocalFonts()`.
  
  <!-- entry: fix -->
- Updated dependencies [84028cb]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [e6871f1]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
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
- Updated dependencies [5202a9f]
  - @weasel-js/registry@2.0.0

## 1.19.1

### Patch Changes

- 08dd689: DOM text set through `cssFontFamily` stops using a variant's file once `unregisterFontOutlines` drops that variant.
  
  <!-- entry: fix -->
- Updated dependencies [8562ebe]
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- a5c9cf0: `parseBmFont` refuses an atlas glyph or kerning that is not an object or holds a non-finite field, naming the entry and field.
  
  <!-- entry: fix -->
- 0717d38: A glyph from a CFF (`.otf`) face keeps every vertex of its outline. TrueType outlines now keep the line back to each contour's start before the closing `Z`, which draws the same.
  
  <!-- entry: fix visual data -->
- 0dd9f6e: A CFF glyph whose outline holds a non-finite coordinate is drawn from the SDF tier, as any glyph the outline parser cannot read is.
  
  <!-- entry: fix -->
- 88147f8: A damaged CFF (`.otf`) face is refused at once instead of holding the page for up to a minute while it loads.
  
  <!-- entry: fix -->
- e97950f: A face whose `cmap` names more code points than exist is refused at once instead of running the page out of memory while it loads.
  
  <!-- entry: fix -->
- 874d96f: A truncated font collection is refused with a "font collection is truncated" error instead of an out-of-range `RangeError`.
  
  <!-- entry: rank=-5 fix -->
- 1b65290: A font family name holding a line break or a control character keeps its name in CSS, in `cssFamilyName`, `cssFontFamily`, and DOM text.
  
  <!-- entry: fix -->
- 309adac: An outline face with no `hhea` table embeds in a PDF, or wherever `fontEmbedding` is read, at the ascent and descent its `OS/2` states.
  
  <!-- entry: fix -->
- 0a8d096: An outline face whose font has a `name` table with no names embeds, as a PDF export does, with an empty PostScript name rather than throwing.
  
  <!-- entry: rank=-5 fix -->
- 4355423: `faceMetricsFromTables` leaves out a metric whose value, divided by the em, is not finite or is a rule 0 ems thick.
  
  <!-- entry: fix -->
- 9ce04e0: A font whose GPOS feature or lookup lists point past the end of the file loads as an outline face, skipping the kerning it cannot read.
  
  <!-- entry: rank=-5 fix -->
- 5bd979f: An outline face whose GPOS kerning points a subtable past the end of the file loads and lays out, kerning nothing through that subtable.
  
  <!-- entry: rank=-5 fix -->
- ca98945: `registerFontOutlines` loads an `ArrayBuffer` made in another realm, such as an iframe's.
  
  <!-- entry: fix -->
- b0e09ef: The default outline parser rejects a font with no units per em or no ascent, so its text keeps rendering from the SDF tier. That is a font with no `head` table, or with neither `hhea` nor `OS/2`.
  
  <!-- entry: fix visual -->
- 9975edb: A font collection with one unreadable member still unpacks the others, listing that member's name as `null`. A member is unreadable when its table directory or `name` table runs past the end of the file.
  
  <!-- entry: rank=-5 fix -->
- 88b4697: `warmFonts` waits only on the families it names, so warming `a` no longer waits on, or fails with, a family named `a|400`.
  
  <!-- entry: fix -->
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
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- Updated dependencies [b188aea]
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- c9fb4d6: Fixes to glyph outlines, local font weights, and loads that fail once.
  
  - A glyph outline whose parser leaves a contour open before a relative `m` keeps its contours in place. Closing that contour moved the pen back to the contour's start, so the `m` and every contour after it landed somewhere else. Such a contour now stays open as written; every other contour is still closed.
  - `parseFontStyle`, and so `enableLocalFontOutlines`, reads a lone `Demi` as 600, `DemiLight` as 350, and a numbered `W0`–`W9` weight (Hiragino Sans on macOS) as its number times 100, `W0` sharing 100 with `W1`. Before, all of them read as 400 and the faces of a family collided in one slot.
  - `loadShaper` tries again after a load that failed, and the outline tier imports `opentype.js` again after an import that failed. Before, one failed fetch left every later call failing for the rest of the session.
  - A closing bracket that starts a piece of text in its opening bracket's script is shaped in that script's direction, as its opening bracket was: the `)` of `שלום (abc)` is now shaped right to left.
  - Doc fixes: `DEFAULT_BAKE_BUDGET` names `subscribeGlyphReady`, and the bidi README says that `@weasel-js/text-shaping` depends on it.
- @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- c7e8680: Text fixes from an audit:
  
  - An outline face registered again while its first file was still loading no longer builds the DOM face from the old file's bytes.
  - Registering a bidi engine or shaper (`registerBidi`, `registerShaper`) after text was first drawn now lays that text out again in its picking silhouette, in `textClusters` and in retained layers; it used to keep the order and widths from before. New `textEngineGeneration()` counts those registrations.
  - `runsToMarkdown` writes markers only where a flag changes, so two adjacent italic (or bold) runs no longer come back from `markdownToRuns` as bold (or plain).
  - The text edit overlay keeps a run's screen-pixel `fontSize` and `letterSpacing` (`{ px }`): it showed the run at the node's size and dropped the override on commit.
- 5f9b5d0: Type fixes from an audit:
  
  - The text edit overlay waits for, and sets, a run's own family in the node's weight and style when the run names no weight or style of its own. It asked for 400 normal, so an edit in a bold node could show before its face had loaded.
  - `fontHold: 0` shows the edit overlay at once, as documented; it stayed transparent until a zero-length timer fired.
  - A numeric `startEdit` caret is placed by the same offset rules as every other selection in the overlay.
  - `unregisterCanvasFont` drops the family's glyphs still waiting to bake, so they no longer take atlas room.
  - Bidi reordering is linear in the number of tabs and separators on a line; it was quadratic.
- Updated dependencies [b93c1dd]
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- d90931a: The renderer can draw with WebGPU. `new WeaselRenderer({ gpu: { device, canvas }, width, height, dpr })` builds one synchronously from a `GPUDevice` the caller holds, and `requestRendererDevice()` returns the page's one shared device, or `null` where WebGPU is unavailable. `gpu.antialias: false` draws the canvas single-sampled, as WebGL's `antialias` context attribute does; the default is 4× multisampled. A lost device is reported once and the renderer draws nothing after it.
  
  `renderIdsAsync` reads ids back as a promise on either backend. `renderIds` stays synchronous on WebGL and throws on WebGPU, naming `renderIdsAsync`.
  
  On WebGPU a program or effect draws from its WGSL. A custom program's WGSL supplies `fn fragment(in: Varyings) -> vec4f`, and optionally `fn vertex(v: KitVertex) -> Varyings`, inside the kit's prelude; its own uniforms are a struct at `@group(1) @binding(0)`, its textures group-1 variables each beside a `<name>_sampler`. An effect's WGSL supplies `fn effect(in: EffectVaryings) -> vec4f`. Coordinates are top-left: `kit.fragOrigin` is the drawing buffer's corner counted from the top. A program or effect without WGSL draws nothing on WebGPU and is reported once. The built-in blur and vignette carry WGSL.
  
  A registered paint kind's WGSL supplies `fn fragment(in: PaintVaryings) -> vec4f`, and optionally `fn vertex(v: PaintVertex) -> PaintVaryings`, inside the kit's paint prelude, which reads the path vertex and declares `kit.proj`, `model`, `worldInv` and `origin`. `renderer.backend` says whether a renderer draws with `'webgl2'` or `'webgpu'`.
  
  Core's canvases take `backend: 'webgl2' | 'webgpu' | 'auto'` (`<Canvas>`, `<SceneCanvas>`, `<DrawCanvas>`, `<SceneViewCanvas>`), default `'webgl2'`, and `CanvasBackendProvider` sets it for every canvas beneath it. `'auto'` takes WebGPU where a device is available and every program registered so far has WGSL. The choice is made at a canvas's first paint, which waits for the device; a tile of a shared canvas always paints with WebGL 2.
  
  Breaking: `CanvasExtensionApi.pickAt` and `readIds` now return promises, so they read ids on WebGPU too. `readIdsSync` answers at once on WebGL and returns `null` on WebGPU; `geometry.picking: 'pixels'` reads it and walks the shapes where it is `null`.
  
  <!-- bump-approved: minor: maintainer — 1.17.0 release requested 2026-11-07 -->
- df080bc: `<SceneViewCanvas worker>` paints its scene from a worker. The component hands its canvas to the worker with `transferControlToOffscreen`, and on each frame sends it only what changed: the changed nodes in their saved form, the pose overrides, and the view, size, and layer settings. The worker keeps its own copy of the scene and draws it with its own renderer. Hit-testing, input, and overlays stay on the page. The worker's module imports `serveSceneRender` from the new `@weasel-js/core/render-worker` entry and registers whatever paints a node there: node shapes, fonts, paint kinds, shader programs (GLSL, WGSL, or both), and the scene registry. `alphaFor` still applies: the page calls it and sends the alphas that changed, and scroll offsets cross too. `workerRef` gives `snapshot()` in place of `toBlob`, which a transferred canvas no longer allows. A host that is not React drives `startSceneRenderWorker` from its own frame loop.
  
  The worker runs no loop of its own: it paints when the page's frame loop sends a frame, so it paints nothing while the canvas is off screen or the tab is hidden. A worker decodes raster images itself, and asks the page for an SVG source, which needs an `<img>` to rasterize.
  
  The renderer's `canvas` option takes an `OffscreenCanvas`. The image cache's own loader decodes rasters with `fetch` and `createImageBitmap` where there is no `<img>`, and `setImageLoader` replaces it. A worker's `self.fonts` loads invalidate glyphs the way `document.fonts` loads do.
  
  A worker view runs its own animator. The worker module registers animation programs by key (`serveSceneRender({ animations })`), and the page plays them through `workerRef.current.animator.play(key, params)` and steers them by id or key; their vertex-color and trim overrides paint as an `animator` does on the page. The animator moves on the page's frames, so it stops while the canvas is unseen, and given `clock` it follows a page clock: its pause holds the animations, and a seek back plays them backward. `hostAnimator` in `@weasel-js/animator` is that animator for any host that runs its own frames.
  
  An image node can draw a `bitmapSrc` bitmap in a worker view: the worker asks the page for it and is sent a copy. `bitmapSrc` names now carry a token of the realm that minted them, and `adoptBitmapSrc` puts a bitmap minted in another realm into the image cache under its name.
  
  `<SceneCanvas worker>` paints the scene layers from a render worker and the rest of the layer stack on the page: the layers below the scene and above it (grid, ghosts, selection and path-edit chrome, consumer layers) each paint into a page canvas of their own, stacked with the worker's, and the top one takes input. A page layer placed between two scene layers gives each part of the scene its own worker. The handle's `readIds` and `pickAt` read every canvas of the stack, the worker's a round trip away and in the page's `scenePickIds` numbering, and `readIdsSync` answers `null` there, so `geometry.picking: 'pixels'` walks the shapes. A prop worker mode cannot honor is a type error: `animator`, `paintInto`, `inputElement`, `backend`, and a scene slot's functions; the worker's canvas and the page's beside it paint with WebGL 2. The handle's `worker` gives the worker's animator and a snapshot of the whole stack.
  
  This changes `SceneCanvasProps` and `SceneViewCanvasProps` into unions of a page-painted and a worker-painted branch, which breaks a wrapper that writes `Omit<SceneCanvasProps<…>, K>`: an `Omit` of a union merges its branches, and the merged props are assignable to neither. Distribute it instead, `SceneCanvasProps<…> extends infer P ? (P extends unknown ? Omit<P, K> : never) : never`, as `LeanSceneCanvasProps` and labkit's `TrialSceneCanvasProps` now do. `SceneViewCanvas` also takes `dpr`.
- @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [25a1ff7]
  - @weasel-js/registry@1.16.1

## 1.16.0

### Patch Changes

- @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [f1906a8]
  - @weasel-js/registry@1.15.2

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
- @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 3f13a49: New `cachedFontVariant(family, weight, style)` in `@weasel-js/font` resolves a face as `resolveFontVariant` does,
  but hands back one frozen result per face for an exact match rather than a new object every call. Text layout,
  painting and run resolution now read faces through it, so a HUD readout rewritten every frame no longer
  allocates a result per label. `resolveFontVariant` still returns an object of the caller's own on every call.
- e05ddd3: Small atlas text keeps its weight and position as it moves between pixels. A glyph small enough for area
  coverage now draws on a quad grown by `GLYPH_AREA_MARGIN` (one device pixel, new in `@weasel-js/font`) on
  every side, and the shader reads the margin as empty rather than as the next glyph in the atlas. The quad
  used to be the glyph's atlas cell, whose padding is narrower than the ink area coverage puts down past an
  outline, so on a multisampled canvas the pixels its edges crossed were dimmed by the samples they missed:
  a 7.2px Inter `H` swung 0.37px as it stepped through a pixel, and 0.10px now. `glyphCoverage` in
  `GLYPH_COVERAGE_GLSL` takes a sixth argument, `cell`, which runs 0 to 1 across the grown quad; a program
  pasting it in passes it, or a constant where its quads do not grow.
- @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- 56f9771: Small atlas text keeps its ink where it moves. Where a pixel spans more than `GLYPH_AREA_FROM` (0.2) field
  units, about 30px an em on a runtime canvas page and 40 on Inter's baked atlas, `glyphCoverage` blends
  toward the mean of four field taps on a rotated grid, a box filter over the pixel, and takes nothing else
  from `GLYPH_AREA_FULL` (0.3) up. A stem narrower than a pixel no longer inks by where it sits, so a 16px
  `H`'s ink centroid stays within 0.04px of its position at every sub-pixel offset, where it swung by 0.66px.
  
  The taps cost nothing elsewhere: only a run holding glyphs that small draws with a build of the batch program
  that has them, and every other run's fragments cost what they did before (`fill-rate`'s `batch` and
  `batch-glyph-large`, teitou). A fragment taking the taps costs about 2.2 times a plain one.
  `GLYPH_POINT_COVERAGE_GLSL` is the coverage without them, and `glyphNeedsArea` says which a caller staging
  glyphs needs.
  
  This changes `GLYPH_COVERAGE_GLSL`'s contract: a program pasting it in must first define
  `vec4 glyphTap(vec2 uv)`, returning the atlas sample at `uv` through `textureLod` at level 0, because the
  taps run inside a branch where `texture()` would take its level from an undefined derivative.
- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- 79357fc: An atlas or canvas face's `GlyphMetrics.ascent` and `descent` no longer allocate on each read: the products are kept until the face's metrics are measured again. Values are unchanged.
- ec07e24: Resolving a font variant, and resolving a text style's default selection color, no longer build a new string on each call. Results are unchanged.
- d68c4f8: `glyphIn` and `resolveGlyph` take an optional object to write their answer into, which they then return, so a caller that copies the fields out at once allocates nothing a code point. Text layout uses it: a HUD readout of 5,000 glyphs changing every frame allocated 4.70 MB a frame before and 4.48 after (teitou, headless Chromium, `tests/perf/hud-vs-dom.spec.ts` with `HVD_ALLOC=1`).
- 7507e13: Drawing a glyph group allocates less each frame. `textureCacheKey` and `glyphFieldScale` keep their last answer, which is nearly always the next one asked for, rather than building a new string and pair per group, and the renderer stages a group's text color through one reused array where no color matrix maps it. Every frame of a static label pays these, as well as text that changes.
- @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- c29ac84: New package, `@weasel-js/pdf`: `writePdf` turns draw commands into a PDF document — vector paths, gradient shadings, images, and fonts embedded whole so text can be selected and copied. `@weasel-js/font` adds `fontEmbedding` and the `FaceEmbedding` type, and a custom outline parser can supply one through the new optional `OutlineFace.embedding`; the built-in parser offers none for a WOFF file. `@weasel-js/renderer` exports `markerDrawCommands`, `commandsBounds`, `isOwnComposite`, `applyColorMatrix` and `composeColorMatrix`, and `resolveStrokeLengths` takes `{ quantize: false }`; `@weasel-js/text` exports `syntheticBoldOffset` and `emboldenGlyphD`; `@weasel-js/diagram-formats` adds `exportPagesPdf`, every page of a diagram as one PDF.
- @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 36eca7a: Breaking: `useAnimator` moved to `@weasel-js/animator/react`; the root entry has no React. `@weasel-js/core/math` no longer reaches routing or animator in its types. geom exports `FramedBox`. New `@weasel-js/font/metrics` entry carries `parseBmFont`, the face-metric readers and `cssFamilyName` with no DOM in its types, and `@weasel-js/diagram/layout` measures through it, so neither it nor `@weasel-js/diagram-elk` needs a browser. `faceMetricsOf` takes any value with `entry` and `outlineFace`, a `ResolveResult` included.
- e562d4b: An emoji drawn larger than its 48px bake no longer blurs. The renderer asks the dynamic atlas for the cluster baked again at the power of two above its on-screen size, up to 384px, and samples that over the same box once it lands; until then it draws from the sharpest bake it has. These bakes sit on pages of their own (`sharpColorPageTextureId`, `syncSharpColorPageTexture`), which empty alone when they fill, so the base bakes and the field pages are untouched. `sharperColorGlyph` is the lookup, `rasterizeColor` takes the size to draw at, and a color group's `LaidOutQuad` carries its glyph record as `colorGlyph`.
- 7a31f9d: `textToPath` and `textToPathsByPaint` outline synthetic-bold text instead of throwing. A glyph whose weight is faked from a lighter face grows by the distance the renderer's field shift moves its edge (`SYNTH_BOLD_AMOUNT` of the field's span per texel of the atlas, 0.01 em a side on Inter's), with mitered corners and its curves kept. The `'synthetic-bold'` `TextOutlinesFailure` reason is removed, which breaks code that names it.
  
  New in `@weasel-js/geom`: `growRegion(path, distance, { join, miterLimit, tolerance })`, a filled region grown outward without a boolean. Each contour is offset, curves stay curves, and the grown contours overlap where they meet, filling once under `'nonzero'`. New in `@weasel-js/font`: `SYNTH_BOLD_AMOUNT` (moved from the renderer) and `syntheticBoldGrowth(source, family, weight, style)`, the growth in em for the atlas serving a face.
- Updated dependencies [304f53a]
- Updated dependencies [63b310c]
- Updated dependencies [1be2ea9]
  - @weasel-js/registry@1.11.0

## 1.10.1

### Patch Changes

- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- Updated dependencies [886380f]
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 5149cce: Fixes: a canvas font registered while its web font was still loading kept the fallback face's shapes and advances for the session. Measured in Chromium: a canvas draws a family it has not loaded in a fallback, and its `W` at 48px is more than a pixel off the real face's. The canvas tier now listens to `document.fonts` for `loadingdone` and measures the loaded families' faces again, in place, then signals `subscribeGlyphReady` so the text lays out again. The listener is added when the tier makes its first face.
  
  Adds API: `refreshCanvasFont(family?)` does the same on request, for one family or for all of them. A `FontFace` loaded before it is added to `document.fonts` is never announced by the document, so that case needs the call.
- d675fed: Fixes: emoji painted as flat silhouettes in the text's fill color, and an emoji of several code points painted as its parts (`👍🏽` a thumb and a swatch, `🇨🇦` two letters, a joined family three people). A grapheme cluster with emoji presentation is now one glyph, rasterized whole through a 2D canvas, kept in its own colors on RGBA pages of the dynamic atlas, and painted untinted. It takes only the opacity of the text's fill, and shares a draw with the text around it.
  
  Behavior change: this applies to every run, whatever tier serves its text, unless the fallback policy is `'none'` and the run is not on the canvas tier. A cluster's advance is now the platform's for the whole cluster, so text holding emoji measures and wraps differently than before. In `LaidOutLineBox.cells`, an emoji's closing code point holds the whole advance and `drawsInk`; the code points before it have no width and `drawsInk: false`.
  
  Adds API, `@weasel-js/font`: `resolveColorCluster(resolved, family, weight, style, cluster)`, `DynamicFace.requestCluster(text)`, `BmFontChar.color`, `syncColorPageTexture(sink, page)`, and `colorPageTextureId(page)`. `@weasel-js/text`: `LaidOutGroup.source` gains `'color'`.
  
  Breaking for an implementer of `GlyphTextureSink`: the interface gains `uploadRGBA` and `subImageRGBA`. Breaking for a reader of `LaidOutGroup.source` that treated everything but `'outline'` as a distance-field atlas: a `'color'` group's quads sample a color page.
- 06003a5: Fixes: once the canvas font tier's four glyph pages filled, every new glyph in any canvas font was invisible until reload. The pages are now emptied whole when a glyph finds no room: every canvas face forgets its glyphs, `glyphGeneration()` moves, and the text on screen bakes again into the space that frees, which is also how the room an unregistered family held comes back. Canvas-tier text is blank for the frames that takes. Built on an agent's judgment, over a per-glyph free list with eviction by last use.
  
  The pages are not emptied a second time until a frame has asked for no new glyph with none waiting to bake, so text that needs more glyphs at once than the pages hold fills them once and leaves the rest invisible, with one warning, where it would otherwise empty and refill them forever. That check counts frames by `resetBakeBudget`, which `WeaselRenderer.render` calls.
- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- bbb538e: A subscriber that throws no longer stops the ones after it, and no longer throws into whatever caused the notify. This holds for a prefs store's `subscribe`, font's `subscribeGlyphReady`, and renderer's `subscribeImageReady`, which now share `@weasel-js/registry`'s emitter: the error goes to `console.error` and the rest of the subscribers run. Before, one throwing prefs subscriber made `store.set` throw, and one throwing image subscriber left the others unaware an image had loaded.
  
  For the font and renderer signals, a subscriber added during a notify now waits for the next one; a prefs store already worked that way.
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
- 6073365: Fixes: an outline face asked for by a PostScript name its `.ttc` or `.dfont` does not hold was drawn from the file's first member, usually Regular, so bold text got lighter above the outline threshold than below it. `createOpenTypeParser(name)` now rejects on that mismatch, naming the face it was asked for and the ones the file holds, and the registry leaves the text on the SDF tier with its usual one-time warning. This is a behavior change, made on an agent's judgment: a local font whose reported name differs from its `name` table no longer gets outlines at all.
  
  `sfntFromCollection` still falls back to the first member with `matched: false`, and now also returns `names`, every member's PostScript name.
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
  - @weasel-js/registry@1.10.0

## 1.9.4

### Patch Changes

- d99eb26: `parseBmFont` accepted metrics JSON with a missing `info.size`, `common.base`, `common.scaleW`, or `common.scaleH`, and every glyph then laid out at `NaN`. It now throws, naming the field, as its documentation says.
- a7c9133: A `.dfont` (Datafork TrueType) face reaches the outline tier. `sfntFromCollection` reads the `sfnt` resources out of the file's resource map and selects one by PostScript name, as it does a `.ttc` member, where it used to throw and leave the face on the SDF tier.
- c289df7: Every public export now carries a JSDoc block: the ones that had none are documented, among them audio's effect and envelope types, diagram's `DiagramData` family, and `SelectContext`. No behavior changes.
- 2010b82: `enableLocalFontOutlines` filed a face whose style spells its weight as two words ("Demi Bold", "Ultra Light", "Extra Bold") under the second word's weight, so "Demi Bold" collided with "Bold" and no 600 face was registered. `parseFontStyle` now reads the two-word and hyphenated spellings as the one-word weight.
- 747e03e: A family registered only through `registerFontOutlines` was laid out in the default family, with a "not registered" warning, for as long as its font bytes were loading, and then reflowed when they landed. `resolveFontVariant` now reports it as pending, the way it does a family whose atlas is still loading.
- 611573e: `sfntFromCollection` unpacked a truncated `.ttc` into a well-formed font with zero-filled tables, which then parsed as a face with no usable glyphs. It now throws, naming the table that runs past the end of the file, so the outline registry reports the failure and the text stays on the SDF tier.
- Updated dependencies [001aaae]
- Updated dependencies [4d559ca]
  - @weasel-js/registry@1.9.4

## 1.9.3

### Patch Changes

- 6a1afa1: Canvas text in a CSS generic family — `sans-serif`, `monospace`, `system-ui` and the rest — now renders in that family. The dynamic glyph atlas quoted every family, and a quoted `"sans-serif"` names a font nobody has, so the browser drew it in its default serif; every `DiagramView` on default options was affected.
  
  Every font string the kit builds now goes through one helper, `cssFamilyName`, exported from `@weasel-js/font` and `@weasel-js/core`: a generic keyword stays bare, a single named family is quoted, and a family list passes through as written. `fontString` and the DOM face's fallback therefore now quote a named family (`"Helvetica"`), which CSS reads the same.
- @weasel-js/registry@1.9.3

## 1.9.2

### Patch Changes

- @weasel-js/registry@1.9.2

## 1.9.1

### Patch Changes

- @weasel-js/registry@1.9.1

## 1.9.0

### Patch Changes

- @weasel-js/registry@1.9.0

## 1.8.1

### Patch Changes

- @weasel-js/registry@1.8.1

## 1.8.0

### Patch Changes

- @weasel-js/registry@1.8.0

## 1.7.3

### Patch Changes

- @weasel-js/registry@1.7.3

## 1.7.2

### Patch Changes

- @weasel-js/registry@1.7.2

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
- 3d80c9f: Text can become path geometry. `textToPath(data, pose)` returns a text node's
  glyph outlines and decoration rules in world space, as one `'nonzero'`
  compound path whose filled region is their union. Glyphs keep the font's
  curves, and each glyph is re-wound so faces that disagree on winding still
  fill their overlaps. It works at any size, not only above the outline-tier
  threshold, and applies synthetic italic the way the renderer does. When some
  run has no outline geometry it throws a `TextOutlinesError` whose `reason` is
  `'no-outlines'`, `'outlines-loading'`, `'outlines-failed'` or
  `'synthetic-bold'`. Faux bold is refused rather than drawn at the regular
  weight, because a path has no distance field to thicken.
  `loadTextOutlines(data)` waits for the faces a text is set in.
  
  The new `createOutlines` action (Shift+Mod+O, group `'text'`, under the
  `paths` feature) replaces each selected text node with a path node in one
  undoable batch. Each path takes its text node's slot in the stacking order.
  Consumers publish a `CreateOutlinesAdapter` with `useCreateOutlinesAdapter`;
  its `createPathNode(path, sourceId)` carries the text's fill and stroke. The
  pure core is `applyCreateOutlines`, and the icon is `CreateOutlinesIcon`.
  
  Boolean ops take text operands: `BooleansAdapter` gains an optional
  `getTextSource(id)`, consulted when `getWorldPath` has no path. This change is
  additive, with one exception: `BooleanOpResult` has a new
  `{ kind: 'failed', reason: 'text-outlines' }` variant, and a text operand
  without outlines now leaves the scene untouched. Code that switches
  exhaustively over `BooleanOpResult` needs a case for it.
  
  Also new: `loadFontOutlines(family, variant?)` in `@weasel-js/font` (also
  re-exported from core) resolves once a registered face has loaded or failed.
  `@weasel-js/geom` adds `pathSignedArea` and `reversePath`.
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
- 7be3713: Changing what a family resolves to now repaints the text drawn in it. `setFontFallbackPolicy`, `setDefaultFontFamily`, `registerCanvasFont` and `unregisterCanvasFont` each advance `glyphGeneration()` and notify `subscribeGlyphReady` when they change something. Before, text already on a canvas kept its cached layout from before the change: switching to `'none'` left a substituted line visible, and enrolling a family at runtime did not redraw it. A call that changes nothing still notifies nobody.
- b5cc59f: Small atlas text no longer loses stems narrower than a pixel. The shader used
  to size its antialiasing band from the derivative of the distance field. That
  derivative reads flat when a 2x2 pixel quad straddles a thin stem, so the band
  collapsed and the stem disappeared. A 12px superscript `H` in Inter rendered at
  DPR 1 without its left stem. The band now comes from the screen derivatives of
  the texture coordinate, scaled by each atlas's page size and field range.
  
  Additive: `glyphFieldScale(source, family, weight, style)` is exported from
  `@weasel-js/font`, and `BmFont` gains an optional `distanceRange` read from
  msdf-bmfont-xml's `distanceField.distanceRange`. `GLYPH_COVERAGE_GLSL`'s
  `glyphCoverage` now takes two more arguments, `uv` and `fieldPerUv`. That breaks
  any custom program that pastes the snippet in and calls it.
- 3c1def2: `registerFont` takes a fifth argument, `{ lazy: true }`, which fetches nothing
  until text first lays out in that family — so a scene with no text never
  downloads the atlas. Until the atlas lands, a run set in the family lays out as
  nothing rather than in a fallback face's metrics, and `<SceneCanvas>` repaints
  it when the atlas arrives. The returned promise settles with that load, so it
  never settles for a face no text uses; don't `await` it at startup. New type:
  `RegisterFontOptions`.
  
  A family whose atlas is still fetching, eagerly or lazily, now outranks the
  outline tier and the `'substitute'` fallback while it loads: text waits for the
  real face instead of laying out in another one and reflowing when it arrives.
  The same holds for a registered-but-unloaded exact variant, which is no longer
  faked from a sibling weight in the meantime. `listFonts` and `listFontWeights`
  report lazily registered faces before they load.
  
  `@weasel-js/hud` registers its bundled Inter lazily, so attaching a HUD whose
  widgets draw no text no longer downloads it. `registerDefaultFont`'s promise now
  settles when a widget first lays out text.
- 9cad63b: The text edit overlay now sets its glyphs in the face the canvas draws. A family
  the canvas draws from a baked atlas or from outlines — `sans-serif` registered
  to Inter, say — used to reach the overlay as a bare CSS name, which the browser
  resolved to its own face (Helvetica on macOS), so "Hxgd" at 72px ended 12px
  short of the canvas. New `cssFontFamily(family, variant)` answers the CSS
  `font-family` for whatever the canvas draws: a private `FontFace` built from the
  family's `registerFontOutlines` file, with the family name as fallback. A family
  drawn through the browser (`registerCanvasFont`) comes back unchanged. An atlas
  with no font file cannot give the DOM its face, and says so once in the console;
  register the file it was baked from with `registerFontOutlines`.
  `OutlineFontOptions.cssSrc` names the `@font-face` source where the bytes won't
  do, and `enableLocalFontOutlines` sets it to `local(<PostScript name>)`.
  
  The bundled Inter atlas carries the font's own advances and kerning. It used to
  lay out on whole-pixel advances at its 32px bake size with no kerning at all, so
  "Hxgd" at 72px set 182.25px wide against the 179.44px every browser gives the
  same face, and "AVATAR" 22px wide of it. `gen:font` now writes advances at full
  precision and kerning pairs read from the font's GPOS table, and the atlas is
  rebaked from `inter.ttf`. Text set in it changes width slightly.
  
  Outline faces kern like a browser too. opentype.js skips GPOS extension
  lookups, which is where Inter keeps nearly all its kerning; the outline tier now
  reads pair kerning from GPOS itself.
- b228015: The text edit overlay no longer opens in the fallback font and then reflows. `@weasel-js/font` builds the overlay's DOM face as soon as the outline file's bytes are in hand: at `registerFontOutlines` for an `ArrayBuffer` source, and when the canvas first reads a URL or thunk source, reusing those bytes instead of fetching again. Registering a URL or thunk still fetches nothing. New `cssFontFamilyLoading(family, variant)` returns the load still in flight for the face `cssFontFamily` names, or `null` when there is nothing to wait for. An edit whose face is still loading keeps the overlay hidden until the face lands or for at most `fontHold` ms (new option on `useTextEdit` and `useSceneTextEdit`; default `TEXT_EDIT_FONT_HOLD`, 100ms), then shows the fallback. `0` restores the old behavior. Additive.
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
- 09ff2c1: New `warmFonts(families?)`, additive: loads registered MSDF atlases ahead of their
  first use and resolves once they land, the font counterpart of `warmPaintKinds`.
  With no list it loads every family passed to `registerFont`, starting lazily
  declared variants and joining fetches already running. It rejects when a load
  fails, or for a family that was never registered.
  
  `renderSceneToPixels` and a `RasterSession` render synchronously, so text set in
  a face registered `{ lazy: true }` draws nothing until its atlas has been
  fetched — and nothing fetches it until text first asks. `await warmFonts()`
  before a headless render that contains text.
- 637945e: `warmRender` can load just what one render needs. Pass it the render,
  `warmRender({ render: args })` with the args `renderSceneToPixels` or
  `RasterSession.render` will take, or `{ commands }` already built. It builds
  the commands the way the render does and loads only the font faces their text
  is set in and the paint kinds they name. A capture no longer loads the mesh
  chunk when it draws no mesh, and no longer fails because some unrelated lazy
  font failed to load. It still rejects when a face the render needs fails.
  `families` and `paintKinds` still override, and `warmRender()` with no render
  still loads everything.
  
  labkit's raster capture and the RenderToPixels and DebugOverlay demos now warm
  only what they are about to render.
  
  Additive: core exports `renderNeeds(commands)`, which returns the fonts and
  paint kinds a command list draws with, and `debugSnapshotArgs(args)`, which
  returns the `renderSceneToPixels` args behind `renderDebugSnapshot`.
  `warmFonts` also takes a `FontRequest` (`{ family, weight?, style? }`, exported
  from `@weasel-js/font` and core). A request loads what resolving that one
  variant draws with: the exact variant, or the whole family when that variant
  was never registered, the substitute family when the policy would swap one in,
  and the variant's outline face. Unlike a bare family name, a request for a
  family nothing registered resolves instead of rejecting.
- @weasel-js/registry@1.7.1

## 1.7.0

### Patch Changes

- a028cc3: New package `@weasel-js/registry`: `createReflectable()` is a keyed store a registry embeds to hand out a uniform read-only `Reflection` — `get`, `has`, `entries()`, `subscribe` and `getVersion`, shaped for `useSyncExternalStore`. Each entry reports the registrant's `source` and the registrants it displaced (`shadowed`), so overrides of one key show up as conflicts.
  
  The kit's module-level registries now expose one: `paintKindRegistry`, `markerRegistry`, `opFactoryRegistry`, `fontRegistry`, `fontOutlineRegistry` (which also notifies as a face's load state moves), and, from `@weasel-js/core/renderer`, `programSourceRegistry` and `textureRegistry`. `ModeRegistry` gains `reflection`. Built-in paint kinds and markers report `source: 'kit'`.
  
  Fixes paint-kind and marker overrides disposed out of order: with two overrides of one id, disposing the earlier and then the later used to restore the already-disposed earlier one instead of the built-in. Overrides now stack, and each disposer removes only its own entry.
- Updated dependencies [a028cc3]
  - @weasel-js/registry@1.7.0

## 1.6.1

No changes in this release.

## 1.6.0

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

## 1.5.1

## 1.5.0

## 1.4.4

### Patch Changes

- 4f8c6b2: Text no longer breaks a batched run. Glyphs, the rules under underlined words,
  and tessellated glyph outlines all stage into the same draw as the solid
  geometry and image quads around them, so a wall of captioned thumbnails is one
  draw where every label used to cost two.
  
  The batch shader carries the glyph math behind a paint mode, which packs into
  the texture-slot attribute the vertex already had, so the vertex does not grow
  and a wall of thumbnails costs what it did before. It runs that math on every
  fragment, glyph or not, because `fwidth` in non-uniform control flow is
  undefined and the derivative has to be taken before anything selects on the
  mode — priced at about 1.4% of a fragment that is not a glyph. A synthetic
  oblique now shears on the CPU as the batch places its corners, rather than in a
  vertex shader that read the baseline from a vertex attribute.
  
  Three things a run used to break on are gone: a second text color in the same
  paragraph, a decoration whose fill differs from the glyphs it sits under, and
  the difference between a baked MSDF atlas and a runtime canvas bake. What still
  breaks a run is a change of synthetic-bold threshold, which is a uniform — that
  one is a fallback path, since a registered bold face never sets it.
  
  **Breaking for anyone importing the text shader sources.** `TEXT_VERT_SRC`,
  `TEXT_FRAG_SRC`, `TEXT_FRAG_R8_SRC`, `TEXT_SDF_UNIFORMS` and
  `TEXT_SDF_ATTRIBUTES` are removed from `@weasel-js/font`: text has no program of
  its own any more. What replaces them is `GLYPH_COVERAGE_GLSL`, the snippet a
  program pastes in to turn an atlas sample into coverage, alongside
  `GLYPH_MODE_MSDF` and `GLYPH_MODE_R8` naming the two channel layouts.

## 1.4.3

## 1.4.2

## 1.4.1

## 1.4.0

## 1.3.0

### Patch Changes

- 9977908: Registering and unregistering outline faces advances the glyph generation
  
  `layoutRuns` records which tier each run resolved to, and `cachedLayoutRuns`
  holds that result until `glyphGeneration()` moves. The outline registry only
  advanced the counter when a face finished *loading*, so changing the set of
  registered faces left every cached layout intact:
  
  - `unregisterFontOutlines` dropped the slot, but text already laid out kept
    painting from outlines, with nothing left that could ever invalidate it —
    no load follows an unregister, so the counter never moved again.
  - `registerFontOutlines` was the mirror image. Text already cached on the SDF
    tier never re-ran layout, so it never asked for an outline glyph, so the
    face never began loading and its status sat at `idle` forever.
  
  Both now call `notifyGlyphReady`. An unregister that removes nothing does not,
  so `disableMachineFontOutlines` sweeping every weight/style pair still costs
  one invalidation per face it actually drops.
  
  This was latent until the layout cache gained a structural key. Before that
  it was keyed on run-array identity alone, and callers that rebuilt their runs
  each frame missed on every lookup and re-derived the tier by accident.

## 1.2.0

## 1.1.0

## 1.0.4

### Patch Changes

- d36953e: SVG import and export lose less on the way through, and installed fonts pick
  one face per variant slot.

  Paint servers are now found wherever they are declared, not just as direct
  children of `<defs>`, and a gradient that inherits another's stops or geometry
  through `href` / `xlink:href` resolves instead of coming back empty.
  Percentages are read as ratios, so `x2="100%"` no longer means 100 bounds
  units, and `gradientTransform` warns rather than silently painting elsewhere.

  Three fidelity bugs in the round trip itself. A leaf's own `transform` was
  decomposed against bounds that had already been through the inherited matrix,
  so a rotation inside a translated `<g>` lost its rotation and moved. Any
  stroke carrying `stroke-opacity` re-serialized with the attribute written
  twice, which is not well-formed XML. And the computed `viewBox` was taken from
  unrotated, untransformed geometry, cropping rotated content out of the export.

  `<text>` now follows SVG's whitespace rules, so importing a pretty-printed
  file no longer drags the source indentation into the document text; weasel's
  own `<text>` carries `xml:space="preserve"` to keep real line breaks. A nested
  `<svg x= y=>` places its children at that origin.

  In the shared `d=` grammar, exponent coordinates (`M1e2 1e2`) no longer read
  the `e` as a command, and arc flags written without separators
  (`A5 5 0 0110 0`) no longer drop the arc.

  `enableLocalFontOutlines` picks the least-qualified face when several installed
  faces reduce to one (weight, style) slot, so "Helvetica Neue Condensed Bold"
  stops displacing "Helvetica Neue Bold" depending on query order.

  **Exported SVG bytes change**: `<text>` gains `xml:space="preserve"`, a stroke
  writes `stroke-opacity` once, and a document containing rotated or
  group-transformed content gets a larger computed `viewBox`.

## 1.0.3

### Patch Changes

- 5d25a40: `@weasel-js/font`'s six reset seams — `_resetFontRegistryForTests`,
  `_resetFallbackForTests`, `_getPagesForTests`, `_resetDynamicFontsForTests`,
  `__setGlyphRasterizerForTests` and `_resetFontOutlinesForTests` — are no longer
  exported from the package barrel. They now live at a new
  `@weasel-js/font/test-seams` entry point.

  Nothing loses the ability to reach them. They exist because font registration,
  the fallback policy, the dynamic atlas and the outline registry are global
  module state that changes what renders, so a test in another package that sets
  one has to be able to put it back — which is why they were on the barrel in the
  first place. A named test-seam entry serves that need without an application
  finding a `_resetFontOutlinesForTests` by autocompleting the barrel. Both
  entries share one chunk, so the registries remain single instances.

  This is a breaking change for anything importing those six names from
  `@weasel-js/font`; the import specifier is the only edit.

  `evaluateEnabled` in `@weasel-js/core` is now marked `@experimental` at its
  definition. An `@internal` block intended for it had come detached and sat above
  three unrelated constants, so the function read as undocumented public API while
  a stale marker said otherwise. It is genuinely public — `@weasel-js/ui`'s
  `ActionBar` calls it — and `@experimental` matches the rest of the `enabled`
  predicate surface.

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

## 1.0.2

### Patch Changes

- 24daa08: Five unrelated backlog fixes.

  The specificity tuple's `phase` dimension is graded rather than binary: an
  atom scores 2 when both its channel and its lifecycle state are concrete, 1
  when one axis is wildcarded, and 0 for `*:*`, which matches everything an
  undeclared phase would have matched. An atom list takes the minimum, since
  `matchPhase` is a union. No existing binding reorders — the four ambient
  actions hold at 1, and the polygon and star tools' `phase: 'engaged'` wheel
  bindings rise to 2, widening a gap they already won.

  The loupe's pixel mode no longer drops the end of a fast drag: a readback
  requested while `createImageBitmap` is in flight is remembered and re-run when
  that one settles, instead of being discarded.

  SVG unpack applies the fit-clamp to text on both axes. `fontSize` now scales
  with the file, and a text node's box width is estimated from its longest line
  instead of inheriting the parser's unbounded-width wrap sentinel — which,
  folded into the union AABB, had been clamping any external SVG containing
  text down to a speck. That sentinel is now the exported `UNBOUNDED_TEXT_WIDTH`
  rather than a bare `99999`, so a consumer reading `SvgTextNode.width` can tell
  a measurement from a placeholder.

  The debug overlay takes per-feature line widths and dashes through
  `DebugConfig.strokes`, alongside the colors `DebugConfig.theme` already
  carried. Defaults are unchanged.

  A `.dfont` face declines the outline tier by name. Datafork TrueType holds its
  sfnt tables inside a Macintosh resource map, which is still not unpacked, but
  it is now recognized before parsing and reported as itself rather than dying
  on an unrecognized-signature message that never says which format it saw.

## 1.0.1

## 1.0.0

## 0.8.0

### Patch Changes

- e264d62: Stroked text.

  `TextStyle.stroke` and `StyledRun.stroke` carry a real `Stroke`, and the
  outline tier paints it as a second batched draw call over the group's merged
  geometry — so a glyph above `textOutlineMinScreenSize` gets real joins, caps
  and miters in any paint, because by then it is an ordinary `PolygonPath`.
  Width stays a world measure: it crosses into the cached em-space tessellation
  by dividing by the glyph's scale, so it does not grow with `fontSize`. Below
  the threshold a glyph is a sampled distance field with no geometry to stroke,
  and renders unstroked rather than approximated.

  `kit:text` also reads the kit-native `data.stroke` / `data.strokeWidth` leaf
  fields that `kit:shape` already honors, so one pair of stroke controls means
  the same thing on a text node as on a rect.

  `@weasel-js/svg` round-trips all of it — node-level and per-`<tspan>` — where
  it previously parsed a text stroke into a warning and dropped it.

  Two older bugs fell out of building it, both invisible to fills and both
  fixed: `extractPolylines` kept a closed contour's duplicate final point
  (zero-length closing segment, dropped wrap-around join), and glyph path data
  whose contours carried no `Z` stroked as open polylines — a missing closing
  edge with a cap at each loose end. A fill closes a contour implicitly; only a
  stroke reads the difference.

## 0.7.2

### Patch Changes

- 8bc719a: Every package now declares `engines.node: ">=22"`, up from `">=20"`. Node 20
  reached end of life on 2026-04-30, so the old floor advertised support for a
  runtime that no longer receives security patches — a claim in each published
  tarball that had quietly stopped being true. `@weasel-js/labkit` had no `engines`
  field at all and now matches its siblings.

  Nothing in the kit required a Node 20 feature, so this changes what is promised
  rather than what runs. CI tests both ends of the range: the 22 floor and the 24
  Active LTS the release and docs workflows build on.

## 0.7.1

### Patch Changes

- 6af4806: `@weasel-js/font` gains `listCanvasFonts()`, the enumeration companion to
  `isCanvasFont`. Families served by the dynamic canvas-SDF tier could only be
  queried one at a time, so a font picker had no way to offer them without
  hard-coding a list beside the `registerCanvasFont` calls. Reports service
  rather than membership, matching `isCanvasFont`: an auto-enrolled family
  appears only while the `'canvas'` fallback policy is in force.

  `@weasel-js/ui`'s `Select` marks its portalled popover with
  `data-weasel-overlay`. A consumer asking "did focus leave my component?" via
  `closest()` gets the wrong answer for portalled DOM — a text editor whose
  font menu is a `Select` ended its edit session the moment the menu was
  clicked, discarding the style patch that click was making.

- a3af158: Scenes with many shapes or much text draw far less work per frame. Two caches
  the kit already had were missing on essentially every node of every frame,
  because the values they key on were rebuilt each time.

  The tessellation cache (`WeakMap<Path, Mesh>`) keys on `Path` identity, but
  `kit:shape` allocated a fresh path for every ellipse, polygon and star on every
  draw. Painters now memoize `paint` against the node, so the same path comes
  back and the cache does its job: 1000 shape nodes went from 6.69 to 0.20
  ms/frame through paint and tessellation.

  Text layout is the larger one. `layoutRuns` — which walks every codepoint,
  resolves a face per run, measures, wraps and places each glyph — ran per text
  command per frame. It is now cached in the renderer, keyed on the resolved
  runs. 200 wrapped paragraphs went from 31.8 to 0.06 ms/frame, 1000 short
  labels from 12.5 to 0.42. The cache drops itself when a font becomes
  available, so text still reflows the moment the real face lands.

  Two contracts follow from this, for anyone writing a custom painter or calling
  these directly:

  - The array a painter's `paint` returns belongs to the painter. Treat it as
    immutable and copy before appending — `defaultDrawOne` now does, for its
    label overlay.
  - `registerFont` now notifies `subscribeGlyphReady` when a family finishes
    registering, so a font loaded mid-session repaints without waiting for an
    unrelated redraw. `glyphGeneration()` is a new pull-based companion to that
    signal, for caches that can't hold a subscription.

## 0.7.0

### Minor Changes

- d3e5597: Extract the MSDF glyph tier into a new `@weasel-js/font` package: font
  registry, atlas parsing, glyph layout, runtime rasterization, and the SDF
  text shader source. `@weasel-js/core` depends on it; `registerFont` is still
  re-exported from `@weasel-js/core/renderer`, so existing call sites keep
  working.

  Unregistered font families now render in the default family with a one-time
  warning instead of rendering nothing. Configure with
  `setFontFallbackPolicy('substitute' | 'canvas' | 'none')` — `'none'`
  restores the previous hard-miss behavior, and `'canvas'` rasterizes the real
  typeface at runtime when the browser has it. A family the `'canvas'` policy
  enrolled for itself stops being canvas-served once the policy changes; one
  you name with `registerCanvasFont` is served under every policy, and
  `isCanvasFont` reports that distinction — it answers "will the dynamic tier
  serve this family right now", so an auto-enrolled family reads `false` under
  `'substitute'` and `'none'`. The default
  family may be a canvas-registered family, and when it cannot serve the
  request either, the resulting blank text is reported with its own warning
  naming the default family rather than failing silently. Requesting the
  default family itself also warns — whether it is registered at a variant it
  can't serve, or `setDefaultFontFamily` named a family that was never
  registered at all; either way there is nothing left to fall back to. An app
  that has registered no fonts and set no default stays silent, since that is
  not a misconfiguration.

  `ResolveResult.substituted` reports the substitution structurally, and
  `ResolveResult.resolved` now
  carries the matched `family` alongside `weight` and `style` — the full atlas
  identity to pass to `getFont` / `textureCacheKey`.

  Adds `listFonts()` for enumerating registered families.

- a925117: Text antialiasing is derived from the screen-space derivative instead of a
  constant.

  Both SDF text shaders computed their smoothstep band from a fixed `u_aaWidth`
  (0.05, set once per draw). A constant band cannot be correct at more than one
  scale: at 16px it collapsed to well under a screen pixel, so glyph coverage
  quantized to all-or-nothing and edges rendered as hard stair-steps; at display
  sizes the same constant read mushy. `TEXT_FRAG_SRC` and `TEXT_FRAG_R8_SRC` now
  take the band from `fwidth(sdfVal)`, which folds in font size, zoom, and DPR
  together, with a small floor so a degenerate derivative can't reproduce the
  aliased behavior.

  This changes how all GL-rendered text looks — most visibly at UI sizes, where
  it is the difference between binary and antialiased edges.

  Breaking, for anyone driving the shaders directly:

  - `u_aaWidth` is gone from both fragment sources and from `TEXT_SDF_UNIFORMS`.
    There is no CPU-side AA knob to set; the shader derives it. Setting the
    uniform was never useful — the kit only ever wrote 0.05 to it.

- eeae450: A codepoint the atlas never baked now falls back to a real glyph instead of a
  literal `?`.

  Font fallback resolved at family granularity: `resolveFontVariant` picks one
  tier for a whole run. But a baked MSDF atlas covers a fixed charset, so a run
  served by a perfectly good atlas can still contain a character that atlas has
  no glyph for — an em dash, a curly quote, anything outside the subset. Those
  drew codepoint 63. That fabricates a character the author never wrote and is
  indistinguishable from one they did; the committed text baseline read "Themed
  editing ? magenta caret" for a full commit without anyone noticing.

  `layoutRuns` now escalates the individual codepoint to the dynamic canvas
  tier, which rasterizes from installed fonts and can usually serve it for real.
  The escalated glyph gets its own draw group (different texture and shader) and
  is scaled by its own atlas's bake size. When escalation isn't available the
  character is skipped with a warning naming it, rather than substituted —
  `.notdef` is what a text stack should draw here, and the BmFont format has no
  such glyph.

  New in `@weasel-js/font`:

  - `resolveGlyphFallback(family, weight, style)` returns a canvas-tier
    `ResolveResult` for per-codepoint escalation, or `null` when it isn't
    available. Declines under the `'none'` fallback policy, which documents a
    miss as a hard miss, and when there is no canvas to rasterize into (SSR)
    rather than throwing into the layout pass.
