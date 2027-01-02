# @weasel-js/prefs-schema

## 2.1.0

### Major Changes

- 59d65b8: A group's own `from: 'group'` test reads a leaf in that group, so a mounted feature group can carry its own switch.
  
  The resolver, `checkPrefConditions`, the schema editor's marks, `conditionGroupAt`, and `rebaseValuePaths` all read it that way. A group whose own test meant a leaf beside the group now names it from the root:
  
  ```ts
  // before: read view.on
  pref.group('Feature', { on, axis }, { enableIf: { from: 'group', path: 'on' } }); // mounted at view.feature
  // now that reads view.feature.on; for view.on write
  pref.group('Feature', { on, axis }, { enableIf: { path: 'view.on' } });
  ```
  
  <!-- entry: breaking fix -->

### Minor Changes

- 53e2f67: A prefs dropdown can offer color ramps, each drawn as a gradient swatch in the list and on the trigger. `pref.ramp` builds one:
  
  ```ts
  pref.ramp('Heat colors', 'ice', {
    ice: ['#12233a', '#a9e2f3'],
    gray: { colors: ['#000', '#fff'], space: 'srgb' },
  });
  ```
  
  Its value is the ramp's key. Any enum option may carry a `ramp` of its own. `@weasel-js/ui` exports the swatch as `RampSwatch`, and `@weasel-js/paint` its CSS as `colorRampCss`.
  
  <!-- entry: rank=10 new api -->
- 8466b4a: `prefSwitchOf` is exported, so code building a `PrefOwner` for `prefStatusIn` can fill its `switchOf`.
  
  <!-- entry: api -->
- 8199441: A union whose `tag` is dotted (`'paint.type'`) reads and writes its tag as a field of a field. Its picker, its stored value, and which variant's conditions apply now agree, and `prefTaggedAs(union, value, key)` sets the tag that way.
  
  <!-- entry: fix api -->
- 02a2376: An object leaf holding a scalar its `fromScalar` lifts (a stroke stored as `'#ff0000ff'`) shows the lifted object's fields in its controls, as an edit to one of them already read it. `prefObjectOf` answers what an object leaf's value reads as.
  
  <!-- entry: fix -->
- 80fcc86: `@weasel-js/prefs-schema` exports the helper types its path and value types are built from.
  
  They include `PrefFlatFieldsOf`, `PrefNestedFields`, `PrefHeldValueOf`, and `PrefUnsetValueOf`.
  
  <!-- entry: rank=-10 api -->
- 42781b6: A library can describe its tunable params as plain JSON with `ParamShape`, and read their starting values with `paramDefaults`.
  
  A param is a `number` (`min`, `max`, `step`, `suffix`), `boolean`, `enum` (bare or `{ value, label }` options) or `color` (`alpha`), each with an optional `label`, `description`, `default` and `auto`; a `group` nests params under one key. A runtime library imports the types from `@weasel-js/prefs-schema` without taking in a store, React or labkit.
  
  ```ts
  import { type ParamShape, paramDefaults } from '@weasel-js/prefs-schema';
  
  export const PARAMS = {
    count: { kind: 'number', label: 'Cells', default: 48, min: 6, max: 160, step: 1 },
    tint: { kind: 'color', default: '#ffd27a' },
  } as const satisfies ParamShape;
  
  paramDefaults(PARAMS); // { count: 48, tint: '#ffd27a' }
  ```
  
  <!-- entry: rank=5 new api -->
- 5fc12ae: `prefTagLeafOf(union)` returns the enum leaf a union's tag field reads as, with an option per variant labeled with its name.
  
  <!-- entry: api -->
- 724529e: A string field shows stored text longer than its `maxLength` cut as the schema reads it, never splitting a surrogate pair. `prefStringHeld` answers what a string leaf reads a text as.
  
  <!-- entry: fix -->
- ee76792: A group whose `enableIf` reads a field of an object leaf in it (`feature.opts.on`) keeps that field, and the object holding it, live while the rest of the group is disabled, so the switch can turn the group back on.
  
  `PrefOwner` takes an optional `switchOf`, the owner whose condition spared the leaf only on the way to a field inside it; `prefStatusIn` keeps everything else under that leaf disabled.
  
  <!-- entry: fix api -->

### Patch Changes

