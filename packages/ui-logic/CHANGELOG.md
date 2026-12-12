# @weasel-js/ui-logic

## 2.1.0

### Minor Changes

- 6d49d7f: `controlSizeBelow(size)` gives the control size one step below `size`, for a control nested inside another; the smallest stays as it is.
  
  <!-- entry: api -->
- 895c6dd: A button, menu panel or row list measures its text in the font it is actually set in, so a measured box matches the drawn one in any font.
  
  `MeasureEnv` takes an optional `family()`, the font family the target sets its text in; `createDomMeasureEnv` answers it with the element's computed `font-family`. A target without one, such as a HUD, still measures in `--wzl-font-ui`. `envFamily(env)` reads it.
  
  <!-- entry: fix api -->
- 3629c68: ui-logic exports the model behind a list's cuts, for a list drawn somewhere other than the DOM.
  
  `groupsOf`, `cutPlacesIn`, `cutRangeIn`, `withCutMoved`, `withCut`, `withoutCut`, and `gapAt`.
  
  <!-- entry: api -->

### Patch Changes

- 33a4708: Boolean icon decorations leave no empty space in buttons.
  
  <!-- entry: fix visual -->
- ce5f910: Button, list, and menu measurements account for collapsed label whitespace.
  
  <!-- entry: fix visual -->
- ce5f910: Icon-only buttons stay square when the available width and height allow it.
  
  <!-- entry: fix visual -->
- 33a4708: Buttons display numeric zero as an icon decoration.
  
  <!-- entry: fix visual -->
- ce5f910: Empty list messages wrap to fit narrow lists.
  
  <!-- entry: fix visual -->
- ce5f910: List and menu measurements honor the theme’s normal font weight.
  
  <!-- entry: fix visual -->
- ce5f910: Trailing controls keep their position after leading content in narrow lists.
  
  <!-- entry: fix visual -->
- ce5f910: Menu separators stay centered with fractional theme spacing.
  
  <!-- entry: fix visual -->
- ce5f910: Menus measure shortcuts in the numeric font used to draw them.
  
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

- 97cce9d: The many-at-once selection mode is `'multiple'` everywhere, as React Aria spells it, and a mode prop is `selectionMode`.
  
  `SelectionMode` is `'single' | 'multiple'`, so `useSelection`'s `mode`, `selectionOptions` and `<SceneCanvas selectionMode>` take `'multiple'` in place of `'multi'`. `<ItemList>`'s `selection` prop, `ListModeInput.selection` and the HUD list's `selection` option are `selectionMode`.
  
  ```tsx
  // before
  useSelection({ scene, mode: 'multi' });
  <ItemList rows={rows} selection="multi" />
  // after
  useSelection({ scene, mode: 'multiple' });
  <ItemList rows={rows} selectionMode="multiple" />
  ```
  
  <!-- entry: breaking api -->
- e7383b3: `ControlSize` replaces `ButtonSize`, `SegmentedSize`, `ToggleBarSize`, `ButtonBarSize`, and `OptionsBarSize`.
  
  Each was `'sm' | 'md'`, so only the name changes. `ControlSize` is exported from `@weasel-js/ui`, `@weasel-js/ui/components/Density`, `@weasel-js/ui-logic`, and `@weasel-js/labkit`.
  
  ```ts
  // before
  import type { ToggleBarSize } from '@weasel-js/ui';
  // after
  import type { ControlSize } from '@weasel-js/ui';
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
- a24bc4e: ui-logic's deprecated `clampTo` is removed; use `clamp` from `@weasel-js/geom`, which takes the same arguments.
  
  ```ts
  // before
  import { clampTo } from '@weasel-js/ui-logic';
  // after
  import { clamp } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking -->

### Minor Changes

- b508e1a: `--wzl-button-h` sets the height of every `Button` below the element that sets it, at any size.
  
  An icon-only button stays square at that height, and `measureButton` reads it too. Unset, a button keeps its size's control height.
  
  ```css
  .my-title-bar { --wzl-button-h: 18px; }
  ```
  
  <!-- entry: new api -->
