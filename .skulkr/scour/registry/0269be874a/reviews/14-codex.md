## Appending an array to itself keeps extending the iteration
- where: packages/registry/src/appendAll.ts:4 (appendAll)
- scenario: Call `appendAll(items, items)` on a nonempty list to duplicate a group of items. The iterator sees each newly appended element, so the call keeps growing the array until it exhausts memory or hits the array length limit. It should append the starting elements once.
- evidence: read
- severity: medium
- size: line
- cause: iteration over a growing source
- confidence: sure

## Coverage silently omits loss rules for symbol fields
- where: packages/registry/src/coverage.ts:49 (lostRulesOf)
- scenario: An exporter declares a symbol-keyed metadata field in its model and gives that field a `lost` rule in its typechecked coverage table. Both loss APIs skip the field even when set because Object.entries excludes symbols. The coverage type should reject symbol fields if the API cannot report them.
- evidence: read
- severity: low
- size: design
- cause: table key type exceeds enumerated key domain
- confidence: sure

## A reader's loss predicate cannot see a present key with an undefined value
- where: packages/registry/src/coverage.ts:144 (bagOf)
- scenario: A reader uses undefined as its parsed representation of a bare flag and supplies a text converter that renders that flag as an empty string. The flag is in the map, but a neighboring key's loss predicate sees it as missing because the lookup skips text conversion. This can warn about an excused key or suppress a real loss.
- evidence: read
- severity: low
- size: line
- cause: value test used for map membership
- confidence: sure

## CSS string continuations become characters in the decoded value
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: Decode the contents of a quoted CSS string with a backslash followed by a physical newline between `Open` and `Sans`. CSS joins the two lines as `OpenSans`, while the decoder returns a newline in the name. A CRLF continuation likewise survives instead of disappearing.
- evidence: read
- severity: medium
- size: function
- cause: generic escape branch copies escaped line breaks
- confidence: sure

## Hex escape decoding consumes non-CSS whitespace
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: Decode a font name with `\\41` followed immediately by a literal nonbreaking space and then `Sans`. The escape should produce A and retain the nonbreaking space. JavaScript's whitespace class swallows it, changing the font name. Conversely, one CSS newline written as CRLF leaves LF behind.
- evidence: read
- severity: medium
- size: line
- cause: JavaScript whitespace class used for CSS escape terminators
- confidence: sure

## A child resolves inherited null as a missing registration
- where: packages/registry/src/extensionRegistry.ts:272 (createExtensionRegistry.get)
- scenario: Register null in a parent typed as `ExtensionRegistry<string | null>`, for example to represent a disabled extension. The child lists the inherited entry and has returns true, but get returns undefined. The child can then register a conflicting string without requesting replacement.
- evidence: read
- severity: medium
- size: line
- cause: nullish lookup despite undefined-only absence
- confidence: sure

## Registration during a parent replacement notification joins the displaced hold
- where: packages/registry/src/extensionRegistry.ts:353 (createExtensionRegistry.register)
- scenario: Register a parent listener first, then let the child hold the parent's value A. Replace A with B in the parent and have that earlier listener register B in the child. The child reads B from the parent but increments the existing lean for A. When settlement runs it drops the lean for A and the new release with it. Dropping the parent B afterward leaves the child empty even though the child registered B.
- evidence: read
- severity: medium
- size: function
- cause: inherited value and holding can describe different registrations during notification
- confidence: sure

## A deferred takeover cleanup can remove a locally renewed registration
- where: packages/registry/src/extensionRegistry.ts:120 (createLeans.relean)
- scenario: Parent and child both register A. Release the parent A and the child takes it over. Register a distinct B in the now-empty parent, then register A again in the child before microtasks run. The child accepts that registration against its local A and increments its holding. Deferred cleanup sees B and removes the entire local holding, including the new registration that should shadow B.
- evidence: read
- severity: medium
- size: design
- cause: deferred reconciliation cannot distinguish new local holds from inherited holds
- confidence: sure

## The finite-number guard excludes every number on its false branch
- where: packages/registry/src/isFiniteNumber.ts:3 (isFiniteNumber)
- scenario: A consumer with a number-or-string value handles finite numbers in one branch and calls toUpperCase on what TypeScript narrows to a string in the other. A numeric infinity parsed from outside data passes through to the string branch and throws. The predicate claims the full number type although it only recognizes a subset.
- evidence: read
- severity: medium
- size: design
- cause: type predicate overstates its negative narrowing
- confidence: sure

