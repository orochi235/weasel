## Map reads skip intermediate keys that hold the requested field
- where: packages/prefs-kernel/src/holding.ts:110 (prefEntrySplits)
- scenario: A map of objects declares fields `on` and `c.on`. Its only entry is `a.b`, holding `{ c: { on: true } }`. A condition reads `regions.a.b.c.on`. The reader tries keys `a.b.c` and `a`, then returns undefined. The longest held key leading to a declared field is `a.b`, so the read should yield true.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: only the longest and shortest splits are retained
- confidence: sure

## A map key ending in a dot creates a phantom path step
- where: packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)
- scenario: A map entry named `office.` has an `on` field. Its escaped path `regions.office\..on` splits into `regions`, `office\.`, an empty step, and `on`. A status path comparison following that extra step misses the actual field. The escaped dot belongs entirely to the key.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: empty-step detection treats an escaped dot as a separator
- confidence: sure

## An omitted stored scope member skips the split default
- where: packages/prefs-kernel/src/judge.ts:216 (scopedValue)
- scenario: A gap defaults to 4 and declares a split default of 6 in light mode. Its stored scope overrides only dark mode. With light selected, the reader returns 4, so a condition testing for 6 fails. The store uses the light member of the split default, as it does when the leaf has no stored value.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: scope misses fall straight through to the plain default
- confidence: sure

## The judge can decode a value with a field from a different map entry
- where: packages/prefs-kernel/src/holding.ts:94 (insideLeaf)
- scenario: A map of unions holds keys `a.b` and `a`. Variant B declares an encoded `x` field, but entry `a.b` holds variant C, which has no `x`. Entry `a` holds variant A with a declared dotted field `b.x` whose encoding treats absence as true. The reader of `regions.a.b.x` selects `a.b` and returns undefined, but the judge rejects its inactive variant and then decodes that undefined under the field from `a`, making the condition true. Once the reader selects the held key, only that entry can supply the encoding.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/judge.ts, packages/prefs-kernel/src/shown.ts
- size: design
- cause: schema candidates can fall through after the value reader has committed to a key
- confidence: sure

## An encoded field can make a condition true inside an object drawn blank
- where: packages/prefs-kernel/src/judge.ts:170 (fieldValue)
- scenario: An object preference still stores a legacy scalar and cannot lift it. Its declared toggle uses an encoding that reads an absent stored value as true. The object renders blank and `prefReader` returns undefined for the toggle, but `prefJudge` decodes that undefined as true. The condition should see an absent field, as it does for an encoded toggle in a missing list entry.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/shown.ts
- size: function
- cause: an unreadable parent and an unset encoded field both yield undefined
- confidence: sure

## A proposed scope split by its own selector hangs preference reads
- where: packages/prefs-kernel/src/judge.ts:213 (scopedValue)
- scenario: Adapt the closed override setup in `packages/prefs/src/store.scopeStored.test.ts`: a number scoped by `mode` proposes `{ $by: 'mode', $in: {} }` for `light`. With `mode` set to `light` and the number unset, `prefReader` selects the proposal, then selects the same proposal from inside it forever. The store's corresponding regression test expects the ordinary default for this invalid nested split.
- evidence: read
- severity: high
- fix: —
- size: function
- cause: repeated selector expansion has no termination check
- confidence: sure

## Status and conditions can resolve the same map path to different fields
- where: packages/prefs-kernel/src/holding.ts:137 (prefEntrySplit)
- scenario: A map of objects has only key `us`. Its item declares both `east.on` and `on`, with different enable conditions. A condition reading `regions.us.east.on` falls back to the held key `us` and reads `east.on`. Status lookup for the same path uses the schema-only split `us.east` and reports the enable state of `on`. Both should refer to the held entry and its field.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/statusAt.ts, packages/prefs-kernel/src/judge.ts
- size: design
- cause: status selects an entry boundary without checking which keys exist
- confidence: sure

## Files read

packages/prefs-kernel/src/helpers.ts
packages/prefs-kernel/src/helpers.typetest.ts
packages/prefs-kernel/src/holding.ts
packages/prefs-kernel/src/host.ts
packages/prefs-kernel/src/index.ts
packages/prefs-kernel/src/internal.ts
packages/prefs-kernel/src/judge.ts
<!-- done: 7 findings, files read: 7 -->
