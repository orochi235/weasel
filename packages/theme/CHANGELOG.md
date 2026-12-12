# @weasel-js/theme

## 2.1.0

### Minor Changes

- ec7e787: `@weasel-js/theme/highlight.module.css` draws a highlighted row or item, one marked for attention rather than picked: `.highlight` fills it in the secondary color with inverse ink, one weight step of 100 over the text's own (`--wzl-highlight-from`, the theme's normal unless set), and `.highlightWeight` gives the weight alone for an element whose children paint the fill.
  
  <!-- entry: new api -->
- 3dd7277: Adds API: `ItemList`'s `cutBusy`, a `Spinner` component, and override hooks for a cut's color, thickness and weight.
  
  `cutBusy(group)` marks the cut above a group as waiting on a change: a spinner beside its label, and `aria-busy`. `Spinner` is the turning arc a loading `Button` shows. The hooks are `--wzl-cut-color` (line and label), `--wzl-cut-thickness` (line) and `--wzl-cut-weight` (label).
  
  <!-- entry: new api -->
- ae5848d: The rail-layout preferences dialog stays where it opened when the reader moves to a taller or shorter page.
  
  Its top edge sits 10% down the window and its left edge where its settled width centers. Any modal `Dialog` can be pinned the same way with two new hooks, `--wzl-dialog-top` and `--wzl-dialog-left`, each a length or a percentage of the overlay; unset, a dialog is centered as before.
  
  ```css
  .my-dialog {
    --wzl-dialog-top: 80px;
    --wzl-dialog-left: 10%;
  }
  ```
  
  <!-- entry: rank=5 behavior api visual -->
- cab569a: Themes gain a heavier font weight, `--wzl-font-weight-heavy`: 600 in weasel's theme, 700 in Platinum and Windows 9x.
  
  <!-- entry: api -->
- 4ebdd0d: `colorAt` throws on a generated color list's gate it does not know or one that varies by an axis, rather than silently dropping it.
  
  `GeneratedColors.generate.gates` is now typed `ColorGates`, a new export: the generator's constraints other than `count` and `anchors`, each a plain number or string. A list that wrote `{ by: 'mode', … }` there never had it applied; pick the value for the mode before building the list.
  
  <!-- entry: fix api -->
- f14878b: Scrollbars are quiet by default: a faint thin thumb on no track, set by two new theme tokens.
  
  `--wzl-scrollbar-color` and `--wzl-scrollbar-width` drive every scroller, and both are prefs; pin them to `auto` for the platform's own scrollbars. `tokens.css` applies them at no specificity, so a class setting `scrollbar-color` or `scrollbar-width` on a scroller still wins. A theme defining neither token leaves scrollbars alone.
  
  ```ts
  defineTheme({
    name: 'mine',
    extends: weaselTheme,
    pins: { 'scrollbar-color': { value: 'auto', type: 'string' }, 'scrollbar-width': { value: 'auto', type: 'string' } },
  });
  ```
  
  <!-- entry: rank=10 new visual api -->
- b23f478: A generated palette's anchored `Swatch` names which of the constraints' `anchors` it came from, in its new `anchor` field.
  
  <!-- entry: api -->
- 9bd4e3d: `derive` reports a semantic or component with no type as a new `untyped` issue naming its layer.
  
  Pins keep `untyped-pin`. A `switch` over `Issue['kind']` that must be exhaustive needs a case for `'untyped'`.
  
  <!-- entry: fix api -->
- e548826: `tintListCss` and `useTintCss` read a color from the tint list by index, which a palette entry named `tint` does not stand in for.
  
  <!-- entry: api -->

### Patch Changes

- d5dedd5: `useColorModePreference` reads the choice from the new store when its `storage` option changes under the same `storageKey`.
  
  <!-- entry: fix -->
- fb28526: A modal `Dialog` whose `--wzl-dialog-top` or `--wzl-dialog-left` is set to `auto` stays centered and keeps its size caps, so a long dialog scrolls inside its overlay rather than running past it.
  
  <!-- entry: fix visual -->
- 32fc756: `fromDtcg` throws naming a nested group or any other entry that is not a token, instead of silently dropping its tokens.
  
  Tokens sit directly under their type group (`color.gray-100`); a nested group such as `color.gray.100` is refused.
  
  <!-- entry: fix data -->
- 409e686: `fromDtcg` throws on a document whose `modes` include one named `by`, as it already did for an axis value named `by` in the axes extension.
  
  <!-- entry: fix data -->
- 78020c6: `Oswald Tabular` centers a comma or period in the gap a narrow digit leaves
  
  `--wzl-font-numeric` now takes `,` and `.` from `Oswald Tabular`. After a `1`, `4` or `7`, which a tabular face centers in a `0`'s width, the mark is drawn left by half the space that digit leaves beside it, so `1,250` no longer reads as `1 ,250`. No width changes, so a column of figures stays aligned.
  
  <!-- entry: visual -->
- 62aa163: `Oswald Tabular` sets the dollar sign one digit wide, with a heavier stroke
  
  `--wzl-font-numeric` now takes `$` from `Oswald Tabular` rather than Oswald, centered in a digit's width at every weight, so a column of prices lines up on its digits. Oswald draws the dollar with a thin stub above and below its S. Here, up to weight 400, a stroke twice as wide runs the full height, through the S, and from 500, where the S has no room for a bar, it ends in a stub above and below as thick as the S's stroke.
  
  <!-- entry: visual behavior -->
- b680c01: Oswald Tabular's plus is a square cross as wide as Oswald's en dash at every weight, and its minus matches the plus's crossbar, so `+25` no longer sets a plus smaller than the figures beside it.
  
  <!-- entry: fix -->
- df35735: Oswald Tabular, the numeric face, keeps one advance at every weight: a figure no longer widens as its weight rises past 400. Heavier weights are narrowed to fit the default weight's advance, about 6% at 700, so a column of figures in mixed weights stays aligned.
  
  <!-- entry: fix visual -->
- b9cbcfa: Theme preferences show a boxed Select's real unset border, a field's border, for `--wzl-select-border`.
  
  <!-- entry: fix -->
- c1cbb7b: A stanced panel, dialog, frame, callout or sidebar recolors the controls inside it when its theme declares `--wzl-stance-<stance>-accent`; a named tint still wins.
  
  A stance with no accent of its own leaves its controls as they were. The accent tokens (`--wzl-accent` and its `-base`, `-strong`, `-soft`, `-hover` and `-fg` steps, and `--wzl-focus-ring`) are now registered as `<color>` custom properties, so a `var(--wzl-accent, …)` fallback no longer fires once these stylesheets load.
  
  <!-- entry: new behavior -->
- 17eda31: `resolveStanceSlots` substitutes a stance slot's `var()` references, so a HUD window draws the color its DOM twin shows.
  
  <!-- entry: fix visual -->
- 00fbf22: A categorical ramp's anchor naming a step the ramp lacks is reported as naming no step, even when an earlier anchor gave the same name.
  
  <!-- entry: fix -->
- ea6f336: `applyTheme` warns instead of throwing when the theme has an axis loaded as something other than an axis. It applies the rest of the theme, as the other axis helpers do.
  
  <!-- entry: fix -->
- 9a45efd: An axis value named `by` is refused: `derive` reports it, and `defineTheme` and `fromDtcg` throw, since no `by` branch can select it.
  
  <!-- entry: fix -->
- 9a45efd: An axis value that is not an object, or whose `scheme` is neither `dark` nor `light`, is refused. `derive` reports it, and `defineTheme` and `emitCss` throw rather than write the scheme into the stylesheet.
  
  <!-- entry: fix -->
- 285a442: `derive` reports malformed `steps` even when another parameter of the same ramp or scale also fails.
  
  <!-- entry: fix -->
- 843bb4b: `bake` keeps the tokens that do not vary on an axis whose default is missing or names none of its values.
  
  <!-- entry: fix -->
- ff7b223: `rampSteps` answers a child theme's own steps for an inherited ramp whose steps the child's seeds or axes change.
  
  <!-- entry: fix data -->
- 3dea34a: A baked theme's `ramps` leaves out a ramp whose name cannot name a token, as its tokens already did.
  
  <!-- entry: fix -->
- 0d2269e: The `--wzl-bevel-pressed` hook's description names the inset a Button that stays down draws unset, which differs from a held-down Button's.
  
  <!-- entry: fix -->
- 9e0b94f: `parseTokenValue` keeps a cubic bezier with a blank part as text
  
  A `cubicBezier` value with an empty part, such as `0.32, 0, 0.67, ` or `cubic-bezier(,,,)`, used to come back as four numbers with each blank read as `0`, so a field showing the parsed value filled in an easing the user was still typing. It now comes back as the text, like any other value that does not parse.
  
  <!-- entry: fix -->
- f21dbe6: `blendTheme`, and `applyTheme` with `weights`, give a `z-` token the heaviest selection's value instead of a fractional mix that `z-index` rejects.
  
  <!-- entry: fix -->
- 2b78a4b: `applyTheme` with `weights` sets `color-scheme` from the value each axis weighs most. Native controls and scrollbars turn light partway through a dark-to-light transition rather than when the selection changes.
  
  <!-- entry: fix visual -->
- 5c1c3f4: `parseBoxShadow` reads `None` or `NONE` as no shadow, as a browser does, instead of throwing.
  
  <!-- entry: fix -->
- 4433e94: The `--wzl-button-gloss` hook's description says it scales the theme's `--wzl-gloss`, so it shows no sheen under a theme whose gloss is 0.
  
  <!-- entry: fix -->
- bd59dbb: A child theme's token replaces the parent's token of the same name, whichever layer each is in.
  
  <!-- entry: fix -->
- d42e9f0: A child theme's ramp or scale step replaces an inherited step of the same name from another entry of its layer.
  
  <!-- entry: fix -->
- bc64106: `colorAt` and `colorCssAt` throw on an index that is `NaN` or infinite, rather than answering `undefined` or a custom property named `undefined`.
  
  <!-- entry: fix -->
- 4abc936: `colorAt` on a ramp list throws when the resolved theme lacks the step's token, rather than returning `undefined`.
  
  <!-- entry: fix -->
- f13efec: `colorSourceCss` with a negative or fractional index into an endless palette sequence answers `null` instead of never returning.
  
  <!-- entry: fix -->
- 0b702b8: A contrast rule on a ramp with no steps is reported once, as an empty ramp, not as an unmet contrast.
  
  <!-- entry: fix -->
- 86414ed: A contrast rule on a one-step ramp, or one whose steps share a lightness, picks a step rather than failing on the ramp's direction.
  
  <!-- entry: fix -->
- 4f89023: In `tokens.css`, an element stamping an axis inside a non-default theme shows that theme's values.
  
  <!-- entry: fix -->
- db2adbc: At an axis value only a non-default theme declares, the stylesheet gives an inherited token the value `resolveTheme` gives.
  
  <!-- entry: fix -->
- 4f89023: In `tokens.css`, an element stamping only some axes keeps the values its ancestors stamped on the rest.
  
  The stylesheet gains a `--wzl\.<axis>\=<value>` property per axis value and a `--wzl\.theme\=<name>` per theme, which it uses to read what ancestors stamped.
  
  <!-- entry: fix behavior -->
- bc06e45: The `--wzl-cut-color` hook's description says an ItemList cut's line takes the accent in a drag, whether the hook is set or not.
  
  <!-- entry: fix -->
- ea11f0b: The stylesheet varies a component wherever a same-named by-axis semantic has no value.
  
  <!-- entry: fix -->
- 70a1ae2: A child theme's step that replaces an inherited one at only some axis values now varies with that axis in the emitted CSS.
  
  <!-- entry: fix -->
- 28b6eb5: `axisDependencies` counts what a pin covers wherever the pin gives no value, including where a seed inside its value list has none.
  
  <!-- entry: fix -->
- a1eac9f: `derive` reads an inherited entry at a value only a child theme adds to an axis as the parent's default.
  
  That is what the runtime shows there, so `generateTokens` no longer refuses such a child, and the child's own rules over inherited colors keep their values.
  
  <!-- entry: fix -->
- 694ac17: `axisDependencies` no longer reads a `var(--wzl-…)` or `{name}` inside a description as a reference.
  
  <!-- entry: fix -->
- d9af553: `toDtcg` points an alias into the type group its target has in each mode.
  
  <!-- entry: fix data -->
- e940c02: `toDtcg` writes a token that is the same in every mode once, in the plain groups, when each mode holds its own equal copy of it.
  
  <!-- entry: fix data -->
- b23f478: A categorical ramp's anchor that repeats an earlier anchor's name no longer takes the step a later anchor names.
  
  <!-- entry: fix visual -->
- 43629cb: Of two categorical anchors sharing a name, the first listed fills that step, whatever the palette order.
  
  <!-- entry: fix -->
- db97309: `generateTokens` refuses two themes with the same name and names it, where it emitted both and let one silently override the other.
  
  <!-- entry: fix -->
- cbba529: A token pinned at a bare `0` takes its unit from its other values, a duration defaulting to `ms`, so editing it writes valid CSS.
  
  <!-- entry: rank=-5 fix -->
- 2174c29: An empty generated palette reports finite stats: no spread, and each minimum at the best it can be.
  
  <!-- entry: fix -->
- 225cfbf: `colorAt` and `colorCssAt` throw on a ramp with no steps, as on an empty color list. They named `--wzl-<ramp>-undefined`.
  
  <!-- entry: fix -->
- ee076bd: A categorical ramp given more anchors than steps still places its other colors by the gates, using the anchors it keeps.
  
  <!-- entry: fix visual -->
- 0432a52: `parseTokenValue` reads a font family's hex escape that names no character, such as `\ffffff` or `\0`, as U+FFFD the way CSS does, instead of throwing.
  
  <!-- entry: fix -->
- 850ce49: A `fontFamily` token item written with its own quotes, such as `"'Helvetica Neue'"`, is emitted as it is rather than quoted a second time.
  
  <!-- entry: fix -->
- 673dcae: A `fontFamily` token keeps a `var()` or `env()` in its stack bare and whole, rather than quoting it as a family or splitting it at its commas.
  
  <!-- entry: fix -->
- af90ba5: `fromDtcg` throws on a `com.weasel.tints` extension that is not a color list. It accepts items that are CSS strings, refs, or literals; a `{ ramp }`; or a `{ generate: { count } }`.
  
  <!-- entry: fix -->
- ff00315: A theme loaded by `fromDtcg` keeps the base theme's `color-scheme` for each mode its axes extension leaves out. `applyTheme` then still sets `color-scheme` for its light and dark modes.
  
  <!-- entry: fix -->
- ff00315: `fromDtcg` defaults to one of the document's own modes when the base theme's default mode is not among them. A `Light`/`Dark` export with no `defaultMode` shows its own colors at the default selection.
  
  <!-- entry: fix -->
- 7a6b3ce: `fromDtcg` throws, naming the entry, on a token outside any type group. It loaded the theme without that token.
  
  <!-- entry: fix -->
- f5254e5: `generateTokens` returns a reference cycle or a dangling reference as a problem instead of throwing.
  
  <!-- entry: fix -->
- 528524c: `generateTokens` returns a set with no default theme, two defaults, a missing parent or an `extends` cycle as `problems` rather than throwing
  
  `gen:tokens` now prints these alongside every other problem in the set instead of a stack trace.
  
  <!-- entry: fix -->
- 4c02675: A categorical palette's gray anchor no longer holds other hues away from it.
  
  `minHueGap` and `hueFloorShare` measure only the colors that have a hue.
  
  <!-- entry: fix visual -->
- 633c77e: The token manifest groups `--wzl-info` and `--wzl-info-base` under `status` with the other grade colors.
  
  <!-- entry: fix -->
- dcc9250: A field focused in an inherited (auto) row rings in the secondary accent, as the row's fills do.
  
  Its accent-tinted glass and curve stroke follow the secondary accent too.
  
  <!-- entry: fix visual -->
- c9d5f5e: The slider's track and thumb mix tokens are typed `number` in the token manifest, like the other color-mix percentages.
  
  <!-- entry: fix -->
- 9e88eaa: A lightness ramp anchored only on white, black, or a gray keeps its declared `chroma.peak` instead of turning gray.
  
  <!-- entry: fix visual -->
- a772949: An offset rule's `from` can name a ramp step, or a pin or component referring to one. A `from` naming nothing throws, as a dangling `ref` does.
  
  <!-- entry: fix -->
- cc04449: The `--wzl-params-label-tracking` description says a stanced PropertyPanel title falls back to the rows' tracking.
  
  <!-- entry: fix -->
- dd212d4: A child theme's ramp or scale step that only some axis values declare replaces the parent's token of that name at those values alone.
  
  <!-- entry: fix -->
- 533a900: A child theme's by-axis pin takes the axis values it leaves out from the parent's pin at every level of nesting, not only the outermost one.
  
  <!-- entry: fix -->
- 722ff42: Pinning an override hook in theme preferences at the value it reads now leaves it unset for kit CSS to resolve per element.
  
  So `--wzl-button-h` keeps small Buttons small, and `--wzl-input-surface` keeps a tinted panel's fields tinted.
  
  <!-- entry: fix visual -->
- 7d1f53f: Theme preferences show four hooks whose fallback cannot be pinned as unset, and a pin of one starts from an empty field.
  
  They are `--wzl-button-radius`, `--wzl-tree-leading-size`, `--wzl-dialog-top`, and `--wzl-dialog-left`.
  
  <!-- entry: fix -->
- 3696304: `themePrefsValues` reads a split token with nothing at the current selection from the pinned theme, as the preview draws it.
  
  <!-- entry: fix -->
- b06956f: Theme preferences link a value written as `VAR(--wzl-…)`, or with comments inside its `var()`, to the token it refers to, as CSS reads it.
  
  <!-- entry: fix -->
- b4c048d: Theme prefs edit a color token as CSS text when a hex cannot hold its value, such as a wide-gamut `oklch()`.
  
  Taking such a token off auto no longer pins a clipped hex.
  
  <!-- entry: fix -->
- ce51647: The token manifest gives `--wzl-prop-row-h`'s unset height as `control-h-sm`, 24px at the default density, where it said 20px.
  
  <!-- entry: fix -->
- 3fb14d0: A lightness ramp with `lightness` or `curve` outside 0 to 1 is reported as invalid, rather than clipping its end steps to white or black.
  
  <!-- entry: fix -->
- 83f4c5f: `resolveStanceSlots` falls a stance's `accent` back to its resolved tint, as the generated CSS does, not to the base look's accent.
  
  <!-- entry: fix -->
- e61ff3b: A non-default theme stamped on the root with no axis attribute shows its own axis-varying tokens and `color-scheme`, not the default theme's.
  
  <!-- entry: fix visual -->
- 6875aca: Axis selections whose values contain `,` or `=` no longer share a key. Baking, token prefs, and a DTCG export's override layers keep each selection's tokens apart. Such values are written with a backslash before each `\`, `,`, and `=`; every other key reads as before.
  
  <!-- entry: fix data -->
- 53b1980: Theme contrast rules, checks, ramp anchors, and the `surface` gate accept `#rgb` and `#rrggbbaa` colors, not only `#rrggbb`.
  
  A translucent hex is still refused there, since its contrast depends on what lies under it.
  
  <!-- entry: fix -->
- 4242966: An element stamping only `data-wzl-theme` reads that theme's tokens at the default axis values, not an outer element's.
  
  <!-- entry: fix -->
- 62245d1: `generateTokens` writes `TokenName` as `never` in `themes.ts` when no theme has a token, where it wrote a type that did not parse.
  
  <!-- entry: fix -->
- d82f505: A `data-wzl-theme="weasel"` subtree inside another applied theme takes weasel's grays, fonts, radii, and swatches. `tokens.css` declares every token of a theme under `:where([data-wzl-theme='<name>'])`, with no specificity, so a consumer's own token rules still win.
  
  <!-- entry: fix visual -->
- 512efbc: The `--wzl-tree-indent` hook lists the indent a Tree draws unset, so theme prefs show and pin the indent trees really have.
  
  Its description also names the indent a Tree folded by leading glyphs, or drawn with guides, takes.
  
  <!-- entry: fix -->
- de5271d: `generateTokens` reports a second axis carrying a color scheme as a problem instead of throwing.
  
  `derive` reports it as `invalid` at `axes`, and `defineTheme` and `fromDtcg` refuse it, counting inherited axes.
  
  <!-- entry: fix -->
