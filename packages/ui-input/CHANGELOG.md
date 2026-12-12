# @weasel-js/ui-input

## 2.1.0

### Minor Changes

- 509d1d6: `tabBefore(declared, isBefore)` says whether one target comes before another in the tab order `tabSort` makes, for `tabStep` to step from a target out of that order.
  
  ```ts
  tabStep(order, from, 'next', tabBefore((el) => (el.tabIndex > 0 ? el.tabIndex : undefined), follows));
  ```
  
  <!-- entry: api -->
- 5c8c2d8: `ToggleChips` and `SegmentedBar` take `refill`: turning off the last item on turns every item on, by click, key, or sweep.
  
  <!-- entry: new api -->
- 3f0054d: `rovingGridTarget` reads `-1` in a row as a cell holding no item, which Up and Down pass over as they do a disabled item.
  
  <!-- entry: api -->

### Patch Changes

- ce4abcc: An edit of a `createEachSelectionModel` selection skips an index past its items instead of throwing.
  
  <!-- entry: fix -->
- 931ff94: `rovingGridTarget` steps Left, Right, Home, and End through the items in the order its rows list them, not by item index.
  
  <!-- entry: fix -->
- 60352f4: A pointer on a `Slider`'s magnetic stop lands on that stop even when rounding to the `step` would have carried the value out of its reach.
  
  <!-- entry: fix -->
- 83fa4ca: A slider or timeline key dragged past an end lands on that end, not on a snap stop near it the pointer never came within reach of.
  
  <!-- entry: fix -->
- ce4abcc: An Alt-sweep (`soloSweepFrom`) leaves alone an item its `enabled` refuses at a later step, even though it was enabled at the press.
  
  <!-- entry: fix -->
