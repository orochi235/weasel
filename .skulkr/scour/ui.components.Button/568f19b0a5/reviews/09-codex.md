## Multiword link buttons cannot wrap across lines in prose
- where: packages/ui/src/components/Button/Button.module.css:268 (.variant_link)
- scenario: Put a link button labeled “Show more details” near the end of a line, with room for “Show more” but not the full phrase. A native button participates as an atomic inline box even with display: inline. The whole control moves to the next line, whereas the documented running-text treatment should let the label continue across the line break like a hyperlink.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: native button formatting is atomic
- confidence: likely

## The icon-only story control creates unnamed buttons in custom renders
- where: packages/ui/src/components/Button/Button.stories.tsx:140 (WithIcons)
- scenario: Enable the exposed iconOnly control in WithIcons, then enable loading. The story's own render bypasses the meta render that supplies an aria-label. Each button gets iconOnly and loading, so it renders only a spinner and drops its text children from the accessible name. The buttons should retain names such as “Add layer” and “Next.” Sizes, Disabled, and other custom renders also bypass the fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-story renders bypass name normalization
- confidence: sure

## Removing a row with the keyboard drops focus out of the list
- where: packages/ui/src/components/Button/Button.close.stories.tsx:52 (CloseRemovingRows)
- scenario: Tab to “Remove Drop shadow” and press Space. The story unmounts the focused button without moving focus. Focus falls back to the page even though “Remove Blur” is still available. A keyboard user should be able to continue removing rows from the list without finding it again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focused row is removed without a focus successor
- confidence: sure

## A bold label measures at the button's base font weight
- where: packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)
- scenario: Use the intrinsic markup label supported by the measure contract, such as children={<b>Save changes</b>}. The face contains plain “Save changes,” so measureButton measures the entire label at the button's base font weight. The DOM draws bold text, which can need more width and be clipped when the caller allocates the measured width. Supplying labelText still leaves the measurement at the base weight.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/button.ts
- size: design
- cause: rich labels are flattened to a single text run
- confidence: sure

## A named decorative icon changes the visible-label button's accessible name
- where: packages/ui/src/components/Button/Button.tsx:204 (ButtonPartSlot)
- scenario: Render “Add layer” with a leading SVG from an icon set that supplies a title of “Plus.” The icon slot is exposed to assistive technology, so accessible-name computation can yield “Plus Add layer.” The regular button's visible label should name it, with decorative icons excluded from the name. The trailing slot has the same issue.
- evidence: read
- severity: low
- fix:
- size: line
- cause: decorative slots are exposed in name computation
- confidence: sure

## Files read

packages/ui/src/components/Button/Button.close.stories.module.css
packages/ui/src/components/Button/Button.close.stories.tsx
packages/ui/src/components/Button/Button.module.css
packages/ui/src/components/Button/Button.native.stories.module.css
packages/ui/src/components/Button/Button.native.stories.tsx
packages/ui/src/components/Button/Button.stories.module.css
packages/ui/src/components/Button/Button.stories.tsx
packages/ui/src/components/Button/Button.tsx
packages/ui/src/components/Button/closeButtonProps.tsx
packages/ui/src/components/Button/index.ts
packages/ui/src/components/Button/variantIcons.ts

<!-- done: 5 findings, files read: 11 -->
