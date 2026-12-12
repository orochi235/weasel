# @weasel-js/scale

## 2.1.0

### Minor Changes

- 60bca50: `stepTicks` throws a `RangeError` past a limit of ticks rather than hanging. The limit is `MAX_TICKS` (1,000,000) unless the new fourth argument raises it, and a scale's `ticks(count)` holds a huge `count` within it.
  
  <!-- entry: fix api -->
- 04050f4: A time scale over less than a few seconds ticks and labels by the millisecond, so a 300 ms span gets an axis.
  
  `TimeUnit` gains `'millisecond'`, and `formatInstant(t, 'millisecond')` writes `12:00:00.250`.
  
  <!-- entry: new api -->

### Patch Changes

- 22f771d: A log scale in a base near 1 is built in microseconds rather than in time proportional to the powers its domain holds.
  
  <!-- entry: perf -->
- c853021: A log scale whose domain ends lie within a factor of two places and inverts values at their true distance along it, however large they are.
  
  <!-- entry: fix -->
- 716b40b: A band scale of one category that is all padding reports a `step` of its range's length and centers the band.
  
  <!-- entry: fix -->
- c736576: Scales invert positions on a range wider than the largest double to the right value. Linear, power, time, and log scales over `[-Number.MAX_VALUE, Number.MAX_VALUE]` gave the domain's start or `NaN`.
  
  <!-- entry: fix -->
- 763039a: `formatInstant` and a time scale's labels write a year past 9999 as ISO 8601's signed six-digit year, `+012000`, which `Date.parse` reads back.
  
  <!-- entry: fix -->
- 47e584b: A log scale asked for one or two ticks across several decades ticks on powers of its base, not on linear steps.
  
  <!-- entry: fix -->
- 2705603: `logScale` throws on a domain end that is not finite rather than placing every value at the start of the range.
  
  <!-- entry: fix -->
- 46b5a07: A log axis holding only one power of ten, such as `[2, 99]`, ticks on 1s, 2s and 5s rather than linearly, which left most of it bare.
  
  <!-- entry: fix visual -->
- 46b5a07: A log axis over two decades ticks on 1s, 2s and 5s even off a power: `[2, 200]` gets seven ticks rather than two.
  
  <!-- entry: fix visual -->
- a8b27ff: A nice domain of a single value widens out to a whole step at both ends: `niceDomain([7.3, 7.3])` is `[0, 8]`, as `niceDomain([0, 7.3])` is.
  
  <!-- entry: fix -->
- d72878f: A linear, log, or power scale over a single value ticks on that value and labels it with the digits it has.
  
  <!-- entry: fix -->
- 60bca50: `spacedTicks` lays at most `MAX_TICKS` ticks, however small `minSpacing` is. A negative `inset` throws a `RangeError`, and a range wider than the largest double gets ticks rather than none.
  
  <!-- entry: fix -->
- 66bc2d3: Ticks on a step such as 0.25 land on its grid and label to every digit it needs. `stepTicks(0, 1, 0.25)` gives 0.75, not 0.8, and `decimalsOf(0.25)` is 2.
  
  <!-- entry: fix -->
- 60bca50: `stepTicks` throws a `RangeError` for a step that is not a positive finite number, such as a negative one, rather than returning no ticks.
  
  <!-- entry: fix -->
- 0a110ed: `tickDecimals` counts up to 100 places, so explicit ticks finer than 1e-20 keep their digits rather than all labeling as zeros.
  
  <!-- entry: fix -->
- aa53a53: `tickDecimals` counts a small tick's places to its own size, so ticks like `1e-10, 2e-10` no longer all label "0".
  
  <!-- entry: fix -->
- 7665b64: A time scale ticking by weeks ticks on Mondays (UTC), where weekly ticks used to fall on Thursdays.
  
  <!-- entry: fix behavior -->
- fc60ac4: A power or warp scale over a domain narrower than its distance from zero ticks on even round steps, as a linear one does.
  
  <!-- entry: fix -->
