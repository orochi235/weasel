## Inspect loses every token of a `var()` shorthand when the same rule also sets one of its longhands
- where: apps/theme-editor/src/theme/cssBlocks.ts:109 (blocksOf / visit; also line 116), read by declarationsOf in cssCascade.ts
- scenario: `.spinner { border: 1.5px solid var(--wzl-fg-subtle); border-top-color: transparent }` (packages/ui ComboBox.module.css:21), `.effect { border: 1px solid var(--wzl-border); border-left: 4px solid var(--_kind) }` (EffectList.module.css:14), `font: 11px var(--wzl-font-mono); line-height: 1.4` (core hud.module.css). A browser stores a shorthand holding `var()` as longhands pending substitution. Once a later longhand in the same block breaks the set, the CSSOM cannot write the shorthand back, and `style.cssText` serializes the remaining longhands with empty values (`border-top-width: ; border-right-color: ; … border-top-color: transparent`). The declarations read here therefore hold no `var()`, and `fg-subtle` / `border` is not listed. The empty longhands also enter the cascade as winners, displacing another rule's real declaration. The token the element visibly uses should be listed. The browser test covers only the shorthand and the longhand in separate rules.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/cssCascade.ts, apps/theme-editor/src/theme/inspect.browser.test.ts
- size: design
- cause: cssText is lossy for partly overridden var() shorthands
- confidence: likely

## Logical and physical longhands of one side never displace each other in the inspected cascade
- where: apps/theme-editor/src/theme/cssCascade.ts:88 (put; keys come from longhandExpander, line 62)
- scenario: `.a { padding-inline: var(--wzl-space-4) } .a.b { padding: var(--wzl-space-2) }`, or `padding: var(--wzl-space-3)` overridden by a later rule setting both `padding-block` and `padding-inline`. The browser cascades `padding-inline-start` and `padding-left` as one property, resolved by writing mode. Here they are separate map keys, so both declarations "win" and Inspect lists `space-4` too, though editing it does nothing on this element. The function's contract is that only the declaration the cascade picks for each longhand counts. packages/ui mixes both spellings widely (Bar, Badge, ActionButton, Toast).
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssCascade.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: logical longhands not mapped to the physical side by the element's direction and writing mode
- confidence: sure

## Declarations written directly inside `@scope` are dropped
- where: apps/theme-editor/src/theme/cssBlocks.ts:113 (visit)
- scenario: `@scope (.card) { color: var(--wzl-fg); }`, or the same nested in a style rule. The browser holds them as a `CSSNestedDeclarations` applying to `:where(:scope)`. The branch reading that rule requires `within?.kind === 'style'`, so with a scope context it falls through to the `cssRules` check and is skipped, and `fg` is not listed for the card. `selectorOf` has a case returning `SCOPING_ROOT` for exactly this ("What a context's own declarations apply to"), which that condition makes unreachable.
- evidence: read
- severity: low
- size: line
- cause: guard admits only a style-rule context
- confidence: sure

## An `&` inside an attribute value or string is rewritten as the nesting selector
- where: apps/theme-editor/src/theme/cssBlocks.ts:38 (relativeTo; also absolute, line 51)
- scenario: a plain top-level rule `a[href*="?a=1&b=2"] { color: var(--wzl-accent) }`. `replaceAll('&', ':root')` turns the string into `"?a=1:rootb=2"`, so the rule never matches and its token is not listed. In a nested rule, `s.includes('&')` is also true for such a branch, so the implied descendant prefix is left out. Only an `&` that is a selector token should be replaced.
- evidence: read
- severity: low
- size: function
- cause: textual replace ignores strings and escapes
- confidence: sure

## A custom property in a `var()` cycle is judged valid when the cyclic `var()` has a fallback
- where: apps/theme-editor/src/theme/inspect.ts:78 (isValid)
- scenario: `.btn { --btn-fg: var(--btn-fg, red); color: var(--btn-fg, var(--wzl-accent)) }`. In CSS a property in a dependency cycle is invalid at computed-value time even if the cyclic `var()` has a fallback, so `color` uses `--wzl-accent`. Here the inner visit returns false for the cycle, then `ref.fallback !== null && valueValid('red')` makes `--btn-fg` valid, so the outer fallback is not followed and `accent` is not listed. This contradicts the function's own comment that a property reading itself is invalid.
- evidence: read
- severity: low
- size: function
- cause: a cycle is treated as an ordinary invalid reference the fallback can rescue
- confidence: sure

## A property registered by `@property` with an initial value is treated as invalid when undeclared
- where: apps/theme-editor/src/theme/inspect.ts:65 (resolve; `initial` at line 61)
- scenario: packages/ui registers `@property --wzl-accent { …; initial-value: CanvasText }` (Badge, Button, Callout). With a theme that defines no `accent`, or with `--x: initial` on a registered property, `var(--wzl-accent, var(--wzl-fg))` computes to the registered initial value and never uses its fallback. `resolve` answers `invalid`, so Inspect lists `fg`, which the element does not read. `inherits: false` is ignored as well: an ancestor's value of such a property is followed though the element does not receive it.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: @property registrations are never collected
- confidence: sure

## The style attribute is read as raw text, so a comment or a refused declaration corrupts its cascade
- where: apps/theme-editor/src/theme/cssCascade.ts:126 (cascadeAt)
- scenario: `style="/* tint */ background: var(--wzl-accent)"` gives the property name `/* tint */ background`, which expands to no longhand and is stored under that name, so the stylesheet's `background: var(--wzl-surface)` stays in force and `surface` is listed though it is overridden. `style="color: 12"` has the opposite effect: the browser drops it, but `longhandExpander` falls back to `['color']` and it displaces the stylesheet's `color: var(--wzl-fg)`, which is then missing. Stylesheet blocks come from the parsed CSSOM and have neither problem.
- evidence: read
- severity: low
- size: function
- cause: getAttribute('style') used instead of the parsed declarations
- confidence: sure

## Tokens read through SVG presentation attributes are never listed
- where: apps/theme-editor/src/theme/cssCascade.ts:126 (cascadeAt)
- scenario: Badge's Outline and Sunbeams effects render `stroke="var(--wzl-accent)"` and `fill="var(--wzl-accent)"`. Browsers parse these attributes as author declarations of zero specificity and substitute the `var()`. Inspecting such a shape, or a child of a `<g fill="var(--wzl-…)">`, lists nothing for its paint, because only stylesheet blocks and the style attribute enter the cascade.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/cssCascade.ts, apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: presentation attributes left out of the cascade's sources
- confidence: likely

## A `::before` or `::after` that is not generated still contributes its tokens
- where: apps/theme-editor/src/theme/inspect.ts:135 (tokensReadAt, the pseudo-element loop)
- scenario: `.tab::after { background: var(--wzl-accent) } .tab[data-active]::after { content: '' }`, inspecting an inactive tab. With no `content` declaration in force (or `content: none`) the browser creates no pseudo-element, yet every declaration in its cascade is pushed to `reads`, so `accent` is listed and may be the token Inspect jumps to, though nothing on the element uses it. The cascade already holds the winning `content` to test.
- evidence: read
- severity: low
- size: line
- cause: pseudo-element existence is not checked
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

<!-- done: 9 findings, files read: 10 -->