- 36757b1: `Button` takes `size="xs"`, a 22px button for dense chrome such as a title bar.
  
  It stands at `--wzl-control-h-xs` with the small type, a 12px glyph and tight padding, and is square when icon-only. `measureButton` and the HUD button take it too, through the new `ButtonSize` type. Only a button takes `xs`: `ControlSize` and `ControlSizeScope` stay `sm` / `md`, since no other control has a design at that height.
  
  <!-- entry: new api -->
- 70756b3: A measured menu panel fits its current row's label at the bold weight the DOM menu draws it in, so the HUD panel is as wide as the DOM one.
  
  `MenuRowFace` takes `current`, and `MenuPanelMetrics` gives the `currentFont` it is measured in.
  
  <!-- entry: fix api -->
- 4c90808: A measured row list sizes its empty state in italic, as `ItemList` draws it, so the measured box matches the DOM one.
  
  `FontSpec` takes `style` (`'normal'` or `'italic'`), which `createDomMeasureEnv` measures in, and `RowListMetrics` gives the `emptyFont` the empty state is measured in.
  
  <!-- entry: fix api -->
- e7383b3: New `<Density size>` sets the size of every `sm`/`md` control inside it, and `useDensity` reads it.
  
  The nearest scope wins, and a control's own `size` wins over any scope. With no scope, each control keeps its default: `md`, or `sm` for `CycleButton`. `Button`, `SegmentedBar`, `ColorModeControl`, `CycleButton`, and `Bar` read it. ui-logic's `resolveControlSize(own, scope, fallback)` is the same rule without React, for a host such as hud.
  
  ```tsx
  <Density size="sm">
    <Button>Apply</Button>              {/* sm */}
    <Button size="md">Cancel</Button>   {/* md: its own size wins */}
  </Density>
  ```
  
  labkit re-exports `Density`, `useDensity`, `ControlSize`, `DensityProps`, and `DensityScopeProps`.
  
  <!-- entry: rank=5 new api -->
- 8d5e1f9: New `nestHold` and `controlAccess`: the rule disabled and read-only scopes follow, with no React, for any host.
  
  `nestHold(outer, on, reason)` is the hold one level adds inside another: a level that is on holds everything inside it, an inner `false` adds nothing, and the nearest reason wins. `controlAccess(disabled, readOnly)` says how a control responds: disabled beats read-only, and a disabled control with no reason is the only one that leaves the tab order.
  
  <!-- entry: api -->
- a94c342: A button or menu's current row measures a font-weight token of `bold` or `normal` at 700 or 400, the weight CSS draws, not the fallback.
  
  The reader is exported as `envFontWeight(env, name, fallback)`: it also falls back on `bolder`, `lighter`, and a weight outside 1–1000.
  
  <!-- entry: fix api -->
- 85bd4fb: `measureMenuPanel` sizes a menu panel from theme tokens, so a DOM menu and a canvas-drawn one lay out alike.
  
  `menuPanelMetrics(env)` reads the row height (`--wzl-control-h-sm`), padding and gaps (`--wzl-space-1`,
  `--wzl-space-2`), and font (`--wzl-font-size`, `--wzl-font-ui`, `--wzl-leading-snug`). `measureMenuPanel(face,
  constraints, env)` returns the panel's box and where each row's icon, label, and trailing column sit;
  `menuRowSpans` and `menuRowAtY` hit-test rows. `MENU_MIN_WIDTH`, `MENU_BORDER_WIDTH`, `MENU_ICON_SIZE`, and
  `MENU_CARET_SIZE` are the fixed lengths the stylesheet uses.
  
  <!-- entry: api new -->
- 7cd52a0: `FocusScope.tabOrder` takes an optional `'next'` or `'prev'`, for a scope whose stops differ going back. Called without one, it answers the Tab order as before.
  
  <!-- entry: api -->
- 2f7a43c: `TextExtent.capHeight` lets a measure env say a control's label is trimmed to its capitals, and `measureButton` lays the label out that way.
  
  With it, the label part is `capHeight` tall and centered, and the baseline sits half a cap below the button's middle; without it, the label keeps its whole line box as before. ui's `createDomMeasureEnv` reports it in browsers that support `text-box`.
  
  <!-- entry: api new -->