- 8b1ee82: Theme preferences edit a dimension written with an uppercase unit, such as `8PX`, as a number, and blend it with lowercase ones.
  
  <!-- entry: fix -->
- 1a612ae: A theme redeclares a token written as `var(--wzl-name, fallback)` when it changes the token that reads.
  
  <!-- entry: fix -->
- b40c307: With `fonts.css`, a subtree under `data-wzl-theme` sets its text at its own theme's normal weight, not the page's.
  
  <!-- entry: fix visual -->
- 895c6dd: With `@weasel-js/theme/fonts.css` imported, a subtree given a theme of its own sets its text in that theme's UI face, not the page's.
  
  <!-- entry: fix visual -->
- 38ce07b: The `--wzl-titlebar-align` hook is documented as the `justify-content` value that places a titlebar's title and the controls beside it.
  
  <!-- entry: fix -->
- 988954a: Theme preferences edit `--wzl-titlebar-surface` as CSS text, so a theme that sets a color can change it to a gradient.
  
  <!-- entry: fix -->
- 88864a2: Under `foldBy="leading"`, a `Tree` branch's label lines up with its leaves' when only `--wzl-tree-leading-size` is set.
  
  <!-- entry: fix visual -->
- Updated dependencies [336ca67]
- Updated dependencies [e0f1e2d]
- Updated dependencies [e9107b3]
- Updated dependencies [f4b30ca]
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
- Updated dependencies [a30751b]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [acbeed6]
- Updated dependencies [f22e195]
- Updated dependencies [99e34be]
- Updated dependencies [c193546]
- Updated dependencies [d49ae0e]
- Updated dependencies [582684a]
- Updated dependencies [79d794e]
- Updated dependencies [0069d06]
- Updated dependencies [cb039e4]
- Updated dependencies [18beffa]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [9ff3a3e]
- Updated dependencies [5c2ce58]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [aa72563]
- Updated dependencies [5c0d3ec]
- Updated dependencies [44497fa]
- Updated dependencies [d8aa140]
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
- Updated dependencies [b1929ae]
- Updated dependencies [bbc5ea1]
- Updated dependencies [35b6e32]
- Updated dependencies [fe7bbd5]
- Updated dependencies [6fa569f]
- Updated dependencies [fac8426]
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
- Updated dependencies [72f2b19]
- Updated dependencies [71d675e]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [8e17160]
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
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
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
- Updated dependencies [76886ea]
- Updated dependencies [de2cdaa]
- Updated dependencies [4e2af98]
- Updated dependencies [475f423]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [86f1d48]
- Updated dependencies [11521c1]
- Updated dependencies [dc3859d]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [d29661c]
- Updated dependencies [053cdee]
- Updated dependencies [15acb02]
- Updated dependencies [238413b]
- Updated dependencies [29c5220]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [6314f2e]
- Updated dependencies [6259627]
- Updated dependencies [af13bec]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [4c62af4]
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
- Updated dependencies [809da76]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [ee87bc7]
- Updated dependencies [a48caeb]
- Updated dependencies [7ee3c3c]
- Updated dependencies [1af45a0]
- Updated dependencies [2388fd5]
- Updated dependencies [072693e]
- Updated dependencies [8a406d8]
- Updated dependencies [80560c9]
- Updated dependencies [1f413e5]
- Updated dependencies [d079df0]
- Updated dependencies [81f53bc]
- Updated dependencies [5cb0c37]
- Updated dependencies [816f139]
- Updated dependencies [292016c]
- Updated dependencies [17e0b56]
- Updated dependencies [b8fb95f]
- Updated dependencies [bd82af3]
- Updated dependencies [8a8c02a]
- Updated dependencies [d964c23]
- Updated dependencies [5fc12ae]
- Updated dependencies [de4ab32]
- Updated dependencies [850fd3d]
- Updated dependencies [4e50669]
- Updated dependencies [252b790]
- Updated dependencies [1a38230]
- Updated dependencies [4a448ae]
- Updated dependencies [488f788]
- Updated dependencies [8d02950]
- Updated dependencies [f846eb2]
- Updated dependencies [3a76a45]
- Updated dependencies [adfff89]
- Updated dependencies [26c83bf]
- Updated dependencies [cef1caa]
- Updated dependencies [22ae261]
- Updated dependencies [21bb300]
- Updated dependencies [8199441]
- Updated dependencies [d0a9f79]
- Updated dependencies [9dcca4a]
- Updated dependencies [dcc3e3d]
- Updated dependencies [325c546]
- Updated dependencies [7a2a6f3]
- Updated dependencies [5259c60]
- Updated dependencies [c646fe9]
- Updated dependencies [cd25fc4]
- Updated dependencies [c06bd84]
- Updated dependencies [f08e3e0]
- Updated dependencies [285ea09]
- Updated dependencies [43f7fb3]
- Updated dependencies [f7f83ed]
- Updated dependencies [db3e1e6]
- Updated dependencies [72e159d]
- Updated dependencies [db3e1e6]
- Updated dependencies [4fd86ae]
- Updated dependencies [97db006]
- Updated dependencies [db3e1e6]
- Updated dependencies [10942d0]
- Updated dependencies [cc8c793]
- Updated dependencies [30a00b6]
- Updated dependencies [3e7ee6c]
- Updated dependencies [5b37029]
- Updated dependencies [8963472]
- Updated dependencies [a03794c]
- Updated dependencies [59d65b8]
- Updated dependencies [b7aa568]
- Updated dependencies [5e9dec1]
- Updated dependencies [66170a1]
- Updated dependencies [4bac8ab]
- Updated dependencies [7a21f0d]
- Updated dependencies [358c059]
- Updated dependencies [e759ae3]
- Updated dependencies [c309fcb]
- Updated dependencies [319dfd3]
- Updated dependencies [e6e188e]
- Updated dependencies [35b3cb3]
- Updated dependencies [77e6e6a]
- Updated dependencies [8850e07]
- Updated dependencies [5aa97c0]
- Updated dependencies [9a6bcdb]
- Updated dependencies [71093ff]
- Updated dependencies [5938f03]
- Updated dependencies [c67921a]
- Updated dependencies [125ef55]
- Updated dependencies [818c5c9]
- Updated dependencies [c2244dc]
- Updated dependencies [2f41a72]
- Updated dependencies [5482044]
- Updated dependencies [d7c9dcd]
- Updated dependencies [02a2376]
- Updated dependencies [104d5e9]
- Updated dependencies [dbc4b2e]
- Updated dependencies [7d963c4]
- Updated dependencies [65fc89e]
- Updated dependencies [17c8422]
- Updated dependencies [212837c]
- Updated dependencies [2e54911]
- Updated dependencies [42781b6]
- Updated dependencies [5fc12ae]
- Updated dependencies [bad773c]
- Updated dependencies [8df914e]
- Updated dependencies [724529e]
- Updated dependencies [71aab26]
- Updated dependencies [cf037cc]
- Updated dependencies [65fc89e]
- Updated dependencies [26c83bf]
- Updated dependencies [2c9430d]
- Updated dependencies [5c4e3ac]
- Updated dependencies [0795595]
- Updated dependencies [aee5801]
- Updated dependencies [24c5451]
- Updated dependencies [06b36db]
- Updated dependencies [782f053]
- Updated dependencies [de707ae]
- Updated dependencies [fd4ce6d]
- Updated dependencies [58f6986]
- Updated dependencies [c2e0b43]
- Updated dependencies [2ba159a]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [94cee00]
- Updated dependencies [e83a409]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [b488045]
- Updated dependencies [675ad6e]
- Updated dependencies [33cce02]
- Updated dependencies [6ba27c8]
- Updated dependencies [398c296]
- Updated dependencies [4655dce]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [6f778ef]
- Updated dependencies [c92a311]
- Updated dependencies [1d920bc]
- Updated dependencies [de3542d]
- Updated dependencies [ca5c93a]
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
- Updated dependencies [85abf5d]
- Updated dependencies [08d1f3b]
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
- Updated dependencies [e42f8c9]
- Updated dependencies [28d6608]
- Updated dependencies [ddbbc6c]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [251221a]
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
- Updated dependencies [a1d4bc8]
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
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [d52f8e7]
- Updated dependencies [77da655]
- Updated dependencies [568f98b]
- Updated dependencies [55e4d4e]
- Updated dependencies [a15e8e3]
- Updated dependencies [f740217]
- Updated dependencies [9314f28]
- Updated dependencies [3a64b08]
- Updated dependencies [e0b1fcb]
- Updated dependencies [d892ef9]
- Updated dependencies [bdd0fd3]
- Updated dependencies [1321cd4]
- Updated dependencies [a588ad5]
- Updated dependencies [39bc798]
- Updated dependencies [7a163de]
- Updated dependencies [a26a66b]
  - @weasel-js/prefs@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/react@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 854cd17: The theme's `Selection` type is `AxisChoice`, since "selection" means the selected scene nodes everywhere else in weasel.
  
  `fullSelection`, `enumerateSelections` and `selectionKey` are `fullAxisChoice`, `enumerateAxisChoices` and `axisChoiceKey`.
  
  ```ts
  // before
  const choice: Selection = fullSelection(themeAxes(theme), { mode: 'dark' });
  // after
  const choice: AxisChoice = fullAxisChoice(themeAxes(theme), { mode: 'dark' });
  ```
  
  <!-- entry: breaking api -->
- a236fa9: Theme's DTCG reader and writer are `fromDtcg` and `toDtcg`.
  
  `loadDTCG` parsed a document already in memory and loaded nothing, and the repo spells the acronym `Dtcg`, like `DtcgDocument`. `toDtcg` is in `@weasel-js/theme/engine`.
  
  ```ts
  // before
  const theme = loadDTCG(json); const doc = toDTCG(theme);
  // after
  const theme = fromDtcg(json); const doc = toDtcg(theme);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- b508e1a: `--wzl-button-h` sets the height of every `Button` below the element that sets it, at any size.
  
  An icon-only button stays square at that height, and `measureButton` reads it too. Unset, a button keeps its size's control height.
  
  ```css
  .my-title-bar { --wzl-button-h: 18px; }
  ```
  
  <!-- entry: new api -->
- efe82c4: A disabled control turns gray as well as fading, so it no longer reads like subtle text beside it.
  
  The cue is the new `--wzl-disabled-filter` theme token, `grayscale(1)` by default; a theme can set it to another filter, or to `none` to keep the fade alone. A consumer stylesheet that fades its own control when disabled sets `filter: var(--wzl-disabled-filter)` beside the `opacity` to match.
  
  <!-- entry: api visual -->
- 9b9f025: `@weasel-js/theme/capText.module.css` trims a label's box to run from its cap height down to its baseline.
  
  Compose `.capText` into a control's label (`composes: capText from '@weasel-js/theme/capText.module.css'`), and centering the label centers its capitals, whatever the face's ascent and descent.
  
  <!-- entry: api new -->
- e246e43: A categorical ramp's anchor fills the step its `name` names.
  
  `derive` reports an anchor naming no step of the ramp, or a step an earlier anchor fills, as `invalid`; it then fills a step no anchor names.
  
  <!-- entry: fix behavior -->
- 5e9987f: `@weasel-js/theme/engine` exports `StepScope`, the type `declaredSteps` takes its scope as, so a caller can name it.
  
  <!-- entry: api -->
- 33f8369: `themePrefsSchema`'s tokens start auto at what the theme resolves them to, its axes are always pinned, and each token page is resettable.
  
  A token's `auto` is `{ on: true, value }`, its value split along the axes it differs by; its `default` is that value with no axis set. An axis declares no `auto`.
  
  <!-- entry: behavior -->
- 7ba9d98: `@weasel-js/theme/sizer.module.css` holds a box at the width of the widest of several strings.
  
  It keeps a readout from reflowing as its value changes. Put each candidate in a `sizer` child, set in the same grid cell as the visible value.
  
  ```css
  .readout { display: inline-grid; }
  .readout > * { grid-area: 1 / 1; }
  .sizer { composes: sizer from '@weasel-js/theme/sizer.module.css'; }
  ```
  
  <!-- entry: api -->
- 4f8619b: `axisDependencies`, `bake`, `mergeChain`, and `declaredSteps` read a ramp's or scale's steps as `derive` does.
  
  A `{seeds.name}` in `steps` names the step its seed gives, and a step list `derive` refuses gives no steps. `declaredSteps(entry, definition)` takes the definition the entry belongs to, for its axes and seeds; without it, the axes are the ones the entry's own `by`s name and no seed resolves.
  
  <!-- entry: fix api -->
- 2ab2678: `--wzl-tree-leading-size` and `--wzl-tree-root-leaf-indent`, which `Tree` already read, are override hooks in the token manifest.
  
  <!-- entry: api -->
- ea29790: `applyTheme` and `<ThemeProvider>` warn in development of a selection axis or axis value the theme does not declare.
  
  `{ mdoe: 'dark' }` now warns once per theme and axis. Where one selection is shared across themes on purpose, pass `ignoreUnknownAxes: true` to `applyTheme` (or `<ThemeProvider ignoreUnknownAxes>`), or narrow it first with the new `declaredAxisChoice(theme, selection)`, which `<Lab>` and forge's capture view now do.
  
  <!-- entry: fix api -->

### Patch Changes

- 37ce380: `fromDtcg` refuses a document that is not an object, such as JSON `null`, with the error it gives one with no name.
  
  <!-- entry: fix -->
- 4bda721: Own-key lookups go through registry's `getOwn` and `hasOwnKey` rather than hand-written `Object.hasOwn` checks.
  
  <!-- entry: internal -->
- d5d22cb: `generate` gives every swatch a distinct name, so a generated swatch no longer repeats an anchor's name.
  
  Two anchors that share a name come back as `name` and `name-2`.
  
  <!-- entry: fix -->
- 0177219: Readers of saved shapes take only a plain object where they expect a record, as registry's `isPlainObject` says.
  
  That is scene snapshots and documents, DTCG color values, diagram theme files and compound menu values. A class instance, `Map` or `Date` in their place, which no JSON text can produce, is now refused as a wrong shape instead of read as a record.
  
  <!-- entry: rank=-5 behavior -->
- 81da21a: A token alpha outside 0 to 1 no longer writes an invalid `color-mix()`.
  
  `fromDtcg` and `defineTheme` refuse one, `derive` reports one, and one in a hand-built theme is held to that range.
  
  <!-- entry: fix -->
- c9df176: A lightness ramp anchor naming a step the ramp does not declare is reported as invalid, instead of being ignored.
  
  <!-- entry: fix -->
- 75518d4: `axisDependencies` makes an `away` offset rule depend on the steps of its ramp, as `darker` and `lighter` already did.
  
  <!-- entry: fix -->
- 3aafef6: `defineTheme` and `fromDtcg` throw on an axis whose default is not one of its values.
  
  A DTCG document with no base theme and no `dark` mode defaults to its first mode.
  
  <!-- entry: fix behavior -->
- e441f69: `axisDependencies` lists only the tokens `derive` gives, leaving out ones named `__proto__` or with a character a token name cannot carry.
  
  <!-- entry: fix -->
- 85a0736: `axisDependencies` reports the axes of the entry `derive` keeps for a name two entries produce.
  
  The theme editor then shows the axes such a token really varies on.
  
  <!-- entry: fix -->
- 47af125: An axis name may hold only letters, digits, `-`, and `_`.
  
  `defineTheme` and `fromDtcg` refuse another, and `derive` reports it, since `applyTheme` could not stamp or match it.
  
  <!-- entry: fix behavior -->
- bd11878: `applyTheme` no longer overflows the stack when an axis defaults to a value it does not declare.
  
  <!-- entry: fix -->
- 9331aee: `blendTheme` mixes a bare `0` with a length, such as `0` and `8px`, rather than snapping to one end.
  
  `applyTheme` with `weights` blends the same way.
  
  <!-- entry: fix visual -->
- a722c3d: `parseBoxShadow` throws on a `calc()` length rather than reading it as part of the color.
  
  It also reads `px` and `inset` in any case.
  
  <!-- entry: fix -->
- 3cf6a17: A palette anchor's hue is read around the circle, so `390` or `-330` sorts with `30` under `order: 'hue'` instead of landing at an end.
  
  <!-- entry: fix -->
- 3cf6a17: A categorical ramp anchor with a negative `chroma`, or a `lightness` outside 0 to 1, is reported as invalid.
  
  A negative chroma used to draw the opposite hue.
  
  <!-- entry: fix -->
- 13f859a: A child theme's by-axis pin on a token the child derives no longer takes its other axis values from the parent's pin.
  
  At the values the pin leaves out, the child's own derivation shows.
  
  <!-- entry: fix -->
- 378f057: A theme that defines a semantic or component its parent pins shows its own definition, rather than the parent's pin.
  
  <!-- entry: fix -->
- e8148f6: `colorCount` of a generated list counts the colors `colorAt` wraps over.
  
  A fractional or negative `count` no longer reports colors the list does not have.
  
  <!-- entry: fix -->
- 2165b78: A theme applied inside another clears any token the outer theme declares and it lacks, rather than inheriting it.
  
  <!-- entry: fix visual -->
- 2405236: `emitCss` keeps a token description holding `*/` inside its comment, so the text after it is no longer read as CSS.
  
  <!-- entry: fix -->
- 189f069: A token depending on two axes follows an element setting only one of their `data-wzl-*` attributes, the other at its default.
  
  <!-- entry: fix visual -->
- 5e35297: `fromDtcg` refuses an axis named `theme`, `variant`, or `__proto__`, as `defineTheme` does, rather than loading a theme that never applies.
  
  <!-- entry: fix -->
- dab3f16: `fromDtcg` refuses a token whose `$description` is not a string, naming the token, where emitting the theme's CSS later threw.
  
  <!-- entry: fix -->
- f7d58d1: The generated `themes.ts` keeps a theme, axis value, or `by` branch named `__proto__` as a key.
  
  A selection the build accepted then resolves at runtime too.
  
  <!-- entry: fix -->
- 148d382: A ramp's last step takes the ramp's end lightness exactly, and a full chroma pull lands on its target.
  
  <!-- entry: fix -->
- ae102fe: Equalizing a categorical palette's chroma no longer raises a muted anchor's chroma, so a tan anchor stays tan rather than turning amber.
  
  <!-- entry: fix visual -->
- 613fb76: `generate` reports `feasible: false` when equalizing chroma moves a palette out of its gates.
  
  `derive` reports such a categorical ramp as `infeasible-ramp`.
  
  <!-- entry: fix -->
- 2509807: A font family holding a quote, such as `Joe's Hand`, is written as a quoted, escaped name.
  
  So is any family that is not a plain identifier, such as `3Dumb`, and each reads back as the same family.
  
  <!-- entry: fix -->
- 0aa733f: A theme's offset rule with a fractional `offset` is reported as an invalid rule instead of making derive throw that a step is not defined.
  
  <!-- entry: fix -->
- 2dbf2ba: `generate` returns `count` swatches when given more anchors than that, keeping the first ones.
  
  `derive` reports a categorical ramp with more anchors than steps as `invalid`, and still derives its steps.
  
  <!-- entry: fix -->
- 592ccf8: `generateTokens` refuses themes where one theme or selection lacks a token another has, rather than writing a `themes.ts` that fails to compile.
  
  <!-- entry: fix -->
- 4bbf7c0: `colorAt` keeps only the most recent generated palettes.
  
  A page whose `generate` count or gates keep changing no longer grows its memory without end.
  
  <!-- entry: fix perf -->
- 73423ec: A theme pin or component referencing `{color.brand-500}`, with its type group, derives instead of throwing that the token is not defined.
  
  <!-- entry: fix -->
- bc84e18: `TOKEN_MANIFEST` and the theme prefs schema list the fallback the kit really uses for four override hooks.
  
  They are `--wzl-disclosure-fill`, `--wzl-disclosure-target`, `--wzl-prefs-rail-width`, and `--wzl-prop-row-h`.
  
  <!-- entry: fix -->
- bcf156e: A generated categorical palette never places a hue at 360°, so `order: 'hue'` keeps a red near 0° first rather than last.
  
  <!-- entry: fix -->