- 4555bfc: An arrow key on a slider past its outermost stop no longer moves it back toward that stop, and `ZoomControl`'s slider steps on to the ends of its range.
  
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
- Updated dependencies [8d63757]
- Updated dependencies [c548ce2]
- Updated dependencies [0d047f2]
- Updated dependencies [31a3d8b]
- Updated dependencies [290f25d]
- Updated dependencies [6452970]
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
- Updated dependencies [fe1bbf6]
- Updated dependencies [5c2ce58]
- Updated dependencies [621d6c9]
- Updated dependencies [b3ee98e]
- Updated dependencies [29dbc06]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [4908451]
- Updated dependencies [46c1467]
- Updated dependencies [3c4bc97]
- Updated dependencies [d0c5a1a]
- Updated dependencies [285a0ac]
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
- Updated dependencies [7abad11]
- Updated dependencies [8824371]
- Updated dependencies [c6d5510]
- Updated dependencies [bee2a8d]
- Updated dependencies [ac0af96]
- Updated dependencies [e517eed]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [ed5a9d9]
- Updated dependencies [e56adaa]
- Updated dependencies [76131cb]
- Updated dependencies [84f7050]
- Updated dependencies [1769baa]
- Updated dependencies [a2e9909]
- Updated dependencies [4e6783a]
- Updated dependencies [6fa569f]
- Updated dependencies [e5d583a]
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
- Updated dependencies [e306828]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [2e1bdf4]
- Updated dependencies [34c975f]
- Updated dependencies [20ad0f4]
- Updated dependencies [2e1bdf4]
- Updated dependencies [20ad0f4]
- Updated dependencies [7890516]
- Updated dependencies [2e1bdf4]
- Updated dependencies [b736596]
- Updated dependencies [2e1bdf4]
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
- Updated dependencies [093b3c0]
- Updated dependencies [2a8d1e7]
- Updated dependencies [0e5217a]
- Updated dependencies [566c85d]
- Updated dependencies [150089a]
- Updated dependencies [7615d58]
- Updated dependencies [b6a597a]
- Updated dependencies [3999f17]
- Updated dependencies [e883100]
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
- Updated dependencies [db18382]
- Updated dependencies [2f2dfef]
- Updated dependencies [317c5a3]
- Updated dependencies [1d86910]
- Updated dependencies [704c0c8]
- Updated dependencies [0afaadf]
- Updated dependencies [0ecdd5b]
- Updated dependencies [1cd9e8e]
- Updated dependencies [8b3fb93]
- Updated dependencies [f7416f9]
- Updated dependencies [616974e]
- Updated dependencies [be21bde]
- Updated dependencies [4bddb6a]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [3b0d769]
- Updated dependencies [b940cc7]
- Updated dependencies [3d3edb8]
- Updated dependencies [7744250]
- Updated dependencies [d89a3d1]
- Updated dependencies [f7accd2]
- Updated dependencies [3d3edb8]
- Updated dependencies [a30fffd]
- Updated dependencies [e886470]
- Updated dependencies [e886470]
- Updated dependencies [d12920d]
- Updated dependencies [ec933af]
- Updated dependencies [b65b4ac]
- Updated dependencies [90a0780]
- Updated dependencies [ad5473e]
- Updated dependencies [fb4091b]
- Updated dependencies [fcdb1fd]
- Updated dependencies [86f1d48]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [b609d5d]
- Updated dependencies [d29661c]
- Updated dependencies [053cdee]
- Updated dependencies [15acb02]
- Updated dependencies [29c5220]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [34034be]
- Updated dependencies [7636f69]
- Updated dependencies [fdf9bf0]
- Updated dependencies [6314f2e]
- Updated dependencies [81a83a1]
- Updated dependencies [6259627]
- Updated dependencies [b2da06e]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [4531393]
- Updated dependencies [b97f636]
- Updated dependencies [476e28f]
- Updated dependencies [2bdceae]
- Updated dependencies [5ba1220]
- Updated dependencies [595b4b3]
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
- Updated dependencies [b9b9dfb]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [0750caf]
- Updated dependencies [6e1ed1e]
- Updated dependencies [084e5d4]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [6c93143]
- Updated dependencies [b779df7]
- Updated dependencies [1191132]
- Updated dependencies [cc32dcd]
- Updated dependencies [7d31830]
- Updated dependencies [f16d8f5]
- Updated dependencies [cdc4940]
- Updated dependencies [1191132]
- Updated dependencies [910e1df]
- Updated dependencies [1191132]
- Updated dependencies [6c93143]
- Updated dependencies [1191132]
- Updated dependencies [8e20368]
- Updated dependencies [a341702]
- Updated dependencies [4e31b07]
- Updated dependencies [db7d8b3]
- Updated dependencies [e2e1f08]
- Updated dependencies [b3ea49b]
- Updated dependencies [7b1cc95]
- Updated dependencies [da80f9c]
- Updated dependencies [1202cc6]
- Updated dependencies [81cd8a4]
- Updated dependencies [cc40cf2]
- Updated dependencies [6c93143]
- Updated dependencies [e542335]
- Updated dependencies [2bae56a]
- Updated dependencies [f36b246]
- Updated dependencies [6c93143]
- Updated dependencies [9447ff0]
- Updated dependencies [83f84a2]
- Updated dependencies [78abb06]
- Updated dependencies [9917583]
- Updated dependencies [ff28f05]
- Updated dependencies [e337b45]
- Updated dependencies [58028ea]
- Updated dependencies [96829bd]
- Updated dependencies [956f3fa]
- Updated dependencies [d5336a6]
- Updated dependencies [c8e6c24]
- Updated dependencies [4fb88ff]
- Updated dependencies [e744e61]
- Updated dependencies [baeddbd]
- Updated dependencies [f2b7a6a]
- Updated dependencies [4be4131]
- Updated dependencies [3079ea4]
- Updated dependencies [75cb1f5]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [8c64aa9]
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
- Updated dependencies [b09b4ad]
- Updated dependencies [0ae884f]
- Updated dependencies [fedd01b]
- Updated dependencies [5fbb30f]
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [6e41119]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [7b55df5]
- Updated dependencies [a2dc5d1]
- Updated dependencies [1769baa]
- Updated dependencies [df80a47]
- Updated dependencies [605e816]
- Updated dependencies [242590b]
- Updated dependencies [5eeed64]
- Updated dependencies [2273217]
- Updated dependencies [99b792a]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [8b78157]
- Updated dependencies [ddbbc6c]
- Updated dependencies [5a449cb]
- Updated dependencies [cc9177b]
- Updated dependencies [1496de1]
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
- Updated dependencies [d660274]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [d4df8c5]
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
- Updated dependencies [1672e93]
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
- Updated dependencies [c3f4933]
- Updated dependencies [6fd967f]
- Updated dependencies [dd7e02e]
- Updated dependencies [5b28246]
- Updated dependencies [7ed9659]
- Updated dependencies [a44ebc0]
- Updated dependencies [94ae1eb]
- Updated dependencies [ab1df64]
- Updated dependencies [a26a66b]
  - @weasel-js/geom@2.1.0
  - @weasel-js/gestures@2.1.0
  - @weasel-js/quantity@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 5f856dc: `arrowMove` moved from `@weasel-js/ui-input` to `@weasel-js/quantity`, beside `COARSE_STEPS`; it is unchanged.
  
  ```ts
  // before
  import { arrowMove } from '@weasel-js/ui-input';
  // after
  import { arrowMove } from '@weasel-js/quantity';
  ```
  
  <!-- entry: breaking api -->