### Patch Changes

- b1989a6: `controlAccess` reads an empty reason as none, so a control disabled with `reason: ''` leaves the tab order and shows no tooltip.
  
  <!-- entry: fix -->
- 4434e35: A measured menu or row list reads a `--wzl-leading-snug` given as a length or percentage as unset, not as a multiplier.
  
  <!-- entry: fix -->
- 8aeb224: `nestHold` no longer carries an outer hold's reason in while that outer hold is off.
  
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

## 1.19.1

### Patch Changes

- Updated dependencies [71c3f85]
  - @weasel-js/geom@1.19.1

## 1.19.0

### Patch Changes

- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- 4e68e7c: `domFocusScope`'s `moveFocus` skips an element that will not take focus and returns the one that did, or null.
  
  <!-- entry: rank=-5 fix -->
- 218974c: `envPx` reads a px length written with a sign, an exponent or an upper-case unit, such as `+4px`, `1e+21px` or `2PX`, rather than throwing.
  
  A unitless zero is any spelling of zero, such as `0.0`; a length past the double range still reads as none.
  
  <!-- entry: rank=-5 fix -->
- eace261: `pressStep` counts a press only while one that went down on the control is still down; `PressState` gains `down` to say so.
  
  <!-- entry: fix api -->
- 644c5c7: `@weasel-js/ui-logic` no longer exports the key and pointer rules; import them from `@weasel-js/ui-input`.
  
  Breaking: every export but the measure/draw contract (`HeadlessComponent`, `measureButton`, `measureRowList` and what they read), `pressStep`, `listMode`, `dropSide` and `FocusScope` has moved, under the same name. `@weasel-js/ui-logic` no longer depends on `@weasel-js/quantity`.
  
  <!-- entry: breaking -->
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
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [eaff448]
- Updated dependencies [b1309b2]
  - @weasel-js/geom@1.19.0

## 1.18.2

### Patch Changes

