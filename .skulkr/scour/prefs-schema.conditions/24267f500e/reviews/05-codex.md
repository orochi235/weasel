## Enum shorthand fails to capitalize supplementary-plane letters
- where: packages/prefs-schema/src/build.ts:17 (labeled)
- scenario: `pref.enum('Name', '𐐨', ['𐐨'])` shows lowercase Deseret 𐐨. Indexing at zero passes only the high surrogate to `toUpperCase`, so it never produces the documented uppercase label 𐐀.
- evidence: read
- severity: low
- fix:
- size: line
- cause: UTF-16 code unit used as a letter
- confidence: sure

## Cyclic condition data crashes the condition validator
- where: packages/prefs-schema/src/condition.ts:94 (isPrefCondition)
- scenario: A programmatic schema creates `const parts: PrefCondition[] = []; const condition = { all: parts }; parts.push(condition)` and uses it for `showIf`. The validator recurses into the same object until a RangeError, so group resolution crashes instead of leaving an invalid condition to be reported.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive validation has no cycle detection
- confidence: sure

## Group condition resolution returns a type that promises removed fields
- where: packages/prefs-schema/src/groupConditions.ts:77 (resolvePrefGroupConditions)
- scenario: With an inferred schema containing `showIf: { from: 'group' as const, path: 'on' }`, TypeScript permits `resolvePrefGroupConditions(schema).showIf.from.toUpperCase()`. The resolver removes `from`, so this throws at runtime.
- evidence: read
- severity: low
- fix:
- size: function
- cause: return cast preserves the unresolved input type
- confidence: sure

## A linear display step can become zero under a large offset
- where: packages/prefs-schema/src/helpers.ts:39 (prefDisplayBounds)
- scenario: A numeric setting with `step: 0.01` and `unit: { scale: 1, offset: 1e15 }` returns a display step of 0 because both converted endpoints round to the same binary number. The declared distance in display units is still 0.01.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subtracting rounded point conversions to measure distance
- confidence: sure

## A decreasing linear unit can put a lone bound on the wrong end
- where: packages/prefs-schema/src/helpers.ts:59 (decreasing)
- scenario: With a lone `min: 0`, `default: 0`, and `unit: { scale: -1, offset: 1e18 }`, the default and 0-to-1 probes both convert to equal pairs. The direction check reports increasing and returns a display minimum of 1e18, although the decreasing conversion makes 1e18 the display maximum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inferring a linear unit's sign from rounded samples
- confidence: sure

## An empty group key makes leaf enumeration collide with root leaves
- where: packages/prefs-schema/src/helpers.ts:215 (prefLeaves)
- scenario: A root with an empty-key group containing `grid` and a root-level `grid` enumerates both as `grid`, with one overwriting the other. The path walker can address the nested leaf as `.grid`. Enumeration should preserve both paths or reject the empty segment rather than silently losing a leaf.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/groupConditions.ts
- size: function
- cause: empty path doubles as the root sentinel
- confidence: sure

## Sparse condition arrays pass validation and change behavior on JSON round-trip
- where: packages/prefs-schema/src/condition.ts:94 (isPrefCondition)
- scenario: `{ all: [ , ] }` passes validation and holds because `every` skips the missing member. JSON serializes that member as `null`, which fails validation and makes direct evaluation throw. The condition validator should reject the missing member before export.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array iteration skips holes
- confidence: sure

## Group condition resolution rewrites data owned by custom controls
- where: packages/prefs-schema/src/groupConditions.ts:49 (resolveNode)
- scenario: A custom leaf inside `view` supplies a `children` table for its renderer, with one entry carrying custom data `showIf: { from: 'group', path: 'on' }`. The resolver treats that entry as a pref node and changes the renderer's data to `{ path: 'view.on' }`. The same unconditional descent applies to custom `members`, `item`, and `variants` fields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child traversal uses property names without checking the node kind
- confidence: sure

## Nesting dotted values can mutate an input value
- where: packages/prefs-schema/src/helpers.ts:254 (nestPrefValues)
- scenario: Pass `{ layout: storedLayout, 'layout.width': 320 }` where `storedLayout` is an existing object from application state. The first entry installs the original object and the second writes through it, changing application state while constructing the nested tree. With a frozen layout object the same call throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: later path writes traverse an input object inserted by reference
- confidence: sure

## Display rounding can admit a value below the stored minimum
- where: packages/prefs-schema/src/helpers.ts:83 (shownBound)
- scenario: With `min: 1.00000000001`, `max: 2`, and `unit: { scale: 1, places: 0 }`, the helper rounds the minimum to 1 before applying the ceiling. The control offers 1, which converts back to a value below the declared minimum. The same pre-rounding can put a maximum above its declared bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed tolerance erases real fractions before directed rounding
- confidence: sure

## Action-run order is ignored in settings menus
- where: packages/prefs-schema/src/action.ts:57 (PrefActions.order)
- scenario: Register actions A and B in that order and draw `pref.actions('edit', { order: ['B'] })` on both a preferences bar and a settings menu. The preferences action renderer moves B first as documented, but the routing menu expands the group in registration order and shows A first.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: menu expansion bypasses the declared order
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