- 13de9ee: `readCssNumber` and `resolveCurrentColor` read a value holding a very long run of digits in time linear in its length.
  
  <!-- entry: fix perf -->
- c0963ed: A lightness ramp anchored on white, black, or a gray no longer passes through an unrelated hue on the steps toward its other anchor.
  
  A neutral anchor takes the hue of its nearest chromatic anchor, or the ramp's `hue` when every anchor is neutral.
  
  <!-- entry: fix visual -->
- ae7832a: `derive` reports an axis loaded as `null` or another non-object as `invalid` and derives the rest.
  
  `bake` and `axisDependencies` no longer throw on one.
  
  <!-- entry: fix -->
- e34dfcc: An offset rule `from` a semantic that refers to a component steps along the ramp the component names.
  
  `axisDependencies` lists that ramp's axes for the rule.
  
  <!-- entry: fix -->
- 0315c53: `derive` accepts two `ref` semantics naming each other when a pin replaces one of them, since the final tokens hold no cycle.
  
  <!-- entry: fix -->
- b48a618: A pin with no `scope` of its own keeps the `scope` of the component or rule it pins, as it already kept its `type` and `description`.
  
  <!-- entry: fix -->
- ce0c92a: A `{seeds.name}` inside a pin's or component's list value resolves to the seed, as it does in a semantic's, and an unknown one is reported.
  
  <!-- entry: fix -->
- 8ac733d: `derive` reports a pin or component whose fields have the wrong types, and makes no token of it.
  
  This covers `value`, `type`, `description`, `alpha`, and `scope`, so `emitCss` no longer throws on a bad description. An `alpha` outside 0 to 1, on a pin or a semantic `ref`, is reported too.
  
  <!-- entry: fix -->
- dc784c7: A length token at a bare `0`, such as `--wzl-titlebar-inset`, edits in px in the theme prefs form, so a value set there takes effect.
  
  <!-- entry: fix -->
- aa5bf43: The theme prefs form shows an override hook a theme sets at only some selections as its fallback, as drawn, at the rest.
  
  <!-- entry: fix -->
- 8f1cf20: The theme prefs form shows a token a theme sets at only some selections as the one value the schema gives it, rather than blank at the rest.
  
  <!-- entry: fix -->
- 7fe0b62: Theme token types, ramp steps, axes and modes named like `constructor` or `toString` now read as the theme's own data, never as built-ins.
  
  `derive` colors a lightness ramp step named `toString`; `toDtcg` writes a token type named `constructor` and a mode named `toString` as groups of their own, and its override keys skip an axis named `constructor` a selection leaves out; `fromDtcg` gives a mode named `toString` an empty value when the axes extension leaves it out; `emitCss` scopes another theme's tokens by a default theme's axis named `toString` as by any other axis; and `pick` reads a selection without an axis named `constructor` as holding no value.
  
  <!-- entry: fix -->
- 206f77c: A semantic rule reading a pin or component that `derive` refuses as malformed reads the token left in its place, as the final tokens do.
  
  <!-- entry: fix -->
- e57d7a9: Two different themes applied at once under one name no longer share tokens: each element takes only its own theme's values.
  
  <!-- entry: fix visual -->
- 552d4fc: A theme's semantic `value` rule written as `{seeds.name}` takes the seed's value, as a component or a pin does.
  
  An undeclared seed there is reported as an invalid value.
  
  <!-- entry: fix -->
- 241691a: `emitThemes` writes a valid module for a theme whose axis value holds a quote, a backslash, or a line break.
  
  <!-- entry: fix -->
- 4f8619b: `derive` reports a ramp or scale whose `steps` name one step twice as `invalid`, and makes no tokens of it.
  
  <!-- entry: fix -->
- fb94e87: `httpThemeApi` refuses a theme name the store cannot hold, such as `list`, without sending a request.
  
  `get` throws, and `put` answers `invalid`.
  
  <!-- entry: fix -->
- a06c164: Prefs' CSS values, a blended theme's lengths and plot mark path data write their numbers with `@weasel-js/geom`'s `trimNumber`.
  
  <!-- entry: rank=-5 internal -->
- Updated dependencies [8b96ffe]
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
- Updated dependencies [b6863aa]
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
- Updated dependencies [56784d5]
- Updated dependencies [ec23b4e]
- Updated dependencies [de8f61d]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [85f85ba]
- Updated dependencies [adb1290]
- Updated dependencies [4bda721]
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
- Updated dependencies [4b3a525]
- Updated dependencies [6555ec8]
- Updated dependencies [2909824]
- Updated dependencies [33f8369]
- Updated dependencies [ea5f41b]
- Updated dependencies [6227913]
- Updated dependencies [53f5ea0]
- Updated dependencies [1dfa234]
- Updated dependencies [ae4a042]
- Updated dependencies [ae411f0]
- Updated dependencies [6e3d5ef]
- Updated dependencies [0c073ec]
- Updated dependencies [9e84dfc]
- Updated dependencies [1e031a5]
- Updated dependencies [67b97e4]
- Updated dependencies [0b49560]
- Updated dependencies [7d11dc3]
- Updated dependencies [c43e329]
- Updated dependencies [ac347a7]
- Updated dependencies [7534a19]
- Updated dependencies [a3bb40a]
- Updated dependencies [313dd71]
- Updated dependencies [60ca6e8]
- Updated dependencies [97d6826]
- Updated dependencies [b7b87f4]
- Updated dependencies [a5aa92f]
- Updated dependencies [e37086f]
- Updated dependencies [a25a444]
- Updated dependencies [2d2a16e]
- Updated dependencies [87bd085]
- Updated dependencies [c4f9031]
- Updated dependencies [2ab2678]
- Updated dependencies [6597fc4]
- Updated dependencies [dba7a95]
- Updated dependencies [15e923d]
- Updated dependencies [4c8749c]
- Updated dependencies [08d9309]
- Updated dependencies [07c3852]
- Updated dependencies [93d4fce]
- Updated dependencies [eb8fe62]
- Updated dependencies [7c44ba5]
- Updated dependencies [1eb7bcb]
- Updated dependencies [df2ae04]
- Updated dependencies [14143c7]
- Updated dependencies [a0ad214]
- Updated dependencies [607ab80]
- Updated dependencies [c240900]
- Updated dependencies [0f8da6b]
- Updated dependencies [d5bcd74]
- Updated dependencies [4a102bd]
- Updated dependencies [d4532e3]
- Updated dependencies [c80f586]
- Updated dependencies [ea67ced]
- Updated dependencies [5477214]
- Updated dependencies [cd473d6]
- Updated dependencies [aadb086]
- Updated dependencies [8ff14a0]
- Updated dependencies [af6d87c]
- Updated dependencies [4602a76]
- Updated dependencies [f9cd1ea]
- Updated dependencies [16ce408]
- Updated dependencies [9057ecb]
- Updated dependencies [1c43dbf]
- Updated dependencies [d01d5a2]
- Updated dependencies [594d4ce]
- Updated dependencies [e7bee92]
- Updated dependencies [bef9c67]
- Updated dependencies [2668893]
- Updated dependencies [5512513]
- Updated dependencies [764f27d]
- Updated dependencies [8ff14a0]
- Updated dependencies [2dfa806]
- Updated dependencies [33f8369]
- Updated dependencies [4ef636a]
- Updated dependencies [fb0e6cd]
- Updated dependencies [00ad78a]
- Updated dependencies [ca89da9]
- Updated dependencies [23c35b1]
- Updated dependencies [7e5b389]
- Updated dependencies [2f8f458]
- Updated dependencies [728e0da]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [4d31cf0]
- Updated dependencies [af132bc]
- Updated dependencies [2d57c94]
- Updated dependencies [f004638]
- Updated dependencies [3c27e36]
- Updated dependencies [3c27e36]
- Updated dependencies [ce5d609]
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
- Updated dependencies [a06c164]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [0d977b8]
- Updated dependencies [371b695]
- Updated dependencies [d268d21]
- Updated dependencies [5dd240d]
- Updated dependencies [8b01b26]
- Updated dependencies [2c0f2fe]
- Updated dependencies [12816b7]
- Updated dependencies [6803209]
- Updated dependencies [f857c86]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/prefs@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/react@2.0.0

## 1.19.1

### Patch Changes

- Updated dependencies [1691dec]
- Updated dependencies [b62d643]
- Updated dependencies [8ada2a6]
- Updated dependencies [87bf0a8]
- Updated dependencies [8725f6c]
- Updated dependencies [d5593b2]
- Updated dependencies [1da0762]
- Updated dependencies [9f44d6d]
- Updated dependencies [d11f1df]
- Updated dependencies [8562ebe]
- Updated dependencies [2c3416d]
  - @weasel-js/paint@1.19.1
  - @weasel-js/prefs@1.19.1
  - @weasel-js/react@1.19.1
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- a547bff: An inline Properties row puts its control under the label when the label would leave the control too narrow to use.
  
  A slider wraps when its track would fall below `--wzl-prop-track-min` (64px), keeping its readout beside the track; a number or text field, select, dialog trigger or segmented toggle wraps below `--wzl-prop-field-min` (6ch) or its segments' own width. Rows that fit lay out as before. This covers labkit's `ControlPanel` two to a row and a two-across `PrefsForm`, whose slider slot now holds the same track floor. `--wzl-prop-readout-reserve` sets how much room a slider counts for its readout.
  
  <!-- entry: behavior visual api -->
- 33633eb: `applyTheme` removes `data-wzl-<axis>` attributes the new theme lacks, so the old theme's rules stop matching.
  
  <!-- entry: fix -->
- 8e8a341: A theme name or axis value holding a carriage return or form feed no longer breaks the selector `applyTheme` and the stylesheet write.
  
  <!-- entry: rank=-5 fix -->
- ac2ab9d: `bake` leaves a token named like an `Object.prototype` member, such as `constructor`, out of a selection that does not produce it.
  
  <!-- entry: rank=-5 fix -->
- c089fd1: `blendTheme`, and `applyTheme` with `weights`, give a finite value for extreme lengths and shares instead of `Infinity` or `NaN`. An infinite share takes its whole axis, as a split pref's infinite weight does.
  
  <!-- entry: rank=-5 fix -->
- b7f10eb: A categorical ramp reports a gate of the wrong type as `invalid` rather than throwing or using it as given.
  
  `surface` takes a hex color, `order` `"hue"` or `"farthest"`, and every other gate a finite number.
  
  <!-- entry: fix -->
- 355a332: `readCssNumber`, and so `tokenPx` and `parseBoxShadow`, read a leading `+` or an exponent (`+4px`, `1e1px`) as CSS does.
  
  <!-- entry: rank=-5 fix -->
- ada22ef: `loadDTCG` refuses a `com.weasel.axes` extension it cannot read with an error naming the part at fault, rather than a `TypeError`.
  
  That is an axis without a string `default` and an object of `values`, a `varies` entry that is not a list of axis names, or an override layer that is not an object.
  
  <!-- entry: fix -->
- 1379dff: `generate` draws an empty palette for a count of 0, and a categorical ramp with no steps derives to no tokens, instead of throwing.
  
  <!-- entry: rank=-5 fix -->
- b4f5abf: `expandVars` treats a `var()` named like an `Object.prototype` member as a name the theme lacks, taking the fallback or throwing its usual error.
  
  <!-- entry: rank=-5 fix -->
- 3c2cddd: `parseTokenValue` unwraps a font family only when one quote closes both ends, so it round-trips through `serializeTokenValue` unchanged.
  
  <!-- entry: rank=-5 fix -->
- 263aa62: A theme whose axes loaded malformed derives and bakes with each fault reported, rather than throwing.
  
  An axis with no values enumerates no selections in `enumerateSelections` and `bake`; an axis whose default is not a string is reported and gets no value in a full selection; and an axis named `__proto__` is reported as a name an axis cannot take. `fullSelection` reads only a selection's own entries.
  
  <!-- entry: fix -->
- 9f52075: `derive` reports a semantic rule whose fields have the wrong types as `invalid` rather than throwing.
  
  That covers a `ref` or `from` that is not a name, a non-finite `offset` or `alpha`, an unknown `dir`, and a `contrast` or `check` without a number and a list of names. `axisDependencies`, which the theme editor calls mid-edit, no longer throws for a rule that is not an object.
  
  <!-- entry: fix -->
- aa35a8f: Baking a theme that extends another fills by-axis pins from the parent correctly for names like `constructor` on `Object.prototype`.
  
  <!-- entry: rank=-5 fix -->
- 2c54d23: A theme name or axis value holding U+0000 applies, with U+FFFD in place of the NUL as CSS reads it.
  
  That holds in `applyTheme`, `ThemeProvider` and the selectors theme writes.
  
  <!-- entry: rank=-5 fix -->
- 1167180: A token shown through a partial pin follows its own axes in the generated stylesheet.
  
  `axisDependencies` keeps what a pin replaces among a token's dependencies wherever the pin has no value: a `by` pin that leaves some axis values out, or a pin naming a seed that some selection leaves unset.
  
  <!-- entry: fix -->
- 1b24a9a: `derive` reads a pin by its own name only, so a semantic token named `constructor` can be measured for contrast and offset from.
  
  <!-- entry: rank=-5 fix -->
- db86b0c: `themePrefsSchema` builds for a theme with a token named like an `Object.prototype` member, such as `toString`, rather than throwing.
  
  <!-- entry: rank=-5 fix -->
- fa2b6a2: `themePrefsValues` writes a token leaf outside any group at its own key, not under a key one character short of its name.
  
  <!-- entry: rank=-5 fix -->
- 37e0907: A token named `__proto__` is reported as an `invalid` unsafe name, as other names a token cannot carry are.
  
  <!-- entry: rank=-5 fix -->
- f7e4000: `rampSteps`, `findRampSteps` and the color lists and refs built on them find a ramp by the theme's own ramp names only.
  
  A missing ramp named like an `Object.prototype` member, such as `constructor`, throws that the theme has no such ramp, as any missing ramp does.
  
  <!-- entry: rank=-5 fix -->
- 9334505: An axis can no longer be named `theme` or `variant`: `defineTheme` throws and `derive` reports it as `invalid`.
  
  `applyTheme` stamps `data-wzl-theme` and `data-wzl-variant` itself, so such an axis never applied; give it another name.
  
  <!-- entry: fix -->
- fcd1616: A semantic rule naming an undeclared ramp called like an `Object.prototype` member, such as `toString`, is reported as `invalid`.
  
  <!-- entry: rank=-5 fix -->
- 54b81ce: `applyTheme` leaves out, with a warning, a token value with a `)` or `]` that closes nothing, which the browser would drop as invalid.
  
  <!-- entry: rank=-5 fix -->
- Updated dependencies [65ee9a0]
- Updated dependencies [337b676]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [60b297c]
- Updated dependencies [3065fad]
- Updated dependencies [8c7c11a]
- Updated dependencies [8e09cb6]
- Updated dependencies [c6d9ee5]
- Updated dependencies [56a58c9]
- Updated dependencies [b1309b2]
- Updated dependencies [45373d0]
- Updated dependencies [3e4a895]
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
- Updated dependencies [30c0e8e]
  - @weasel-js/prefs@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0
  - @weasel-js/react@1.19.0

## 1.18.2

### Patch Changes

- 7fff1b9: applyTheme leaves out more token values that would break its stylesheet.
  
  - A value that opens a comment, holds a line break inside a quoted string, or ends in a backslash is now left out with a development warning, like one holding `;`, `{` or `}`. Each of these used to end its declaration or rule early, and a `/*` commented out every theme rule after it.
- 6a72bc3: A fix to which theme values `applyTheme` writes into its shared stylesheet.
  
  - `applyTheme` leaves out a token value that leaves a `(` or `[` open (`var(--x`, `url(a.woff`), and warns once as it does for other values that would break the rule. Before, the open bracket ran on through every later declaration and rule in the sheet, so one bad pin unstyled every theme written after it.
- Updated dependencies [115c920]
- Updated dependencies [0e5661d]
- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [07205dd]
  - @weasel-js/prefs@1.18.2
  - @weasel-js/react@1.18.2
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- Updated dependencies [112f6bb]
- Updated dependencies [4dd9285]
  - @weasel-js/prefs@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/react@1.18.1
  - @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- 26e836e: Fix rounding, token-reading and CSS-escaping bugs in prefs, quantity and theme
  
  - A linear pref unit's shown value now rounds a negative half away from zero, as its formatted text does: `-0.125` at two places shows `−0.13` in the field, not `−0.12`.
  - The `ordinal`, `roman` and `integer` kinds round a half away from zero, as the numbers they show do: `-2.5` reads `−3rd`, not `−2nd`, and typing `-2.5` into an integer field reads as −3.
  - `tokenPx` reads a bare `0` as 0px instead of throwing, so a theme that sets a radius to `0` no longer breaks the HUD's panel drawing.
  - `prefsCss` escapes line breaks in the strings it writes; a string pref that held one used to lose its declaration.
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
- 9b7e5c7: Fixes from an audit of theme, routing and prefs:
  
  - An axis value, a token name or a tool id that matches the name of an `Object.prototype` member (`toString`, `constructor`) now reads as any other name. Before, `fullSelection` kept `{ mode: 'toString' }` and resolved a function as a token's value, `resolveTokens` resolved a token named `constructor` to `Object`, `flattenTokens` reported such a token as a duplicate, `loadDTCG` filled a mode that lacked the token with `Object`, and `useTools` answered `has('toString')` with true.
  - `useColorModePreference` reads the stored choice again when `storageKey` changes. It kept the old key's choice and wrote it into the new slot on the next `setPreference`.
  - `prefsCss` leaves out a held color whose text could end its declaration or its rule, as it already escapes a string or an enum option.
  - `applyTheme` leaves out a token whose value has `;`, `{` or `}` outside a quoted string, or a quote left open, and warns once in development, as `ThemeProvider` warns of an unknown axis value. Such a value, which a theme built from prefs can carry from storage, ended the theme's rule and wrote rules of its own.
  - `prefDisplayBounds` converts a number leaf's `step` into its display unit without rounding, then rounds it up to the smallest step the unit's `precision` shows, so a step always changes the shown value and never moves less than declared: 1 mm shown in whole centimeters steps by 1 cm. A step that rounded to nothing fell back to the declared step in stored units. `resolvePrefUnit` gives `toDisplayExact`, the unrounded conversion, and `precision`.
- Updated dependencies [fe6a382]
- Updated dependencies [26e836e]
- Updated dependencies [b4163e6]
- Updated dependencies [b93c1dd]
- Updated dependencies [d83476e]
- Updated dependencies [9b7e5c7]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
- Updated dependencies [bdb314c]
- Updated dependencies [e3ce292]
  - @weasel-js/paint@1.18.0
  - @weasel-js/prefs@1.18.0
  - @weasel-js/react@1.18.0
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- @weasel-js/paint@1.17.3
  - @weasel-js/prefs@1.17.3
  - @weasel-js/react@1.17.3
  - @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- 019b877: `colorLiteralToCss` writes `hsl`, `hwb`, `lab`, `lch`, `oklab` and `oklch` literals as their own CSS functions (`hsl(210 50% 40%)`), and keeps `color()` for the predefined spaces. Before, it wrote `color(hsl …)` and `color(lab …)`, which CSS rejects. A space CSS has no notation for now gives `null` instead of an invalid `color()`. The writer is exported as `cssColorNotation`, and `loadDTCG` writes DTCG color objects through it.