- 174d6ef: `chordKey`, `codeLetter`, `CHORD_MODIFIERS` and `ChordSource` moved from `@weasel-js/ui-input` to `@weasel-js/gestures`; they are unchanged.
  
  `@weasel-js/gestures` already exported `CHORD_MODIFIERS`; it now also exports `chordKey`, `codeLetter` and the `ChordSource` type.
  
  ```ts
  // before
  import { chordKey, codeLetter, type ChordSource } from '@weasel-js/ui-input';
  // after
  import { chordKey, codeLetter, type ChordSource } from '@weasel-js/gestures';
  ```
  
  <!-- entry: breaking api -->
- 174d6ef: `isOneChar` moved from `@weasel-js/ui-input` to `@weasel-js/registry`, beside `codePointFloor`; it is unchanged.
  
  ```ts
  // before
  import { isOneChar } from '@weasel-js/ui-input';
  // after
  import { isOneChar } from '@weasel-js/registry';
  ```
  
  <!-- entry: breaking api -->
- 00a0e96: `movedIndex` and `isNoopDrop` take the list's length, and read a gap past either end and an index outside the list as `moveItems` does.
  
  Both throw a `RangeError` for a length that is not a whole number, 0 or more.
  
  ```ts
  // before
  movedIndex([from], target);
  isNoopDrop(at, target);
  // after
  movedIndex([from], target, items.length);
  isNoopDrop(at, target, items.length);
  ```
  
  <!-- entry: breaking api fix -->
- 80b8f57: The sweep builders are `rangeSweep`, `valuesSweep`, `framesSweep` and `sweepUntil`.
  
  They were `range`, `values`, `frames` and `until`, from `@weasel-js/ui-input` and from ui's `Sequence` entry.
  
  ```tsx
  // before
  <Sequence aria-label="Digits" sweep={range({ from: 0, to: 9, step: 1 })}>{(n) => n}</Sequence>
  // after
  <Sequence aria-label="Digits" sweep={rangeSweep({ from: 0, to: 9, step: 1 })}>{(n) => n}</Sequence>
  ```
  
  <!-- entry: breaking api -->