- ffa1c8f: An alias of a toggle action draws pressed while the action's `activeIf` holds, as the action's own button does.
  
  `applyPrefConditions` now names the alias in `active` too.
  
  <!-- entry: fix -->
- 72a19a3: A row drawn through a prefs alias shows the alias's own `disabledReason` and `icon` where it gives them, and hides only when the alias is `hidden`, never because its target is.
  
  <!-- entry: fix -->
- aa72563: A prefs condition comparing against `Infinity` or `NaN` is malformed, and `checkPrefConditions` reports it, since JSON would write the number as `null` and change what the condition means.
  
  <!-- entry: fix -->
- 610ea19: `PrefCondition` refuses an object mixing two forms, such as `{ path: 'ready', all: [] }`, which `isPrefCondition` already rejected at runtime. Code telling the forms apart with `'all' in condition` now reads `condition.all !== undefined`.
  
  <!-- entry: fix -->
- 5c0d3ec: A prefs condition that contains itself is malformed: `checkPrefConditions` reports it and resolving the schema leaves it alone, where both used to overflow the stack.
  
  <!-- entry: fix -->
- d8aa140: A prefs condition whose `all`, `any`, or `in` array has a hole is malformed, and `checkPrefConditions` reports the missing part.
  
  <!-- entry: fix -->
- fe7bbd5: A prefs schema with an empty key among a group's children throws when its leaves are listed, as opening a store does, since a leaf under that key would share its path with one beside the group.
  
  <!-- entry: fix -->
- fac8426: A condition on an encoded setting that holds nothing reads it as its encoding reads nothing stored, so a row testing an unset switch that shows on is drawn.
  
  <!-- entry: fix -->
- e1fec2f: An enum option given to `pref.enum` or `pref.ramp` as its value alone is labeled with its first letter raised when that letter lies outside the Basic Multilingual Plane (`𐐨` labels as `𐐀`).
  
  <!-- entry: fix -->
- 7e019d2: `resolvePrefGroupConditions` leaves an app-defined leaf's own `variants`, `children`, `members`, and `item` as the app wrote them, walking only the fields a leaf's kind gives schema meaning.
  
  <!-- entry: fix -->
- 475f423: A prefs schema with an integer key (`'1'`, `'12'`) is refused when its leaves are walked. An object lists such keys first and in numeric order, so no schema order could place them.
  
  <!-- entry: fix -->
- a2f3c59: `prefDisplayBounds` rounds a bound inward however little it passes a shown place, so a stored minimum of 1.0000000001 shown with no decimals is 2, never a value below the leaf's minimum.
  
  <!-- entry: fix -->
- 23c8ec1: `prefDisplayBounds` reads a decreasing unit's direction from a step inward of a lone bound when the leaf has no default, so a clearable leaf with only `min: 2` under `1 / x` shows a maximum of 0.5 and its endless end on the right side.
  
  <!-- entry: fix -->
- 9c1e57d: `filterPrefSubtree` finds an unnamed alias whose target is gone by `Alias`, the name its row is drawn under.
  
  <!-- entry: fix -->
- 2afbe49: `nestPrefValues` no longer changes the objects it is given: a path under a value it put in, as `'panel.zoom'` under `panel`, is written in a copy of that value, and a frozen value no longer throws.
  
  <!-- entry: fix -->
- 67428c7: `prefDisplayBounds` gives a number leaf under a linear unit with a large `offset` the step its `scale` alone makes, so a step of 0.1 shown to two places stays 0.1 rather than 0.11.
  
  <!-- entry: fix -->
- 24f2bc1: `isPaint` refuses a built-in paint missing a field it is drawn from, such as a gradient with no stops, so a paint setting stored that way reads as its default rather than crashing its swatch.
  
  <!-- entry: fix -->
- eeaebeb: `paramDefaults` takes a valid enum value from `defaults` even where the param's inline `default` is no longer one of its options.
  
  <!-- entry: fix -->
- b841367: `paramDefaults` throws when a group's given default, or the `defaults` argument itself, is not an object.
  
  <!-- entry: fix -->
- 7a89e7c: The `pref` builders keep the name, default, action, or group passed as their arguments when the options object also holds one.
  
  <!-- entry: fix -->
- ec447bb: An alias no longer takes its target's `pair` or `heading`, which place the target among its own neighbors; it uses the `pair` or `heading` it gives itself, if any.
  
  <!-- entry: fix -->