- 3fd7af9: A time scale labels years before 1000 with four digits, as ISO 8601 writes them: `0050-03-01`, not `50-03-01`.
  
  <!-- entry: fix -->
- cad14a2: A time scale ticking by seconds labels midnight with its date, as one ticking by minutes or hours does.
  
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
- Updated dependencies [1764394]
- Updated dependencies [f06144c]
- Updated dependencies [6fa569f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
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
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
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
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [733c24a]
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

## 2.0.0

### Major Changes

- a68cc74: `ContinuousScale.map` is gone; call `position`, which every scale answers and which `map` only repeated.
  
  `OrdinalScale.map` stays.
  
  ```ts
  // before
  const at = x.map(25);
  // after
  const at = x.position(25);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- dfcae5d: The scales move from `@weasel-js/plot` and its `./scales` entry to `@weasel-js/scale`.
  
  This is breaking: `@weasel-js/plot/scales` is gone, and `@weasel-js/plot` no longer exports `linearScale`, `logScale`, `powScale`, `warpScale`, `timeScale`, `bandScale`, `ordinalScale`, `polarScale`, `formatTick`, `formatNumber` or their types. Import them from `@weasel-js/scale`. A polar scale's points are geom's `Point`, the same `{ x, y }` as plot's `PlotPoint`.
  
  ```ts
  import { linearScale, formatTick } from '@weasel-js/scale';
  ```
  
  <!-- entry: breaking api -->
- a8e0b9a: New package `@weasel-js/scale`: linear, log, power, warped, time, band, ordinal and polar scales, their ticks, and the tick formatter.
  
  It needs only `@weasel-js/geom`, so a slider, a ruler or a server laying out an axis takes it without plot's scene graph.
  
  <!-- entry: new api -->
- 29c0156: A `warpScale` or `powScale` ticks on round values spaced evenly along its range, no longer evenly in value and bunched at one end.
  
  A tick's label keeps the decimals its value has, so `2.5` no longer reads as `3`.
  
  <!-- entry: behavior -->

### Patch Changes

- aef6bf7: A tick label at 1e21 or more writes the round value its tick sits on, `100000000000000000000000` for 1e23.
  
  <!-- entry: fix -->
- 1e1e868: A log scale in a base other than 10 ticks on that base's exact powers, so a base-2 axis labels 2^40 `1099511627776`.
  
  <!-- entry: fix -->
- 2f32eef: A log scale whose ends are too near for their logarithms to differ inverts a point to the value `position` put there.
  
  <!-- entry: fix -->
- 7ab6c70: A log scale zoomed in between two round values, such as 300 to 450, ticks as a linear scale would, rather than not at all.
  
  <!-- entry: fix -->
- cce50d5: A scale asked for `NaN` or `Infinity` ticks gives its default ticks, rather than a tick per unit or per second that could run to millions.
  
  <!-- entry: fix -->
- d510bd3: A polar scale given an `axes` count of `NaN` or `Infinity` has one axis, as a count below 1 does, rather than placing every point at `NaN`.
  
  <!-- entry: fix -->
- 1608601: A time scale whose domain starts in the earliest month a `Date` holds ticks on the months after it, rather than giving no ticks.
  
  <!-- entry: fix -->
- f4a888f: A time scale over a domain wider than a `Date` holds ticks on whole years, rather than one tick a second.
  
  <!-- entry: fix -->
- 684a6cd: A pow or warp scale's `format` labels its ticks as `tickFormat` does, so a square-root axis over 0 to 4 reads `0.15` rather than `0`.
  
  <!-- entry: fix -->
- 638d22c: A pow or warp scale over a domain narrower than its values' decade, such as 1.1 to 1.3, ticks on a finer decade.
  
  <!-- entry: fix -->
- 20bb330: A warped or power scale ticks on whole numbers only when its domain holds at least one whole number per tick.
  
  A log1p scale from 0 to 12 now ticks at 0, 1, 3, 6 and 10, where it ticked at 2.5. A domain too narrow for that, such as 0 to 2, still takes halves.
  
  <!-- entry: behavior -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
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
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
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
- Updated dependencies [6fcc7aa]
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
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
