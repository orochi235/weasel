# @weasel-js/cursor

## 2.1.0

### Minor Changes

- f1aa9e1: A canvas that unmounts gives its input element back the cursor it had before the tool cursor was written, and clears its painted base.
  
  `CursorSink` gains an optional `release()`, which `createCursorSink` implements: it gives up the base, and an override still set keeps showing until it clears.
  
  <!-- entry: fix api -->
- 76e2c16: A cursor sink with no base puts back the painted override its own replaced, as it does an element's cursor. `PaintedCursorState.getOverride()` reads that slot.
  
  <!-- entry: fix api -->
- 884adb4: A cursor sink with no painted layer shows a painted cursor's `fallback`, such as a brush ring's crosshair, rather than no cursor.
  
  `ResolvedCursor`'s painted form carries the spec's `fallback`.
  
  <!-- entry: fix api -->

### Patch Changes

- 4409b34: `brushRing` throws a `RangeError` for an infinite radius instead of showing the default 24 px ring.
  
  <!-- entry: fix -->
- 6db7ed9: A brush ring sized in screen px, such as `brushRing(60, 'px')`, draws its ring at chrome line weight at any size, baked or painted, as the same ring in world units does.
  
  <!-- entry: fix visual -->
- 4e3210b: `brushRing` throws a `RangeError` for a radius of minus infinity, or one whose px size overflows, rather than drawing a 24 px ring.
  
  <!-- entry: fix -->
- 833ede6: `cursorFor` keeps the 512 most recently used baked cursors, so a cursor sized from a zoom or an animation no longer grows memory without end.
  
  <!-- entry: fix perf -->
- 2b80b1c: `bakeCursor` escapes the path data and colors it writes into a cursor's SVG. An accent fill such as `url("#g")` now bakes a cursor that shows.
  
  <!-- entry: fix -->
- f3328b8: A glyph cursor with a blank `fallback` falls back to `default`. One holding `;`, `{` or `}` throws a `RangeError`.
  
  <!-- entry: fix -->
- abf3eaf: `brushRing(0, 'world')` draws the same one-pixel ring as `brushRing(0)`, where it drew a 24 px ring.
  
  <!-- entry: fix visual -->
- b346254: A cursor fallback's `url(…)` hotspot is accepted with no space after the `)` or before a signed number, as the browser reads it.
  
  <!-- entry: fix -->
- 30b40b5: A cursor fallback may list `image-set(…)` images and hotspots written as any CSS number, such as `+4` or `1e1`.
  
  <!-- entry: fix -->
- df82527: A glyph cursor's `fallback` that is not a cursor keyword, optionally after `url(…)` images, throws a `RangeError`. That includes a misspelled keyword and a `url()` with no keyword after it.
  
  <!-- entry: fix -->
- 26d9acd: A cursor fallback's unquoted `url(…)` may hold backslash escapes, such as `url(a\(b.png)`, as the browser reads it.
  
  <!-- entry: fix -->
- 346835b: A cursor fallback may end in `-webkit-grab`, `-webkit-grabbing`, `-webkit-zoom-in`, or `-webkit-zoom-out`, which the browser still accepts.
  
  <!-- entry: fix -->
- cdda202: `haloFitsInBox` and `rotationFitsInBox` add nothing for an arc that ends where it starts, which SVG leaves undrawn.
  
  <!-- entry: fix -->
- c193288: The cursor fit guards measure an arc whose radius is too short for its endpoints at the radius SVG draws it with.
  
  <!-- entry: fix -->
- f94e33b: `haloFitsInBox` and `rotationFitsInBox` start an arc that follows `Z` from the start of the closed subpath, where SVG draws it from.
  
  <!-- entry: fix -->
- 1b087cb: `haloFitsInBox` and `rotationFitsInBox` count a `stroke` path's own width in its outline. A `detail` is held to its own half width.
  
  <!-- entry: fix -->
- 13e9c2e: The cursor fit guards read an arc written with a negative radius at its size, as SVG draws it, not as elliptical.
  
  <!-- entry: fix -->
- 484efdc: `haloFitsInBox` and `rotationFitsInBox` measure an arc with a zero radius as the straight line it draws, so a glyph using one can be turned when it fits.
  
  <!-- entry: fix -->
- 09fbbb4: `cursorFor` throws for a glyph name the set lacks every time, not only until another call has baked a cursor whose cache key matches it.
  
  <!-- entry: fix -->