- c91fc30: An alias that gives its own name no longer takes the target's access letter, which its name may not hold; it uses its own `access`, if it has one.
  
  <!-- entry: fix -->
- 72f5778: An alias that gives its own name no longer shows the target's `short` forms where room runs out; it shows its own `short`, if it has one.
  
  <!-- entry: fix -->
- d0e93de: `applyPrefConditions` documents that `shown` is the schema `resolvePrefGroupConditions` gives. With a group test, that is not the schema passed in.
  
  <!-- entry: fix -->
- 5cb0c37: Settings paired in a chain, each naming the next, share one row under the first one's label.
  
  <!-- entry: fix -->
- bc2c543: Clearing a nested field of an object preference (`nib.angle`) keeps a plain value held where its parent field would be (`nib: 4`).
  
  <!-- entry: fix -->
- 816f139: A clearable setting stored as `null` loads as cleared rather than as its default, in a prefs store and in a lab's hydrated config.
  
  <!-- entry: fix -->
- c38fe9f: A validator that turns `-0` into `0` for a field, a map value, or a list entry is honored there as it is for a leaf on its own.
  
  <!-- entry: fix -->
- b3a99c5: A condition on a field from the schema beneath a panel decodes it by that schema's variant and siblings, not the panel's.
  
  <!-- entry: fix -->
- d8b9fbd: A condition on a clearable setting holding nothing reads it as cleared, as its field shows it, rather than as its default.
  
  <!-- entry: fix -->
- 93e54b8: A condition reading a path inside a list or a map that declares no `item` reads the stored value there instead of throwing.
  
  <!-- entry: fix -->
- 31cc3ed: A condition on a path where a panel shows only a label, over a schema with a setting at that path, reads the setting.
  
  <!-- entry: fix -->
- 559832b: A condition on an encoded field of an object setting holding a scalar decodes it against the siblings the scalar lifts to.
  
  <!-- entry: fix -->
- 7a89d33: A condition reading a list, or an entry of one, sees the list held to its `minItems` and `maxItems` as the store reads it.
  
  <!-- entry: fix -->
- 9a0f9f5: A condition on a list or map entry that does not exist reads nothing there, even where the item's encoding reads absence as on.
  
  <!-- entry: fix -->
- f00693b: A condition or status at `style.border.width` reads the `style.border` leaf over a `style` leaf beside it, in either order.
  
  <!-- entry: fix -->
- 7032e87: A condition on a field nested inside an object field (`style.nib.angle`, `style.fill.width`, `style.phases.0`) reads the default of each field on the way that the stored object omits, as the form shows it.
  
  <!-- entry: fix -->
- da7f28d: A condition on a split object field or list or map entry reads the value its selector names, as a split top-level setting does.
  
  <!-- entry: fix -->
- 5fe275b: A condition on a map, object, union, or app-defined setting with no `scopes` reads a value with `$by` and `$in` keys as itself.
  
  <!-- entry: fix -->
- b6f79b9: A condition on a split setting from the schema beneath a panel picks its option by the selector as the panel reads it.
  
  <!-- entry: fix -->
- 448936c: A condition reads a leaf or an entry holding `null` as its default, as the control over it shows it, except a paint's `null`, which is no paint.
  
  <!-- entry: fix -->
- a7138a3: A condition on a field an object omits reads the field's own default, as the form draws it. A field no leaf describes reads as absent.
  
  <!-- entry: fix -->
- 9c64ba1: A condition on a union setting whose stored tag names no variant reads the union's default, its tag and its fields, as the form shows it.
  
  <!-- entry: fix -->
- 6a16ff7: A condition on a split value stored for a setting that no longer declares its selector reads the option it names, as the store does.
  
  <!-- entry: fix -->
- 28cf904: A condition on a field of an object setting holding a scalar it cannot lift reads the field empty, as the form shows it.
  
  <!-- entry: fix -->
- 6f60f27: `prefDisplayBounds` orders the bounds of a decreasing unit that has no finite value at stored 0 or 1, such as a log over an offset range, low end first, and flips `endless` and `stops` to match.
  
  <!-- entry: fix -->
- ceafadf: A number field under a unit with `places` rounds its shown `min` up and its shown `max` down, so it never stores past the leaf's bounds.
  
  <!-- entry: fix -->
