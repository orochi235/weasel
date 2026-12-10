## The cut color hook misreports the line color during a drag
- where: packages/theme/src/hooks/controls.ts:209 (CONTROL_HOOKS)
- scenario: Set `--wzl-cut-color: red` and drag a movable ItemList cut. Its label stays red but its line switches to `--wzl-accent` via `.cut[data-dragging] .line` in CutBar.module.css. If the hook is unset, that line still uses the accent during a drag, although the description explicitly says it uses the muted color.
- evidence: read
- severity: low
- fix: packages/theme/src/generated/manifest.ts
- size: line
- cause: hook description omits the drag-state background
- confidence: sure

## Titlebar alignment advertises text alignment but sets flex justification
- where: packages/theme/src/hooks/frame.ts:19 (FRAME_HOOKS)
- scenario: Use the documented text-alignment meaning to set `--wzl-titlebar-align: justify`. That is valid for text alignment but invalid for the `justify-content` declaration in titlebar.module.css, so the requested alignment is ignored. The hook also moves the controls beside the label with it because it justifies their shared flex container.
- evidence: read
- severity: low
- fix: packages/theme/src/generated/manifest.ts
- size: line
- cause: wrong CSS property described
- confidence: sure

## Dialog position hooks advertise defaults that disable the size caps when pinned
- where: packages/theme/src/hooks/panels.ts:135 (PANEL_HOOKS)
- scenario: Explicitly declare the manifest's default `auto` for `--wzl-dialog-top` or `--wzl-dialog-left` to retain a centered modal. Dialog.module.css accepts it for the inset but substitutes it into the corresponding size-cap calculation, making that declaration invalid. A tall or wide dialog can then overflow where the unset hook would cap it inside the overlay.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Dialog/Dialog.module.css
- size: design
- cause: inset keyword and numeric cap share one custom property
- confidence: sure

## Button hook examples use locals that cannot be read from a theme container
- where: packages/theme/src/hooks/controls.ts:32 (CONTROL_HOOKS)
- scenario: In theme prefs, edit the offered `button-radius` expression from `calc(var(--btn-height) * 0.1)` to `calc(var(--btn-height) * 0.2)`. The pin resolves on the theme container, above the Button that defines `--btn-height`. The custom property becomes invalid and the Button keeps its original one-tenth radius.
- evidence: read
- severity: medium
- fix: packages/theme/src/generated/manifest.ts, packages/theme/src/prefs/tokens.ts
- size: design
- cause: component-local fallbacks exposed as inheritable pin values
- confidence: sure

## Clearing one branch of a scoped pin can make the form and preview disagree
- where: packages/theme/src/prefs/pins.ts:94 (themePrefsValues)
- scenario: Store a surface scope with only a dark member and select light. The prefs store reads the missing light member as the schema leaf's scalar default, which for a dark-default theme is the base dark surface. The generated theme pin has no light member, so the preview correctly draws the base light surface. themePrefsValues keeps the wrong form value because the leaf is marked set even at a selection where the scope contributes nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-leaf set check for a partially pinned scope
- confidence: sure

## Turning off auto pins the old value of an alias
- where: packages/theme/src/prefs/pins.ts:83 (themePrefsValues)
- scenario: Change accent-base in Theme Prefs, then click the auto toggle to pin the accent row at the color it shows. themePrefsValues displayed the current resolved alias but the toggle calls store.setAuto, which captures the base-theme value held in the store. The accent immediately jumps back to the original color. A corresponding split value needs to capture the displayed branches as well.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePrefs.tsx, apps/theme-editor/src/usePrefsHistory.ts
- size: function
- cause: display and pinning read different values
- confidence: sure

## Same-unit CSS values can become a text field because of unit casing
- where: packages/theme/src/prefs/leaf.ts:26 (tokenLeafKind)
- scenario: A dimension uses `8PX` in light mode and `10px` in dark mode. The two CSS lengths use the same case-insensitive unit, but the leaf compares their suffixes case-sensitively and downgrades the control to text. A previously built px leaf also rejects a value with an uppercase suffix in prefOfCss.
- evidence: read
- severity: low
- fix: packages/theme/src/cssNumber.ts
- size: line
- cause: CSS unit suffix compared without normalization
- confidence: sure