- 47679f8: `blendTheme` and the prefs color blend mix alpha premultiplied, as CSS `color-mix()` does, so a blend toward `transparent` keeps the other color's hue rather than drifting toward black. Both now go through paint's new `mixRgba` (two colors, in any `ColorInterpolationSpace`) and `mixRgbaWeighted` (any number, by weight). `mixOklab` is `mixRgba` in OKLab and now computes in float precision rather than through 8-bit channels.
- 3c8c5af: `applyTheme` writes `color-scheme` for the selected axis value, as the built stylesheet already did. Before, a runtime theme whose own mode value carried a `scheme` (say a `sepia` mode marked `light`) left native controls in whatever scheme the page around it had.
- cd0738d: `loadDTCG` reads the object forms the DTCG format gives a dimension or duration (`{ "value": 8, "unit": "px" }`) and a color (`{ "colorSpace": "oklch", "components": [0.7, 0.1, 250] }`). A color is written in CSS's own notation for its space, hex for an in-gamut sRGB color, with nothing converted or clamped. Before, each of these resolved to the text `[object Object]`. A value no custom property can hold, such as a composite shadow or typography token, now throws naming the token.
- 8c4bf4d: `toDTCG` writes a theme's own ramps and tint list, under `$extensions["com.weasel.ramps"]` and `$extensions["com.weasel.tints"]`, and `loadDTCG` reads them back. Before, both were dropped on the way out: a theme loaded from its own export lost its ramps, so `colorAt` over a ramp only it declared threw, and its tints fell back to the parent's.
- c7dae1d: A definition's reference written with its type group, such as `{color.surface}`, is now followed when baking, as `resolveTheme` already followed it. Before, the baker took it for a literal: the token was emitted once in `:root` instead of per mode, so in the stylesheet it kept the default mode's value everywhere, and a contrast rule could not see the color behind it.
- c2a7267: `applyTheme` and the stylesheet emitter quote a theme name or axis value inside their attribute selectors, so a name holding a `'` or a `\` styles its elements. Before, the rule came out malformed and the browser dropped it, leaving the subtree on the default theme.
- 26187c9: `defineTheme` and `loadDTCG` refuse a token name holding anything but letters, digits, `-` and `_`, as `derive` already reported it. Before, such a name reached the stylesheet as an invalid custom property (`--wzl-font size: …`), which the browser dropped without a word. This can break a theme that relied on one: rename the token.
- Updated dependencies [32e0dd5]
- Updated dependencies [019b877]
- Updated dependencies [47679f8]
- Updated dependencies [9298f90]
- Updated dependencies [5f8b357]
- Updated dependencies [33c0cbd]
- Updated dependencies [df46c46]
- Updated dependencies [ffacbd8]
  - @weasel-js/paint@1.17.2
  - @weasel-js/prefs@1.17.2
  - @weasel-js/react@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/paint@1.17.1
  - @weasel-js/prefs@1.17.1
  - @weasel-js/react@1.17.1
  - @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- e603f3f: `tokenPx` reads a length with the same parser as the rest of the theme, so `5.px` and an uppercase `PX` unit read as pixels too. The CSS emitter reads a `{token}` reference through the same function `resolveTokens` uses.
- 34da47e: A pin's `scope` now survives `bake` and a `toDTCG` / `loadDTCG` round trip, as it already did `defineTheme`: a theme file that asks for a token's pref to be scoped by an axis gets that scope in `themePrefsSchema`. DTCG output carries it as a `com.weasel.scope` extension.
- 5491ac0: `themePrefsPins` and `themeFromPrefs` keep a split pref's shared value: after a plain value is set and then one mode is given its own, every other mode pins the shared value instead of falling back to the base theme.
- fed446b: `themePrefsSchema` groups a token the manifest does not list the way the manifest groups its siblings, so a theme's own `danger-…` token sits under `status` beside the built-in ones. A token's `scope` is read from every branch of a split definition, not only the first.
- ad2f2a3: `resolveStanceSlots` gives a stance that declares no tint of its own the stance's surface, as the generated CSS does, rather than the base surface. A HUD window with `stance: 'aside'` no longer mixes the raised surface into its border bands where the DOM panel is transparent.
- Updated dependencies [f7dc7c8]
- Updated dependencies [52fd33e]
- Updated dependencies [3a4cc62]
  - @weasel-js/react@1.17.0
  - @weasel-js/paint@1.17.0
  - @weasel-js/prefs@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- @weasel-js/paint@1.16.2
  - @weasel-js/prefs@1.16.2
  - @weasel-js/react@1.16.2
  - @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [25a1ff7]
- Updated dependencies
- Updated dependencies [017246d]
  - @weasel-js/registry@1.16.1
  - @weasel-js/prefs@1.16.1
  - @weasel-js/react@1.16.1
  - @weasel-js/paint@1.16.1

## 1.16.0

### Patch Changes

- 22451fd: Scoped prefs: a pref declares the settings its value is kept separately for, and the store resolves which
  value applies. A **pref** is the declaration; a **value** is one stored value of a pref under a scope, the
  shared `$else` one included; the **current value** is what a read returns under the current selection.
  
  **Breaking: `PrefScope` changed meaning.** It used to be `{ shown, enabled }`, a node's status under its
  parents' conditions. That is now `PrefStatus`, and `PrefScope` is the stored shape of a scoped value,
  `{ $by, $in, $else }`, which was `PrefLocus`. The status family is renamed with no aliases: `PREF_SCOPE` is
  `PREF_STATUS`, `prefScopeAt` is `prefStatusAt`, `prefScopeIn` is `prefStatusIn`, `prefScopeUnder` is
  `prefStatusUnder`, `PrefScopeAtOptions` is `PrefStatusAtOptions`, and `PrefOwner`'s `scope` field is
  `status`. The locus family is renamed the same way: `isPrefLocus` is `isPrefScope`, `prefLocusMember` is
  `prefScopeValue`, `prefLocusSelectors` is `prefScopeSelectors`, a store's `locus(path)` and `loci()` are
  `scope(path)` and `scopes()`, `usePrefsValues`' `loci` and `PrefsForm`'s `loci` prop are `scopes`, and
  `PrefsCssSource.locus` and theme's `ThemePrefsSource.locus` are `scope`, and `themePrefsValues` returns
  `scopes` where it returned `loci`.
  
  **Breaking: `splitBy` is gone, and so is reader-driven splitting.** A pref lists its selectors in
  `scopes: [{ selector, overrides? }]` (`PrefScopeSpec`), outermost first, or with labkit's
  `.per(selector, overrides?)`. Scopes are design-time only (decided 2026-11-01): the store's `split` and
  `join`, `usePrefsValues`' `split` and `join`, and `PrefsForm`'s `onSplit` and `onJoin` with their Split
  and Join buttons are gone. A scoped pref with nothing stored holds one empty scope per selector, so its
  first write keeps the current option's own value, where a `splitBy` pref wrote one value for every
  option until a reader split it.
  
  A stored value whose shape the declaration does not match still reads: a plain value reads as the
  shared value; a value split by a selector the declaration scopes at that level reads as that scope; a
  value split by any other selector reads as it always did. The first write to it rebuilds it in the
  declared shape, with what it reads under the current selection as the shared value, so only the value
  written changes.
  
  **Breaking: `defaultLocus` is `defaultScope`**, read only on a pref that declares scopes.
  
  **Theme token prefs are scoped by what their values differ along.** A token's scopes are the axes its CSS
  differs along anywhere, each open, in axis order; a token that differs along none is one plain value. So
  editing `surface` in dark changes dark only, a control height changes the current density only, and a font
  family changes everywhere. A pin may give `scope: ['mode']` to add an axis its value does not differ along
  yet. A token's default is its CSS folded along those axes, in `defaultScope`. Theme values stored when every
  token was split by every axis read as before under the rule above: a split along an axis the token still
  scopes reads as that scope, a plain value as the shared value, and a split along an axis it no longer
  scopes as before until the first write flattens it.
  
  **Breaking for stored values:** a scoped value's own values are keyed `$in`, not `$of`. A value stored as
  `{ $by, $of }` is read as `$in` by `recordValue`, which every store read and write starts from, so an old
  record reads correctly and the next write to it stores `$in`.
  
  - **Closed and open.** A selector given `overrides` is closed: only the options it names keep a value of
    their own, and every other option shares one, stored under `PREF_ELSE` (`$else`). `overrides`
    (`PrefOverrides`) is option names, or option → proposed value. A named option reads its own value once
    written; before that, its proposed value if it has one, else the shared value (decided 2026-11-01: a
    developer adding a proposed value moves what an unwritten option reads, on purpose). A selector given no
    `overrides` is open: an option reads its own value once one is written for it, and the shared value
    until then. With no option named, a selector reads and writes the shared value; whatever reaches no value
    reads `default`.
  - **Nesting.** Selectors nest in declaration order. An option's own value ends the descent, and a write
    replaces it, unless it is already split by the next selector in (as a nested `defaultScope` holds it);
    only the shared value holds the next selector in otherwise.
  - **Admitted selectors.** A schema's root lists `admits: [...]` (labkit: `f.schema(…).admits(...)`), the
    selectors its prefs may name that are no pref of it, whose option the app names through the same
    `PrefSelection` it already uses. `store.get(path, { at })` is new beside `{ weights }`. A selector that is
    neither a pref nor admitted is a `checkPrefSplits` problem: `selector "docment" is not admitted by this
    schema (it admits: document, layout)`. `prefsCss` writes no attribute blocks for an admitted selector.
  - **Changing a closed list in code** needs nothing done: a stored value of an option no longer named is
    ignored on read and dropped on the pref's next write.
  - New helpers: `prefScopesOf(pref)`, `prefOverridesOf(pref, selector)`, `prefOverrideOptions(overrides)`,
    `prefScopedDefault(pref)` and `prefScopeOptionValue(scope, option, absent, overridesOf?)`.
  - Where a scoped value is stored (with a document, or in the reader's store keyed by document) is not
    decided here; resolution assumes neither.
  
  `PrefsForm` draws a closed selector as one row per option it names and one row for the shared value,
  called `othersLabel` (default `Others`).
  
  <!-- bump-approved: minor: maintainer — 1.16.0 release requested 2026-11-02 -->
- Updated dependencies [22451fd]
- Updated dependencies [63056ee]
  - @weasel-js/prefs@1.16.0
  - @weasel-js/paint@1.16.0
  - @weasel-js/react@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- 507f539: paint exports `relativeLuminance` and `luminanceContrast`, the WCAG luminance and ratio `contrastRatio` is built on; core re-exports both. theme's `luminance`/`contrast`, its test helpers, ui's painted-contrast helpers and forge's pixel contrast readout now use them.
  
  Color strings that theme's `withAlpha`/`atAlpha`, ui's `TokenPanel` hex conversion and diagram-formats' DOT and Mermaid writers read are parsed by paint's `parseColor`. The `TokenPanel` color input now converts float and percent `rgb()` channels, named colors and `hsl()` without a browser, and diagram-formats writes percent `rgb()` channels as hex instead of passing them through. diagram-formats now depends on `@weasel-js/paint`.
  
  labkit's loupe and ui's `Timeline` ruler and lane graph measure their element with core's `useElementSize`.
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
- Updated dependencies [507f539]
- Updated dependencies [f1906a8]
- Updated dependencies [e804540]
- Updated dependencies [6544399]
  - @weasel-js/paint@1.15.2
  - @weasel-js/react@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/prefs@1.15.2

## 1.15.1

### Patch Changes

- 156bcd0: The palette generator works out each hue's peak lightness the first time it is asked for, rather than all 360 when the module loads, so importing `@weasel-js/theme` no longer costs 14–27 ms up front.
- Updated dependencies [b6a97f4]
  - @weasel-js/prefs@1.15.1
  - @weasel-js/paint@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- f2e728e: A vertical `Bar`, and a `Bar` along a shape, now draw each field the way a horizontal bar does, instead of opening
  every field but an action from a dropdown. Only a group that opens, a text area, and a field made of other fields
  still drop down. In a vertical bar a field's parts stack and stay upright: a box sits under its name, a switch or a
  checkbox above its words, a segmented control runs top to bottom, and a slider stands on end. `ToggleBar` takes an
  `orientation`, and every segmented row follows the new `OrientationContext` when it sets none. `BarLayout` no longer
  takes `row`.
  
  Every control on a bar now stands at one height, so boxes, selects, segments, dropdown buttons and action buttons
  line up; action buttons are 24px square rather than 32px, and show a pointer. A bar's label is set like a field
  label, in capitals, one weight heavier. A flat segmented control draws the same border a text box does, and the
  default `--wzl-field-border` is a little stronger.
- @weasel-js/paint@1.15.0
  - @weasel-js/prefs@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [dc5a786]
- Updated dependencies [4bba14d]
  - @weasel-js/prefs@1.14.2
  - @weasel-js/registry@1.14.2
  - @weasel-js/paint@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/paint@1.14.1
  - @weasel-js/prefs@1.14.1
  - @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- eb43052: `themePrefsReferences(schema)` (on `@weasel-js/theme/prefs`) reads a token's CSS as a reference to another
  custom property where the whole value is one `var()`, and names the leaf of a theme prefs schema that edits it.
  Adds API.
- 348a400: `themePrefsSchema` names a token's leaf without its group's prefix, since the leaf sits on that group's page: `button-pressed-surface` reads `pressed-surface` on the Button page, and `gray-50` reads `50`. The whole token name is the leaf's tag, so a settings filter still finds it, and the leaf's path is unchanged.
- 775b724: Folds several duplicated pieces of weasel-ui into one definition each. `SwatchGrid` and `CommandPalette` change behavior or look as noted below; the rest look and behave as before.
  
  - The transparency checker under swatches, wells, and gradient stops is one background layer, built in `components/checker.module.css`; the `--wzl-checker-a` token's description points there instead of spelling out the gradient to paste.
  - `solidColorOf` decides "solid" with `@weasel-js/paint`'s `isSolidPaint`, and `PaintInput`, `PropertyReadout`, and `paintPreviewCss` read a solid paint's color through it.
  - Adds `SegmentedSize`, `SegmentedVariant`, and `SEGMENTED_VARIANT_ICONS`, shared by `ToggleBar`, `ButtonBar`, and `OptionsBar`. Each bar's own size and variant types and its `*_VARIANT_ICONS` map are now aliases of these.
  - `SwatchGrid` moves focus with the kit's grid roving rule: Left and Right now wrap and follow right-to-left layout, and Down from a full row lands on the last swatch of a shorter row below it.
  - `CommandPalette` draws each shortcut with `ShortcutKeys`, so its keycaps are lettered in the UI font at normal weight, as every other list of actions shows them.
  - `Slider` and `RangeSlider` share one stylesheet for the invisible hit area past the track and each thumb.
  - `Button` passes `id` and any `data-*` attribute through to its `<button>`.
- 461b6e1: New `--wzl-workspace` theme token: the whole workspace background as one layer, `--wzl-workspace-surface` struck with diagonal bands of `--wzl-workspace-line`. Use it as an element's `background`. The asset editor's preview stage now paints from it. `--wzl-workspace-surface` is now `--wzl-surface-raised` with its tint taken out (`#272727` dark, `#e7e7e7` light) rather than `--wzl-surface-sunken`, so every workspace drawn from it is lighter than before.
  
  A theme token whose value writes a `var(--wzl-…)` inside it is now redeclared in every mode block when that token varies by mode, the same as a `{token}` reference, so the value resolves against the mode of the element it is used on.
- Updated dependencies [e1bbdcd]
- Updated dependencies [b142892]
- Updated dependencies [b0a55a6]
- Updated dependencies [a370edb]
- Updated dependencies [9a3626f]
- Updated dependencies [28f476b]
- Updated dependencies [ffdbbcf]
- Updated dependencies [ee97c81]
- Updated dependencies [8ddaf05]
- Updated dependencies [78213f7]
  - @weasel-js/paint@1.14.0
  - @weasel-js/prefs@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- 42d4c13: A Button's glyph size is a theme hook, `--wzl-button-icon-size`. Unset, it stays 12px in a small Button and 14px otherwise.
- 6bb74c2: **Breaking.** Four props now decide how a component looks, and each is a hint the component draws from as it sees fit: `stance` (the angle it comes from), `grade` (how serious), `emphasis` (how loud), and `tint` (an exact color). They replace a prop that meant two things and four spellings of severity. Color resolves as tint, then grade, then stance; emphasis sets how loudly it shows. Stance and emphasis pass to everything inside a surface; grade and tint do not, so a `danger` dialog's Cancel button stays plain.
  
  | Was | Now |
  |---|---|
  | `status="accent"` / `"muted"` / `"neutral"` | `emphasis="high"` / `"low"` / nothing |
  | `status="success"`, `"warn"`, `"danger"`, `"info"` | `grade="…"` |
  | Badge `status="custom"` with `--badge-edge` | `tint={…}` |
  | `tone={…}` (palette index or color), KeyDiagram's per-key `tone` | `tint={…}` |
  | `stance="scope"` | `stance="clarify"` |
  | `stance="danger"` / `"notice"` / `"important"` | `grade="danger"` / `grade="warn"` / `emphasis="high"` |
  | Button `variant="primary"` / `"secondary"` | `stance="confirm"` / the default `variant="solid"` |
  | Toast `tone: 'warning' \| 'error'`, `toast.warning`, `toast.error` | `grade: 'warn' \| 'danger'`, `toast.warn`, `toast.danger` |
  | labkit Toolbar `variant="danger"` | `grade="danger"` |
  
  New stances are `confirm` and `cancel`. `useStance`, `StanceProps` and the `@weasel-js/ui/stance` subpath are gone; use `useAppearance`, `AppearanceProps` and `@weasel-js/ui/appearance`. `BadgeStatus`, `CodeStatus`, `ButtonStatus`, `DetailRowStatus` and `ToastTone` are deleted; `Grade`, `Emphasis` and `Stance` are exported in their place, and `DetailRow`, labkit `Readout` and Toast take `grade`. `BADGE_STATUS_ICONS` is now `GRADE_ICONS` and `EMPHASIS_ICONS`, exported from `@weasel-js/ui` and `@weasel-js/ui/appearance`, and the status glyphs are `gradeSuccess`, `emphasisHigh` and `emphasisLow`.
  
  In `@weasel-js/theme`: `GRADES`, `GRADE_TOKENS`, `EMPHASES`, `EMPHASIS_FG`, `EMPHASIS_SLOTS` and `GRADE_SLOTS` join `STANCES`. `TONE_REF` is `TINT_REF` (`{ ref: 'tint' }`), the theme's tone list is its tint list (`ThemeProvider tints`, `useTints`, a theme's `"tints"`), and hud's `tones` option is `tints`. Stance tokens are renamed: `--wzl-stance-scope-*` → `--wzl-stance-clarify-*`, `--wzl-stance-<s>-tone(-mix)` → `-tint(-mix)`, `--wzl-panel-tone-mix` → `--wzl-panel-tint-mix`, `--wzl-button-primary-*` → `--wzl-button-confirm-*`; the danger, notice and important stance tokens are removed. A new `--wzl-info` token colors the info grade, so info badges and toasts take it, where info toasts used the accent before. Badge's `warn` now uses `--wzl-warning` rather than its own amber.
  
  <!-- bump-approved: minor: maintainer — 1.13.0-rc release requested 2026-10-24 -->
- 7e7549c: A group now selects as one item:
  
  - A press on a group's member selects the group, and so does a right-click, whose menu is the group's own. A drag from a member moves the group.
  - A double-click on a member enters the group, drawn with a dashed frame; a press then selects among its members, and a further double-click goes one level deeper. Escape leaves one level. Both work under any tool. While a group is entered only what is inside it can be pressed, marqueed, lassoed or selected with Select All. Under the select tool a press outside the entered group's box, with or without modifiers, leaves every group that box is outside of and selects nothing; that leave is its own binding, `group.leave.press`, which `bindingOverrides` can rebind or remove. Under a drawing tool the press draws, and what is drawn or pasted lands in the entered group: core now sources the `insertInto` dep from it, under any source registered after it, and `sceneToAdapter`'s new `pasteInto` option says where a paste lands. A double-click on a member that is not a group still reaches text and path editing, and an open mode takes Escape before the group does.
  - Cmd-click (Ctrl on Windows and Linux) selects the node under the pointer past every group. It no longer extends the selection: Shift-click does that, and Cmd-Shift-click adds the node under the pointer past every group.
  - The entered group is session state beside the selection: undo does not move it. `<SceneCanvas>` publishes it as the optional `enteredGroup` dep, and an absent dep means no group is entered. `<SceneCanvas enteredGroup>` takes an `EnteredGroupApi` made with `useEnteredGroup(scene)`, as `selection` is passed, for an app that reads or drives it; without it the canvas keeps its own. `leaveAll()` leaves every level at once.
  - `createEnteredGroupScope({ entered, scene })` returns a `NodeScope` (from `@weasel-js/modes`, which `ScopingDim` now extends) for the entered group, everything outside it dimmed to `OUT_OF_SCOPE_ALPHA`. Compose its `alphaFor` into `<SceneCanvas alphaFor>` and pass it in `redrawOn` to dim what is outside the group.
  - The entered-group frame takes its color from the `--wzl-entered-group` override hook on the canvas or any element above it, and repaints when a theme, mode or class attribute changes there or the system color scheme flips.
  - A contribution's dep source may read the source it displaces: `ContributionDeps` entries take the `below` argument `DepSource` does. The symmetry contribution's `insertInto` falls through to it when no symmetry group is active.
  - `workspaceTintLayer` takes a `fallback` tint, shown when the mode has none.
  
  Breaking: isolation mode is gone. `ISOLATION` is no longer exported from `@weasel-js/modes` and `DEFAULT_MODES` no longer holds it, and `<SceneCanvas isolatedGroup>` is removed: the entered group is the one way of working inside a group. In WeaselDraw a double-click on a group's member now enters the group, dims everything outside it, tints the workspace, and names the group in the breadcrumb. Edits made inside it are each their own undo step, where isolation by default collected them into one entry on leaving, and path and text editing open inside the group without leaving it.