- b859989: A number leaf under a nonlinear unit, such as decibels, gets a finite display step, measured where the leaf sits.
  
  <!-- entry: fix -->
- 1d4c591: `prefDisplayBounds` returns `stops` ascending under a decreasing unit, as it does `min` and `max`.
  
  <!-- entry: fix -->
- 22ae261: The value type of a union preference nests a dotted field key as it is stored: a `'nib.angle'` field reads as `nib.angle`, not as a property named `'nib.angle'`.
  
  <!-- entry: fix -->
- e0442f9: `prefStatusAt` reads a map key that holds a dot (`regions.us.east.on`) as the whole key. It takes the longest key whose rest names a field of the item, so that field answers by its own conditions.
  
  <!-- entry: fix -->
- 7043d95: `applyPrefConditions` no longer names a group or a section it drops for having nothing left to draw in `hidden` or `disabled`.
  
  <!-- entry: fix -->
- dcb8e73: `applyPrefConditions` drops a group or a section that holds no members at all, unless `keepEmpty` is set.
  
  It already dropped one its conditions emptied, so a form no longer draws a bare heading for one that starts out empty.
  
  <!-- entry: fix -->
- f7f83ed: A typed prefs store types a boolean or enum preference with an `encoding` by what the encoding stores, so its getter no longer promises a boolean or an option it does not return.
  
  <!-- entry: fix -->
- 83c813c: A condition reading a list or map entry that holds nothing reads the item's auto value where the item starts auto, and its `defaultScope` where it has one, as a leaf outside a list reads.
  
  <!-- entry: fix -->
- 2047256: A switch an item's `enableIf` reads in one entry from the root (`rows.0.on`) stays live. `applyPrefConditions` spares it in every entry it marks, and `prefStatusAt` still answers each entry exactly.
  
  <!-- entry: fix -->
- e315ad7: A list or map entry that is off keeps the field its item's `enableIf` reads shown, even when the item has a `showIf`.
  
  <!-- entry: fix -->
- d05fc2e: A switch inside a list's or a map's entry spares only the way to it. The entry's other fields, and the other entries, stay disabled by the `enableIf` that reads it.
  
  <!-- entry: fix -->
- 6cc9adf: A field only one variant of a list's union item disables, hides, or lights up is marked per entry. `applyPrefConditions` leaves it to `applyPrefEntryConditions`, which marks it for the entries holding that variant, root conditions included.
  
  <!-- entry: fix -->
- 5b37029: The first write to a setting newly split by a closed list changes only the option written: an option the list proposes a value for keeps reading the value stored before.
  
  <!-- entry: fix -->
- 6b22a97: A prefs schema key starting with `#` is refused when its leaves are walked. A section's path in `disabled` and `hidden` begins its step that way, so a leaf, field, or section member keyed like one could share its mark.
  
  <!-- entry: fix -->
- e7c1475: A stored value of a `list` or `map` setting declared with no `item`, which an app's own renderer draws, reads as stored instead of throwing.
  
  <!-- entry: fix -->
- 4020ef0: A hole in a stored list reads as the list's item reads a missing value, its default for most items, rather than staying a hole.
  
  <!-- entry: fix -->
- 98f566f: A number leaf's `minAt` or `maxAt` that reads as `NaN` leaves the declared `min` or `max` in place, so the value is still clamped.
  
  <!-- entry: fix -->
- e78bc09: Of two switches inside one object leaf, the object's own decides what in it stays live. A field its failed `enableIf` disables stays disabled, and its switch stays live so it can be turned back on.
  
  <!-- entry: fix -->
- 2f41a72: A setting split by nested selectors blends its options by the ratio of their weights even where the weights' product would overflow.
  
  <!-- entry: fix -->
- e245e8c: A number leaf's `minAt` and `maxAt` stay inside its declared `min` and `max`, so its value and slider never get a minimum above the maximum.
  
  <!-- entry: fix -->
- d7c9dcd: A typed prefs store accepts the path of a leaf or group under a numeric key, such as `get('1')` for `pref.group('Levels', { 1: pref.number('Level 1', 5) })`.
  
  <!-- entry: fix -->
- 88f93fa: Setting one field of an `object` leaf holding an array lifts the array through `fromScalar` rather than spreading it.
  
  A class instance is read the same way: only a plain object is the leaf's object form, as when its value is read.
  
  <!-- entry: fix -->
