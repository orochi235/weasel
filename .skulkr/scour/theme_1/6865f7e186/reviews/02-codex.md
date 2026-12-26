## Same-name themes can share a variant despite matching the same HTML attributes
- where: packages/theme/src/apply/themeSheet.ts:145 (holdRule)
- scenario: Apply two definitions named "editor" with extends: null, one declaring axis "density" and the other "Density", both choosing "compact" and setting different button heights. Each definition individually passes axis validation. HTML lowercases the stamped attribute, and both stylesheet selectors match it, but the holds both receive variant zero. The later rule wins on both elements.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: case-sensitive overlap keys for HTML attributes
- confidence: sure

## Moving a themed shadow root to a window can leave old fallback declarations active
- where: packages/theme/src/apply/themeSheet.ts:89 (write)
- scenario: Theme a shadow root whose host belongs to a document from createHTMLDocument, then adopt the host into a normal window and reapply with different pins. The first application inserted a style element because the detached document has no defaultView. The next write adopts a constructible sheet but leaves the old style element inside the shadow. When the previous hold is released, its old declarations remain in that element, so a pin removed from the new definition still applies. Releasing the new theme also leaves the stale stylesheet in the shadow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switching stylesheet delivery leaves the fallback element behind
- confidence: sure

## The documented nested axis override cannot select another runtime theme value
- where: packages/theme/src/apply/applyTheme.ts:143 (applyTheme)
- scenario: Adapt the README's acme theme to pin distinct custom surfaces in both modes, apply it in light mode to a section, and put data-wzl-mode="dark" on an aside inside it, following the documented pattern of stamping one axis while keeping the theme. The runtime rule covers only the section's full stamp, so the aside inherits the light surface or takes a static built-in declaration. It cannot resolve acme's custom dark surface.
- evidence: read
- severity: medium
- fix: packages/theme/README.md
- size: design
- cause: documented cascading axis selection exceeds runtime rule scope
- confidence: sure

## Refreshing the default and storage adapter discards an explicit mode choice
- where: packages/theme/src/apply/useColorMode.ts:79 (useColorModePreference)
- scenario: A component uses an inline storage adapter with an empty slot, starts with defaultPreference "light", and the user chooses "dark" while writes are blocked. When the app later changes its default to "auto", the inline adapter has a new identity. The hook treats the fallback "auto" as a different value read from storage and discards the user's still-live dark choice, even though neither adapter held anything and the key stayed the same.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: storage snapshots conflate missing values with the caller's default
- confidence: sure

## Runtime scrollbar width stops at a nested shadow boundary
- where: packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules)
- scenario: Apply a theme pinning scrollbar-width to "none" around a custom element whose shadow tree has an internal scroll pane. The custom property reaches the pane by inheritance, but the document's descendant selector cannot match it and scrollbar-width does not inherit. The same pane in light DOM hides its scrollbar while the shadow pane keeps its platform width.
- evidence: read
- severity: low
- fix: packages/theme/src/apply/applyTheme.ts
- size: design
- cause: descendant rules for a non-inherited property cannot cross shadow boundaries
- confidence: sure

## Reapplying in an attribute callback strands a stylesheet hold
- where: packages/theme/src/apply/applyTheme.ts:158 (applyTheme)
- scenario: A custom element observes data-wzl-theme. When it sees the external theme "editor", its attributeChangedCallback calls applyTheme on itself with a local theme named "editor-local". The inner call installs its hold before the outer call has registered a hold. The outer call then overwrites the inner hold and continues stamping its own axes. The inner release now does nothing, and releasing the outer application leaves the inner rule held indefinitely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hold ownership is published after synchronous DOM reactions
- confidence: sure

## Runtime application drops valid values containing data URLs
- where: packages/theme/src/apply/applyTheme.ts:31 (declarable)
- scenario: Define a string token for a background image with an unquoted url(data:image/png;base64,...) value and apply the theme. CSS accepts the semicolon inside this URL token, but declarable flags it as a declaration terminator and omits the whole custom property, so the background is missing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: declaration delimiters are checked inside CSS URL tokens
- confidence: sure

## Files read

packages/theme/src/apply/applyTheme.ts
packages/theme/src/apply/colorMode.ts
packages/theme/src/apply/scrollbars.ts
packages/theme/src/apply/themeSheet.ts
packages/theme/src/apply/useColorMode.ts
packages/theme/src/apply/warnOnce.ts
packages/theme/src/capText.module.css
packages/theme/src/engine.ts
packages/theme/src/faces.css
packages/theme/src/fonts.css

<!-- done: 7 findings, files read: 10 -->