- 1fe6cab: `@weasel-js/ui-input` no longer exports `Box`; `edgeScroll`, `headingCost` and `nearestToward` take geom's `Rect`, which has the same fields.
  
  ```ts
  // before
  import type { Box } from '@weasel-js/ui-input';
  // after
  import type { Rect } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- 0481f49: `selection` is `createSelectionModel`, and `selectionOfEach` is `createEachSelectionModel`.
  
  The selection model factories are named for what they build.
  
  ```ts
  // before
  const model = selection({ value, onChange }, values);
  // after
  const model = createSelectionModel({ value, onChange }, values);
  ```
  
  <!-- entry: breaking api -->
- b8bb2d4: `dropSide` is imported from `@weasel-js/ui-input`, beside `dropBand` and `nearestGap`, instead of `@weasel-js/ui-logic`.
  
  Its behavior is unchanged; ui-logic no longer exports it.
  
  ```ts
  // before
  import { dropSide } from '@weasel-js/ui-logic';
  // after
  import { dropSide } from '@weasel-js/ui-input';
  ```
  
  <!-- entry: breaking api -->
- b8bb2d4: `pressStep`, `isPressKey`, and `IDLE_PRESS` move from `@weasel-js/ui-logic` to `@weasel-js/ui-input`.
  
  The `PressState` and `PressInput` types move with them.
  
  Their behavior is unchanged; ui-logic no longer exports them.
  
  ```ts
  // before
  import { IDLE_PRESS, pressStep } from '@weasel-js/ui-logic';
  // after
  import { IDLE_PRESS, pressStep } from '@weasel-js/ui-input';
  ```
  
  <!-- entry: breaking api -->
- 969aab0: `spanHold` is `spanClamp`: it moves a span inside bounds, keeping its length, or shortens it to them.
  
  ```ts
  // before
  const shown = spanHold(view, { from: 0, to: duration });
  // after
  const shown = spanClamp(view, { from: 0, to: duration });
  ```
  
  <!-- entry: breaking api -->
- 09dcf56: `spanPlace` is `spanFraction`, matching the `toFraction` of the map `spanMap` builds; it returns a value's fraction along a span.
  
  ```ts
  // before
  const f = spanPlace(view, t);
  // after
  const f = spanFraction(view, t);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- a6e8651: `soloChanges` works out what an Alt-click on one switch in a list changes.
  
  The kept switches go on and the rest off, or, when that already holds, every switch goes back on.
  
  <!-- entry: new api -->
- 6276cc6: `SelectionModel.edit(from)` continues an edit of an earlier model of the same selection, reverting to where that one started.
  
  `createLiveSelectionModel`'s second argument is no longer read and can be left off.
  
  <!-- entry: api -->
- 677a841: `createLiveSelectionModel(current, count)`: a selection model that reads the model `current` returns at each call.
  
  An edit begun at a press then reports through the latest handler.
  
  Hand it to `sweepFrom` or `soloSweepFrom` where the run outlives the render that started it.
  
  <!-- entry: api -->
- cafdd8c: `soloFrom` and `soloSweepFrom` solo items of a selection model, and a `SelectionEdit` can `apply` several changes as one.
  
  `soloFrom(model, index, count, enabled?)` is what an Alt-press does, by `soloChanges`; `soloSweepFrom` is an Alt-sweep's run, worked out from the states at the press. `selectionKeys`' `activate` takes `{ alt }` and solos with it.
  
  <!-- entry: api -->
- 5024537: `wheelPixels` reads a wheel event's deltas in CSS px whatever its `deltaMode`: 16 px a line (`WHEEL_LINE_PX`), and the page you name a page.
  
  <!-- entry: api -->
- 7489853: `wholeColumns` is exported: the column count a tiled grid lays out for a given `columns`, its whole part, at least 1.
  
  <!-- entry: api -->

### Patch Changes

- 4f264d0: Values held between two bounds go through geom's `clamp` and `clamp01` rather than local copies.
  
  A loupe whose `minFactor` is above its `maxFactor` now settles on the low bound, as `clamp` does, where it settled on the high one.
  
  <!-- entry: rank=-5 behavior -->
- f6ee3ea: `edgePush` and `edgeScroll` answer no push for a pointer at `NaN`, and a full push past an end under an infinite margin, instead of `NaN`.
  
  <!-- entry: fix -->
- 65e8ece: `framesSweep` counts a `loop` below 1 as one whole pass, as the clock plays it.
  
  A `loop` of 0, 0.5 or a negative number now walks the frames the clock shows.
  
  <!-- entry: fix -->
- d868c48: `rangeSweep` walks and reads a range whose finite ends are too far apart to subtract, rather than treating it as endless.
  
  <!-- entry: fix -->