- 69c09b7: An `object` leaf whose `fromScalar` throws on a stored scalar reads and edits from its `default`, as repair already does, instead of throwing out of a condition or a field edit.
  
  <!-- entry: fix -->
- 104d5e9: A typed prefs store types an object preference by its fields, each optional, so it accepts any value those fields allow rather than only the shape of its default.
  
  <!-- entry: fix -->
- 5b1f4b4: A condition reading a field of a list or map entry that its own schema leaves undescribed reads it through the schema it is drawn over, where that schema describes the field.
  
  <!-- entry: fix -->
- dbc4b2e: A store reads a setting's override lists from its declaration each time, so a scope given `overrides` after the setting was first read is closed in every store opened after.
  
  <!-- entry: fix -->
- b5c0034: `prefReader` reads a split leaf as its selected option's value, and a leaf that starts auto as its `auto.value`.
  
  With nothing stored, a split leaf reads its `defaultScope`, and an auto one never its `default`, so a `showIf` or an `enableIf` judged through it answers as the form shows the leaf.
  
  <!-- entry: fix -->
- 78f5094: `prefReader` reads a split leaf whose selector is split by it back as having no selection, where it overflowed the stack.
  
  <!-- entry: fix -->
- 4767214: A stored scalar for an object leaf with `fromScalar` loads with its lifted fields repaired, or as the default when it lifts to no object.
  
  <!-- entry: fix -->
- 2e40a39: A condition that reads a field of a list or map entry by its full path (`phases.0.hold`) finds the item's default where the entry omits the field or holds nothing, as a condition reading the entry does.
  
  <!-- entry: fix -->
- bad773c: `prefScopeValue`, a store's reads, conditions, and the store's CSS read a fallback that is itself a scope as it is, without resolving it again.
  
  <!-- entry: fix -->
- 0dbfda2: A switch under a section is spared by the `enableIf` that reads it. A disabled object or section whose switch sits in a section under it can be turned back on, as one whose switch sits directly in it can.
  
  <!-- entry: fix -->
- 1bee2a8: `prefStatusAt` narrows an alias inside an object, a union, a list, or a map leaf by the leaf it shows.
  
  While that leaf is hidden or disabled, so is the alias, as `applyPrefConditions` has it.
  
  <!-- entry: fix -->
- e74e060: `prefStatusAt` reads a union field only from the variants the value holds. A field only another variant declares answers by the union's own status, as `applyPrefConditions` has it.
  
  <!-- entry: fix -->
- ebff051: A number slider's stops stay within its shown range when a unit's `places` would round a stop by an end past that end.
  
  <!-- entry: fix -->
- 528eb65: A field two variants of a union both have is shown, enabled, or active by the conditions of the variant the value holds, not by another variant's.
  
  <!-- entry: fix -->
- 459917e: A stored union value keeps the tag naming its variant when that variant declares a field of its own at the tag.
  
  <!-- entry: fix -->
- fcdd932: `resolvePrefUnit` keeps the methods of a unit written as a class. They are called on the instance, so a number field over one converts and formats rather than throwing.
  
  <!-- entry: fix -->
- 133c8ae: A unit field with a large offset stores a typed short decimal exactly.
  
  <!-- entry: fix -->
- a6f504a: A unit's decimal places past 100 show as 100 rather than failing to render. The schema editor's Unit places field refuses a count past 100.
  
  <!-- entry: fix -->
- f75201f: A unit field reads a value typed with its own suffix in the unit it shows. That holds even where `prefUnit`'s system or the unit's `accepts` gives the suffix another scale.
  
  <!-- entry: fix -->
- b13b028: `prefDisplayBounds` gives a number leaf without a unit its `stops` in ascending order and held to its `min` and `max`, as it does for a leaf with one.
  
  <!-- entry: fix -->
- 4b6cde3: The once-per-path warning for a condition read from its group, never resolved to a root path, remembers a bounded number of paths, so schemas with generated paths no longer grow it without end.
  
  <!-- entry: fix -->
- 24c5451: A typed prefs store includes `undefined` in the value of an enum defaulting to `undefined` and of a leaf opting into `auto` with no `auto.value`, both of which read `undefined` unset.
  
  <!-- entry: fix -->