- a0bc69f: `Subpanel` takes a `motif`, as `PropertyGroup` does, along with `leading` and `actions`. Its own look is now the `divider()` motif, and its rows sit in a body element inside the frame. A `<MotifFrame>` has a `kind`, `'group'` or `'subpanel'`, and `<DefaultMotif>` names a default for each: `<DefaultMotif group={titlebar()}>` titles a desktop theme's groups without turning its subpanels into windows.
  
  Breaking: `<DefaultMotif motif={…}>` is now `<DefaultMotif group={…}>`, and the `.subpanelTitle` class is gone.
- Updated dependencies [7c1134c]
- Updated dependencies [f1c1528]
- Updated dependencies [3eaceb1]
- Updated dependencies [aba2016]
  - @weasel-js/prefs@1.13.0
  - @weasel-js/paint@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- 6bb74c2: **Breaking.** Four props now decide how a component looks, and each is a hint the component draws from as it sees fit: `stance` (the angle it comes from), `grade` (how serious), `emphasis` (how loud), and `tint` (an exact color). They replace a prop that meant two things and four spellings of severity. Color resolves as tint, then grade, then stance; emphasis sets how loudly it shows. Stance and emphasis pass to everything inside a surface; grade and tint do not, so a `danger` dialog's Cancel button stays plain.
  
  | Was | Now |
  |---|---|
  | `status="accent"` / `"muted"` / `"neutral"` | `emphasis="high"` / `"low"` / nothing |
  | `status="success"`, `"warn"`, `"danger"`, `"info"` | `grade="…"` |
  | Badge `status="custom"` with `--badge-edge` | `tint={…}` |
  | `tone={…}` (palette index or color), KeyDiagram's per-key `tone` | `tint={…}` |
  | `stance="scope"` | `stance="clarify"` |
  | `stance="danger"` / `"notice"` / `"important"` | `grade="danger"` / `grade="warn"` / `emphasis="high"` |
  | Button `variant="primary"` / `"secondary"` | `stance="confirm"` / the default `variant="solid"` |
  | Toast `tone: 'warning' \| 'error'`, `toast.warning`, `toast.error` | `grade: 'warn' \| 'danger'`, `toast.warn`, `toast.danger` |
  | labkit Toolbar `variant="danger"` | `grade="danger"` |
  
  New stances are `confirm` and `cancel`. `useStance`, `StanceProps` and the `@weasel-js/ui/stance` subpath are gone; use `useAppearance`, `AppearanceProps` and `@weasel-js/ui/appearance`. `BadgeStatus`, `CodeStatus`, `ButtonStatus`, `DetailRowStatus` and `ToastTone` are deleted; `Grade`, `Emphasis` and `Stance` are exported in their place, and `DetailRow`, labkit `Readout` and Toast take `grade`. `BADGE_STATUS_ICONS` is now `GRADE_ICONS` and `EMPHASIS_ICONS`, exported from `@weasel-js/ui` and `@weasel-js/ui/appearance`, and the status glyphs are `gradeSuccess`, `emphasisHigh` and `emphasisLow`.
  
  In `@weasel-js/theme`: `GRADES`, `GRADE_TOKENS`, `EMPHASES`, `EMPHASIS_FG`, `EMPHASIS_SLOTS` and `GRADE_SLOTS` join `STANCES`. `TONE_REF` is `TINT_REF` (`{ ref: 'tint' }`), the theme's tone list is its tint list (`ThemeProvider tints`, `useTints`, a theme's `"tints"`), and hud's `tones` option is `tints`. Stance tokens are renamed: `--wzl-stance-scope-*` → `--wzl-stance-clarify-*`, `--wzl-stance-<s>-tone(-mix)` → `-tint(-mix)`, `--wzl-panel-tone-mix` → `--wzl-panel-tint-mix`, `--wzl-button-primary-*` → `--wzl-button-confirm-*`; the danger, notice and important stance tokens are removed. A new `--wzl-info` token colors the info grade, so info badges and toasts take it, where info toasts used the accent before. Badge's `warn` now uses `--wzl-warning` rather than its own amber.
  
  <!-- bump-approved: minor: maintainer — 1.13.0-rc release requested 2026-10-24 -->
- 7e7549c: A group now selects as one item:
  
  - A press on a group's member selects the group, and so does a right-click, whose menu is the group's own. A drag from a member moves the group.
  - A double-click on a member enters the group, drawn with a dashed frame; a press then selects among its members, and a further double-click goes one level deeper. Escape leaves one level. Both work under any tool. While a group is entered only what is inside it can be pressed, marqueed, lassoed or selected with Select All. Under the select tool a press outside the entered group's box, with or without modifiers, leaves every group that box is outside of and selects nothing; that leave is its own binding, `group.leave.press`, which `bindingOverrides` can rebind or remove. Under a drawing tool the press draws, and what is drawn or pasted lands in the entered group: core now sources the `insertInto` dep from it, under any source registered after it, and `sceneToAdapter`'s new `pasteInto` option says where a paste lands. A double-click on a member that is not a group still reaches text and path editing, and an open mode takes Escape before the group does.
  - Cmd-click (Ctrl on Windows and Linux) selects the node under the pointer past every group. It no longer extends the selection: Shift-click does that, and Cmd-Shift-click adds the node under the pointer past every group.
  - The entered group is session state beside the selection: undo does not move it. `<SceneCanvas>` publishes it as the optional `enteredGroup` dep, and an absent dep means no group is entered. `<SceneCanvas enteredGroup>` takes an `EnteredGroupApi` made with `useEnteredGroup(scene)`, as `selection` is passed, for an app that reads or drives it; without it the canvas keeps its own. `leaveAll()` leaves every level at once.
  - `createEnteredGroupScope({ entered, scene })` returns a `NodeScope` (from `@weasel-js/modes`, which `ScopingDim` now extends) for the entered group, everything outside it dimmed to `OUT_OF_SCOPE_ALPHA`. Compose its `alphaFor` into `<SceneCanvas alphaFor>` and pass it in `redrawOn` to dim what is outside the group.
  - The entered-group frame takes its color from the `--wzl-entered-group` override hook on the canvas or any element above it, and repaints when a theme, mode or class attribute changes there or the system color scheme flips.
  - A contribution's dep source may read the source it displaces: `ContributionDeps` entries take the `below` argument `DepSource` does. The symmetry contribution's `insertInto` falls through to it when no symmetry group is active.
  - `workspaceTintLayer` takes a `fallback` tint, shown when the mode has none.
  
  Breaking: isolation mode is gone. `ISOLATION` is no longer exported from `@weasel-js/modes` and `DEFAULT_MODES` no longer holds it, and `<SceneCanvas isolatedGroup>` is removed: the entered group is the one way of working inside a group. In WeaselDraw a double-click on a group's member now enters the group, dims everything outside it, tints the workspace, and names the group in the breadcrumb. Edits made inside it are each their own undo step, where isolation by default collected them into one entry on leaving, and path and text editing open inside the group without leaving it.
- a0bc69f: `Subpanel` takes a `motif`, as `PropertyGroup` does, along with `leading` and `actions`. Its own look is now the `divider()` motif, and its rows sit in a body element inside the frame. A `<MotifFrame>` has a `kind`, `'group'` or `'subpanel'`, and `<DefaultMotif>` names a default for each: `<DefaultMotif group={titlebar()}>` titles a desktop theme's groups without turning its subpanels into windows.
  
  Breaking: `<DefaultMotif motif={…}>` is now `<DefaultMotif group={…}>`, and the `.subpanelTitle` class is gone.
- Updated dependencies [3eaceb1]
- Updated dependencies [aba2016]
  - @weasel-js/prefs@1.13.0-rc.0
  - @weasel-js/paint@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- 1a72259: New `useColorHex()` in `@weasel-js/theme/react`: turns a `ColorSource` into a hex color under the theme, tones and palette in force, for paint that a canvas draws without the cascade. `useColorCss` answers a theme token as `var(--wzl-…)`, which a scene's paint cannot read; this answers the token's value in the mode in force, so a scene drawn with `{ ref: 'workspace-surface' }` follows a light/dark switch. Additive.
- Updated dependencies [b571ad6]
- Updated dependencies [400b393]
- Updated dependencies [40d87f7]
- Updated dependencies [78f29de]
- Updated dependencies [2c52cc5]
- Updated dependencies [3bf5edb]
  - @weasel-js/paint@1.12.0
  - @weasel-js/prefs@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- 44cf2c5: The devtools panel fits a narrow container: below 480 px wide its tabs wrap and the Scene and
  Registry tabs stack their list above the detail. Its header keeps the canvas picker at the left and
  the version at the right, a selected tree row is marked in the accent color, and the node detail's
  values line up.
  
  A `<SceneCanvas>` with no `aria-label` or id of its own is listed in devtools by the `aria-label` of
  its nearest labeled ancestor. labkit's `TrialSceneCanvas` labels its canvas with the trial's title.
  `Tree` reads the new `--wzl-tree-selected` hook for a selected row's background.
- 23dbaff: A row's label and its value now share one size on every params surface — `PropertyPanel`,
  `Prefs`, `SelectionPanel`, `DetailList` and labkit's `ControlPanel`. It comes from a new hook,
  `--wzl-params-text-size`, which defaults to `--wzl-font-size-sm` and so still moves with density
  and theme; set it on any ancestor and labels and values follow together. Visible change: text and
  number field values, radio and menu choices, and `DetailList` values shrink from the body size to
  the label size, and `SelectionPanel`'s labels take the cased label recipe the other surfaces use.
  
  Fields, selects, radios, segmented bars and buttons read a second hook, `--wzl-field-font-size`,
  before their own size; a params row sets it. A mark smaller than its value on purpose — a unit, a
  stepper glyph, an input adornment, a hint — carries `data-wzl-subordinate`.
- Updated dependencies [e30f4df]
- Updated dependencies [8cd81e7]
- Updated dependencies [433540d]
  - @weasel-js/prefs@1.11.1
  - @weasel-js/paint@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 4a44657: The WebGL context menu reads its shadow as the DOM panel does, `var(--wzl-bevel-raised, 0 8px 24px var(--wzl-shadow))`, so a theme's bevel reaches it: outer layers draw beneath the panel, `inset` layers over its face inside the border. Inset layers draw hard-edged whatever their blur. `boxShadowCommands` in hud draws any `box-shadow` list around a rounded box.
  
  theme adds `expandVars`, which substitutes the `var()` references a resolved theme's values can still hold, fallbacks included, and `parseBoxShadow`, which reads a `box-shadow` value into its layers.
- d86f89e: Fixes for gaps found moving an app's controls onto labkit's `ControlPanel` and `f`.
  
  - `ThemeProvider` takes `selection={{ mode: 'auto' }}` and follows the OS setting, live. Any other axis value the theme lacks still falls back to the axis default, now with a warning in development.
  - `ControlPanel` and `ControlMatrix` set their own text color, the theme's `--wzl-fg`, so a light page no longer puts dark text on a dark panel.
  - An `f.action`'s run is told the drawing panel's `config` and `setConfig` beside its `path` (`ConfigActionContext`).
  - `ControlPanel` takes `changed`, the same set of paths `PrefsForm` takes, and marks those rows as changed. `PropertyField` and `DialogRow` take `changed` as `PropertyRow` does.
  - Breaking: auto is opt-in. A leaf's label toggles auto only when the leaf says `.auto()` (with or without a resolver) or `.initial(auto)`. `.manual()` is gone; a leaf that never says auto is always pinned.
  - A renderer's context carries `values`, the whole config or form values, and `changed` for its row, in `ControlPanel` and `PrefsForm` alike. `PrefControl` takes `values` to pass on.
  - `ControlMatrix`: a row's `summary` says what its cells show, falling back to the leaf's `.dialog` summary; `inherit={false}` makes a plain grid with no fallback column, and `auto` is optional.
  - `ListEditor` reorders with `reorder`: a handle to drag on each entry, and Alt+Up / Alt+Down anywhere in one. `newEntry` takes a list of `{ label, make }` kinds, which makes the add button a menu.
  - `EasingPicker` takes `label`, `false` for none, and draws none of its own inside a `PropertyRow`, taking the row's label as its menu's name.
  - In a paired grid, a row a renderer draws and a group drawn `as('bar')` take the whole width.
- Updated dependencies [304f53a]
- Updated dependencies [65be8d3]
- Updated dependencies [10b67bb]
- Updated dependencies [4da5998]
- Updated dependencies [63b310c]
- Updated dependencies [628c62d]
- Updated dependencies [797bf34]
- Updated dependencies [2f51085]
- Updated dependencies [c6d61e0]
- Updated dependencies [974682d]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [798e9b0]
- Updated dependencies [c4e499e]
- Updated dependencies [5ebf7e7]
- Updated dependencies [d705830]
  - @weasel-js/registry@1.11.0
  - @weasel-js/prefs@1.11.0
  - @weasel-js/paint@1.11.0

## 1.10.1

### Patch Changes

- 88b8840: `colorSourceCss` writes a palette entry or a function source that only names a theme color as that color's custom property, so it follows a mode change through the cascade with no `<ThemeProvider>`. It used to write the literal the name resolved to. This changes the string returned for such a source, from a hex color to `var(--wzl-…)`. A function that reads a color through `resolve` to compute its own is still written as the literal it resolves to.
  
  Additive: a `CurveLayer`'s render context carries `colorCss`, which writes a `ColorSource` as CSS under the theme, tones, and palette in force. A custom layer no longer needs a component of its own to call `useColorCss`.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- c56fc4a: A theme as a prefs schema, on a new `@weasel-js/theme/prefs` entry. `themePrefsSchema(theme)` holds an `enum` for each axis under `axis` and a leaf for every token and override hook at `<group>.<token>`: a `color`, a `number` in the token's unit, or a `string` of CSS text. Each leaf may be split by every axis, and its default is what the theme resolves to, split along the axes the token differs by. `themePrefsPins(store)` reads the leaves that were set back as `pins`, a split value in `{ by, … }` form; `themeFromPrefs(store, base)` is `base` with those pins; `themePrefsSelection(store)` is the selection the axes are set to; and `themePrefsValues(store, base)` gives a form its values with each unset leaf read from the pinned theme. `@weasel-js/theme` now depends on `@weasel-js/prefs`, which only that entry loads.
  
  `blendTheme(theme, weights, selection?)` resolves a theme partway between values of its axes: it resolves each weighted selection and mixes what every token resolved to, a color in OKLCH and a number with one unit linearly. `applyTheme` takes `{ weights }` as a fourth argument and holds that blend.
- Updated dependencies [b6e04e2]
- Updated dependencies [886380f]
- Updated dependencies [10449af]
- Updated dependencies [e05a5f9]
- Updated dependencies [d30823f]
- Updated dependencies [0be7a53]
- Updated dependencies [365eae0]
  - @weasel-js/prefs@1.10.1
  - @weasel-js/paint@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 7d16908: Fixes: `generate` reported a palette whose every swatch is an anchor as `feasible` without measuring any gate. It measures the anchors against the hue floor, contrast, surface distance, and pairwise distance, as it does when at least one swatch is free.
  
  Breaking: a categorical ramp with every step pinned can now raise `infeasible-ramp` where it raised nothing before.
- 4244046: Adds API: override hooks a theme can pin to draw its edges in relief, where the token set had no way to say it. `--wzl-bevel-raised` is the box shadow of a raised face (a primary or secondary `Button`, a `PropertyPanel`), `--wzl-bevel-pressed` that of a button held or kept down, and `--wzl-bevel-sunken` that of a field's frame, whose border and focus shadow take `--wzl-field-border` and `--wzl-field-focus-shadow`. A `Button`'s glass gives way to a flat face through `--wzl-button-surface`, `--wzl-button-pressed-surface`, `--wzl-button-primary-surface`, `--wzl-button-primary-pressed-surface`, `--wzl-button-primary-fg`, `--wzl-button-primary-bevel`, `--wzl-button-radius`, `--wzl-button-gloss`, and `--wzl-button-text-shadow`.
  
  Each is read with the look it replaces as its fallback, so nothing changes until one is set, and each is listed in `TOKEN_MANIFEST` with `hook: true`. A theme built with `defineTheme` pins them like any token; a container below it still overrides the pin. Which controls read a bevel was decided on an agent's judgment: the button, the field frame, and the panel, and no other control yet.
- 88e3c8e: A theme's bevel hooks reach the rest of the controls. `--wzl-bevel-sunken` is the shadow of a slider's track, a native range's track, a segmented control's track, and each cell of a `flat` one. `--wzl-bevel-raised` is the shadow of a slider's thumb, the chosen segment of a segmented control, and the strip a `ToolPalette`, an `ActionBar`, a `ToolOptionsBar`, or a framed `Bar` draws; a tab takes it on every edge but the one its panel is on. `--wzl-bevel-pressed` is the shadow of a `ToolButton` or a bar's action button that stays down. A `minimal` segmented control draws none. With no hook set nothing changes, so only `win9xTheme` and `platinumTheme` draw differently. Which bevel each control takes was a judgment made from computed values and one headless screenshot of each theme. The hooks' descriptions in `@weasel-js/theme` now list every control that reads them.
- 497ddce: Adds API: an item of a `ColorList` may be a `ColorSource` as well as a CSS string, so a theme's `tones`, a `<ThemeProvider tones>`, and a `Lab`'s `nebula` can name a palette entry, a theme token, a ramp step, or another tone. `colorAt` and `colorCssAt` resolve such an item against the context's palette and then its theme, and take a `ColorSourceContext`; `colorCssAt` writes an item that names the theme as its custom property. A function list may return a source. `ColorListItem` is the new item type. A theme definition's `tones` takes literals and refs, not function sources.
  
  Both functions throw on a source item nothing answers, as they do on an empty list. A tone that names itself, directly or through another tone, resolves to nothing.
- 18547a3: Adds API: `cssColorLiteral(css)` in `@weasel-js/paint` reads any color string `parseColor` reads as an `srgb` `ColorLiteral`, and throws as it does on one it cannot. `colorLiteralToCss(literal)` writes a literal as a CSS color: hex where `colorLiteralToHex` has one, else `color(<space> …)`.
  
  Adds API: `@weasel-js/theme` resolves a paint `ColorSource` under a theme. `colorSourceCss(source, ctx?)` writes one as a CSS color and `colorSourceLiteral(source, ctx?)` resolves one to a literal for a surface with no cascade; `useColorCss()` in `@weasel-js/theme/react` is the first against the provider in force. A `ColorRef` names, in order: an entry of the palette on the context; `tone` (`TONE_REF`) with an index into the tone list, wrapping; a theme token by its name without the `--wzl-` prefix (`{ ref: 'accent' }`); a ramp by name with the index of a step (`{ ref: 'swatch', index: 3 }`); or a custom property spelled out (`{ ref: '--my-color' }`), which need not be the theme's. A ref the theme answers is written to CSS as its custom property, so it follows a mode change without a re-render; a palette entry or a function is written as the literal it resolves to in the provider's selection.
  
  Adds API: `<ThemeProvider palette>` takes a paint `Palette` whose names a `ColorRef` in that subtree resolves before the theme's own, and `ThemeContextValue` carries it as `palette`. These rules for what a ref names were chosen on an agent's judgment.
  
  Breaking: a `tone` is `number | ColorSource`, no longer `number | string`. That is `StanceProps.tone` in `@weasel-js/ui`, so every stanced surface (`Badge`, `Button`, `Callout`, `Code`, `Dialog`, `LayerList` items, `MotifFrame`, `Powerline` segments, `PropertyGroup`, `PropertyPanel`, `Subpanel`), labkit's `ControlPanel`, `ControlMatrix`, and sidebar sections, and forge's `Library.tone`. An index is unchanged. A CSS string no longer typechecks: write a color as `cssColorLiteral('#2b6cb0')`, a theme token as `{ ref: 'accent' }`, and anything only CSS can say as a custom property of your own, `{ ref: '--my-tone' }`. A tone nothing answers now draws as no tone. `@weasel-js/ui` now depends on `@weasel-js/paint`.
  
  Breaking: the other colors `@weasel-js/ui` takes are `ColorSource` too, each written through `useColorCss`: `Plot2D`'s `grid.color` and `axes.color`, `CurveField`'s mark `color`, the `color` of a curve `fill` (`FillSettings`, on `CurveEditor` and `createFunctionLayer`), and the Badge effects' `outline.color`, `sunbeams.color`, `metal.accent`, and `aqua.accent`. Each one's default draws as before.
  
  Breaking: `@weasel-js/hud` names colors the same way. A window's `tone` (`WindowOptions.tone`, `setTone`) is `number | ColorSource`, and the draw contexts (`HudDrawCtx`, `HudContentCtx`) carry `color(source)`, a source resolved to a hex, in place of `toneAt(i)`; a widget that called `ctx.toneAt(2)` calls `ctx.color({ ref: 'tone', index: 2 })`. `AttachHudOptions.tones` is a `ColorSourceContext`, so its tone list is optional and it may carry a palette.
