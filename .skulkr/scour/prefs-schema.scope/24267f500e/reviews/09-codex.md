## Conditions can decode a scalar-backed field using an inactive variant's siblings
- where: packages/prefs-schema/src/shown.ts:70 (siblingsOf)
- scenario: Two variants of a brush union each declare an object field named nib with a scalar representation. The first variant lifts the scalar to a nib with width 1 and the active variant lifts it to a nib with width 2. An encoded toggle inside nib uses width in its read function. The stored field comes from the active variant, but the siblings come from the first variant, so a showIf or enableIf can disagree with the toggle.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: function
- cause: Parent lookup ignores the active variant chain.
- confidence: sure

## Conditions skip decoding map fields that the stored-value reader resolves
- where: packages/prefs-schema/src/shown.ts:54 (shownReaderOver)
- scenario: A map of objects describes both an encoded boolean style.enabled and another field enabled. The map holds only a key named brush, whose style.enabled stores the string 'on'. Reading brushes.brush.style.enabled tries the schema-preferred key brush.style, then the reader falls back to brush and retrieves 'on'. The shown reader checks only brush.style and returns 'on' unchanged, so a condition comparing the control value to true fails.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts
- size: design
- cause: Schema lookup and stored-value lookup use different rules for resolving map keys.
- confidence: sure

## Blending nested shared scopes can throw with a small stored value
- where: packages/prefs-schema/src/scope.ts:167 (scaled)
- scenario: An app blends 20 positive option weights on each of four admitted selectors. The stored value is just four nested shared scopes without own members. Each option traverses the same shared branch, producing 160,000 weights for the same value. Spreading that array into Math.max can exceed the JS engine's argument limit and throw from the snapshot read.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: An unbounded array is spread into a function call.
- confidence: sure

## Writes replace a proposed nested scope without updating its selected member
- where: packages/prefs-schema/src/scope.ts:227 (writeDeclared)
- scenario: A number scoped first by theme and then by density proposes a nested density scope for the dark option. Its compact member is 2 and its roomy member is 8, and dark has no stored override yet. A read under dark and roomy reaches 8 through the proposed scope. Writing 3 under dark and compact finds no own member and stores a scalar, so dark and roomy now reads 3 as well. The already effective density scope should retain its roomy value when the compact member changes.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: The write checks the stored own member and overlooks the option's proposed member.
- confidence: sure

## The custom leaf type admits object leaves that crash built-in handling
- where: packages/prefs-schema/src/schema.ts:254 (PrefCustom)
- scenario: A consumer declares a PrefLeaf with kind 'object', a name, a description, and a default of {}, and omits children. The open PrefCustom branch accepts the declaration. Built-in handling still recognizes 'object', and repairPrefValue on a stored object calls prefSectionLeaves with undefined and throws. The object discriminator should require the built-in object shape.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/schema.ts
- size: design
- cause: The custom kind overlaps built-in discriminators.
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 5 findings, files read: 7 -->