- 2ed7a07: A union variant's own `enableIf` and `showIf` disable and hide its fields, in `applyPrefConditions` and `prefStatusAt` alike.
  
  <!-- entry: fix -->
- cc51145: `visiblePrefSubtree` drops `hidden` fields inside a union's variants and a list's or a map's item, as it does in an object.
  
  <!-- entry: fix -->
- 5bafe8a: `resolvePrefGroupConditions` and `applyPrefConditions` type their schema as a `PrefGroup` or a `PrefSection`, as given, rather than as the exact type passed in, which still promised the `from: 'group'` tests and paths the resolver rewrites.
  
  <!-- entry: fix -->
- c8a7baf: A prefs form draws an `enum` setting declared without `options` as a placeholder naming what it lacks, and a store reads its stored value as stored, rather than either throwing.
  
  <!-- entry: fix -->
- Updated dependencies [c548ce2]
- Updated dependencies [0d047f2]
- Updated dependencies [31a3d8b]
- Updated dependencies [290f25d]
- Updated dependencies [6452970]
- Updated dependencies [fe1bbf6]
- Updated dependencies [5c2ce58]
- Updated dependencies [621d6c9]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [46c1467]
- Updated dependencies [3c4bc97]
- Updated dependencies [d0c5a1a]
- Updated dependencies [285a0ac]
- Updated dependencies [bee2a8d]
- Updated dependencies [ac0af96]
- Updated dependencies [e517eed]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [e5d583a]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [e306828]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [76886ea]
- Updated dependencies [91055b6]
- Updated dependencies [26341fa]
- Updated dependencies [cad98c3]
- Updated dependencies [cb7ad80]
- Updated dependencies [801204f]
- Updated dependencies [48ccdb1]
- Updated dependencies [e285ec7]
- Updated dependencies [61f2528]
- Updated dependencies [b7ea457]
- Updated dependencies [8b6bba6]
- Updated dependencies [8e3527b]
- Updated dependencies [a76c483]
- Updated dependencies [704c0c8]
- Updated dependencies [0afaadf]
- Updated dependencies [0ecdd5b]
- Updated dependencies [8b3fb93]
- Updated dependencies [f7416f9]
- Updated dependencies [616974e]
- Updated dependencies [be21bde]
- Updated dependencies [4bddb6a]
- Updated dependencies [86f1d48]
- Updated dependencies [053cdee]
- Updated dependencies [81a83a1]
- Updated dependencies [b2da06e]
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
- Updated dependencies [b97f636]
- Updated dependencies [476e28f]
- Updated dependencies [2bdceae]
- Updated dependencies [5ba1220]
- Updated dependencies [595b4b3]
- Updated dependencies [b9b9dfb]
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
- Updated dependencies [6e41119]
- Updated dependencies [1ad64bc]
- Updated dependencies [8b78157]
- Updated dependencies [018275c]
- Updated dependencies [ddbbc6c]
- Updated dependencies [5a449cb]
- Updated dependencies [cc9177b]
- Updated dependencies [1496de1]
- Updated dependencies [d4df8c5]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [97715e0]
- Updated dependencies [c3f4933]
- Updated dependencies [6fd967f]
- Updated dependencies [dd7e02e]
- Updated dependencies [5b28246]
- Updated dependencies [d52f8e7]
- Updated dependencies [9314f28]
  - @weasel-js/quantity@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0
  - @weasel-js/icons@2.1.0

## 2.0.0

### Major Changes

- 4b3a525: A linear pref unit names its decimal places `places`, as quantity's displays do; it was `precision`.
  
  The rename covers `PrefLinearUnit`, `ResolvedPrefUnit`, and the options of `prefUnit` and `unitScopedPrefUnit`.
  `PrefSchemaEditor` writes `places`. Drafts and submissions it saved with `precision` still open with the same
  rounding: they are read as `places` when loaded, and written as `places` from then on.
  
  ```ts
  // before
  const degrees = prefUnit(ANGLE_RADIANS, 'deg', { precision: 1, suffix: '°' });
  const percent: PrefLinearUnit = { scale: 0.01, precision: 0, suffix: '%' };
  // after
  const degrees = prefUnit(ANGLE_RADIANS, 'deg', { places: 1, suffix: '°' });
  const percent: PrefLinearUnit = { scale: 0.01, places: 0, suffix: '%' };
  ```
  
  <!-- entry: breaking api data -->