## Hex conversion can erase a real color difference between theme selections
- where: packages/theme/src/prefs/leaf.ts:12 (hexOf)
- scenario: Define a color as `rgb(255 0 0 / 0.5)` in one mode and `rgb(255 0 0 / 0.501)` in another. Both alpha values round to byte 128. tokenLeaf folds them together and exposes no mode scope, so editing one mode pins both. Gamut clipping an OKLCH value can also erase differences before the fold.
- evidence: read
- severity: low
- fix: packages/theme/src/prefs/schema.ts
- size: function
- cause: lossy conversion before identifying varying values
- confidence: sure

## Whole-value reference lookup misses uppercase CSS function spelling
- where: packages/theme/src/prefs/schema.ts:104 (WHOLE_VAR)
- scenario: Enter `VAR(--wzl-gray-50)` in a string token. CSS recognizes the case-insensitive function name, but the theme editor shows no reference link. A CSS comment between the opening parenthesis and the property causes the same mismatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: regex handles one spelling of the CSS function
- confidence: sure

## Canvas stance slots return unresolved CSS references
- where: packages/theme/src/panel.ts:76 (resolveStanceSlots)
- scenario: Pin `stance-aside-border-color` to `var(--wzl-border-strong)`. The DOM stance resolves the reference through the cascade. resolveTheme preserves the CSS expression, and resolveStanceSlots passes it through to the HUD window's solid border paint instead of returning the referenced color. The documented CSS-equivalent lookup gives the two surfaces different input colors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stance lookup returns CSS expressions directly to a non-CSS painter
- confidence: sure

## Property-test run counts accept infinity
- where: packages/theme/src/pbt.fixture.ts:14 (runs)
- scenario: Set `WEASEL_PBT_RUNS=Infinity`, for instance after using that setting to mean an unrestricted deep run. Every property gets an infinite run count and timeoutFor returns Infinity instead of a usable timeout. The fixture should reject a non-finite or fractional count and use the supplied default or report invalid configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positivity check accepts non-finite and non-integer values
- confidence: sure

## A valid edit to a source token can leave its alias showing the old value
- where: packages/theme/src/prefs/pins.ts:96 (themePrefsValues)
- scenario: Define a string-editable source token `base-gap` with value `12px` and a typed dimension `layout-gap` referencing it. The alias has a px number leaf. Edit the source to `2rem`. The preview's alias becomes `2rem` but the form silently keeps showing 12px because the numeric leaf cannot represent the new unit. Even an incompatible value in another mode suppresses updates to the currently compatible mode.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/leaf.ts, apps/theme-editor/src/ThemePrefs.tsx
- size: design
- cause: fixed leaf representation and whole-row fallback to base values
- confidence: sure

## Inherited controls keep the primary accent's ink after changing the fill
- where: packages/theme/src/inherited.module.css:5 (.inherited)
- scenario: Show an auto checked Checkbox in a theme where the primary accent has white ink and the secondary strong fill is white. The inherited class repaints the checked fill with the secondary strong color but leaves `--wzl-fg-on-accent` white. The check mark disappears into the fill. Even the default dark theme pairs near-white ink with the inherited pale amber strong fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: changing the fill without changing its on-fill foreground
- confidence: sure

## Files read

packages/theme/src/hooks/controls.ts
packages/theme/src/hooks/frame.ts
packages/theme/src/hooks/panels.ts
packages/theme/src/index.ts
packages/theme/src/inherited.module.css
packages/theme/src/numeric.module.css
packages/theme/src/panel.ts
packages/theme/src/pbt.fixture.ts
packages/theme/src/prefs.ts
packages/theme/src/prefs/leaf.ts
packages/theme/src/prefs/pins.ts
packages/theme/src/prefs/schema.ts

<!-- done: 13 findings, files read: 12 -->
