## Default filling recurses forever through a cyclic record default
- where: packages/labkit/src/config/path.ts:87 (fillConfigDefaults)
- scenario: A custom value has a plain-record default whose `self` property points to itself. Schema defaults preserve the cycle through `copyTree`. Loading a saved config that predates this setting keeps recursing into `self` until it throws a stack overflow, instead of filling the new setting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive traversal has no cycle tracking
- confidence: sure

## Schema lookup loses object fields wrapped by a section
- where: packages/labkit/src/config/path.ts:104 (schemaNodeAt)
- scenario: An object leaf `stroke` contains a prefs section `advanced` whose member is `width`. The value path is `stroke.width`, but lookup returns undefined because it only looks for direct children and refuses to descend into sections. A trial writing the field for the first time can warn that its declared path is unknown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct child lookup through path-transparent sections
- confidence: sure

## Rail alias conditions look for the target in the wrong schema
- where: packages/labkit/src/config/railConditions.ts:141 (configVerdict)
- scenario: A panel drawn over another prefs schema aliases its `speed` leaf, which has a failing `enableIf`. Visibility checks use the external schema, but the disabled pass defaults to the panel schema and never sees that target's disabled status. The alias is missing from the rail's disabled paths even though the panel treats it as disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted alias target schema and judge
- confidence: sure

## Moving a target into a section breaks aliases to it
- where: packages/labkit/src/config/sectionTree.ts:193 (sectionTree)
- scenario: A local alias points to `grid`, a leaf in the `View` section. The rail schema holds the target at `view.grid` but leaves the alias's `of` at `grid`. PrefsForm looks for `grid` in the renested schema and cannot draw the target's control. If a generated rail path coincides with the old target path, it can resolve the wrong leaf.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias references retain original paths
- confidence: sure

## Groups assigned to root sections lose their promised rail entries
- where: packages/labkit/src/config/sectionTree.ts:185 (sectionTree)
- scenario: A plain `f.group({ floor: f.number(1) }).section('View').label('Cards')` should yield a Cards entry indented under View as documented. Once nested under the generated View page, Cards has no explicit `as: 'page'`. PrefsForm lists only explicit pages at that depth, so Cards renders as an inline section.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: implicit page becomes implicit section after nesting
- confidence: sure

## Colliding rail section labels change page identity as visibility changes
- where: packages/labkit/src/config/sectionTree.ts:191 (sectionTree)
- scenario: Root sections named `Input/Output` and `Input Output` share a slug base. With both visible, the first gets the bare slug and the second a suffixed slug. Hiding every row of the first gives its bare slug to the second, so a selected page path can silently switch to the other section. The same reassignment happens to nested section paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slug allocation depends on visible sections
- confidence: sure

## Number-only section labels reorder panes and rows
- where: packages/labkit/src/config/sectionTree.ts:57 (slugOf)
- scenario: A section labeled `2026` declared after `Overview` becomes an integer-index property. Object enumeration moves it before Overview despite insertion order. A numeric subsection likewise jumps ahead of rows that precede its first member.
- evidence: read
- severity: low
- fix:
- size: line
- cause: integer-index slugs sort ahead of other object keys
- confidence: sure

## Moving a selector into a section breaks split settings
- where: packages/labkit/src/config/sectionTree.ts:213 (sectionTree)
- scenario: A leaf declared with `.per('mode')` has stored light and dark values, and `mode` belongs to the Appearance section. The rail tree moves the selector to `appearance.mode` but leaves the split declaration and stored selector keys at `mode`. PrefsForm's split-row helper cannot find the selector and omits the editing controls for its separate values.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: split selector references retain original paths
- confidence: sure

## Rules skip a list's inferred item
- where: packages/labkit/src/config/resolve.ts:186 (resolveEntry)
- scenario: A consumer rule assigns a unit suffix to every numeric leaf. It reaches an explicit `f.list([1], f.number(0))` item, but the inferred number item of `f.value([1])` lacks the suffix. The builtin synthesizes a plain prefs leaf with no builder source, so `innerLeaves` skips the rule chain for it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/rules.ts, packages/labkit/src/config/compound.ts
- size: function
- cause: inferred items bypass nested rule resolution
- confidence: sure

## An explicitly opaque color param can become alpha-enabled
- where: packages/labkit/src/config/params.ts:46 (leafFor)
- scenario: A lab rule enables alpha on color leaves by default. An imported color param with `alpha: false` should keep its six-digit value and opaque control. The converter treats false as an omitted annotation, so the rule fills it with true and the control edits alpha.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/builder.ts
- size: line
- cause: truthiness test drops explicit false
- confidence: sure

## Inferred labels fail to split camel case after accented letters
- where: packages/labkit/src/config/rules.ts:8 (titleCase)
- scenario: A French configuration key such as `caféSize` gets the label `Cafésize` instead of `Café size`. The boundary before `S` only recognizes ASCII lowercase letters and digits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ASCII-only camel-case boundaries
- confidence: sure

## Copying a sparse array turns absent indices into present values
- where: packages/labkit/src/config/path.ts:51 (copyTree)
- scenario: An instrument declares a custom sparse array default, with holes denoting channels it did not assign. A fresh schema default has own entries set to undefined at those indices, so code that enumerates assigned channels or uses `index in slots` sees extra assignments.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array iteration and push densify holes
- confidence: sure

## Files read

packages/labkit/src/config/params.fixtures.ts
packages/labkit/src/config/params.ts
packages/labkit/src/config/path.ts
packages/labkit/src/config/railConditions.ts
packages/labkit/src/config/resolve.ts
packages/labkit/src/config/rules.ts
packages/labkit/src/config/sectionTree.ts

<!-- done: 12 findings, files read: 7 -->
