## A `var()` shorthand followed by one of its longhands in the same rule loses its tokens
- where: apps/theme-editor/src/theme/cssBlocks.ts:98 (blocksOf, `cssText: style.style.cssText`; read back by declarationsOf in cssCascade.ts:19)
- scenario: `.spinner { border: 1.5px solid var(--wzl-fg-subtle); border-top-color: transparent }` (ComboBox.module.css:21), or `background: var(--wzl-range-bg); background-clip: content-box` (InlineRange.module.css:30). Once a longhand overrides part of a shorthand holding `var()`, the CSSOM can no longer serialize the shorthand. `cssText` then lists the remaining longhands with empty values (`border-right-color: ; …`), because a pending-substitution longhand serializes as the empty string. `declarationsOf` reads those as declarations with value `''`. They win their longhands, contain no `var()`, and `fg-subtle` is never reported. They also displace a weaker rule's real tokens. The browser test covers only the case where the shorthand and longhand sit in two separate rules.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/theme/cssBlocks.ts, apps/theme-editor/src/theme/cssCascade.ts
- size: design
- cause: cssText is lossy for var() shorthands partly overridden in one block
- confidence: likely

## Logical and physical spellings of one property never displace each other
- where: apps/theme-editor/src/theme/cssCascade.ts:81 (put, keyed by the longhands `longhandExpander` lists)
- scenario: `.btn { width: var(--wzl-control-h) } .btn.x { inline-size: var(--wzl-icon-button-size) }`, or `.x { padding-inline: var(--wzl-space-2) }` overridden by a later `.x.y { padding: var(--wzl-space-4) }`. The browser cascades `width`/`inline-size` and `padding-left`/`padding-inline-start` as one property, so only the later or stronger one applies. The map keys them separately, so both win and the inspector reports a token the element does not use. weasel-ui mixes both spellings throughout its stylesheets.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/cssCascade.ts
- size: function
- cause: longhand key not mapped through the element's writing mode to one physical property
- confidence: sure

## Declarations written directly in an `@scope` block are dropped
- where: apps/theme-editor/src/theme/cssBlocks.ts:102 (blocksOf, visit)
- scenario: `@scope (.card) { color: var(--wzl-fg); }`. The browser holds the bare declaration as a `CSSNestedDeclarations` rule applying to `:where(:scope)`. The branch requires `within?.kind === 'style'`, so with a scope context the rule falls through, has no `cssRules`, and is skipped: `fg` is not reported on the card. `selectorOf` has a `scope` case returning `SCOPING_ROOT` for exactly this, and it can never be reached.
- evidence: read
- severity: medium
- size: line
- cause: nested-declarations branch excludes the scope context
- confidence: likely

## Token groups disagree with the manifest's for danger, warning, success and info
- where: apps/theme-editor/src/theme/entries.ts:9 (groupOf)
- scenario: the comment says this groups as `emitManifest` does, but `emitManifest` uses `tokenGroupOf` (packages/theme/src/model/tokenGroup.ts:5), which merges `danger`, `warning`, `success` and `info` into `status`. In the theme editor's Components or Pins page, `danger-soft` and `warning-soft` get the groups `danger` and `warning`, so `TokenPanel` splits them into separate families, while a panel fed from the manifest shows them as one `status` family.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/entries.ts, packages/theme/src/index.ts (if `tokenGroupOf` is not exported)
- size: line
- cause: duplicated grouping rule that has drifted
- confidence: sure

## `all: unset` does not displace the declarations it resets
- where: apps/theme-editor/src/theme/cssCascade.ts:58 (longhandExpander)
- scenario: `.btn { color: var(--wzl-fg); background-color: var(--wzl-accent) } .btn.plain { all: unset }`. Chromium keeps `all` in a declaration block as the single entry `all`, so the expander lists `['all']`, which wins only the key `all`. `color` and `background-color` keep their earlier winners, and `fg` and `accent` are reported for an element that reads neither.
- evidence: read
- severity: low
- size: function
- cause: `all` treated as one longhand
- confidence: likely

## The style attribute is parsed as raw text, so a comment hides the declaration after it
- where: apps/theme-editor/src/theme/cssCascade.ts:127 (cascadeAt, `el.getAttribute('style')`)
- scenario: `<div style="/* accent */ color: var(--wzl-fg)">` over a rule `.x { color: var(--wzl-danger) }`. `declarationsOf` takes the property name to be `/* accent */ color`, which `setProperty` ignores, so it is keyed under that bogus name. The rule's `color` still wins its longhand and `danger` is reported though the attribute overrides it. An inline value the browser rejects (`color: 12px`) likewise beats the valid rule it should leave in force. Sheet blocks avoid both because they come from the CSSOM's parsed text.
- evidence: read
- severity: low
- size: function
- cause: raw attribute text read where parsed style text is assumed
- confidence: sure

## A `var()` inside a comment in a custom property's value counts as read
- where: apps/theme-editor/src/theme/inspect.ts:17 (varsIn)
- scenario: `--btn-bg: /* was var(--wzl-danger) */ var(--wzl-accent); background-color: var(--btn-bg)`. A custom property's value keeps its original text, comments included. `varsIn` removes strings but not comments, so `danger` is reported. An apostrophe or parenthesis in the comment (`/* don't */`) can also hide a real `var()` after it, by opening a string or unbalancing the depth count.
- evidence: read
- severity: low
- size: line
- cause: comments not stripped before scanning
- confidence: likely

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

<!-- done: 7 findings, files read: 10 -->