- fb3aa02: A titled `ControlMatrix` sets its column headers on the panel title's baseline. They were centered on the title row, which left the smaller header text about 3px above the title's line.
  
  `PropertyPanel` lines its actions up with its title by `--wzl-prop-panel-actions-align`, a new hook: `center` as before when unset, `baseline` for actions that are text.
- b3d45d9: Fixes: in light mode the 1px edge of a `PrefsForm` panel, a `PrefsPane` panel, and a `SelectionPanel` section or object panel was the same gray as the box's sunken fill, a contrast of 1.0. Those boxes, and a `PrefsForm` subpanel's rule, take their edge from a new token.
  
  Adds a token: `--wzl-border-on-sunken`, the text color at 12% alpha, for the edge of a box filled with `--wzl-surface-sunken`.
  
  Fixes: a disabled action button in a `Bar` dimmed to 0.4 where every other disabled cell dims to 0.5. A disabled text area in a `Bar` kept a full-strength button that opened onto the disabled text area; the button is disabled and dimmed with it. The pin on a disabled `PropertyRow`'s label still pinned and unpinned the row, which labkit's `ControlPanel` showed as a working "Pin" on a disabled row; it does nothing now, leaves the tab order, and reports `aria-disabled`.
  
  Adds API: `BarPopover` takes `isDisabled`.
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
- c6bf78b: Breaking, visually: the default theme draws a primary or secondary `Button` and the selected segment of a `ToggleBar`, `ButtonBar`, or `OptionsBar` flat. Primary and selected are a plain accent fill; secondary is the raised surface inside a 1px `--wzl-border-strong` line, and that line is a look chosen on an agent's judgment with no person having seen it.
  
  Adds a token: `--wzl-gloss`, 0 to 1, how much of the Aqua glass those controls wear. The default theme sets 0. A theme, or any ancestor, that sets it to 1 gets the ramp, specular gloss, rim, and drop shadow back as they were drawn before: at 1 every computed property matches the old glass but for a fully clear layer over the ramp. Values between cross-fade the two.
- a03f0ce: Adds tokens: `--wzl-handle-dot-size` (8px) and `--wzl-handle-dot-size-sm` (7px), the diameters of a round handle and of one that belongs to another point. `CurveEditor`'s plain anchor circle and its bezier control handles read them where each held a radius literal of the same size, and `handleSize` / `handleHalf` take the two names. The round ranks are their own tokens beside `--wzl-handle-size`, not that family restated as a diameter; that choice was made on an agent's judgment.
- 1c9bc4e: Every overlay takes its `z-index` from the theme's layer ladder. Adds tokens: `--wzl-z-hud` (900), `--wzl-z-toast` (1100), `--wzl-z-popover` (1200), and `--wzl-z-drag` (10000). `Dialog`, `Toast`, `Tooltip`, `Callout`, core's debug HUDs, and labkit's drag ghost read a rung where each held a literal of the same value, and core's rungs carry that value as a fallback for a page with no theme.
  
  Breaking: `--wzl-z-modal` is 1000, where it was 30 and below every dialog. labkit's lightbox, its one reader, rises with it. `DragGhost` in `@weasel-js/ui` moves from `--wzl-z-overlay` (20) to `--wzl-z-drag`, so a row dragged out of a list inside a `Dialog` draws over the dialog; the ghost `useDragHandle` clones reads the same rung.
- 5ef28a0: Adds API: `platinumTheme` and `classicMacTheme`, on a new entry `@weasel-js/theme/themes/platinum`. `platinumTheme` is Mac OS 8 and 9's Platinum appearance as a theme: light gray faces with a black outline and a soft two-tone edge, rounded buttons, white fields, and pinstriped window titles centered on a patch of the face, at 12, 13, or 15px type by density. It resolves at every mode and density the built-in theme does and opens in light mode.
  
  Which era a classic Mac OS theme follows was left open, and Platinum was chosen on an agent's judgment over System 7's one-bit look. It is built so the other can sit beside it: `classicMacTheme` holds what every era shares (the system faces and their sizes, square windows and fields, centered titles, flat control faces) and names no color, and `platinumTheme` extends it with colors and edges alone. A System 7 theme extends the same base.
  
  Also decided on an agent's judgment: the dark mode is invented, since the system never had one, and the system faces are named in the font stacks and not bundled. `Button`, the field frame, `PropertyPanel`, and the `titlebar` frame motif draw the edges; other controls take the colors, corners, and type and no edge yet. Its text is held to WCAG 4.5:1 on every surface in both modes, and its control edge to 3:1.
- 5b97be1: `Dialog`, `Toast`, `Tooltip`, `Callout`, the menu and picker popovers, and labkit's drag ghost cast their shadow in `--wzl-shadow`, where each held its own black at 0.18 to 0.45. Visible: in dark mode those shadows are now the token's 0.6, and in light mode its 0.18. No person has looked at the result.
  
  Adds a token: `--wzl-scrim`, what a modal dims the page behind it with. It is black at 40%, the literal `Dialog` held, so a dialog's backdrop is unchanged.
- c9aaa07: Adds API: `motifs.titlebar()`, a frame motif with a solid title strip across the top, the way a desktop window is titled. The strip is the frame's edge color, or its tone where it names one. A theme repaints it through new override hooks: `--wzl-titlebar-surface` (a color, a gradient, or stripes), `--wzl-titlebar-fg`, `--wzl-titlebar-align`, `--wzl-titlebar-weight`, `--wzl-titlebar-label-surface` and `--wzl-titlebar-label-pad` (a patch behind the title, so stripes do not run through the letters), and `--wzl-titlebar-border` and `--wzl-titlebar-inset` for the frame's edge, which also takes `--wzl-bevel-raised`.
  
  Adds API: `<DefaultMotif motif>`, which names the motif every `MotifFrame` and `PropertyGroup` below it draws in when given none. A motif stays a caller's choice, not a token, so this is how an app sets a theme's titled groups in that theme's frame. That a theme does not pick the motif itself was decided on an agent's judgment.
- 0719af9: Adds `--wzl-tree-leaf-indent` (default `0`), a declared override hook: how far in from its branches' glyphs a `Tree` with `guides` sets a row that folds nothing. The schema editor's structure tree sets it to 4px, so a pref's name stands in from the glyphs of the groups around it.
- ef3d83c: Adds API: `win9xTheme`, on a new entry `@weasel-js/theme/themes/win9x`. Windows 95 and 98 as a theme over the built-in one: gray faces in two-pixel bevels, square corners, a navy-to-blue title strip, and the system sans at 11, 12, or 14px by density, with control heights to match. It resolves at every mode and density the built-in theme does and opens in light mode.
  
  Decided on an agent's judgment: the dark mode is invented, since the system never had one; the system faces are named in the font stacks and not bundled, so most machines draw Tahoma; and transitions are set to 0ms. `Button`, the field frame, `PropertyPanel`, and the `titlebar` frame motif draw the bevels; other controls take the colors, corners, and type and no bevel yet.
  
  Its text is held to WCAG 4.5:1 on every surface in both modes, emphasis steps and the accent, status, and code colors included, and its control edge to 3:1.
- Updated dependencies [b1f7521]
- Updated dependencies [18547a3]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [54242f0]
  - @weasel-js/paint@1.10.0
  - @weasel-js/registry@1.10.0

## 1.9.4

### Patch Changes

- 7b1da16: `applyTheme` returns a release, and a theme's rule lives as long as something holds it. The rule goes into the stylesheet of the document or shadow root the element is in, so a popout window fed by a portal and a shadow tree get their theme; it went into the global `document` only. A rule leaves the sheet when the last element holding it is released or given another theme, so a page that mints a theme name per instance no longer grows its stylesheet without bound; `<ThemeProvider>` releases on unmount. Two different themes sharing a name no longer overwrite each other: the second held at once is kept to its own elements by a `data-wzl-variant` attribute, matched inside `:where()` so specificity is unchanged.
  
  The release also takes the `data-wzl-*` attributes back off its element. Code that called `applyTheme` and ignored the result keeps working; applying to one element again replaces what it held.
- a07e769: A range's track and thumb are easier to see in dark mode: both mix from `--wzl-accent-fg`, the bright accent there, and `--wzl-slider-track-mix` and `--wzl-slider-thumb-mix` are 40% and 100% in dark mode. Light mode keeps 18% and 70% of the same color it had.
  
  An off `Switch` has a muted gray track, a share of the text color, where its sunken fill disappeared on a dark surface.
  
  A `PrefsForm` row sets its control at the row's far edge, and a select's value at that edge inside it, so the values line up down a pane.
  
  A `PrefsForm` rail entry is set at `--wzl-font-size`, the size of a control's text in the pane beside it, up from `--wzl-font-size-sm`.