## Case-insensitive search misses Greek letter variants
- where: packages/registry/src/match.ts:33 (foldText)
- scenario: Searching a label containing the Greek beta symbol `ϐ` with lowercase beta `β` fails even though Unicode case folding equates them. A single-code-point uppercase mapping is discarded by the expansion test.
- evidence: read
- severity: low
- size: function
- cause: uppercase expansion heuristic substitutes for case folding
- confidence: sure

## Search folding can distinguish the same Greek text in NFC and NFD
- where: packages/registry/src/match.ts:33 (foldText)
- scenario: Search for precomposed `ᾳ` in a label encoded as alpha followed by U+0345. The precomposed form expands to `αι`, while the decomposed form keeps the combining mark during expansion and composes back to `ᾳ` afterward. The two encodings should match under the documented canonical-equivalence rule.
- evidence: read
- severity: low
- size: line
- cause: normalization happens after per-code-point expansion
- confidence: sure

## A coverage sweep accepts a preexisting warning as evidence for a lost field
- where: packages/registry/src/testing/sweepCoverage.ts:56 (probe)
- scenario: A baseline codec item already warns that styles were dropped because another field uses the same warning sentence. The codec silently drops the probed style field with or without that baseline warning. The sweep passes because the expected sentence exists in the resulting warning array, even though nothing about the warning is attributable to the sampled field.
- evidence: read
- severity: medium
- size: function
- cause: lost-field warning check ignores the baseline
- confidence: sure

## The vocabulary sweep can probe a declared key as its unknown key
- where: packages/registry/src/testing/sweepCoverage.ts:129 (sweepVocabulary)
- scenario: Check a vocabulary declaring the string key `sweep_stray_key` as inert, for example to accept files produced by another program's coverage fixtures. The reader correctly ignores it, but the sweep then requires an unknown-key warning for that same declared key. The probe needs to pick a name outside the rules and baseline.
- evidence: read
- severity: low
- size: function
- cause: fixed unknown-key probe name
- confidence: sure

## Plain warnings disappear when a list uses the same lead
- where: packages/registry/src/warnings.ts:19 (Warnings.all)
- scenario: Add `Unsupported attributes` as a standalone warning, then list `opacity` under the same lead. The collector returns only `Unsupported attributes: opacity.` and loses the standalone warning. These are two distinct rendered warnings and should both be retained in first-seen order.
- evidence: read
- severity: low
- size: design
- cause: standalone messages and list handles share a deduplication key
- confidence: sure

## A numeric key can be narrowed to a string at runtime
- where: packages/registry/src/getOwn.ts:10 (hasOwnKey)
- scenario: Pass a table declared with the quoted key `'0'` and a `PropertyKey` whose value is the number 0. Object.hasOwn coerces 0 and returns true, so TypeScript narrows the argument to the string literal `'0'`. Calling a string method in that branch then throws because the argument is still a number.
- evidence: read
- severity: medium
- size: design
- cause: property-key coercion omitted from the type predicate
- confidence: sure

## An identical array bypasses the caller's element comparator
- where: packages/registry/src/sameList.ts:12 (sameList)
- scenario: Compare an array containing a numeric measurement parsed from external data with itself using strict equality as the comparator. For a missing measurement represented by NaN, sameList returns true, while comparing with a shallow copy returns false. The documented element predicate should decide both calls the same way.
- evidence: read
- severity: low
- size: line
- cause: identity shortcut assumes the comparator is reflexive
- confidence: sure

## Files read

packages/registry/src/after.ts
packages/registry/src/appendAll.ts
packages/registry/src/changeBatch.ts
packages/registry/src/claims.ts
packages/registry/src/codePoint.ts
packages/registry/src/compositeKey.ts
packages/registry/src/coverage.ts
packages/registry/src/cssString.ts
packages/registry/src/deepEqual.ts
packages/registry/src/emitter.ts
packages/registry/src/extensionRegistry.ts
packages/registry/src/finiteOr.ts
packages/registry/src/freshId.ts
packages/registry/src/getOwn.ts
packages/registry/src/grade.ts
packages/registry/src/holds.ts
packages/registry/src/index.ts
packages/registry/src/isDev.ts
packages/registry/src/isFiniteNumber.ts
packages/registry/src/isPlainObject.ts
packages/registry/src/latest.ts
packages/registry/src/match.ts
packages/registry/src/mixed.ts
packages/registry/src/part.ts
packages/registry/src/pbt.fixture.ts
packages/registry/src/reflectable.ts
packages/registry/src/sameList.ts
packages/registry/src/setOwn.ts
packages/registry/src/testing/hostile.fixture.ts
packages/registry/src/testing/sweepCoverage.ts
packages/registry/src/valueStore.ts
packages/registry/src/warnOnce.ts
packages/registry/src/warnings.ts
packages/registry/src/xmlEscape.ts

<!-- done: 16 findings, files read: 34 -->
