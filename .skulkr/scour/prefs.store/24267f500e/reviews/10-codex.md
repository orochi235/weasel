## Scoped writes use the live option of a legacy selector under a hypothetical selection
- where: packages/prefs/src/storeWrites.ts:117 (prefWrites)
- scenario: A stored enum selector `palette` still has its old scope by `theme`, so it reads `warm` in light mode and `cool` in dark mode. A number is scoped by `palette`. With light mode live, reading the number with `at: { theme: 'dark' }` follows `palette` to `cool`. Setting the number with the same `at` writes the `warm` member because the write only overlays options onto the live selection. The edit should land in the member that the same hypothetical read uses.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts, packages/prefs/src/snapshot.ts
- size: function
- cause: hypothetical writes skip selector dependency resolution
- confidence: sure

## Encoded boolean prefs cannot use the toggle binding
- where: packages/prefs/src/prefBindings.ts:43 (usePrefToggle)
- scenario: Declare an Italic boolean with pref.boolean and an encoding that writes "italic" or "normal". The inferred stored value is a string, so the hook rejects the path even though its implementation decodes and encodes this exact toggle. The encoded Italic binding test casts its arguments to never to get around the signature.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hook selects paths by stored type
- confidence: sure

## Choice bindings declare the stored type for a decoded value
- where: packages/prefs/src/prefBindings.ts:61 (usePrefChoice)
- scenario: An enum stores numeric font weights 400 and 700 and displays "regular" and "bold", as in prefBindings.test.tsx. With a typed schema whose encoder returns numbers, the hook declares value as a number while actually returning the option string, so a consumer using the declared type can pass the returned value to a numeric formatter and throw.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: return type follows the encoder output
- confidence: sure

## Choice bindings replace an encoding's no-selection result with a selection
- where: packages/prefs/src/prefBindings.ts:31 (useShown)
- scenario: An encoded enum has "solid" as its default and reads a custom stored dash pattern as undefined. The encoding contract says that result leaves the control with no selection. The hook selects "solid" even while the store still holds the custom pattern.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback runs after decoding
- confidence: sure

## Turning Auto off fills a clearable preference that was showing empty
- where: packages/prefs/src/store.ts:232 (createPrefsStore.setAuto)
- scenario: A clearable number has a pinned default of 8 and starts Auto with no auto.value. It reads empty while Auto. Turning Auto off pins 8, although setAuto promises to pin a clearable leaf that reads nothing empty. The existing clear test uses an undefined default, where the two outcomes coincide.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback to default ignores clearability
- confidence: sure

## Failed final flushes leave an unmounted prefix listening indefinitely
- where: packages/prefs/src/usePrefsStore.ts:81 (closeSharedOnceFlushed)
- scenario: Unmount the last component after an edit while its storage adapter temporarily rejects writes. Both retirement flushes fail, then the storage queue's scheduled retry succeeds after the adapter recovers. The prefix stays in the map and its cache keeps its listeners because no code revisits retirement after the successful retry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retirement abandons ownership after two failed flushes
- confidence: sure

## Reordering numeric child keys leaves them in numeric order
- where: packages/prefs/src/order.ts:32 (orderPrefGroup)
- scenario: A preferences group for numbered presets has children keyed "1", "2" and "3". Persist the order ["3", "1", "2"]. The helper inserts keys in that order but the result is an ordinary object, so Object.keys still yields ["1", "2", "3"] and surfaces enumerating the group keep its original order.
- evidence: read
- severity: low
- fix:
- size: design
- cause: object enumeration sorts integer index keys
- confidence: sure

## A hidden first partner prevents pairing with a visible adjacent partner
- where: packages/prefs/src/pair.ts:30 (pairRuns)
- scenario: A width control declares partners height and depth in that order. A surface omits height because its showIf is false and passes the neighboring width and depth controls to pairRuns. Both visible controls map to the same row, but depth is rejected because the matcher expects the absent height first. A visible declared partner next to the declaring control should share its row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matcher includes absent partners in the required sequence
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.auto.fixture.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 8 findings, files read: 24 -->