- 5cd52f3: One hex color reader. `@weasel-js/paint` exports `parseHexBytes` (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` to four 0–255 channels, `null` otherwise) and `hexToRgbBytes`, and core re-exports both; core's `parseColor` and `normalizeHex`, paint's `hexToOklchDeg`, `contrastLineColor`, and `hexToColorLiteral`, theme's `hexToRgb` and `withAlpha`, and ui's token panel all read through it. Fixed along the way: theme's `hexToRgb` (and `luminance`, `contrast`, `toLab` on top of it) read `#abc` as `#000abc` and shifted an eight-digit hex's alpha into blue; `contrastLineColor` did not read a four-digit background. Behavior change: `hexToOklchDeg`, `hexToRgb`, and `parseColor` now throw on a malformed hex where they computed from `NaN`.
- 4d559ca: `isPlainObject` lives in `@weasel-js/registry` (core still exports it), and `@weasel-js/geom` exports a scalar `clamp(v, lo, hi)`. theme, prefs, labkit, and forge read plain objects through the one realm-safe test, so a `Date` or a `Map` no longer passes where they accept a record; ui's Slider and ResizeHandle, hud's loupe, and labkit's ZoomControl use geom's clamp. When its bounds cross, ResizeHandle now holds to `min` where it held to `max`. theme and prefs gain a dependency on registry, and ui's on geom moves from dev to runtime.
- e30e47c: A theme that adds an axis value, such as a new density or mode through `defineTheme`, no longer makes `resolveTheme`, `applyTheme`, and `<ThemeProvider>` throw `Token "..." references "...", which is not defined`. A theme it extends that never declared the new value is read at its own default for that axis, which is what `tokens.css` already showed through the cascade. `resolveTheme`, `bake`, `emitCss`, and `emitThemes` now share that one rule, so the stylesheet and the resolved record agree.
- 12a42f0: `generateTokens` reported success for a definition with an axis that has no values, writing an empty `:root` and a `themes.ts` that does not parse. An axis whose `default` is not one of its `values` failed with `Token "..." references "...", which is not defined`, naming neither the axis nor the default. `derive` now reports both as an `invalid` issue at `axes.<name>`, and `generateTokens` refuses the set with that issue.
- 732f5c3: `emitCss` rounded the `alpha` of a token that references another to a whole percent, so a pin such as `{ value: '{fg}', alpha: 0.125 }` was 13% in `tokens.css` and `0.125` from `resolveTheme` and `applyTheme`. The stylesheet now keeps the same precision as the resolved record. The built-in theme's alphas are whole percents, so its `tokens.css` is unchanged.
- 8411fa2: `--wzl-tree-fold-size` and `--wzl-tree-guide` are declared override hooks. `Tree` already read both, with fallbacks of 16px and `--wzl-fg-subtle`; they were missing from the token manifest, so nothing listed them as settable.
- Updated dependencies [9ad839d]
- Updated dependencies [001aaae]
- Updated dependencies [a8d8efb]
- Updated dependencies [5cd52f3]
- Updated dependencies [4d559ca]
  - @weasel-js/paint@1.9.4
  - @weasel-js/registry@1.9.4

## 1.9.3

### Patch Changes

- e05c820: `PrefSchemaEditor` now has undo and redo: Undo and Redo buttons over the structure, and Mod+Z, Shift+Mod+Z, and Mod+Y anywhere inside it. A run of edits to one node's attributes undoes as one step, and undo restores the selection. A `schema` the editor did not write itself starts the history over. Add pref and Add group no longer create a node with a made-up key: each opens a dialog asking for a name, an id, and a pref's kind; the id follows the name in camelCase until it is typed into, and a taken or invalid id is refused. The structure tree shows each node as its name with its key beside it, or its key alone when it has no name. Each pane has a header, and the preview's carries a Show hidden switch and Reset values. The exported literal is syntax-highlighted.
  
  `@weasel-js/ui` adds `CodeBlock`, a syntax-highlighted block of source with optional line numbers, built on `prism-react-renderer` and colored from the new `--wzl-code-keyword`, `--wzl-code-string`, `--wzl-code-number`, `--wzl-code-constant`, `--wzl-code-property`, and `--wzl-code-name` theme tokens, which have a value for each mode.
  
  `historyKey(event)` (`@weasel-js/routing`, re-exported from core) says whether a key event asks for undo or redo. labkit's trial chrome and `LayeredCurveEditor` now read their undo keys through it, so Mod+Y redoes in both.
- @weasel-js/paint@1.9.3

## 1.9.2

### Patch Changes

- 6e302e9: New `--wzl-surface-popover` token: the background of dropdowns, menus and other popover lists (`Select`, `MenuButton`, `ComboBox`, `PaintField`'s popover). It follows `surface-raised` by default. The interstellar theme pins it at 92% opacity instead of its panels' 55%, so a list over busy content stays readable.
- @weasel-js/paint@1.9.2

## 1.9.1

### Patch Changes

- @weasel-js/paint@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [718769e]
- Updated dependencies [3088756]
  - @weasel-js/paint@1.9.0

## 1.8.1

### Patch Changes

- 75dd38d: Muted and subtle text on an accent fill now clears WCAG 4.5:1 in both modes. New tokens `--wzl-fg-muted-on-accent` and `--wzl-fg-subtle-on-accent` carry the higher alphas, and every weasel-ui accent fill (a primary `Button`, a selected segment or `ToggleBar` cell, an open `Prefs` rail entry, a toned `LayerList` handle) redirects `--wzl-fg-muted` and `--wzl-fg-subtle` to them. In dark mode the steps are 0.98 and 0.96, so secondary text on the accent reads nearly at full strength. A consumer drawing its own accent fill with `--wzl-fg-on-accent` text should set the same two properties on that rule.
- @weasel-js/paint@1.8.1

## 1.8.0

### Patch Changes

- b68a0e7: `--wzl-fg-muted` and `--wzl-fg-subtle` are now a step down from the text color in effect rather than fixed grays: `rgb(from currentColor r g b / 0.7)` and `/ 0.54` in dark mode, `/ 0.78` and `/ 0.64` in light. Muted text on an accent fill, a raised row, or a sunken rail follows the text beside it instead of landing on a gray picked for the default surface, and muted text nested in muted text no longer compounds. Under `--wzl-fg` both steps clear WCAG 4.5:1 on every neutral surface in both modes; dark-mode subtle text previously did not.
  
  In a property other than `color` the step is taken from the element's own `color`. `Checkbox`, `SwatchGrid`, `PatternPicker`, and `Disclosure` now inherit their text color so their hover edges and disabled fill step down from it, and `Slider`'s thumb fills from `--wzl-fg` directly. Nested entries in the `PrefsDialog` rail are drawn a step down from the entry they sit under again. labkit's `interstellar` theme drops its fixed-gray pins for both tokens and takes the same rule.
  
  The resolved theme record carries these tokens as CSS, since a canvas has no `currentColor`. New `resolveCurrentColor(value, current)` flattens one to a concrete color; the HUD window's title uses it.
- @weasel-js/paint@1.8.0

## 1.7.3

### Patch Changes

- b258798: An inherited value draws in the secondary accent instead of faded, which read as disabled. `@weasel-js/theme/inherited.module.css` holds the one definition, `.inherited`, which remaps the accent tokens to their secondary twins; the prefs form's inherited rows compose it and `ControlMatrix`'s inherited cells mix it in.
- @weasel-js/paint@1.7.3

## 1.7.2

### Patch Changes

- a6d6ebc: Numeric text now has one definition: `.numeric` in the new `@weasel-js/theme/numeric.module.css` export, which sets `--wzl-font-numeric` and `tabular-nums` together. CSS modules take it with `composes: numeric from '@weasel-js/theme/numeric.module.css'`, Less with `.numeric();`, and markup by putting its class on the element. `npm run check:numeric` fails on `tabular-nums` or a read of `--wzl-font-numeric` anywhere else, and on a `font`, `font-family` or `font-variant-numeric` declaration beside the helper, which would replace it.
  
  What that changes on screen:
  
  - `NumberField` and `UnitField` set their value in equal-width digits, so every number input does; it was in the UI face with proportional ones.
  - Property rows' slider readouts and their editable inputs, `OpacityRange`'s percentage, `Timeline` ruler ticks, `BandEditor` tick labels, `Slider` readouts, `FallthroughDiagram`'s number columns, `StatusBar`, and labkit's status bar, scale indicator, FPS meter and specimen pane width move to the numeric face. Several were in the mono face, which had been standing in for tabular figures. Code and hex values stay mono.
  - `TokenPanel`'s number fields render in the numeric face. They had been forced to mono, which also kept the numeric rules beneath them from ever applying.
  - `DataGrid` columns take `numeric: true`, which sets the header and cells in the numeric face and ends them.
  - `DetailRow` reads its list's `values` itself, so a figures row's value gets its class directly rather than through a descendant selector.
  - forge's font switcher sets `--wzl-font-numeric` to the chosen UI face when that face is not Oswald, instead of leaving Oswald's digits among another face's letters.
- bbf4d3d: Sliders take a press a few pixels past their track, and `Slider`'s and `RangeSlider`'s thumbs take one a few pixels past their edge, so a thin track or a small thumb no longer has to be hit exactly. Two new tokens set the distances: `--wzl-slider-track-slop` and `--wzl-slider-thumb-slop`, both 6px. Nothing moves or repaints; the extra area is invisible and overlaps whatever sits beside the control.
  
  `Slider` (and so `DetentSlider`) and `RangeSlider` draw both. A thumb's slop sits over the track's, so a press near a thumb grabs it instead of jumping the value to the pointer. The native range skin — `InlineRange`, a `PropertyField` slider, a color field's alpha, and labkit's bare ranges — takes the track slop only, because a native thumb re-centers on the pointer wherever a press lands.
  
  The skin now sets `box-sizing`, `width`, `height`, `padding` and `margin` on the input to make room for it. A consumer rule that overrides `margin` or `padding` on one of these inputs cancels the slop and makes the box 12px wider and taller.
- 7671813: `Oswald Tabular` now carries a plus (U+002B) and a minus (U+2212) at a digit's width, so a column of signed figures set in `--wzl-font-numeric` lines up on its digits. The minus is rebuilt from the plus's crossbar: Oswald draws its own minus shorter than that arm, so `+5` over `−5` showed two bar lengths. The hyphen-minus stays out of the face, so a hyphen in a date or an id keeps its own width. Write negatives with U+2212 to get the tabular sign — `@weasel-js/quantity`'s `qty` and `formatNumber` already do.
- @weasel-js/paint@1.7.2

## 1.7.1

### Patch Changes

- e54ff4f: Every density is larger. The UI base size is 13px under `compact`, 15px under `comfortable` (the default) and 18px under `roomy`, up from 11, 13 and 15, so the small step a sidebar row reads goes from 11px to 13px by default. Control, toolbar and icon-button heights moved with the text: `compact` takes the old `comfortable` sizes, `comfortable` the old `roomy` ones, and `roomy` grows to match its 18px base. Any consumer that sized chrome against the old defaults gets bigger chrome.
- 1291788: `TOKEN_MANIFEST` lists `--wzl-detail-figure-min-width`, the override hook that sets the least width of a figures `DetailList`'s value column.
- e775a12: Add `--wzl-font-numeric` and the `Oswald Tabular` face behind it. Oswald has no tabular figures, so `font-variant-numeric: tabular-nums` aligned nothing in the UI face. `Oswald Tabular` is Oswald's ten digits alone, each centered in the widest digit's width at every weight from 200 to 700, plus a figure space (U+2007) of that width; the token puts it in front of `--wzl-font-ui`, so an element set in `--wzl-font-numeric` gets equal-width digits and every other character from the UI face unchanged. `faces.css` declares the new face, and labkit's `dist/fonts` picks up the file.
  
  The readouts, counts and tick labels in Slider, RangeSlider, Jog, Timeline, Plot2D, Prefs and TokenPanel, labkit's zoom readout and job count, and forge's a11y and info panels now use it. `DetailList`'s figures mode moves from `--wzl-font-mono` to it, keeping the list in the UI face.
- Updated dependencies [365c762]
  - @weasel-js/paint@1.7.1

## 1.7.0

### Patch Changes

- 05da5a4: The weasel theme's accent is now indigo in light mode and periwinkle in dark, replacing the single midnight blue-violet. The accent ramp's soft, base and strong steps each take a per-mode value, so everything derived from them — hover, focus ring, accent text — follows the mode.
- 1eac15b: ComboBox, MenuButton's trigger and ListEditor's input now read `--wzl-input-surface`, as Input, NumberField and Select already did. Inside a Prefs pane, which sets it, they now match the fields beside them instead of sitting on the default sunken surface.
- Updated dependencies [fc3de06]
- Updated dependencies [6357f14]
  - @weasel-js/paint@1.7.0

## 1.6.1

### Patch Changes

- @weasel-js/paint@1.6.1

## 1.6.0

### Patch Changes

- 90a2d9b: The theme gains a transparency checker and a workspace pair. `--wzl-checker-a` and `--wzl-checker-b` are the checker's two squares (`border` and `surface`) and `--wzl-checker-size` is one repeat of it (8px); `PaintField` and `ColorField` now paint their empty and mixed chips from them instead of each restating the gradient's colors and size, so a theme can restyle every checker at once. `--wzl-workspace-surface` (`surface-sunken`) and `--wzl-workspace-line` (`line-subtle`) are the ground of a canvas app's workspace — the area around the document page — and the marks drawn over it. All five follow the color mode.
- 04ff89b: A color-mode choice with a way back to Auto, as kit surface instead of something each app rebuilds.
  
  `@weasel-js/theme` exports the `ColorModePreference` type (`'auto' | 'light' | 'dark'`), `ColorMode` (`'light' | 'dark'`) and `isColorModePreference`. `@weasel-js/theme/react` adds `useResolvedColorMode(preference)`, which follows the OS setting live under `'auto'` and returns an explicit choice as given, and `useColorModePreference({ storageKey, storage, defaultPreference })`, which holds the choice, optionally remembers it in `localStorage` (or a store you pass), and returns `{ preference, setPreference, mode }`. `mode` is what goes in a `ThemeProvider`'s `selection`. Storage that is missing or throws leaves the choice unremembered rather than failing.
  
  `@weasel-js/ui` adds `ColorModeControl`, the Auto / Light / Dark radiogroup drawn with the mode glyphs, controlled by `value` and `onChange`.
  
  labkit's header now renders `ColorModeControl`, and `<Lab>` and `<LabRoot>` resolve their mode with `useResolvedColorMode`; `LabMode` is an alias of `ColorModePreference`. Switching a lab back to Auto now picks up an OS change made while it was pinned.
- 1589afd: forge's CSS Vars panel can save its scale edits into the theme's definition file. "Save scales to theme" writes each edited scale back through its references: a font base read from `{seeds.ui-base}` changes that seed for the trial's density only, so the other densities keep theirs, and a param that differs by axis changes only the branch the trial shows. A save that would have to flatten a reference, or guess an axis value (a `mode` of Auto), is refused with a message. The write goes to the dev server's `__theme/<name>` endpoint with the file's hash, so a file changed on disk is reported rather than overwritten; once saved, the trial's overrides for those scales are dropped, since the theme now carries them.
  
  `@weasel-js/theme/engine` now exports the theme store's protocol — `StoredTheme`, `PutResult`, `IssueReport`, `serializeDefinition` — and `httpThemeApi`, its client, which the theme editor and forge both use.
- 07b106f: `Disclosure` draws a 13px dark violet rounded square holding a white `+` while its
  section is shut and a `−` while it is open, in place of the turning triangle.
  `--wzl-disclosure-fill` recolors it.
  `DisclosureMark` is the same mark on its own, for a row that is itself the
  control; `SidebarPanel` and `Timeline` lanes now use it. `Disclosure`'s
  `direction` prop and the `DisclosureDirection` type are gone, since the mark no
  longer points.
  
  `Badge` now honors its size: a `font: inherit` declared after its
  `font-size` had reset every badge to its parent's font size.
- f04faf6: `toDTCG` now carries every axis, so a theme round-tripped through `toDTCG` and `loadDTCG` keeps its `compact` and `roomy` density values instead of flattening to the default. The plain `primitives` and `modes` groups are unchanged: they still hold mode, with every other axis at its default. The rest travels in the document root's `$extensions["com.weasel.axes"]`: the theme's axis definitions, which tokens vary by which axes, and one override layer per non-default axis value a token depends on. The README's "Axes in DTCG" section documents the encoding. `loadDTCG` reads it back, and a document without it loads exactly as before. Mode values now also keep their `scheme` through the round-trip.
- a564aea: Stories render in the workshop page instead of in an iframe each.
  
  A story is now a labkit instrument directly: its schema is the trial's, its
  render runs in the page inside a host that applies the globals to itself,
  portals weasel overlays into itself and contains fixed-position descendants.
  A story that needs its own document sets `isolate: '<why>'` (CSF:
  `parameters.forge.isolate`) and keeps the frame path unchanged;
  `check:forge-isolate` lists those and refuses an increase. A `viewport` story
  renders as a fixed-size box the trial pans and zooms, so `vw`, `vh` and media
  queries inside it read the page.
  
  `applyGlobals` in the frame config now receives a target, `{ root, scope,
  style }`, instead of a bare root: `style(css)` writes a rule that reaches that
  story alone. Editing a story file reloads it in place, with each trial's
  config and state kept. `runStory` renders through the same host, with no
  message channel.
  
  `@weasel-js/ui`'s Toast story is the one isolated story: React Aria's toast
  region portals to `document.body` with no container option.
  
  `@weasel-js/labkit` gains `LabBoundary`, which renders its children as though
  no lab, trial or theme were above them, and `@weasel-js/theme/react` exports
  `ThemeContext` so such a boundary can hide an outer theme. A story host in the
  workshop, which is itself a lab, wraps every story in one.
  
  A story reached by its URL, typed, linked or pasted, now shows in the focused
  trial the way a click in the tree does, instead of opening another trial
  beside it. Only a lab with no trial gets a new one; Shift-click is what opens
  another.
- b1c30bc: The hud `window` takes a `stance` and a `tone`, like the kit's DOM panels, with `setStance` / `setTone` to change them. It draws them in WebGL from the resolved theme: the stance's `--wzl-stance-<stance>-<slot>` values restyle its fill, border and title, and the tone mixes into the fill in oklab. A numeric tone indexes the theme's tone list through the new `HudDrawCtx.toneAt`, which `attachHud` builds from its new `tones` option and `useHud` fills from the app's `<ThemeProvider>`. A widget drawn by hand, as in a test, now needs a `toneAt` in its draw context.
  
  `@weasel-js/theme` adds `resolveStanceSlots`, the stance lookup for a surface drawn without the cascade. `@weasel-js/paint` adds `mixOklab`, which matches CSS `color-mix(in oklab, …)`, alpha included.
- 9e77264: Slider readouts in inline rows take less width.
  
  - The readout's width is four digits (`calc(4.5ch + 2px)`) rather than `2.8em`, so it follows the digit width of the face, and every readout in a column is the same box: the sliders beside them end on one line. A range whose widest value needs more than four characters widens its own readout. `--wzl-property-readout-w` still overrides the width.
  - A word unit (`ms`, `px`, `%`) in an inline row hangs below the digits in capitals instead of sitting beside them, taken out of flow so a row with a unit is the same height and width as one without. Stacked rows, whose readout sits on the label line, keep the unit beside the value.
- 497727a: `interstellar`'s light mode is weasel's own: violet on cool gray, where it used to be a parchment palette with a copper accent. The theme restyles the dark mode only.
  
  `derive` now lets a child theme's by-axis pin leave a value out, as `defineTheme` already did: that selection keeps what the parent theme produces, whether the parent pins the token or derives it. A pin with nothing underneath it still reports `missing-axis-value`.
  
  `--wzl-secondary-fg` is picked for contrast against `surface` alone, which is solid in every shipped theme, rather than also against `surface-raised`, which `interstellar` draws translucent.
- 5c6072f: labkit's stylesheet no longer declares its own Oswald face. It takes the
  theme's Oswald and Inter faces from the new `@weasel-js/theme/faces.css`, which
  holds the `@font-face` rules without the `:root` font that `fonts.css` also
  sets. Built from source, labkit's styles now load Oswald from the theme's
  `fonts/` directory instead of requesting a `./fonts/` path that 404'd and
  dropped text to the system's weights. The published `dist/styles.css` still
  carries both faces, pointed at its own `dist/fonts/` copies.
- f3d9d92: Surfaces can say what kind of content they hold and which of their peers they are. `PropertyPanel`, `PropertyGroup`, `Subpanel`, `Callout`, `Dialog`, labkit's `ControlPanel` and its sidebar sections take `stance` (`scope`, `aside`, `advanced`, `debug`, `danger`, `notice`, `important`, `preview`) and `tone` (an index into the theme's tone list, or a color). The theme draws each stance from `--wzl-panel-*` and `--wzl-stance-*` slots, and a surface given a tone recolors the controls inside it. `ControlPanel` wraps its rows in a titled `PropertyPanel` when given any of `title`, `stance` or `tone`.
  
  `@weasel-js/theme` adds `ColorList` — literals, the categorical generator, a theme ramp, or a function — read with `colorAt`, `colorCssAt` and `colorCount`; `tones` on theme definitions; `<ThemeProvider tones>` and `useTones()`; and `STANCES` / `STANCE_SLOTS`. labkit's `nebula` takes a `ColorList`.
  
  Breaking: `EffectCard`'s `accent` is now `tone`, and `--wzl-effect-card-accent` is gone. `Callout`'s `tone` (`info` / `warning` / `danger`) is now `stance` (`notice`, the default / `important` / `danger`), and `CalloutTone` is removed. A subpanel's rule now reads `--wzl-line-subtle` rather than a fixed translucent white, so it shows in light mode.
- c24d2c7: List the panel-label and Select hooks in the token manifest.
  
  `--wzl-params-label-case`, `-tracking`, `-align` and `-width`, and
  `--wzl-select-border` and `--wzl-select-fg`, were already read by the kit with
  fallbacks but missing from `TOKEN_HOOKS`, so the manifest did not list them as
  override points.
- 5ad1478: `PrefsForm` grows a second layout. `layout="rail"` puts a two-level navigation
  rail beside one group's settings at a time: top-level groups open a pane,
  nested groups scroll it and light up as they pass, and anything deeper renders
  as an indented section in the pane rather than growing the rail. `filterable`
  adds a field that narrows the form to matching leaves in either layout, with
  per-group match counts in the rail.
  
  The default `layout="columns"` is untouched.
  
  Also new, and useful on their own: `useScrollSpy` (which section of a scrolling
  container is in view, with its decision exposed as the pure `pickActiveSection`),
  `Dialog`'s `bodyClassName` for content that scrolls itself, `PrefsDialog`'s
  `footer` passthrough, and two theme hooks — `--wzl-prefs-rail-width` and
  `--wzl-input-surface`, the latter for a text field on a container whose own
  background is the default sunken surface, where it was previously the same
  color as what sat behind it.
- 08b80b8: A lightness ramp's anchor now sets the chroma peak to its own chroma, instead of scaling it by the envelope at the anchor's step. An anchor on an end step no longer sends the ramp to gamut-clipped color, and nudging `darkBias` or `lightBias` off 0 no longer jumps a gray ramp to a saturated one. This changes any ramp anchored away from its envelope's peak.
  
  Several anchors on one ramp now blend: hue (along the shorter arc) and chroma peak interpolate by step between consecutive anchors, and steps outside them take the nearest anchor's. Previously only the first anchor counted.
- 6ce2bcb: The weasel theme has a secondary accent: a honey amber opposite the violet accent, as a `secondary-soft`/`-base`/`-strong` ramp, a `--wzl-secondary` fill, and `--wzl-secondary-fg` for text. `--wzl-secondary-fg` is picked from the ramp to clear 4.5:1 on every surface, so it is the base step in dark mode and the deep step in light. An auto row's `AUTO` readout draws in it.
- 959e5e5: The secondary accent is teal in light mode, and honey amber in dark mode as before. Darkened far enough for text contrast on a light surface, amber read as brown; `--wzl-secondary-fg` in light mode is now `#016458`.
- 96a5302: `--wzl-tree-indent` is now a declared override hook: it appears in the token manifest, and setting it on a container sets the indent of each `Tree` level. Unset, the indent is one twisty plus one gap, as before. forge's package tags in the story tree now color themselves with `Badge`'s peer `tone`, replacing the per-package `--badge-edge` rules and the `fg-lib--*` classes.
- Updated dependencies [c373af4]
- Updated dependencies [bfe6a4f]
- Updated dependencies [6857b4d]
- Updated dependencies [b1c30bc]
- Updated dependencies [9aa63a1]
  - @weasel-js/paint@1.6.0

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
- ae2a424: Every property row stands on the same floor.
  
  A row was as tall as whatever it held — 16px around a switch, 20 around a
  field, 24 around a `<Select>` — so a column of mixed rows set its own line
  spacing row by row and read as ragged. `.row` now carries a `min-height` of
  `--wzl-prop-row-h`, which defaults to the panel's own field height and so
  follows `density`. Taller content still grows its row; this only stops a short
  one from collapsing beside the field it sits next to.
  
  Three field-family controls were reading a standalone control's height token
  rather than the panel's, and overshot or undershot the rows around them:
  
  - A kit `<Select>` in a row took `--wzl-control-h` (24px at the default
    density, against a 20px field). Its trigger now reads `--wzl-select-h`, a new
    hook defaulting to `--wzl-control-h`, which the property list points at the
    field height.
  - A segmented `ToggleRow`'s buttons were a hard-coded 26px, and did not move
    with `density` at all.
  - A slider row's readout was pinned to `--wzl-control-h-sm`, so a `tight` panel
    kept comfortable-sized readouts.
- 3978e84: File danger, warning and success under one `status` group.
  
  Each stood alone with two tokens — its base and its semantic — and a token
  panel draws a color group as one row of swatches only from three colors up, so
  the six status colors took six rows between the ramps. The manifest emitter now
  maps those three prefixes onto one group name; nothing else reads the old ones.
- 8081a6b: Derive the type ramp from one number, and add a `density` axis that scales it.
  
  Sizes were unrelated px pins, so there was nothing to turn: raising
  `--wzl-font-size` grew glyphs while `--wzl-control-h` stayed 24px and every gap
  stayed put. The type ramp now derives from `seeds.ui-base` through a new
  `factors` rule on a scale (`base × factors[i]`, alongside the existing `step`
  and `ratio`), and `density` — `compact` / `comfortable` / `roomy` — varies that
  seed along with `control-h` and `tb-height`. Set it with
  `applyTheme(el, theme, { density })`.
  
  Sizes stay baked px rather than `calc()` against a root variable, because
  `tokenPx()` feeds SVG, canvas and WebGL geometry and has to read a real number.
  
  **Additive, with one behavior change.** Every existing token keeps its computed
  value at the default selection; `--wzl-font-size` and `--wzl-space-{xs,sm,md,lg}`
  are now aliases (`var(--wzl-font-size-md)`, `var(--wzl-space-2)` …) rather than
  literals, which computes identically but is no longer a literal string if you
  read the declaration rather than the computed value. New: `--wzl-font-size-md`
  and the `--wzl-space-1` … `--wzl-space-8` ladder in 2px rungs.
  
  `toDTCG` no longer refuses a theme with an axis besides `mode`; it exports that
  axis's default branch and drops the others, since DTCG carries one variant
  dimension. Round-tripping a theme through DTCG now flattens it to the default
  selection of every non-mode axis.
  
  Control heights follow density too, through three new ranks — `control-h-xs`
  (18px), `control-h-sm` (20px) and `icon-button-size` (22px), each landing on a
  value already in wide use so nothing moves at the default density. Without them
  `Button` sat at 24px in every density while its label grew.
  
  Also adopts the ladder across `packages/ui`: 189 `gap`/`padding`/`margin` px
  literals became rungs and the frozen control boxes became ranks.
  `npm run check:spacing` and `npm run check:controls` keep them there; a
  rank-sized box that is really artwork opts out with a `not-a-control` comment.
  
  `check:design-tokens` now reads the scale from `:root` alone. Each density block
  restates the whole scale, so reading the stylesheet straight through left
  `roomy` standing and vetted every authored fallback against a value no unset
  document shows.
- Updated dependencies [24a2dae]
  - @weasel-js/paint@1.5.2

## 1.5.1

### Patch Changes

- 58ba9de: New `--wzl-handle-size`, `--wzl-handle-size-sm` and `--wzl-handle-size-lg` size every draggable handle the kit draws on a plot or a timeline: the default rank, the inert one a locked or pinned point wears, and the emphasized one a curve's endpoint wears. Timeline's dope-sheet keys and event marks, CurveEditor's endpoint and locked diamonds and `createKeyframeLayer`'s keys were three independent literals; they are now one number each, written in the theme definition.
  
  CSS reads the tokens directly. Code that draws rather than styles — SVG geometry attributes, canvas, WebGL — reads them through `tokenPx(name, resolved?)` from `@weasel-js/theme`, or `handleSize` / `handleHalf` from `@weasel-js/ui`, which return the number without a `getComputedStyle`. Pass a `ResolvedTheme` (from `useTheme().resolved`) where a live theme override has to reach the drawing; without one the built-in theme's value is used.
  
  The locked anchor in `createFunctionLayer` was 7.1px and is now 7px.
  
  `@weasel-js/ui` now depends on `@weasel-js/theme`.
- dda4172: A token's alpha extension (`com.weasel.alpha`) now works whatever color the
  token it references holds. Resolving a theme used to throw unless that color
  was a hex literal. Now hex (including 4- and 8-digit forms) and `rgb()`/`rgba()`
  become an `rgba()` literal, and any alpha the color already carried is
  multiplied in, matching what the CSS output's `color-mix()` does. A color that
  cannot be read without a browser — a named color, `hsl()`, `oklch()` — resolves
  to that same `color-mix()`. No existing output changes.
- a39a885: Themes are now authored as layered definitions and built by an engine, published as `@weasel-js/theme/engine`: seeds, generated ramps and scales, semantic rules (a step, an offset from another semantic, the first step that clears a contrast target, a reference), components and pins, any of which can vary by axis. `derive` produces a theme's tokens for one selection with provenance and validation issues, and `bake` folds every selection into a runtime `Theme`. weasel's own theme is `themes/weasel.json`, every value pinned, and emits the same CSS declarations as before. `toDTCG` in `@weasel-js/theme/engine` writes a theme back out as a DTCG document, with aliases written as paths through their type group (`{color.gray-800}`) so DTCG tools resolve them. A pin or component whose whole value is `{seeds.name}` takes that seed's value. labkit's interstellar theme is now `interstellar.theme.json`, a definition extending weasel.
  
  **Breaking.** A theme varies by *axes* rather than modes, and `mode` is one axis:
  
  - `resolveTheme(theme, selection?)` and `applyTheme(el, theme, selection?)` take `{ mode: 'light' }` instead of `'light'`; a missing axis takes its default. `applyTheme` stamps one `data-wzl-<axis>` attribute per axis.
  - `<ThemeProvider selection={{ mode }}>` replaces `mode`, and `useTheme()` returns `selection` instead of `mode`.
  - `Theme` holds `axes` and `tokens` (each token plain or `{ by: 'mode', dark, light }`) instead of `defaultMode`, `tokens` and `modes`. Read an axis default with `themeAxes(theme).mode.default`.
  - `defineTheme` takes `{ name, extends?, axes?, components?, pins? }`, where a pin or component is a value or `{ value, type, alpha, description }` and references are written `{token}` (not `{color.token}`). It throws on a definition with rules; bake those with the engine. `extends` is a `Theme`: passing a definition's name (`'weasel'`) throws and says to pass the `Theme`.
  - A theme that redeclares an axis its parent declares keeps the parent's values: the child's entries for a shared value and the child's default win, and a value only the parent has still resolves through the parent. A DTCG document with only a `dark` mode now resolves `light` from the theme it extends.
  - `THEMES.<name>.modes.<mode>` is now `THEMES.<name>.selections['mode=<mode>']`. `THEME_SOURCES` holds definitions, `BAKED_THEMES` is new, and `TokenInput` and `ThemeSource` are removed.
  - `GeneratedTheme.defaultMode` is replaced by `axes`.
  - `tokens.css`'s `:root` declarations and `TOKEN_MANIFEST`'s rows are in layer order — ramps, scales, semantics, components, then other pins. The values are unchanged, but token browsers list them in the new order.
- 55b5524: `@weasel-js/theme/engine` exports `generateTokens(definitions)`, which returns `tokens.css`, `themes.ts` and `manifest.ts` for a set of theme definitions, or the derive problems that stop them; the package's `gen:tokens` script now calls it. The engine also exports `declaredSteps(entry)`, every step a ramp or scale entry can declare, and the runtime entry exports `isByAxis`.
- 045998f: A theme that declares a ramp or scale now generates those steps itself: pins held on them by the themes it extends no longer apply, while its own pins still do. Previously a theme extending weasel inherited weasel's pins on every gray, accent and swatch step, so none of its own ramps could show. A theme that redeclares a ramp and relied on the parent's pins must pin those steps itself.
- 56cad3a: Three lightness ramp edge cases: a theme whose ramp steps vary by axis now shadows only the inherited pins on steps it declares in every branch, so `derive` no longer throws where a branch omits one; an anchor on a step where the chroma envelope is near zero no longer turns the ramp's other steps gray while a bias moves off 0 (the ramp's chroma still rises steeply there); and a negative `peak`, `lightBias` or `darkBias` is reported as invalid instead of producing `NaN` colors or flipping the hue.
- f9f41e2: A lightness ramp's `chroma` takes `lightBias`, which lifts the first step's chroma off zero as `darkBias` lifts the last: the envelope is now `sin(πt) + lightBias·(1−t) + darkBias·t`. It defaults to 0, so existing ramps are unchanged. Without it, a ramp anchored on one brand color with `darkBias` 0 came out gray at both ends.
- fa56d1e: Token and step names are limited to letters, digits, `-` and `_`. Any other name is reported as invalid and dropped, as a name containing a dot already was; a quote in a name used to reach the generated `themes.ts` unescaped.
  
  `@weasel-js/theme/engine` also exports `bakeChain(definition, lookup)`: the definition and every theme it extends, baked, root first.
