## An explicit Dialog default disables its viewport size cap
- where: packages/theme/src/hooks/panels.ts:135 (PANEL_HOOKS)
- scenario: Turn off Auto on Dialog's top or left hook in the theme preferences, leaving its displayed default `auto` untouched. The pin correctly leaves the respective inset centered, but Dialog's size cap then substitutes `auto` into `calc(100% - auto - 16px)`. A tall dialog loses its height cap, or a wide dialog loses its width cap. Pinning the displayed default should preserve the centered dialog's viewport margins.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Dialog/Dialog.module.css
- size: design
- cause: incompatible inset and size-cap values share one exposed default
- confidence: sure

## Pinning the Tree leading-size default breaks hung glyph spacing
- where: packages/theme/src/hooks/controls.ts:189 (CONTROL_HOOKS)
- scenario: Pin the theme editor's displayed `auto` default for `tree-leading-size` and open a Tree with hung leading glyphs. Tree uses the hook as a length in its hung-gutter arithmetic and as the width of a fold glyph. The explicit `auto` invalidates the arithmetic and removes the fold width fallback, although an unset hook reserves 16px for the hung gutter and uses `tree-fold-size` for the fold glyph.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/Tree.module.css
- size: design
- cause: one explicit keyword is exposed for reads with incompatible fallbacks
- confidence: sure

## A partial token pin makes the form and theme disagree on unpinned axis values
- where: packages/theme/src/prefs/pins.ts:94 (themePrefsValues)
- scenario: Start with a dimension token that is 8px in light mode and 12px in dark. Set that leaf to the supported scope `{ $by: 'axis.mode', $in: { light: 16 } }` and switch to dark. The store resolves the missing member to the leaf's schema default (8px if light is the default), and the bridge leaves that value in the form because the leaf is set. The generated theme inherits the original dark value (12px). The form should show the active theme's 12px for the unpinned member.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/prefs.test.ts
- size: function
- cause: whole-leaf pin check hides missing scoped members
- confidence: sure

## An alias keeps showing an obsolete value when its target changes CSS format
- where: packages/theme/src/prefs/pins.ts:96 (themePrefsValues)
- scenario: Define a CSS-text token with value `8px` and a dimension token aliasing it. The alias gets a px number field. Edit the CSS-text token to `calc(1rem + 2px)`. The preview now uses the calculation, but the still-Auto alias remains at 8px in the form because the new CSS cannot be represented by the original leaf. The form needs to show the new CSS in a representation that can hold it.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/leaf.ts, apps/theme-editor/src/ThemePrefs.tsx
- size: design
- cause: fixed leaf representation silently drops incompatible resolved values
- confidence: sure

## Case variants of one CSS unit turn a numeric preference into text
- where: packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)
- scenario: Define a duration as `120ms` in one mode and `200MS` in another. CSS treats both unit spellings as milliseconds, but the case-sensitive comparison creates a string preference rather than one numeric ms field. A later uppercase spelling also fails conversion against an existing lowercase numeric leaf.
- evidence: read
- severity: low
- fix: packages/theme/src/cssNumber.ts
- size: line
- cause: CSS unit spellings are compared without case normalization
- confidence: sure

## Pinning an Auto color can replace a vivid wide-gamut color with clipped sRGB
- where: packages/theme/src/prefs/leaf.ts:11 (hexOf)
- scenario: Define a color as `oklch(0.7 0.3 140)` and turn off Auto without editing it. The prefs bridge has already clipped the original OKLCH channels into sRGB and quantized them into hex. Pinning the displayed value therefore changes the preview on a wide-gamut screen, where the original CSS could draw outside sRGB. Pinning the current value should preserve it.
- evidence: read
- severity: medium
- fix: packages/theme/src/prefs/pins.ts
- size: design
- cause: lossy color conversion doubles as the source for an unchanged pin
- confidence: sure

## A stance token using a CSS variable reaches the HUD as an unresolved color
- where: packages/theme/src/panel.ts:76 (resolveStanceSlots)
- scenario: Pin `stance-aside-border-color` to `var(--wzl-border-strong)` and use the aside stance on a DOM PropertyPanel and a HUD window. The DOM resolves the token to the border color. The exported resolver returns the raw `var()`, and the HUD puts that text directly into a solid stroke paint on a surface with no CSS cascade. Both should draw the referenced color.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/windowLook.ts
- size: function
- cause: stance lookup selects CSS text without resolving its references
- confidence: sure

## The titlebar's solid-color theme setting prevents entering a gradient
- where: packages/theme/src/hooks/frame.ts:6 (FRAME_HOOKS)
- scenario: Start with a theme that sets `titlebar-surface` to `#334455`. Its theme preferences use a color picker because the hook is declared as a color and its current value is parseable. The picker cannot enter a `linear-gradient(...)` or repeating gradient, even though both are supported values for the titlebar background and its hook explicitly advertises them.
- evidence: read
- severity: medium
- fix: packages/theme/src/generated/manifest.ts
- size: line
- cause: a background hook that accepts images is classified as color-only
- confidence: sure

## The Select border hook describes the wrong default for a boxed trigger
- where: packages/theme/src/hooks/controls.ts:126 (CONTROL_HOOKS)
- scenario: Give a theme a zero-width `field-border` because its sunken bevel supplies the edge. An unset `select-border` on a boxed Select follows that zero-width field border through `--_frame-border`, although the hook reference and theme preferences report a 1px `--wzl-border` outline. Pinning the displayed default adds just such an outline.
- evidence: read
- severity: low
- fix: packages/theme/src/generated/manifest.ts
- size: line
- cause: hook metadata omits the boxed trigger's Field fallback
- confidence: sure

## Whole-value references with CSS comments lose their token link
- where: packages/theme/src/prefs/schema.ts:104 (themePrefsReferences)
- scenario: Enter a CSS-text value such as `var(--wzl-border /* keep in sync with the frame */)`. CSS still reads the whole value as one reference with no fallback. The theme editor instead shows plain text because the matcher only accepts whitespace between the custom property and closing parenthesis.
- evidence: read
- severity: low
- fix: packages/theme/src/prefs/prefs.test.ts
- size: function
- cause: whole-variable matcher treats CSS comments as syntax
- confidence: sure

## The theme editor's Tree indent default shifts child rows out of alignment
- where: packages/theme/src/hooks/controls.ts:146 (CONTROL_HOOKS)
- scenario: With an ordinary twisty Tree, leave `tree-indent` on Auto, then pin its displayed default unchanged. The unset Tree uses its 13px fold mark plus the row gap. The manifest instead exposes the 22px default extra-small control height plus the gap. The pin consequently moves each child level 9px farther right, so the child's twisty no longer lines up under its parent's label.
- evidence: read
- severity: low
- fix: packages/theme/src/generated/manifest.ts
- size: line
- cause: the manifest substitutes the control height for the actual twisty width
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

<!-- done: 11 findings, files read: 12 -->
