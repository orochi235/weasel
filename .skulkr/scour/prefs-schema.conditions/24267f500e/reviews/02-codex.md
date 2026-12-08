## Builder option objects can overwrite the builder's required arguments
- where: packages/prefs-schema/src/build.ts:15 (leaf)
- scenario: Reuse a structurally compatible options object such as `const rest = { description: 'Grid size', default: 'large' }` in `pref.number('Grid size', 10, rest)`. TypeScript accepts the variable because it has a valid options field, but the returned leaf claims a numeric default and actually has a string default. The same spread ordering lets wider option objects overwrite the positional name or default in the enum builder and the positional action ID or group in the action builders.
- evidence: read
- severity: medium
- size: function
- cause: unfiltered option spread after authoritative fields
- confidence: sure

## Enum shorthand leaves supplementary-plane initial letters lowercase
- where: packages/prefs-schema/src/build.ts:17 (labeled)
- scenario: `pref.enum('Script', '𐐨', ['𐐨'])` labels the option `𐐨` instead of its uppercase form `𐐀`. The uppercase call sees only the letter's leading UTF-16 surrogate.
- evidence: read
- severity: low
- size: line
- cause: indexing the first code unit instead of the first code point
- confidence: sure

## A sparse condition array passes validation and can enable a control
- where: packages/prefs-schema/src/condition.ts:96 (isPrefCondition)
- scenario: Build an `all` condition with an allocated array whose first slot was never filled, for example `{ all: new Array<PrefCondition>(1) }`. The guard accepts it as well formed and evaluation returns true because both calls to `every` skip the hole. A missing operand should be rejected. The same hole-skipping check accepts sparse `in` arrays at line 83.
- evidence: read
- severity: low
- fix: packages/prefs/src/conditionCheck.ts
- size: function
- cause: array validators skip unassigned indices
- confidence: sure

## A cyclic condition crashes schema resolution
- where: packages/prefs-schema/src/condition.ts:96 (isPrefCondition)
- scenario: Code composing a recursive set of conditions accidentally puts a condition into its own `all` array. The condition has the declared TypeScript shape. Resolving that schema, including through `checkPrefConditions`, recurses until it throws a RangeError instead of identifying the condition as malformed.
- evidence: read
- severity: low
- fix: packages/prefs/src/conditionCheck.ts
- size: function
- cause: recursive validation has no ancestor guard
- confidence: sure

## Group condition resolution rewrites app-defined leaf data
- where: packages/prefs-schema/src/groupConditions.ts:63 (resolveNode)
- scenario: Mount a custom leaf under `view` with a renderer-owned `variants` record containing `{ compact: { showIf: { from: 'group', path: 'enabled' } } }`. The resolver changes that renderer's data to `{ path: 'view.enabled' }` even though the leaf is not a union. Likewise it walks custom `children`, `members`, and `item` fields even when the kind does not give those fields schema meaning.
- evidence: read
- severity: low
- size: function
- cause: traversing by field name instead of schema node kind
- confidence: sure

## A decreasing reciprocal unit leaves a lone bound on the wrong end
- where: packages/prefs-schema/src/helpers.ts:59 (decreasing)
- scenario: A clearable number has no default, a stored `min: 2`, and a display conversion `toDisplay: x => 1 / x`. The direction probe has neither a pair of bounds nor a default, and the 0-to-1 probe gives a nonfinite difference. The helper treats the unit as increasing and returns a display minimum of 0.5. The display should instead have a maximum of 0.5. The same error leaves a declared endless end on the wrong side.
- evidence: read
- severity: medium
- size: function
- cause: direction inference ignores a lone finite bound as a probe point
- confidence: sure

## Inward display rounding can produce a bound outside the stored range
- where: packages/prefs-schema/src/helpers.ts:86 (shownBound)
- scenario: With a stored minimum of `1.0000000001`, maximum of 5, and `unit: { scale: 1, places: 0 }`, the minimum first rounds to `1.000000000` and then ceils to 1. The display permits a minimum that converts to a value below the stored minimum. The lowest compliant whole display value is 2.
- evidence: read
- severity: low
- size: function
- cause: fixed pre-rounding tolerance erases a real difference before rounding inward
- confidence: sure

## An empty root group key makes two preferences share one path
- where: packages/prefs-schema/src/helpers.ts:225 (prefLeaves)
- scenario: A group keyed `''` has an `enabled` child and the root also has an `enabled` leaf. Neither key is rejected, but the traversal uses the empty group prefix as the root sentinel and puts both leaves at `enabled`, silently replacing the first map entry. Meanwhile `prefLeafAt(schema, '.enabled')` reaches the nested leaf. The schema should reject the ambiguous key or preserve the segment consistently.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/groupConditions.ts
- size: line
- cause: empty path segment doubles as root sentinel
- confidence: sure

## Nesting overlapping paths mutates the caller's input values
- where: packages/prefs-schema/src/helpers.ts:256 (nestPrefValues)
- scenario: Call `nestPrefValues({ panel: saved, 'panel.zoom': 2 })` with `saved = { zoom: 1 }`. The first entry installs the object by reference and the second entry changes `saved.zoom` to 2. When `saved` is frozen, the call throws instead. Building the nested tree should apply the later entry in the returned tree without modifying the source.
- evidence: read
- severity: medium
- size: function
- cause: later descendant writes reuse branches owned by the input
- confidence: sure

## An unresolved alias cannot be found by its displayed name
- where: packages/prefs-schema/src/helpers.ts:297 (filterPrefSubtree)
- scenario: A row keyed `grid` has an unnamed alias whose target was removed. The row displays `Alias` through `prefAliasName`, but searching for `Alias` drops it when its path and description do not match. Filtering should recognize the rendered fallback name.
- evidence: read
- severity: low
- size: line
- cause: alias search falls back to the raw leaf name
- confidence: sure

## A large linear unit offset changes the displayed step

- where: packages/prefs-schema/src/helpers.ts:39 (prefDisplayBounds)
- scenario: For Unix timestamps shown as seconds relative to an origin, use `unit: { scale: 1, offset: 1_000_000_000, places: 2 }` and `step: 0.1`. Subtracting the two converted points gives about `0.10000002384`, which rounds up to a display step of `0.11`. The offset should cancel and the control should step by `0.10`.
- evidence: read
- severity: medium
- size: line
- cause: deriving a linear distance by subtracting large rounded points
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 11 findings, files read: 8 -->