- 272ab0d: `serializeTokenValue` and `parseTokenValue` are public. A DTCG value is not
  always a string — a `fontFamily` is a list of names and a `cubicBezier` is four
  numbers — and the only code that knew how to render those was private to the
  CSS emitter. Anything that shows a token value for editing had to fall back to
  `JSON.stringify`, which puts `["Oswald","Helvetica Neue Condensed"]` in front of
  a person and writes it back as the literal value.
  
  `serializeTokenValue` is the emitter's own rendering (a quoted font stack, a
  `cubic-bezier(…)`), and `parseTokenValue` is its inverse, so an edited value
  returns to the shape the definition stores. `resolveTokens` now calls the
  exported function rather than keeping its own copy.
- e0799cb: The ten consumer override hooks — `--wzl-swatch-size`, `--wzl-timeline-label-w`, `--wzl-number-field-width` and seven more — are declared in `packages/theme/src/hooks.ts` and appear in `TOKEN_MANIFEST` as rows with a new `hook: true` field, carrying the fallback kit CSS reads them with and a description of what each one sizes. `TokenManifestEntry` gains that field. The theme README documents them, and `scripts/check-token-reads.ts` now reads the same list instead of holding its own copy.
  
  The manifest is where they belong rather than `tokens.css`, because a hook's contract is that no theme declares it: a `:root` value would outrank the fallback written beside every read, leaving two places that must agree forever, and `check:token-reads` would stop enforcing that the fallback is there. A test asserts the stylesheet declares none of them. The manifest already carries every token's type, default and description for tooling — forge's CSS-vars panel reads it — so the ten now list there beside the tokens, marked as the different thing they are.
- Updated dependencies [f644eac]
- Updated dependencies [626bace]
- Updated dependencies [b981856]
  - @weasel-js/paint@1.5.1

## 1.5.0

### Patch Changes

- 35e36b1: `--wzl-border-strong` now clears WCAG 1.4.11's 3:1 non-text contrast. It sat two
  ramp steps off `surface` and measured 1.3–2.4:1 in every mode; it is now
  `gray-400` in dark and `gray-500` in light, which passes against every surface.
  
  **Breaking:** `--wzl-border-raised` is removed. It was added for the same job, so
  it folds into `border-strong` — replace any reference to it. Checkbox, radio,
  slider, switch and toggle-bar edges get visibly stronger in both modes.

## 1.4.4

### Patch Changes

- d80a7eb: **`tokens.css` no longer sets a document font.** It was the one rule in the
  file that was not an inert custom property, and it re-typed the whole document
  — so an app with its own typography could not import the stylesheet at all and
  hand-wrote the `--wzl-*` bridge instead, which falls silently behind whenever a
  component starts reading a token the list does not carry. The rule moved to
  `fonts.css`, beside the `@font-face` declarations, which is the file that
  already meant "give me the kit's typography". A surface that wants both now
  imports both.
  
  **`--wzl-slider-track-tint` and `--wzl-slider-thumb-tint` are renamed to
  `--wzl-slider-track-mix` and `--wzl-slider-thumb-mix`.** They are the second
  argument of a `color-mix`, so they must be percentages; the old names read as
  colors, and setting one to a color invalidated the declaration and left the
  thumb unpainted with no error anywhere.
  
  **Slider size tokens carry their own defaults.** `--wzl-slider-track-h` and
  `--wzl-slider-thumb-size` were used bare, so unset the track had no height and
  the control was present, focusable, operable and invisible. An incomplete
  bridge now degrades to the wrong size instead of to nothing.
  
  **`ColorRow` and `NumberRow` take `onInput`.** `Slider` and `SliderRow` split
  the live value from the committed one; these rows had a single callback with
  nothing saying which semantics it had, so a consumer with an undo stack got one
  entry per tick. `ColorRow` also takes `onAlphaInput`. A row given one callback
  still fires continuously, as before.
  
  **`RangeSlider`'s track has no `min-width` floor.** The root is a column flex
  container, so `align-items` on it governs the horizontal axis and collapses the
  track — and the 80px floor turned that into a small slider that looked
  deliberate rather than a broken one that would have been found in seconds.
  
  **The property readout's width takes `--wzl-property-readout-w`,** rather than
  leaving a consumer to match the hashed class name.
  
  **labkit mints ids through a helper that checks for `crypto.randomUUID`.** It
  exists only in a secure context, and a LAN address is not one — so a lab opened
  on a phone or a tablet by IP threw on its first render and showed a blank page
  with nothing in reach to say why.

## 1.4.3

## 1.4.2

## 1.4.1

### Patch Changes

- 47c75ca: Stop five border and surface tokens resolving to their dark values in light mode.
  
  `--wzl-line`, `--wzl-line-subtle`, `--wzl-line-strong`, `--wzl-surface-hover` and `--wzl-surface-pressed` are authored as an alpha of `{color.fg}`, which varies by mode. They were emitted only into `:root`, and CSS substitutes a `var()` inside a custom property at the scope where that property is *declared* — so all five resolved once against `:root`'s dark `--wzl-fg` and inherited that frozen value into the light block. Every border in light mode was drawn in the dark palette's near-white.
  
  `build-tokens.ts` now walks each primitive's reference chain and redeclares any token that reaches a mode semantic inside every mode block as well as `:root`. The `:root` values are unchanged, so a surface with no `data-wzl-mode` set behaves exactly as before.
  
  Only the raw `tokens.css` + `data-wzl-mode` path was affected. `applyTheme` re-emits every token as a literal into one mode-scoped rule, so labkit and anything else under `ThemeProvider` was always correct — which is why the Foundations page's own light/dark comparison, which uses the raw sheet, was the one place showing it.

## 1.4.0

### Patch Changes

- 72b30cc: One skin for the kit's sliders and fields.
  
  `@weasel-js/ui` carried six slider treatments, three of which rendered the same
  bare `<input type="range">` with independently hand-authored pseudo-element rules.
  A new shared `range.module.css` is now the single source for that chrome, imported
  by `InlineRange` and by the property rows; a bare range inside a labkit `.lk-root`
  wears it too. New tokens carry the geometry: `--wzl-slider-track-h`,
  `--wzl-slider-thumb-size`, `--wzl-slider-track-tint`, `--wzl-slider-thumb-tint`.
  
  `Slider` — the multi-thumb canvas widget — keeps its own 24px chrome, since a
  gradient track needs a grabbable thumb, but gains `density="slim"` which drives its
  track and thumb from those tokens. `ZoomControl` uses it, so a lab's zoom no longer
  looks like a different design system from the panel beside it.
  
  `NumberField` gains `ghost`: transparent until focused, the readout treatment the
  property rows already had. `hideSteppers` alone still painted the full sunken box,
  which is why `ZoomControl`'s readout could not match a property row.
  
  Boxed fields size from `var(--wzl-field-h, var(--wzl-control-h))` and pad from
  `--wzl-field-pad-x`. Set `--wzl-field-h` on a container to change a whole panel's
  density; `PropertyList` sets its own, so property rows keep their 20px. The
  fallback form is deliberate — it resolves per element, so a toolbar's redeclared
  `--wzl-control-h` still reaches its fields. `--wzl-prop-field-height` is retired;
  nothing ever set it.
  
  `NumberRow` gains a `unit` suffix, matching `SliderRow`, and right-aligns its value
  so a column of numbers shares a decimal position.
  
  Behaviour changes worth knowing:
  
  - `InlineRange`'s thumb is 8px and translucent rather than 12px and solid.
  - Every boxed field focuses with the 1px ring the React Aria fields already used,
    replacing the property rows' bare outline; the colour chip gains a focus ring it
    never had, and the property-row select moves from `--wzl-accent` to
    `--wzl-focus-ring`.
  - A `PropertyRow` rendered outside a `PropertyList` no longer picks up the dense
    20px — density belongs to the container now. Every panel composes the list, so
    this shows only in isolated stories.
  - labkit's mark-title field renders with `Input` instead of a bare `<input>`, so it
    no longer shows user-agent chrome. Its `onChange` now receives the string value.
  
  Removes `--wzl-track-bg`, `--wzl-track-border`, `--wzl-thumb-fill`,
  `--wzl-thumb-border` and `--wzl-thumb-text`, which nothing read.
  
  A number leaf declares its display suffix with `.suffix('px')`, which `ControlPanel`
  passes to the row. `unit` on a leaf keeps its existing meaning — the
  `{ toDisplay, fromDisplay, suffix }` conversion descriptor `SelectionPanel` reads —
  and `ControlPanel` does not interpret it.
- 53ffca9: `gen:tokens` honors `WZL_TOKENS_OUT_DIR`, so the determinism check generates
  into a temp dir and diffs rather than overwriting `tokens.css`, `themes.ts` and
  `manifest.ts` while other tests in the same vitest project are reading them.

## 1.3.0

### Patch Changes

- 0769eea: Widen the design-token scale: six font-size ranks in place of two, one
  font-weight ladder (300/500/700) shared by both themes rather than two that
  disagree, line-height and letter-spacing tokens where there were none, a pill
  radius, and a shadow token.
  
  Additive except for two removals. `--wzl-font-weight-light` is gone; use
  `--wzl-font-weight-normal`. `--wzl-font-weight-medium` resolves to 500 rather
  than 350 under the base theme, so anything that pinned itself to the old value
  will render heavier.
- c534ff5: Give every control one height, and stop labkit styling weasel-ui by load order
  
  `--wzl-control-h` described itself as the height of a button, input or select
  and claimed 28px, while `Select`, `Input`, `NumberField` and `ComboBox` each
  hard-coded 24px. Nothing enforced the token, so the two numbers had drifted
  apart unnoticed. The four controls read the token now and the token is 24px,
  which is what they already rendered. `ToggleBar` moves off `--wzl-tb-height`
  onto `--wzl-control-h` — a segmented control is a control, not the strip a row
  of them sits in — and its `height` prop writes a private variable so setting it
  cannot cascade into children. `--wzl-tb-height` stays 28px: it sizes a strip
  that *contains* controls, and 24px there would clip the focus ring of a 24px
  control inside it.
  
  In labkit, a class handed to a weasel-ui component through `className` landed
  beside that component's CSS-module class at equal specificity, so whichever
  stylesheet was injected last won. Labkit's element defaults now score (0,0,0)
  so a component always paints its own controls, and deliberate overrides carry a
  `.lk-root` prefix that wins on purpose. That fixes a zoom readout whose field
  had stretched over its own buttons, hiding the leading "10" of "100%".
  
  Also in labkit: `<Lab>`'s nebula backdrop was covered by an opaque shell and had
  never been visible; a trial's config panel was crushed to 60px of a 270px panel
  by its sidebar extras; and the lab header wrapped to three lines because a
  `Select` swallowed the row's slack while the mode toggle compressed past its own
  labels.
  
  `LabProps` gains `footer`, which had no route short of building `LabShell`
  yourself. `LayerCapability.ids` accepts a full `LayerDescriptor` as well as a
  bare string, so a layer can carry a label distinct from its canvas id and be
  marked `alwaysOn` — both already honoured by the layer list, neither
  expressible. Existing `string[]` declarations still typecheck. `Instrument`
  gains a third type parameter for a job's item type, which had been pinned to
  `never`; TypeScript infers all three or none, so a `defineInstrument` call that
  names state and config must name the item type too.

## 1.2.0

## 1.1.0

### Patch Changes

- 2d30a32: A theme redefined under a name it already used now replaces its CSS

  `applyTheme` cached emitted rules on `theme.name::mode` and skipped anything
  already seen. `defineTheme` takes a caller-supplied name and enforces no
  uniqueness, so an edit-and-reapply — a module re-evaluated by HMR, a theme
  editor rebuilding its theme — produced a new `Theme` under the same name and
  was swallowed as a cache hit, pinning the first token values for the life of
  the page.

  The cache now holds the rule text it published for each key and republishes
  when it differs. Rewriting the sheet rather than appending keeps it the size
  of the theme set, so a theme reapplied under one name cannot stack rules.

  `resolveTheme` consequently runs on every `applyTheme` call rather than once
  per name. That call happens when the theme or mode changes, not per frame.

## 1.0.4

## 1.0.3

### Patch Changes

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

## 1.0.2

## 1.0.1

## 1.0.0

### Minor Changes

- 5debfac: labkit's theming collapses into the shared system.

  **Breaking.** `@weasel-js/labkit/theme-light.css` and
  `/theme-interstellar.css` are gone, and so are the 42 `--lk-*` custom
  properties — component styles read `--wzl-*` now. `<Lab>` and `<LabShell>`
  take `mode` (`"auto" | "light" | "dark"`) instead of `theme`
  (`"auto" | "light" | "interstellar"`); a stored `"interstellar"` preference
  hydrates as `"dark"`. `LabTheme` is now `LabMode`, and the store's `setTheme`
  is `setMode`.

  `interstellar` is exported as a `Theme` value — authored as a DTCG document,
  loaded through `loadDTCG`, extending the built-in theme. It overrides values
  only: labkit's font weights, radius and glass blur differ from weasel's, and
  `extends` rebases everything else.

  Fixes three sets of references that had no definition and silently fell back
  to hardcoded light-mode values or to nothing, which is why `LayerList`,
  `Palette`, `DragGhost`, `ControlPanel` and `CanvasStack` did not follow the
  theme.

  `@weasel-js/theme` gains the token groups labkit contributed: a four-step
  spacing scale, three z-layer constants, a ten-color categorical swatch set,
  `--wzl-backdrop`, `--wzl-control-h`, `--wzl-glass-blur`, `--wzl-radius-lg`,
  `--wzl-font-size`, `--wzl-font-size-sm` and `--wzl-font-weight-medium`.
  `ThemeProvider` accepts `className` and `style`, so its wrapper can be the
  consumer's own layout element instead of an extra div inside it.

- 6855465: Themes are values you can define, extend, and apply.

  `defineTheme` / `resolveTheme` / `applyTheme` / `loadDTCG`, plus a React
  binding at `@weasel-js/theme/react`. A theme extends the built-in one by
  default, so a partial theme can't be incomplete; overriding a primitive
  rebases every alias that references it. `applyTheme` stamps data attributes
  and adopts a rule block rather than writing inline properties, so the cascade
  still does the work and per-subtree overrides are just a different theme name.

  The WebGL HUD no longer reads CSS custom properties through
  `getComputedStyle`. It receives the same resolved record the stylesheet was
  built from, which also makes headless rendering themeable for the first time.
  `readTokens` and `ResolvedTokens` are gone from `@weasel-js/hud`; use
  `ResolvedTheme` and pass a theme to `attach`.

  The sixteen deprecated `--wzl-*` aliases are removed (264 call sites migrated).
  Three were never aliases and became real semantics: `--wzl-fg-inverse`,
  `--wzl-surface-hover`, `--wzl-surface-pressed`.

## 0.8.0

### Minor Changes

- 0d5cdc4: Design tokens are generated from a DTCG source.

  `packages/theme/tokens/` is now the only hand-edited token artifact. One
  generator emits `tokens.css`, the TS theme objects, the `TokenName` union, and
  the Storybook token manifest, replacing a hand-written stylesheet, a
  hand-mirrored `DEFAULT_TOKENS` object, and two separate regex parsers that each
  re-derived the token list from CSS on disk. A determinism test fails if the
  committed output drifts from the source.

  The `color-mix()` tokens (`--wzl-line*`, the button hover/pressed fills) are now
  computed exactly on the JS side instead of being, per the old file's own header,
  "plausible hex approximations". CSS output still emits `color-mix()` so a
  downstream override of the referenced token keeps tinting.

  Modes are selected with `data-wzl-mode` (was `data-theme`), and are declared
  per-theme in the DTCG source rather than as hand-restated selector blocks.

  Oswald and Inter now ship with the package under OFL 1.1 and load via a new
  opt-in `@weasel-js/theme/fonts.css` entry; `tokens.css` no longer `@import`s a
  stylesheet from `fonts.googleapis.com`. labkit consumes the same font files
  instead of its own copy — which it had been publishing with no license file,
  no `OFL.txt`, and no attribution — and gains the `LICENSE` it was missing. Its
  `@font-face` also no longer declares a `100 900` weight axis; Oswald's real
  range is `200 700`.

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

## 0.7.0

## 0.6.0

## 0.5.1

## 0.5.0
