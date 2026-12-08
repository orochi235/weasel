## Rail aliases miss disabled conditions on targets in the overlaid schema
- where: packages/labkit/src/config/railConditions.ts:141 (configVerdict)
- scenario: A panel overlays a schema with a visible `amount` leaf whose `enableIf` fails, and places `f.alias('amount')` in a rail section. The panel's status reader follows the external target and disables the alias. The rail verdict searches the panel schema for the target, finds none, and omits the alias from `disabledPaths`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: condition walk omits external alias schema and judge
- confidence: sure

## Moving a rail target under a section breaks aliases to it
- where: packages/labkit/src/config/sectionTree.ts:183 (sectionTree)
- scenario: Put `size: f.number(3).section('Sizing')` and `quickSize: f.alias('size').section('Quick')` in a schema. The form receives the target at `sizing.size` and the alias still names `size`. Its default alias resolver searches the rail schema and cannot resolve the control. It should resolve and write the same setting through either row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: schema paths are moved without rebasing references
- confidence: sure

## Scoped rail rows lose their selector when it moves to a section
- where: packages/labkit/src/config/sectionTree.ts:213 (sectionTree)
- scenario: Put a `mode` enum and a `size.per('mode')` row in section `Sizing`. The form now holds the selector at `sizing.mode`, but the size row's scope still asks for `mode`. PrefsForm's split editor cannot resolve that selector in the transformed schema and loses the split controls for that axis.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scope selectors retain their original paths
- confidence: sure

## A hidden rail branch still runs its descendant enable predicates
- where: packages/labkit/src/config/railConditions.ts:47 (withFunctions)
- scenario: A group is shown only while an optional config object exists, and a child predicate reads a field of that object. With the object absent, building the rail invokes the child predicate before any visibility pass and can throw. A descendant of the hidden branch should never need an input verdict.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/sectionTree.ts
- size: design
- cause: eager predicate folding before visibility pruning
- confidence: sure

## Schema lookup cannot reach fields under object sections
- where: packages/labkit/src/config/path.ts:99 (schemaNodeAt)
- scenario: An object leaf `stroke` has a section `dimensions` containing `width`, as can be imported from a prefs schema. Its width is addressed as `stroke.width`, but lookup checks only direct children and returns undefined. Trying `stroke.dimensions.width` also fails because the walk stops on a section.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lookup skips transparent section membership
- confidence: sure

## Copying array defaults fills sparse slots with explicit undefined entries
- where: packages/labkit/src/config/path.ts:51 (copyTree)
- scenario: An instrument supplies a sparse array as an opaque `f.custom` default and uses index presence to distinguish an absent slot from an explicit value. Building config defaults copies it with `for…of` and `push`, so a hole now has an own index and array methods such as `map` visit it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array iteration visits holes
- confidence: sure

## Filling a missing cyclic record default overflows the stack
- where: packages/labkit/src/config/path.ts:87 (fillConfigDefaults)
- scenario: Give an instrument an opaque custom config default holding a plain record with a back-reference, then seed the trial with a value for another setting. The schema default copier preserves the cycle, but seed merging recursively descends the missing default forever until it throws. It should carry over the default without breaking the cycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive default merge does not track visited records
- confidence: sure

## An explicit opaque color param becomes alpha-enabled under a lab rule
- where: packages/labkit/src/config/params.ts:46 (leafFor)
- scenario: Convert a color param with `alpha: false` in a lab whose config rule fills `alpha: true` for color leaves. The converter leaves alpha unset, so the rule gives the row an opacity track and it can write an eight-digit color despite the declaration. The declared false should take precedence over rule inference.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/builder.ts
- size: function
- cause: explicit false treated as a missing annotation
- confidence: sure

## Inferred labels merge camel-case words after accented letters
- where: packages/labkit/src/config/rules.ts:8 (titleCase)
- scenario: Leave the label of a setting keyed `caféAuLait` implicit. The ASCII-only split misses the boundary after `é` and produces `Caféau lait` instead of `Café au lait`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: camel-case boundaries use ASCII letter ranges
- confidence: sure

## A remaining rail section changes identity when a colliding section hides
- where: packages/labkit/src/config/sectionTree.ts:191 (sectionTree), packages/labkit/src/config/sectionTree.ts:110 (prune)
- scenario: Sections named `Grid Size` and `Grid-Size` are visible and the reader opens the second. If a condition hides every row in the first, the second takes the first's slug `grid-size` in place of `grid-size-2`. The form still requests the previous path and can fall back to an unrelated earlier page even though the open section is still visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: section key allocation depends on current visibility
- confidence: sure

## Numbered subsection titles can move their rows ahead of preceding controls
- where: packages/labkit/src/config/sectionTree.ts:125 (prune)
- scenario: A group has a loose `mode` row followed by settings in a subsection labeled `2`. The subsection is inserted after `mode`, but the generated key `2` is an array-index property, so the form enumerates it before `mode`. The subsection should occupy the position of its first member as documented.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric slugs use object keys with special enumeration order
- confidence: sure

## Files read

packages/labkit/src/config/params.fixtures.ts
packages/labkit/src/config/params.ts
packages/labkit/src/config/path.ts
packages/labkit/src/config/railConditions.ts
packages/labkit/src/config/resolve.ts
packages/labkit/src/config/rules.ts
packages/labkit/src/config/sectionTree.ts

<!-- done: 11 findings, files read: 7 -->