- dc5efa8: `sliderAt` picks a value on the step grid for a track whose `min` is infinite, starting the grid at `max`, or at 0 when both ends are infinite.
  
  <!-- entry: fix -->
- 510347b: An ordered slider with stops keeps a keyed thumb on a stop when the next stop is its neighbor's.
  
  <!-- entry: fix -->
- 8f28726: `sliderAt` with `strict` and no stops picks a value on the step grid and inside `min` to `max`, as it does without `strict`.
  
  <!-- entry: fix -->
- ff8c1f9: An Alt-click solo in `LayerList` or `EffectList` switches a row whose id is `__proto__` like any other.
  
  <!-- entry: fix -->
- 26cdc89: `soloFrom` and `soloSweepFrom` leave an item `enabled` refuses alone in a single selection too, as they already did in a multiple one.
  
  <!-- entry: fix -->
- ad94222: `timerScheduler` waits out a delay past 2³¹ − 1 ms and never runs on an infinite one, so a held stepper no longer repeats at once.
  
  <!-- entry: fix -->
- 2b0def2: A sweep's `at` throws a `RangeError` when read at `NaN`, rather than answering `NaN` or `undefined`.
  
  <!-- entry: fix -->
- 6276cc6: A `createLiveSelectionModel` sweep's revert puts back the value it started from, `null` or a value off the list included.
  
  <!-- entry: fix -->