- 1549044: Fixes to palette focus, Select's trigger, parametric action leaves, tiled bars and frame sweeps.
  
  - A `SwatchGrid` (and a palette laid on rings) moves its one tab stop to the swatch focus is on, so Tab leaves the palette from wherever the arrows took it. Before, the stop stayed on the current swatch, and Tab from a swatch before it went to that swatch instead of out of the palette. Focus leaving puts the stop back on the current swatch.
  - A `Select` whose chosen option has a `description` (or a disabled one's `disabledReason`) shows only the option's label in its trigger. The note was drawn on a second line inside the trigger and read as part of its name.
  - An `action` leaf naming a parametric action by its bare id draws each variant with the variant's own shortcut. The leaf's `shortcut` was shown on every variant's button, though one chord cannot fire them all.
  - `tileGrid`'s `corners` rounds a grid of one row shorter than its `columns` only at the corners its items reach: a row at the start no longer rounds its last item's top-right corner, and a centered or end-aligned one no longer rounds its first item's left corners.
  - `frames` walks no steps for a zero-length looping run under `passes: 'all'`, and one step for `loop: 0`, where it had stepped on past the run's end until the cap.
  - An `EffectList` card removed while focus is in it hands focus to the remove button of the next card, else the previous one, through the same rule `useRowNavigation` lists follow. Before, focus dropped to the page.
  - An `EffectList` given two kinds with the same label no longer logs a duplicate-key error.
- 91b9542: Fixes to right-to-left keyboard and drag handling across ui's lists, and to `EffectList` and slider stops.
  
  - A `Tree` in a right-to-left context opens a branch with Left and closes it with Right, steps to its parent with Right, and moves rows in and out with Alt+Left and Alt+Right, mirrored from a left-to-right tree. A drag below a subtree's last row climbs out by how far the pointer sits from the tree's right edge, where it read the left edge and could not climb at all.
  - An `ItemList` row's controls are walked with the arrows mirrored in a right-to-left list: Left enters them from the row and steps on across them.
  - A `TokenField` mirrors its arrows in a right-to-left field: Right from the start of the text goes to the last chip, the arrows step between chips toward the side pressed, and Alt with them moves a chip that way.
  - `PageTabs` moves a tab toward the arrow pressed with Alt in a right-to-left strip, where it moved it the other way.
  - A foldable prefs rail folds and unfolds an entry with the arrows mirrored in a right-to-left rail, and the schema editor's icon picker steps along its grid with Left and Right swapped there.
  - An `EffectList` inside another list's open card moves only its own card on Alt+Up or Alt+Down; the outer list moved its card too.
  - Removing an `EffectList` card that holds focus, in a list without remove buttons, hands focus to the next card's number rather than dropping it to the page.
  - A slider stop that is NaN is dropped, where it was kept and sorted the stops out of order.
  - A `Tree` whose levels have no indent (a theme setting `--wzl-tree-indent` to 0) keeps a drop below a subtree at the last row's depth, where the pointer's x divided by that zero and sent the drop either all the way out or nowhere.
  - ui-logic exports `arrowDir`, which says which way an arrow key steps a list of a given orientation and direction.
- be6244b: Fixes to page tab renaming, async combo box options, keyboard focus order, sweeps and tiled grids.
  
  - Renaming a `PageTabs` tab and leaving its text as it was renames nothing. Before, confirming an unnamed page's field gave the page its numbered label ("Page 2") as a fixed name, which then stayed when the page moved.
  - Enter or Escape in a `PageTabs` rename field hands focus back to the tab, where it used to drop to the page.
  - `useAsyncOptions` reports a `load` that throws before returning a promise as a failed load (`loadError`), where `isLoading` stayed true for good.
  - `domFocusScope`'s tab order keeps one radio per named group (the checked one, else the first) and leaves out what a closed `<details>` hides apart from its summary, as the browser's Tab does.
  - ui-logic's `range` throws `RangeError` for a start that is not a finite number or an end that is NaN, and `frames` for a NaN or negative duration. Each used to walk NaN or endless steps, or yield a frame before 0.
  - A tiled grid (`tileGrid`, `tileRows`, `tileKey`, `gridLayout`, and so a `SwatchGrid` or tiled bar) reads a column count below one, or NaN, as one, and a fractional one as its whole part. An arrow key in a `SwatchGrid` with `columns={0}` used to throw.
- @weasel-js/geom@1.18.2
  - @weasel-js/quantity@1.18.2

## 1.18.1

### Patch Changes

- @weasel-js/geom@1.18.1
  - @weasel-js/quantity@1.18.1

## 1.18.0

### Patch Changes

- b93c1dd: Fixes from an audit of ui-logic, editor and the icon packages, and one definition each for decisions several packages answered separately:
  
  - The icons plugin reads the namespace of an `icons.gen` compiled to JavaScript, so its `icon()` calls are rewritten as a TypeScript one's are.
  - Releasing an icon table a second time no longer bumps the registry's version and notifies its subscribers.
  - `envPx` reads a token set to a bare `0` as 0px, as CSS does, instead of using its fallback or throwing.
  - New in geom: `trimNumber(n, places = 6)`, which pathToD, svg and the renderer's mesh writer now share. The mesh writer kept four decimal places where its comment said it matched svg's six; it now writes six.
  - New in geom: `rectBetween(ax, ay, bx, by)`, the rect two corners span, used by core's drag rect, marquee, area select, anchor marquee, insert extent, measurement and parallax, and by diagram's segment boxes.
  - New in registry: `freshId(base, taken, opts)`, the first free numbered id, used by core's `nextPageId`, diagram's stage, wire, group and sequence ids, and labkit's snapshot names.
  - paint exports `byteHex` and `lerpHueDeg`. core's `withAlpha01` and p-touch's lbx colors write hex through the first. theme's ramps blend hues through the second, so two anchors exactly opposite now blend the positive way round, as CSS's `shorter` does, where before they went the negative way.
  - gestures' `matchKey` takes a readonly key list, and routing's key bindings match through it.
  - ui-logic's `clampTo` is now geom's `clamp` under another name, and is deprecated.
- 56e54c0: Fix three gaps in guides, menus and the HUD menu.
  
  - Moving a placed guide off the rulers now snaps to the edges and centers of the top-level nodes, as placing a new one does. `alignmentSnapSource` took the guide's id as a node whose siblings to measure, and found none.
  - A menu access letter, or a typeahead key, outside the Basic Multilingual Plane (an emoji) is now read as one character.
  - A HUD menu's color picker checks the swatch the color holds at its current alpha, so the swatch just chosen shows checked after the alpha has changed.
  
  A list's typeahead counts a typed key by code point, as menus now do, so an emoji types and a repeated one cycles; `isOneChar` from `@weasel-js/ui-logic` is the one rule both use.
- 8c39a05: Add `selection` and `selectionOfEach` to `@weasel-js/ui-logic`: which of a run of items are on, as one value, a list of them, or a boolean each item owns. The model gives each item's state (`on`, `off`, `mixed`), what a press does, and an `edit` that sets several in a row and can be reverted; `sweepFrom` is a sweep's run over it, `selectionKeys` says what the keyboard does with it, and `@weasel-js/ui`'s `selectionRoving` hands that to `useRovingTabIndex`. `ToggleBar` and `OptionsBar` run on it.
  
  `ToggleBar`'s single mode takes `mixedValues` and `followsFocus`. With `followsFocus: false` its segments are toggle buttons whose arrows move focus without choosing, so a clearable enum's toggle in a property panel is a single-mode bar rather than a multiple-mode one held to one value.
- b470ff1: Add `<Sequence>`: one component repeated over the steps of a parameter
  
  - `Sweep` (ui-logic) is a parameter's domain, apart from how it is walked: `at(u)` reads it as a scrubber does, one value from 0 to 1 along it, and `walk()` reads every step at once. `range` (by `step`, or `count` samples), `values`, `frames` (a clock's run, `every` ms apart, one pass or `passes: 'all'`) and `until` (stop before the first step a predicate accepts) build one; `stepsOf` takes up to a cap from one that never ends.
  - `<Sequence sweep>` (ui) renders its child once per step, captioned with the sweep's label, wrapped or as one scrolling strip. Given `across`, a second sweep, it lays out every pairing as a grid with its rows and columns labeled. Each cell is live. This is new API.
  - `<HeldClock spec at>` (labkit) gives what renders inside a clock of its own, paused at `at`, which `useTrialClock` and `useClockFrame` read in place of the trial's; a clock that is not seekable is run there `step` ms a frame. `<ClockFrames spec every>` is a `<Sequence>` of a clock's frames, each under one.
  - `fieldSweep(node)` (labkit) walks the values a config field's control offers: a number's stops or its range by its step, an enum's options, a boolean's off and on.
  - forge's `usePlayhead` and `useTimeline` read the clock of a `<HeldClock>` around them ahead of the story's own (labkit's `useHeldClock`), so a story's clock-driven component shows the held moment in each frame of a `<ClockFrames>`.
  - forge's API panel lists required props first, then every prop by name; their `required` badge takes the secondary accent, and badges there read in the body font rather than the code font.
- a287c54: Add `tileGrid` to `@weasel-js/ui-logic`: a run of same-size items laid out as a grid `columns` across, with a short last row at its start, centered, at its end, or stretched across the row (`lastRow: 'fill'`), giving its tracks, each item's span, and which of the grid's outer corners each item sits on. `@weasel-js/ui`'s `tiling` draws it as a CSS grid: the container's class and style and each item's attributes, among them `data-tile-corners`; `tilingRoving` gives the matching `useRovingTabIndex` options. `SwatchGrid` and `ToolGroup` now lay out through it.
  
  `ToggleBar`, `ButtonBar` and `OptionsBar` take `columns` and `lastRow`, wrapping their segments into a grid in one well rounded at its outer corners. A sweep runs across the rows.
  
  `rovingGridTarget` moves from `@weasel-js/ui` to `@weasel-js/ui-logic`, beside `rowOffset`, `gridLayout`, and `tileKey` (the same for a run tiled by a spec, which `SwatchGrid` now walks by), and takes a layout (`{ dir, offsets, widths }`) in place of its `dir` argument: Up and Down move to the item drawn under the focused one in a row that sits off the start or is stretched, the later of two half-covering it going down and the earlier going up. `useRovingTabIndex` takes `lastRow`. A Down or Up with no item beneath now lands on that row's nearest item in `SwatchGrid` too, as it already did in every other roving grid, where before it stayed put.
- Updated dependencies [b7ef242]
- Updated dependencies [26e836e]
- Updated dependencies [206b78d]
- Updated dependencies [a78c393]
- Updated dependencies [cfe8a8a]
- Updated dependencies [b93c1dd]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [1e0adbb]
  - @weasel-js/geom@1.18.0
  - @weasel-js/quantity@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [13c6f66]
  - @weasel-js/geom@1.17.3
  - @weasel-js/quantity@1.17.3

## 1.17.2

### Patch Changes

- d08837f: `moveItems` ignores an index outside the list entirely. Such an index used to be skipped when picking the items to move but still counted toward where they landed, so `moveItems(list, [-1, 1], 3)` put the item one place short. A gap past either end of the list is now that end.
- 05acca8: A held stepper whose repeated step ends or replaces the hold (`createStepRepeat`'s `step` calling `stop` or `start`) no longer keeps repeating the old key: only the first step was checked for this before.
- Updated dependencies [5cb2995]
- Updated dependencies [dd926dc]
- Updated dependencies [4c781a6]
- Updated dependencies [a08b740]
- Updated dependencies [29f15a5]
- Updated dependencies [90024bc]
  - @weasel-js/quantity@1.17.2
  - @weasel-js/geom@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/geom@1.17.1
  - @weasel-js/quantity@1.17.1

## 1.17.0

### Patch Changes

- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [4264abb]
- Updated dependencies [d53bb96]
- Updated dependencies [454e8e1]
  - @weasel-js/geom@1.17.0
  - @weasel-js/quantity@1.17.0

## 1.16.2

### Patch Changes

- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/quantity@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [017246d]
  - @weasel-js/geom@1.16.1
  - @weasel-js/quantity@1.16.1

## 1.16.0

### Patch Changes

- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/geom@1.16.0
  - @weasel-js/quantity@1.16.0

## 1.15.2

### Patch Changes

- e804540: **Behavior change:** `matchesKeyBinding` and `historyKey` now read `mod` the way `@weasel-js/gestures`
  does: Command on an Apple platform, Ctrl elsewhere, and the other key forbidden. Before, either key
  fired a `mod` binding on every platform, so Ctrl+Z undid on a Mac and Cmd+Z undid on Windows; now
  neither does, and neither does Cmd+Ctrl+Z. Both take an optional `isMac` argument, defaulting to
  `isApplePlatform()`. Everything built on them follows: labkit's trial chrome and `useUndoKeys`, and
  the undo keys in `AssetEditor`, `LayeredCurveEditor` and forge's CSS-vars panel. A trial's snapshot
  chord is Mod+S alone; Shift+Mod+S no longer takes a snapshot.
  
  `rowKey` takes a sixth argument, `apple`, and selects all on Mod+A as above; Ctrl+A on a Mac no
  longer selects all in a `Tree` or any list on `useRowNavigation`, which passes `isApplePlatform()`.
  `rowKey` called without it reads `mod` as Ctrl.
  
  `@weasel-js/react` reads the system color scheme: `systemColorScheme()`, `watchColorScheme(fn)` and
  `useSystemColorScheme(follow?)`, with `DEFAULT_COLOR_SCHEME`, dark, wherever `matchMedia` is missing or
  the system states no preference. Dark is the mode the theme's tokens paint at `:root`. theme's
  `useResolvedColorMode`, core's `watchThemeOf` and forge's loupe conditions use it. **Behavior change:**
  forge's loupe read a missing `matchMedia` as light; it now reads it as dark, as the theme always has.
  
  `scene.mintId()`, and the id `add` gives a spec with none, now pass over any id the scene already
  holds. A document reopened in a new session keeps the ids the last one minted, and a `generateId` that
  starts over with the session could mint them again; a generator that gives 1000 taken ids in a row
  throws.
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [5f6111b]
  - @weasel-js/geom@1.15.2
  - @weasel-js/quantity@1.15.2

## 1.15.1

### Patch Changes

- 8b52282: A measure/draw contract a control implements on every target it is drawn on: `HeadlessComponent`, whose `measure`
  is shared code reading the target's tokens and text metrics through a `MeasureEnv`, and whose `draw` is the
  target's own. `@weasel-js/ui-logic` adds `measureButton` and `measureRowList` with the parts and roles they lay out
  (`buttonParts`, `listMode`, `LIST_ROLES`), and `pressStep` for a press's hover and hold. ui's `Button` and
  `ItemList` implement it as `domButton` and `domItemList` (measure with `domMeasureEnv(el)`); the HUD's button and a
  new `list` widget (`hud.list`, ui's `ItemList`'s keyboard and listbox semantics) implement it as `hudButton` and
  `hudList` (`hudMeasureEnv`).
  
  The HUD button now lays its label out the way the DOM button does: centered, at the theme's `--wzl-font-size`
  rather than 13px when `fontSize` is not given, on a body rounded by `--wzl-button-radius` or a tenth of its height.
  It takes a `size` option. A HUD accessibility node can say `selected` and `multiselectable`.
- 13b0604: New name for what `@weasel-js/headless` held through 1.15.0: component behavior a DOM component and a canvas-drawn widget share, with no React and no DOM. The exports are unchanged; change the import specifier from `@weasel-js/headless` to `@weasel-js/ui-logic`.
- Updated dependencies [5e66a10]
- Updated dependencies [2992b55]
  - @weasel-js/quantity@1.15.1
  - @weasel-js/geom@1.15.1

## 1.15.0

### Patch Changes

- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [30bf607]
- Updated dependencies [48b6c4c]
- Updated dependencies [fce0494]
  - @weasel-js/geom@1.15.0
  - @weasel-js/quantity@1.15.0

## 1.14.2

### Patch Changes

- @weasel-js/geom@1.14.2
  - @weasel-js/quantity@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/geom@1.14.1
  - @weasel-js/quantity@1.14.1

## 1.14.0

### Patch Changes

- 1c046e3: Keyboard focus is one contract across the DOM and the HUD. `@weasel-js/headless` adds `FocusScope<T>` (the focused target, whether its ring shows, `focus`, `moveFocus`, `tabOrder`, `subscribeFocus`) and the `tabSort` and `tabStep` rules behind it. `Hud` now extends `FocusScope<Widget>`, and `HudFocusOptions` is an alias of `FocusScopeOptions`; its behavior is unchanged, and `@weasel-js/hud` now depends on `@weasel-js/headless`. `@weasel-js/ui` adds `domFocusScope(root)`, the same contract over the elements under `root`, with the browser's Tab order.
- 11e2b7d: New package, `@weasel-js/headless`: a list's roving highlight and typeahead, generic over the item type. `rovingKey` moves a highlight on the arrows, Home and End, skipping items `canStop` refuses, for a vertical or horizontal list, with or without wrap; `typeaheadStep` finds an item by its typed prefix and cycles on a repeated letter. `@weasel-js/menu` now runs each menu level on them and depends on the new package; its own exports and behavior are unchanged.
- 3c3a219: `@weasel-js/headless` holds the arithmetic of moving items within a list, which ui's reorderable lists, trees, bars, tabs and token fields and diagram's reorder drags and Alt+arrow step now share: `moveItems`, `movedIndex`, `isNoopDrop`, `nudgeGap`, `gapByMidpoint`, `nearestGap`, and the Alt+arrow chord `isNudgeChord`/`nudgeOf`. A destination is a gap counted before the moved items are taken out, and a selection of several items moves in one go.
  
  ui's internal `movedOrder` now takes that gap rather than the entry's final index. A page tab no longer moves on Alt+Ctrl or Alt+Cmd with an arrow, only on Alt and an arrow, as every other reorderable list already did.
- 767713e: `@weasel-js/headless` holds the arrow-key step sizes and a slider's value math, so a DOM slider and a canvas-drawn one step alike. `arrowSteps`, `arrowMove` and `rangeKey` read a key string and Shift: one step, or `COARSE_STEPS` (ten) with Shift or a Page key, and Home and End for a range's ends. `sliderKey` is the value one key moves a thumb to, and `usableStops`, `attract` and `clampOrdered` are the stop and ordering rules `Slider` uses. core's node and anchor nudge and ui's `Slider`, curve, gradient, band and timeline editors all take their steps from it.
  
  `ResizeHandle` now moves ten steps with Shift held, not eight, matching every other arrow-key control in weasel.
- b59380e: Holding a step chip on a `@weasel-js/hud` canvas menu's number row now repeats, as a `@weasel-js/ui` number field's steppers do: one step on the press, then after 400 ms one every 60 ms until release, until the pointer leaves the chip, or until the value reaches its bound. The step now comes on the press rather than the release. `attachMenuHost` and `createMenuWidget` take `repeat` to time it.
  
  `@weasel-js/headless` exports `createStepRepeat`, the hold-to-repeat both run, with `REPEAT_DELAY_MS`, `REPEAT_EVERY_MS`, and `Scheduler` / `timerScheduler` for the clock it runs on; `@weasel-js/menu`'s `MenuScheduler` is now that `Scheduler`. `@weasel-js/quantity` exports `canSpin(key, from, bounds)`, whether a spin key moves a value anywhere, which `menuNumberCanStep` and `UnitField`'s steppers both use. This adds API.
- ba998f9: `@weasel-js/headless` adds `editEnd`, the one rule for how a text field's edit ends: Enter and blur commit, Escape cancels, with options for an Escape that commits and for a multiline field that leaves Shift+Enter alone. hud's menu text rows, ui's `MenuTextValue` and `RenameField`, and text-dom's `useTextEdit` now read it; none of them behaves differently. `@weasel-js/text-dom` now depends on `@weasel-js/headless`.
- 9a963cd: `@weasel-js/headless` has a tree's Right and Left as `treeKey(items, at, key, shape)`: Right opens a closed branch or steps to its first child, Left closes an open branch or steps to the parent. A `TreeShape` says which items are branches, which are open, which is whose child, and optionally which can't toggle. `rowKey(items, at, press, shape, searching)` is the rest of a list of rows' keys — Cmd/Ctrl+A, the arrows, Home and End with Shift to extend, the tree keys, Enter and Space, typeahead — returned as a `RowKeyAction` for the caller to carry out. This adds API.
  
  ui's `useRowNavigation` now takes every key but the Alt+arrow nudge from `rowKey`. Its keys do what they did before.
- 6cb0cf6: `@weasel-js/headless` adds `imeKey(e)`, whether a keydown belongs to an input method mid-composition: `isComposing`, or `keyCode` 229, which Safari sends for the Enter that ends a composition, or a `Process` or `Dead` key. This adds API. The hud's hidden text input, text-dom's `useTextEdit` and ui's `ComboBox` now use it in place of their own checks; `ComboBox` no longer commits typed text on Safari's composition-ending Enter, and `useTextEdit` also leaves `Process` and `Dead` keys alone.
  
  A context menu's text row and `PageTabs`' rename field leave Enter and Escape to an input method. Before, confirming a Japanese or Chinese candidate with Enter committed the half-typed text.
- 230a206: `rovingKey` takes `orientation: 'both'`, answering to all four arrows, and a `dir` that swaps Left and Right for a right-to-left layout (adds API). ui's `useRowNavigation` and `rovingTarget` now step through `rovingKey`; their behavior is unchanged.
- d5c4ee6: A tree's Left and Right mirror in a right-to-left list: `TreeShape` takes `dir`, and `rowKey` passes a list's own `dir` to it, so Left opens a branch and Right closes it under `'rtl'`. `COARSE_STEPS` now lives in `@weasel-js/quantity`, which `spinKey`'s Page Up and Page Down read, and `@weasel-js/headless` re-exports it as before.
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [783756a]
- Updated dependencies [b59380e]
- Updated dependencies [e7fca17]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [624cf38]
- Updated dependencies [9ef7751]
- Updated dependencies [2e4943e]
- Updated dependencies [8e2c8c8]
- Updated dependencies [0fc0e50]
- Updated dependencies [dc6f83a]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [d5c4ee6]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/geom@1.14.0
  - @weasel-js/quantity@1.14.0
