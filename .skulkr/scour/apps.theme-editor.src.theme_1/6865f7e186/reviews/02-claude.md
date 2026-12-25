## Inspect loses a shorthand's token when the same rule also sets one of its longhands
- where: apps/theme-editor/src/theme/cssBlocks.ts:107 (visit in blocksOf; also :114 for nested declarations, and cssCascade.ts:127 for a style attribute the CSSOM serialized)
- scenario: clicking an element styled by `packages/ui/src/components/ComboBox/ComboBox.module.css:21`, `border: 1.5px solid var(--wzl-fg-subtle); border-top-color: transparent`. A shorthand holding `var()` is kept as pending-substitution longhands. Once a longhand after it differs, the browser cannot write the shorthand back, so `style.cssText` reads `border-right-color: ; border-bottom-color: ; … border-top-color: transparent`, with every `var()` gone. `declarationsOf` takes the empty values as the winners, so `fg-subtle` is never listed although three sides read it. `padding: var(--x); padding-left: 0` and `background: var(--x); background-size: …` fail the same way. The browser test "lets a longhand after a shorthand win that longhand alone" passes only because its two declarations sit in different rules.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/cssCascade.ts, apps/theme-editor/src/theme/inspect.browser.test.ts
- size: design
- cause: cssText is lossy for pending-substitution shorthands
- confidence: likely

## Logical and physical longhands never compete, so an overridden token is reported as read
- where: apps/theme-editor/src/theme/cssCascade.ts:88 (put, keyed by longhandExpander's names at :74)
- scenario: `.btn { margin-left: var(--wzl-space-sm) } .btn.x { margin-inline-start: 0 }` on a left-to-right element. The browser cascades the two as one property and the later wins, so `space-sm` is not in force. Here they are the separate keys `margin-left` and `margin-inline-start`, both win, and Inspect lists `space-sm`. The same goes for `border-inline-*` against `border-left-*`, `inset-inline` against `left`, and `inline-size` against `width`. That contradicts `tokensReadAt`'s "Only the declaration the cascade picks for each element and longhand counts".
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssCascade.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: flow-relative longhands not mapped to physical ones by the element's writing mode and direction
- confidence: sure

## Declarations written directly in an `@scope` body are dropped
- where: apps/theme-editor/src/theme/cssBlocks.ts:111 (visit in blocksOf)
- scenario: `@scope (.card) { color: var(--wzl-fg); }`. An engine that supports bare declarations there exposes them as a `CSSNestedDeclarations` rule (type 0) that applies to `:where(:scope)`. The branch reading those rules requires `within?.kind === 'style'`, so with a scope context the rule falls to `children === undefined` and is skipped: clicking the card does not list `fg`. `selectorOf` has a scope case returning `SCOPING_ROOT` for exactly this, and nothing can reach it.
- evidence: read
- severity: low
- size: line
- cause: guard admits only a style context
- confidence: likely

## `all: unset` does not reset earlier declarations where the engine keeps `all` as one property
- where: apps/theme-editor/src/theme/cssCascade.ts:74 (longhandExpander)
- scenario: `.btn { color: var(--wzl-fg); } .btn.plain { all: unset; }`. Blink stores `all` as a single property and expands it only while cascading, so the scratch style lists `['all']`. The cascade then holds `all` beside the older `color`, and Inspect reports `fg` though it was reset. `all: unset` is used in the kit (`packages/ui/src/components/DataGrid/DataGrid.module.css:50`).
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/cssCascade.ts
- size: function
- cause: `all` treated as a longhand of its own
- confidence: likely

## An invalid or commented declaration in a style attribute is cascaded as if the browser had kept it
- where: apps/theme-editor/src/theme/cssCascade.ts:127 (cascadeAt)
- scenario: the attribute is read raw, where stylesheet blocks come from the CSSOM. `style="color: var(--wzl-fg); color: notacolor"`: the browser drops the second declaration, but `longhandExpander` answers a refused value with the property's own name, so `color: notacolor` wins and `fg` is not listed. With `style="/* note */ color: red"` the property is read as `/* note */ color`, so it does not displace a stylesheet's `color: var(--wzl-fg)`, which is reported though overridden.
- evidence: read
- severity: low
- size: function
- cause: raw attribute text parsed without dropping what CSS drops
- confidence: sure

## `&` inside an attribute string or an escaped class name is replaced as the nesting selector
- where: apps/theme-editor/src/theme/cssBlocks.ts:38 (relativeTo) and :50 (absolute)
- scenario: a top-level rule `a[href="?a&b"] { color: var(--wzl-fg) }` becomes `a[href="?a:rootb"]`, which matches nothing, so `fg` is missed. `.\[\&_svg\]\:x` becomes `.\[\:root_svg\]\:x` and matches nothing either. Inside a style rule the same `includes('&')` test also drops the implied descendant prefix. `replaceAll('&', …)` works on text, though every selector on the page goes through it.
- evidence: read
- severity: low
- size: function
- cause: textual replacement ignoring strings and escapes
- confidence: sure

## A nested branch that opens on a combinator and also holds `&` is not made relative to its parent
- where: apps/theme-editor/src/theme/cssBlocks.ts:50 (absolute)
- scenario: `.foo { + .bar + & { color: var(--wzl-fg) } }` means `.foo + .bar + .foo`. The style-rule branch replaces `&` and adds no parent, giving `+ .bar + :is(.foo)`, which does not parse, so the rule matches nothing. `relativeTo`, used for the same question at top level and in `@scope`, adds the parent whether or not `&` appears, and `absolute`'s own comment promises the same. It shows only where the engine serializes `selectorText` without the implied `&`.
- evidence: read
- severity: low
- size: line
- cause: `&` test made before the combinator test
- confidence: likely

## A registered custom property's initial value and `inherits: false` are ignored
- where: apps/theme-editor/src/theme/inspect.ts:55 (resolve)
- scenario: `@property --gap { syntax: '<length>'; inherits: false; initial-value: 16px }` with `padding: var(--gap, var(--wzl-space-sm))` and `--gap` declared nowhere. The property is valid at 16px, so the fallback is never used, but `resolve` answers `invalid` and Inspect lists `space-sm`. If an ancestor sets `--gap: var(--wzl-space-lg)`, `resolve` walks outward and lists `space-lg`, though the property does not inherit. `blocksOf` skips `@property` rules. The kit registers properties of this kind (`--along-shown`, `--_dialog-top-gap`).
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: `@property` registrations not read
- confidence: sure

## Files read
apps/theme-editor/src/theme/api.ts
apps/theme-editor/src/theme/cssBlocks.ts
apps/theme-editor/src/theme/cssCascade.ts
apps/theme-editor/src/theme/cssMatch.ts
apps/theme-editor/src/theme/draft.ts
apps/theme-editor/src/theme/draftStorage.ts
apps/theme-editor/src/theme/entries.ts
apps/theme-editor/src/theme/exportFiles.ts
apps/theme-editor/src/theme/fixtures.ts
apps/theme-editor/src/theme/inspect.ts

<!-- done: 8 findings, files read: 10 -->