- 9cd7fb4: A baked cursor's hotspot is always a pixel inside its image, at most its width less one, so a one-pixel brush ring hotspots at `0 0`.
  
  <!-- entry: fix -->
- 373d169: A crosshair carrying a mark (`mark: 'rect'` and the rest) keeps its arms' white outline inside the cursor image.
  
  <!-- entry: fix visual -->
- aba901e: A painted eyedropper, or a glyph carrying a mark, is drawn upright for a small angle, as its baked image is.
  
  <!-- entry: fix visual -->
- cca4e1b: `bakeCursor`, `cursorFor` and `resolveCursor` throw a `RangeError` for an angle that would turn part of a glyph out of its box, such as a crosshair carrying a mark, instead of baking it clipped.
  
  <!-- entry: fix -->
- 6d46564: `resolveCursor` throws for an unknown glyph, or a mark on a glyph with no slot, when the spec resolves to a painted cursor too.
  
  <!-- entry: fix -->
- 48ec7b7: `resolveCursor` throws a `RangeError` for a `fallback` holding `;`, `{` or `}` on every tier, a spec that resolves painted included, so a spec's size no longer decides whether it is valid.
  
  <!-- entry: fix -->
- 04a8af5: `rotationFitsInBox` measures an arc by its circle, so a ring that stays inside the box at every angle passes.
  
  <!-- entry: fix -->
- 4f3bad3: When a cursor sink's element changes, the old element gets back the cursor it showed without the override.
  
  <!-- entry: fix -->
- 36c02f3: When a cursor sink's `element()` starts answering another element, the old one gets back the cursor it showed before the sink wrote there, whether the sink had written a base or an override to it.
  
  <!-- entry: fix -->
- 4bfbd4f: A cursor sink with no base leaves a painted override that other code set on its painted-cursor state, as it already leaves another writer's cursor on the element.
  
  <!-- entry: fix -->
- fe8fa63: When a cursor sink's `painted()` starts answering another painted-cursor state, the sink clears what it set on the old one, so a layer still drawing from it stops showing that cursor.
  
  <!-- entry: fix -->
- 39d2790: A cursor sink with no base, clearing an override that replaced another, puts back the cursor other code wrote on the element in between, rather than the one from before the first override.
  
  <!-- entry: fix -->
- 9d0c3b1: A cursor sink with no base puts back the cursor an element had when its override clears, where it left the element with none.
  
  <!-- entry: fix -->
- 05aaf5b: A cursor sink with no base takes its override off the element when it is cleared, even when the browser reads the cursor back spelled differently from how it was written.
  
  <!-- entry: fix -->
- 49651db: A world-sized cursor too small for the zoom is painted at one CSS px, as a fixed-size brush ring is, rather than vanishing.
  
  <!-- entry: fix visual -->
- 9f118e3: `brushRing(radius, 'world')` and `resolveCursor` throw a `RangeError` for a world radius too large to draw, rather than show no cursor.
  
  <!-- entry: fix -->
- 711a3dd: `markedGlyph` keeps a glyph's own `over` layer, moved with the glyph, and draws the mark above it.
  
  <!-- entry: fix -->
- 7413d5a: A painted cursor that comes back after a stretch of showing nothing waits for the next pointer move rather than drawing where the pointer last was.
  
  <!-- entry: fix -->
- af3ffbc: A painted cursor state's `current()` reports the fallback last set, when a write changed only the fallback.
  
  <!-- entry: fix -->
- 028928e: The pencil cursor's ferrule line sits inside the pencil, so no white stub shows past its outline on a dark background.
  
  <!-- entry: fix visual -->
- ef91194: `resolveCursor` throws a `RangeError` for an infinite size or world radius, as `cursorFor` does, rather than drawing at 24 px.
  
  <!-- entry: fix -->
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
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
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
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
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
- Updated dependencies [4531393]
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
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [a26a66b]
  - @weasel-js/geom@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- d917fd4: `resolveCursor` returns the `ResolvedCursor` tier, and `cursorCss` returns the CSS cursor value.
  
  `resolveCursor` was `resolveCursorTier`, and `cursorCss` was `resolveCursor`.
  
  ```ts
  // before
  const tier = resolveCursorTier(spec);
  element.style.cursor = resolveCursor(spec) ?? '';
  // after
  const tier = resolveCursor(spec);
  element.style.cursor = cursorCss(spec) ?? '';
  ```
  
  <!-- entry: breaking api -->