- 15e923d: `PrefGrade` is removed: an action leaf's `grade` is `Grade` from @weasel-js/registry, the same type theme and ui use.
  
  ```ts
  import type { Grade } from '@weasel-js/registry'; // was: import type { PrefGrade } from '@weasel-js/prefs'
  ```
  
  <!-- entry: breaking -->
- 9057ecb: `prefNumberAt` is renamed `prefBoundedNumber`: it takes a reader, not a path.
  
  ```ts
  // before
  const n = prefNumberAt(leaf, read);
  // after
  const n = prefBoundedNumber(leaf, read);
  ```
  
  <!-- entry: breaking api -->
- 1c43dbf: `prefShownValue` is renamed `prefDecodedValue`: it reads a stored value through the leaf's `encoding`, with no fallback to the default.
  
  ```ts
  // before
  const shown = prefShownValue(leaf, stored);
  // after
  const shown = prefDecodedValue(leaf, stored);
  ```
  
  <!-- entry: breaking api -->
- d01d5a2: `prefAsBox` is renamed `prefDrawsAsBox`, since it is a predicate.
  
  ```ts
  // before
  if (prefAsBox(group.as)) drawBox(group);
  // after
  if (prefDrawsAsBox(group.as)) drawBox(group);
  ```
  
  <!-- entry: breaking api -->
- 594d4ce: `pairRowsOf` is renamed `prefPairRows`, like every other prefs-schema export.
  
  ```ts
  // before
  const rows = pairRowsOf(leaves);
  // after
  const rows = prefPairRows(leaves);
  ```
  
  <!-- entry: breaking api -->
- e7bee92: `PREF_STATUS` is renamed `ROOT_PREF_STATUS`: it is the status a schema's root sits in.
  
  ```ts
  // before
  let status = PREF_STATUS;
  // after
  let status = ROOT_PREF_STATUS;
  ```
  
  <!-- entry: breaking api -->
- bef9c67: `prefScopeSelectors` is renamed `prefStoredSelectors`: it reads the selectors a stored value is split by, not the ones a pref declares.
  
  ```ts
  // before
  const by = prefScopeSelectors(held);
  // after
  const by = prefStoredSelectors(held);
  ```
  
  <!-- entry: breaking api -->
- 2668893: `prefLeafValue` is renamed `prefValueOrDefault`: it returns the held value, else the leaf's default.
  
  ```ts
  // before
  const shown = prefLeafValue(leaf, held);
  // after
  const shown = prefValueOrDefault(leaf, held);
  ```
  
  <!-- entry: breaking api -->
