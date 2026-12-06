## A section label can shadow a backing preference used by a condition
- where: packages/prefs-schema/src/holding.ts:110 (prefSchemaHolding)
- scenario: A section puts an informational label at `mode`, and its backing group holds an enum at `mode` with default `advanced`. A condition testing `mode is advanced` is rejected as referring to a valueless leaf, and with no stored value the reader misses the enum default. The label has no value and the backing enum should answer for the path.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: schema ownership counts value-free leaves as value providers
- confidence: sure

## A backing scoped preference ignores a selector overridden by the foreground schema
- where: packages/prefs-schema/src/judge.ts:94 (prefReader)
- scenario: The backing group declares `mode` defaulting to `basic` and `gap` scoped by `mode`, with 4 for `advanced` and 1 for `basic`. A foreground section supplies `mode` with default `advanced`. With empty stored values, the layered reader returns `advanced` for `mode` but 1 for `gap`, because the delegated reader resolves the selector in the backing group alone.
- evidence: read
- severity: medium
- size: function
- cause: delegated reader owns selector resolution
- confidence: sure

## Conditions on cleared numbers can read the numeric default
- where: packages/prefs-schema/src/judge.ts:167 (unsetValue)
- scenario: A list item is a clearable number with default 5. Clear an existing entry, leaving it `undefined`. The list displays a blank entry through `prefValueOrDefault`, but a condition reading that entry as `is: 5` succeeds. The clearable number should read as unset.
- evidence: read
- severity: medium
- size: line
- cause: unset resolution ignores clearability
- confidence: sure

## A condition can receive a scope record in place of a nested field's number
- where: packages/prefs-schema/src/judge.ts:141 (fieldValue)
- scenario: An object's numeric field `gap` declares a scope by the root enum `mode` and a scoped default of 4 in advanced mode. With `mode: 'advanced'` and the object present but `gap` omitted, `prefReader` returns the entire scope record at `object.gap`, so a condition comparing it to 4 fails. Reading a top-level leaf with the same declaration selects 4. The same bypass happens for scoped list or map items through `entryValue`.
- evidence: read
- severity: medium
- size: function
- cause: nested reads bypass scoped value resolution
- confidence: sure

## An invalid union tag prevents the reader from reaching the default variant
- where: packages/prefs-schema/src/judge.ts:132 (fieldValue)
- scenario: A persisted fill has `type: 'legacy'` after that variant is removed. The union defaults to `{ type: 'solid', width: 2 }`. Repair returns that default, but a form condition using `prefReader` directly against the persisted values reads `fill.type` as `legacy` and `fill.width` as missing. The reader should expose the tag and fields of the default variant.
- evidence: read
- severity: medium
- size: function
- cause: invalid union values bypass the declared fallback
- confidence: sure

## A missing encoded collection entry can satisfy a condition as if it existed
- where: packages/prefs-schema/src/holding.ts:71 (insideLeaf)
- scenario: A boolean item is encoded with `read: value => value === 'on'`. For a map with no `office` entry, the reader correctly returns undefined for `switches.office`, but the item lookup still supplies the boolean encoding. The shown reader turns the missing entry into false, so `switches.office is false` holds as though the entry were present and switched off. The same happens at an index beyond the end of a list.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts, packages/prefs-schema/src/judge.ts
- size: function
- cause: collection item lookup supplies a decoder without checking entry presence
- confidence: sure

## Layered condition decoding can select a different union variant than the value reader
- where: packages/prefs-schema/src/judge.ts:94 (prefReader)
- scenario: A backing union at `fill` defaults to `{ type: 'linear', switch: 'on' }` and the linear variant's `switch` field decodes `'on'` to true. The foreground section declares an object at `fill` with default `{ type: 'radial' }` and no `switch` field. With nothing stored, `fill.switch` falls back to the backing union, but the shown reader gets the foreground object when it reads `fill` to choose the decoder. It skips the linear decoder and `fill.switch is true` fails. The decoder should use the variant of the value it is decoding.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: design
- cause: the backing read loses its schema context when resolving the decoder's dependencies
- confidence: sure

## A map entry with a period in its key cannot be read by a root-path condition
- where: packages/prefs-schema/src/judge.ts:147 (entryAt)
- scenario: The map editor accepts a key such as `example.com`. With a true value at that key, `prefReader` reads `hosts.example.com` as missing because it only tries `hosts.example` followed by `com`. The schema lookup likewise walks into the item at the wrong boundary. The condition API needs a way to name keys the map actually accepts.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/condition.ts
- size: design
- cause: unrestricted map keys share an unescaped path delimiter
- confidence: sure

## A malformed group override silently falls back to its member defaults
- where: packages/prefs-schema/src/params.ts:140 (defaultsIn)
- scenario: Pass `{ look: false }` for defaults where `look` is a group with a boolean member. The group recurses into false, every member appears missing, and the call silently uses the member defaults. The public defaults API promises that a supplied value of the wrong type throws.
- evidence: read
- severity: medium
- size: line
- cause: group overrides skip type validation
- confidence: sure

## A valid enum override cannot replace an invalid inline default
- where: packages/prefs-schema/src/params.ts:144 (defaultsIn)
- scenario: An enum has options `['soft', 'hard']` and a stale inline default `'medium'`. Pass a separate default `'hard'`. The code validates and throws on `'medium'` before it considers the replacement, although the override is supposed to stand in for the inline default.
- evidence: read
- severity: low
- size: function
- cause: the discarded enum default is validated first
- confidence: sure

## Inferred union values treat dotted child paths as literal property names
- where: packages/prefs-schema/src/paths.ts:40 (PrefFieldsOf)
- scenario: A literal-tag union declares a variant child at `'nib.angle'`. The inferred value type rejects a variant value with `nib: { angle: 45 }` and accepts one with a literal `'nib.angle': 45`. Runtime object readers and writers use the nested representation, so the accepted flat value does not supply the field the control reads.
- evidence: read
- severity: medium
- size: design
- cause: field mapping preserves dotted keys instead of building the nested value shape
- confidence: sure

## Clearing an absent dotted field removes an existing scalar ancestor
- where: packages/prefs-schema/src/object.ts:46 (withField)
- scenario: The object currently holds `{ nib: 'round', width: 2 }`. Clear `nib.angle` with `prefObjectWithField`. Since there is no object at `nib`, the recursive delete manufactures an empty object and then drops the entire `nib` property. A clear should leave the existing scalar alone when the target field does not exist.
- evidence: read
- severity: low
- size: line
- cause: deletion creates an intermediate object before pruning it
- confidence: sure

## A condition can read a list entry beyond its declared maximum
- where: packages/prefs-schema/src/judge.ts:129 (fieldValue)
- scenario: A three-entry list was saved before its schema set `maxItems: 2`. Read `phases.2` through `prefReader` over those values and it returns the third entry. The list's documented read behavior cuts a stored list to its maximum, so a condition should see that entry as absent. A too-short list similarly exposes its stored entries instead of the documented default.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/repair.ts
- size: function
- cause: the condition reader bypasses list length normalization
- confidence: sure

## Files read

packages/prefs-schema/src/holding.ts
packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/judge.ts
packages/prefs-schema/src/label.ts
packages/prefs-schema/src/leafValue.ts
packages/prefs-schema/src/list.ts
packages/prefs-schema/src/map.ts
packages/prefs-schema/src/number.ts
packages/prefs-schema/src/object.ts
packages/prefs-schema/src/params.ts
packages/prefs-schema/src/paths.ts

<!-- done: 13 findings, files read: 12 -->