- 37c0385: `cursorWorldSize` is `worldCursorPx`, since it returns the CSS-pixel size a world-sized glyph draws at.
  
  ```ts
  // before
  const px = cursorWorldSize(glyph, worldRadius, scale);
  // after
  const px = worldCursorPx(glyph, worldRadius, scale);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- b4acc4d: A `swap` cursor glyph: two arrows passing each other, for a drag about to trade two things' places.
  
  Name it as any other glyph, `{ glyph: 'swap' }`. It is hotspotted at its center.
  
  <!-- entry: api new -->

### Patch Changes

- d8007e8: `haloFitsInBox` and `rotationFitsInBox` refuse a path `placeCursorPath` would refuse.
  
  They throw on a command outside `M`, `L`, `A` and `Z`, on an elliptical arc, and on a command whose numbers are not whole points.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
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
  - @weasel-js/registry@2.0.0

## 1.19.1

### Patch Changes

- Updated dependencies [71c3f85]
- Updated dependencies [8562ebe]
  - @weasel-js/geom@1.19.1
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- c0845c1: `@weasel-js/cursor` adds `brushRing(radius, unit)`, the `brush` ring cursor at a radius in screen px. With `unit` set to `'world'`, the radius is in world units and the ring follows the zoom.
  
  `brushRingCursor` is gone from `@weasel-js/path-tools`; call `brushRing` instead.
  
  <!-- entry: breaking api -->
- cd3e070: A baked cursor draws at the default size 24 when its size is not a finite positive number. `bakeCursor` and `cursorFor` also keep `NaN` out of the image and hotspot of a cursor turned by an angle near the double range, and `cursorWorldSize` stays finite wherever the ring's size on screen is.
  
  <!-- entry: rank=-5 fix -->
- b1309b2: `brushRing` draws a brush too small to round to a pixel at one pixel, rather than at the default 24.
  
  <!-- entry: fix visual -->
- 998e8d4: `haloFitsInBox` and `rotationFitsInBox` read path numbers as SVG does: an exponent (`24e-1`), `.5`, and `1.5.5` all read correctly.
  
  <!-- entry: rank=-5 fix -->
- c841997: `cursorFor` throws for a mark named `''` every time, as it does for any unknown mark.
  
  <!-- entry: rank=-5 fix -->
- 253abc5: `cursorFor` throws a `RangeError` for a size of `Infinity`, as `bakeCursor` does for any size past the 128 px cap.
  
  <!-- entry: rank=-5 fix -->
- 97e890d: A baked cursor's hotspot stays inside its image at a size that is not a whole number of pixels.
  
  <!-- entry: rank=-5 fix -->
- 87c8ed0: `placeCursorPath` reads an arc whose flags have no separator (`A 5 5 0 015 5`) as SVG reads it.
  
  `@weasel-js/cursor` now depends on `@weasel-js/geom`, and reads and writes path data through geom's `tokenizePathData` and `trimNumber`.
  
  <!-- entry: fix -->
- e3481a9: `placeCursorPath` throws a `RangeError` for a scale or move that puts a coordinate past the double range or makes it `NaN`.
  
  A coordinate past 1e306 is written as itself.
  
  <!-- entry: rank=-5 fix -->
- 55f85bb: The painted-cursor store treats a `NaN` angle, size, radius, or pointer coordinate written again as no change, and does not notify.
  
  <!-- entry: rank=-5 fix -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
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
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- d416d0c: Fixes to press ownership, menus, tool sets and shortcuts in routing, and to cursor glyph lookup and mark placement.
  
  - A dispatcher leaves a press to an item inside it that opened a pointer session of its own before the dispatcher heard the press (an item listening natively rather than through React). Before, a press released in place on such an item also ran the surface's click binding.
  - `withoutTools` keeps the sets nested in the set it cuts from, so a stack inside one (path-tools' warp stack inside `RESHAPE_TOOLS`) is still a stack. Before, it flattened every nested set into plain ids. A nested set it empties is dropped.
  - A menu row asks `enabled` and `active` with the params its run hands `trigger`: the menu's own params and the point it opened at, as well as the variant's. Before, a row read only the variant's params, so an action judging the menu's params was shown disabled while `trigger` would run it, or the reverse.
  - `useCommand` compares `icon` by value, so an icon with a mark written inline (`{ name, mark }`) no longer replaces the action on every render.
  - `actionShortcuts` finds a variant's key through a binding whose `params` is a thunk.
  - `cursorFor` and `cursorGlyph` throw on a glyph or mark named like an `Object.prototype` member (`constructor`, `toString`) instead of baking it.
  - `placeCursorPath` (and `markedGlyph` through it) reads numbers written without a leading digit (`.5`), run together (`1.5.5`) or with an exponent (`1e-3`), and throws on a command whose numbers do not make whole points. Before, it misread the first three and dropped a trailing number.
- 19c6682: Fixes to shortcut chips, tuned actions, commands, gesture and UI-driven handles, the `key()` sugar and cursor angles.
  
  - `keySpecShortcut` and `actionShortcuts` give a key binding that requires `ctrl` or `meta` (without `mod`) no chip, as their docs say. Before, a Ctrl+Tab binding showed in menus and palettes as a bare `Tab`; an action bound that way now falls back to its next binding's chip, or shows none.
  - An action tuned with `params` (`ActionsRegistry.tune`, or the last-operation panel's session params) now has its `enabled` and `active` asked with those params beneath the call's, as `run`, `preview` and `cursor` already were. A trigger, menu row or palette entry no longer reads a tuned action as disabled, or not pressed, for want of a param the tuning supplies.
  - A handle opened by `beginUiOngoing` is out of flight before its `onEnd` runs, on `end()` and when a second `begin` auto-commits it, as a gesture's is. An `onEnd` reading the dispatcher no longer sees its own handle, and one that begins the same action again no longer has `onEnd` run twice.
  - `key('+')` is the plus key; it threw that the shortcut names no key. `'Mod++'` already read this way.
  - A cursor spec whose `angle` is NaN or infinite draws unrotated. Before, the baked cursor's hotspot read `NaN NaN`, so the browser dropped the cursor, and the painted tier drew nothing.
  - `useCommand` keeps its action across renders whose `keys` hold a new function in the same place, as an inline params thunk or target predicate is on every render, and the binding calls the latest one. Before, such a command was unregistered and registered again on every render.
  - An ongoing action whose `start` throws as a gesture opens it is caught and logged, as an immediate action's `run` is: the press is spent, nothing is left in flight, and the error no longer escapes into the pointer or key listener. A `start` deferred by `dragThresholdPx`, which runs on a later move, is not covered.
- b188aea: Fixes to the last operation, tunings, held previews, merged menus, tool options, scratch keys, `freshId`, cursor sizes and the scoping dim.
  
  - Adjusting the last operation after its action was unregistered, or while its `enabled` refuses, leaves the operation, the history and the selection as they were, and `adjust` returns `false`. Before, it undid the operation and put nothing in its place.
  - A tuning's params reach an action that declares a `params` form as the registry lists it, so `invokedParams` names them and a variant's shortcut chip shows for a binding that fires the variant through the tuning.
  - A held tool option that is NaN or infinite reads as its default, so the bracket keys step it again instead of leaving it NaN. An option named like an `Object.prototype` member (`toString`) reads its default.
  - `getScratch` reads a key named like an `Object.prototype` member as unset until it is written, instead of handing back the prototype's function.
  - A cursor glyph whose `size` or `worldRadius` is NaN, infinite, zero or negative draws at the default size, instead of baking `NaN` into its image, which the browser drops.
  - `createScopingDim` holds `dimAlpha` to [0, 1] and reads NaN as `OUT_OF_SCOPE_ALPHA`.
  - An action held through `holdPreview` asks its `enabled` again at the release, and runs nothing when it now refuses; the preview still comes down.
  - `freshId` numbers from 1 when `from` is NaN or infinite. Before, a NaN `from` looped forever when `base-NaN` was taken.
  - Two menu contributions sharing a key no longer overwrite a key already spelled `key~n`: the second takes the next free `~n`.
- Updated dependencies [b188aea]
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- 7537af5: Set a mark in a cursor's corner instead of drawing one glyph per pair
  
  - A cursor glyph with a mark slot carries a mark naming what the tool does: `cursorFor('crosshair', { mark: 'rect' })`, or `{ glyph: 'pen', mark: 'add' }` as a `CursorSpec`. The mark is drawn after the glyph with a halo of its own, in both the baked and the painted tier.
  - `crosshair` and `pen` have slots. The marks are `add`, `remove`, `rect`, `ellipse`, `polygon`, `star` and `line`, in `MARKS`.
  - Breaking for `@weasel-js/cursor`: `crosshairRect`, `crosshairEllipse`, `crosshairLine`, `crosshairStar`, `crosshairPolygon` and `penPlus` are gone from `GLYPHS`. Write `cursorFor('crosshair', { mark: 'rect' })` and the like, and `{ glyph: 'pen', mark: 'add' }` for `penPlus`. Each pair bakes to the same pixels and hotspot the glyph it replaces did.
  - New exports: `cursorGlyph(name, mark?)`, `markedGlyph`, `placeCursorPath`, `cursorVariants()`, `MARKS`, and the types `CursorMark`, `CursorMarkSlot`, `CursorMarkName`, `CursorVariant` and `CursorForOptions`.
- @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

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

- @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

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

- @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- Updated dependencies [304f53a]
- Updated dependencies [63b310c]
- Updated dependencies [1be2ea9]
  - @weasel-js/registry@1.11.0

## 1.10.1

### Patch Changes

- b8bfb2d: History and its journals, `createSelectionStore`, a record cache's `subscribe` and `onOverruled`, `createPaintedCursorState`, and `useFrameClock` notify through `createEmitter()` from `@weasel-js/registry`, as every other store in the kit does. Each of these packages now depends on `@weasel-js/registry`.
  
  What changes for a consumer: a listener that throws no longer throws into whatever caused the notify, such as `applyOps`, `setSelection`, `set`, or a frame of the clock. The error goes to `console.error`, and the listeners after it still run. A notify also walks the listeners held when it began, so one added during a pass waits for the next.
- Updated dependencies [886380f]
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 329f658: Fixes a tool's cursor disappearing after a hover cursor: with a tool that declares a `cursor`, moving over something that shows a cursor of its own and off again left the canvas with no cursor until the tool changed. `SceneCanvas.toolCursor.test.tsx` shows it with a registered layer's hit claim. The tool's cursor and the hover cursor were written to the same inline `cursor` style by two writers, and clearing the second removed the first.
  
  Adds API: `createCursorSink({ element, painted })` in `@weasel-js/cursor`, also exported from `@weasel-js/core`, is one writer for both. It holds a base cursor and an override, writes the element's `cursor` style and the painted-cursor state, and puts the base back when the override clears. A canvas makes one and exposes it as `CanvasExtensionApi.cursorSink`; `useGestureDispatcher` takes it as the `cursorSink` option, and without one behaves as before. A hand-built `CanvasExtensionApi` now needs the `cursorSink` field.

## 1.9.4

### Patch Changes

- d0588d0: A painted cursor survives the hover-cursor pump. An action whose `activeCursor` is a painted glyph keeps its cursor through the gesture, where it used to show none: `Dispatcher.inFlightCursor()` now returns the declared `CursorSpec` and no longer its CSS form. And a painted tool cursor stops drawing under a CSS cursor a handle shows: `PaintedCursorState.setOverride` takes `'none'` for that, which paints nothing until the override clears.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.1

No changes in this release.

## 1.8.0

No changes in this release.

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

No changes in this release.

## 1.7.0

No changes in this release.

## 1.6.1

No changes in this release.

## 1.6.0

## 1.5.2

## 1.5.1

### Patch Changes

- b6a5eed: Inserting a path anchor gets its own cursor. Alt over a segment in path-edit
  mode drew the pen tool's own glyph, so the pointer said nothing about what the
  click would do.
  
  The new `penPlus` glyph is the pen nib with a filled plus badge in the
  lower-right. The nib runs along the anti-diagonal and left no room on the
  diagonal for a badge, so it is shifted two units up and left — the same trade
  the shape cursors make with a short-armed crosshair. Proofed at 11x over the
  three grounds and on the pixel grid at 16 and 24 CSS px, 1x and 2x.

## 1.5.0

### Patch Changes

- a614be4: Extract binding-to-action routing into `@weasel-js/routing`.
  
  The gesture dispatcher, the action registry and invoker, tool and contribution
  declaration, the route grammar's reflection surface, and the eligibility rule
  algebra now live in their own package beside `@weasel-js/gestures` and
  `@weasel-js/history`. It ships two entry points: the pure dispatcher on the main
  entry — no React, no DOM — and the React seam that pumps browser events into it
  behind `@weasel-js/routing/react`, with React an optional peer. A kernel that
  drives routing itself can take the first without the second.
  
  `@weasel-js/core` depends on the new package and re-exports every symbol that
  moved, so **no existing import changes**, including `@weasel-js/core/routing`.
  A consumer that adds its own dependency still writes
  `declare module '@weasel-js/core'`; the merge carries through core's re-export.
  
  `createPaintedCursorState` and its types move to `@weasel-js/cursor`, where the
  cursor they hold is declared. `@weasel-js/core` re-exports them unchanged.

## 1.4.4

## 1.4.3

## 1.4.2

## 1.4.1

## 1.4.0

### Patch Changes

- 04ea2e8: The painted cursor tier, and cursors that tell the five shape tools apart.
  
  A cursor that cannot be a CSS cursor is now drawn into the canvas instead of
  being dropped. `resolveCursorTier` escalates when a glyph is sized in world
  units, or past the 128 CSS px above which the browser silently discards the
  image; `<Canvas>` then sets `cursor: none` and a screen-space layer paints the
  glyph at the pointer. Tools never choose the tier — they declare what they
  want, and a brush stays a brush across the radius where it stops being
  expressible as a CSS cursor.
  
  `brush` ships with it, sized by `worldRadius` so its ring measures the brush at
  every zoom. A glyph that measures something declares `CursorGlyph.radius` to
  name the circle being sized, and world-sized glyphs hold their line weight in
  CSS px while their geometry scales.
  
  `paint.ts` is the shared half: the baker and the painter both consume its
  ordered paint ops, so the two tiers draw one glyph rather than two drawings
  that resemble each other. The layer itself lives in core, which is where
  `RenderLayer` and `Path` live.
  
  rect, ellipse, line, star and polygon were all bare `crosshair` and so
  indistinguishable while in use; each now shows a crosshair badged with its
  shape, hotspotted on the cross. `Tool.cursor` on a built `Tool` widens from
  `string` to `CursorSpec`, which it should have done when `ToolDef.cursor` did.
  
  The `apps/draw` `cursor: copy` stub and its hand-rolled Alt listener are gone.
  They advertised an add-anchor sub-tool that does not exist, so the affordance
  was removed rather than relocated; `docs/TODO.md` records where it returns.
- b656ebf: Rotatable cursors, and a `CursorSpec` for the four fields that declare one.
  
  `bakeCursor` takes an `angle` in radians, quantized to 16 steps of 22.5°, and
  turns both the glyph and its hotspot. `Tool.cursor`, `Action.cursor`,
  `Action.activeCursor` and `AffordanceRegion.cursor` widen from `string` to
  `CursorSpec` — either a CSS keyword, which passes through untouched, or
  `{ glyph, size?, angle?, fallback? }`. Every cursor declaration written before
  this keeps working.
  
  Two glyphs ship with it. The selection's rotation ring now shows a real `rotate`
  cursor instead of a bare `grab`, and the resize corners show a `resize` arrow
  turned to the corner's actual axis — a rotated selection used to keep the
  unrotated diagonal, because CSS has four diagonal keywords and a rotation needs
  sixteen. The keyword remains as each spec's `fallback`.
- 36b6ee7: Add `@weasel-js/cursor` and give three tools real cursors.
  
  A cursor glyph is SVG path `d` strings tagged with a paint role plus a hotspot
  in glyph units — the one geometry form both a data-URI baker and a `Path2D`
  painter consume without translating. `bakeCursor` renders one to a
  `url(data:image/svg+xml,…)` string with the hotspot scaled to integer CSS px,
  and `cursorFor` memoizes that per name and size. The pencil, pen and eyedropper
  tools now show their own glyph instead of a shared `crosshair`.
  
  Cursors ship as SVG with no bitmap fallback: Chrome rasterizes an SVG data-URI
  cursor at device scale, so it is already crisp on a retina display. `bakeCursor`
  throws above 128 CSS px rather than emitting a cursor the browser would drop
  silently — that size is where a later painted tier will take over.
  
  Glyph geometry is authored in `scripts/glyphs/` and generated to resolved
  literals by `npm run gen:cursors`; `npm run proof:cursors` renders the baked
  assets over three backgrounds for inspection.
  
  New API: `bakeCursor`, `cursorFor`, `GLYPHS`, `haloFitsInBox`, `CursorGlyph`,
  `CursorPath`, `CursorGlyphName`, `BakeOptions`, and the register constants
  `CURSOR_INK`, `CURSOR_HALO`, `CURSOR_HALO_WIDTH`, `CURSOR_MAX_CSS_PX`.