- d268d21: The functions that read or write a value at a dotted path drop `Path` from their names, as the kit's `…At` functions do.
  
  prefs-schema's (and prefs') `prefValueAtPath` is `prefValueAt`, and `assignPrefValueAtPath` is `assignPrefValueAt`. labkit's `valueAtPath`, `withValueAtPath` and `schemaNodeAtPath` are `configValueAt`, `withConfigValueAt` and `schemaNodeAt`.
  
  ```ts
  // before
  const v = valueAtPath(config, 'grid.size');
  const next = withValueAtPath(config, 'grid.size', 12);
  // after
  const v = configValueAt(config, 'grid.size');
  const next = withConfigValueAt(config, 'grid.size', 12);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 4c8749c: A condition test can read its path from the group its node is declared in, so a settings group mounts anywhere.
  
  ```ts
  axis: pref.enum('Axis', 'x', ['x', 'y'], { enableIf: { from: 'group', path: 'on' } }), // reads <group>.on
  ```
  
  `applyPrefConditions`, `prefStatusAt`, `checkPrefConditions`, settings menus and labkit's `configFromPrefs` resolve these tests themselves. Code that evaluates a schema's conditions any other way resolves them first with `resolvePrefGroupConditions(schema)`, or `prefConditionInGroup(condition, group)` for one condition; one that reaches a reader unresolved warns. `checkPrefCondition` checks one against `site.group`, which the schema editor's marks and `PrefConditionEditor`'s new `group` prop supply (`conditionGroupAt` finds it).
  
  <!-- entry: api -->
- 5477214: New package `@weasel-js/prefs-schema`: the pref builders and leaf, group and section types, without the prefs store
  
  It holds the declaration half of `@weasel-js/prefs`: `pref`, `PrefGroup`, `PrefSection`, `PrefLeaf` and the other leaf kinds, units (`prefUnit`, `PX_UNIT`), conditions and leaf status, `repairPrefValue`, and `PresetDescription`. It depends on icons, paint, quantity and registry only, with no store, no storage and no React. A package that declares settings and leaves storing them to its host depends on this one:
  
  ```ts
  import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
  ```
  
  <!-- entry: new api -->
- 7e5b389: A schema's path and value types are exported from `@weasel-js/prefs-schema`, so code declaring a schema needs no store.
  
  That is `PrefPath`, `PrefAtPath`, `PrefValueAt`, `PrefValueOf` and `PrefFieldsOf`; `@weasel-js/prefs` still exports them too.
  
  <!-- entry: api -->
- 7e5b389: `PrefValuesOf<typeof group>` types the values a prefs group holds, so options can be typed from the schema that draws them.
  
  ```ts
  const grid = pref.group('Grid', { visible: pref.boolean('Shown', true), pitch: pref.number('Pitch', 8) });
  type GridValues = PrefValuesOf<typeof grid>; // { visible: boolean; pitch: number }
  ```
  
  <!-- entry: rank=10 new api -->
- 371b695: `usePrefGroup(store, path)` reads one prefs group as an object of its values, and writes the leaves a patch names.
  
  Its paths are typed by `PrefGroupPath`, and its value by `PrefValuesOf<PrefGroupAt<S, P>>`.
  
  <!-- entry: rank=5 api -->

### Patch Changes

- 2823dca: `PrefValuesOf` types a `clearable: true` number leaf as `number | undefined`, the value it holds once cleared. `pref.number` returns a leaf that is not clearable, so its value stays `number`.
  
  <!-- entry: fix -->
- a3b1735: `prefDisplayBounds` swaps the ends of a decreasing unit whose `places` round one stored unit to zero, so its min stays below its max.
  
  <!-- entry: fix -->
- bcc5c05: `nestPrefValues` no longer throws when a deeper path runs through a shorter one holding a number or string: the later entry wins.
  
  <!-- entry: fix -->
- e11a52e: Editing one field of an `object` leaf that holds nothing starts from the leaf's `default`, even when the leaf has `fromScalar`.
  
  <!-- entry: fix -->
- 3744131: Pref selectors, object fields and validator kinds named like `constructor` or `toString` read as absent, not as `Object.prototype` members.
  
  `weighScope`, `prefScopeValue` and `writeDeclared` treat such a selector as one the weights or selection leave out, `prefObjectField` returns `undefined` for such a field, and `repairPrefValue` runs no validator for such a kind.
  
  <!-- entry: fix -->
- 2e7bd80: `prefReader` over a section reads an unset path from the member keyed by the whole path, ahead of a member whose key only begins it.
  
  <!-- entry: fix -->
- 6c3e486: `repairPrefValue` repairs a dotted field of an `object` leaf (a stroke's `nib.angle`) where it is stored nested, as `{ nib: { angle } }`.
  
  <!-- entry: fix -->
- 7affd45: `prefStatusAt` answers a dotted object field (a stroke's `nib.angle`) by its own conditions, not those of a sibling keyed `nib`.
  
  <!-- entry: fix -->
- 470d4be: A condition reading a union's field decodes it by the variant held, even where another variant holds a list at that key.
  
  <!-- entry: fix -->
- Updated dependencies [5f856dc]
- Updated dependencies [84028cb]
- Updated dependencies [6cef61c]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [935346c]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [8257aa7]
- Updated dependencies [2338cee]
- Updated dependencies [158f868]
- Updated dependencies [ffcde61]
- Updated dependencies [19f8e39]
- Updated dependencies [c57e67c]
- Updated dependencies [201d32f]
- Updated dependencies [8e43f3f]
- Updated dependencies [5ffc43b]
- Updated dependencies [813a306]
- Updated dependencies [e0f4c91]
- Updated dependencies [df2ae04]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [e6871f1]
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
- Updated dependencies [8fb09ad]
- Updated dependencies [ba7e062]
- Updated dependencies [5202a9f]
  - @weasel-js/quantity@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/icons@2.0.0