- 61c9926: `spanValue` gives `span.to` itself at fraction 1.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [5f856dc]
- Updated dependencies [2c2ab71]
- Updated dependencies [e6b28fe]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [97f1f86]
- Updated dependencies [ec44e4c]
- Updated dependencies [174d6ef]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
- Updated dependencies [269320b]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [935346c]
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
- Updated dependencies [ac8e807]
- Updated dependencies [fb47e9b]
- Updated dependencies [8257aa7]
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
- Updated dependencies [a947127]
- Updated dependencies [95bd84c]
- Updated dependencies [b7e560b]
- Updated dependencies [174d6ef]
- Updated dependencies [cfbecdb]
- Updated dependencies [9c2b3d6]
- Updated dependencies [03f84f2]
- Updated dependencies [8457029]
- Updated dependencies [22eec46]
- Updated dependencies [8fd3d6d]
- Updated dependencies [5b84825]
- Updated dependencies [516bc59]
- Updated dependencies [2338cee]
- Updated dependencies [57a59be]
- Updated dependencies [67968c3]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [38e795b]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [56784d5]
- Updated dependencies [b54ab5f]
- Updated dependencies [ec23b4e]
- Updated dependencies [0ecff6a]
- Updated dependencies [de8f61d]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [adb1290]
- Updated dependencies [4bda721]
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
- Updated dependencies [7645aaa]
- Updated dependencies [24bca7a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [6a9a3dc]
- Updated dependencies [e06225e]
- Updated dependencies [e0f4c91]
- Updated dependencies [38095a2]
- Updated dependencies [d30164d]
- Updated dependencies [04d5af6]
- Updated dependencies [04d5af6]
- Updated dependencies [c98a300]
- Updated dependencies [04d5af6]
- Updated dependencies [e7d580b]
- Updated dependencies [cdbafb8]
- Updated dependencies [3005391]
- Updated dependencies [3311dde]
- Updated dependencies [5b11625]
- Updated dependencies [afbe8c3]
- Updated dependencies [8bf1866]
- Updated dependencies [c4bcb94]
- Updated dependencies [7785bd5]
- Updated dependencies [e59f1ae]
- Updated dependencies [a8ff1e9]
- Updated dependencies [25e8f76]
- Updated dependencies [3a07b60]
- Updated dependencies [b73c8ef]
- Updated dependencies [6274bad]
- Updated dependencies [758459f]
- Updated dependencies [70213a5]
- Updated dependencies [b72cf48]
- Updated dependencies [b34f11e]
- Updated dependencies [04d5af6]
- Updated dependencies [5603bef]
- Updated dependencies [126d17f]
- Updated dependencies [d17a134]
- Updated dependencies [4e68cf0]
- Updated dependencies [ff5f066]
- Updated dependencies [f164d0e]
- Updated dependencies [586ca31]
- Updated dependencies [ba8d3a0]
- Updated dependencies [857e1fc]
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
- Updated dependencies [bd25e62]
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
- Updated dependencies [8fb09ad]
- Updated dependencies [ba7e062]
- Updated dependencies [0d977b8]
- Updated dependencies [12816b7]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
  - @weasel-js/quantity@2.0.0
  - @weasel-js/gestures@2.0.0
  - @weasel-js/registry@2.0.0

## 1.19.1

### Minor Changes

- 5159b4f: `chordKey(e)` and `codeLetter(code)` are exported: the key a shortcut reads a keystroke as, on any layout. A chord that typed no Latin character reads as the letter its key bears, so Ctrl+я is Ctrl+Z.
  
  <!-- entry: api -->
- a09ed24: `typeaheadSearching(buffer, now, resetMs?)` says whether a typeahead search is under way, the test a list uses to read a space as typed.
  
  <!-- entry: api -->

### Patch Changes

- 5159b4f: Mod+A selects every row of a list on a non-Latin keyboard layout. `rowKey` reads a `code` on the key it is given.
  
  <!-- entry: fix -->
- 250c105: Typeahead starts a new search on the first key after the system clock is set back, rather than adding it to the last search.
  
  <!-- entry: fix -->
- 8562ebe: Typeahead lands `ασ` on a label spelled `ΑΣ`, folding text the way `matchQuery` does.
  
  <!-- entry: fix -->
- Updated dependencies [c9adfef]
- Updated dependencies [97be45c]
- Updated dependencies [039b7ad]
- Updated dependencies [d254251]
- Updated dependencies [8562ebe]
  - @weasel-js/quantity@1.19.1
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- 93ed93d: `frames` throws a `RangeError` for a `loop` count that is NaN or negative.
  
  <!-- entry: rank=-5 fix -->
- 3932826: `stepsOf` throws a `RangeError` for a cap that is not a whole number 0 or more, where a sweep or `Sequence` over it would have walked forever.
  
  <!-- entry: rank=-5 fix -->
- c913ef0: A tiling's `columns` is held to at most 2^24, so `tileRows`, `tileKey` and `tileGrid` work for an `Infinity` or huge column count.
  
  <!-- entry: rank=-5 fix -->
- 20c4979: An ordered slider's thumb stays inside its bounds and between its neighbors when dragged or set by a track click.
  
  `clampOrdered` holds it there even when a neighbor sits too close for the step it keeps.
  
  <!-- entry: fix -->
- 44aa42f: A `frames` sweep of a run that ends always shows the run's end as its last frame, even where float drift rounds the last frame's time past it.
  
  <!-- entry: rank=-5 fix -->
- a612a95: A `range` sweep walks its ends exactly and keeps a value's digits past the twelfth.
  
  Float drift, such as `0.1 * 3` reading `0.30000000000000004`, is still dropped, and labels still show twelve digits.
  
  <!-- entry: fix -->
- 10199c0: `typeaheadMatch` moves to the next match when a letter whose lowercase takes two code points, such as `İ`, is typed again.
  
  <!-- entry: rank=-5 fix -->
- 644c5c7: `@weasel-js/ui-input` is a new package: what a key or a pointer does to a control, as pure functions.
  
  It holds the rules `@weasel-js/ui-logic` exported until now: arrow steps and `sliderKey`, `sliderAt` and `Span`, list and grid roving, typeahead, `treeKey` and `rowKey`, `selection`, the reorder and drop-gap rules, `edgePush`, `nearestToward`, `tabSort` and `tabStep`, `editEnd`, sweeps and `createStepRepeat`. It depends only on `@weasel-js/quantity`, and exports `Box` for the rules that read one.
  
  <!-- entry: new api -->
- 521cab5: `attract` in `@weasel-js/ui-input` works without a `toFraction`.
  
  The distance to a stop and the tolerance are then both in the value's own units.
  
  <!-- entry: api -->
- 8936d41: `@weasel-js/ui-input` exports `dropBand`, which part of an item a dragged pointer is over: before it, after it, or into it.
  
  `dropBand(f, band)` reads the fraction `f` along the item. The leading and trailing `band` drop beside it and the middle drops into it; the default of a half leaves no middle.
  
  <!-- entry: new api -->
- 8936d41: `@weasel-js/ui-input` exports `edgePush` and `edgeScroll`, how hard a drag near a scrolling box's edge pushes it to scroll.
  
  `edgePush(span, p, margin)` is -1 to 1 along one axis: 0 until the pointer is within `margin` of an end, full strength at the end and past it. `edgeScroll(bounds, point, margin)` reads both axes of a box. Multiply by a top speed for how far to scroll.
  
  <!-- entry: new api -->
- 8936d41: `@weasel-js/ui-input` exports `nearestToward`, the target an arrow key moves focus to among freely placed boxes.
  
  `nearestToward(from, targets, heading)` returns the index of the cheapest target by `headingCost`: the travel along the heading plus twice the drift across it, so a target straight ahead beats a nearer one off to the side. `headingOf(key)` reads a `Heading` off an arrow key.
  
  <!-- entry: new api -->
- 7b56e88: `moveItems` ignores an index that is not a whole number, as it ignores one outside the list. `movedIndex`, `isNoopDrop` and `nudgeGap` read indices the same way.
  
  <!-- entry: rank=-5 fix -->
- 279a193: `selection` treats `NaN` as one value, so a `NaN` item can be shown on and turned off.
  
  <!-- entry: rank=-5 fix -->
- 521cab5: `@weasel-js/ui-input` exports `sliderAt`, the value a pointer picks along a slider's track.
  
  `sliderAt(f, shape)` reads the track at fraction `f`, lands on the step grid inside `min` to `max`, and is pulled onto a stop within `pull` unless `free`.
  
  The shape carries a `TrackMap` (`toFraction` and `toValue`), so the same rule reads a linear track, a scaled one, or a window onto a longer range. `evenMap(stops)` is the map for a track its stops divide evenly.
  
  ```ts
  sliderAt(0.42, { min: 0, max: 100, stops: [40, 80], pull: 0.03, ...spanMap({ from: 0, to: 100 }) }); // 40
  ```
  
  <!-- entry: new api -->
- 76da952: A key pressed back from an endless end's stop lands on the step grid, or on the range's other end when it would cross the whole range.
  
  <!-- entry: rank=-5 fix -->
- 228d835: A slider with an endless low end steps on a grid from its range's start, not from the end stop drawn before it.
  
  `useScale`'s new `stepOrigin` option says where the grid starts; `SliderBody` passes its range's start.
  
  <!-- entry: fix api -->
- 521cab5: `@weasel-js/ui-input` exports `Span`, a stretch of values a track shows, with `spanPan` and `spanZoom` to move one inside its bounds.
  
  `spanZoom(span, at, factor, bounds, minLength)` scales about `at`, which keeps its place along the track. `spanPlace`, `spanValue` and `spanShare` convert between a value or a length and its fraction of the span, `spanHold` moves a span back inside bounds, and `spanMap(span)` is the span as a `TrackMap`.
  
  <!-- entry: new api -->
- e198aad: The arrows, Home, End and typeahead treat a highlight that names no item, such as one left past the end of a shrunken list, as no highlight.
  
  `stepStop` and `typeaheadMatch` no longer hand `canStop` or `label` an `undefined` item.
  
  <!-- entry: fix -->
- 7dd964d: Typeahead matches a label however its accents are encoded, so typing `á` finds `a` plus a combining acute, and typing `a` does not.
  
  <!-- entry: rank=-5 fix -->
- Updated dependencies [0e15698]
- Updated dependencies [041dbf7]
- Updated dependencies [4ff3e3e]
- Updated dependencies [785627a]
- Updated dependencies [3e4a895]
- Updated dependencies [302c660]
- Updated dependencies [0cff741]
- Updated dependencies [b1309b2]
- Updated dependencies [30c0e8e]
- Updated dependencies [592f6ec]
  - @weasel-js/quantity@1.19.0
